import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Settings } from '@shared/schemas/settings'
import { AppError } from '../core/AppError'
import { FakeClock } from '../core/Clock'
import { createContainer, type Container } from '../container'
import { openUserDb, type UserDbConnection } from '../db/client'
import { SettingsRepository } from '../db/repositories/SettingsRepository'

const MIGRATIONS = resolve('src/main/db/migrations')
const OPTIONS = { packsDir: resolve('content/.build/test-packs-unused') }

let conn: UserDbConnection
let clock: FakeClock
let c: Container

beforeEach(() => {
  conn = openUserDb(':memory:', MIGRATIONS)
  clock = new FakeClock()
  c = createContainer(conn, clock, OPTIONS)
})

afterEach(() => conn.close())

function appError(fn: () => unknown): AppError {
  try {
    fn()
  } catch (e) {
    expect(e).toBeInstanceOf(AppError)
    return e as AppError
  }
  throw new Error('không ném lỗi')
}

/** Mọi dòng của một khoá trong bảng settings, ở bất kỳ scope nào */
function rowsOf(key: string): Array<{ scope: string; value: string }> {
  return conn.sqlite
    .prepare('SELECT scope, value FROM settings WHERE key = ? ORDER BY scope')
    .all(key) as Array<{ scope: string; value: string }>
}

describe('SettingsService: cài đặt theo hồ sơ', () => {
  it('bật ở hồ sơ A không bật ở hồ sơ B; quay lại A và mở lại app vẫn đúng', () => {
    const a = c.profiles.active()
    const b = c.profiles.create({ name: 'B', track: 'general' })
    expect(c.settings.get('review.aiSentences')).toBe(false)
    c.settings.setFromRenderer('review.aiSentences', true)
    c.settings.set('ui.theme', 'dark')
    expect(rowsOf('review.aiSentences')).toEqual([{ scope: `profile:${a.id}`, value: 'true' }])

    c.profiles.switchTo(b.id)
    expect(c.settings.get('review.aiSentences')).toBe(false)
    expect(c.settings.all()['review.aiSentences']).toBe(false)
    // Khoá dùng chung không đổi theo hồ sơ
    expect(c.settings.get('ui.theme')).toBe('dark')
    expect(createContainer(conn, clock, OPTIONS).settings.get('review.aiSentences')).toBe(false)

    c.profiles.switchTo(a.id)
    expect(c.settings.get('review.aiSentences')).toBe(true)
    expect(createContainer(conn, clock, OPTIONS).settings.get('review.aiSentences')).toBe(true)
  })

  it('đổi hồ sơ: settings.changed mang sẵn giá trị của hồ sơ mới', () => {
    const a = c.profiles.active()
    const b = c.profiles.create({ name: 'B', track: 'general' })
    c.settings.set('review.aiSentences', true)
    const seen: Array<{ key: string; settings: Settings }> = []
    c.bus.on('settings.changed', (e) => seen.push(e))
    c.profiles.switchTo(b.id)
    c.profiles.switchTo(a.id)
    expect(seen.map((e) => [e.key, e.settings['review.aiSentences']])).toEqual([
      ['app.activeProfileId', false],
      ['app.activeProfileId', true]
    ])
  })

  it('getForProfile trả giá trị của đúng hồ sơ được hỏi, không phải hồ sơ đang dùng', () => {
    const a = c.profiles.active()
    const b = c.profiles.create({ name: 'B', track: 'general' })
    c.settings.set('review.aiSentences', true)
    expect(c.settings.getForProfile(b.id, 'review.aiSentences')).toBe(false)
    c.profiles.switchTo(b.id)
    expect(c.settings.getForProfile(a.id, 'review.aiSentences')).toBe(true)
    expect(c.settings.getForProfile(b.id, 'review.aiSentences')).toBe(false)
  })

  it('dòng lạc scope bị bỏ qua: khoá hồ sơ ở global, khoá chung ở scope hồ sơ', () => {
    const a = c.profiles.active()
    const repo = new SettingsRepository(conn.db)
    repo.set('review.aiSentences', true, clock.now())
    repo.set('ui.theme', 'dark', clock.now(), `profile:${a.id}`)
    const again = createContainer(conn, clock, OPTIONS).settings
    expect(again.get('review.aiSentences')).toBe(false)
    expect(again.get('ui.theme')).toBe('system')
  })

  it('chưa có hồ sơ đang dùng → ghi khoá theo hồ sơ báo lỗi, không lưu gì', () => {
    expect(c.settings.get('app.activeProfileId')).toBeNull()
    appError(() => c.settings.set('review.aiSentences', true))
    expect(c.settings.get('review.aiSentences')).toBe(false)
    expect(rowsOf('review.aiSentences')).toEqual([])
  })

  it('renderer không ghi được bộ đếm review.aiSentencesUsage', () => {
    c.profiles.active()
    const err = appError(() => c.settings.setFromRenderer('review.aiSentencesUsage', ''))
    expect(err.code).toBe('FORBIDDEN')
    expect(rowsOf('review.aiSentencesUsage')).toEqual([])
  })
})

