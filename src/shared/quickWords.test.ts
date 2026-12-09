import { describe, expect, it } from 'vitest'
import {
  QUICK_WORD_DISCOVER,
  quickWordSlots,
  takeQuickWord,
  type QuickWordCard
} from './quickWords'

function draw(cards: readonly QuickWordCard[], n: number, extras: readonly string[] = []): string[] {
  let queue: string[] = []
  const ids: string[] = []
  for (let i = 0; i < n; i++) {
    const step = takeQuickWord(cards, queue, () => 0.3, { extras })
    queue = step.queue
    if (step.id) ids.push(step.id)
  }
  return ids
}

describe('vòng từ popup học nhanh', () => {
  it('suất: từ chưa đến hạn hoặc không được hỏi chỉ 1; từ yếu đến hạn là 3; từ đến hạn còn lại là 2', () => {
    const mature = { due: 0, state: 2, stability: 20, lapses: 0 }
    expect(quickWordSlots(mature, 10, true)).toBe(2)
    expect(quickWordSlots({ ...mature, due: 50 }, 10, true)).toBe(1)
    expect(quickWordSlots({ ...mature, state: 1 }, 10, true)).toBe(3)
    expect(quickWordSlots({ ...mature, state: 0 }, 10, true)).toBe(3)
    expect(quickWordSlots({ ...mature, state: 3 }, 10, true)).toBe(3)
    expect(quickWordSlots({ ...mature, lapses: 2 }, 10, true)).toBe(3)
    expect(quickWordSlots({ ...mature, stability: 4 }, 10, true)).toBe(3)
    expect(quickWordSlots(mature, 10, false)).toBe(1)
  })

  it('lượt đầu hiện mỗi từ đúng một lần, từ cần ôn đứng trước từ đang nghỉ', () => {
    const cards = [
      { id: 'due', slots: 2 },
      { id: 'rest', slots: 1 },
      { id: 'hard', slots: 3 }
    ]
    const ids = draw(cards, 6)
    expect(new Set(ids.slice(0, 3))).toEqual(new Set(['due', 'hard', 'rest']))
    expect(ids.slice(0, 2).sort()).toEqual(['due', 'hard'])
    expect(ids.filter((id) => id === 'hard')).toHaveLength(3)
    expect(ids.filter((id) => id === 'due')).toHaveLength(2)
    expect(ids.filter((id) => id === 'rest')).toHaveLength(1)
  })

  it('suất thêm không đứng cạnh nhau khi còn từ khác', () => {
    const ids = draw(
      [
        { id: 'a', slots: 3 },
        { id: 'b', slots: 3 },
        { id: 'c', slots: 1 }
      ],
      7
    )
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1])
  })

  it('kho đang nghỉ: hết một lượt từ đã lưu rồi mới tới ô từ mới', () => {
    const ids = draw(
      [
        { id: 'a', slots: 1 },
        { id: 'b', slots: 1 }
      ],
      3,
      [QUICK_WORD_DISCOVER]
    )
    expect(new Set(ids.slice(0, 2))).toEqual(new Set(['a', 'b']))
    expect(ids[2]).toBe(QUICK_WORD_DISCOVER)
  })

  it('vòng mới không mở đầu bằng từ vừa hiện', () => {
    const cards = [
      { id: 'a', slots: 1 },
      { id: 'b', slots: 1 }
    ]
    const step = takeQuickWord(cards, [], () => 0, { avoid: ['a'] })
    expect(step.id).toBe('b')
  })

  it('bỏ id không còn trong kho; kho rỗng thì không có từ', () => {
    expect(takeQuickWord([{ id: 'a', slots: 1 }], ['gone', 'a'], () => 0)).toEqual({
      id: 'a',
      queue: []
    })
    expect(takeQuickWord([], ['x'], () => 0)).toEqual({ id: null, queue: [] })
  })

  it('suất 0 bị kéo lên 1 để từ vẫn được xoay một lần', () => {
    expect(takeQuickWord([{ id: 'a', slots: 0 }], [], () => 0).id).toBe('a')
  })
})
