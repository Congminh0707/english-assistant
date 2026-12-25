import { checkTyped, makeCloze, suggestRating, type TypedResult } from '@shared/cards'
import type { StudyCard } from '@shared/schemas/study'

// Quyết định của phiên ôn cho thẻ điền từ, tách khỏi ReviewSession.vue để test được (docs/07-learning-modules.md).

export interface ClozeAttempt {
  /** ignore: ô trống, không làm gì · retry: cho gõ lại một lần · reveal: lộ đáp án */
  action: 'ignore' | 'retry' | 'reveal'
  result: TypedResult | null
}

/** Xử lý một lần gõ. Mức 'meaning' được thử lại một lần, vì từ khác cũng có thể hợp với câu. */
export function clozeAttempt(
  typed: string,
  answers: string[],
  state: { hint: StudyCard['clozeHint']; retried: boolean }
): ClozeAttempt {
  if (!typed.trim()) return { action: 'ignore', result: null }
  const result = checkTyped(typed, answers)
  const retry = result === 'wrong' && state.hint === 'meaning' && !state.retried
  return { action: retry ? 'retry' : 'reveal', result }
}

/** Mức chấm gợi ý. Bỏ qua ô gõ mà xem đáp án thì không gợi ý, trừ khi đã nhờ trợ giúp (tối đa là Khó). */
export function suggestedRating(result: TypedResult | null, helped: boolean): 1 | 2 | 3 | null {
  if (result === null) return helped ? 2 : null
  return suggestRating(result, helped)
}

/** Chỗ trống là một vạch dài cố định (không lộ số chữ cái) khi chưa lộ chữ nào và chưa trả lời */
export const isFixedBlank = (shownLetters: number, revealed: boolean): boolean =>
  !revealed && shownLetters === 0

/** Gợi ý là nghĩa của từ (câu không có bản dịch, main gửi tối đa hai nghĩa đầu) chứ không phải bản dịch câu */
export function hintIsMeaning(card: Pick<StudyCard, 'hint' | 'vi'>): boolean {
  const meanings = card.vi.map((v) => v.trim()).filter(Boolean)
  return card.hint !== null && card.hint === meanings.slice(0, 2).join('; ')
}

export interface ContextParts {
  before: string
  word: string
  after: string
}

/** Tách câu quanh từ cần học, kể cả dạng chia; `word` rỗng nếu không tìm thấy từ */
export function splitAroundWord(sentence: string, lemma: string): ContextParts {
  const cloze = makeCloze(sentence, lemma)
  if (cloze) return { before: cloze.before, word: cloze.answer, after: cloze.after }
  // Cụm từ, từ có gạch nối: makeCloze không khớp
  const at = sentence.toLowerCase().indexOf(lemma.toLowerCase())
  if (at < 0) return { before: sentence, word: '', after: '' }
  const end = at + lemma.length
  return {
    before: sentence.slice(0, at),
    word: sentence.slice(at, end),
    after: sentence.slice(end)
  }
}

/**
 * Câu người học đã lưu, tách quanh từ để tô đậm: mặt trước thẻ nhận diện, mặt sau thẻ điền từ.
 * null nếu không có câu, là dạng thẻ khác, hoặc thẻ điền từ vừa hỏi chính câu đó.
 */
export function contextPartsOf(
  card: Pick<StudyCard, 'context' | 'lemma' | 'direction' | 'isPhrase' | 'cloze'>
): ContextParts | null {
  if (!card.context || card.isPhrase) return null
  if (card.direction !== 'en_vi' && card.direction !== 'cloze') return null
  if (card.direction === 'cloze' && card.cloze?.source === 'saved') return null
  return splitAroundWord(card.context, card.lemma)
}
