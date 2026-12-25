import { describe, expect, it } from 'vitest'
import {
  canCloze,
  checkTyped,
  clozeHintLevel,
  clozePool,
  isPhraseId,
  makeCloze,
  normalizeAnswer,
  phraseContentId,
  phraseHash,
  pickCloze,
  suggestRating,
  type ClozeCandidate,
  type PickedCloze
} from './cards'

describe('makeCloze', () => {
  it('khoét từ cần học, giữ nguyên dạng trong câu', () => {
    expect(makeCloze('I want to learn English.', 'learn')).toEqual({
      before: 'I want to ',
      after: ' English.',
      answer: 'learn'
    })
    expect(makeCloze('She walked home yesterday.', 'walk')).toMatchObject({ answer: 'walked' })
    expect(makeCloze('He is running fast.', 'run')).toMatchObject({ answer: 'running' })
    expect(makeCloze('The babies are asleep.', 'baby')).toMatchObject({ answer: 'babies' })
    expect(makeCloze('They are making tea.', 'make')).toMatchObject({ answer: 'making' })
  })

  it('không phân biệt hoa/thường; câu không chứa từ → null', () => {
    expect(makeCloze('Time flies.', 'time')).toMatchObject({ answer: 'Time', before: '' })
    expect(makeCloze('I like tea.', 'coffee')).toBeNull()
  })
})

describe('checkTyped', () => {
  it('đúng sau khi chuẩn hoá, gần đúng khi sai một ký tự, sai còn lại', () => {
    expect(checkTyped('  Apple ', ['apple'])).toBe('correct')
    expect(checkTyped('apple!', ['apple'])).toBe('correct')
    expect(checkTyped('aple', ['apple'])).toBe('close')
    expect(checkTyped('cat', ['cot'])).toBe('wrong') // từ ngắn không cho sai chính tả
    expect(checkTyped('orange', ['apple'])).toBe('wrong')
    expect(checkTyped('', ['apple'])).toBe('wrong')
  })

  it('chấp nhận nhiều đáp án và bỏ qua dấu câu trong câu dài', () => {
    expect(checkTyped('went', ['go', 'went'])).toBe('correct')
    expect(checkTyped('Nice to meet you!', ['nice to meet you.'])).toBe('correct')
    expect(normalizeAnswer('Don’t  stop!')).toBe("don't stop")
  })
})

describe('id mẫu câu', () => {
  it('băm ổn định, không phân biệt hoa/thường và khoảng trắng đầu cuối', () => {
    expect(phraseHash('Hello!')).toBe(phraseHash('  hello! '))
    expect(phraseHash('Hello!')).not.toBe(phraseHash('Goodbye!'))
    expect(phraseHash('Hello!')).toMatch(/^[0-9a-f]{8}$/)
    const id = phraseContentId('greetings', 'Hello!')
    expect(id).toMatch(/^phrase:greetings:[0-9a-f]{8}$/)
    expect(isPhraseId(id)).toBe(true)
    expect(isPhraseId('word:en:go')).toBe(false)
  })
})

describe('checkTyped: chính tả Úc', () => {
  it.each([
    ['colour', ['color']],
    ['favourite', ['favorite']],
    ['organised', ['organized']],
    ['color', ['colour']], // nội dung có chỗ viết kiểu Úc: gõ kiểu Mỹ cũng đúng
    ['the city centre', ['the city center']]
  ])('%s đúng với %j', (typed, answers) => {
    expect(checkTyped(typed, answers)).toBe('correct')
  })

  it('không đổi từ vựng: holiday không thay được vacation', () => {
    expect(checkTyped('holiday', ['vacation'])).toBe('wrong')
  })
})

describe('checkTyped: dấu và từ đã bỏ', () => {
  it.each([
    ['entrée', ['entree'], 'correct'],
    ['cheque', ['check'], 'wrong']
  ] as const)('%s với %j → %s', (typed, answers, expected) => {
    expect(checkTyped(typed, [...answers])).toBe(expected)
  })
})

describe('chọn câu cho thẻ điền từ', () => {
  const s = (en: string, id?: string): ClozeCandidate => ({ en, vi: 'x', id })
  const saved = 'I go to school.'
  const dictionary = [s('We go home.'), s('They go out.'), s('No match here.'), s(saved)]
  const base = { saved, ai: [], dictionary }

  it('lần đầu dùng câu đã lưu, các lần sau xoay câu khác', () => {
    const at = (reps: number): PickedCloze => pickCloze('go', base, { reps, savedAllowed: true })!
    expect(at(0)).toMatchObject({ en: saved, source: 'saved' })
    expect([1, 2, 3].map((r) => at(r).en)).toEqual(['They go out.', 'We go home.', 'They go out.'])
  })
  it('không dùng câu đã lưu thì hai lần ôn liền nhau luôn khác câu', () => {
    const texts = Array.from(
      { length: 6 },
      (_, reps) => pickCloze('go', base, { reps, savedAllowed: false })!.en
    )
    for (let i = 1; i < texts.length; i++) expect(texts[i]).not.toBe(texts[i - 1])
  })
  it('kho bỏ câu còn lộ đáp án sau chỗ trống, kể cả dạng chia; câu đã lưu thì giữ', () => {
    const leaky = [s('We go where they go.'), s('I go and she goes too.'), s('We go home.')]
    const inputs = { saved: 'Go, go, go!', ai: [], dictionary: leaky }
    expect(clozePool('go', inputs).map((p) => p.en)).toEqual(['We go home.'])
    expect(pickCloze('go', inputs, { reps: 0, savedAllowed: true })!.source).toBe('saved')
  })
  it('câu đã lưu không được dùng thì lấy câu đầu trong kho', () => {
    expect(pickCloze('go', base, { reps: 0, savedAllowed: false })!.en).toBe('We go home.')
  })
  it('kho trống: lần đầu dùng câu đã lưu, sau đó không có câu', () => {
    const only = { saved, ai: [], dictionary: [] }
    expect(pickCloze('go', only, { reps: 0, savedAllowed: true })!.source).toBe('saved')
    expect(pickCloze('go', only, { reps: 1, savedAllowed: true })).toBeNull()
  })
  it('đủ 3 câu AI thì bỏ câu từ điển; ít hơn thì AI đứng trước; tối đa 8 câu', () => {
    const ai = [s('I go fast.', 'a'), s('You go slow.', 'b'), s('We go now.', 'c')]
    expect(clozePool('go', { ...base, ai }).map((p) => p.sentenceId)).toEqual(['a', 'b', 'c'])
    expect(clozePool('go', { ...base, ai: ai.slice(0, 1) }).map((p) => p.source)).toEqual([
      'ai',
      'dictionary',
      'dictionary'
    ])
    const many = Array.from({ length: 12 }, (_, i) => s(`We go home ${'a'.repeat(i + 1)}.`))
    expect(clozePool('go', { saved: null, ai: [], dictionary: many })).toHaveLength(8)
  })
  it.each([
    [20.9, 'full'],
    [21, 'meaning']
  ] as const)('stability %s → %s', (st, level) => expect(clozeHintLevel(st)).toBe(level))
  it.each([
    ['correct', false, 3],
    ['correct', true, 2],
    ['close', false, 2],
    ['wrong', true, 1]
  ] as const)('%s, có trợ giúp %s → mức %s', (r, helped, want) =>
    expect(suggestRating(r, helped)).toBe(want)
  )
  it.each([
    ['go', true],
    ['take off', false],
    ['well-known', false],
    ["don't", false]
  ])('canCloze(%s) → %s', (lemma, want) => expect(canCloze(lemma)).toBe(want))
})
