import { createEmptyCard } from 'ts-fsrs'
import { withAuAnswers } from '@shared/auEnglish'
import {
  canCloze,
  clozeHintLevel,
  formatMeanings,
  isPhraseId,
  normalizeAnswer,
  pickCloze
} from '@shared/cards'
import { isPictureContentId, pickChoices, pictureIdOf } from '@shared/kids'
import { PICTURE_WORDS } from '@shared/pictures'
import type { SaveWordResult } from '@shared/schemas/dictionary'
import type {
  SaveManyResult,
  StudyCard,
  StudyNext,
  StudyOverview,
  StudyRateResult,
  StudyRating,
  WordListItem
} from '@shared/schemas/study'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import { localDayKey, localOffsetSeconds, startOfLocalDay } from '../core/localDay'
import type { DictionaryService } from '../content/DictionaryService'
import type { PhrasebookLibrary } from '../content/PhrasebookLibrary'
import type { SrsCardRow, VocabRepository } from '../db/repositories/VocabRepository'
import type { ProfileService } from './ProfileService'
import type { SettingsService } from './SettingsService'
import { clozeSources, type AiSentencesLookup, type SrsService } from './SrsService'
import type { Transaction } from './types'
import type { VocabService } from './VocabService'

const DAY_MS = 86_400_000
/** Chỉ xét streak trong ngần này ngày gần nhất */
const STREAK_WINDOW_DAYS = 400
const WORD_LIST_LIMIT = 1000
/** Số thẻ đến hạn lấy ra mỗi lần để tìm thẻ có nội dung hiển thị được */
const CANDIDATES = 12

/**
 * Cửa sổ Học tập: số liệu trang chủ, phiên ôn thẻ SRS (nhiều dạng thẻ → chấm 1–4, hoàn tác), sổ từ và quản lý thẻ.
 * Dùng chung SrsService với mascot nên lịch ôn và XP luôn thống nhất.
 */
export class StudyService {
  /** Thẻ vừa hiện: để thẻ kế tiếp không cùng câu ngữ cảnh / cùng kiểu hỏi liên tiếp */
  private shown: {
    cardId: string
    context: string | null
    direction: StudyCard['direction']
  } | null = null

  /** Thẻ nhận diện vừa chấm khi đang hỏi kiểu điền từ: hoàn tác thì hiện lại đúng kiểu đó */
  private ratedAsCloze: string | null = null

  /**
   * Câu đã lưu đã hiện trong ngày, để câu vừa thấy ở thẻ này không thành bài điền của thẻ khác. Giá trị là id thẻ
   * đã dùng câu làm bài điền (thẻ đó được dùng lại khi gọi lại / hoàn tác), null nếu câu chỉ hiện ra.
   */
  private shownSentences: { day: string; byText: Map<string, string | null> } = {
    day: '',
    byText: new Map()
  }

  constructor(
    private readonly deps: {
      vocab: VocabRepository
      vocabService: VocabService
      srs: SrsService
      dictionary: DictionaryService
      phrasebook: PhrasebookLibrary
      profiles: ProfileService
      settings: SettingsService
      clock: Clock
      transaction: Transaction
      aiSentences?: AiSentencesLookup
      /** Nguồn ngẫu nhiên cho xáo lựa chọn (test truyền giá trị cố định) */
      random?: () => number
    }
  ) {}

  overview(): StudyOverview {
    const { vocab, profiles, clock, srs, dictionary } = this.deps
    const profileId = profiles.activeId()
    const now = clock.now()
    const offsetSeconds = localOffsetSeconds(now)
    const todayStart = startOfLocalDay(now)
    return {
      dueCount: srs.dueCount(),
      totalCards: vocab.countCards(profileId),
      learnedCards: vocab.countLearned(profileId),
      reviewedToday: vocab.countReviewsSince(profileId, todayStart),
      streakDays: computeStreak(
        vocab.reviewDays(profileId, now - STREAK_WINDOW_DAYS * DAY_MS, offsetSeconds),
        localDayKey(now)
      ),
      packMissing: !dictionary.available()
    }
  }

