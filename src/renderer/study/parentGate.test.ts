import { describe, expect, it } from 'vitest'
import { needsParentGate } from './parentGate'
import type { StudyPage } from './places'

describe('cổng PIN phụ huynh trong giao diện Học tập', () => {
  it.each<[string, StudyPage, boolean, boolean, boolean]>([
    ['bé mở Phụ huynh khi chưa nhập PIN', 'parent', true, false, true],
    ['bé mở Cài đặt khi chưa nhập PIN', 'settings', true, false, true],
    ['bé mở trang học thường', 'courses', true, false, false],
    ['đã nhập PIN trong phiên', 'settings', true, true, false],
    ['hồ sơ người lớn', 'settings', false, false, false]
  ])('%s', (_name, page, isChild, unlocked, expected) => {
    expect(needsParentGate(page, isChild, unlocked)).toBe(expected)
  })
})
