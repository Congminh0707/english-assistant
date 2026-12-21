import { isParentLessonId } from '@shared/coursePath'
import type {
  CourseDetail,
  CourseFile,
  CourseList,
  CourseStepState,
  CourseSummary
} from '@shared/schemas/course'
import type { LessonKind } from '@shared/schemas/lesson'
import { AppError } from '../core/AppError'
import type { CourseLibrary } from '../content/CourseLibrary'
import type { LessonRepository } from '../db/repositories/LessonRepository'
import type { LessonService } from './LessonService'
import type { ProfileService } from './ProfileService'

type Progress = Map<string, { best: number; done: boolean }>

/**
 * Lộ trình học: ghép các bài có sẵn (nền tảng, ngữ pháp, đọc, nghe) thành khoá có thứ tự; tiến độ lấy từ chính tiến độ
 * của từng bài (lesson_progress) nên làm bài ở đâu cũng được tính vào khoá.
 */
export class CourseService {
  constructor(
    private readonly deps: {
      library: CourseLibrary
      services: Record<LessonKind, LessonService>
      repo: LessonRepository
      profiles: ProfileService
    }
  ) {}

  list(): CourseSummary[] {
    const progress = this.progress()
    return this.visible().map((c) => this.summarise(c, progress))
  }

  /** Danh sách khoá kèm trạng thái chờ phụ huynh cho phép (kênh course:list) */
  listState(): CourseList {
    const courses = this.list()
    return { courses, awaitingParent: this.awaitingParent(courses) }
  }

  /** Hồ sơ trẻ em đang dùng được tự theo khoá chung (`all`) chưa — phụ huynh đã nhập PIN cho phép */
  sharedAllowed(): boolean {
    const profile = this.deps.profiles.active()
    return !profile.isChild || profile.sharedCoursesApproved
  }

  /** Phụ huynh cho bé học tiếp khoá chung; trả danh sách mới để giao diện cập nhật ngay */
  approveShared(): CourseList {
    this.deps.profiles.approveSharedCourses()
    return this.listState()
  }

  /**
   * Hồ sơ trẻ em, chưa được phép học khoá chung, và mọi khoá dành cho bé đã xong (không còn khoá `child` nào có bước
   * chưa làm). Người lớn luôn false.
   */
  private awaitingParent(courses: CourseSummary[]): boolean {
    if (this.sharedAllowed()) return false
    return !courses.some((c) => c.audience === 'child' && c.next)
  }

  get(id: string): CourseDetail {
    // Khoá của nhóm khác (vd hồ sơ trẻ em mở khoá người lớn) coi như không tồn tại
    const course = this.visible().find((c) => c.course.id === id)
    if (!course) throw new AppError('NOT_FOUND', 'errors.notFound')
    const progress = this.progress()
    return {
      ...this.summarise(course, progress),
      units: course.units.map((u) => ({
        id: u.id,
        title: u.title,
        summary: u.summary,
        steps: u.steps.map((s) => this.step(s, progress))
      }))
    }
  }

  /**
   * Khoá hồ sơ đang dùng được thấy: hồ sơ trẻ em thấy khoá `child` rồi tới `all`, hồ sơ người lớn thấy `adult` và `all`.
   * Thư viện đã xếp theo `order`; sort ổn định nên trong mỗi nhóm vẫn giữ thứ tự `order`.
   */
  private visible(): CourseFile[] {
    const all = this.deps.library.courses()
    if (!this.deps.profiles.active().isChild)
      return all.filter((c) => c.course.audience !== 'child')
    const rank = (c: CourseFile): number => (c.course.audience === 'child' ? 0 : 1)
    return all.filter((c) => c.course.audience !== 'adult').sort((a, b) => rank(a) - rank(b))
  }

  private progress(): Progress {
    const rows = this.deps.repo.list(this.deps.profiles.activeId())
    return new Map(rows.map((r) => [r.lessonId, { best: r.best, done: !!r.completedAt }]))
  }

  private step(s: { kind: LessonKind; id: string }, progress: Progress): CourseStepState {
    const lesson = this.deps.services[s.kind].get(s.id)
    const p = progress.get(s.id)
    return {
      kind: s.kind,
      id: s.id,
      title: lesson.title,
      minutes: lesson.minutes,
      level: lesson.level,
      done: p?.done ?? false,
      best: p?.best ?? null,
      forParent: isParentLessonId(s.id)
    }
  }

  private summarise(course: CourseFile, progress: Progress): CourseSummary {
    const steps = course.units.flatMap((u) => u.steps).map((s) => this.step(s, progress))
    return {
      id: course.course.id,
      title: course.course.title,
      summary: course.course.summary,
      icon: course.course.icon,
      levelFrom: course.course.levelFrom,
      levelTo: course.course.levelTo,
      audience: course.course.audience,
      forParent: steps.length > 0 && steps.every((s) => s.forParent),
      stepsDone: steps.filter((s) => s.done).length,
      stepsTotal: steps.length,
      next: steps.find((s) => !s.done) ?? null
    }
  }
}