describe('Hồ sơ đang dùng nhất quán giữa ProfileService, SettingsService và DB', () => {
  let a: string
  let b: string

  /** A bật câu AI và đang dùng, B chưa bật */
  beforeEach(() => {
    a = c.profiles.active().id
    b = c.profiles.create({ name: 'B', track: 'general' }).id
    c.settings.set('review.aiSentences', true)
  })

  function expectActive(id: string, aiSentences: boolean): void {
    expect(c.profiles.active().id).toBe(id)
    expect(c.settings.get('app.activeProfileId')).toBe(id)
    expect(c.settings.get('review.aiSentences')).toBe(aiSentences)
    expect(rowsOf('app.activeProfileId')).toEqual([{ scope: 'global', value: JSON.stringify(id) }])
  }

  it('listener của settings.changed thấy cùng một hồ sơ ở cả hai service', () => {
    const seen: Array<[string, string | null, boolean]> = []
    c.bus.on('settings.changed', ({ settings }) =>
      seen.push([
        c.profiles.active().id,
        settings['app.activeProfileId'],
        settings['review.aiSentences']
      ])
    )
    c.profiles.switchTo(b)
    c.profiles.switchTo(a)
    expect(seen).toEqual([
      [b, b, false],
      [a, a, true]
    ])
  })

  it('lần chạy đầu: listener đọc hồ sơ ngay khi vừa tạo → đúng hồ sơ đó, không tạo thêm', () => {
    const fresh = openUserDb(':memory:', MIGRATIONS)
    try {
      const first = createContainer(fresh, clock, OPTIONS)
      const seen: Array<[string, string | null]> = []
      first.bus.on('settings.changed', ({ settings }) =>
        seen.push([first.profiles.active().id, settings['app.activeProfileId']])
      )
      const { id } = first.profiles.active()
      expect(seen).toEqual([[id, id]])
      expect(first.profiles.list()).toHaveLength(1)
    } finally {
      fresh.close()
    }
  })

  it('listener ném lỗi khi đổi hồ sơ → mọi nơi đều ở hồ sơ mới', () => {
    const off = c.bus.on('settings.changed', () => {
      throw new Error('listener hỏng')
    })
    expect(() => c.profiles.switchTo(b)).toThrow('listener hỏng')
    off()
    expectActive(b, false)
  })

  it('đọc cài đặt của hồ sơ mới bị lỗi → mọi nơi vẫn ở hồ sơ cũ', () => {
    conn.sqlite
      .prepare('INSERT INTO settings (scope, key, value, updated_at) VALUES (?, ?, ?, 1)')
      .run(`profile:${b}`, 'review.aiSentences', '{hỏng')
    expect(() => c.profiles.switchTo(b)).toThrow()
    expectActive(a, true)
  })

  it('ghi hồ sơ mới bị lỗi → mọi nơi vẫn ở hồ sơ cũ', () => {
    conn.sqlite.exec(
      "CREATE TRIGGER chan_ghi BEFORE INSERT ON settings BEGIN SELECT RAISE(ABORT, 'chặn ghi'); END"
    )
    expect(() => c.profiles.switchTo(b)).toThrow('chặn ghi')
    expectActive(a, true)
  })

  it('thiết lập thành hồ sơ trẻ em: listener thấy ngay chế độ trẻ em, kể cả khi listener ném lỗi', () => {
    const seen: boolean[] = []
    c.bus.on('settings.changed', () => {
      seen.push(c.profiles.active().isChild)
      throw new Error('listener hỏng')
    })
    expect(() => c.profiles.setup({ name: 'Bé', track: 'primary', petName: 'Bi' })).toThrow(
      'listener hỏng'
    )
    expect(seen).toEqual([true])
    expect(c.profiles.active().isChild).toBe(true)
  })

  it('renderer không đổi được hồ sơ qua settings:set', () => {
    const err = appError(() => c.settings.setFromRenderer('app.activeProfileId', b))
    expect(err.code).toBe('FORBIDDEN')
    expectActive(a, true)
  })
})
