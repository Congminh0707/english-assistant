import { isPhraseId } from '@shared/cards'
import { levelAndNext } from '@shared/learning'
import {
  QUICK_WORD_DISCOVER,
  quickWordSlots,
  takeQuickWord,
  type QuickWordCard
} from '@shared/quickWords'
import type { NewWordQuiz, Quiz, QuizAnswerResult } from '@shared/schemas/quiz'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import type { DictionaryService } from '../content/DictionaryService'
import type { SrsCardRow, VocabRepository } from '../db/repositories/VocabRepository'
import type { ProfileService } from './ProfileService'
import type { SettingsService } from './SettingsService'
import type { SrsRating, SrsService } from './SrsService'

/** Trả lời đúng trong thời gian này → "Được"; chậm hơn → "Khó" */
const FAST_ANSWER_MS = 6000
/** Câu hỏi chưa trả lời bị bỏ sau thời gian này */
const QUIZ_TTL_MS = 30 * 60_000
/** Trần thẻ đến hạn đưa vào vòng hỏi (sổ cá nhân; phần còn lại vẫn được xoay dạng nhớ lại) */
const DECK_SCAN = 2000

interface PendingReview {
  kind: 'review'
  cardId: string
  correctIndex: number
  correctText: string
  createdAt: number
}

/**
 * Micro-learning qua mascot (docs/01-features.md D1–D2, docs/07, decisions #70):
 * xoay cả sổ từ đã lưu — mỗi từ một lần trong một vòng, từ đến hạn / hay quên có thêm suất sau khi hết vòng.
 * Từ đến hạn hỏi trắc nghiệm (chấm FSRS); từ chưa đến hạn chỉ hiện nghĩa. Hết từ cần hỏi thì xen một từ mới.
 * Đáp án đúng chỉ nằm ở main; renderer gửi lựa chọn, main chấm và cập nhật lịch FSRS.
 */
export class MicroLearningService {
  private readonly pending = new Map<string, PendingReview>()
  /** Hàng của vòng hiện tại. Mất khi tắt app — vòng sau xáo lại. */
  private queue: string[] = []
  /** Từ vừa hiện, để vòng mới không mở đầu bằng đúng từ đó */
  private lastCardId: string | null = null
  private seq = 0

  constructor(
    private readonly deps: {
      srs: SrsService
      dictionary: DictionaryService
      vocab: VocabRepository
      profiles: ProfileService
      settings: SettingsService
      clock: Clock
      random?: () => number
    }
  ) {}

  /** Câu hỏi tiếp theo cho mascot, hoặc null nếu chưa có gói từ điển / không chọn được từ */
  next(): Quiz | null {
    this.noteSkipped()
    this.cleanup()
    return this.nextFromSaved() ?? this.nextNewWord()
  }

  answer(quizId: string, choiceIndex: number, elapsedMs: number): QuizAnswerResult {
    const quiz = this.pending.get(quizId)
    if (!quiz) throw new AppError('NOT_FOUND', 'errors.notFound')
    this.pending.delete(quizId)
    const correct = choiceIndex === quiz.correctIndex
    const rating: SrsRating = !correct ? 1 : elapsedMs <= FAST_ANSWER_MS ? 3 : 2
    const { intervalDays } = this.deps.srs.review(quiz.cardId, rating, {
      elapsedMs,
      source: 'mascot'
    })
    return {
      correct,
      correctIndex: quiz.correctIndex,
      correctText: quiz.correctText,
      intervalDays
    }
  }

  /** Bỏ qua câu đang mở: nếu từ đó không còn suất trong vòng thì xếp một suất xuống cuối */
  private noteSkipped(): void {
    const now = this.deps.clock.now()
    for (const [quizId, q] of this.pending) {
      this.pending.delete(quizId)
      if (now - q.createdAt > QUIZ_TTL_MS) continue
      if (!this.queue.includes(q.cardId)) this.queue.push(q.cardId)
    }
  }

