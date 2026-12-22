// Tiếng Anh Úc: bài học giữ tiếng Anh Mỹ, nhưng khi chấm bài gõ thì chấp nhận chính tả Úc (colour = color), và ở dạng
// dịch câu / thẻ Việt → Anh thì chấp nhận cả từ Úc (holiday = vacation). Ghi chú "Ở Úc: …" bên cạnh câu tiếng Anh là
// tuỳ chọn (cài đặt learning.auNotes). docs/decisions.md #74, docs/07-learning-modules.md.
//
// Danh sách liệt kê từng từ (kèm dạng chia), không dùng quy tắc chung kiểu "-ize → -ise" để không đụng size, prize,
// seize… Chỉ gồm từ có trong content/curated. Khác biệt Anh-Anh mà người Úc không dùng (flat, football, programme) bị
// loại cố ý. Phần thuần: không import electron/node/Vue.

export interface AuNote {
  /** Từ/cụm kiểu Mỹ như trong câu (chữ thường) */
  us: string
  /** Cách viết/cách nói ở Úc; nhiều lựa chọn nối bằng " / " */
  au: string
  /** Giải thích ngắn bằng tiếng Việt (từ vựng; chính tả thường không cần) */
  vi?: string
  kind: 'spelling' | 'vocab'
}

/** [Mỹ, Úc, hiện ghi chú?]. false = chỉ dùng khi chấm: từ Mỹ còn nghĩa khác (tire = mệt, meter = đồng hồ đo…) */
type SpellingPair = readonly [us: string, au: string, note?: boolean]

/** Ghép gốc với các đuôi giống nhau ở hai bên */
function withSuffixes(
  us: string,
  au: string,
  suffixes: readonly string[],
  note = true
): SpellingPair[] {
  return suffixes.map((s) => [us + s, au + s, note] as const)
}

/** -or → -our (color/colour); mỗi gốc tự chọn đuôi để không sinh dạng sai như "honourary" */
const OUR: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['color', ['', 's', 'ed', 'ing', 'ful', 'less']],
  ['flavor', ['', 's', 'ed', 'ing', 'ful']],
  ['honor', ['', 's', 'ed', 'ing', 'able', 'ably']],
  ['humor', ['', 's', 'ed', 'less']],
  ['labor', ['', 's', 'ed', 'er', 'ers']],
  ['behavior', ['', 's', 'al']],
  ['harbor', ['', 's', 'ed']],
  ['neighbor', ['', 's', 'ing', 'hood', 'hoods', 'ly']],
  ['rumor', ['', 's', 'ed']],
  ['armor', ['', 'ed']],
  ['vigor', ['']],
  ['odor', ['', 's', 'less']],
  ['tumor', ['', 's']],
  ['favor', ['', 's', 'ed', 'ing', 'able', 'ably', 'ite', 'ites']]
]

/** -ize → -ise: chỉ các gốc liệt kê ở đây (gốc = phần trước "ize") */
const IZE_STEMS = [
  'organ',
  'real',
  'apolog',
  'recogn',
  'memor',
  'summar',
  'emphas',
  'critic',
  'optim',
  'minim',
  'maxim',
  'custom',
  'special',
  'author',
  'categor',
  'util',
  'modern',
  'civil',
  'personal',
  'final',
  'standard',
  'visual',
  'character',
  'social',
  'sympath',
  'symbol',
  'stabil',
  'legal',
  'familiar',
  'hospital',
  'priorit'
] as const
const IZE_SUFFIXES = ['e', 'es', 'ed', 'ing', 'er', 'ers', 'ation', 'ations', 'able'] as const

