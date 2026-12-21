import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LISTENING_PACK_ID, packClipKey, realAudioText } from '@shared/audioPack'
import { AudioPackService } from '../services/AudioPackService'
import {
  AudioPackManager,
  type AudioPackPart,
  type AudioPackSpec,
  type LegacyAudioPackSpec
} from './AudioPackManager'

const enc = (s: string): Uint8Array => new TextEncoder().encode(s)

/** Gói thử: hai câu (một Mỹ 0,8; một Anh 1) */
function buildZip(): { zip: Uint8Array; sha256: string } {
  const a = packClipKey('us', 0.8, 'Hello there.')
  const b = packClipKey('uk', 1, 'How are you?')
  const zip = zipSync({
    'manifest.json': enc(
      JSON.stringify({
        id: LISTENING_PACK_ID,
        version: '1.0.0',
        clips: { [a]: `${a}.mp3`, [b]: `${b}.mp3` }
      })
    ),
    [`clips/${a}.mp3`]: enc('MP3-A'),
    [`clips/${b}.mp3`]: enc('MP3-B')
  })
  return { zip, sha256: createHash('sha256').update(zip).digest('hex') }
}

const fakeFetch = (body: Uint8Array): typeof fetch =>
  (async () => new Response(Buffer.from(body), { status: 200 })) as unknown as typeof fetch

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ea-audio-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('packClipKey', () => {
  it('bỏ qua khác biệt khoảng trắng, phân biệt giọng và tốc độ', () => {
    expect(packClipKey('us', 0.8, 'Hello  there.')).toBe(packClipKey('us', 0.8, ' Hello there. '))
    expect(packClipKey('us', 0.8, 'Hi')).not.toBe(packClipKey('uk', 0.8, 'Hi'))
    expect(packClipKey('us', 0.8, 'Hi')).not.toBe(packClipKey('us', 1, 'Hi'))
    expect(packClipKey('us', 0.8000001, 'Hi')).toBe(packClipKey('us', 0.8, 'Hi'))
  })
})

describe('AudioPackManager', () => {
  const spec = (zip: { zip: Uint8Array; sha256: string }): LegacyAudioPackSpec => ({
    id: LISTENING_PACK_ID,
    version: '1.0.0',
    url: 'https://example.test/pack.zip',
    size: zip.zip.length,
    sha256: zip.sha256
  })

  it('tải, kiểm tra sha256, giải nén rồi tra được âm thanh theo câu', async () => {
    const built = buildZip()
    const manager = new AudioPackManager({
      packsDir: dir,
      spec: spec(built),
      fetch: fakeFetch(built.zip)
    })
    expect(manager.isInstalled()).toBe(false)
    expect(manager.clip('us', 0.8, 'Hello there.')).toBeNull()

    const progress: number[] = []
    await manager.install((n) => progress.push(n))
    expect(progress.at(-1)).toBe(built.zip.length)
    expect(manager.isInstalled()).toBe(true)
    expect(new TextDecoder().decode(manager.clip('us', 0.8, 'Hello  there.')!)).toBe('MP3-A')
    expect(new TextDecoder().decode(manager.clip('uk', 1, 'How are you?')!)).toBe('MP3-B')
    expect(manager.clip('us', 1, 'Hello there.')).toBeNull() // sai tốc độ
    expect(manager.clip('us', 0.8, 'Câu không có trong gói')).toBeNull()
  })

  it('bản thu thật tra được qua khoá realAudioText (giọng Mỹ, tốc độ 1)', async () => {
    const key = packClipKey('us', 1, realAudioText('voa-test'))
    const zip = zipSync({
      'manifest.json': enc(
        JSON.stringify({ id: LISTENING_PACK_ID, version: '1.0.0', clips: { [key]: `${key}.mp3` } })
      ),
      [`clips/${key}.mp3`]: enc('REAL')
    })
    const built = { zip, sha256: createHash('sha256').update(zip).digest('hex') }
    const manager = new AudioPackManager({
      packsDir: dir,
      spec: spec(built),
      fetch: fakeFetch(zip)
    })
    await manager.install(() => undefined)
    expect(new TextDecoder().decode(manager.clip('us', 1, realAudioText('voa-test'))!)).toBe('REAL')
    expect(manager.clip('us', 1, realAudioText('voa-khac'))).toBeNull()
  })

  it('từ chối gói sai sha256 và không để lại gói dở dang', async () => {
    const built = buildZip()
    const manager = new AudioPackManager({
      packsDir: dir,
      spec: { ...spec(built), sha256: '0'.repeat(64) },
      fetch: fakeFetch(built.zip)
    })
    await expect(manager.install(() => undefined)).rejects.toThrow(/MODEL_CORRUPT/)
    expect(manager.isInstalled()).toBe(false)
  })

  it('gỡ gói thì không còn tra được', async () => {
    const built = buildZip()
    const manager = new AudioPackManager({
      packsDir: dir,
      spec: spec(built),
      fetch: fakeFetch(built.zip)
    })
    await manager.install(() => undefined)
    manager.remove()
    expect(manager.isInstalled()).toBe(false)
    expect(manager.clip('us', 0.8, 'Hello there.')).toBeNull()
  })
})

