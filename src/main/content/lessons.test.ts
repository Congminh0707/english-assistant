import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  GrammarUnitFileSchema,
  LessonExerciseSchema,
  LessonSchema,
  LessonUnitFileSchema,
  ListeningUnitFileSchema,
  ReadingUnitFileSchema,
  type LessonExercise
} from '@shared/schemas/lesson'
import { PhrasebookFileSchema } from '@shared/schemas/phrasebook'
import { CourseFileSchema } from '@shared/schemas/course'
import { KidsFileSchema } from '@shared/schemas/kids'
import { LEVEL_CODES } from '@shared/schemas/content/level'
import { ALL_PICTURE_IDS, PICTURE_IDS } from '@shared/pictures'
import { PlacementBankFileSchema } from '@shared/schemas/placement'
import { translationForms } from '@shared/translationMatch'
import { writingWordCount } from '@shared/writing'
import { respondWordCount } from '@shared/speaking'
import type { z } from 'zod'

// Kiểm tra toàn bộ nội dung bài học trong content/curated/lessons/*.json:
// đúng schema + các quy tắc nội dung (đáp án hợp lệ, id không trùng...).
// Chạy riêng: pnpm exec vitest run src/main/content/lessons.test.ts
const DIR = resolve('content/curated/lessons')
const files = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()

const loaded = files.map((file) => ({
  file,
  raw: JSON.parse(readFileSync(resolve(DIR, file), 'utf8')) as unknown
}))

const norm = (s: string): string => s.trim().toLowerCase()