const SPELLING: readonly SpellingPair[] = [
  ...OUR.flatMap(([us, suffixes]) => withSuffixes(us, us.replace(/or$/, 'our'), suffixes)),
  ...IZE_STEMS.flatMap((stem) =>
    IZE_SUFFIXES.map((s) => [`${stem}iz${s}`, `${stem}is${s}`, true] as const)
  ),
  ...withSuffixes('analyz', 'analys', ['e', 'es', 'ed', 'ing', 'er']),
  // -er → -re
  ['center', 'centre'],
  ['centers', 'centres'],
  ['centered', 'centred'],
  ['theater', 'theatre'],
  ['theaters', 'theatres'],
  ['fiber', 'fibre'],
  ['fibers', 'fibres'],
  ['kilometer', 'kilometre'],
  ['kilometers', 'kilometres'],
  ['centimeter', 'centimetre'],
  ['centimeters', 'centimetres'],
  ['millimeter', 'millimetre'],
  ['millimeters', 'millimetres'],
  ['meter', 'metre', false],
  ['meters', 'metres', false],
  // Phụ âm l đôi
  ['traveled', 'travelled'],
  ['traveling', 'travelling'],
  ['traveler', 'traveller'],
  ['travelers', 'travellers'],
  ['canceled', 'cancelled'],
  ['canceling', 'cancelling'],
  ['modeled', 'modelled'],
  ['modeling', 'modelling'],
  ['labeled', 'labelled'],
  ['labeling', 'labelling'],
  ['signaled', 'signalled'],
  ['signaling', 'signalling'],
  ['dialed', 'dialled'],
  ['dialing', 'dialling'],
  ['counseled', 'counselled'],
  ['counseling', 'counselling'],
  ['counselor', 'counsellor'],
  ['counselors', 'counsellors'],
  ['jewelry', 'jewellery'],
  ['jeweler', 'jeweller'],
  ['jewelers', 'jewellers'],
  ['woolen', 'woollen'],
  ['enroll', 'enrol'],
  ['enrolls', 'enrols'],
  ['enrollment', 'enrolment'],
  ['fulfill', 'fulfil'],
  ['fulfills', 'fulfils'],
  ['fulfillment', 'fulfilment'],
  ['skillful', 'skilful'],
  ['installment', 'instalment'],
  ['installments', 'instalments'],
  // -se / -ce
  ['defense', 'defence'],
  ['defenses', 'defences'],
  ['offense', 'offence'],
  ['offenses', 'offences'],
  ['pretense', 'pretence'],
  // Ở Úc: licence/practice là danh từ, license/practise là động từ → không ghi chú
  ['license', 'licence', false],
  ['licenses', 'licences', false],
  ['practice', 'practise', false],
  ['practices', 'practises', false],
  ['practiced', 'practised', false],
  ['practicing', 'practising', false],
  // Từ lẻ
  ['gray', 'grey'],
  ['pajamas', 'pyjamas'],
  ['catalog', 'catalogue'],
  ['catalogs', 'catalogues'],
  ['dialog', 'dialogue', false],
  ['dialogs', 'dialogues', false],
  ['aging', 'ageing'],
  ['judgment', 'judgement'],
  ['judgments', 'judgements'],
  ['mold', 'mould'],
  ['molds', 'moulds'],
  ['molded', 'moulded'],
  ['molding', 'moulding'],
  ['yogurt', 'yoghurt'],
  ['yogurts', 'yoghurts'],
  ['donut', 'doughnut'],
  ['donuts', 'doughnuts'],
  ['toward', 'towards'],
  ['airplane', 'aeroplane'],
  ['airplanes', 'aeroplanes'],
  ['skeptic', 'sceptic'],
  ['skeptics', 'sceptics'],
  ['skeptical', 'sceptical'],
  ['skeptically', 'sceptically'],
  ['skepticism', 'scepticism'],
  ['mollusk', 'mollusc'],
  ['mollusks', 'molluscs'],
  ['pediatric', 'paediatric'],
  // Từ Mỹ có nghĩa khác (tire = làm mệt, check = kiểm tra, curb = kiềm chế) → chỉ dùng khi chấm
  ['tire', 'tyre', false],
  ['tires', 'tyres', false],
  ['check', 'cheque', false],
  ['checks', 'cheques', false],
  ['curb', 'kerb', false],
  ['curbs', 'kerbs', false],
  // Quá khứ bất quy tắc kiểu Úc; người Mỹ cũng hiểu → không ghi chú
  ['learned', 'learnt', false],
  ['dreamed', 'dreamt', false],
  ['spoiled', 'spoilt', false],
  ['burned', 'burnt', false]
]

