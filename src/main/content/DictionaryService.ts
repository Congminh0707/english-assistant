import type Database from 'better-sqlite3'
import { formatMeanings, type ClozeCandidate } from '@shared/cards'
import type { Word } from '@shared/schemas/content'
import { LEVEL_CODES, levelIndex, type LevelCode } from '@shared/schemas/content/level'
import { normalizeQuery, type DictEntry, type LookupResult } from '@shared/schemas/dictionary'
import type { ContentPackService } from './ContentPackService'
import { suggestSpelling, type SpellingCandidate } from './spelling'

export const DICTIONARY_PACK = 'core-dictionary'

// Danh sách từ nhạy cảm viết tay, cùng file với pipeline: từ mới thêm có tác dụng ngay với gói từ điển đã cài
const curated = Object.values(
  import.meta.glob('../../../content/curated/vocab/sensitive-words.json', {
    eager: true,
    import: 'default'
  })
)[0] as { entries: Record<string, string> }
const CURATED_SENSITIVE = Object.keys(curated.entries)
  .map((w) => `'${w.replace(/'/g, "''")}'`)
  .join(',')

/** Điều kiện SQL "từ nhạy cảm": cờ trong gói hoặc có trong danh sách viết tay. Chỉ dùng khi gói có cột `sensitive` */
const sensitiveSql = (table: string): string =>
  `(${table}.sensitive = 1 OR ${table}.lemma COLLATE NOCASE IN (${CURATED_SENSITIVE}))`

const MAX_ENTRIES = 4
const MAX_VI = 6
const MAX_SENSES = 4
const MAX_EXAMPLES = 2
const MAX_CLOZE_EXAMPLES = 20

interface WordRow {
  id: string
  lemma: string
  lists: string
  level: string
  ipa_us: string | null
  ipa_uk: string | null
  vi_short: string | null
  freq_rank: number | null
  /** 1 = từ nhạy cảm (gói cũ chưa có cột này → undefined) */
  sensitive?: number
  data: string
}

/** Lọc theo hồ sơ: profile trẻ em không thấy từ nhạy cảm (tục, tình dục, xúc phạm...) */
export interface DictionaryOptions {
  childSafe?: boolean
  /**
   * Chỉ khớp từ gốc hoặc dạng đã chia: bỏ tìm toàn văn (nghĩa Việt, tiền tố) và gợi ý chính tả. Dùng khi tra hàng loạt,
   * vì hai bước đó chạy đồng bộ ở main cho mỗi từ lạ, lần đầu còn phải nạp cả danh sách từ.
   */
  exactOnly?: boolean
}

/** Câu Tatoeba dùng cho bài tập */
export interface PracticeSentence {
  id: string
  en: string
  vi: string | null
  level: string
}

interface Hit {
  row: WordRow
  via: DictEntry['via']
  formTags: string[]
}

const BASE_COLS =
  'w.id, w.lemma, w.lists, w.level, w.ipa_us, w.ipa_uk, w.vi_short, w.freq_rank, w.data'

/** Nhãn biến tố thật (went → go, apples → apple), khác với cách viết khác (colour → color) */
const INFLECTION_TAGS = new Set([
  'past',
  'participle',
  'present',
  'plural',
  'third-person',
  'gerund',
  'comparative',
  'superlative'
])

/**
 * Tra từ điển offline trên pack core-dictionary (docs/11-ai-and-speech.md#2-dịch--tra-từ).
 * Thứ tự: 1) khớp từ gốc  2) khớp dạng đã chia (went → go)  3) FTS: tiền tố tiếng Anh / tra ngược tiếng Việt.
 * Cùng thuật toán với `pnpm content:lookup` (scripts/content/lookup.ts).
 */
/**
 * Câu có từ nhạy cảm. Mất hàng trăm ms trên gói thật, nên chỉ chạy một lần cho mỗi gói (`unsafeIds`), không nhúng
 * vào từng truy vấn.
 */
const UNSAFE_SENTENCES = `SELECT DISTINCT sentence_id AS id FROM sentence_words
  WHERE word_id IN (SELECT id FROM words WHERE ${sensitiveSql('words')})`

/** Bỏ các câu có id trong tham số (mảng JSON từ `unsafeIds`) */
const NOT_UNSAFE = 's.id NOT IN (SELECT value FROM json_each(?))'

