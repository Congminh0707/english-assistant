import { describe, expect, it } from 'vitest'
import { auSynonyms, findAuNotes, toUsSpelling, toUsSpellingText, withAuAnswers } from './auEnglish'

describe('toUsSpelling', () => {
  it.each([
    ['colour', 'color'],
    ['colourful', 'colorful'],
    ['organised', 'organized'],
    ['organisation', 'organization'],
    ['favourites', 'favorites'],
    ['centre', 'center'],
    ['travelled', 'traveled'],
    ['pyjamas', 'pajamas'],
    ['analysed', 'analyzed'],
    ['programme', 'program'],
    ['programmes', 'programs'],
    ['generalise', 'generalize'],
    ['practise', 'practice']
  ])('%s → %s', (au, us) => {
    expect(toUsSpelling(au)).toBe(us)
  })

  it.each([
    'size',
    'prize',
    'seize',
    'program',
    'color',
    'flat',
    'holiday',
    'cheque',
    'tyre',
    'analyses'
  ])('giữ nguyên %s', (word) => {
    expect(toUsSpelling(word)).toBe(word)
  })

  it('đổi trong cả câu, giữ dấu câu và sở hữu cách', () => {
    expect(toUsSpellingText("my favourite colour's grey.")).toBe("my favorite color's gray.")
  })
})

describe('auSynonyms', () => {
  it.each([
    ['I am on vacation.', ['I am on holiday.']],
    ['Mom likes cookies.', ['Mum likes cookies.', 'Mom likes biscuits.', 'Mum likes biscuits.']],
    ['Where is the parking lot?', ['Where is the car park?']],
    ['I want french fries.', ['I want hot chips.', 'I want chips.']],
    ['She lives in an apartment.', ['She lives in a unit.', 'She lives in a flat.']],
    ['I need an eraser.', ['I need a rubber.']],
    ['They ate candy.', ['They ate lollies.', 'They ate sweets.']],
    ['I need new pants.', ['I need new trousers.']]
  ])('%s', (answer, expected) => {
    expect(auSynonyms(answer).sort()).toEqual([...expected].sort())
  })

  it('câu nhiều chỗ thay vẫn có từ Úc cho từng chỗ', () => {
    const variants = auSynonyms(
      'We went on vacation. Her mom and dad ate candy and cookies at the mall.'
    )
    for (const au of ['holiday', 'Her mum', 'lollies', 'biscuits', 'shopping centre']) {
      expect(variants.some((v) => v.includes(au))).toBe(true)
    }
  })

  it('không có từ Mỹ → rỗng', () => {
    expect(auSynonyms('I like my flat in autumn.')).toEqual([])
  })
})

describe('findAuNotes', () => {
  it.each([
    ['I like candy.', { au: 'lollies', uk: 'sweets' }],
    ['Walk on the sidewalk.', { au: 'footpath', uk: 'pavement' }],
    ['These pants are blue.', { au: '', uk: 'trousers' }],
    ['Take the elevator.', { au: 'lift', uk: undefined }]
  ])('dạng Úc / Anh: %s', (text, forms) => {
    const [note] = findAuNotes(text)
    expect({ au: note.au, uk: note.uk }).toEqual(forms)
  })

  it('ghi chú từ vựng và chính tả theo thứ tự, không lặp', () => {
    expect(
      findAuNotes('My favorite color is gray. Mom took the elevator. Colors!').map((n) => [
        n.kind,
        n.us,
        n.au
      ])
    ).toEqual([
      ['spelling', 'favorite', 'favourite'],
      ['spelling', 'color', 'colour'],
      ['spelling', 'gray', 'grey'],
      ['vocab', 'mom', 'mum'],
      ['vocab', 'elevator', 'lift'],
      ['spelling', 'colors', 'colours']
    ])
  })

  it('cụm từ vựng không kèm ghi chú chính tả bên trong', () => {
    expect(findAuNotes('We met at the movie theater.').map((n) => n.au)).toEqual(['cinema'])
  })

  it.each([
    'Leaves fall in the fall.',
    'I tire easily.',
    'Please check the parking meter.',
    'The program has a prize of this size.',
    'Do you practice every day?',
    'Add baking soda and soda water.',
    'I love cotton candy.',
    'She fries an egg.',
    'He has power of attorney.',
    'We met at the Mall of America.',
    'He came out of the closet.'
  ])('không ghi chú: %s', (text) => {
    expect(findAuNotes(text)).toEqual([])
  })
})

describe('withAuAnswers', () => {
  it('thẻ Việt → Anh thêm từ Úc sau đáp án Mỹ', () => {
    expect(withAuAnswers('vi_en', ['vacation'])).toEqual(['vacation', 'holiday'])
  })

  it.each(['audio_en', 'cloze', 'en_vi'])('thẻ %s giữ nguyên đáp án', (direction) => {
    expect(withAuAnswers(direction, ['vacation'])).toEqual(['vacation'])
  })
})
