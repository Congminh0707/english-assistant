import { canCloze, makeCloze, normalizeAnswer } from '@shared/cards'
import type { ClozeSentences } from '@shared/schemas/ai'
import { AiBadReplyError, type AiService } from '../ai/AiService'
import type { DictionaryService } from '../content/DictionaryService'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import { localDayKey } from '../core/localDay'
import type { ClozeRepository } from '../db/repositories/ClozeRepository'
import type { VocabRepository } from '../db/repositories/VocabRepository'
import { sentenceLooksSensitive } from '../system/sensitive'
import type { ProfileService } from './ProfileService'
import type { SettingsService } from './SettingsService'
import type { Transaction } from './types'

const MAX_RUNS_PER_DAY = 5
const MIN_GAP_MS = 10 * 60_000
/** Số lượt CLI trong ngày còn lại sau lượt nền, để dành cho các tính năng người dùng tự bấm */
const CLI_CALLS_RESERVED = 10
const WORDS_PER_RUN = 6
const SENTENCES_PER_WORD = 5
const MAX_ATTEMPTS = 2
const MAX_SAVED_LENGTH = 300
const MAX_TEXT_LENGTH = 200
const MIN_WORDS = 4
const MAX_WORDS = 16

interface BatchWord {
  contentId: string
  word: string
  pos: string
  saved: string
}

/**
 * Nhờ Claude (chỉ qua Claude Code CLI) viết câu luyện cho thẻ điền từ, chạy nền sau khi người học nhận thẻ. Đây là chỗ
 * duy nhất app tự gửi dữ liệu học mà không cần bấm, nên chỉ chạy khi hồ sơ đã bật `review.aiSentences`; công tắc được
 * xét lại ngay trước khi gửi và trước khi lưu. Không ghi log từ, câu hay kết quả. docs/16 §5, docs/decisions.md #75.
 */
export class ClozeSentenceService {
  private running = false
  private scheduled = false
  /** Lúc sổ từ của mỗi hồ sơ được thấy là không có từ phù hợp, để không quét lại ở mọi thẻ */
  private readonly emptyAt = new Map<string, number>()

  constructor(
    private readonly deps: {
      ai: Pick<AiService, 'clozeSentences' | 'backgroundCliReady'>
      cloze: ClozeRepository
      vocab: VocabRepository
      dictionary: DictionaryService
      profiles: ProfileService
      settings: SettingsService
      clock: Clock
      transaction: Transaction
    }
  ) {}

  /** Hẹn một lượt nền sau khi việc hiện tại xong (kênh study:next đã trả thẻ). Không bao giờ ném lỗi. */
  kick(): void {
    if (this.scheduled || this.running) return
    this.scheduled = true
    setImmediate(() => {
      this.scheduled = false
      this.runOnce().catch(logFailure)
    })
  }

  /** Chạy một lượt nếu đủ điều kiện; trả về số câu đã lưu */
  async runOnce(): Promise<number> {
    if (this.running) return 0
    this.running = true
    try {
      return await this.run()
    } finally {
      this.running = false
    }
  }

  /** Bỏ một câu AI của hồ sơ đang dùng */
  drop(id: string): boolean {
    const { cloze, profiles, clock } = this.deps
    return cloze.drop(profiles.activeId(), id, clock.now())
  }

