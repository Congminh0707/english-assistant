// Lộ trình khoá học của hồ sơ trẻ em (docs/07 §12): dùng chung cho main (lộ trình hằng ngày) và renderer (khoá mở sẵn
// ở trang Lộ trình) để hai bên không lệch nhau.
import type { CourseSummary } from './schemas/course'

/** Bài cho bố mẹ: bài thuộc các chương "Học cùng con" (`parenting`, `parenting2`, …) */
export function isParentLessonId(id: string): boolean {
  return /^parenting\d*\./.test(id)
}

/**
 * Các khoá hồ sơ trẻ em được tự theo, giữ thứ tự danh sách (khoá `child` đứng trước): luôn có khoá `child`; khoá chung
 * (`all`) chỉ khi phụ huynh đã cho phép. Khoá cho bố mẹ (`forParent`) không bao giờ tự theo cho bé.
 */
export function childPathCourses<T extends Pick<CourseSummary, 'audience' | 'forParent'>>(
  courses: T[],
  sharedAllowed: boolean
): T[] {
  return courses.filter(
    (c) => !c.forParent && (c.audience === 'child' || (sharedAllowed && c.audience === 'all'))
  )
}
