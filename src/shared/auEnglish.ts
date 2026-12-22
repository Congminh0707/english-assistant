// Tiếng Anh Anh/Úc: bài học giữ tiếng Anh Mỹ, nhưng khi chấm bài gõ thì chấp nhận chính tả Anh/Úc (colour = color), và
// ở dạng dịch câu / thẻ Việt → Anh thì chấp nhận cả từ Anh/Úc (holiday = vacation, flat = apartment). Ghi chú "Anh/Úc: …"
// bên cạnh câu tiếng Anh là tuỳ chọn (cài đặt learning.auNotes). docs/decisions.md #74, docs/07-learning-modules.md.
//
// Danh sách liệt kê từng từ (kèm dạng chia), không dùng quy tắc chung kiểu "-ize → -ise" để không đụng size, prize,
// seize… Chỉ gồm từ có trong content/curated. Chính tả Anh và Úc giống nhau, trừ "programme"
// (Úc viết "program"): chỉ nhận khi chấm. Từ vựng: dạng Úc là chính, thêm dạng Anh khi khác (uk). Phần thuần: không import electron/node/Vue.

export interface AuNote {
  /** Từ/cụm kiểu Mỹ như trong câu (chữ thường) */
  us: string
  /** Cách viết/cách nói ở Úc; nhiều lựa chọn nối bằng " / "; rỗng = người Úc nói như Mỹ */
  au: string
  /** Cách nói ở Anh khi khác Úc (không có = Anh và Úc giống nhau) */
  uk?: string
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
  'priorit',
  // Thêm từ content/curated (rà lại họ -ize, 2026-12-22)
  'reorgan',
  'disorgan',
  'general',
  'overgeneral',
  'romantic',
  'nominal',
  'capital',
  'recapital',
  'normal',
  'immun',
  'actual',
  'agon',
  'anonym',
  'antagon',
  'atom',
  'brutal',
  'canon',
  'carbon',
  'central',
  'decentral',
  'commercial',
  'computer',
  'conceptual',
  'contextual',
  'criminal',
  'decriminal',
  'crystall',
  'demon',
  'demoral',
  'desensit',
  'destabil',
  'digit',
  'digital',
  'dramat',
  'energ',
  'epitom',
  'equal',
  'evangel',
  'fantas',
  'federal',
  'fertil',
  'formal',
  'fossil',
  'galvan',
  'global',
  'harmon',
  'human',
  'hypnot',
  'hypothes',
  'ideal',
  'immobil',
  'immortal',
  'individual',
  'industrial',
  'institutional',
  'internal',
  'item',
  'jeopard',
  'legitim',
  'local',
  'magnet',
  'marginal',
  'material',
  'mechan',
  'mesmer',
  'metabol',
  'militar',
  'miniatur',
  'mobil',
  'moistur',
  'monopol',
  'moral',
  'natural',
  'neutral',
  'ostrac',
  'oxid',
  'pasteur',
  'patron',
  'penal',
  'philosoph',
  'plagiar',
  'polar',
  'politic',
  'popular',
  'pressur',
  'professional',
  'pulver',
  'radical',
  'random',
  'rational',
  'regular',
  'revital',
  'revolution',
  'sanit',
  'scandal',
  'scrutin',
  'secular',
  'sensit',
  'serial',
  'steril',
  'stigmat',
  'strateg',
  'styl',
  'subsid',
  'synchron',
  'synthes',
  'tantal',
  'theor',
  'tranquil',
  'trivial',
  'urban',
  'vandal',
  'verbal',
  'victim',
  'vocal',
  'weather',
  'western'
] as const
const IZE_SUFFIXES = ['e', 'es', 'ed', 'ing', 'er', 'ers', 'ation', 'ations', 'able'] as const

