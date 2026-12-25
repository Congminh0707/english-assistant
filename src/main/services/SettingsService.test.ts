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
