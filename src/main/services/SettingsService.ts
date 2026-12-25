import {
  defaultSettings,
  MAIN_ONLY_SETTING_KEYS,
  PROFILE_SETTING_KEYS,
  settingDefinitions,
  SETTING_KEYS,
  type SettingKey,
  type Settings
} from '@shared/schemas/settings'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import type { EventBus } from '../core/EventBus'
import { profileScope, type SettingsRepository } from '../db/repositories/SettingsRepository'

/**
 * Đọc/ghi cài đặt có kiểu & validate. Giá trị lưu sai/cũ trong DB tự rơi về mặc định.
 * Khoá trong PROFILE_SETTING_KEYS lưu theo hồ sơ: get/all/settings.changed luôn là giá trị của hồ sơ đang dùng.
 */
export class SettingsService {
  private cache: Settings

  constructor(
    private readonly repo: SettingsRepository,
    private readonly clock: Clock,
    private readonly bus: EventBus
  ) {
    this.cache = this.load()
  }

  all(): Settings {
    return { ...this.cache }
  }

  get<K extends SettingKey>(key: K): Settings[K] {
    return this.cache[key]
  }

  /** Như `get` nhưng khoá theo hồ sơ thì đọc của đúng hồ sơ này, dù hồ sơ nào đang dùng */
  getForProfile<K extends SettingKey>(profileId: string, key: K): Settings[K] {
    if (!PROFILE_SETTING_KEYS.includes(key)) return this.get(key)
    return this.loadProfile(profileId)[key] as Settings[K]
  }

  set(key: SettingKey, value: unknown): Settings {
    const parsed = settingDefinitions[key].safeParse(value)
    if (!parsed.success) throw new AppError('VALIDATION', 'errors.validation', parsed.error.issues)
    // Đổi hồ sơ: đọc cài đặt của hồ sơ mới trước khi ghi, để lỗi đọc/ghi không để lại trạng thái nửa cũ nửa mới
    const ofProfile =
      key === 'app.activeProfileId' ? this.loadProfile(parsed.data as string | null) : {}
    if (PROFILE_SETTING_KEYS.includes(key)) {
      const profileId = this.cache['app.activeProfileId']
      if (!profileId) throw new AppError('NOT_FOUND', 'errors.notFound')
      this.repo.set(key, parsed.data, this.clock.now(), profileScope(profileId))
    } else {
      this.repo.set(key, parsed.data, this.clock.now())
    }
    this.cache = { ...this.cache, ...ofProfile, [key]: parsed.data }
    this.bus.emit('settings.changed', { key, settings: this.all() })
    return this.all()
  }

  /** Ghi từ renderer (kênh settings:set): khoá do main quản lý (MAIN_ONLY_SETTING_KEYS) → FORBIDDEN */
  setFromRenderer(key: SettingKey, value: unknown): Settings {
    if (MAIN_ONLY_SETTING_KEYS.includes(key)) throw new AppError('FORBIDDEN', 'errors.forbidden')
    return this.set(key, value)
  }

  private load(): Settings {
    const shared = SETTING_KEYS.filter((key) => !PROFILE_SETTING_KEYS.includes(key))
    const result = { ...defaultSettings(), ...this.read(shared) }
    return { ...result, ...this.loadProfile(result['app.activeProfileId']) }
  }

  /** Mọi khoá theo hồ sơ: giá trị hồ sơ đã lưu, chưa lưu (hoặc chưa có hồ sơ) thì mặc định */
  private loadProfile(profileId: string | null): Partial<Settings> {
    const defaults = defaultSettings()
    return {
      ...Object.fromEntries(PROFILE_SETTING_KEYS.map((key) => [key, defaults[key]])),
      ...(profileId ? this.read(PROFILE_SETTING_KEYS, profileScope(profileId)) : {})
    }
  }

  /** Các giá trị hợp lệ của `keys` trong một scope (mặc định: global) */
  private read(keys: readonly SettingKey[], scope?: string): Partial<Settings> {
    const result: Record<string, unknown> = {}
    for (const { key, value } of this.repo.all(scope)) {
      if (!keys.includes(key as SettingKey)) continue
      const parsed = settingDefinitions[key as SettingKey].safeParse(value)
      if (parsed.success) result[key] = parsed.data
    }
    return result as Partial<Settings>
  }
}
