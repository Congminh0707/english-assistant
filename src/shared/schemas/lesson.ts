// Bài học nền tảng (chữ cái, phát âm, mẫu câu, các thì...) — định dạng file nội dung tự soạn:
//   content/curated/lessons/<số>-<tên>.json  (một file = một chương gồm nhiều bài)
// Giải thích bằng tiếng Việt; ví dụ tiếng Anh nghe được bằng TTS; bài tập chấm tại chỗ.
import { z } from 'zod'
import { LevelCode } from './content/level'
import { TRANSLATE_MAX_CHARS, WRITE_MAX_CHARS } from '../writing'
import { RESPOND_QUESTION_MAX_CHARS, RESPOND_SAMPLE_MAX_CHARS } from '../speaking'

const Text = z.string().trim().min(1)

/**
 * Văn bản giải thích dùng cú pháp rất nhỏ (không HTML):
 * đoạn cách nhau bằng dòng trống; dòng bắt đầu "- " là mục danh sách;
 * **chữ đậm**; `cụm tiếng Anh` hiển thị nổi bật.
 */
export const LessonBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), md: Text }),
  /** Hộp lưu ý / mẹo / lỗi hay gặp của người Việt */
  z.object({ type: z.literal('tip'), md: Text }),
  /** Ví dụ câu có nút nghe */
  z.object({
    type: z.literal('examples'),
    title: Text.optional(),
    items: z
      .array(
        z.object({
          en: Text,
          vi: Text,
          note: Text.optional(),
          /** Id hình minh hoạ (một id trong ALL_PICTURE_IDS), hiện cạnh câu */
          picture: Text.optional()
        })
      )
      .min(1)
  }),
  z.object({
    type: z.literal('table'),
    title: Text.optional(),
    head: z.array(Text).min(2).max(6),
    rows: z.array(z.array(z.string())).min(1)
  }),
  /** Lưới âm/từ để bấm nghe (chữ cái, âm, từ mẫu) */
  z.object({
    type: z.literal('sounds'),
    title: Text.optional(),
    items: z
      .array(
        z.object({
          /** Hiển thị trên ô */
          text: Text,
          /** Phiên âm IPA (Mỹ) */
          ipa: Text.optional(),
          /** Ghi chú ngắn (vd mẹo phát âm, từ ví dụ) */
          note: Text.optional(),
          /** Chuỗi đưa cho TTS đọc nếu khác `text` (vd chữ cái "A" đọc là "ay") */
          say: Text.optional(),
          /** Id hình minh hoạ (một id trong ALL_PICTURE_IDS) thay cho hình suy ra từ `text` */
          picture: Text.optional()
        })
      )
      .min(1)
  }),
  /** Bài nghe: các câu thoại đọc bằng TTS (người nói A/B dùng hai giọng khác nhau), có điều khiển tốc độ / lặp A–B / chép lời */
  z.object({
    type: z.literal('audio'),
    title: Text.optional(),
    lines: z
      .array(z.object({ speaker: z.enum(['A', 'B']).optional(), en: Text, vi: Text.optional() }))
      .min(2)
      .max(24),
    /** Ẩn lời thoại lúc đầu để luyện nghe (người học bấm để hiện) */
    hideText: z.boolean().optional(),
    /**
     * Bản thu thật (không phải TTS): file MP3 nằm trong gói `listening-audio` (khoá `realAudioText(id)`), `lines` là các
     * đoạn lời thoại hiển thị bên cạnh (không căn giờ). Chưa có gói → lời thoại vẫn đọc được, nút nghe mời tải gói.
     */
    recording: z
      .object({
        /** Khớp tên file `content/curated/listening-audio/<id>.mp3` */
        id: z.string().regex(/^[a-z0-9-]+$/),
        /** Trang gốc của bản thu */
        sourceUrl: z.string().url(),
        /** Dòng ghi công hiện dưới trình phát */
        credit: Text,
        seconds: z.number().int().min(10).max(1800)
      })
      .optional()
  }),
  /** Bài đọc: đoạn văn có thể bấm từ để tra, nghe từng câu, bật/tắt bản dịch tiếng Việt từng đoạn */
  z.object({
    type: z.literal('passage'),
    title: Text.optional(),
    paragraphs: z
      .array(z.object({ en: Text, vi: Text.optional() }))
      .min(1)
      .max(12)
  })
])
export type LessonBlock = z.infer<typeof LessonBlockSchema>