  private async run(): Promise<number> {
    const { ai, profiles, settings } = this.deps
    const profileId = profiles.activeId()
    // Công tắc xét trước mọi thứ: backgroundCliReady có thể chạy `claude auth status`
    if (!this.allowed(profileId) || !this.usageAllows() || this.recentlyEmpty(profileId)) return 0
    // Hỏi trước khi lượt này được đếm, nên phải còn dư thêm chính nó
    if (!(await ai.backgroundCliReady(CLI_CALLS_RESERVED + 1))) return 0

    if (profiles.activeId() !== profileId || !this.allowed(profileId)) return 0
    const batch = this.pickWords(profileId)
    if (!batch.length) {
      this.emptyAt.set(profileId, this.deps.clock.now())
      return 0
    }
    this.recordUsage() // ghi trước khi gọi: app có tắt đột ngột thì lượt này vẫn được tính
    const model = settings.get('ai.model')
    let refused = false
    const canSend = (): boolean => {
      refused = !(
        profiles.activeId() === profileId &&
        this.allowed(profileId) &&
        this.unchanged(profileId, batch).length === batch.length
      )
      return !refused
    }
    let reply: ClozeSentences
    try {
      reply = await ai.clozeSentences(
        {
          level: settings.get('learning.level'),
          words: batch.map(({ word, pos, saved }) => ({ word, pos, saved }))
        },
        canSend
      )
    } catch (err) {
      logFailure(err)
      if (refused) return 0 // chưa gửi gì: không ghi là đã thử
      this.saveFailure(profileId, batch, err instanceof AiBadReplyError)
      return 0
    }
    return this.saveReply(profileId, batch, reply, model)
  }

  /** Hồ sơ này (không nhất thiết đang dùng) đã bật công tắc và không phải của trẻ em */
  private allowed(profileId: string): boolean {
    const { settings, profiles } = this.deps
    if (!settings.getForProfile(profileId, 'review.aiSentences')) return false
    return profiles.list().some((p) => p.id === profileId && !p.isChild)
  }

  /** Các từ còn trong sổ với đúng câu của lô. Từ bị xoá rồi lưu lại với câu khác thì câu cũ và câu viết theo nó đều bỏ */
  private unchanged(profileId: string, batch: BatchWord[]): BatchWord[] {
    return batch.filter(({ contentId, saved }) => {
      const card = this.deps.vocab.findCardByContent(profileId, contentId, 'en_vi')
      return !!card && !card.deletedAt && card.contextSentence === saved
    })
  }

  private recentlyEmpty(profileId: string): boolean {
    const gap = this.deps.clock.now() - (this.emptyAt.get(profileId) ?? -Infinity)
    return gap >= 0 && gap < MIN_GAP_MS
  }

  /** Các từ gửi trong lượt này. Lọc bằng phép so chữ trước, tra từ điển sau vì tra từ rất thường gặp chậm. */
  private pickWords(profileId: string): BatchWord[] {
    const batch = new Map<string, BatchWord>()
    for (const { contentId, saved } of this.deps.cloze.candidates(profileId, MAX_ATTEMPTS)) {
      if (!saved?.trim() || saved.length > MAX_SAVED_LENGTH || sentenceLooksSensitive(saved))
        continue
      // Id chứa chính từ gốc viết thường (wordId): câu không chứa từ thì khỏi tra từ điển
      if (!makeCloze(saved, contentId.replace(/^word:en:/, ''))) continue
      const entry = this.deps.dictionary.entryById(contentId)
      if (!entry || !canCloze(entry.lemma) || !makeCloze(saved, entry.lemma)) continue
      const key = entry.lemma.toLowerCase()
      if (batch.has(key)) continue
      batch.set(key, { contentId, word: entry.lemma, pos: entry.pos.join(', '), saved })
      if (batch.size === WORDS_PER_RUN) break
    }
    return [...batch.values()]
  }

  private saveReply(
    profileId: string,
    batch: BatchWord[],
    reply: ClozeSentences,
    model: string
  ): number {
    const { cloze, clock } = this.deps
    const byWord = new Map<string, ClozeSentences['words'][number]>()
    for (const item of reply.words) {
      const key = item.word.trim().toLowerCase()
      if (!byWord.has(key)) byWord.set(key, item)
    }
    return this.save(profileId, batch, (word) => {
      const item = byWord.get(word.word.toLowerCase())
      const sentences = item ? usableSentences(item.sentences, word) : []
      const sense = item?.sense_vi.trim() ?? ''
      const senseVi = sentences.length && isShortLine(sense) ? sense : null
      const now = clock.now()
      cloze.recordAttempt(profileId, word.contentId, { answered: true, senseVi }, now)
      return cloze.insert(profileId, word.contentId, sentences, model, now)
    })
  }