function problems(ex: LessonExercise, where: string): string[] {
  const out: string[] = []
  switch (ex.type) {
    case 'mcq':
    case 'listen':
      if (ex.answer >= ex.choices.length) out.push(`${where}: answer ngoài phạm vi choices`)
      if (new Set(ex.choices.map(norm)).size !== ex.choices.length)
        out.push(`${where}: choices trùng nhau`)
      break
    case 'picture':
      if (ex.answer >= ex.choices.length) out.push(`${where}: answer ngoài phạm vi choices`)
      if (new Set(ex.choices).size !== ex.choices.length) out.push(`${where}: các hình trùng nhau`)
      break
    case 'tf':
      if (ex.answer === 'ng' && !ex.ng) out.push(`${where}: đáp án "ng" cần đặt ng: true`)
      break
    case 'gap': {
      const blanks = ex.prompt.split('___').length - 1
      if (blanks !== 1) out.push(`${where}: prompt phải có đúng một "___" (có ${blanks})`)
      if (ex.choices) {
        if (new Set(ex.choices.map(norm)).size !== ex.choices.length)
          out.push(`${where}: choices trùng nhau`)
        if (!ex.answers.some((a) => ex.choices!.map(norm).includes(norm(a)))) {
          out.push(`${where}: choices không chứa đáp án đúng`)
        }
      }
      break
    }
    case 'order': {
      const words = ex.answer.trim().split(/\s+/).length
      if (words < 3 || words > 12) out.push(`${where}: câu sắp xếp cần 3–12 từ (có ${words})`)
      break
    }
    case 'translate': {
      // Hai đáp án chuẩn hoá giống nhau (vd chỉ khác viết tắt/dấu câu) là thừa
      const seen = new Set<string>()
      ex.answers.forEach((a) => {
        const forms = translationForms(a)
        if (forms.length === 0) out.push(`${where}: đáp án rỗng sau chuẩn hoá`)
        if (forms.some((f) => seen.has(f))) out.push(`${where}: đáp án trùng sau chuẩn hoá: "${a}"`)
        forms.forEach((f) => seen.add(f))
      })
      if (!/[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/i.test(ex.vi))
        out.push(`${where}: câu tiếng Việt thiếu dấu`)
      break
    }
    case 'write': {
      if (ex.maxWords !== undefined && ex.maxWords < ex.minWords)
        out.push(`${where}: maxWords nhỏ hơn minWords`)
      if (ex.sample) {
        const n = writingWordCount(ex.sample)
        if (n < ex.minWords || (ex.maxWords !== undefined && n > ex.maxWords))
          out.push(`${where}: bài mẫu ${n} từ, ngoài khoảng yêu cầu`)
      }
      break
    }
    case 'respond': {
      // Câu trả lời mẫu phải đạt chính ngưỡng chấm tại máy và nói được trong 30 giây (~140 từ/phút → ≤ 70 từ)
      if (ex.sample) {
        const n = respondWordCount(ex.sample)
        if (n < ex.minWords) out.push(`${where}: câu mẫu ${n} từ, ít hơn minWords ${ex.minWords}`)
        if (n > 70) out.push(`${where}: câu mẫu ${n} từ, quá dài để nói trong 30 giây`)
      }
      if (ex.minWords > 30) out.push(`${where}: minWords ${ex.minWords} quá nhiều cho 30 giây nói`)
      if (ex.vi && !/[ăâđêôơưàáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵ]/i.test(ex.vi))
        out.push(`${where}: nghĩa tiếng Việt thiếu dấu`)
      break
    }
    case 'match': {
      const lefts = ex.pairs.map((p) => norm(p.left))
      const rights = ex.pairs.map((p) => norm(p.right))
      if (new Set(lefts).size !== lefts.length || new Set(rights).size !== rights.length) {
        out.push(`${where}: các cặp ghép bị trùng`)
      }
      break
    }
  }
  return out
}

/** Level bài phải nằm trong dải CEFR ghi ở tên chương (hoặc đúng một bậc con ngay dưới). */
function levelBandErrors(
  unitTitle: string,
  lessons: Array<{ id: string; level: string }>
): string[] {
  const codes = unitTitle.match(/\b(A1|A2|B1|B2|C1|C2)\b/g)
  if (!codes) return []
  const inBand = (x: string): string[] => LEVEL_CODES.filter((c) => c.startsWith(x))
  const first = codes[0]
  const allowed = new Set<string>(inBand(first))
  const firstIdx = LEVEL_CODES.findIndex((c) => c.startsWith(first))
  if (firstIdx > 0) allowed.add(LEVEL_CODES[firstIdx - 1])
  // Chương ghi hai mã (vd "C1–C2"): cho phép cả dải từ mã đầu tới hết mã sau.
  if (codes.length > 1) {
    const lastIdx = LEVEL_CODES.map((c, i) => (c.startsWith(codes[1]) ? i : -1)).filter(
      (i) => i >= 0
    )
    const end = lastIdx.length ? Math.max(...lastIdx) : firstIdx
    for (let i = firstIdx; i <= end; i++) allowed.add(LEVEL_CODES[i])
  }
  return lessons
    .filter((l) => !allowed.has(l.level))
    .map((l) => `${l.id}: level ${l.level} ngoài dải ${first} của chương`)
}

/**
 * Dạng bài gắn với đoạn văn của bài: `headings` cần block `passage` và mỗi đoạn (của block passage đầu tiên) đúng một
 * tiêu đề. Các quy tắc tự thân (tiêu đề thừa, không trùng, số "___" của `summary`…) nằm ở superRefine của schema.
 */
function passageExerciseErrors(lesson: {
  id: string
  blocks: Array<{ type: string; paragraphs?: unknown[] }>
  exercises: LessonExercise[]
}): string[] {
  const out: string[] = []
  const passage = lesson.blocks.find((b) => b.type === 'passage')
  lesson.exercises.forEach((ex, i) => {
    if (ex.type !== 'headings') return
    const where = `${lesson.id} bài tập #${i + 1} (headings)`
    if (!passage?.paragraphs) {
      out.push(`${where}: bài cần có block passage`)
      return
    }
    if (ex.answers.length !== passage.paragraphs.length)
      out.push(
        `${where}: ${ex.answers.length} đáp án nhưng passage có ${passage.paragraphs.length} đoạn`
      )
  })
  return out
}

/** Một bài không trộn câu tf 2 lựa chọn và 3 lựa chọn (ng: true). */
function tfNgErrors(lesson: { id: string; exercises: LessonExercise[] }): string[] {
  const tfs = lesson.exercises.filter((e) => e.type === 'tf')
  const withNg = tfs.filter((e) => e.type === 'tf' && e.ng).length
  return withNg > 0 && withNg < tfs.length
    ? [`${lesson.id}: các câu tf phải cùng có hoặc cùng không có "ng"`]
    : []
}

describe('nội dung bài học', () => {
  it('có ít nhất một file nội dung', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  for (const { file, raw } of loaded) {
    describe(file, () => {
      it('đúng schema', () => {
        const parsed = LessonUnitFileSchema.safeParse(raw)
        if (!parsed.success) {
          const issues = parsed.error.issues
            .slice(0, 12)
            .map((i) => `${i.path.join('.')}: ${i.message}`)
          throw new Error(`Sai schema:\n  ${issues.join('\n  ')}`)
        }
      })

      it('quy tắc nội dung', () => {
        const parsed = LessonUnitFileSchema.parse(raw)
        const errors: string[] = []
        const ids = new Set<string>()
        for (const lesson of parsed.lessons) {
          if (!lesson.id.startsWith(`${parsed.unit.id}.`)) {
            errors.push(`${lesson.id}: id phải bắt đầu bằng "${parsed.unit.id}."`)
          }
          if (ids.has(lesson.id)) errors.push(`${lesson.id}: id trùng trong file`)
          ids.add(lesson.id)
          lesson.exercises.forEach((ex, i) => {
            errors.push(...problems(ex, `${lesson.id} bài tập #${i + 1} (${ex.type})`))
          })
          const text = JSON.stringify(lesson)
          if (/<\/?[a-z][^>]*>/i.test(text)) errors.push(`${lesson.id}: không dùng thẻ HTML`)
          if (lesson.exercises.length < 6) errors.push(`${lesson.id}: cần ít nhất 6 bài tập`)
          const types = new Set(lesson.exercises.map((e) => e.type))
          if (types.size < 2) errors.push(`${lesson.id}: nên trộn ít nhất 2 dạng bài tập`)
          errors.push(...tfNgErrors(lesson))
          errors.push(...passageExerciseErrors(lesson))
          // Hình minh hoạ ở khối sounds/examples (bài học cùng con) phải là id hình có thật
          for (const block of lesson.blocks) {
            if (block.type !== 'sounds' && block.type !== 'examples') continue
            for (const item of block.items) {
              if (item.picture && !ALL_PICTURE_IDS.includes(item.picture))
                errors.push(`${lesson.id}: hình ${item.picture} không tồn tại`)
            }
          }
        }
        errors.push(...levelBandErrors(parsed.unit.title, parsed.lessons))
        expect(errors).toEqual([])
      })
    })
  }

  it('id bài học và mã chương không trùng giữa các file', () => {
    const lessonIds = new Set<string>()
    const unitIds = new Set<string>()
    const orders = new Set<number>()
    for (const { raw } of loaded) {
      const parsed = LessonUnitFileSchema.safeParse(raw)
      if (!parsed.success) continue
      expect(unitIds.has(parsed.data.unit.id)).toBe(false)
      expect(orders.has(parsed.data.unit.order)).toBe(false)
      unitIds.add(parsed.data.unit.id)
      orders.add(parsed.data.unit.order)
      for (const l of parsed.data.lessons) {
        expect(lessonIds.has(l.id)).toBe(false)
        lessonIds.add(l.id)
      }
    }
  })
})

// --- Bài đọc, ngữ pháp, mẫu câu: cùng cách kiểm tra, quy tắc riêng ---

function loadDir(name: string): Array<{ file: string; raw: unknown }> {
  const dir = resolve('content/curated', name)
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ file, raw: JSON.parse(readFileSync(resolve(dir, file), 'utf8')) as unknown }))
}

