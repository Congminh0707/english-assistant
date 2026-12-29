import { describe, expect, it } from 'vitest'
import {
  clozeAttempt,
  contextPartsOf,
  enterCanRate,
  hintIsMeaning,
  isFixedBlank,
  READ_ANSWER_MS,
  sayItHelps,
  splitAroundWord,
  suggestedRating
} from './clozeAttempt'

const answers = ['reluctant']

describe('clozeAttempt', () => {
  it.each([
    ['mức full, ô trống', '', 'full', false, 'ignore', null],
    ['mức meaning, chỉ có khoảng trắng', '   ', 'meaning', false, 'ignore', null],
    ['bấm Enter hai lần sau khi sai: không mất lượt thử lại', '', 'meaning', true, 'ignore', null],
    ['mức meaning, sai lần đầu', 'happy', 'meaning', false, 'retry', 'wrong'],
    ['mức meaning, sai lần hai', 'happy', 'meaning', true, 'reveal', 'wrong'],
    ['mức full, sai', 'happy', 'full', false, 'reveal', 'wrong'],
    ['mức meaning, gần đúng', 'reluctent', 'meaning', false, 'reveal', 'close'],
    ['mức meaning, đúng', 'Reluctant ', 'meaning', false, 'reveal', 'correct'],
    ['mức meaning, đúng ở lần thử lại', 'reluctant', 'meaning', true, 'reveal', 'correct']
  ] as const)('%s', (_name, typed, hint, retried, action, result) => {
    expect(clozeAttempt(typed, answers, { hint, retried })).toEqual({ action, result })
  })
})

describe('suggestedRating', () => {
  it.each([
    ['đúng, không trợ giúp', 'correct', false, true, 3],
    ['đúng, có trợ giúp', 'correct', true, true, 2],
    ['sai, có trợ giúp', 'wrong', true, true, 1],
    ['có ô gõ, bấm gợi ý rồi bỏ cuộc', null, true, true, 1],
    ['có ô gõ, bỏ cuộc ngay', null, false, true, 1],
    ['tắt gõ, có trợ giúp: tối đa Khó', null, true, false, 2],
    ['tắt gõ, không trợ giúp: không gợi ý mức nào', null, false, false, null]
  ] as const)('%s', (_name, result, helped, typing, want) =>
    expect(suggestedRating(result, { helped, typing })).toBe(want)
  )

  it('gõ sai, được thử lại rồi bỏ cuộc → Quên', () => {
    const first = clozeAttempt('happy', answers, { hint: 'meaning', retried: false })
    expect(first.action).toBe('retry')
    // Khi thử lại, phiên ôn chưa ghi kết quả và tính là đã nhờ trợ giúp
    expect(suggestedRating(null, { helped: true, typing: true })).toBe(1)
  })
})

describe('enterCanRate', () => {
  it.each([
    ['sai, Enter ngay sau khi lộ đáp án', 1, READ_ANSWER_MS - 1, false, false],
    ['sai, đã đủ thời gian đọc', 1, READ_ANSWER_MS, false, true],
    ['sai, giữ phím Enter', 1, READ_ANSWER_MS * 5, true, false],
    ['đúng: chấm ngay', 3, 0, false, true],
    ['không có mức gợi ý: chấm ngay', null, 0, false, true]
  ] as const)('%s', (_name, suggested, shownMs, repeat, want) =>
    expect(enterCanRate(suggested, { shownMs, repeat })).toBe(want)
  )
})

describe('isFixedBlank', () => {
  it.each([
    ['chưa lộ chữ nào', 0, false, true],
    ['đã lộ chữ đầu', 1, false, false],
    ['đã trả lời', 0, true, false]
  ] as const)('%s', (_name, shown, revealed, want) =>
    expect(isFixedBlank(shown, revealed)).toBe(want)
  )
})

describe('hintIsMeaning', () => {
  it.each([
    ['câu có bản dịch', 'Cô ấy miễn cưỡng về sớm.', false],
    ['không có bản dịch: hai nghĩa đầu', 'miễn cưỡng; ngần ngại', true],
    ['không có gợi ý', null, false]
  ])('%s', (_name, hint, want) =>
    expect(hintIsMeaning({ hint, vi: ['miễn cưỡng', ' ngần ngại ', 'lưỡng lự'] })).toBe(want)
  )
})

describe('sayItHelps', () => {
  it.each([
    ['Việt→Anh, nghe mẫu', 'vi_en', 'listen', true],
    ['Việt→Anh, chấm xong', 'vi_en', 'scored', true],
    ['điền từ, nghe mẫu', 'cloze', 'listen', true],
    ['nghe-gõ, nghe mẫu: đề bài đã đọc từ', 'audio_en', 'listen', false],
    ['nghe-gõ, chấm xong: hiện chữ của từ', 'audio_en', 'scored', true],
    ['nhận diện: từ đã hiện sẵn', 'en_vi', 'scored', false]
  ] as const)('%s', (_name, direction, event, want) =>
    expect(sayItHelps(direction, event)).toBe(want)
  )
})

describe('splitAroundWord', () => {
  it.each([
    ['nguyên dạng', 'He seemed reluctant.', 'reluctant', 'He seemed ', 'reluctant', '.'],
    ['dạng chia', 'They are making tea.', 'make', 'They are ', 'making', ' tea.'],
    ['không khớp giữa từ khác', 'Education for a cat.', 'cat', 'Education for a ', 'cat', '.'],
    ['cụm từ', 'Please take off your hat.', 'take off', 'Please ', 'take off', ' your hat.'],
    ['không tô giữa từ khác', 'We ate a great meal.', 'eat', 'We ate a great meal.', '', ''],
    ['không có từ', 'I went home.', 'go', 'I went home.', '', '']
  ])('%s', (_name, sentence, lemma, before, word, after) =>
    expect(splitAroundWord(sentence, lemma)).toEqual({ before, word, after })
  )
})

describe('contextPartsOf', () => {
  const card = {
    context: 'He seemed reluctant.',
    lemma: 'reluctant',
    direction: 'cloze' as const,
    isPhrase: false
  }
  const cloze = { before: '', after: '', answer: 'reluctant', sentenceId: null }

  it('thẻ điền từ: có câu đã lưu khi câu vừa hỏi là câu khác, ẩn khi chính là câu đó', () => {
    const word = 'reluctant'
    expect(contextPartsOf({ ...card, cloze: { ...cloze, source: 'dictionary' } })).toMatchObject({
      word
    })
    expect(contextPartsOf({ ...card, cloze: { ...cloze, source: 'saved' } })).toBeNull()
  })

  it('chỉ dùng cho thẻ nhận diện và thẻ điền từ', () => {
    expect(contextPartsOf({ ...card, direction: 'en_vi', cloze: null })).not.toBeNull()
    expect(contextPartsOf({ ...card, direction: 'vi_en', cloze: null })).toBeNull()
  })
})
