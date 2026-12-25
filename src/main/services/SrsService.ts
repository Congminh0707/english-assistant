import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs'
import {
  canCloze,
  clozePool,
  isPhraseId,
  REVIEW_DIRECTIONS,
  type CardDirection,
  type ClozeCandidate,
  type ClozeInputs
} from '@shared/cards'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import type { EventBus } from '../core/EventBus'
import { startOfLocalDay } from '../core/localDay'
import type { DictionaryService } from '../content/DictionaryService'
import type { CardSchedule, SrsCardRow, VocabRepository } from '../db/repositories/VocabRepository'
import type { ProfileService } from './ProfileService'
import type { SettingsService } from './SettingsService'
import type { Transaction } from './types'
import type { XpService } from './XpService'

/** 1 Quên · 2 Khó · 3 Được · 4 Dễ (thang của FSRS/Anki) */
export type SrsRating = 1 | 2 | 3 | 4

/** XP mỗi lần ôn một thẻ (docs/06-levels-and-progression.md#6) */
const XP_CARD_REVIEWED = 2
const DAY_MS = 86_400_000
/** FSRS state = Review: từ đã "thuộc" ở mức ôn dài hạn */
const STATE_REVIEW = 2
/** Số thẻ đến hạn lấy làm "bể" để xáo khi ôn ngẫu nhiên */
const RANDOM_POOL = 150
/**
 * Tạo bù thẻ phụ: mỗi lô (một transaction, main bị chặn trong lúc đó) tối đa ngần này từ, và không nhận thêm từ khi lô
 * đã chạy quá ngần này ms, vì riêng một từ rất thường gặp đã tốn vài chục ms tra câu
 */
const BACKFILL_BATCH = 25
const BACKFILL_BATCH_MS = 30

/** Trả quyền cho event loop (chuột, IPC, timer) rồi mới chạy tiếp */
const nextTurn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