function lessonKindSuite(
  name: string,
  schema: z.ZodType<Pick<z.infer<typeof LessonUnitFileSchema>, 'unit' | 'lessons'>>,
  extra: (lesson: z.infer<typeof LessonUnitFileSchema>['lessons'][number]) => string[]
): void {
  describe(`nội dung ${name}`, () => {
    const entries = loadDir(name)
    it('có ít nhất một file nội dung', () => expect(entries.length).toBeGreaterThan(0))
    for (const { file, raw } of entries) {
      it(`${file}: đúng schema và quy tắc nội dung`, () => {
        const parsed = schema.safeParse(raw)
        if (!parsed.success) {
          const issues = parsed.error.issues
            .slice(0, 12)
            .map((i) => `${i.path.join('.')}: ${i.message}`)
          throw new Error(`Sai schema:\n  ${issues.join('\n  ')}`)
        }
        const errors: string[] = []
        const ids = new Set<string>()
        for (const lesson of parsed.data.lessons) {
          if (!lesson.id.startsWith(`${parsed.data.unit.id}.`))
            errors.push(`${lesson.id}: sai tiền tố id`)
          if (ids.has(lesson.id)) errors.push(`${lesson.id}: id trùng trong file`)
          ids.add(lesson.id)
          lesson.exercises.forEach((ex, i) =>
            errors.push(...problems(ex, `${lesson.id} bài tập #${i + 1} (${ex.type})`))
          )
          if (/<\/?[a-z][^>]*>/i.test(JSON.stringify(lesson)))
            errors.push(`${lesson.id}: không dùng thẻ HTML`)
          errors.push(...tfNgErrors(lesson))
          errors.push(...passageExerciseErrors(lesson))
          errors.push(...extra(lesson))
        }
        errors.push(...levelBandErrors(parsed.data.unit.title, parsed.data.lessons))
        expect(errors).toEqual([])
      })
    }
  })
}

