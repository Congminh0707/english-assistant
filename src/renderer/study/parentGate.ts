import type { StudyPage } from './places'

/** Trang chỉ phụ huynh được vào khi đang dùng hồ sơ trẻ em (docs/superpowers/specs/2026-12-20-kids-learning-path-design.md §4.3) */
export const PARENT_ONLY_PAGES: readonly StudyPage[] = ['parent', 'settings']

/**
 * Có phải hỏi PIN trước khi mở trang này không: chỉ với hồ sơ trẻ em, chỉ trang Phụ huynh / Cài đặt, và chỉ khi
 * phụ huynh chưa nhập PIN trong phiên này. Hồ sơ người lớn không bao giờ bị chặn.
 */
export function needsParentGate(page: StudyPage, isChild: boolean, unlocked: boolean): boolean {
  return isChild && !unlocked && PARENT_ONLY_PAGES.includes(page)
}