/** Úc → Mỹ (để chấm) */
const AU_TO_US = new Map<string, string>(SPELLING.map(([us, au]) => [au, us]))
/** Mỹ → Úc, chỉ cặp được ghi chú */
const US_TO_AU_NOTE = new Map<string, string>(
  SPELLING.filter(([, , note]) => note !== false).map(([us, au]) => [us, au])
)

/** Một từ viết thường kiểu Úc → dạng Mỹ; từ khác giữ nguyên */
export function toUsSpelling(word: string): string {
  return AU_TO_US.get(word) ?? word
}

/** Đổi mọi từ viết thường kiểu Úc trong chuỗi (đã hạ chữ thường) sang dạng Mỹ; dấu câu, khoảng trắng giữ nguyên */
export function toUsSpellingText(text: string): string {
  return text.replace(/[a-z]+/g, toUsSpelling)
}

interface VocabPair {
  /** Từ/cụm Mỹ, chữ thường, cách nhau một dấu cách */
  us: string
  /** Lựa chọn của Úc (đầu tiên là cách nói phổ biến nhất) */
  au: readonly string[]
  vi: string
  /** Bỏ qua khi đứng sau / trước các chữ này (nghĩa khác: "baking soda", "soda water") */
  notAfter?: string
  notBefore?: string
}

/** Danh từ: cặp số ít + số nhiều dùng chung một ghi chú */
function noun(
  us: string,
  au: string[],
  vi: string,
  usPl = `${us}s`,
  auPl = au.map((a) => `${a}s`)
): VocabPair[] {
  return [
    { us, au, vi },
    { us: usPl, au: auPl, vi }
  ]
}

/**
 * Từ vựng Mỹ → Úc. Bỏ cố ý (mơ hồ hoặc người Úc cũng nói kiểu Mỹ): gas, pants, trash, fall, store, line, truck, soccer,
 * cooler, pickup, trunk, hood, downtown, kindergarten, semester.
 */