export class DictionaryService {
  private statements: {
    db: Database.Database
    exact: Database.Statement
    forms: Database.Statement
    fts: Database.Statement
    sentences: Database.Statement
    /** Như `sentences` nhưng bỏ câu chứa từ nhạy cảm (profile trẻ em) */
    safeSentences: Database.Statement
    hasSensitive: boolean
    /** Lọc danh sách id câu (JSON), chỉ giữ câu có trong bảng sentences và không chứa từ nhạy cảm */
    safeIds: Database.Statement
    /** Danh sách cột SELECT: thêm cột sensitive nếu gói có cột này */
    cols: string
  } | null = null

  private spelling: {
    db: Database.Database
    all: SpellingCandidate[]
    /** Bỏ từ nhạy cảm (profile trẻ em) */
    safe: SpellingCandidate[]
  } | null = null

  private unsafe: { db: Database.Database; json: string } | null = null

  constructor(private readonly packs: ContentPackService) {}

  /** Id các câu có từ nhạy cảm, dạng mảng JSON để truyền vào truy vấn; tính một lần cho mỗi gói */
  private unsafeIds(db: Database.Database): string {
    if (this.unsafe?.db !== db) {
      const rows = db.prepare(UNSAFE_SENTENCES).all() as { id: string }[]
      this.unsafe = { db, json: JSON.stringify(rows.map((x) => x.id)) }
    }
    return this.unsafe.json
  }

  lookup(
    raw: string,
    isSaved: (contentIds: string[]) => Set<string> = () => new Set(),
    options: DictionaryOptions = {}
  ): LookupResult {
    const { query, kind, truncated } = normalizeQuery(raw)
    const stmts = this.prepare()
    if (!stmts) return { query, kind, entries: [], suggestions: [], packMissing: true, truncated }
    if (kind === 'empty' || kind === 'sentence') {
      return { query, kind, entries: [], suggestions: [], packMissing: false, truncated }
    }

    const hits = this.find(stmts, query, options.exactOnly).filter((h) => !isHidden(h.row, options))
    const saved = isSaved(hits.map((h) => h.row.id))
    const entries = hits
      .slice(0, MAX_ENTRIES)
      .map((hit) => this.toEntry(stmts, hit, saved, options))
    // Không ra gì → có thể gõ sai chính tả (registation → registration)
    const suggestions =
      !entries.length && kind === 'word' && !options.exactOnly
        ? suggestSpelling(query, this.spellingCandidates(stmts, options))
        : []
    return { query, kind, entries, suggestions, packMissing: false, truncated }
  }

  /** Từ gợi ý chính tả: lemma + dạng chia, tải một lần cho mỗi gói (bỏ từ nhạy cảm ở profile trẻ em) */
  private spellingCandidates(
    stmts: NonNullable<DictionaryService['statements']>,
    options: DictionaryOptions
  ): SpellingCandidate[] {
    if (!this.spelling || this.spelling.db !== stmts.db) {
      const sens = stmts.hasSensitive ? sensitiveSql('w') : '0'
      const rows = stmts.db
        .prepare(
          `SELECT w.lemma AS text, w.lemma, w.freq_rank AS rank, ${sens} AS sensitive FROM words w
           WHERE w.lemma NOT GLOB '*[^A-Za-z''-]*'
           UNION ALL
           SELECT f.form, w.lemma, w.freq_rank, ${sens} FROM word_forms f JOIN words w ON w.id = f.word_id
           WHERE f.form NOT GLOB '*[^A-Za-z''-]*'`
        )
        .all() as Array<SpellingCandidate & { sensitive: number }>
      for (const r of rows) r.text = r.text.toLowerCase()
      this.spelling = { db: stmts.db, all: rows, safe: rows.filter((r) => !r.sensitive) }
    }
    return options.childSafe ? this.spelling.safe : this.spelling.all
  }