const SPELLING: readonly SpellingPair[] = [
  ...OUR.flatMap(([us, suffixes]) => withSuffixes(us, us.replace(/or$/, 'our'), suffixes)),
  ...IZE_STEMS.flatMap((stem) =>
    IZE_SUFFIXES.map((s) => [`${stem}iz${s}`, `${stem}is${s}`, true] as const)
  ),
  // -yze → -yse; không có dạng -yzes vì "analyses"/"paralyses" còn là số nhiều của danh từ
  ...['anal', 'paral', 'catal'].flatMap((stem) =>
    withSuffixes(`${stem}yz`, `${stem}ys`, ['e', 'ed', 'ing', 'er'])
  ),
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
  // Úc viết "program" như Mỹ, Anh viết "programme" → chỉ dùng khi chấm
  ['program', 'programme', false],
  ['programs', 'programmes', false],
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
  // Người Mỹ cũng viết doughnut/towards → chỉ dùng khi chấm
  ['donut', 'doughnut', false],
  ['donuts', 'doughnuts', false],
  ['toward', 'towards', false],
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
  // Không đưa tyre/cheque/kerb/metre: từ Mỹ tire/check/curb/meter còn nghĩa khác, gõ "cheque" cho "kiểm tra" sẽ thành đúng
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
  /** Lựa chọn của Úc (đầu tiên là cách nói phổ biến nhất); rỗng = Úc nói như Mỹ */
  au: readonly string[]
  /** Lựa chọn của Anh khi khác Úc; không có = Anh nói như Úc */
  uk?: readonly string[]
  vi: string
  /** Regex (đã gồm khoảng trắng) không được đứng ngay trước / ngay sau — nghĩa khác: "baking soda", "soda water" */
  skipBefore?: string
  skipAfter?: string
  /** Viết hoa giữa câu là tên riêng ("Mall of America") → bỏ qua */
  lowerOnly?: boolean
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

/** Gắn dạng Anh (khi khác Úc) cho cặp số ít + số nhiều */
function withUk(pairs: VocabPair[], uk: string[], ukPl = uk.map((u) => `${u}s`)): VocabPair[] {
  return pairs.map((p, i) => ({ ...p, uk: i === 0 ? uk : ukPl }))
}

/** Các lựa chọn Úc + Anh (không lặp) để chấm */
function alternatives(p: VocabPair): string[] {
  return [...new Set([...p.au, ...(p.uk ?? [])])]
}

/**
 * Từ vựng Mỹ → Úc (và Anh khi khác Úc). Bỏ cố ý (mơ hồ hoặc người Anh/Úc cũng nói kiểu Mỹ): gas, trash, fall, store, line, truck, soccer,
 * cooler, pickup, trunk, hood, downtown, kindergarten, semester.
 */
const VOCAB: readonly VocabPair[] = [
  ...noun('vacation', ['holiday'], 'kỳ nghỉ — người Úc nói "holiday" (go on holiday)'),
  ...noun('mom', ['mum'], 'mẹ'),
  { us: 'mommy', au: ['mummy'], vi: 'mẹ (trẻ con gọi)' },
  // "candy" không đếm được → "lollies" ("ate candy" = "ate lollies"); kẹo bông là "fairy floss", thanh kẹo là "chocolate bar"
  ...[
    {
      us: 'candy',
      au: ['lollies'],
      uk: ['sweets'],
      vi: 'kẹo — ở Úc gọi "lollies" (một viên: "a lolly"), ở Anh gọi "sweets"'
    },
    {
      us: 'candies',
      au: ['lollies'],
      uk: ['sweets'],
      vi: 'kẹo — ở Úc gọi "lollies", ở Anh gọi "sweets"'
    }
  ].map((v) => ({ ...v, skipBefore: 'cotton\\s+', skipAfter: '\\s+bars?\\b' })),
  ...noun(
    'cookie',
    ['biscuit'],
    'bánh quy (đồ ăn) — ở Úc gọi "biscuit"; "cookie" thường chỉ loại bánh to, mềm kiểu Mỹ'
  ),
  ...withUk(
    noun(
      'apartment',
      ['unit', 'apartment'],
      'căn hộ — ở Úc nói "unit" hoặc "apartment", ở Anh nói "flat"'
    ),
    ['flat']
  ),
  ...withUk(noun('sidewalk', ['footpath'], 'vỉa hè — Úc: "footpath", Anh: "pavement"'), [
    'pavement'
  ]),
  ...noun('elevator', ['lift'], 'thang máy'),
  { us: 'math', au: ['maths'], vi: 'môn toán — ở Úc luôn có "s"' },
  ...noun('sweater', ['jumper'], 'áo len chui đầu'),
  // Chỉ "hot chips": "chips" trơn ở Úc còn là khoai tây lát đóng gói
  {
    us: 'french fries',
    au: ['hot chips'],
    uk: ['chips'],
    vi: 'khoai tây chiên — ở Úc gọi "hot chips" (hay "chips"), ở Anh gọi "chips"'
  },
  {
    us: 'fries',
    au: ['hot chips'],
    uk: ['chips'],
    vi: 'khoai tây chiên — ở Úc gọi "hot chips" (hay "chips"), ở Anh gọi "chips"',
    // Động từ "fries" (She fries an egg): sau chủ ngữ hoặc trước tân ngữ
    skipBefore: '\\b(?:he|she|it|who|that|which|mom|dad|mum)\\s+',
    skipAfter: '\\s+(?:an?|the|some|it|them|his|her|my)\\b'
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
  { us: 'shrimp', au: ['prawn', 'prawns'], vi: 'con tôm — ở Úc hầu như chỉ nói "prawn"' },
  { us: 'shrimps', au: ['prawns'], vi: 'con tôm — ở Úc hầu như chỉ nói "prawn"' },
  ...withUk(
    noun('soda', ['soft drink'], 'nước ngọt có ga — Úc: "soft drink", Anh: "fizzy drink"'),
    ['fizzy drink']
  ).map((v) => ({
    ...v,
    skipBefore: 'baking\\s+',
    skipAfter: '\\s+water'
  })),
  ...noun('eraser', ['rubber'], 'cục tẩy — ở trường học Úc gọi "rubber"'),
  ...withUk(
    noun(
      'appetizer',
      ['entree'],
      'món khai vị — ở Úc "entree" là món khai vị (ở Mỹ "entree" lại là món chính), ở Anh gọi "starter"'
    ),
    ['starter']
  ),
  ...noun('pacifier', ['dummy'], 'núm vú giả', 'pacifiers', ['dummies']),
  {
    us: 'sweatpants',
    au: ['trackpants', 'trackies'],
    uk: ['joggers', 'tracksuit bottoms'],
    vi: 'quần nỉ thể thao — Úc: "trackpants", Anh: "joggers"'
  },
  // Úc nói "pants" như Mỹ; chỉ Anh khác (au rỗng → ghi chú chỉ có dạng Anh)
  {
    us: 'pants',
    au: [],
    uk: ['trousers'],
    vi: 'quần dài — ở Anh "pants" là quần lót, quần dài gọi "trousers"'
  },
  ...noun('movie theater', ['cinema'], 'rạp chiếu phim'),
  ...noun(
    'shopping mall',
    ['shopping centre'],
    'trung tâm mua sắm — ở Úc hay nói "shopping centre"'
  ),
  ...noun('mall', ['shopping centre'], 'trung tâm mua sắm — ở Úc hay nói "shopping centre"').map(
    (v) => ({ ...v, lowerOnly: true })
  ),
  ...noun(
    'closet',
    ['wardrobe', 'cupboard'],
    'tủ quần áo — ở Úc gọi "wardrobe" (tủ âm tường: "robe"), tủ chứa đồ gọi "cupboard"'
  ).map((v) => ({ ...v, skipBefore: 'out\\s+of\\s+the\\s+' })),
  {
    us: 'jello',
    au: ['jelly'],
    vi: 'thạch — ở Úc gọi "jelly" (còn "jelly" kiểu Mỹ là mứt, ở Úc gọi "jam")'
  },
  ...noun('attorney', ['lawyer', 'solicitor'], 'luật sư — ở Úc nói "lawyer" hoặc "solicitor"').map(
    (v) => ({ ...v, skipBefore: 'power\\s+of\\s+', skipAfter: '[\\s-]+general' })
  ),
  ...withUk(noun('undershirt', ['singlet'], 'áo lót ba lỗ — Úc: "singlet", Anh: "vest"'), ['vest'])
]

/** Regex tìm cụm Mỹ trong câu: không dính chữ cái hai bên (cho phép "Mom's"), khoảng trắng giữa cụm co giãn */
function vocabRegex(v: VocabPair): RegExp {
  const body = v.us.split(' ').join('\\s+')
  const before = v.skipBefore ? `(?<!${v.skipBefore})` : ''
  const after = v.skipAfter ? `(?!${v.skipAfter})` : ''
  return new RegExp(`${before}(?<![A-Za-z'])${body}(?![A-Za-z])${after}`, 'gi')
}

const VOCAB_RE = VOCAB.map((v) => ({ ...v, re: vocabRegex(v) }))

interface VocabMatch {
  start: number
  end: number
  pair: VocabPair
}

/** Vị trí là đầu câu (đầu chuỗi hoặc sau dấu kết câu / mở ngoặc kép) */
function atSentenceStart(text: string, index: number): boolean {
  const before = text.slice(0, index).trimEnd()
  return before === '' || /[.!?:"“]$/.test(before)
}

/** Các chỗ khớp từ vựng Mỹ, không chồng nhau (cụm dài thắng: "french fries" trước "fries") */
function vocabMatches(text: string): VocabMatch[] {
  const all: VocabMatch[] = []
  for (const v of VOCAB_RE) {
    for (const m of text.matchAll(v.re)) {
      if (v.lowerOnly && /^[A-Z]/.test(m[0]) && !atSentenceStart(text, m.index)) continue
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

/** Mạo từ hợp với âm đầu của từ mới: "an" trước nguyên âm, trừ "u" đọc /ju/ (unit, uniform, university, usual) */
function articleFor(word: string): 'a' | 'an' {
  const w = word.toLowerCase()
  if (/^u(ni|s[aeiu]|ti|ri|ku|bi)/.test(w)) return 'a'
  return /^[aeiou]/.test(w) ? 'an' : 'a'
}

/** Đổi "a"/"an" đứng ngay trước chỗ thay cho hợp với từ mới */
function fixArticle(before: string, word: string): string {
  return before.replace(
    /\b(a|an)(\s+)$/i,
    (_m, art: string, space: string) => matchCase(art, articleFor(word)) + space
  )
}

/** Giới hạn số câu thay thế của một đáp án */
const MAX_SYNONYMS = 16

/**
 * Các đáp án thay thế dùng từ Úc; không gồm chính câu gốc. Ít tổ hợp thì sinh đủ; nhiều quá giới hạn thì sinh từng chỗ
 * thay riêng lẻ (mọi lựa chọn của mỗi chỗ) + một câu thay tất cả bằng lựa chọn đầu, để chỗ nào cũng có từ Úc.
 * Mạo từ "a/an" ngay trước được sửa theo từ mới. Dùng cho dạng dịch câu và thẻ Việt → Anh.
 */
export function auSynonyms(answer: string): string[] {
  const matches = vocabMatches(answer)
  if (!matches.length) return []
  const options = matches.map((m) => {
    const original = answer.slice(m.start, m.end)
    return [original, ...alternatives(m.pair).map((a) => matchCase(original, a))]
  })
  const total = options.reduce((n, o) => n * o.length, 1)
  let picks: number[][]
  if (total <= MAX_SYNONYMS + 1) {
    picks = [[]]
    for (const o of options) picks = picks.flatMap((p) => o.map((_, i) => [...p, i]))
  } else {
    picks = [options.map(() => 1)]
    options.forEach((o, k) => {
      for (let i = 1; i < o.length; i++) picks.push(options.map((_, j) => (j === k ? i : 0)))
    })
  }
  const build = (pick: number[]): string => {
    let out = ''
    let last = 0
    matches.forEach((m, k) => {
      const word = options[k][pick[k]]
      const between = answer.slice(last, m.start)
      out += pick[k] === 0 ? between : fixArticle(between, word)
      out += word
      last = m.end
    })
    return out + answer.slice(last)
  }
  return [...new Set(picks.map(build))].filter((v) => v !== answer)
}

/**
 * Đáp án của thẻ ôn: thẻ Việt → Anh chấp nhận thêm từ Úc (holiday = vacation). Đáp án Mỹ giữ ở đầu vì giao diện hiện
 * `answers[0]` làm đáp án đúng. Thẻ nghe-gõ, điền từ, thẻ hình giữ nguyên (phải gõ đúng từ đã nghe / có trong câu).
 */
export function withAuAnswers(direction: string, answers: string[]): string[] {
  if (direction !== 'vi_en') return answers
  return [...new Set([...answers, ...answers.flatMap(auSynonyms)])]
}

/** Ghi chú "Anh/Úc: …" cho một câu tiếng Anh: từ vựng và chính tả khác kiểu Mỹ, theo thứ tự xuất hiện, không lặp */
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
    note: {
      us: m.pair.us,
      au: m.pair.au.join(' / '),
      ...(m.pair.uk ? { uk: m.pair.uk.join(' / ') } : {}),
      vi: m.pair.vi,
      kind: 'vocab'
    }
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