describe('AudioPackManager — gói bổ sung (add-on)', () => {
  const BASE_URL = 'https://example.test/base.zip'
  const ADDON_URL = 'https://example.test/addon.zip'
  const keyA = packClipKey('us', 0.8, 'Hello there.')
  const keyB = packClipKey('uk', 1, 'How are you?')
  const keyC = packClipKey('us', 0.9, 'Good job!')

  type Built = { zip: Uint8Array; sha256: string }
  const built = (files: Record<string, Uint8Array>): Built => {
    const zip = zipSync(files)
    return { zip, sha256: createHash('sha256').update(zip).digest('hex') }
  }
  const part = (version: string, url: string, b: Built): AudioPackPart => ({
    version,
    url,
    size: b.zip.length,
    sha256: b.sha256
  })

  /** Gói gốc 1.0.0: A + B */
  const baseZip = built({
    'manifest.json': enc(
      JSON.stringify({
        id: LISTENING_PACK_ID,
        version: '1.0.0',
        clips: { [keyA]: `${keyA}.mp3`, [keyB]: `${keyB}.mp3` }
      })
    ),
    [`clips/${keyA}.mp3`]: enc('MP3-A'),
    [`clips/${keyB}.mp3`]: enc('MP3-B')
  })
  /** Gói bổ sung 1.1.0 nối tiếp 1.0.0: thêm C, bỏ B */
  const addonZip = built({
    'manifest.json': enc(
      JSON.stringify({
        id: LISTENING_PACK_ID,
        version: '1.1.0',
        base: '1.0.0',
        clips: { [keyC]: `${keyC}.mp3` },
        remove: [keyB]
      })
    ),
    [`clips/${keyC}.mp3`]: enc('MP3-C')
  })

  /** fetch giả theo URL, ghi lại URL đã tải */
  const routedFetch = (routes: Record<string, Uint8Array>, calls: string[]): typeof fetch =>
    (async (url: string) => {
      calls.push(url)
      const body = routes[url]
      return body
        ? new Response(Buffer.from(body), { status: 200 })
        : new Response(null, { status: 404 })
    }) as unknown as typeof fetch

  const routes = { [BASE_URL]: baseZip.zip, [ADDON_URL]: addonZip.zip }
  const fullSpec = (addon = addonZip): AudioPackSpec => ({
    id: LISTENING_PACK_ID,
    base: part('1.0.0', BASE_URL, baseZip),
    addons: [part('1.1.0', ADDON_URL, addon)]
  })
  const text = (b: Uint8Array | null): string | null => (b ? new TextDecoder().decode(b) : null)
  const marker = (): { version: string; base: string; addons: string[] } =>
    JSON.parse(readFileSync(join(dir, LISTENING_PACK_ID, 'installed.json'), 'utf8'))

  /** Cài sẵn gói gốc 1.0.0 (spec chưa có gói bổ sung) */
  async function installBaseOnly(): Promise<void> {
    const m = new AudioPackManager({
      packsDir: dir,
      spec: { id: LISTENING_PACK_ID, base: part('1.0.0', BASE_URL, baseZip), addons: [] },
      fetch: routedFetch(routes, [])
    })
    await m.install(() => undefined)
  }

  it('chưa cài: tải gói gốc rồi gói bổ sung, tra được clip của cả hai, tiến trình cộng dồn', async () => {
    const calls: string[] = []
    const m = new AudioPackManager({
      packsDir: dir,
      spec: fullSpec(),
      fetch: routedFetch(routes, calls)
    })
    const total = baseZip.zip.length + addonZip.zip.length
    expect(m.sizeBytes).toBe(total)
    const progress: number[] = []
    await m.install((n) => progress.push(n))
    expect(calls).toEqual([BASE_URL, ADDON_URL])
    expect(progress.at(-1)).toBe(total)
    expect(progress.every((n, i) => i === 0 || n >= progress[i - 1]!)).toBe(true)
    expect(text(m.clip('us', 0.8, 'Hello there.'))).toBe('MP3-A')
    expect(text(m.clip('us', 0.9, 'Good job!'))).toBe('MP3-C')
    expect(m.clip('uk', 1, 'How are you?')).toBeNull() // gói bổ sung bỏ khoá B
    expect(m.updateAvailable()).toBe(false)
    expect(marker()).toMatchObject({ version: '1.0.0', base: '1.0.0', addons: ['1.1.0'] })
  })

  it('đã có gói gốc cùng phiên bản: chỉ tải gói bổ sung, báo dung lượng đúng phần đó', async () => {
    await installBaseOnly()
    const calls: string[] = []
    const m = new AudioPackManager({
      packsDir: dir,
      spec: fullSpec(),
      fetch: routedFetch(routes, calls)
    })
    expect(m.updateAvailable()).toBe(true)
    expect(m.sizeBytes).toBe(addonZip.zip.length)
    await m.install(() => undefined)
    expect(calls).toEqual([ADDON_URL])
    expect(text(m.clip('us', 0.8, 'Hello there.'))).toBe('MP3-A')
    expect(text(m.clip('us', 0.9, 'Good job!'))).toBe('MP3-C')
    expect(m.updateAvailable()).toBe(false)
  })

  it('gói gốc đã cài khác phiên bản: cài lại cả gói gốc lẫn gói bổ sung', async () => {
    const oldBase = buildZip() // manifest phiên bản 1.0.0 nhưng spec ghi 0.9.0
    const old = new AudioPackManager({
      packsDir: dir,
      spec: {
        id: LISTENING_PACK_ID,
        base: part('0.9.0', 'https://example.test/old.zip', oldBase),
        addons: []
      },
      fetch: routedFetch({ 'https://example.test/old.zip': oldBase.zip }, [])
    })
    await old.install(() => undefined)
    const calls: string[] = []
    const m = new AudioPackManager({
      packsDir: dir,
      spec: fullSpec(),
      fetch: routedFetch(routes, calls)
    })
    expect(m.updateAvailable()).toBe(true)
    await m.install(() => undefined)
    expect(calls).toEqual([BASE_URL, ADDON_URL])
    expect(marker()).toMatchObject({ base: '1.0.0', addons: ['1.1.0'] })
  })

  it('gói bổ sung sai sha256: không áp dụng gì, gói đang có giữ nguyên', async () => {
    await installBaseOnly()
    const m = new AudioPackManager({
      packsDir: dir,
      spec: {
        ...fullSpec(),
        addons: [{ ...part('1.1.0', ADDON_URL, addonZip), sha256: '0'.repeat(64) }]
      },
      fetch: routedFetch(routes, [])
    })
    await expect(m.install(() => undefined)).rejects.toThrow(/MODEL_CORRUPT/)
    expect(marker()).toMatchObject({ base: '1.0.0', addons: [] })
    expect(text(m.clip('uk', 1, 'How are you?'))).toBe('MP3-B')
    expect(m.clip('us', 0.9, 'Good job!')).toBeNull()
    expect(m.updateAvailable()).toBe(true)
  })

  describe('tên clip trỏ ra ngoài thư mục gói (path traversal) → PACK_INVALID, không ghi gì', () => {
    const evil = (extra: Record<string, unknown>): Built =>
      built({
        'manifest.json': enc(
          JSON.stringify({ id: LISTENING_PACK_ID, clips: { [keyC]: '../x.mp3' }, ...extra })
        ),
        'clips/../x.mp3': enc('EVIL')
      })

    it.each([
      { name: 'gói gốc', addonOnly: false },
      { name: 'gói bổ sung', addonOnly: true }
    ])('$name', async ({ addonOnly }) => {
      if (addonOnly) await installBaseOnly()
      const bad = addonOnly ? evil({ version: '1.1.0', base: '1.0.0' }) : evil({ version: '1.0.0' })
      const url = 'https://example.test/evil.zip'
      const m = new AudioPackManager({
        packsDir: dir,
        spec: addonOnly
          ? {
              id: LISTENING_PACK_ID,
              base: part('1.0.0', BASE_URL, baseZip),
              addons: [part('1.1.0', url, bad)]
            }
          : { id: LISTENING_PACK_ID, base: part('1.0.0', url, bad), addons: [] },
        fetch: routedFetch({ ...routes, [url]: bad.zip }, [])
      })
      await expect(m.install(() => undefined)).rejects.toThrow(/PACK_INVALID/)
      // `../x.mp3` tính từ clips/ (hoặc clips.tmp/) là thư mục gói
      expect(existsSync(join(dir, LISTENING_PACK_ID, 'x.mp3'))).toBe(false)
      expect(existsSync(join(dir, 'x.mp3'))).toBe(false)
    })
  })

  it('marker báo đã cài nhưng manifest.json mất/hỏng: cập nhật cài lại cả gói gốc lẫn bổ sung', async () => {
    await installBaseOnly()
    writeFileSync(join(dir, LISTENING_PACK_ID, 'manifest.json'), '{hỏng')
    const calls: string[] = []
    const m = new AudioPackManager({
      packsDir: dir,
      spec: fullSpec(),
      fetch: routedFetch(routes, calls)
    })
    await m.install(() => undefined)
    expect(calls).toEqual([BASE_URL, ADDON_URL])
    expect(text(m.clip('us', 0.8, 'Hello there.'))).toBe('MP3-A')
    expect(text(m.clip('us', 0.9, 'Good job!'))).toBe('MP3-C')
    expect(marker()).toMatchObject({ base: '1.0.0', addons: ['1.1.0'] })
  })

  it('đọc marker cũ {version} của bản 2.7.x như gói gốc chưa có gói bổ sung', async () => {
    const packDir = join(dir, LISTENING_PACK_ID)
    mkdirSync(join(packDir, 'clips'), { recursive: true })
    writeFileSync(
      join(packDir, 'installed.json'),
      JSON.stringify({ version: '1.0.0', installedAt: 'x' })
    )
    writeFileSync(
      join(packDir, 'manifest.json'),
      JSON.stringify({ id: LISTENING_PACK_ID, version: '1.0.0', clips: { [keyA]: `${keyA}.mp3` } })
    )
    writeFileSync(join(packDir, 'clips', `${keyA}.mp3`), 'MP3-A')
    const calls: string[] = []
    const m = new AudioPackManager({
      packsDir: dir,
      spec: fullSpec(),
      fetch: routedFetch(routes, calls)
    })
    expect(m.isInstalled()).toBe(true)
    expect(m.sizeBytes).toBe(addonZip.zip.length)
    await m.install(() => undefined)
    expect(calls).toEqual([ADDON_URL])
    expect(text(m.clip('us', 0.8, 'Hello there.'))).toBe('MP3-A')
    expect(text(m.clip('us', 0.9, 'Good job!'))).toBe('MP3-C')
  })
})

describe('AudioPackService', () => {
  it('cài qua installer rồi trả clip kèm mime audio/mpeg; chưa cài trả null', async () => {
    const built = buildZip()
    const statuses: string[] = []
    const service = new AudioPackService({
      pack: new AudioPackManager({
        packsDir: dir,
        spec: {
          id: LISTENING_PACK_ID,
          version: '1.0.0',
          url: 'https://example.test/pack.zip',
          size: built.zip.length,
          sha256: built.sha256
        },
        fetch: fakeFetch(built.zip)
      }),
      onStatus: (s) => statuses.push(s.state)
    })
    expect(service.clip({ text: 'Hello there.', accent: 'us', rate: 0.8 })).toBeNull()
    expect((await service.install()).state).toBe('ready')
    expect(statuses).toContain('downloading')
    const clip = service.clip({ text: 'Hello there.', accent: 'us', rate: 0.8 })
    expect(clip?.mime).toBe('audio/mpeg')
    expect(service.remove().state).toBe('not-installed')
  })
})