  /**
   * Chọn ngẫu nhiên câu Tatoeba cho bài tập: đúng level, có bản dịch tiếng Việt (nếu cần), độ dài vừa phải.
   * Profile trẻ em: bỏ câu chứa từ nhạy cảm.
   */
  randomSentences(
    levels: string[],
    count: number,
    filter: { needVi?: boolean; minWords: number; maxWords: number },
    options: DictionaryOptions = {}
  ): PracticeSentence[] {
    const stmts = this.prepare()
    if (!stmts || !levels.length) return []
    const safe = options.childSafe && stmts.hasSensitive ? ` AND ${NOT_UNSAFE}` : ''
    const rows = stmts.db
      .prepare(
        `SELECT s.id, s.en, s.vi, s.level FROM sentences s
         WHERE s.level IN (${levels.map(() => '?').join(',')})
         ${filter.needVi ? 'AND s.vi IS NOT NULL' : ''}
         AND length(s.en) BETWEEN 12 AND 90${safe}
         ORDER BY random() LIMIT ?`
      )
      .all(...levels, ...(safe ? [this.unsafeIds(stmts.db)] : []), count * 6) as PracticeSentence[]
    const words = (text: string): number => text.split(' ').filter(Boolean).length
    return rows
      .filter((r) => {
        const n = words(r.en)
        return n >= filter.minWords && n <= filter.maxWords
      })
      .slice(0, count)
  }

  /**
   * Câu cho thẻ điền từ, thứ tự cố định: level không quá một bậc trên `level`, rồi có bản dịch, rồi câu ngắn.
   * Lọc và xếp trong SQL vì từ thường gặp có hàng nghìn câu.
   */
  clozeExamples(
    wordId: string,
    level: LevelCode,
    options: DictionaryOptions = {}
  ): ClozeCandidate[] {
    const stmts = this.prepare()
    if (!stmts) return []
    const row = stmts.db.prepare(`SELECT ${stmts.cols} FROM words w WHERE w.id = ?`).get(wordId) as
      WordRow | undefined
    if (!row || isHidden(row, options)) return []
    const safe = options.childSafe && stmts.hasSensitive ? ` AND ${NOT_UNSAFE}` : ''
    const levels = LEVEL_CODES.slice(0, levelIndex(level) + 2)
    const out = stmts.db
      .prepare(
        `SELECT s.id, s.en, s.vi FROM sentence_words sw JOIN sentences s ON s.id = sw.sentence_id
         WHERE sw.word_id = ? AND length(s.en) BETWEEN 12 AND 90${safe}
         ORDER BY s.level NOT IN (${levels.map(() => '?').join(',')}),
           s.vi IS NULL, length(s.en), s.id
         LIMIT ${MAX_CLOZE_EXAMPLES}`
      )
      .all(wordId, ...(safe ? [this.unsafeIds(stmts.db)] : []), ...levels) as ClozeCandidate[]

    // Ví dụ ngoài bảng sentences không kiểm được từ nhạy cảm nên không đưa cho trẻ em
    if (options.childSafe) return out

    // Ví dụ trong mục từ thường cũng nằm ở bảng sentences: truy vấn trên đã lọc và xếp rồi, thêm lại sẽ
    // đưa câu nhạy cảm/quá dài quay về. Chỉ thêm ví dụ không có trong bảng đó.
    const known = stmts.db.prepare('SELECT 1 FROM sentences WHERE id = ?')
    for (const e of parseJson<Partial<Word>>(row.data, {}).examples ?? []) {
      if (e.en.length < 12 || e.en.length > 90 || known.get(`sentence:${e.sourceId}`)) continue
      out.push({ en: e.en, vi: e.vi ?? null })
    }
    return out.slice(0, MAX_CLOZE_EXAMPLES)
  }

  /** Mục từ khớp chính xác một lemma (chữ thường) — để biết loại từ của từ trong câu */
  wordByLemma(
    lemma: string
  ): { id: string; pos: string[]; level: string; freqRank: number | null } | null {
    const stmts = this.prepare()
    if (!stmts) return null
    const row = stmts.exact.get(lemma) as WordRow | undefined
    if (!row) return null
    return {
      id: row.id,
      pos: parseJson<{ pos?: string[] }>(row.data, {}).pos ?? [],
      level: row.level,
      freqRank: row.freq_rank
    }
  }

  /** Từ cùng loại từ, gần level, để làm đáp án nhiễu cho bài điền từ */
  distractorLemmas(
    pos: string,
    levels: string[],
    exclude: Set<string>,
    count: number,
    options: DictionaryOptions = {}
  ): string[] {
    const stmts = this.prepare()
    if (!stmts || !levels.length) return []
    const safe = options.childSafe && stmts.hasSensitive ? ` AND NOT ${sensitiveSql('words')}` : ''
    const rows = stmts.db
      .prepare(
        `SELECT lemma FROM words
         WHERE pos LIKE ? AND level IN (${levels.map(() => '?').join(',')})
         AND (lists != '[]' OR freq_rank <= 6000)
         AND lemma GLOB '[a-z]*' AND lemma NOT GLOB '*[^a-z]*' AND length(lemma) >= 3${safe}
         ORDER BY random() LIMIT ?`
      )
      .all(`%"${pos}"%`, ...levels, count * 4 + 8) as { lemma: string }[]
    const out: string[] = []
    for (const { lemma } of rows) {
      if (exclude.has(lemma.toLowerCase())) continue
      exclude.add(lemma.toLowerCase())
      out.push(lemma)
      if (out.length === count) break
    }
    return out
  }

