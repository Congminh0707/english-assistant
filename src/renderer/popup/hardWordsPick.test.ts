import { afterEach, describe, expect, it, vi } from 'vitest'
import type { HardWord } from '@shared/schemas/dictionary'
import type { SaveManyResult } from '@shared/schemas/study'
import { createHardWordsPick, hardWordsToast, type HardWordsPick } from './hardWordsPick'
import { createSettleGate } from './settleGate'

const word = (text: string, context = 'A.'): HardWord => ({
  text,
  lemma: text,
  vi: 'nghĩa',
  level: 'B2_1',
  context
})
const saved = (n: number): SaveManyResult => ({ saved: n, already: 0, missing: 0 })

interface Call<I, O> {
  input: I
  resolve: (out: O) => void
  reject: (e: Error) => void
}

/** Kênh giả: mỗi lần gọi chờ tới khi test trả lời */
function setup(): {
  pick: HardWordsPick
  loads: Call<string, HardWord[]>[]
  saves: Call<Array<{ text: string; context: string }>, SaveManyResult>[]
} {
  const loads: ReturnType<typeof setup>['loads'] = []
  const saves: ReturnType<typeof setup>['saves'] = []
  const pick = createHardWordsPick({
    load: (input) => new Promise((resolve, reject) => loads.push({ input, resolve, reject })),
    save: (input) => new Promise((resolve, reject) => saves.push({ input, resolve, reject }))
  })
  return { pick, loads, saves }
}

/** Đã hiện danh sách của một câu */
async function shown(words: HardWord[]): Promise<ReturnType<typeof setup>> {
  const s = setup()
  const done = s.pick.show('A.')
  await vi.waitFor(() => expect(s.loads).toHaveLength(1))
  s.loads[0].resolve(words)
  await done
  return s
}

afterEach(() => vi.restoreAllMocks())