/** Loại câu hỏi đọc hiểu của `mcq` (nhãn nhỏ trên câu hỏi; `detail` = chi tiết, không hiện nhãn) */
export const MCQ_FOCUS = ['detail', 'main_idea', 'inference', 'vocab', 'purpose'] as const
export type McqFocus = (typeof MCQ_FOCUS)[number]

/** Số chỗ trống "___" trong một chuỗi */
export const blankCount = (text: string): number => text.split('___').length - 1

const lower = (s: string): string => s.trim().toLowerCase()

export const LessonExerciseSchema = z.discriminatedUnion('type', [
  /** Trắc nghiệm (lựa chọn được xáo khi hiển thị, trừ khi `keepOrder`) */
  z.object({
    type: z.literal('mcq'),
    prompt: Text,
    choices: z.array(Text).min(2).max(4),
    answer: z.number().int().min(0).max(3),
    /** Loại câu hỏi đọc hiểu (ý chính, suy luận, từ trong ngữ cảnh, mục đích tác giả) */
    focus: z.enum(MCQ_FOCUS).optional(),
    /** Giữ nguyên thứ tự lựa chọn (lựa chọn nhắc tới lựa chọn khác, vd "Both together", hoặc Có/Không) */
    keepOrder: z.boolean().optional(),
    explain: Text.optional()
  }),
  /**
   * Ghép tiêu đề với đoạn (matching_headings): `answers[i]` = chỉ số trong `headings` của tiêu đề đoạn i (từ 0) trong
   * block `passage` đầu tiên của bài; có tiêu đề thừa (gây nhiễu). Số đoạn khớp `answers` kiểm ở test nội dung.
   */
  z
    .object({
      type: z.literal('headings'),
      prompt: Text.optional(),
      headings: z.array(Text).min(3).max(8),
      answers: z.array(z.number().int().min(0)).min(2).max(6),
      explain: Text.optional()
    })
    .superRefine((ex, ctx) => {
      if (ex.answers.some((a) => a >= ex.headings.length))
        ctx.addIssue({
          code: 'custom',
          path: ['answers'],
          message: 'answers ngoài phạm vi headings'
        })
      if (new Set(ex.answers).size !== ex.answers.length)
        ctx.addIssue({ code: 'custom', path: ['answers'], message: 'mỗi tiêu đề chỉ dùng một lần' })
      if (ex.headings.length < ex.answers.length + 1)
        ctx.addIssue({
          code: 'custom',
          path: ['headings'],
          message: 'cần ít nhất một tiêu đề thừa'
        })
      if (new Set(ex.headings.map(lower)).size !== ex.headings.length)
        ctx.addIssue({ code: 'custom', path: ['headings'], message: 'tiêu đề trùng nhau' })
    }),
  /**
   * Hoàn thành tóm tắt bằng ngân hàng từ: `text` có 2–6 chỗ "___", `answers` theo thứ tự chỗ trống; ngân hàng =
   * answers + distractors, xáo khi hiển thị
   */
  z
    .object({
      type: z.literal('summary'),
      text: Text,
      answers: z.array(Text).min(2).max(6),
      distractors: z.array(Text).min(1).max(4),
      explain: Text.optional()
    })
    .superRefine((ex, ctx) => {
      const blanks = blankCount(ex.text)
      if (blanks !== ex.answers.length)
        ctx.addIssue({
          code: 'custom',
          path: ['text'],
          message: `số "___" (${blanks}) khác số answers (${ex.answers.length})`
        })
      const bank = [...ex.answers, ...ex.distractors].map(lower)
      if (new Set(bank).size !== bank.length)
        ctx.addIssue({ code: 'custom', path: ['distractors'], message: 'ngân hàng từ có từ trùng' })
    }),
  /** Điền chỗ trống "___" (gõ, hoặc chọn nếu có `choices`) */
  z.object({
    type: z.literal('gap'),
    /** Câu có đúng một chỗ trống "___" */
    prompt: Text,
    /** Các đáp án chấp nhận (không phân biệt hoa/thường) */
    answers: z.array(Text).min(1),
    choices: z.array(Text).min(2).max(4).optional(),
    /** Giữ nguyên thứ tự `choices` (mặc định xáo khi hiển thị) */
    keepOrder: z.boolean().optional(),
    explain: Text.optional()
  }),
  /** Sắp xếp các từ thành câu đúng */
  z.object({
    type: z.literal('order'),
    /** Gợi ý nghĩa tiếng Việt */
    hint: Text,
    answer: Text,
    explain: Text.optional()
  }),
  /** Ghép cặp */
  z.object({
    type: z.literal('match'),
    prompt: Text.optional(),
    pairs: z
      .array(z.object({ left: Text, right: Text }))
      .min(3)
      .max(6)
  }),
  /** Đúng / Sai (/ Không có thông tin nếu `ng`) — dạng true_false_ng của bài đọc hiểu */
  z.object({
    type: z.literal('tf'),
    statement: Text,
    /** Có thêm lựa chọn "Không có thông tin" (kiểu IELTS) */
    ng: z.boolean().optional(),
    answer: z.enum(['true', 'false', 'ng']),
    explain: Text.optional()
  }),
  /** Chọn hình (emoji): thấy từ rồi chọn hình, hoặc `listen` — nghe từ rồi chọn hình */
  z.object({
    type: z.literal('picture'),
    /** Từ tiếng Anh (hiển thị, hoặc chỉ đọc bằng TTS nếu `listen`) */
    word: Text,
    listen: z.boolean().optional(),
    /** Các hình dạng emoji */
    choices: z.array(Text).min(2).max(4),
    answer: z.number().int().min(0).max(3),
    explain: Text.optional()
  }),
  /** Nói: đọc to câu/từ mẫu, chấm bằng nhận dạng giọng nói offline (Whisper) — xem shared/speech.ts */
  z.object({
    type: z.literal('speak'),
    /** Câu hoặc từ cần nói (cũng là văn bản của nút "Nghe mẫu") */
    say: Text,
    prompt: Text.optional(),
    /** Một từ đơn (pronounce_word) thay vì cả câu (speak_repeat) */
    word: z.boolean().optional(),
    explain: Text.optional()
  }),
  /**
   * Dịch câu Việt → Anh (translate_sentence): so khớp với các đáp án mẫu sau chuẩn hoá (shared/translationMatch.ts);
   * không khớp mà AI dùng được thì AI xét câu có chấp nhận được không (WritingService, docs/07 "Luyện viết")
   */
  z.object({
    type: z.literal('translate'),
    /** Câu tiếng Việt cần dịch */
    vi: Text.max(TRANSLATE_MAX_CHARS),
    /** Mọi bản dịch tiếng Anh chấp nhận được (cái đầu là đáp án hiện khi sai) — khi tắt AI đây là cách chấm duy nhất */
    answers: z.array(Text.max(TRANSLATE_MAX_CHARS)).min(1).max(20),
    explain: Text.optional()
  }),
  /** Viết theo đề (write_free): đạt khi AI chấm ≥ WRITE_PASS; tắt AI thì đạt khi đủ `minWords` từ */
  z.object({
    type: z.literal('write'),
    /** Đề bài (tiếng Việt, có thể kèm cụm tiếng Anh trong `...`) */
    prompt: Text.max(600),
    minWords: z.number().int().min(3).max(200),
    maxWords: z.number().int().min(5).max(250).optional(),
    /** Bài mẫu (hiện sau khi nộp) */
    sample: Text.max(WRITE_MAX_CHARS).optional(),
    explain: Text.optional()
  }),
  /**
   * Trả lời câu hỏi bằng giọng nói (speak_answer — tên `speak` đã dùng cho đọc to/shadowing): ghi âm ≤ 30 giây, Whisper
   * nhận dạng tại máy, người học bấm "Nhận xét bằng AI" thì lời nhận dạng (chữ) được AI chấm (`speaking_feedback`,
   * đạt ≥ RESPOND_PASS); không có AI thì đạt khi nói đủ `minWords` từ (SpeakingService, docs/07)
   */
  z.object({
    type: z.literal('respond'),
    /** Câu hỏi tiếng Anh (hiển thị + nút nghe) */
    question: Text.max(RESPOND_QUESTION_MAX_CHARS),
    /** Nghĩa tiếng Việt của câu hỏi (bấm để hiện) */
    vi: Text.max(RESPOND_QUESTION_MAX_CHARS).optional(),
    minWords: z.number().int().min(3).max(60),
    /** Câu trả lời mẫu (hiện sau khi chấm, có nút nghe) */
    sample: Text.max(RESPOND_SAMPLE_MAX_CHARS).optional(),
    explain: Text.optional()
  }),
  /** Nghe rồi chọn */
  z.object({
    type: z.literal('listen'),
    /** Chuỗi TTS đọc */
    say: Text,
    prompt: Text.optional(),
    choices: z.array(Text).min(2).max(4),
    answer: z.number().int().min(0).max(3),
    /** Giữ nguyên thứ tự `choices` (mặc định xáo khi hiển thị) */
    keepOrder: z.boolean().optional(),
    explain: Text.optional()
  })
])
export type LessonExercise = z.infer<typeof LessonExerciseSchema>

