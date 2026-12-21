import { describe, expect, it } from 'vitest'
import type { CourseSummary } from '@shared/schemas/course'
import { defaultCourseId } from './courseDefault'

const step = {
  kind: 'lesson',
  id: 'x',
  title: 'x',
  minutes: 5,
  level: 'A1_1',
  done: false,
  best: null,
  forParent: false
} as const

function course(
  id: string,
  audience: CourseSummary['audience'],
  stepsDone: number,
  stepsTotal = 4,
  forParent = false
): CourseSummary {
  return {
    id,
    title: id,
    summary: id,
    icon: '',
    levelFrom: 'A1_1',
    levelTo: 'A1_2',
    audience,
    forParent,
    stepsDone,
    stepsTotal,
    next: stepsDone < stepsTotal ? step : null
  }
}

interface Case {
  name: string
  courses: CourseSummary[]
  awaitingParent?: boolean
  expected: string
}

describe('defaultCourseId: khoá mở sẵn ở trang Lộ trình', () => {
  it.each<Case>([
    {
      name: 'hồ sơ bé: bé đã học dở khoá chung (A1) vẫn mở khoá đầu tiên của bé',
      courses: [course('kids-a', 'child', 0), course('kids-b', 'child', 0), course('a1', 'all', 2)],
      expected: 'kids-a'
    },
    {
      name: 'hồ sơ bé: khoá của bé xong thì mở khoá kế của bé, không nhảy sang khoá chung đã học dở',
      courses: [course('kids-a', 'child', 4), course('kids-b', 'child', 0), course('a1', 'all', 2)],
      expected: 'kids-b'
    },
    {
      name: 'hồ sơ bé: hết khoá của bé, phụ huynh đã cho phép → khoá chung, bỏ qua khoá cho bố mẹ',
      courses: [
        course('kids-a', 'child', 4),
        course('parents', 'all', 1, 4, true),
        course('a1', 'all', 0)
      ],
      expected: 'a1'
    },
    {
      name: 'hồ sơ bé: hết khoá của bé, chờ phụ huynh cho phép → vẫn mở khoá cuối của bé',
      courses: [course('kids-a', 'child', 4), course('kids-b', 'child', 4), course('a1', 'all', 2)],
      awaitingParent: true,
      expected: 'kids-b'
    },
    {
      name: 'hồ sơ người lớn: mở khoá đang học dở',
      courses: [course('a1', 'all', 0), course('a2', 'adult', 3)],
      expected: 'a2'
    },
    {
      name: 'hồ sơ người lớn chưa học gì: khoá đầu tiên',
      courses: [course('a1', 'all', 0), course('a2', 'adult', 0)],
      expected: 'a1'
    },
    {
      name: 'hồ sơ người lớn xong A1: mở khoá kế còn bài, bỏ qua khoá cho bố mẹ chưa bắt đầu',
      courses: [
        course('a1', 'all', 4),
        course('parents', 'all', 0, 4, true),
        course('a2', 'adult', 0)
      ],
      expected: 'a2'
    },
    {
      name: 'hồ sơ người lớn đang học dở khoá cho bố mẹ: vẫn mở khoá đó',
      courses: [
        course('a1', 'all', 4),
        course('parents', 'all', 1, 4, true),
        course('a2', 'adult', 0)
      ],
      expected: 'parents'
    },
    {
      name: 'mọi khoá đã xong: khoá đầu tiên',
      courses: [course('a1', 'all', 4), course('a2', 'adult', 4)],
      expected: 'a1'
    }
  ])('$name', ({ courses, awaitingParent, expected }) => {
    expect(defaultCourseId(courses, awaitingParent)).toBe(expected)
  })

  it('không có khoá nào: null', () => {
    expect(defaultCourseId([])).toBeNull()
  })
})