  /** Level của các mục từ (id → level); id không có trong gói bị bỏ qua */
  levelsOf(ids: string[]): Map<string, string> {
    const stmts = this.prepare()
    const out = new Map<string, string>()
    if (!stmts) return out
    for (let i = 0; i < ids.length; i += 400) {
      const chunk = ids.slice(i, i + 400)
      const rows = stmts.db
        .prepare(`SELECT id, level FROM words WHERE id IN (${chunk.map(() => '?').join(',')})`)
        .all(...chunk) as { id: string; level: string }[]
      for (const r of rows) out.set(r.id, r.level)
    }
    return out
  }

  /** Đã cài gói từ điển chưa */
  available(): boolean {
    return this.prepare() !== null
  }

  /**
   * Một mục từ theo id (dùng cho thẻ ôn tập / từ của khoảnh khắc). `childSafe` chỉ lọc câu ví dụ: từ đã có thẻ thì
   * vẫn trả về.
   */
  entryById(id: string, options: DictionaryOptions = {}): DictEntry | null {
    const stmts = this.prepare()
    if (!stmts) return null
    const row = stmts.db.prepare(`SELECT ${stmts.cols} FROM words w WHERE w.id = ?`).get(id) as
      WordRow | undefined
    return row ? this.toEntry(stmts, { row, via: 'lemma', formTags: [] }, new Set(), options) : null
  }

  /**
   * Dữ liệu câu hỏi trắc nghiệm cho một từ: nghĩa đúng + tối đa 3 nghĩa nhiễu của từ khác cùng level
   * (khác nghĩa đúng, không trùng nhau). null nếu từ không có nghĩa tiếng Việt.
   */
  quizData(
    id: string,
    options: DictionaryOptions = {}
  ): { entry: DictEntry; correct: string; distractors: string[] } | null {
    const entry = this.entryById(id, options)
    // Dùng tối đa 2 nghĩa đầu (giống màn ôn) — không cắt còn 1 nghĩa ngắn làm lệch với lúc ôn
    const correct = entry ? formatMeanings(entry.vi) : ''
    if (!entry || !correct) return null
    const stmts = this.prepare()!
    const safe = options.childSafe && stmts.hasSensitive ? ` AND NOT ${sensitiveSql('words')}` : ''
    const pick = (sql: string, ...params: unknown[]): string[] =>
      (stmts.db.prepare(sql).all(...params) as { vi_short: string }[]).map((r) =>
        formatMeanings(r.vi_short.split(/\s*;\s*/))
      )
    const pool = [
      ...pick(
        `SELECT vi_short FROM words WHERE level = ? AND vi_short IS NOT NULL AND id != ?${safe}
         ORDER BY random() LIMIT 30`,
        entry.level,
        id
      ),
      ...pick(
        `SELECT vi_short FROM words WHERE vi_short IS NOT NULL AND id != ? AND freq_rank <= 5000${safe}
         ORDER BY random() LIMIT 30`,
        id
      )
    ]
    // Loại lựa chọn trùng với bất kỳ nghĩa nào của từ đúng (so từng nghĩa trong chuỗi 'a; b')
    const taken = new Set(entry.vi.map((v) => v.trim().toLowerCase()))
    const distractors: string[] = []
    for (const text of pool) {
      const parts = text.toLowerCase().split(/\s*;\s*/)
      if (!text || parts.some((p) => taken.has(p))) continue
      for (const p of parts) taken.add(p)
      distractors.push(text)
      if (distractors.length === 3) break
    }
    return { entry, correct, distractors }
  }