export const LessonSchema = z.object({
  /** '<mã chương>.<mã bài>', vd 'alphabet.letters' */
  id: z.string().regex(/^[a-z0-9]+\.[a-z0-9-]+$/),
  title: Text,
  summary: Text,
  /** Trình độ phù hợp (thang level chung) */
  level: LevelCode,
  /** Thời gian học dự kiến (phút) */
  minutes: z.number().int().min(1).max(30),
  blocks: z.array(LessonBlockSchema).min(2),
  exercises: z.array(LessonExerciseSchema).min(3).max(12)
})
export type Lesson = z.infer<typeof LessonSchema>

export const LessonUnitSchema = z.object({
  /** Mã chương, vd 'alphabet' — mọi bài trong chương có id bắt đầu bằng mã này */
  id: z.string().regex(/^[a-z0-9]+$/),
  title: Text,
  summary: Text,
  icon: Text,
  /** Thứ tự chương trong lộ trình */
  order: z.number().int().min(1),
  /**
   * Ai thấy chương này trong Kho bài: hồ sơ người lớn (`adult`), hồ sơ trẻ em (`child`) hoặc cả hai (`all`).
   * Chỉ lọc danh mục — bài trong chương ẩn vẫn mở được theo id (khoá học trỏ tới).
   */
  audience: z.enum(['adult', 'child', 'all']).default('all')
})

