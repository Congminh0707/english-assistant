import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { basename, join } from 'node:path'
import { unzipSync } from 'fflate'
import { packClipKey, type PackAccent, type PackManifest } from '@shared/audioPack'
import { AppError } from '../core/AppError'
import { downloadVerified } from '../core/downloadVerified'
import type { Installable } from '../services/ModelInstaller'

/** Một file .zip tải về (gói gốc hoặc gói bổ sung) */
export interface AudioPackPart {
  version: string
  /** Địa chỉ tải file .zip (GitHub Release của dự án) */
  url: string
  size: number
  sha256: string
}

/**
 * Gói gốc (đầy đủ) + các gói bổ sung (add-on, chỉ chứa clip mới) theo thứ tự. Người đã có gói gốc chỉ tải phần bổ sung
 * còn thiếu. docs/11-ai-and-speech.md#gói-âm-thanh-tạo-sẵn
 */
export interface AudioPackSpec {
  id: string
  base: AudioPackPart
  addons: AudioPackPart[]
}

/** Dạng cũ (≤ 2.7.x): một zip duy nhất — vẫn nhận, coi như gói gốc không có gói bổ sung */
export interface LegacyAudioPackSpec extends AudioPackPart {
  id: string
}

export function normalizePackSpec(spec: AudioPackSpec | LegacyAudioPackSpec): AudioPackSpec {
  if ('base' in spec) return spec
  const { id, ...base } = spec
  return { id, base, addons: [] }
}

/** Đã cài gì: phiên bản gói gốc + các gói bổ sung đã áp dụng (theo thứ tự) */
interface InstalledState {
  base: string
  addons: string[]
}

/** Phần cần tải: `full` = cài lại từ gói gốc */
interface InstallPlan {
  full: boolean
  parts: AudioPackPart[]
}

const MARKER = 'installed.json'
const sum = (parts: AudioPackPart[]): number => parts.reduce((n, p) => n + p.size, 0)

/** Ghi file tạm rồi đổi tên: lỗi/tắt máy giữa chừng thì còn nguyên file cũ hoặc đã là file mới */
function writeJsonAtomic(path: string, value: unknown): void {
  writeFileSync(`${path}.tmp`, JSON.stringify(value))
  renameSync(`${path}.tmp`, path)
}

/** Tên file clip hợp lệ: một tên file trần (không thư mục, không `..`, không bắt đầu bằng dấu chấm) */
const SAFE_CLIP_NAME = /^[A-Za-z0-9._-]+$/
function isSafeClipName(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    SAFE_CLIP_NAME.test(name) &&
    basename(name) === name &&
    !name.startsWith('.')
  )
}

function parseManifest(files: Record<string, Uint8Array>): PackManifest {
  const raw = files['manifest.json']
  if (!raw) throw new AppError('PACK_INVALID', 'errors.packInvalid')
  let manifest: PackManifest
  try {
    manifest = JSON.parse(new TextDecoder().decode(raw)) as PackManifest
  } catch {
    throw new AppError('PACK_INVALID', 'errors.packInvalid')
  }
  // Tên clip đi thẳng vào đường dẫn ghi file: chặn path traversal (`../x.mp3`) trước khi ghi bất cứ gì
  if (
    !manifest ||
    typeof manifest.clips !== 'object' ||
    manifest.clips === null ||
    !Object.values(manifest.clips).every(isSafeClipName)
  ) {
    throw new AppError('PACK_INVALID', 'errors.packInvalid')
  }
  return manifest
}

/**
 * Gói âm thanh tạo sẵn (zip: manifest.json + clips/*.mp3), tải vào userData/audio-packs/<id>/: gói gốc rồi các gói bổ
 * sung. Mỗi zip được kiểm tra kích thước + sha256 trước khi áp dụng; không import electron nên test được ở Node.
 */
export class AudioPackManager implements Installable {
  private index: Map<string, string> | null = null
  private readonly fetchFn: typeof fetch
  private readonly spec: AudioPackSpec
  /** Đang tải: tổng dung lượng của kế hoạch lúc bắt đầu (không đổi giữa các phần để thanh tiến trình không nhảy) */
  private plannedBytes: number | null = null

  constructor(
    private readonly deps: {
      /** userData/audio-packs */
      packsDir: string
      spec: AudioPackSpec | LegacyAudioPackSpec
      fetch?: typeof fetch
    }
  ) {
    this.fetchFn = deps.fetch ?? fetch
    this.spec = normalizePackSpec(deps.spec)
  }

