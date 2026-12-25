import { describe, expect, it } from 'vitest'
import {
  clozeAttempt,
  contextPartsOf,
  hintIsMeaning,
  isFixedBlank,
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
    ['chưa trả lời, không trợ giúp: không gợi ý mức nào', null, false, null],
    ['xem đáp án sau khi đã nhờ trợ giúp: tối đa Khó', null, true, 2],
    ['đúng, không trợ giúp', 'correct', false, 3],
    ['đúng, có trợ giúp', 'correct', true, 2],
    ['sai, có trợ giúp', 'wrong', true, 1]
  ] as const)('%s', (_name, result, helped, want) =>
    expect(suggestedRating(result, helped)).toBe(want)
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

describe('splitAroundWord', () => {
  it.each([
    ['nguyên dạng', 'He seemed reluctant.', 'reluctant', 'He seemed ', 'reluctant', '.'],
    ['dạng chia', 'They are making tea.', 'make', 'They are ', 'making', ' tea.'],
    ['không khớp giữa từ khác', 'Education for a cat.', 'cat', 'Education for a ', 'cat', '.'],
    ['cụm từ', 'Please take off your hat.', 'take off', 'Please ', 'take off', ' your hat.'],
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