  /** Thẻ đến hạn kế tiếp; bỏ qua thẻ không còn nội dung hiển thị được (từ không còn trong gói từ điển) */
  next(): StudyNext {
    const { srs } = this.deps
    const dueCount = srs.dueCount()
    const last = this.shown
    let pick: { row: SrsCardRow; card: StudyCard } | null = null
    // Dựng thẻ lần lượt và dừng khi đã chọn được, vì tìm câu cho thẻ điền từ có thể chậm
    for (const row of srs.dueCards(CANDIDATES)) {
      // Tránh liên tiếp các từ lưu từ cùng một câu ngữ cảnh khi còn thẻ khác để hỏi
      const settled = !last || row.id === last.cardId || !sameSentence(row, last)
      if (pick && !settled) continue
      const card = this.toCard(row, this.askAsCloze(row))
      if (!card) continue
      pick = { row, card }
      if (settled) break
    }
    if (!pick) return { card: null, dueCount }
    this.setShown(pick.row, pick.card)
    return { card: pick.card, dueCount }
  }

  /**
   * Từ lưu từ một câu: các thẻ nhận diện (en_vi) đã gặp rồi sẽ xen kiểu "điền từ" để không hỏi cùng một kiểu nhiều
   * lần liên tiếp. Câu đem ra điền lấy trong kho, không phải câu đã lưu; kho trống thì toCard giữ kiểu hỏi nghĩa.
   * Thẻ mới luôn hỏi nghĩa trước. Chấm điểm vẫn tính vào thẻ gốc.
   */
  private askAsCloze(row: SrsCardRow): boolean {
    const last = this.shown
    if (
      row.direction !== 'en_vi' ||
      row.state === 0 ||
      !row.contextSentence ||
      isPhraseId(row.contentId)
    )
      return false
    if (!last) return false
    if (last.cardId === row.id) return last.direction === 'cloze'
    return last.direction === 'en_vi'
  }

  /** Các câu đã hiện hôm nay; sang ngày cục bộ mới thì bắt đầu lại */
  private sentencesToday(): Map<string, string | null> {
    const day = localDayKey(this.deps.clock.now())
    if (this.shownSentences.day !== day) this.shownSentences = { day, byText: new Map() }
    return this.shownSentences.byText
  }

  private setShown(row: SrsCardRow, card: StudyCard): void {
    this.shown = { cardId: row.id, context: row.contextSentence, direction: card.direction }
    this.markShown(row, card)
  }

  /** Mọi thẻ của từ có câu đã lưu đều hiện câu đó (mặt trước hoặc sau khi trả lời) nên luôn đánh dấu */
  private markShown(row: SrsCardRow, card: StudyCard): void {
    const key = sentenceKey(row)
    if (!key) return
    const today = this.sentencesToday()
    if (card.cloze?.source === 'saved') today.set(key, row.id)
    else if (!today.has(key)) today.set(key, null) // không ghi đè id thẻ đã dùng câu làm bài điền
  }

  /** Câu cho lần điền từ này; null nếu không còn câu nào để hỏi */
  private pickSentence(
    row: SrsCardRow,
    lemma: string,
    asCloze: boolean
  ): { cloze: NonNullable<StudyCard['cloze']>; vi: string | null; senseVi: string | null } | null {
    if (!canCloze(lemma)) return null
    const key = sentenceKey(row)
    const today = this.sentencesToday()
    const savedAllowed = !asCloze && !!key && (!today.has(key) || today.get(key) === row.id)
    const { inputs, senseVi } = clozeSources(this.deps, row)
    const picked = pickCloze(lemma, inputs, { reps: row.reps, savedAllowed })
    if (!picked) return null
    const { before, after, answer, source, sentenceId, vi } = picked
    return {
      cloze: { before, after, answer, source, sentenceId },
      vi,
      senseVi: source === 'ai' ? senseVi : null
    }
  }

  rate(cardId: string, rating: StudyRating, elapsedMs: number): StudyRateResult {
    const { intervalDays } = this.deps.srs.review(cardId, rating, { elapsedMs, source: 'study' })
    const shown = this.shown
    this.ratedAsCloze = shown?.cardId === cardId && shown.direction === 'cloze' ? cardId : null
    return { intervalDays, dueCount: this.deps.srs.dueCount() }
  }

  /** Hoàn tác lần chấm gần nhất rồi hiện lại đúng thẻ đó; card = null nếu không có gì để hoàn tác */
  undo(): StudyNext {
    const { srs, vocab, profiles } = this.deps
    const cardId = srs.undoLast()
    const row = cardId ? vocab.findCard(profiles.activeId(), cardId) : undefined
    const asCloze = row?.direction === 'en_vi' && row.id === this.ratedAsCloze
    const card = row ? this.toCard(row, asCloze) : null
    if (row && card) this.setShown(row, card)
    return { card, dueCount: srs.dueCount() }
  }