const VOCAB: readonly VocabPair[] = [
  ...noun('vacation', ['holiday'], 'kỳ nghỉ — người Úc nói "holiday" (go on holiday)'),
  ...noun('mom', ['mum'], 'mẹ'),
  { us: 'mommy', au: ['mummy'], vi: 'mẹ (trẻ con gọi)' },
  { us: 'candy', au: ['lollies', 'lolly'], vi: 'kẹo — ở Úc gọi "lollies" (một viên: "a lolly")' },
  { us: 'candies', au: ['lollies'], vi: 'kẹo — ở Úc gọi "lollies"' },
  ...noun(
    'cookie',
    ['biscuit'],
    'bánh quy — ở Úc gọi "biscuit"; "cookie" thường chỉ loại bánh to, mềm kiểu Mỹ'
  ),
  ...noun(
    'apartment',
    ['unit', 'apartment'],
    'căn hộ — "unit" (khu thấp tầng) hoặc vẫn nói "apartment"; người Úc ít nói "flat"'
  ),
  ...noun('sidewalk', ['footpath'], 'vỉa hè'),
  ...noun('elevator', ['lift'], 'thang máy'),
  { us: 'math', au: ['maths'], vi: 'môn toán — ở Úc luôn có "s"' },
  ...noun('sweater', ['jumper'], 'áo len chui đầu'),
  {
    us: 'french fries',
    au: ['hot chips', 'chips'],
    vi: 'khoai tây chiên — ở Úc gọi "chips" hoặc "hot chips"'
  },
  {
    us: 'fries',
    au: ['hot chips', 'chips'],
    vi: 'khoai tây chiên — ở Úc gọi "chips" hoặc "hot chips"'
  },
  { us: 'gasoline', au: ['petrol'], vi: 'xăng' },
  ...noun('parking lot', ['car park'], 'bãi đỗ xe'),
  ...noun('cell phone', ['mobile phone', 'mobile'], 'điện thoại di động — ở Úc gọi "mobile"'),
  ...noun('cellphone', ['mobile phone', 'mobile'], 'điện thoại di động — ở Úc gọi "mobile"'),
  ...noun('faucet', ['tap'], 'vòi nước'),
  ...noun(
    'restroom',
    ['toilet'],
    'nhà vệ sinh — ở Úc nói thẳng "toilet" (hoặc "loo"), không bị coi là thô'
  ),
  ...noun('flashlight', ['torch'], 'đèn pin', 'flashlights', ['torches']),
  { us: 'takeout', au: ['takeaway'], vi: 'đồ ăn mang về' },
  ...noun('windshield', ['windscreen'], 'kính chắn gió ô tô'),
  ...noun('ladybug', ['ladybird'], 'con bọ rùa'),
  { us: 'shrimp', au: ['prawns', 'prawn'], vi: 'con tôm — ở Úc hầu như chỉ nói "prawn"' },
  { us: 'shrimps', au: ['prawns'], vi: 'con tôm — ở Úc hầu như chỉ nói "prawn"' },
  ...noun('soda', ['soft drink'], 'nước ngọt có ga').map((v) => ({
    ...v,
    notAfter: 'baking',
    notBefore: 'water'
  })),
  ...noun('eraser', ['rubber'], 'cục tẩy — ở trường học Úc gọi "rubber"'),
  ...noun(
    'appetizer',
    ['entree'],
    'món khai vị — ở Úc "entree" là món khai vị (ở Mỹ "entree" lại là món chính)'
  ),
  ...noun('pacifier', ['dummy'], 'núm vú giả', 'pacifiers', ['dummies']),
  { us: 'sweatpants', au: ['trackpants', 'trackies'], vi: 'quần nỉ thể thao' },
  ...noun('movie theater', ['cinema'], 'rạp chiếu phim'),
  ...noun(
    'shopping mall',
    ['shopping centre'],
    'trung tâm mua sắm — ở Úc hay nói "shopping centre"'
  ),
  ...noun('mall', ['shopping centre'], 'trung tâm mua sắm — ở Úc hay nói "shopping centre"'),
  ...noun(
    'closet',
    ['wardrobe', 'cupboard'],
    'tủ quần áo — ở Úc gọi "wardrobe" (tủ âm tường: "robe"), tủ chứa đồ gọi "cupboard"'
  ),
  {
    us: 'jello',
    au: ['jelly'],
    vi: 'thạch — ở Úc gọi "jelly" (còn "jelly" kiểu Mỹ là mứt, ở Úc gọi "jam")'
  },
  ...noun('attorney', ['lawyer', 'solicitor'], 'luật sư — ở Úc nói "lawyer" hoặc "solicitor"'),
  ...noun('undershirt', ['singlet'], 'áo lót ba lỗ — ở Úc gọi "singlet"')
]

/** Regex tìm cụm Mỹ trong câu: không dính chữ cái hai bên (cho phép "Mom's"), khoảng trắng giữa cụm co giãn */
function vocabRegex(v: VocabPair): RegExp {
  const body = v.us.split(' ').join('\\s+')
  const before = v.notAfter ? `(?<!${v.notAfter}\\s+)` : ''
  const after = v.notBefore ? `(?!\\s+${v.notBefore})` : ''
  return new RegExp(`${before}(?<![A-Za-z'])${body}(?![A-Za-z])${after}`, 'gi')
}

const VOCAB_RE = VOCAB.map((v) => ({ ...v, re: vocabRegex(v) }))

