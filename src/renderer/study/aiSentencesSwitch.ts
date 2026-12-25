import type { AiCliState } from '@shared/schemas/ai'
import type { Settings } from '@shared/schemas/settings'

// Công tắc "câu luyện do AI viết" ở Cài đặt → Ôn thẻ, tách khỏi SettingsPage.vue để test được
// (docs/07-learning-modules.md). Main tự xét lại các điều kiện này trước mỗi lượt gửi.

/** Vì sao chưa viết được câu: AI tắt, chỉ dùng key API, hạn mức CLI là 0, hoặc trạng thái CLI chưa sẵn sàng */
export type AiSentencesBlock = 'aiOff' | 'apiOnly' | 'cliOff' | Exclude<AiCliState, 'ready'>

export interface AiSentencesState {
  on: boolean
  aiEnabled: boolean
  provider: Settings['ai.provider']
  cliDailyLimit: number
  cliState: AiCliState
}

export interface AiSentencesSwitch {
  /** Không bấm được; đang bật thì luôn tắt được */
  disabled: boolean
  reason: AiSentencesBlock | null
  /** Lý do nằm ở CLI: bấm "Kiểm tra lại" có thể gỡ được */
  canRecheck: boolean
  /** Đang bật nhưng chắc chắn chưa chạy được. Chưa kiểm tra CLI thì không tính, vì lượt nền tự dò CLI */
  paused: boolean
}

function blockOf(s: AiSentencesState): AiSentencesBlock | null {
  if (!s.aiEnabled) return 'aiOff'
  if (s.provider === 'api') return 'apiOnly'
  if (s.cliDailyLimit <= 0) return 'cliOff'
  return s.cliState === 'ready' ? null : s.cliState
}

export function aiSentencesSwitch(s: AiSentencesState): AiSentencesSwitch {
  const reason = blockOf(s)
  return {
    disabled: reason !== null && !s.on,
    reason,
    canRecheck: reason !== null && reason === s.cliState,
    paused: s.on && reason !== null && reason !== 'unknown'
  }
}
