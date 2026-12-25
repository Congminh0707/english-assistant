import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSentenceDrop } from './sentenceDrop'

/** Kênh giả: mỗi lần gọi chờ tới khi test trả lời */
function setup(): {
  drop: ReturnType<typeof createSentenceDrop>
  calls: Array<{ id: string; resolve: (ok: boolean) => void; reject: (e: Error) => void }>
} {
  const calls: ReturnType<typeof setup>['calls'] = []
  const drop = createSentenceDrop(
    (id) => new Promise<boolean>((resolve, reject) => calls.push({ id, resolve, reject }))
  )
  return { drop, calls }
}

afterEach(() => vi.restoreAllMocks())

describe('createSentenceDrop', () => {
  it('mỗi thẻ chỉ gửi một lần, kể cả bấm lại khi đang gửi hoặc đã bỏ', async () => {
    const { drop, calls } = setup()
    const first = drop.drop('a')
    expect(drop.state.value).toBe('sending')
    await drop.drop('a')
    calls[0].resolve(true)
    await first
    expect(drop.state.value).toBe('dropped')
    await drop.drop('a')
    expect(calls.map((c) => c.id)).toEqual(['a'])
  })

  it.each([
    ['kênh báo lỗi', (c: ReturnType<typeof setup>['calls'][number]) => c.reject(new Error('x'))],
    ['main không bỏ được câu', (c: ReturnType<typeof setup>['calls'][number]) => c.resolve(false)]
  ])('%s: về trạng thái thường, bấm lại được', async (_name, fail) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { drop, calls } = setup()
    const first = drop.drop('a')
    fail(calls[0])
    await first
    expect(drop.state.value).toBe('idle')
    void drop.drop('a')
    expect(calls).toHaveLength(2)
  })

  it('sang thẻ khác thì về trạng thái thường; trả lời muộn của thẻ trước không đụng tới thẻ sau', async () => {
    const { drop, calls } = setup()
    const first = drop.drop('a')
    drop.reset()
    expect(drop.state.value).toBe('idle')
    const second = drop.drop('b')
    calls[0].resolve(true)
    await first
    expect(drop.state.value).toBe('sending')
    calls[1].resolve(true)
    await second
    expect(drop.state.value).toBe('dropped')
    drop.reset()
    expect(drop.state.value).toBe('idle')
  })
})
