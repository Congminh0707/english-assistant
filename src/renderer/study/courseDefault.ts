import type { CourseSummary } from '@shared/schemas/course'

/**
 * Khoá mở sẵn ở trang Lộ trình.
 * Khoá dành cho bé (`audience: 'child'`) đi lần lượt: khoá đầu tiên còn bài được mở, dù bé từng học dở khoá khác
 * (vd Nền tảng A1) — tiến độ ở đó không kéo bé qua khoá của bé. Hết khoá của bé, hoặc hồ sơ người lớn (không thấy
 * khoá `child`): khoá đang học dở, rồi khoá đầu tiên còn bài, rồi khoá đầu tiên.
 */
export function defaultCourseId(courses: CourseSummary[]): string | null {
  const pick =
    courses.find((c) => c.audience === 'child' && c.next) ??
    courses.find((c) => c.next && c.stepsDone > 0) ??
    courses.find((c) => c.next) ??
    courses[0]
  return pick?.id ?? null
}
