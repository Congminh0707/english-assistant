import { LessonUnitFileSchema, type Lesson, type LessonUnitFile } from '@shared/schemas/lesson'
import type { z } from 'zod'

export interface LibraryUnit {
  id: string
  title: string
  summary: string
  icon: string
  order: number
  /** Ai thấy chương trong Kho bài (schema mặc định `all`) */
  audience: UnitAudience
  lessons: Lesson[]
}

export type UnitAudience = 'adult' | 'child' | 'all'

/**
 * Thư viện bài học nền tảng đã nạp từ content/curated/lessons/*.json (tự soạn, bundle sẵn trong app).
 * File sai schema bị bỏ qua kèm cảnh báo — một chương lỗi không làm hỏng cả app (test nội dung sẽ bắt lỗi từ trước).
 */
/** Phần LessonLibrary cần từ một file nội dung (file bài nghe có thêm license/source riêng) */
type LibraryFile = Pick<LessonUnitFile, 'unit' | 'lessons'>

export class LessonLibrary {
  private readonly unitList: LibraryUnit[]
  private readonly byId = new Map<string, Lesson>()
  private readonly order: string[] = []
  private readonly unitOf = new Map<string, LibraryUnit>()

  constructor(
    files: unknown[],
    warn: (message: string) => void = console.warn,
    schema: z.ZodType<LibraryFile> = LessonUnitFileSchema
  ) {
    const parsed: LibraryFile[] = []
    for (const file of files) {
      const result = schema.safeParse(file)
      if (result.success) parsed.push(result.data)
      else warn(`[lessons] bỏ qua file nội dung sai schema: ${result.error.issues[0]?.message}`)
    }
    this.unitList = parsed
      .map((f) => ({ ...f.unit, lessons: f.lessons }))
      .sort((a, b) => a.order - b.order)
    for (const unit of this.unitList) {
      for (const lesson of unit.lessons) {
        this.byId.set(lesson.id, lesson)
        this.unitOf.set(lesson.id, unit)
        this.order.push(lesson.id)
      }
    }
  }

  units(): LibraryUnit[] {
    return this.unitList
  }

  lesson(id: string): Lesson | undefined {
    return this.byId.get(id)
  }

  get lessonCount(): number {
    return this.order.length
  }

  /**
   * Bài kế tiếp trong lộ trình (qua chương); null nếu là bài cuối hoặc id lạ.
   * `visible` (nếu có) bỏ qua bài thuộc chương mà hồ sơ đang dùng không thấy (vd người lớn không bị dẫn sang chương của bé).
   */
  nextLessonId(id: string, visible?: (unit: LibraryUnit) => boolean): string | null {
    const i = this.order.indexOf(id)
    if (i < 0) return null
    for (const next of this.order.slice(i + 1)) {
      const unit = this.unitOf.get(next)
      if (!visible || (unit && visible(unit))) return next
    }
    return null
  }
}