lessonKindSuite('readings', ReadingUnitFileSchema, (lesson) => {
  const out: string[] = []
  const passages = lesson.blocks.filter((b) => b.type === 'passage')
  if (passages.length === 0) out.push(`${lesson.id}: bài đọc cần có block passage`)
  for (const b of passages) {
    if (b.type !== 'passage') continue
    const words = b.paragraphs
      .map((p) => p.en)
      .join(' ')
      .split(/\s+/).length
    if (b.paragraphs.some((p) => !p.vi))
      out.push(`${lesson.id}: mỗi đoạn cần có bản dịch tiếng Việt`)
    if (words < 25) out.push(`${lesson.id}: bài đọc quá ngắn`)
  }
  if (!lesson.exercises.some((e) => e.type === 'tf'))
    out.push(`${lesson.id}: cần ít nhất một câu đúng/sai`)
  return out
})
lessonKindSuite('grammar', GrammarUnitFileSchema, () => [])
lessonKindSuite('listening', ListeningUnitFileSchema, (lesson) => {
  const out: string[] = []
  const audio = lesson.blocks.filter((b) => b.type === 'audio')
  if (audio.length !== 1) out.push(`${lesson.id}: bài nghe cần đúng một block audio`)
  for (const b of audio) {
    if (b.type !== 'audio') continue
    if (b.lines.some((l) => !l.vi)) out.push(`${lesson.id}: mỗi câu cần có bản dịch tiếng Việt`)
    const speakers = new Set(b.lines.map((l) => l.speaker ?? '-'))
    if (speakers.size > 1 && speakers.has('-'))
      out.push(`${lesson.id}: không trộn câu có và không có người nói`)
    const words = b.lines
      .map((l) => l.en)
      .join(' ')
      .split(/\s+/).length
    if (words < 30) out.push(`${lesson.id}: bài nghe quá ngắn (${words} từ)`)
  }
  if (lesson.exercises.some((e) => e.type === 'order'))
    out.push(`${lesson.id}: bài nghe không dùng sắp xếp câu`)
  return out
})
describe('bài nghe bản thu thật (VOA)', () => {
  const files = loadDir('listening')
    .map(({ file, raw }) => ({ file, data: ListeningUnitFileSchema.parse(raw) }))
    .filter(({ data }) => data.license === 'public-domain')
  const MP3_DIR = join(process.cwd(), 'content/curated/listening-audio')
  for (const { file, data } of files) {
    it(`${file}: có MP3, nguồn VOA, không lẫn tin hãng`, () => {
      for (const lesson of data.lessons) {
        const audio = lesson.blocks.find((b) => b.type === 'audio')
        const rec = audio?.type === 'audio' ? audio.recording : undefined
        expect(rec, `${lesson.id}: thiếu recording`).toBeTruthy()
        expect(rec?.sourceUrl).toMatch(/^https:\/\/learningenglish\.voanews\.com\//)
        expect(existsSync(join(MP3_DIR, `${rec?.id}.mp3`)), `${lesson.id}: thiếu MP3`).toBe(true)
        const text = JSON.stringify(lesson) + (rec?.credit ?? '')
        expect(
          /\b(AP|Reuters|AFP)\b|Associated Press/.test(text),
          `${lesson.id}: lẫn tin hãng`
        ).toBe(false)
      }
    })
  }
})

it('có đủ 30 bài nghe trải từ Pre-A1 đến B1', () => {
  const lessons = loadDir('listening').flatMap(
    ({ raw }) => ListeningUnitFileSchema.parse(raw).lessons
  )
  expect(lessons.length).toBeGreaterThanOrEqual(30)
  expect(new Set(lessons.map((l) => l.level)).size).toBeGreaterThanOrEqual(4)
})

describe('nội dung mẫu câu', () => {
  const entries = loadDir('phrasebook')
  it('có ít nhất một file nội dung', () => expect(entries.length).toBeGreaterThan(0))
  const categoryIds = new Set<string>()
  for (const { file, raw } of entries) {
    it(`${file}: đúng schema, không trùng câu`, () => {
      const parsed = PhrasebookFileSchema.parse(raw)
      expect(categoryIds.has(parsed.category.id)).toBe(false)
      categoryIds.add(parsed.category.id)
      const en = parsed.phrases.map((p) => norm(p.en))
      expect(new Set(en).size).toBe(en.length)
    })
  }
})

describe('id nội dung dùng chung bảng tiến độ', () => {
  it('id bài học, bài đọc, ngữ pháp không trùng nhau', () => {
    const ids = new Set<string>()
    const unitIds = new Set<string>()
    const orders = new Map<string, Set<number>>()
    for (const [name, schema] of [
      ['lessons', LessonUnitFileSchema],
      ['readings', ReadingUnitFileSchema],
      ['grammar', GrammarUnitFileSchema],
      ['listening', ListeningUnitFileSchema]
    ] as const) {
      for (const { raw } of loadDir(name)) {
        const parsed = schema.parse(raw)
        expect(unitIds.has(parsed.unit.id), `chương ${parsed.unit.id} trùng`).toBe(false)
        unitIds.add(parsed.unit.id)
        const used = orders.get(name) ?? new Set<number>()
        expect(used.has(parsed.unit.order), `${name}: order ${parsed.unit.order} trùng`).toBe(false)
        used.add(parsed.unit.order)
        orders.set(name, used)
        for (const l of parsed.lessons) {
          expect(ids.has(l.id), `${l.id} trùng`).toBe(false)
          ids.add(l.id)
        }
      }
    }
  })
})

describe('nội dung kiểm tra đầu vào', () => {
  const entries = loadDir('placement')
  it('có ngân hàng ngữ pháp và đọc hiểu', () => {
    const skills = entries.map(({ raw }) => PlacementBankFileSchema.parse(raw).skill)
    expect(skills).toEqual(expect.arrayContaining(['grammar', 'reading']))
  })
  for (const { file, raw } of entries) {
    it(`${file}: đúng schema, đáp án hợp lệ, id không trùng`, () => {
      const data = PlacementBankFileSchema.parse(raw)
      const errors: string[] = []
      const ids = new Set<string>()
      for (const item of data.items) {
        if (ids.has(item.id)) errors.push(`${item.id}: id trùng`)
        ids.add(item.id)
        if (item.answer >= item.choices.length) errors.push(`${item.id}: answer ngoài phạm vi`)
        if (new Set(item.choices.map(norm)).size !== item.choices.length)
          errors.push(`${item.id}: choices trùng`)
        if (data.skill === 'grammar' && item.prompt.split('___').length !== 2) {
          errors.push(`${item.id}: câu ngữ pháp cần đúng một "___"`)
        }
        if (data.skill === 'reading' && !item.passage) errors.push(`${item.id}: thiếu passage`)
      }
      expect(errors).toEqual([])
    })
  }
  it('mỗi kỹ năng phủ nhiều bậc để bài kiểm tra thích nghi được', () => {
    for (const skill of ['grammar', 'reading'] as const) {
      const levels = new Set<string>()
      for (const { raw } of entries) {
        const data = PlacementBankFileSchema.parse(raw)
        if (data.skill === skill) data.items.forEach((i) => levels.add(i.level))
      }
      expect(levels.size, skill).toBeGreaterThanOrEqual(8)
    }
  })
})

describe('nội dung cho trẻ em', () => {
  const entries = loadDir('kids')
  it('có file nội dung', () => expect(entries.length).toBeGreaterThan(0))
  const activityIds = new Set<string>()
  const unitIds = new Set<string>()
  const orders = new Set<number>()
  for (const { file, raw } of entries) {
    it(`${file}: đúng schema, hình tồn tại, quy tắc theo loại hoạt động`, () => {
      const data = KidsFileSchema.parse(raw)
      expect(unitIds.has(data.unit.id)).toBe(false)
      unitIds.add(data.unit.id)
      expect(orders.has(data.unit.order)).toBe(false)
      orders.add(data.unit.order)
      expect(PICTURE_IDS).toContain(data.unit.picture)
      const errors: string[] = []
      for (const a of data.activities) {
        if (activityIds.has(a.id)) errors.push(`${a.id}: id trùng`)
        activityIds.add(a.id)
        if (a.picture && !PICTURE_IDS.includes(a.picture))
          errors.push(`${a.id}: hình ${a.picture} không tồn tại`)
        const texts = a.items.map((i) => i.text.toLowerCase())
        if (new Set(texts).size !== texts.length) errors.push(`${a.id}: mục trùng nhau`)
        for (const item of a.items) {
          if (item.picture && !PICTURE_IDS.includes(item.picture)) {
            errors.push(`${a.id}/${item.text}: hình ${item.picture} không tồn tại`)
          }
          if (a.kind === 'trace' && !/^[A-Z]$/.test(item.text)) {
            errors.push(`${a.id}/${item.text}: tập viết chỉ nhận một chữ in hoa A–Z`)
          }
          if (a.kind === 'book' && !/[.!?]$/.test(item.text)) {
            errors.push(`${a.id}/${item.text}: câu trong sách tranh cần có dấu kết câu`)
          }
          if (a.kind === 'blend') {
            if (!item.letters || !item.sounds)
              errors.push(`${a.id}/${item.text}: thiếu letters/sounds`)
            else {
              if (item.letters.join('') !== item.text)
                errors.push(`${a.id}/${item.text}: letters không ghép thành từ`)
              if (item.letters.length !== item.sounds.length)
                errors.push(`${a.id}/${item.text}: số âm khác số chữ`)
            }
          }
          if (['sounds', 'blend', 'book', 'speak'].includes(a.kind) && !item.picture) {
            errors.push(`${a.id}/${item.text}: cần có hình để chơi nghe → chọn hình`)
          }
        }
        // Chơi chọn hình cần ít nhất 3 hình khác nhau để có lựa chọn
        const pics = new Set(a.items.map((i) => i.picture).filter(Boolean))
        if (['sounds', 'blend', 'book'].includes(a.kind) && pics.size < 3)
          errors.push(`${a.id}: cần ≥ 3 hình khác nhau`)
      }
      expect(errors).toEqual([])
    })
  }
})

describe('nội dung lộ trình', () => {
  const entries = loadDir('courses')
  const idsByKind: Record<string, Set<string>> = {}
  for (const [kind, dir, schema] of [
    ['lesson', 'lessons', LessonUnitFileSchema],
    ['grammar', 'grammar', GrammarUnitFileSchema],
    ['reading', 'readings', ReadingUnitFileSchema],
    ['listening', 'listening', ListeningUnitFileSchema]
  ] as const) {
    idsByKind[kind] = new Set(
      loadDir(dir).flatMap(({ raw }) => schema.parse(raw).lessons.map((l) => l.id))
    )
  }

  it('có ít nhất hai khoá', () => expect(entries.length).toBeGreaterThanOrEqual(2))

  const courseIds = new Set<string>()
  for (const { file, raw } of entries) {
    it(`${file}: đúng schema, mọi bước trỏ tới bài có thật, không lặp bài`, () => {
      const data = CourseFileSchema.parse(raw)
      expect(courseIds.has(data.course.id)).toBe(false)
      courseIds.add(data.course.id)
      const errors: string[] = []
      const seen = new Set<string>()
      for (const unit of data.units) {
        for (const step of unit.steps) {
          if (!idsByKind[step.kind].has(step.id))
            errors.push(`${step.kind}:${step.id} không tồn tại`)
          if (seen.has(step.id)) errors.push(`${step.id} lặp trong khoá`)
          seen.add(step.id)
        }
      }
      expect(errors).toEqual([])
    })
  }
})

describe('schema dạng bài đọc nâng cao (headings, summary, focus, keepOrder)', () => {
  const ok = (ex: unknown): boolean => LessonExerciseSchema.safeParse(ex).success
  const H = { type: 'headings', headings: ['A', 'B', 'C', 'D'], answers: [1, 0, 3] }
  const S = { type: 'summary', text: 'X ___ and ___.', answers: ['a', 'b'], distractors: ['c'] }

  it('headings: hợp lệ; sai khi đáp án ngoài phạm vi, trùng, thiếu tiêu đề thừa, tiêu đề trùng', () => {
    expect(ok(H)).toBe(true)
    expect(ok({ ...H, answers: [1, 0, 4] })).toBe(false)
    expect(ok({ ...H, answers: [1, 1, 3] })).toBe(false)
    expect(ok({ ...H, headings: ['A', 'B', 'C'] })).toBe(false)
    expect(ok({ ...H, headings: ['A', 'B', 'c', 'C '] })).toBe(false)
    expect(ok({ ...H, answers: [0] })).toBe(false)
  })

  it('summary: hợp lệ; sai khi số "___" khác số đáp án hoặc ngân hàng từ trùng (không phân biệt hoa/thường)', () => {
    expect(ok(S)).toBe(true)
    expect(ok({ ...S, text: 'X ___ and ___ or ___.' })).toBe(false)
    expect(ok({ ...S, distractors: ['A'] })).toBe(false)
    expect(ok({ ...S, distractors: [] })).toBe(false)
  })

  it('mcq: focus thuộc danh sách; keepOrder cho mcq/gap/listen', () => {
    const mcq = { type: 'mcq', prompt: 'Q', choices: ['a', 'b'], answer: 0 }
    expect(ok({ ...mcq, focus: 'inference', keepOrder: true })).toBe(true)
    expect(ok({ ...mcq, focus: 'opinion' })).toBe(false)
    expect(
      ok({ type: 'gap', prompt: '___ x', answers: ['a'], choices: ['a', 'b'], keepOrder: true })
    ).toBe(true)
    expect(ok({ type: 'listen', say: 's', choices: ['a', 'b'], answer: 1, keepOrder: true })).toBe(
      true
    )
  })

  it('headings cần passage và số đáp án bằng số đoạn', () => {
    const ex = LessonExerciseSchema.parse(H)
    const para = { en: 'p' }
    expect(passageExerciseErrors({ id: 'x.y', blocks: [], exercises: [ex] })).toHaveLength(1)
    expect(
      passageExerciseErrors({
        id: 'x.y',
        blocks: [{ type: 'passage', paragraphs: [para, para] }],
        exercises: [ex]
      })
    ).toHaveLength(1)
    expect(
      passageExerciseErrors({
        id: 'x.y',
        blocks: [{ type: 'passage', paragraphs: [para, para, para] }],
        exercises: [ex]
      })
    ).toEqual([])
  })
})

describe('bài đọc B1+ (AUTHORING.md: bài đọc từ B1_1)', () => {
  // Mọi bài đọc từ B1_1 trở lên (51 bài, soạn lại 2026-11-12); hai bài mẫu cho người soạn: readb1.making-new-friends, readc1.nudges
  const b1 = LEVEL_CODES.indexOf('B1_1')
  const lessons = loadDir('readings')
    .flatMap(({ raw }) => ReadingUnitFileSchema.parse(raw).lessons)
    .filter((l) => LEVEL_CODES.indexOf(l.level) >= b1)
  it('có đủ 51 bài B1+', () => {
    expect(lessons.length).toBeGreaterThanOrEqual(51)
  })
  for (const lesson of lessons) {
    const id = lesson.id
    it(`${id}: 7–10 câu, có summary + mcq suy luận + mcq từ trong ngữ cảnh (+ headings từ B2), có explain`, () => {
      const ex = lesson.exercises
      const count = (pred: (e: LessonExercise) => boolean): number => ex.filter(pred).length
      expect(ex.length).toBeGreaterThanOrEqual(7)
      expect(ex.length).toBeLessThanOrEqual(10)
      expect(count((e) => e.type === 'summary')).toBeGreaterThanOrEqual(1)
      expect(count((e) => e.type === 'mcq' && e.focus === 'inference')).toBeGreaterThanOrEqual(1)
      expect(count((e) => e.type === 'mcq' && e.focus === 'vocab')).toBeGreaterThanOrEqual(1)
      const b2Plus = LEVEL_CODES.indexOf(lesson.level) >= LEVEL_CODES.indexOf('B2_1')
      if (b2Plus) expect(count((e) => e.type === 'headings')).toBe(1)
      // Đáp án đúng không được lộ vì dài hơn hẳn: không quá 1,3 lần lựa chọn sai dài nhất (bỏ qua chênh dưới 10 ký tự)
      ex.forEach((e, i) => {
        if (e.type !== 'mcq') return
        const right = e.choices[e.answer].length
        const wrong = Math.max(...e.choices.filter((_, n) => n !== e.answer).map((c) => c.length))
        expect(
          right > wrong * 1.3 && right - wrong >= 10,
          `${id} câu ${i + 1}: đáp án đúng dài hơn hẳn các lựa chọn sai`
        ).toBe(false)
      })
      for (const e of ex)
        if (e.type === 'summary' || e.type === 'headings' || (e.type === 'mcq' && e.focus))
          expect('explain' in e && e.explain, `${id}: ${e.type} thiếu explain`).toBeTruthy()
    })
  }
})

describe('mọi bài (học/ngữ pháp/đọc/nghe) qua được schema trả về của IPC', () => {
  it('LessonSchema chấp nhận từng bài', () => {
    const dirs = ['lessons', 'grammar', 'readings', 'listening']
    const bad: string[] = []
    for (const dir of dirs) {
      const base = resolve('content/curated', dir)
      for (const f of readdirSync(base).filter((n) => n.endsWith('.json'))) {
        const data = JSON.parse(readFileSync(resolve(base, f), 'utf8').replace(/^\p{Cf}/u, '')) as {
          lessons: unknown[]
        }
        for (const l of data.lessons) {
          const r = LessonSchema.safeParse(l)
          if (!r.success) bad.push(`${dir}/${f}: ${(l as { id: string }).id}`)
        }
      }
    }
    expect(bad).toEqual([])
  })
})