  private saveFailure(profileId: string, batch: BatchWord[], answered: boolean): void {
    const { cloze, clock } = this.deps
    this.save(profileId, batch, ({ contentId }) => {
      cloze.recordAttempt(profileId, contentId, { answered, senseVi: null }, clock.now())
      return 0
    })
  }

  /**
   * Ghi kết quả cho hồ sơ đã bắt đầu lượt (hồ sơ đang dùng có thể đã khác). Hồ sơ đó đã tắt công tắc hoặc thành
   * hồ sơ trẻ em thì không ghi gì;
   * từ đã bị xoá khỏi sổ hoặc đổi câu trong lúc chờ thì bỏ qua, kể cả dòng theo dõi.
   */
  private save(profileId: string, batch: BatchWord[], write: (word: BatchWord) => number): number {
    return this.deps.transaction(() => {
      if (!this.allowed(profileId)) return 0
      return this.unchanged(profileId, batch).reduce((total, word) => total + write(word), 0)
    })
  }

  /** Bộ đếm 'YYYY-MM-DD:n:msLượtCuối'; hỏng thì coi như chưa chạy lần nào */
  private usage(): { day: string; count: number; last: number | null } {
    const day = localDayKey(this.deps.clock.now())
    const m = /^(\d{4}-\d{2}-\d{2}):(\d+):(\d+)$/.exec(
      this.deps.settings.get('review.aiSentencesUsage')
    )
    if (!m) return { day, count: 0, last: null }
    return { day, count: m[1] === day ? Number(m[2]) : 0, last: Number(m[3]) }
  }

  private usageAllows(): boolean {
    const { day, count, last } = this.usage()
    if (count >= MAX_RUNS_PER_DAY) return false
    if (last === null) return true
    const gap = this.deps.clock.now() - last
    // Đồng hồ máy bị lùi thì `last` ở tương lai: cùng ngày coi như vừa chạy, khác ngày thì bỏ qua để không chặn mãi
    return gap < 0 ? localDayKey(last) !== day : gap >= MIN_GAP_MS
  }

  private recordUsage(): void {
    const { day, count } = this.usage()
    this.deps.settings.set(
      'review.aiSentencesUsage',
      `${day}:${count + 1}:${this.deps.clock.now()}`
    )
  }
}

const isShortLine = (text: string): boolean =>
  text.length > 0 && text.length <= MAX_TEXT_LENGTH && !/[\r\n\u2028\u2029]/.test(text)

/** Bỏ từng câu hỏng, giữ các câu còn lại */
function usableSentences(
  sentences: Array<{ en: string; vi: string }>,
  { word, saved }: BatchWord
): Array<{ en: string; vi: string }> {
  const seen = new Set([normalizeAnswer(saved)])
  const out: Array<{ en: string; vi: string }> = []
  for (const raw of sentences) {
    if (out.length === SENTENCES_PER_WORD) break
    const en = raw.en.trim()
    const vi = raw.vi.trim()
    if (!isShortLine(en) || !isShortLine(vi)) continue
    const words = en.split(/\s+/).length
    if (words < MIN_WORDS || words > MAX_WORDS) continue
    const cloze = makeCloze(en, word)
    // Từ còn xuất hiện sau chỗ trống thì lộ đáp án (cùng quy tắc với clozePool)
    if (!cloze || makeCloze(cloze.after, word)) continue
    const key = normalizeAnswer(en)
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ en, vi })
  }
  return out
}

/** Chỉ ghi mã lỗi cố định: thông điệp lỗi có thể chứa dữ liệu của người dùng */
function logFailure(err: unknown): void {
  console.warn(`[cloze] background run failed: ${err instanceof AppError ? err.code : 'INTERNAL'}`)
}