  /** Sổ từ của người dùng, mới lưu trước */
  words(): WordListItem[] {
    const { vocab, profiles } = this.deps
    const profileId = profiles.activeId()
    const siblings = vocab.siblingCounts(profileId)
    return vocab
      .listCards(profileId, WORD_LIST_LIMIT)
      .map((row) => this.toWordItem(row, siblings.get(row.contentId) ?? 0))
  }

  removeWord(contentId: string): boolean {
    return this.deps.vocabService.remove(contentId)
  }

  /** Tạm dừng / tiếp tục ôn mọi thẻ của một từ */
  setSuspended(contentId: string, suspended: boolean): boolean {
    const { vocab, profiles, clock } = this.deps
    return vocab.setSuspended(profiles.activeId(), contentId, suspended, clock.now())
  }

  /**
   * Đặt lại tiến độ của từ: thẻ gốc về "mới", các thẻ phụ bị gỡ (sẽ tạo lại khi từ thuộc lần nữa).
   * Thẻ hình của bé ('pic:<id>') chỉ có một thẻ audio_picture: đặt lại thẻ đó, không gỡ gì thêm.
   */
  resetWord(contentId: string): boolean {
    const { vocab, profiles, clock, transaction } = this.deps
    const picture = isPictureContentId(contentId)
    return transaction(() => {
      const profileId = profiles.activeId()
      const row = vocab.findCardByContent(profileId, contentId, picture ? 'audio_picture' : 'en_vi')
      if (!row || row.deletedAt) return false
      const now = clock.now()
      const fresh = createEmptyCard(new Date(now))
      vocab.updateSchedule(
        row.id,
        {
          due: fresh.due.getTime(),
          stability: fresh.stability,
          difficulty: fresh.difficulty,
          elapsedDays: fresh.elapsed_days,
          scheduledDays: fresh.scheduled_days,
          learningSteps: fresh.learning_steps,
          reps: fresh.reps,
          lapses: fresh.lapses,
          state: fresh.state,
          lastReview: null
        },
        now
      )
      // softDeleteSiblings gỡ mọi thẻ không phải en_vi của contentId — với thẻ hình sẽ gỡ chính thẻ vừa đặt lại
      if (!picture) vocab.softDeleteSiblings(profileId, contentId, now)
      return true
    })
  }

  /** Tạo thẻ phụ cho các từ đã thuộc (sau khi bật thêm hướng thẻ trong cài đặt) */
  backfill(): Promise<number> {
    return this.deps.srs.backfillSiblings()
  }

  /** Lưu nhiều từ một lúc (vd các từ khó của bài đọc): tra từ điển để lấy từ gốc, tạo thẻ cho từ mới */
  saveMany(items: Array<{ text: string; context?: string | null }>): SaveManyResult {
    const { dictionary, vocabService, profiles } = this.deps
    const options = { childSafe: profiles.active().isChild }
    const result: SaveManyResult = { saved: 0, already: 0, missing: 0 }
    for (const item of items) {
      const entry = dictionary.lookup(item.text, undefined, options).entries[0]
      if (!entry || entry.via === 'search') {
        result.missing++
        continue
      }
      const saved = vocabService.save({
        contentId: entry.id,
        text: entry.lemma,
        context: item.context ?? null
      })
      if (saved.isNew) result.saved++
      else result.already++
    }
    return result
  }

  /** Lưu một mẫu câu của Phrasebook vào sổ thẻ */
  savePhrase(contentId: string): SaveWordResult {
    const phrase = this.deps.phrasebook.find(contentId)
    if (!phrase) throw new AppError('NOT_FOUND', 'errors.notFound')
    return this.deps.vocabService.save({ contentId, text: phrase.en, context: null })
  }

