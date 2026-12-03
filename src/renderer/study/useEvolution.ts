import { ref, watch, type Ref } from 'vue'
import { PET_STAGES } from '@shared/pet'
import type { PetState } from '@shared/schemas/pet'

export interface EvolutionEvent {
  character: string
  name: string
  from: string
  to: string
  accessories: string[]
}

const rank = (stage: string): number => PET_STAGES.findIndex((s) => s.stage === stage)

/**
 * Phát hiện thú cưng vừa tiến hoá để hiện màn hình tiến hoá. Giai đoạn đã xem lưu theo từng nhân vật
 * trong localStorage nên cả tiến hoá xảy ra lúc cửa sổ Học tập đang đóng cũng được báo khi mở lại.
 * Lần đầu thấy một nhân vật chỉ ghi nhận, không báo.
 */
export function useEvolution(pet: Ref<PetState | null>): {
  evolution: Ref<EvolutionEvent | null>
  dismiss: () => void
} {
  const evolution = ref<EvolutionEvent | null>(null)

  watch(
    // Dùng maxStage (mở khoá theo level), không phải stage đang hiển thị: đổi ngoại hình không phải tiến hoá
    () => (pet.value ? `${pet.value.characterId}/${pet.value.maxStage}` : ''),
    (key) => {
      const p = pet.value
      if (!key || !p) return
      const storeKey = `pet.seenStage.${p.characterId}`
      let seen: string | null = null
      try {
        seen = localStorage.getItem(storeKey)
      } catch {
        /* không có localStorage: coi như chưa xem */
      }
      if (seen && rank(p.maxStage) > rank(seen)) {
        evolution.value = {
          character: p.characterId,
          name: p.name,
          from: seen,
          to: p.maxStage,
          accessories: p.equipped
        }
      }
      try {
        localStorage.setItem(storeKey, p.maxStage)
      } catch {
        /* bỏ qua */
      }
    },
    { immediate: true }
  )

  return { evolution, dismiss: () => (evolution.value = null) }
}