  /** Chọn ngẫu nhiên một từ có nghĩa tiếng Việt, thuộc danh sách từ chuẩn, ở các level cho trước */
  randomWord(
    levels: string[],
    exclude: Set<string>,
    options: DictionaryOptions = {}
  ): DictEntry | null {
    const stmts = this.prepare()
    if (!stmts || !levels.length) return null
    const safe = options.childSafe && stmts.hasSensitive ? ` AND NOT ${sensitiveSql('words')}` : ''
    const rows = stmts.db
      .prepare(
        `SELECT id FROM words WHERE level IN (${levels.map(() => '?').join(',')})
         AND vi_short IS NOT NULL AND lists != '[]'${safe} ORDER BY random() LIMIT 40`
      )
      .all(...levels) as { id: string }[]
    const id = rows.find((r) => !exclude.has(r.id))?.id
    return id ? this.entryById(id, options) : null
  }

  private prepare(): NonNullable<DictionaryService['statements']> | null {
    const db = this.packs.db(DICTIONARY_PACK)
    if (!db) return null
    if (this.statements?.db === db) return this.statements
    const hasSensitive = (db.pragma('table_info(words)') as { name: string }[]).some(
      (c) => c.name === 'sensitive'
    )
    const COLS = hasSensitive ? `${BASE_COLS}, ${sensitiveSql('w')} AS sensitive` : BASE_COLS
    this.statements = {
      db,
      cols: COLS,
      hasSensitive,
      exact: db.prepare(
        `SELECT ${COLS} FROM words w WHERE w.lemma = ? COLLATE NOCASE ORDER BY w.freq_rank`
      ),
      forms: db.prepare(
        `SELECT ${COLS}, f.tags FROM word_forms f JOIN words w ON w.id = f.word_id
         WHERE f.form = ? ORDER BY w.freq_rank`
      ),
      fts: db.prepare(
        `SELECT ${COLS}, words_fts.vi_meanings AS vi_all FROM words_fts
         JOIN words w ON w.id = words_fts.word_id
         WHERE words_fts MATCH ? ORDER BY bm25(words_fts) LIMIT 50`
      ),
      sentences: db.prepare(
        `SELECT s.en, s.vi FROM sentence_words sw JOIN sentences s ON s.id = sw.sentence_id
         WHERE sw.word_id = ? ORDER BY s.vi IS NULL, length(s.en) LIMIT 3`
      ),
      safeSentences: db.prepare(
        hasSensitive
          ? `SELECT s.en, s.vi FROM sentence_words sw JOIN sentences s ON s.id = sw.sentence_id
             WHERE sw.word_id = ? AND ${NOT_UNSAFE}
             ORDER BY s.vi IS NULL, length(s.en) LIMIT 3`
          : 'SELECT 1 WHERE 0'
      ),
      safeIds: db.prepare(
        hasSensitive
          ? `SELECT s.id FROM sentences s
             WHERE s.id IN (SELECT value FROM json_each(?)) AND ${NOT_UNSAFE}`
          : 'SELECT 1 WHERE 0'
      )
    }
    return this.statements
  }

  private find(
    stmts: NonNullable<DictionaryService['statements']>,
    query: string,
    exactOnly = false
  ): Hit[] {
    const exact = (stmts.exact.all(query) as WordRow[]).map((row) => ({
      row,
      via: 'lemma' as const,
      formTags: [] as string[]
    }))
    const forms = (stmts.forms.all(query.toLowerCase()) as (WordRow & { tags: string })[])
      .filter((f) => !exact.some((e) => e.row.id === f.id))
      .map((row) => ({ row, via: 'form' as const, formTags: parseJson<string[]>(row.tags, []) }))
    if (exact.length || forms.length) {
      // Từ tra vừa có mục riêng vừa là dạng biến tố của từ gốc khác (came → come, apples → apple):
      // mục riêng không thuộc danh sách từ chuẩn nào thường chỉ mang nghĩa hiếm (came = thanh chì ghép kính)
      // → hiện từ gốc trước. Mục riêng có trong NGSL/CEFR-J... (left, used) vẫn đứng đầu.
      const inflected = forms.filter((h) => h.formTags.some((t) => INFLECTION_TAGS.has(t)))
      const otherForms = forms.filter((h) => !inflected.includes(h))
      const strong = exact.filter((h) => parseJson<string[]>(h.row.lists, []).length > 0)
      const weak = exact.filter((h) => !strong.includes(h))
      return inflected.length
        ? [...strong, ...inflected, ...weak, ...otherForms]
        : [...exact, ...forms]
    }

    if (exactOnly) return []

    // Không khớp tiếng Anh → tìm theo nghĩa tiếng Việt (bỏ dấu được: 'tao' khớp 'táo')
    // hoặc tiền tố tiếng Anh. Xếp hạng: nghĩa trùng nguyên văn > chứa đúng cụm > còn lại; rồi theo tần suất.
    const phrase = `"${query.replace(/"/g, '')}"`
    let rows: (WordRow & { vi_all: string })[]
    try {
      rows = stmts.fts.all(`vi_meanings : ${phrase} OR lemma : ${phrase}*`) as typeof rows
    } catch {
      return [] // cú pháp FTS không hợp lệ với một số ký tự đặc biệt
    }
    const needle = query.toLowerCase()
    const score = (r: WordRow & { vi_all: string }): number => {
      const meanings = r.vi_all.toLowerCase().split(' ; ')
      if (meanings.includes(needle)) return 2
      return meanings.some((m) => ` ${m} `.includes(` ${needle} `)) ? 1 : 0
    }
    return rows
      .map((row) => ({ row, s: score(row) }))
      .sort((a, b) => b.s - a.s || (a.row.freq_rank ?? 1e9) - (b.row.freq_rank ?? 1e9))
      .slice(0, MAX_ENTRIES)
      .map(({ row }) => ({ row, via: 'search' as const, formTags: [] }))
  }