  get dir(): string {
    return join(this.deps.packsDir, this.spec.id)
  }

  /** Dung lượng cần tải (tổng các phần còn thiếu); đã đủ thì là dung lượng cả gói */
  get sizeBytes(): number {
    if (this.plannedBytes !== null) return this.plannedBytes
    const { parts } = this.plan()
    return parts.length ? sum(parts) : this.spec.base.size + sum(this.spec.addons)
  }

  /** Đọc marker; marker cũ `{version}` (≤ 2.7.x) = gói gốc `version`, chưa có gói bổ sung */
  private installed(): InstalledState | null {
    try {
      const marker = JSON.parse(readFileSync(join(this.dir, MARKER), 'utf8')) as {
        version?: unknown
        base?: unknown
        addons?: unknown
      }
      const base = typeof marker.base === 'string' ? marker.base : marker.version
      if (typeof base !== 'string') return null
      const addons = Array.isArray(marker.addons)
        ? marker.addons.filter((v): v is string => typeof v === 'string')
        : []
      return { base, addons }
    } catch {
      return null
    }
  }

  private writeMarker(state: InstalledState): void {
    // `version` giữ cho bản app cũ (chỉ đọc trường này) vẫn thấy gói đã cài nếu người dùng quay về bản cũ
    writeJsonAtomic(join(this.dir, MARKER), {
      version: state.base,
      base: state.base,
      addons: state.addons,
      installedAt: new Date().toISOString()
    })
  }

  /**
   * Chưa cài / khác gói gốc → tải lại gói gốc + mọi gói bổ sung. Cùng gói gốc → chỉ tải các gói bổ sung còn thiếu, với
   * điều kiện các gói đã áp dụng là phần đầu đúng thứ tự của danh sách; lệch (bản bổ sung bị thay) → cài lại cả gói.
   */
  private fullPlan(): InstallPlan {
    return { full: true, parts: [this.spec.base, ...this.spec.addons] }
  }

  private plan(): InstallPlan {
    const { base, addons } = this.spec
    const state = this.installed()
    const full = this.fullPlan()
    if (!state || state.base !== base.version) return full
    const prefix = state.addons.every((v, i) => addons[i]?.version === v)
    if (!prefix) return full
    return { full: false, parts: addons.slice(state.addons.length) }
  }

  /** Có gói đã cài (kể cả bản cũ — vẫn dùng được cho tới khi người dùng cập nhật) */
  isInstalled(): boolean {
    return this.installed() !== null
  }

  /** Đã cài nhưng thiếu gói bổ sung hoặc khác gói gốc: người dùng chọn Cập nhật, không tự tải ngầm */
  updateAvailable(): boolean {
    return this.isInstalled() && this.plan().parts.length > 0
  }

  async install(onProgress: (receivedBytes: number) => void, signal?: AbortSignal): Promise<void> {
    let plan = this.plan()
    // Marker báo đã cài nhưng manifest.json mất/hỏng: gói bổ sung không gộp được → cài lại cả gói (gốc + bổ sung),
    // không để lần cập nhật nào cũng lỗi PACK_INVALID
    if (!plan.full && plan.parts.length > 0 && !this.readInstalledManifest()) plan = this.fullPlan()
    this.plannedBytes = sum(plan.parts)
    try {
      mkdirSync(this.dir, { recursive: true })
      let addons = plan.full ? [] : (this.installed()?.addons ?? [])
      let offset = 0
      for (const [i, part] of plan.parts.entries()) {
        // Tải từng phần rồi áp dụng ngay (gói gốc ~360 MB, không giữ nhiều zip trong bộ nhớ)
        const zip = await downloadVerified(
          part,
          this.fetchFn,
          (n) => onProgress(offset + n),
          signal
        )
        offset += part.size
        if (plan.full && i === 0) {
          this.extractBase(zip)
          addons = []
        } else {
          this.applyAddon(zip, part.version)
          addons = [...addons, part.version]
        }
        // Ghi marker sau mỗi phần: lỗi ở phần sau thì lần cập nhật tới chỉ tải tiếp phần còn thiếu
        this.writeMarker({ base: this.spec.base.version, addons })
        this.index = null
      }
    } finally {
      this.plannedBytes = null
      this.index = null
    }
  }