interface VocabMatch {
  start: number
  end: number
  pair: VocabPair
}

/** Các chỗ khớp từ vựng Mỹ, không chồng nhau (cụm dài thắng: "french fries" trước "fries") */
function vocabMatches(text: string): VocabMatch[] {
  const all: VocabMatch[] = []
  for (const v of VOCAB_RE) {
    for (const m of text.matchAll(v.re)) {
      all.push({ start: m.index, end: m.index + m[0].length, pair: v })
    }
  }
  all.sort((a, b) => a.start - b.start || b.end - a.end)
  const out: VocabMatch[] = []
  for (const m of all) {
    if (out.length && m.start < out[out.length - 1].end) continue
    out.push(m)
  }
  return out
}

/** Giữ chữ hoa đầu như từ gốc ("Mom" → "Mum") */
function matchCase(original: string, replacement: string): string {
  return /^[A-Z]/.test(original) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement
}

/** Giới hạn số câu thay thế của một đáp án */
const MAX_SYNONYMS = 16

/**
 * Các đáp án thay thế dùng từ Úc (thay từng chỗ khớp bằng mỗi lựa chọn của Úc, tổ hợp các chỗ); không gồm chính câu
 * gốc. Dùng cho dạng dịch câu và thẻ Việt → Anh.
 */
export function auSynonyms(answer: string): string[] {
  const matches = vocabMatches(answer)
  if (!matches.length) return []
  let variants: string[] = ['']
  let last = 0
  for (const m of matches) {
    const between = answer.slice(last, m.start)
    const original = answer.slice(m.start, m.end)
    const options = [original, ...m.pair.au.map((a) => matchCase(original, a))]
    const next: string[] = []
    for (const v of variants) {
      for (const o of options) {
        if (next.length < MAX_SYNONYMS + 1) next.push(v + between + o)
      }
    }
    variants = next
    last = m.end
  }
  const tail = answer.slice(last)
  return [...new Set(variants.map((v) => v + tail))].filter((v) => v !== answer)
}

/**
 * Đáp án của thẻ ôn: thẻ Việt → Anh chấp nhận thêm từ Úc (holiday = vacation). Đáp án Mỹ giữ ở đầu vì giao diện hiện
 * `answers[0]` làm đáp án đúng. Thẻ nghe-gõ, điền từ, thẻ hình giữ nguyên (phải gõ đúng từ đã nghe / có trong câu).
 */
export function withAuAnswers(direction: string, answers: string[]): string[] {
  if (direction !== 'vi_en') return answers
  return [...new Set([...answers, ...answers.flatMap(auSynonyms)])]
}

/** Ghi chú "Ở Úc: …" cho một câu tiếng Anh: từ vựng và chính tả khác kiểu Mỹ, theo thứ tự xuất hiện, không lặp */
export function findAuNotes(text: string): AuNote[] {
  const notes: AuNote[] = []
  const seen = new Set<string>()
  const add = (n: AuNote): void => {
    const key = `${n.kind}:${n.us}`
    if (seen.has(key)) return
    seen.add(key)
    notes.push(n)
  }
  const matches = vocabMatches(text)
  const found: Array<{ at: number; note: AuNote }> = matches.map((m) => ({
    at: m.start,
    note: { us: m.pair.us, au: m.pair.au.join(' / '), vi: m.pair.vi, kind: 'vocab' }
  }))
  for (const w of text.matchAll(/[A-Za-z]+/g)) {
    // Từ nằm trong cụm từ vựng đã ghi chú thì thôi ("movie theater" → cinema, không thêm theatre)
    if (matches.some((m) => w.index >= m.start && w.index < m.end)) continue
    const us = w[0].toLowerCase()
    const au = US_TO_AU_NOTE.get(us)
    if (au) found.push({ at: w.index, note: { us, au, kind: 'spelling' } })
  }
  found.sort((a, b) => a.at - b.at)
  for (const f of found) add(f.note)
  return notes
}
