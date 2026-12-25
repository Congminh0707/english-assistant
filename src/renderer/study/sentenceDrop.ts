import { ref, type Ref } from 'vue'

export type SentenceDropState = 'idle' | 'sending' | 'dropped'

export interface SentenceDrop {
  state: Readonly<Ref<SentenceDropState>>
  /** Gọi mỗi khi hiện một thẻ (thẻ mới hoặc hoàn tác) */
  reset: () => void
  drop: (sentenceId: string) => Promise<void>
}

/**
 * Nút "Bỏ câu này" của thẻ đang hiện: mỗi thẻ bỏ được một lần, lỗi thì bấm lại được. Người học có thể chấm thẻ khi đang
 * gửi, nên trả lời đến sau khi đã sang thẻ khác thì bỏ qua.
 */
export function createSentenceDrop(send: (sentenceId: string) => Promise<boolean>): SentenceDrop {
  const state = ref<SentenceDropState>('idle')
  let turn = 0

  function reset(): void {
    turn++
    state.value = 'idle'
  }

  async function drop(sentenceId: string): Promise<void> {
    if (state.value !== 'idle') return
    const mine = turn
    state.value = 'sending'
    let dropped = false
    try {
      dropped = await send(sentenceId)
    } catch (err) {
      console.warn('[study] drop sentence failed', err)
    }
    if (mine === turn) state.value = dropped ? 'dropped' : 'idle'
  }

  return { state, reset, drop }
}