  /** Dựng thẻ hiển thị từ một dòng srs_cards; null nếu không còn nội dung (từ/mẫu câu đã bị gỡ) */
  private toCard(row: SrsCardRow, asCloze = false): StudyCard | null {
    const { dictionary, phrasebook, srs } = this.deps
    const base = {
      cardId: row.id,
      context: row.contextSentence,
      isNew: row.state === 0,
      choices: null as string[] | null,
      choiceAnswer: null as number | null,
      clozeHint: 'full' as StudyCard['clozeHint'],
      senseVi: null as string | null,
      intervals: srs.previewIntervals(row.id)
    }

    if (isPhraseId(row.contentId)) {
      const phrase = phrasebook.find(row.contentId)
      if (!phrase) return null
      const direction = row.direction === 'cloze' ? 'en_vi' : toDirection(row.direction)
      return {
        ...base,
        direction,
        lemma: phrase.en,
        ipaUs: null,
        ipaUk: null,
        pos: ['phrase'],
        level: phrase.level ?? 'A2_1',
        vi: [phrase.vi],
        viGenerated: false,
        senses: [],
        examples: [],
        context: phrase.note ?? null,
        cloze: null,
        answers: withAuAnswers(direction, [phrase.en]),
        hint: null,
        isPhrase: true,
        choices: null,
        choiceAnswer: null
      }
    }

    if (isPictureContentId(row.contentId)) return this.toPictureCard(row, base)

    const childSafe = this.deps.profiles.active().isChild
    const entry = dictionary.entryById(row.contentId, { childSafe })
    if (!entry) return null
    let direction = asCloze ? 'cloze' : toDirection(row.direction)
    let cloze: StudyCard['cloze'] = null
    let hint: string | null = null
    let answers = [entry.lemma]
    if (direction === 'cloze') {
      const picked = this.pickSentence(row, entry.lemma, asCloze)
      if (picked) {
        cloze = picked.cloze
        hint = picked.vi ?? (formatMeanings(entry.vi) || null)
        answers = [picked.cloze.answer, entry.lemma]
        base.clozeHint = clozeHintLevel(row.stability)
        base.senseVi = picked.senseVi
      } else {
        // Hết câu: thẻ điền từ chuyển sang nhìn nghĩa gõ từ (vẫn phải nhớ ra từ), thẻ nhận diện thì hỏi nghĩa như cũ
        direction = asCloze ? 'en_vi' : 'vi_en'
      }
    }
    // Thẻ nhận diện: thêm trắc nghiệm 4 nghĩa (cùng định dạng nghĩa với mascot) nếu bật trong cài đặt
    const choices =
      direction === 'en_vi' && this.deps.settings.get('review.choices')
        ? this.buildChoices(row.contentId)
        : null
    return {
      ...base,
      ...(choices ?? {}),
      direction,
      lemma: entry.lemma,
      ipaUs: entry.ipaUs,
      ipaUk: entry.ipaUk,
      pos: entry.pos,
      level: entry.level,
      vi: entry.vi,
      viGenerated: entry.viGenerated,
      senses: entry.senses,
      examples: entry.examples,
      cloze,
      answers: withAuAnswers(direction, answers),
      hint,
      isPhrase: false
    }
  }

  /**
   * Thẻ hình của bé ('pic:<id>', hướng audio_picture — tạo ở bài học cùng phụ huynh / bản đồ thế giới): ôn kiểu
   * "nghe → chạm hình" như KidsReview. Thẻ mang `pictureId` (giao diện hiện đúng hình này, không tra theo lemma vì hai
   * hình có thể cùng từ) và `pictureChoices`: 4 hình, ưu tiên hình bé đã học, thiếu thì hình bất kỳ; bỏ hình đọc giống
   * đáp án (nghe "orange" không phân biệt được quả cam với màu cam). null nếu hình không còn trong PICTURE_WORDS.
   */
  private toPictureCard(
    row: SrsCardRow,
    base: Pick<StudyCard, 'cardId' | 'context' | 'isNew' | 'intervals' | 'clozeHint' | 'senseVi'>
  ): StudyCard | null {
    const pictureId = pictureIdOf(row.contentId)
    const word = PICTURE_WORDS[pictureId]
    if (!word) return null
    const sound = word.en.toLowerCase()
    const sameSound = (id: string): boolean =>
      id !== pictureId && PICTURE_WORDS[id]?.en.toLowerCase() === sound
    const learned = this.deps.vocab
      .contentIdsByDirection(this.deps.profiles.activeId(), 'audio_picture')
      .map(pictureIdOf)
      .filter((id) => PICTURE_WORDS[id] && !sameSound(id))
    const random = this.deps.random ?? Math.random
    // Lấy dư rồi lọc: nhóm dự phòng của pickChoices có thể đưa lại hình cùng từ; giữ đáp án + 3 hình khác
    const others = pickChoices(pictureId, learned, 8, random).filter(
      (id) => id !== pictureId && PICTURE_WORDS[id] && !sameSound(id)
    )
    const pictureChoices = [pictureId, ...others.slice(0, 3)]
    for (let i = pictureChoices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[pictureChoices[i], pictureChoices[j]] = [pictureChoices[j], pictureChoices[i]]
    }
    return {
      ...base,
      direction: 'en_vi',
      lemma: word.en,
      ipaUs: null,
      ipaUk: null,
      pos: [],
      level: 'PA1_1',
      vi: [word.vi],
      viGenerated: false,
      senses: [],
      examples: [],
      context: null,
      cloze: null,
      answers: [word.en],
      hint: null,
      isPhrase: false,
      choices: null,
      choiceAnswer: null,
      pictureId,
      pictureChoices
    }
  }