/**
 * Bài đọc: câu hỏi đọc hiểu, phải có đoạn `passage`. Tối đa 12 như bài học (trước 2026-11-12 là 8; bài B1+ soạn theo
 * AUTHORING.md có 7–10 câu gồm `summary`/`headings`)
 */
export const ReadingSchema = LessonSchema.extend({
  exercises: z.array(LessonExerciseSchema).min(3).max(12)
})
/** Điểm ngữ pháp: giải thích + vài bài tập nhanh */
export const GrammarPointSchema = LessonSchema.extend({
  exercises: z.array(LessonExerciseSchema).min(4).max(10)
})

/** Một file nội dung = một chương */
/** Bài học nền tảng: nhiều bài tập hơn các loại bài đọc/nghe/ngữ pháp */
export const FoundationLessonSchema = LessonSchema.extend({
  exercises: z.array(LessonExerciseSchema).min(6).max(12)
})

export const LessonUnitFileSchema = z.object({
  /** Nội dung tự soạn (docs/08-content-sources.md: proprietary-own) */
  license: z.literal('proprietary-own'),
  unit: LessonUnitSchema,
  lessons: z.array(FoundationLessonSchema).min(1)
})
export type LessonUnitFile = z.infer<typeof LessonUnitFileSchema>

/** Bài nghe: phải có block `audio`, ít bài tập hơn bài học nền tảng */
export const ListeningSchema = LessonSchema.extend({
  exercises: z.array(LessonExerciseSchema).min(3).max(8)
})
/** Bài nghe dùng bản thu thật của nguồn public domain (VOA): phải ghi nguồn; nguồn khác chưa được phép (docs/08 §6) */
export const ListeningSourceSchema = z.object({
  id: z.literal('voa'),
  license: z.literal('public-domain'),
  credit: Text
})
export const ListeningUnitFileSchema = LessonUnitFileSchema.extend({
  license: z.enum(['proprietary-own', 'public-domain']),
  source: ListeningSourceSchema.optional(),
  lessons: z.array(ListeningSchema).min(1)
}).superRefine((f, ctx) => {
  const real = f.lessons.some((l) => l.blocks.some((b) => b.type === 'audio' && b.recording))
  if (f.license === 'public-domain' && !f.source)
    ctx.addIssue({ code: 'custom', message: 'public-domain cần source' })
  if (real && f.license !== 'public-domain')
    ctx.addIssue({ code: 'custom', message: 'bản thu thật chỉ cho file public-domain có source' })
})
export const ReadingUnitFileSchema = LessonUnitFileSchema.extend({
  lessons: z.array(ReadingSchema).min(1)
})
export const GrammarUnitFileSchema = LessonUnitFileSchema.extend({
  lessons: z.array(GrammarPointSchema).min(1)
})