  /** Gói gốc: giải nén vào thư mục tạm rồi đổi tên → không bao giờ để gói dở dang ở chỗ app đọc */
  private extractBase(zip: Buffer): void {
    const files = unzipSync(new Uint8Array(zip))
    const manifest = parseManifest(files)
    if (manifest.id !== this.spec.id) throw new AppError('PACK_INVALID', 'errors.packInvalid')
    const tmp = join(this.dir, 'clips.tmp')
    rmSync(tmp, { recursive: true, force: true })
    mkdirSync(tmp, { recursive: true })
    for (const name of Object.values(manifest.clips)) {
      const data = files[`clips/${name}`]
      if (!data) throw new AppError('PACK_INVALID', 'errors.packInvalid')
      writeFileSync(join(tmp, name), data)
    }
    const target = join(this.dir, 'clips')
    rmSync(target, { recursive: true, force: true })
    renameSync(tmp, target)
    const { id, version, clips } = manifest
    writeJsonAtomic(join(this.dir, 'manifest.json'), { id, version, clips })
  }

  /**
   * Gói bổ sung: kiểm tra hết rồi mới ghi; clip mới ghi thẳng vào clips/ (tên = khoá băm, ghi trùng vô hại), manifest gộp
   * ghi tạm rồi đổi tên. Tắt máy giữa chừng: manifest cũ (clip mới chưa được tham chiếu) hoặc manifest mới đầy đủ.
   */
  private applyAddon(zip: Buffer, version: string): void {
    const files = unzipSync(new Uint8Array(zip))
    const addon = parseManifest(files)
    if (
      addon.id !== this.spec.id ||
      addon.base !== this.spec.base.version ||
      addon.version !== version
    ) {
      throw new AppError('PACK_INVALID', 'errors.packInvalid')
    }
    const names = Object.values(addon.clips)
    if (names.some((name) => !files[`clips/${name}`])) {
      throw new AppError('PACK_INVALID', 'errors.packInvalid')
    }
    // `remove` chỉ là khoá trong manifest (không bao giờ thành đường dẫn), nhưng phải là mảng chuỗi
    if (
      addon.remove !== undefined &&
      !(Array.isArray(addon.remove) && addon.remove.every((k) => typeof k === 'string'))
    ) {
      throw new AppError('PACK_INVALID', 'errors.packInvalid')
    }
    const manifestPath = join(this.dir, 'manifest.json')
    // install() đã chuyển sang cài lại cả gói khi manifest mất/hỏng; tới đây vẫn hỏng thì báo lỗi
    const current = this.readInstalledManifest()
    if (!current) throw new AppError('PACK_INVALID', 'errors.packInvalid')
    const clipsDir = join(this.dir, 'clips')
    mkdirSync(clipsDir, { recursive: true })
    for (const name of names) writeFileSync(join(clipsDir, name), files[`clips/${name}`]!)
    const clips = { ...current.clips, ...addon.clips }
    for (const key of addon.remove ?? []) delete clips[key]
    writeJsonAtomic(manifestPath, { id: current.id, version, clips })
  }

  /** manifest.json của gói đã cài, hoặc null nếu mất/hỏng/không có `clips` */
  private readInstalledManifest(): PackManifest | null {
    try {
      const m = JSON.parse(
        readFileSync(join(this.dir, 'manifest.json'), 'utf8')
      ) as PackManifest | null
      return m && typeof m.clips === 'object' && m.clips !== null ? m : null
    } catch {
      return null
    }
  }

  remove(): void {
    rmSync(this.dir, { recursive: true, force: true })
    this.index = null
  }

  /** Âm thanh đã tạo sẵn cho (giọng, tốc độ, câu) hoặc null nếu gói chưa có / không chứa câu này */
  clip(accent: PackAccent, rate: number, text: string): Uint8Array | null {
    if (!this.isInstalled()) return null
    const name = this.loadIndex().get(packClipKey(accent, rate, text))
    if (!name) return null
    const path = join(this.dir, 'clips', name)
    if (!existsSync(path) || statSync(path).size === 0) return null
    return new Uint8Array(readFileSync(path))
  }

  private loadIndex(): Map<string, string> {
    if (this.index) return this.index
    try {
      const manifest = JSON.parse(
        readFileSync(join(this.dir, 'manifest.json'), 'utf8')
      ) as PackManifest
      this.index = new Map(Object.entries(manifest.clips))
    } catch {
      this.index = new Map()
    }
    return this.index
  }
}
