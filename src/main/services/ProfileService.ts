import { DEFAULT_CHARACTER_ID } from '@shared/characters'
import { STARTER_INVENTORY } from '@shared/pet'
import {
  isChildTrack,
  type ProfileInfo,
  type ProfileSetupInput,
  type ProfileUpdateInput
} from '@shared/schemas/profile'
import { AppError } from '../core/AppError'
import type { Clock } from '../core/Clock'
import type { InventoryRepository } from '../db/repositories/InventoryRepository'
import type { PetRepository } from '../db/repositories/PetRepository'
import type { ProfileRepository, ProfileRow, Track } from '../db/repositories/ProfileRepository'
import type { SettingsService } from './SettingsService'
import type { Transaction } from './types'

export const DEFAULT_CHARACTER = DEFAULT_CHARACTER_ID

export interface NewProfile {
  name: string
  track: Track
  isChild?: boolean
  petName?: string
}

/**
 * Quản lý profile (nhiều người dùng chung máy). Phase 1 tự tạo 1 profile mặc định;
 * màn hình tạo/chọn profile làm cùng cửa sổ Học tập.
 */
export class ProfileService {
  /**
   * Bản đệm dòng hồ sơ. Hồ sơ nào đang dùng chỉ do cài đặt `app.activeProfileId` quyết định: bản đệm khác id đó thì bỏ qua,
   * nên hai service không thể lệch nhau (kể cả giữa lúc phát settings.changed hoặc khi có lỗi)
   */
  private activeCache: ProfileRow | null = null

  constructor(
    private readonly deps: {
      profiles: ProfileRepository
      pets: PetRepository
      inventory: InventoryRepository
      settings: SettingsService
      clock: Clock
      transaction: Transaction
    }
  ) {}

  /** Profile đang dùng; lần chạy đầu tiên tự tạo profile mặc định */
  active(): ProfileRow {
    const { profiles, settings } = this.deps
    const savedId = settings.get('app.activeProfileId')
    if (this.activeCache && this.activeCache.id === savedId) return this.activeCache
    const profile =
      (savedId ? profiles.find(savedId) : undefined) ??
      profiles.list()[0] ??
      this.create({ name: 'Bạn', track: 'general' })
    if (profile.id !== savedId) settings.set('app.activeProfileId', profile.id)
    this.activeCache = profile
    return profile
  }

  activeId(): string {
    return this.active().id
  }

  list(): ProfileRow[] {
    return this.deps.profiles.list()
  }

  /** Tạo profile kèm thú cưng và túi đồ khởi đầu, trong một transaction */
  create(input: NewProfile): ProfileRow {
    const { profiles, pets, inventory, clock, transaction } = this.deps
    const name = input.name.trim()
    if (!name) throw new AppError('VALIDATION', 'errors.validation')
    return transaction(() => {
      const now = clock.now()
      const profile = profiles.create(
        { name, track: input.track, isChild: input.isChild ?? false },
        now
      )
      pets.create(profile.id, { name: input.petName ?? 'Bi', characterId: DEFAULT_CHARACTER }, now)
      for (const [itemId, qty] of Object.entries(STARTER_INVENTORY)) {
        inventory.adjust(profile.id, itemId, qty ?? 0, now)
      }
      return profile
    })
  }

  /** Thông tin hiển thị của một hồ sơ (kèm tên thú cưng) */
  info(row: ProfileRow): ProfileInfo {
    return {
      id: row.id,
      name: row.name,
      track: row.track,
      isChild: row.isChild,
      petName: this.deps.pets.findByProfile(row.id)?.name ?? '',
      active: row.id === this.activeId()
    }
  }

  listInfo(): ProfileInfo[] {
    return this.list().map((row) => this.info(row))
  }

  /** Thiết lập hồ sơ đang dùng lần đầu (onboarding): tên, mục tiêu học, tên thú cưng */
  setup(input: ProfileSetupInput): ProfileInfo {
    const { profiles, pets, settings, clock, transaction } = this.deps
    const active = this.active()
    transaction(() => {
      const now = clock.now()
      profiles.update(
        active.id,
        { name: input.name, track: input.track, isChild: isChildTrack(input.track) },
        now
      )
      const pet = pets.findByProfile(active.id)
      if (pet && input.petName) pets.update(pet.id, { name: input.petName }, now)
    })
    // Làm mới trước khi phát settings.changed: người nghe phải thấy ngay chế độ trẻ em vừa bật/tắt
    this.activeCache = profiles.find(active.id) ?? null
    settings.set('app.onboarded', true)
    return this.info(this.active())
  }

  /** Tạo hồ sơ mới (không chuyển sang ngay) */
  createFromInput(input: ProfileSetupInput): ProfileInfo {
    const row = this.create({
      name: input.name,
      track: input.track,
      isChild: isChildTrack(input.track),
      petName: input.petName
    })
    return this.info(row)
  }

  /**
   * Sửa hồ sơ bất kỳ (không cần đang dùng): tên, mục tiêu học (đổi track → bật/tắt chế độ trẻ em) và tên thú cưng.
   * Level/XP/túi đồ không đổi. Hồ sơ đang dùng thì làm mới bộ nhớ đệm.
   */
  update(input: ProfileUpdateInput): ProfileInfo {
    const { profiles, pets, clock, transaction } = this.deps
    const row = profiles.find(input.id)
    if (!row) throw new AppError('NOT_FOUND', 'errors.notFound')
    transaction(() => {
      const now = clock.now()
      const patch: Partial<{ name: string; track: Track; isChild: boolean }> = {}
      if (input.name !== undefined) patch.name = input.name
      if (input.track !== undefined) {
        patch.track = input.track
        patch.isChild = isChildTrack(input.track)
      }
      if (Object.keys(patch).length) profiles.update(row.id, patch, now)
      if (input.petName !== undefined) {
        const pet = pets.findByProfile(row.id)
        if (pet) pets.update(pet.id, { name: input.petName }, now)
      }
    })
    if (this.activeCache?.id === row.id) this.activeCache = profiles.find(row.id) ?? null
    const updated = profiles.find(row.id)
    if (!updated) throw new AppError('NOT_FOUND', 'errors.notFound')
    return this.info(updated)
  }

  /**
   * Phụ huynh cho hồ sơ trẻ em đang dùng học tiếp khoá chung (Nền tảng A1) sau khi bé xong các khoá dành cho bé.
   * Lưu theo hồ sơ (cột `profiles.shared_courses_approved`). Cổng PIN nằm ở giao diện như trang Cài đặt/Phụ huynh.
   * Hồ sơ người lớn → FORBIDDEN (không có gì để cho phép).
   */
  approveSharedCourses(): ProfileRow {
    const active = this.active()
    if (!active.isChild) throw new AppError('FORBIDDEN', 'errors.forbidden')
    this.deps.profiles.update(active.id, { sharedCoursesApproved: true }, this.deps.clock.now())
    this.activeCache = this.deps.profiles.find(active.id) ?? null
    return this.active()
  }

  switchTo(id: string): ProfileRow {
    const profile = this.deps.profiles.find(id)
    if (!profile) throw new AppError('NOT_FOUND', 'errors.notFound')
    this.deps.settings.set('app.activeProfileId', id)
    return profile
  }
}
