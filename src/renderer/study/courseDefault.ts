import { childPathCourses } from '@shared/coursePath'
import type { CourseSummary } from '@shared/schemas/course'

/**
 * Khoá mở sẵn ở trang Lộ trình.
 * Hồ sơ trẻ em (danh sách có khoá `child` — hồ sơ người lớn không thấy khoá này): khoá đi lần lượt theo
 * `childPathCourses` — khoá của bé trước, khoá chung chỉ khi phụ huynh đã cho phép (`awaitingParent` = false), không
 * bao giờ khoá cho bố mẹ; tiến độ ở khoá chung (vd Nền tảng A1) không kéo bé qua khoá của bé. Hết khoá được theo thì mở
 * khoá cuối cùng của bé (đã xong). Hồ sơ người lớn: khoá đang học dở (kể cả khoá cho bố mẹ), rồi khoá đầu tiên còn bài
 * không phải khoá cho bố mẹ (`forParent`), rồi khoá đầu tiên.
 */
export function defaultCourseId(courses: CourseSummary[], awaitingParent = false): string | null {
  if (courses.some((c) => c.audience === 'child')) {
    const path = childPathCourses(courses, !awaitingParent)
    const pick =
      path.find((c) => c.next) ?? path.filter((c) => c.audience === 'child').at(-1) ?? courses[0]
    return pick.id
  }
  const pick =
    courses.find((c) => c.next && c.stepsDone > 0) ??
    courses.find((c) => c.next && !c.forParent) ??
    courses[0]
  return pick?.id ?? null
}