/** Loại nội dung kiểu bài học: bài nền tảng, ngữ pháp, bài đọc (dùng chung giao diện và dịch vụ) */
export const LessonKindSchema = z.enum(['lesson', 'grammar', 'reading', 'listening'])
export type LessonKind = z.infer<typeof LessonKindSchema>
export const LessonKindInputSchema = z.object({ kind: LessonKindSchema })

// --- Dữ liệu trả về cho giao diện ---

export const LessonProgressSchema = z.object({
  /** Điểm cao nhất (0–100); null = chưa làm */
  best: z.number().int().nullable(),
  /** Đã hoàn thành (điểm ≥ ngưỡng đạt) */
  done: z.boolean()
})

export const LessonSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  level: LevelCode,
  minutes: z.number().int(),
  exerciseCount: z.number().int(),
  progress: LessonProgressSchema
})

export const LessonCatalogSchema = z.object({
  units: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      summary: z.string(),
      icon: z.string(),
      lessons: z.array(LessonSummarySchema)
    })
  ),
  doneCount: z.number().int(),
  totalCount: z.number().int()
})
export type LessonCatalog = z.infer<typeof LessonCatalogSchema>

export const LessonCompleteInputSchema = z.object({
  lessonId: z.string().min(1),
  correct: z.number().int().min(0).max(12),
  total: z.number().int().min(1).max(12),
  /** Kết quả theo dạng bài (để thống kê độ chính xác và Elo theo kỹ năng); tổng không vượt `total` */
  byType: z
    .array(
      z.object({
        type: z.string().min(1).max(20),
        correct: z.number().int().min(0).max(12),
        total: z.number().int().min(1).max(12)
      })
    )
    .max(8)
    .optional()
})
export const LessonCompleteResultSchema = z.object({
  /** Điểm lần này (0–100) */
  score: z.number().int(),
  best: z.number().int(),
  /** Lần đầu đạt ngưỡng → có thưởng */
  firstCompletion: z.boolean(),
  xp: z.number().int(),
  coins: z.number().int(),
  /** Bài kế tiếp trong lộ trình (null nếu là bài cuối) */
  nextLessonId: z.string().nullable(),
  /** Bài đọc lần đầu đạt: số từ khó đã tự lưu vào sổ từ (không có = không áp dụng) */
  savedWords: z.number().int().optional()
})
export type LessonCompleteResult = z.infer<typeof LessonCompleteResultSchema>

/** Điểm tối thiểu (%) để tính là hoàn thành bài */
export const LESSON_PASS_PERCENT = 70