  private toEntry(
    stmts: NonNullable<DictionaryService['statements']>,
    { row, via, formTags }: Hit,
    saved: Set<string>,
    options: DictionaryOptions = {}
  ): DictEntry {
    const word = parseJson<Partial<Word>>(row.data, {})
    const viMeanings = word.vi ?? []
    const vi = unique([
      ...viMeanings.map((m) => m.text),
      ...(row.vi_short ? row.vi_short.split(/\s*;\s*/) : [])
    ]).slice(0, MAX_VI)

    // Ưu tiên nghĩa có bản dịch tiếng Việt, giữ thứ tự gốc
    const senses = [...(word.senses ?? [])]
      .sort((a, b) => Number(b.vi.length > 0) - Number(a.vi.length > 0))
      .slice(0, MAX_SENSES)
      .map((s) => ({ pos: s.pos, en: s.en, vi: s.vi }))

    return {
      id: row.id,
      lemma: row.lemma,
      pos: word.pos ?? [],
      ipaUs: row.ipa_us,
      ipaUk: row.ipa_uk,
      level: row.level,
      freqRank: row.freq_rank,
      vi,
      viGenerated: viMeanings.length > 0 && viMeanings.every((m) => m.origin === 'generated'),
      senses,
      examples: this.examples(stmts, row.id, word, options),
      via,
      formTags,
      saved: saved.has(row.id)
    }
  }

  private examples(
    stmts: NonNullable<DictionaryService['statements']>,
    id: string,
    word: Partial<Word>,
    options: DictionaryOptions = {}
  ): DictEntry['examples'] {
    const filter = options.childSafe && stmts.hasSensitive
    let own = word.examples ?? []
    if (filter && own.length) {
      // Ví dụ không có trong bảng sentences không kiểm được từ nhạy cảm nên cũng bỏ
      const ids = JSON.stringify(own.map((e) => `sentence:${e.sourceId}`))
      const safe = new Set(
        (stmts.safeIds.all(ids, this.unsafeIds(stmts.db)) as { id: string }[]).map((r) => r.id)
      )
      own = own.filter((e) => safe.has(`sentence:${e.sourceId}`))
    }
    const out = own.map((e) => ({ en: e.en, vi: e.vi ?? null }))
    if (out.length < MAX_EXAMPLES) {
      const rows = (
        filter ? stmts.safeSentences.all(id, this.unsafeIds(stmts.db)) : stmts.sentences.all(id)
      ) as { en: string; vi: string | null }[]
      for (const s of rows) {
        if (!out.some((o) => o.en === s.en)) out.push({ en: s.en, vi: s.vi })
      }
    }
    // Ưu tiên câu có bản dịch tiếng Việt
    return out.sort((a, b) => Number(!!b.vi) - Number(!!a.vi)).slice(0, MAX_EXAMPLES)
  }
}

function isHidden(row: WordRow, options: DictionaryOptions): boolean {
  return !!options.childSafe && row.sensitive === 1
}

function parseJson<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T
  } catch {
    return fallback
  }
}

const unique = (items: string[]): string[] => [
  ...new Set(items.map((s) => s.trim()).filter(Boolean))
]