  /** 4 lựa chọn nghĩa (đã xáo) + chỉ số đáp án đúng; null nếu không dựng được (từ không có nghĩa / ít từ nhiễu) */
  private buildChoices(contentId: string): { choices: string[]; choiceAnswer: number } | null {
    const { dictionary, profiles } = this.deps
    const data = dictionary.quizData(contentId, { childSafe: profiles.active().isChild })
    if (!data || data.distractors.length < 3) return null
    const options = [data.correct, ...data.distractors]
    for (let i = options.length - 1; i > 0; i--) {
      const j = Math.floor((this.deps.random ?? Math.random)() * (i + 1))
      ;[options[i], options[j]] = [options[j], options[i]]
    }
    return { choices: options, choiceAnswer: options.indexOf(data.correct) }
  }

  private toWordItem(row: SrsCardRow, siblings: number): WordListItem {
    const { dictionary, phrasebook } = this.deps
    const common = {
      cardId: row.id,
      contentId: row.contentId,
      state: row.state,
      due: row.due,
      reps: row.reps,
      lapses: row.lapses,
      savedAt: row.createdAt,
      suspended: row.suspended,
      siblings
    }
    if (isPhraseId(row.contentId)) {
      const phrase = phrasebook.find(row.contentId)
      return {
        ...common,
        lemma: phrase?.en ?? row.contentId,
        vi: phrase?.vi ?? null,
        level: phrase?.level ?? null,
        isPhrase: true
      }
    }
    if (isPictureContentId(row.contentId)) {
      const word = PICTURE_WORDS[pictureIdOf(row.contentId)]
      return {
        ...common,
        lemma: word?.en ?? pictureIdOf(row.contentId),
        vi: word?.vi ?? null,
        level: null,
        isPhrase: false
      }
    }
    const entry = dictionary.entryById(row.contentId)
    return {
      ...common,
      lemma: entry?.lemma ?? row.contentId.replace(/^word:en:/, ''),
      vi: entry?.vi.slice(0, 3).join('; ') || null,
      level: entry?.level ?? null,
      isPhrase: false
    }
  }
}

/** Khoá của câu đã lưu trong shownSentences (theo hồ sơ, vì mỗi hồ sơ là một người học); null nếu từ không có câu */
function sentenceKey(row: SrsCardRow): string | null {
  return row.contextSentence && `${row.profileId}|${normalizeAnswer(row.contextSentence)}`
}

/** Hai thẻ lưu từ cùng một câu ngữ cảnh */
function sameSentence(row: SrsCardRow, last: { cardId: string; context: string | null }): boolean {
  return last.context !== null && row.contextSentence === last.context
}

function toDirection(direction: SrsCardRow['direction']): StudyCard['direction'] {
  return direction === 'audio_picture' ? 'en_vi' : direction
}

/**
 * Số ngày liên tiếp có ôn từ. `days` là các ngày YYYY-MM-DD có ôn, mới nhất trước.
 * Hôm nay chưa ôn thì streak vẫn còn tới hết hôm nay (tính từ hôm qua).
 */
export function computeStreak(days: string[], today: string): number {
  const set = new Set(days)
  const cursor = new Date(`${today}T00:00:00Z`)
  if (!set.has(today)) cursor.setUTCDate(cursor.getUTCDate() - 1)
  let streak = 0
  while (set.has(cursor.toISOString().slice(0, 10))) {
    streak++
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  }
  return streak
}