describe('createHardWordsPick', () => {
  it('chỉ hỏi từ khó sau khi bản dịch xong; mọi từ được chọn sẵn', async () => {
    const { pick, loads } = setup()
    let translated = (): void => undefined
    const done = pick.show('A.', new Promise<void>((resolve) => (translated = resolve)))
    await Promise.resolve()
    expect(loads).toHaveLength(0)
    translated()
    await vi.waitFor(() => expect(loads).toHaveLength(1))
    loads[0].resolve([word('a'), word('b')])
    await done
    expect(pick.words.value.map((w) => w.text)).toEqual(['a', 'b'])
    expect([...pick.selected.value]).toEqual(['a', 'b'])
  })

  it('sang câu khác hoặc sang từ: danh sách cũ biến mất, trả lời muộn bị bỏ', async () => {
    const { pick, loads } = await shown([word('a')])
    const second = pick.show('B.')
    expect(pick.words.value).toEqual([])
    await vi.waitFor(() => expect(loads).toHaveLength(2))
    const third = pick.show('C.')
    await vi.waitFor(() => expect(loads).toHaveLength(3))
    loads[2].resolve([word('c')])
    await third
    loads[1].resolve([word('b')])
    await second
    expect(pick.words.value.map((w) => w.text)).toEqual(['c'])
    await pick.show(null)
    expect(pick.words.value).toEqual([])
    expect(loads).toHaveLength(3)
  })

  it('lượt dịch đầu bị lượt sau thay thế: chờ lượt sau xong mới hỏi từ khó', async () => {
    const { pick, loads } = setup()
    const gate = createSettleGate()
    let endFirst = (): void => undefined
    let endSecond = (): void => undefined
    void gate.track(new Promise<void>((resolve) => (endFirst = resolve)))
    void pick.show('A.', gate.settled())
    void gate.track(new Promise<void>((resolve) => (endSecond = resolve)))
    endFirst()
    await new Promise((resolve) => setTimeout(resolve))
    expect(loads).toHaveLength(0)
    endSecond()
    await vi.waitFor(() => expect(loads).toHaveLength(1))
  })

  it('câu đã đổi trong lúc chờ dịch thì không hỏi nữa', async () => {
    const { pick, loads } = setup()
    let translated = (): void => undefined
    const done = pick.show('A.', new Promise<void>((resolve) => (translated = resolve)))
    void pick.show(null)
    translated()
    await done
    expect(loads).toHaveLength(0)
  })

  it('không lấy được từ khó thì chỉ ẩn danh sách', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { pick, loads } = setup()
    const done = pick.show('A.')
    await vi.waitFor(() => expect(loads).toHaveLength(1))
    loads[0].reject(new Error('x'))
    await done
    expect(pick.words.value).toEqual([])
  })

  it('lưu đúng các từ còn chọn kèm câu, bấm đúp chỉ gửi một lần, xong thì danh sách biến mất', async () => {
    const { pick, saves } = await shown([word('a'), word('b', 'B.'), word('c')])
    pick.toggle('a')
    pick.toggle('c')
    pick.toggle('c')
    const first = pick.save()
    expect(pick.saving.value).toBe(true)
    pick.toggle('b') // đang gửi thì không đổi lựa chọn
    expect(await pick.save()).toBeNull()
    expect(saves.map((s) => s.input)).toEqual([
      [
        { text: 'b', context: 'B.' },
        { text: 'c', context: 'A.' }
      ]
    ])
    saves[0].resolve(saved(2))
    expect(await first).toEqual(saved(2))
    expect(pick.words.value).toEqual([])
    expect(await pick.save()).toBeNull()
    expect(saves).toHaveLength(1)
  })

  it('không chọn từ nào thì không gửi', async () => {
    const { pick, saves } = await shown([word('a')])
    pick.toggle('a')
    expect(await pick.save()).toBeNull()
    expect(saves).toHaveLength(0)
  })

  it.each([
    ['kênh báo lỗi', (c: Call<unknown, SaveManyResult>) => c.reject(new Error('x'))],
    [
      'main không lưu được từ nào',
      (c: Call<unknown, SaveManyResult>) => c.resolve({ saved: 0, already: 0, missing: 1 })
    ]
  ])('%s: giữ danh sách và lựa chọn, bấm lại được', async (_name, fail) => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { pick, saves } = await shown([word('a'), word('b')])
    pick.toggle('a')
    const first = pick.save()
    fail(saves[0])
    expect(await first).toBe('failed')
    expect(pick.words.value).toHaveLength(2)
    expect([...pick.selected.value]).toEqual(['b'])
    expect(pick.saving.value).toBe(false)
    void pick.save()
    expect(saves).toHaveLength(2)
  })

  it('lưu lỗi khi đã sang câu khác: báo riêng, vì danh sách đó không còn để bấm lại', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { pick, saves } = await shown([word('a')])
    const first = pick.save()
    void pick.show(null)
    saves[0].reject(new Error('x'))
    expect(await first).toBe('failedStale')
  })

  it.each([
    ['có từ mới', { saved: 2, already: 1, missing: 0 }, 'popup.hardWordsSaved', { n: 2 }],
    ['đều đã có sẵn', { saved: 0, already: 2, missing: 0 }, 'popup.savedToast', {}],
    [
      'một phần không lưu được',
      { saved: 1, already: 1, missing: 3 },
      'popup.hardWordsPartial',
      { n: 2, missing: 3 }
    ],
    ['lỗi', 'failed' as const, 'popup.hardWordsFailed', {}],
    ['lỗi của câu trước', 'failedStale' as const, 'popup.hardWordsFailedStale', {}]
  ])('thông báo: %s', (_name, outcome, key, params) => {
    expect(hardWordsToast(outcome)).toEqual({ key, params })
  })

  it('lưu xong khi đã sang câu khác thì không đụng tới danh sách mới', async () => {
    const { pick, loads, saves } = await shown([word('a')])
    const first = pick.save()
    const second = pick.show('B.')
    await vi.waitFor(() => expect(loads).toHaveLength(2))
    loads[1].resolve([word('b')])
    await second
    expect(pick.saving.value).toBe(false)
    const next = pick.save()
    saves[0].resolve(saved(1))
    expect(await first).toEqual(saved(1))
    expect(pick.words.value.map((w) => w.text)).toEqual(['b'])
    expect(pick.saving.value).toBe(true)
    saves[1].resolve(saved(1))
    await next
    expect(pick.words.value).toEqual([])
  })
})