/** Xáo trộn Fisher–Yates (không đổi mảng gốc) */
function shuffle<T>(items: T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Câu do AI viết cho một từ; thiếu dependency này thì coi như chưa có câu nào */
export type AiSentencesLookup = (
  profileId: string,
  contentId: string
) => { senseVi: string | null; sentences: ClozeCandidate[] }

/** Các nguồn câu cho thẻ điền từ của một từ — phiên ôn và việc tạo thẻ phụ phải dùng cùng một kho */
export function clozeSources(
  deps: {
    dictionary: DictionaryService
    settings: SettingsService
    profiles: ProfileService
    aiSentences?: AiSentencesLookup
  },
  row: SrsCardRow
): { inputs: ClozeInputs; senseVi: string | null } {
  const ai = deps.aiSentences?.(row.profileId, row.contentId)
  return {
    senseVi: ai?.senseVi ?? null,
    inputs: {
      saved: row.contextSentence,
      ai: ai?.sentences ?? [],
      // Getter: truy vấn này chậm với từ rất thường gặp, chỉ chạy khi thật sự cần câu từ điển
      get dictionary() {
        return deps.dictionary.clozeExamples(row.contentId, deps.settings.get('learning.level'), {
          childSafe: deps.profiles.active().isChild
        })
      }
    }
  }
}

interface LastReview {
  profileId: string
  cardId: string
  reviewId: string
  before: CardSchedule
}

/**
 * Lặp lại ngắt quãng bằng FSRS (ts-fsrs). Mỗi lần ôn: tính lịch mới, ghi nhật ký srs_reviews,
 * cộng XP cho thú cưng. Khi thẻ gốc (en_vi) của một từ vào ôn dài hạn, tạo thêm các thẻ phụ
 * (Việt→Anh, nghe-gõ, điền từ) theo cài đặt. Hạn mức từ mới mỗi ngày và thứ tự ôn cũng áp dụng ở đây.
 * docs/07-learning-modules.md#3-module-từ-vựng--srs-p0
 */
export class SrsService {
  private readonly scheduler = fsrs({ enable_fuzz: true })
  private last: LastReview | null = null
  /** Lượt tạo bù thẻ phụ cuối cùng đã xếp; không bao giờ reject */
  private backfillTail: Promise<unknown> = Promise.resolve()

  constructor(
    private readonly deps: {
      vocab: VocabRepository
      profiles: ProfileService
      settings: SettingsService
      dictionary: DictionaryService
      xp: XpService
      clock: Clock
      bus: EventBus
      transaction: Transaction
      aiSentences?: AiSentencesLookup
      /** Nguồn ngẫu nhiên (test truyền giá trị cố định); mặc định Math.random */
      random?: () => number
    }
  ) {}

  /** Số từ mới còn được đưa vào ôn hôm nay (Infinity nếu không giới hạn) */
  private newAllowance(): number {
    const { vocab, profiles, settings, clock } = this.deps
    const quota = settings.get('review.newPerDay')
    if (!quota) return Infinity
    const introduced = vocab.countNewIntroducedSince(
      profiles.activeId(),
      startOfLocalDay(clock.now())
    )
    return Math.max(0, quota - introduced)
  }

  /** Mốc thời gian: từ ôn sau mốc này đang bị ẩn (undefined nếu tắt tính năng ẩn) */
  private buryAfter(now: number): number | undefined {
    const minutes = this.deps.settings.get('review.hideMinutes')
    return minutes > 0 ? now - minutes * 60_000 : undefined
  }

  /**
   * Hướng thẻ ôn mặc định: các hướng của sổ từ; hồ sơ trẻ em thêm thẻ hình (audio_picture) để thẻ bé học
   * ở bài học/bản đồ cũng vào phiên ôn và lộ trình hằng ngày của cửa sổ Học tập.
   */
  private defaultDirections(): CardDirection[] {
    const base: CardDirection[] = [...REVIEW_DIRECTIONS]
    return this.deps.profiles.active().isChild ? [...base, 'audio_picture'] : base
  }

  dueCount(directions: CardDirection[] = this.defaultDirections()): number {
    const { vocab, profiles, clock } = this.deps
    const profileId = profiles.activeId()
    const now = clock.now()
    const buryAfter = this.buryAfter(now)
    const seen = vocab.countDue(profileId, now, { directions, fresh: 'exclude', buryAfter })
    const fresh = vocab.countDue(profileId, now, { directions, fresh: 'only', buryAfter })
    return seen + Math.min(fresh, this.newAllowance())
  }

  /**
   * Các thẻ đến hạn theo thứ tự trong cài đặt: xen kẽ theo hạn (mặc định), thẻ mới trước hoặc thẻ cũ trước.
   * Thẻ mới bị giới hạn bởi hạn mức mỗi ngày.
   */
  dueCards(
    limit = 20,
    directions: CardDirection[] = this.defaultDirections(),
    /** false = không ẩn từ vừa ôn (chế độ trẻ em cần lặp lại ngay) */
    bury = true
  ): SrsCardRow[] {
    const { vocab, profiles, clock, settings } = this.deps
    const profileId = profiles.activeId()
    const now = clock.now()
    const allowed = this.newAllowance()
    const buryAfter = bury ? this.buryAfter(now) : undefined
    const order = settings.get('review.order')
    // Ngẫu nhiên: lấy một nhóm lớn hơn rồi xáo, để mỗi lần vào ôn gặp thẻ khác nhau
    const pool = order === 'random' ? Math.max(limit, RANDOM_POOL) : limit
    const seen = vocab.dueCards(profileId, now, pool, { directions, fresh: 'exclude', buryAfter })
    const fresh =
      allowed > 0
        ? vocab.dueCards(profileId, now, Math.min(pool, allowed), {
            directions,
            fresh: 'only',
            buryAfter
          })
        : []
    switch (order) {
      case 'random':
        return shuffle([...seen, ...fresh], this.deps.random ?? Math.random).slice(0, limit)
      case 'new-first':
        return [...fresh, ...seen].slice(0, limit)
      case 'review-first':
        return [...seen, ...fresh].slice(0, limit)
      default:
        return [...seen, ...fresh].sort((a, b) => a.due - b.due).slice(0, limit)
    }
  }

  /** Bao lâu nữa (ngày) sẽ ôn lại thẻ nếu chấm 1/2/3/4 — để hiện trên nút chấm điểm */
  previewIntervals(cardId: string): [number, number, number, number] {
    const row = this.deps.vocab.findCard(this.deps.profiles.activeId(), cardId)
    if (!row) throw new AppError('NOT_FOUND', 'errors.notFound')
    const now = this.deps.clock.now()
    const options = this.scheduler.repeat(toFsrsCard(row), new Date(now))
    const days = (grade: Grade): number => (options[grade].card.due.getTime() - now) / DAY_MS
    return [days(Rating.Again), days(Rating.Hard), days(Rating.Good), days(Rating.Easy)]
  }

  review(
    cardId: string,
    rating: SrsRating,
    opts: { elapsedMs?: number; source: 'study' | 'mascot' }
  ): { due: number; intervalDays: number } {
    const { vocab, profiles, clock, transaction } = this.deps
    const result = transaction(() => {
      const profileId = profiles.activeId()
      const row = vocab.findCard(profileId, cardId)
      if (!row) throw new AppError('NOT_FOUND', 'errors.notFound')
      const now = clock.now()
      const next = this.scheduler.next(toFsrsCard(row), new Date(now), rating as Grade).card
      vocab.updateSchedule(
        row.id,
        {
          due: next.due.getTime(),
          stability: next.stability,
          difficulty: next.difficulty,
          elapsedDays: next.elapsed_days,
          scheduledDays: next.scheduled_days,
          learningSteps: next.learning_steps,
          reps: next.reps,
          lapses: next.lapses,
          state: next.state,
          lastReview: now
        },
        now
      )
      const reviewId = vocab.insertReview({
        profileId,
        cardId: row.id,
        rating,
        stateBefore: row.state,
        dueBefore: row.due,
        elapsedMs: opts.elapsedMs ?? null,
        source: opts.source,
        reviewedAt: now
      })
      if (opts.source === 'study') {
        this.last = { profileId, cardId: row.id, reviewId, before: scheduleOf(row) }
      }
      if (row.direction === 'en_vi' && next.state === STATE_REVIEW) this.ensureSiblings(row, now)
      return { due: next.due.getTime(), intervalDays: (next.due.getTime() - now) / DAY_MS }
    })

    this.deps.bus.emit('card.reviewed', { cardId, rating })
    this.deps.xp.grant({ amount: XP_CARD_REVIEWED, reason: 'card.reviewed', refId: cardId })
    return result
  }

  /**
   * Hoàn tác lần chấm gần nhất trong phiên ôn: trả lại lịch cũ của thẻ và xoá lượt ôn khỏi nhật ký.
   * XP đã cộng không bị thu hồi (sổ XP chỉ ghi thêm). Trả về id thẻ, hoặc null nếu không còn gì để hoàn tác.
   */
  undoLast(): string | null {
    const { vocab, profiles, clock, transaction } = this.deps
    const last = this.last
    if (!last || last.profileId !== profiles.activeId()) return null
    this.last = null
    transaction(() => {
      vocab.updateSchedule(last.cardId, last.before, clock.now())
      vocab.deleteReview(last.reviewId)
    })
    return last.cardId
  }

  /**
   * Tạo thẻ phụ cho các từ đã thuộc từ trước (hoặc sau khi bật thêm hướng thẻ trong cài đặt); trả về số thẻ mới. Chạy
   * theo lô nhỏ để không chặn main. Gọi chồng thì chờ lượt trước xong rồi chạy lại, để nhận cài đặt vừa đổi.
   */
  async backfillSiblings(): Promise<number> {
    const profileId = this.deps.profiles.activeId()
    const run = this.backfillTail.then(() => this.backfillProfile(profileId))
    this.backfillTail = run.catch(() => undefined)
    return run
  }

  /** Một lượt tạo bù cho hồ sơ; dừng khi hồ sơ đang dùng đổi. Lỗi ở một lô thì các lô trước vẫn được giữ */
  private async backfillProfile(profileId: string): Promise<number> {
    const { vocab, profiles, clock, transaction } = this.deps
    if (profiles.activeId() !== profileId) return 0
    const queue = vocab.learnedBaseCards(profileId).map(({ id, suspended }) => ({ id, suspended }))
    let created = 0
    let next = 0
    while (next < queue.length) {
      await nextTurn()
      if (profiles.activeId() !== profileId) break
      transaction(() => {
        const now = clock.now()
        const startedAt = performance.now()
        const end = Math.min(next + BACKFILL_BATCH, queue.length)
        do {
          const { id, suspended } = queue[next++]
          // Đọc lại thẻ: giữa hai lô người học có thể đã xoá, tạm dừng, đặt lại từ hoặc lưu lại với câu khác
          const row = vocab.findCard(profileId, id)
          if (!row || row.deletedAt || row.state !== STATE_REVIEW) continue
          if (row.suspended && !suspended) continue
          created += this.ensureSiblings(row, now)
        } while (next < end && performance.now() - startedAt < BACKFILL_BATCH_MS)
      })
    }
    return created
  }

  /** Tạo (hoặc dùng lại thẻ đã xoá mềm) các thẻ phụ được bật trong cài đặt; trả về số thẻ tạo/khôi phục */
  private ensureSiblings(base: SrsCardRow, now: number): number {
    const { vocab, settings } = this.deps
    const wanted: CardDirection[] = []
    if (settings.get('review.dirViEn')) wanted.push('vi_en')
    if (settings.get('review.dirAudio')) wanted.push('audio_en')
    if (settings.get('review.dirCloze')) wanted.push('cloze')

    let created = 0
    for (const direction of wanted) {
      const existing = vocab.findCardByContent(base.profileId, base.contentId, direction)
      if (existing && !existing.deletedAt) continue
      // Tìm câu sau cùng vì truy vấn kho câu chậm hơn hẳn việc xem thẻ đã có chưa
      if (direction === 'cloze' && !this.hasClozePool(base)) continue
      if (existing) {
        vocab.reviveCard(existing.id, base.contextSentence, now + DAY_MS)
        created++
      } else {
        const card = createEmptyCard(new Date(now + DAY_MS)) // thẻ phụ bắt đầu từ ngày mai
        vocab.insertCard(
          {
            profileId: base.profileId,
            contentId: base.contentId,
            direction,
            contextSentence: base.contextSentence,
            due: card.due.getTime(),
            stability: card.stability,
            difficulty: card.difficulty,
            elapsedDays: card.elapsed_days,
            scheduledDays: card.scheduled_days,
            learningSteps: card.learning_steps,
            reps: card.reps,
            lapses: card.lapses,
            state: card.state,
            lastReview: null,
            suspended: false
          },
          now
        )
        created++
      }
    }
    return created
  }

  /** Có câu để xoay vòng không. Không tính câu đã lưu: chỉ có câu đó thì lần ôn nào cũng hỏi lại đúng một câu */
  private hasClozePool(row: SrsCardRow): boolean {
    if (isPhraseId(row.contentId)) return false
    const lemma = this.deps.dictionary.entryById(row.contentId)?.lemma
    return (
      !!lemma && canCloze(lemma) && clozePool(lemma, clozeSources(this.deps, row).inputs).length > 0
    )
  }
}

function scheduleOf(row: SrsCardRow): CardSchedule {
  return {
    due: row.due,
    stability: row.stability,
    difficulty: row.difficulty,
    elapsedDays: row.elapsedDays,
    scheduledDays: row.scheduledDays,
    learningSteps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    lastReview: row.lastReview
  }
}

function toFsrsCard(row: SrsCardRow): Card {
  return {
    due: new Date(row.due),
    stability: row.stability,
    difficulty: row.difficulty,
    elapsed_days: row.elapsedDays,
    scheduled_days: row.scheduledDays,
    learning_steps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state,
    ...(row.lastReview ? { last_review: new Date(row.lastReview) } : {})
  }
}
