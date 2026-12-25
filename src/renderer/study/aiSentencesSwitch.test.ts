import { describe, expect, it } from 'vitest'
import { aiSentencesSwitch, type AiSentencesState } from './aiSentencesSwitch'

const ready: AiSentencesState = {
  on: false,
  aiEnabled: true,
  provider: 'auto',
  cliDailyLimit: 60,
  cliState: 'ready'
}

describe('aiSentencesSwitch', () => {
  it.each([
    ['AI tắt', { aiEnabled: false }, 'aiOff', false],
    ['chỉ dùng key API', { provider: 'api' }, 'apiOnly', false],
    ['hạn mức CLI 0', { cliDailyLimit: 0 }, 'cliOff', false],
    ['chưa kiểm tra CLI (vd máy có key)', { cliState: 'unknown' }, 'unknown', true],
    ['chưa cài CLI', { cliState: 'missing' }, 'missing', true],
    ['CLI chưa đăng nhập', { cliState: 'loggedOut' }, 'loggedOut', true],
    ['CLI lỗi', { cliState: 'error' }, 'error', true],
    [
      'nhiều lý do: báo cái phải sửa trước',
      { aiEnabled: false, provider: 'api', cliState: 'missing' },
      'aiOff',
      false
    ]
  ] as const)('%s: không bật được, đang bật vẫn tắt được', (_name, change, reason, canRecheck) => {
    const off = aiSentencesSwitch({ ...ready, ...change })
    expect(off).toEqual({ disabled: true, reason, canRecheck, paused: false })
    const on = aiSentencesSwitch({ ...ready, ...change, on: true })
    // Chưa kiểm tra thì chưa biết có chạy được không: lượt nền tự dò CLI
    expect(on).toEqual({ disabled: false, reason, canRecheck, paused: reason !== 'unknown' })
  })

  it.each(['auto', 'cli'] as const)('sẵn sàng (%s): bật tắt tự do, không có lý do', (provider) => {
    for (const on of [false, true]) {
      expect(aiSentencesSwitch({ ...ready, provider, on })).toEqual({
        disabled: false,
        reason: null,
        canRecheck: false,
        paused: false
      })
    }
  })
})