  /**
   * Một từ trong sổ. Từ cần hỏi đứng trước; mỗi từ một lần trước khi từ yếu có suất thêm.
   * Không có từ cần hỏi thì sau một lượt cả sổ sẽ xen một từ mới.
   */
  private nextFromSaved(): Quiz | null {
    const now = this.deps.clock.now()
    const deck = this.savedDeck(now)
    if (!deck.cards.length) {
      this.queue = []
      return null
    }
    const extras = deck.cards.every((c) => c.slots === 1) ? [QUICK_WORD_DISCOVER] : []
    const random = this.deps.random ?? Math.random
    const avoid = this.lastCardId ? [this.lastCardId] : []
    const tries = deck.cards.length + extras.length + 1
    for (let n = 0; n < tries; n++) {
      const step = takeQuickWord(deck.cards, this.queue, random, { avoid, extras })
      this.queue = step.queue
      if (!step.id) return null
      if (step.id === QUICK_WORD_DISCOVER) {
        const fresh = this.nextNewWord()
        if (fresh) return fresh
        continue
      }
      const row = deck.byId.get(step.id)
      if (!row) continue
      const quiz = this.showSaved(row, deck.gradeable.has(row.id))
      if (!quiz) continue
      this.lastCardId = row.id
      return quiz
    }
    return null
  }

  private savedDeck(now: number): {
    cards: QuickWordCard[]
    byId: Map<string, SrsCardRow>
    gradeable: Set<string>
  } {
    const { vocab, profiles, settings, srs } = this.deps
    const profileId = profiles.activeId()
    const minutes = settings.get('review.hideMinutes')
    const buried =
      minutes > 0
        ? vocab.contentIdsReviewedSince(profileId, now - minutes * 60_000)
        : new Set<string>()
    const gradeable = new Set(srs.dueCards(DECK_SCAN, ['en_vi']).map((row) => row.id))
    const byId = new Map<string, SrsCardRow>()
    const cards: QuickWordCard[] = []
    for (const row of vocab.cardsByDirection(profileId, 'en_vi')) {
      if (row.suspended || isPhraseId(row.contentId) || buried.has(row.contentId)) continue
      byId.set(row.id, row)
      cards.push({ id: row.id, slots: quickWordSlots(row, now, gradeable.has(row.id)) })
    }
    return { cards, byId, gradeable }
  }

  /** Từ đến hạn: trắc nghiệm. Còn lại: hiện nghĩa, không chấm lịch. */
  private showSaved(row: SrsCardRow, gradeable: boolean): Quiz | null {
    if (gradeable && row.due <= this.deps.clock.now()) {
      const data = this.deps.dictionary.quizData(row.contentId, this.dictionaryOptions())
      if (data && data.distractors.length >= 1) {
        const choices = this.shuffle([data.correct, ...data.distractors])
        const id = this.newId('review')
        this.pending.set(id, {
          kind: 'review',
          cardId: row.id,
          correctIndex: choices.indexOf(data.correct),
          correctText: data.correct,
          createdAt: this.deps.clock.now()
        })
        return {
          kind: 'review',
          id,
          lemma: data.entry.lemma,
          ipa: data.entry.ipaUs ?? data.entry.ipaUk,
          pos: data.entry.pos,
          choices,
          dueCount: this.deps.srs.dueCount(['en_vi'])
        }
      }
    }
    const entry = this.deps.dictionary.entryById(row.contentId, this.dictionaryOptions())
    if (!entry || entry.vi.length === 0) return null
    return {
      kind: 'recall',
      id: this.newId('recall'),
      lemma: entry.lemma,
      ipa: entry.ipaUs ?? entry.ipaUk,
      pos: entry.pos,
      vi: entry.vi.slice(0, 3),
      example: entry.examples[0] ?? null
    }
  }

  private nextNewWord(): NewWordQuiz | null {
    const level = this.deps.settings.get('learning.level')
    const saved = new Set(this.deps.vocab.savedContentIdList(this.deps.profiles.activeId()))
    const entry = this.deps.dictionary.randomWord(
      levelAndNext(level),
      saved,
      this.dictionaryOptions()
    )
    if (!entry) return null
    return {
      kind: 'new',
      id: this.newId('new'),
      wordId: entry.id,
      lemma: entry.lemma,
      ipa: entry.ipaUs ?? entry.ipaUk,
      pos: entry.pos,
      level: entry.level,
      vi: entry.vi.slice(0, 3),
      example: entry.examples[0] ?? null
    }
  }

  /** Profile trẻ em không được hỏi/gợi ý từ nhạy cảm */
  private dictionaryOptions(): { childSafe: boolean } {
    return { childSafe: this.deps.profiles.active().isChild }
  }

  private shuffle<T>(items: T[]): T[] {
    const rnd = this.deps.random ?? Math.random
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1))
      ;[out[i], out[j]] = [out[j], out[i]]
    }
    return out
  }

  private newId(kind: string): string {
    return `quiz:${kind}:${this.deps.clock.now()}:${++this.seq}`
  }

  private cleanup(): void {
    const now = this.deps.clock.now()
    for (const [id, q] of this.pending) if (now - q.createdAt > QUIZ_TTL_MS) this.pending.delete(id)
  }
}
