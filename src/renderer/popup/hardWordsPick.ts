import { ref, shallowRef, type Ref } from 'vue'
import type { HardWord } from '@shared/schemas/dictionary'
import type { SaveManyResult } from '@shared/schemas/study'

export interface HardWordsPick {
  /** Từ khó của câu đang hiện; rỗng = không hiện danh sách */
  words: Readonly<Ref<HardWord[]>>
  /** `text` của các từ đang được chọn */
  selected: Readonly<Ref<ReadonlySet<string>>>
  saving: Readonly<Ref<boolean>>
  /** Gọi mỗi khi popup hiện kết quả mới: câu tiếng Anh, hoặc null nếu không phải. Chờ `after` xong mới hỏi từ khó */
  show: (sentence: string | null, after?: Promise<void>) => Promise<void>
  toggle: (text: string) => void
  /** null = không gửi gì (đang lưu hoặc chưa chọn từ nào) */
  save: () => Promise<SaveManyResult | 'failed' | null>
}

/**
 * Danh sách từ khó luôn thuộc câu đang hiện: đổi kết quả thì danh sách cũ biến mất ngay, trả lời đến muộn của câu
 * trước bị bỏ. Lưu xong thì ẩn; lưu lỗi thì giữ nguyên danh sách và lựa chọn.
 */
export function createHardWordsPick(deps: {
  load: (sentence: string) => Promise<HardWord[]>
  save: (items: Array<{ text: string; context: string }>) => Promise<SaveManyResult>
}): HardWordsPick {
  const words = shallowRef<HardWord[]>([])
  const selected = shallowRef<ReadonlySet<string>>(new Set())
  const saving = ref(false)
  let turn = 0

  function set(next: HardWord[]): void {
    words.value = next
    selected.value = new Set(next.map((w) => w.text))
  }

  async function show(sentence: string | null, after?: Promise<void>): Promise<void> {
    const mine = ++turn
    set([])
    saving.value = false
    if (sentence === null) return
    try {
      // Main tra từ điển đồng bộ: hỏi cùng lúc sẽ làm chậm lượt dịch
      await after
      if (mine !== turn) return
      const found = await deps.load(sentence)
      if (mine === turn) set(found)
    } catch (err) {
      console.warn('[popup] hard words failed', err)
    }
  }

  function toggle(text: string): void {
    if (saving.value) return
    const next = new Set(selected.value)
    if (!next.delete(text)) next.add(text)
    selected.value = next
  }

  async function save(): Promise<SaveManyResult | 'failed' | null> {
    const items = words.value
      .filter((w) => selected.value.has(w.text))
      .map(({ text, context }) => ({ text, context }))
    if (saving.value || !items.length) return null
    const mine = turn
    saving.value = true
    let result: SaveManyResult | 'failed' = 'failed'
    try {
      const res = await deps.save(items)
      if (res.saved + res.already > 0) result = res
    } catch (err) {
      console.warn('[popup] save hard words failed', err)
    }
    if (mine === turn) {
      saving.value = false
      if (result !== 'failed') set([])
    }
    return result
  }

  return { words, selected, saving, show, toggle, save }
}
