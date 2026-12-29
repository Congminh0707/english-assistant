import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { strToU8, zipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONTENT_DB_SCHEMA } from '../../../scripts/content/build/schema'
import { StudyNextSchema } from '@shared/schemas/study'
import type { AiClient, AiRequest } from '../ai/AiClient'
import { createContainer, type Container } from '../container'
import { AppError } from '../core/AppError'
import { FakeClock } from '../core/Clock'
import { openUserDb, type UserDbConnection } from '../db/client'

const { handlers } = vi.hoisted(() => ({
  handlers: new Map<string, (e: unknown, raw?: unknown) => Promise<unknown>>()
}))
vi.mock('electron', () => ({
  ipcMain: {
    handle: (channel: string, fn: (e: unknown, raw?: unknown) => Promise<unknown>) =>
      handlers.set(channel, fn)
  }
}))
vi.mock('@electron-toolkit/utils', () => ({ is: { dev: true } }))

const MIGRATIONS = resolve('src/main/db/migrations')
const MINUTE = 60_000
const DAY = 86_400_000
const START = Date.UTC(2026, 0, 15, 5)

const WORDS: Array<[id: string, lemma: string]> = [
  ['bank', 'bank'],
  ['run', 'run'],
  ['charge', 'charge'],
  ['issue', 'issue'],
  ['light', 'light'],
  ['match', 'match'],
  ['spring', 'spring'],
  ['go', 'go'],
  ['give_up', 'give up']
]

/** Gói từ điển nhỏ nhất đủ để ôn thẻ (không có câu ví dụ nào) */
function buildPack(dir: string): string {
  const dbPath = join(dir, 'content.db')
  const db = new Database(dbPath)
  db.exec(CONTENT_DB_SCHEMA)
  for (const [key, lemma] of WORDS) {
    const id = `word:en:${key}`
    db.prepare(
      `INSERT INTO words (id, lemma, pos, ipa_us, ipa_uk, level, freq_rank, lists, vi_short, data)
       VALUES (?, ?, '["noun"]', NULL, NULL, 'A1_1', 100, '[]', 'nghĩa', ?)`
    ).run(
      id,
      lemma,
      JSON.stringify({
        id,
        lemma,
        pos: ['noun', 'verb'],
        ipa: {},
        senses: [],
        vi: [{ text: `nghĩa ${lemma}`, origin: 'wiktionary' }],
        examples: []
      })
    )
  }
  db.close()
  const bytes = readFileSync(dbPath)
  const manifest = {
    id: 'core-dictionary',
    version: '1.0.0',
    schemaVersion: 1,
    title: { vi: 'Từ điển', en: 'Dictionary' },
    levels: [],
    tracks: [],
    license: 'CC-BY-SA-4.0',
    requires: [],
    builtAt: '2026-10-18T00:00:00Z',
    counts: { words: WORDS.length },
    files: [
      {
        path: 'content.db',
        sizeBytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex')
      }
    ]
  }
  const path = join(dir, 'core-dictionary-1.0.0.eapack')
  writeFileSync(
    path,
    zipSync({
      'manifest.json': strToU8(JSON.stringify(manifest)),
      'content.db': new Uint8Array(bytes),
      'LICENSES.md': strToU8('# Licenses')
    })
  )
  return path
}

class FakeClient implements AiClient {
  calls: AiRequest[] = []
  /** Trả lời cho từng lượt; test thay bằng hàm khác khi cần chờ hoặc ném lỗi */
  reply: () => string | Promise<string> = () => '{"words": []}'
  async complete(req: AiRequest): Promise<string> {
    this.calls.push(req)
    return this.reply()
  }
  /** Các từ đã gửi ở lượt thứ i */
  sent(i = this.calls.length - 1): Array<{ word: string; pos: string; saved: string }> {
    return JSON.parse(/^<words>(.*)<\/words>$/s.exec(this.calls[i].user)?.[1] ?? '[]')
  }
}

let tmp: string
let conn: UserDbConnection
let clock: FakeClock
let c: Container
let cli: FakeClient
let api: FakeClient
let authRuns: number
/** Chạy trong lúc dò CLI, để giả người dùng đổi cài đặt đúng lúc đó */
let duringProbe: () => void
let warn: ReturnType<typeof vi.spyOn>

beforeEach(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'ea-cloze-'))
  conn = openUserDb(':memory:', MIGRATIONS)
  clock = new FakeClock(START)
  cli = new FakeClient()
  api = new FakeClient()
  authRuns = 0
  duringProbe = () => undefined
  c = createContainer(conn, clock, {
    packsDir: join(tmp, 'packs'),
    ai: {
      getKey: () => 'sk-ant-test',
      client: api,
      cliClient: cli,
      cli: {
        findCandidates: async () => ['C:\\Tools\\claude.exe'],
        isFile: () => true,
        run: async () => {
          authRuns++
          duringProbe()
          return { code: 0, stdout: JSON.stringify({ loggedIn: true }), stderr: '' }
        }
      }
    }
  })
  await c.packs.install(buildPack(tmp))
  c.profiles.active()
  c.settings.set('review.order', 'mixed')
  c.settings.set('review.hideMinutes', 0)
  c.settings.set('review.dirViEn', false)
  c.settings.set('review.dirAudio', false)
  c.settings.set('ai.enabled', true)
  c.settings.set('review.aiSentences', true)
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  warn.mockRestore()
  c.packs.closeAll()
  conn.close()
  rmSync(tmp, { recursive: true, force: true })
})

/** Lưu từ và ôn một lần ("Dễ" → vào ôn dài hạn) */
function learn(key: string, context: string | null): void {
  c.vocab.save({ contentId: `word:en:${key}`, text: key, context })
  const row = conn.sqlite
    .prepare('SELECT id FROM srs_cards WHERE content_id = ? AND profile_id = ?')
    .get(`word:en:${key}`, c.profiles.activeId()) as { id: string }
  c.study.rate(row.id, 4, 1000)
}

const setDue = (key: string, due: number): void =>
  void conn.sqlite
    .prepare('UPDATE srs_cards SET due = ? WHERE content_id = ?')
    .run(due, `word:en:${key}`)

const BANK = 'They walked along the bank at sunset.'
const NEW_BANK = 'The bank lent me some money.'
/** Xoá từ `bank` rồi lưu lại với câu khác */
function replaceBank(): void {
  c.study.removeWord('word:en:bank')
  c.vocab.save({ contentId: 'word:en:bank', text: 'bank', context: NEW_BANK })
}
const sentence = (en: string, vi = 'Bản dịch.'): { en: string; vi: string } => ({ en, vi })
const bankSentences = [
  sentence('We sat on the bank of the river.', 'Chúng tôi ngồi ở bờ sông.'),
  sentence('The boat reached the muddy bank slowly.'),
  sentence('Trees grew along the bank near town.')
]
const replyOf = (
  ...words: Array<{ word: string; sense_vi?: string; sentences: Array<{ en: string; vi: string }> }>
): string => JSON.stringify({ words: words.map((w) => ({ sense_vi: 'nghĩa', ...w })) })
const bankReply = (): string =>
  replyOf({ word: 'bank', sense_vi: 'bờ sông', sentences: bankSentences })

type SavedRow = { profile_id: string; content_id: string; en: string; vi: string; model: string }
const savedRows = (): SavedRow[] =>
  conn.sqlite.prepare('SELECT * FROM cloze_sentences ORDER BY id').all() as SavedRow[]
const tracking = (): Record<string, { attempts: number; last: number | null }> =>
  Object.fromEntries(
    (
      conn.sqlite
        .prepare('SELECT content_id, attempts, last_attempt_at FROM cloze_ai_words')
        .all() as Array<{ content_id: string; attempts: number; last_attempt_at: number | null }>
    ).map((r) => [
      r.content_id.replace('word:en:', ''),
      { attempts: r.attempts, last: r.last_attempt_at }
    ])
  )

/** Bắt đầu một lượt và dừng đúng lúc Claude đang viết */
async function startAndPause(
  text: () => string = bankReply
): Promise<{ finish: () => Promise<number> }> {
  let release = (): void => undefined
  cli.reply = async () => {
    await new Promise<void>((r) => (release = r))
    return text()
  }
  const run = c.clozeSentences.runOnce()
  await vi.waitFor(() => expect(cli.calls.length).toBeGreaterThan(0))
  return {
    finish: () => {
      release()
      return run
    }
  }
}

describe('ClozeSentenceService: gửi gì và lưu gì', () => {
  it('lưu câu tốt, bỏ từng câu hỏng và từ lạ; thẻ ôn nhận câu với source ai và senseVi', async () => {
    learn('bank', BANK)
    learn('run', 'She runs a small shop.')
    const good = bankSentences[0]
    cli.reply = () =>
      replyOf(
        {
          word: ' BANK ',
          sense_vi: ' bờ sông ',
          sentences: [
            good,
            sentence('They walked along the BANK at sunset!'), // trùng câu đã lưu
            sentence('We sat on the bank of the river'), // trùng câu khác
            sentence('We sat beside the wide river.'), // không chứa từ
            sentence('The bank is far from that bank.'), // lặp từ
            sentence('She likes the quiet bank here.', '  '), // thiếu bản dịch
            sentence('The bank flooded.'), // 3 từ
            sentence(`The bank ${'is '.repeat(14)}wet.`), // 17 từ
            sentence('The grassy bank was\nvery wet today.'), // xuống dòng
            sentence(`The bank was ${'x'.repeat(200)} today.`), // quá dài
            sentence('', '')
          ]
        },
        { word: 'bank', sentences: [sentence('This second bank entry is ignored.')] },
        { word: 'light', sentences: [sentence('Please turn on the light now.')] },
        { word: 'run', sentences: [sentence('Nothing useful in this one.')] }
      )
    expect(await c.clozeSentences.runOnce()).toBe(1)

    expect(cli.calls).toHaveLength(1)
    expect(api.calls).toHaveLength(0)
    expect(cli.sent()).toEqual([
      { word: 'bank', pos: 'noun, verb', saved: BANK },
      { word: 'run', pos: 'noun, verb', saved: 'She runs a small shop.' }
    ])
    expect(savedRows()).toMatchObject([
      {
        profile_id: c.profiles.activeId(),
        content_id: 'word:en:bank',
        ...good,
        model: c.settings.get('ai.model')
      }
    ])
    expect(tracking()).toEqual({
      bank: { attempts: 1, last: START },
      run: { attempts: 1, last: START }
    })

    // Kho câu vừa có: lần ôn sau tạo thẻ điền từ, lần đầu của thẻ dùng câu đã lưu, lần sau dùng câu AI
    await c.study.backfill()
    conn.sqlite
      .prepare("UPDATE srs_cards SET suspended = 1 WHERE direction != 'cloze' OR content_id != ?")
      .run('word:en:bank')
    clock.advance(2 * DAY)
    const first = c.study.next().card!
    expect(first.cloze!.source).toBe('saved')
    c.study.rate(first.cardId, 3, 1000)
    clock.advance(30 * DAY)
    const next = StudyNextSchema.parse(c.study.next()).card!
    expect(next).toMatchObject({
      direction: 'cloze',
      hint: good.vi,
      senseVi: 'bờ sông',
      cloze: { source: 'ai', before: 'We sat on the ', answer: 'bank' }
    })
    expect(next.cloze!.sentenceId).toBeTruthy()
  })

  it('giữ câu 4 và 16 từ, bỏ câu 3 và 17 từ', async () => {
    learn('bank', BANK)
    const ofLength = (n: number): string => `The bank ${'very '.repeat(n - 3)}wet.`
    cli.reply = () =>
      replyOf({ word: 'bank', sentences: [3, 4, 16, 17].map((n) => sentence(ofLength(n))) })
    await c.clozeSentences.runOnce()
    expect(savedRows().map((r) => r.en)).toEqual(
      expect.arrayContaining([ofLength(4), ofLength(16)])
    )
    expect(savedRows()).toHaveLength(2)
  })

  it('giữ tối đa 5 câu mỗi từ', async () => {
    learn('bank', BANK)
    const many = Array.from({ length: 8 }, (_, i) =>
      sentence(`The bank looked ${i} times greener.`)
    )
    cli.reply = () => replyOf({ word: 'bank', sentences: many })
    expect(await c.clozeSentences.runOnce()).toBe(5)
  })

  it('chỉ gửi từ đủ điều kiện, tối đa 6, sắp đến hạn trước; từ bị chặn không nằm trong prompt', async () => {
    const saved: Record<string, string | null> = {
      bank: 'My bank code is 4821.', // nhạy cảm
      go: 'He went home early.', // dạng bất quy tắc: không chốt được nghĩa
      give_up: 'Never give up on it.', // nhiều chữ
      run: null, // không có câu
      charge: `They charge a fee. ${'Long text here. '.repeat(20)}`, // quá 300 ký tự
      issue: 'The issue is clear.',
      light: 'The light is soft.',
      match: 'The match was long.',
      spring: 'The spring was cold.'
    }
    for (const [key, context] of Object.entries(saved)) learn(key, context)
    c.study.setSuspended('word:en:match', true)
    // Đã lưu nhưng chưa ôn lần nào
    c.study.resetWord('word:en:spring')
    setDue('light', START + DAY)
    setDue('issue', START + 2 * DAY)
    await c.clozeSentences.runOnce()
    expect(cli.sent().map((w) => w.word)).toEqual(['light', 'issue'])
    expect(cli.calls[0].user + cli.calls[0].system).not.toContain('4821')
  })

  it('một lượt tối đa 6 từ', async () => {
    const keys = ['bank', 'run', 'charge', 'issue', 'light', 'match', 'spring']
    keys.forEach((key, i) => {
      learn(key, `The ${key} is here.`)
      setDue(key, START + (10 - i) * DAY)
    })
    await c.clozeSentences.runOnce()
    expect(cli.sent().map((w) => w.word)).toEqual([...keys].reverse().slice(0, 6))
  })
})

describe('ClozeSentenceService: điều kiện chạy', () => {
  const day = '2026-01-15'
  // [tên, chuẩn bị, có được dò CLI không]
  it.each<[string, () => void, boolean]>([
    ['công tắc tắt', () => c.settings.set('review.aiSentences', false), false],
    [
      'hồ sơ trẻ em dù công tắc bật',
      () => void c.profiles.update({ id: c.profiles.activeId(), track: 'primary' }),
      false
    ],
    [
      'hồ sơ khác đang dùng, chưa bật công tắc',
      () => {
        const other = c.profiles.create({ name: 'B', track: 'general' })
        c.profiles.switchTo(other.id)
        learn('bank', BANK)
      },
      false
    ],
    [
      'đã 5 lượt hôm nay',
      () => c.settings.set('review.aiSentencesUsage', `${day}:5:${START - 60 * MINUTE}`),
      false
    ],
    [
      'lượt trước cách chưa tới 10 phút',
      () => c.settings.set('review.aiSentencesUsage', `${day}:1:${START - 10 * MINUTE + 1}`),
      false
    ],
    [
      'lượt trước cách chưa tới 10 phút, khác ngày',
      () => c.settings.set('review.aiSentencesUsage', `2026-01-14:1:${START - MINUTE}`),
      false
    ],
    [
      'đồng hồ lùi trong ngày: lượt trước ở tương lai, coi như vừa chạy',
      () => c.settings.set('review.aiSentencesUsage', `${day}:1:${START + 60 * MINUTE}`),
      false
    ],
    [
      'xoá từ trong lúc dò CLI',
      () => (duringProbe = () => void c.study.removeWord('word:en:bank')),
      true
    ],
    [
      'còn 10 lượt CLI: chạy thì chỉ còn 9',
      () => c.settings.set('ai.cliUsage', `${day}:50`),
      false
    ],
    [
      'không có từ phù hợp',
      () => void conn.sqlite.prepare('UPDATE srs_cards SET suspended = 1').run(),
      true
    ],
    [
      'tắt công tắc trong lúc dò CLI',
      () => (duringProbe = () => c.settings.set('review.aiSentences', false)),
      true
    ],
    [
      'đổi hồ sơ trong lúc dò CLI',
      () => {
        const other = c.profiles.create({ name: 'B', track: 'general' })
        duringProbe = () => {
          c.profiles.switchTo(other.id)
          c.settings.set('review.aiSentences', true)
        }
      },
      true
    ]
  ])('không gọi client: %s', async (_name, arrange, probed) => {
    learn('bank', BANK)
    arrange()
    const usage = c.settings.get('review.aiSentencesUsage')
    expect(await c.clozeSentences.runOnce()).toBe(0)
    expect(cli.calls.length + api.calls.length).toBe(0)
    expect(authRuns > 0).toBe(probed)
    // Không gửi gì thì cũng không tính lượt
    expect(c.settings.get('review.aiSentencesUsage')).toBe(usage)
  })

  it('còn 11 lượt CLI → chạy, và vẫn còn đủ 10 lượt cho người dùng', async () => {
    learn('bank', BANK)
    cli.reply = bankReply
    c.settings.set('ai.cliUsage', `${day}:49`)
    expect(await c.clozeSentences.runOnce()).toBe(3)
    expect(c.settings.get('ai.cliDailyLimit') - 10).toBe(50)
    expect(c.settings.get('ai.cliUsage')).toBe(`${day}:50`)
  })

  it.each([
    ['lượt trước cách đúng 10 phút', `${day}:4:${START - 10 * MINUTE}`, `${day}:5:${START}`],
    ['5 lượt của hôm qua', `2026-01-14:5:${START - DAY}`, `${day}:1:${START}`],
    ['bộ đếm hỏng', 'abc', `${day}:1:${START}`],
    ['đồng hồ lùi sang ngày khác', `2026-02-15:5:${START + 31 * DAY}`, `${day}:1:${START}`]
  ])('được chạy: %s; lượt đã ghi trước khi gọi', async (_name, before, after) => {
    learn('bank', BANK)
    c.settings.set('review.aiSentencesUsage', before)
    let atCall = ''
    cli.reply = () => {
      atCall = c.settings.get('review.aiSentencesUsage')
      return bankReply()
    }
    expect(await c.clozeSentences.runOnce()).toBe(3)
    expect(atCall).toBe(after)
  })
})

describe('ClozeSentenceService: không gửi khi chưa chắc còn được phép', () => {
  beforeEach(() => learn('bank', BANK))

  it('người dùng bấm AI trong lúc dò CLI và chiếm chỗ trước → lô nền không gửi, không chờ', async () => {
    c.settings.set('ai.provider', 'cli')
    const explained = {
      explanation_vi: 'Giải thích.',
      pattern: 'S + V',
      examples: [{ en: 'I go.', vi: 'Tôi đi.' }]
    }
    let release = (): void => undefined
    cli.reply = async () => {
      await new Promise<void>((r) => (release = r))
      return JSON.stringify(explained)
    }
    let user: Promise<unknown> | undefined
    duringProbe = () => (user = c.ai.explain({ sentence: 'I go.' }))
    const run = c.clozeSentences.runOnce()
    await vi.waitFor(() => expect(cli.calls).toHaveLength(1))
    release()
    expect(await user).toMatchObject({ pattern: 'S + V' })
    await vi.waitFor(() => {
      release() // nếu lô nền lỡ xếp hàng thì cho nó chạy xong để thấy lượt gọi thừa
      expect(warn.mock.calls.flat()).toContain('[cloze] background run failed: AI_BUSY')
    })
    expect(await run).toBe(0)
    expect(cli.calls).toHaveLength(1)
    expect(cli.calls[0].user).not.toContain('<words>')
    expect(tracking().bank.attempts).toBe(0)
  })

  // Ghi bộ đếm là việc cuối trước khi giao lô cho AiService: đổi ngay lúc đó để chỉ còn lần xét sát lúc gọi chặn được
  it.each<[string, () => void]>([
    ['tắt công tắc', () => c.settings.set('review.aiSentences', false)],
    ['xoá một từ', () => void c.study.removeWord('word:en:bank')],
    ['xoá một từ rồi lưu lại với câu khác', () => replaceBank()],
    [
      'đổi sang hồ sơ người lớn khác cũng đã bật',
      () => {
        c.profiles.switchTo(c.profiles.create({ name: 'B', track: 'general' }).id)
        c.settings.set('review.aiSentences', true)
      }
    ],
    [
      'hồ sơ thành hồ sơ trẻ em',
      () => void c.profiles.update({ id: c.profiles.activeId(), track: 'primary' })
    ]
  ])('%s ngay trước khi gọi → không gửi gì, không ghi lần thử', async (_name, change) => {
    learn('run', 'She runs a small shop.')
    const off = c.bus.on('settings.changed', ({ key }) => {
      if (key !== 'review.aiSentencesUsage') return
      off()
      change()
    })
    expect(await c.clozeSentences.runOnce()).toBe(0)
    expect(cli.calls.length + api.calls.length).toBe(0)
    expect(tracking()).toEqual({})
    expect(c.ai.status().cliCallsToday).toBe(0)
  })
})

describe('ClozeSentenceService: hồ sơ thành trẻ em, sổ không có từ phù hợp', () => {
  it('thành hồ sơ trẻ em khi Claude đang viết → không lưu gì', async () => {
    learn('bank', BANK)
    const run = await startAndPause()
    c.profiles.update({ id: c.profiles.activeId(), track: 'primary' })
    expect(await run.finish()).toBe(0)
    expect(savedRows()).toEqual([])
    expect(tracking()).toEqual({})
  })

  it('hồ sơ đã có câu AI rồi thành trẻ em → thẻ không hiện câu AI', async () => {
    learn('bank', BANK)
    cli.reply = bankReply
    await c.clozeSentences.runOnce()
    await c.study.backfill()
    conn.sqlite.prepare("UPDATE srs_cards SET suspended = 1 WHERE direction != 'cloze'").run()
    conn.sqlite.prepare("UPDATE srs_cards SET reps = 1 WHERE direction = 'cloze'").run()
    clock.advance(2 * DAY)
    expect(c.study.next().card!.cloze!.source).toBe('ai')
    c.profiles.update({ id: c.profiles.activeId(), track: 'primary' })
    expect(c.study.next().card).toMatchObject({ cloze: null, senseVi: null })
  })

  it('không có từ phù hợp → 10 phút sau mới tìm lại, tính riêng từng hồ sơ', async () => {
    const a = c.profiles.activeId()
    expect(await c.clozeSentences.runOnce()).toBe(0)
    learn('bank', BANK)
    clock.advance(10 * MINUTE - 1)
    await c.clozeSentences.runOnce()
    expect(cli.calls).toHaveLength(0)

    c.profiles.switchTo(c.profiles.create({ name: 'B', track: 'general' }).id)
    c.settings.set('review.aiSentences', true)
    learn('run', 'She runs a small shop.')
    await c.clozeSentences.runOnce()
    expect(cli.sent().map((w) => w.word)).toEqual(['run'])

    c.profiles.switchTo(a)
    clock.advance(10 * MINUTE)
    await c.clozeSentences.runOnce()
    expect(cli.sent().map((w) => w.word)).toEqual(['bank'])
  })

  it('đồng hồ lùi trong ngày: qua mốc của lượt trước 10 phút thì chạy lại được', async () => {
    learn('bank', BANK)
    c.settings.set('review.aiSentencesUsage', `2026-01-15:1:${START + 2 * MINUTE}`)
    await c.clozeSentences.runOnce()
    expect(cli.calls).toHaveLength(0)
    clock.advance(12 * MINUTE)
    await c.clozeSentences.runOnce()
    expect(cli.calls).toHaveLength(1)
  })
})

describe('ClozeSentenceService: lần thử và lỗi', () => {
  const cliJson = (result: string, extra: Record<string, unknown> = {}): string =>
    JSON.stringify({ type: 'result', subtype: 'success', is_error: false, result, ...extra })

  // Đi qua ClaudeCliClient thật, chỉ giả tiến trình
  it.each<[string, () => { code: number; stdout: string }, number]>([
    ['bị từ chối', () => ({ code: 0, stdout: cliJson('No.', { stop_reason: 'refusal' }) }), 1],
    ['bị cắt cụt', () => ({ code: 0, stdout: cliJson('{', { stop_reason: 'max_tokens' }) }), 1],
    ['rỗng', () => ({ code: 0, stdout: cliJson('') }), 1],
    ['sai định dạng', () => ({ code: 0, stdout: cliJson('Sorry.') }), 1],
    [
      'hết giờ',
      () => {
        throw new Error('ai-cli: timeout')
      },
      0
    ],
    [
      'mạng',
      () => ({ code: 1, stdout: cliJson('API Error: Connection error', { is_error: true }) }),
      0
    ],
    [
      'hết hạn mức gói',
      () => ({ code: 1, stdout: cliJson('usage limit reached', { is_error: true }) }),
      0
    ],
    [
      'chưa đăng nhập',
      () => ({ code: 1, stdout: cliJson('Please run /login', { is_error: true }) }),
      0
    ]
  ])('%s: chỉ tính lần thử khi Claude đã trả lời', async (_name, respond, attempts) => {
    learn('bank', BANK)
    const real = createContainer(conn, clock, {
      packsDir: join(tmp, 'packs'),
      ai: {
        cli: {
          findCandidates: async () => ['C:\\Tools\\claude.exe'],
          isFile: () => true,
          run: async (_exe, args) =>
            args.includes('-p')
              ? { ...respond(), stderr: '' }
              : { code: 0, stdout: JSON.stringify({ loggedIn: true }), stderr: '' }
        }
      }
    })
    try {
      expect(await real.clozeSentences.runOnce()).toBe(0)
      expect(tracking()).toEqual({ bank: { attempts, last: START } })
    } finally {
      real.packs.closeAll()
    }
  })

  it('trả lời đúng định dạng nhưng không có câu dùng được: lô y hệt vẫn được gọi thật lần nữa', async () => {
    learn('bank', BANK)
    await c.clozeSentences.runOnce()
    clock.advance(10 * MINUTE)
    cli.reply = bankReply
    expect(await c.clozeSentences.runOnce()).toBe(3)
    expect(cli.calls[1]).toEqual(cli.calls[0])
  })

  it('sai định dạng hai lần → từ không được chọn nữa', async () => {
    learn('bank', BANK)
    cli.reply = () => 'Sorry, I cannot do that.'
    for (const attempts of [1, 2]) {
      expect(await c.clozeSentences.runOnce()).toBe(0)
      expect(tracking()).toEqual({ bank: { attempts, last: clock.now() } })
      clock.advance(11 * MINUTE)
    }
    await c.clozeSentences.runOnce()
    expect(cli.calls).toHaveLength(2)
  })

  it.each<[string, () => Error]>([
    ['mạng/hết giờ', () => new Error('ai-cli: timeout')],
    ['hết gói', () => new AppError('AI_LIMIT', 'errors.aiPlanLimit')]
  ])('lỗi %s: không tính lần thử nhưng ghi thời điểm, log không chứa dữ liệu', async (_n, make) => {
    learn('bank', BANK)
    cli.reply = () => {
      throw make()
    }
    expect(await c.clozeSentences.runOnce()).toBe(0)
    expect(tracking()).toEqual({ bank: { attempts: 0, last: START } })
    const logged = warn.mock.calls.flat().map(String)
    expect(logged).toHaveLength(2)
    expect(logged[0]).toMatch(/^\[ai\] cloze_sentences request failed: (ai-cli: timeout|AI_LIMIT)$/)
    expect(logged[1]).toMatch(/^\[cloze\] background run failed: (AI_FAILED|AI_LIMIT)$/)
  })

  it('từ chưa thử đi trước từ vừa lỗi, từ lỗi lâu nhất đi trước', async () => {
    const keys = ['bank', 'run', 'charge', 'issue', 'light', 'match']
    keys.forEach((key, i) => {
      learn(key, `The ${key} is here.`)
      setDue(key, START + i * DAY)
    })
    cli.reply = () => {
      throw new Error('ai-cli: timeout')
    }
    await c.clozeSentences.runOnce()
    // Thử lần hai chỉ với run (lỗi mới hơn các từ khác)
    clock.advance(11 * MINUTE)
    conn.sqlite
      .prepare("UPDATE cloze_ai_words SET last_attempt_at = ? WHERE content_id = 'word:en:run'")
      .run(clock.now())
    learn('spring', 'The spring is here.')
    setDue('spring', START + 90 * DAY)
    await c.clozeSentences.runOnce()
    expect(cli.sent().map((w) => w.word)).toEqual([
      'spring',
      'bank',
      'charge',
      'issue',
      'light',
      'match'
    ])
  })
})

describe('ClozeSentenceService: thay đổi giữa lượt chạy', () => {
  beforeEach(() => learn('bank', BANK))

  it('đổi hồ sơ: câu vẫn thuộc hồ sơ cũ', async () => {
    const a = c.profiles.activeId()
    const b = c.profiles.create({ name: 'B', track: 'general' })
    const run = await startAndPause()
    c.profiles.switchTo(b.id)
    expect(await run.finish()).toBe(3)
    expect(savedRows().map((r) => r.profile_id)).toEqual([a, a, a])
  })

  it('đổi hồ sơ sau khi tắt công tắc: hồ sơ mới có bật cũng không lưu', async () => {
    const b = c.profiles.create({ name: 'B', track: 'general' })
    const run = await startAndPause()
    c.settings.set('review.aiSentences', false)
    c.profiles.switchTo(b.id)
    c.settings.set('review.aiSentences', true)
    expect(await run.finish()).toBe(0)
    expect(savedRows()).toEqual([])
    expect(tracking()).toEqual({})
  })

  it.each([
    ['trả lời tốt', bankReply],
    ['trả lời sai định dạng', () => 'nope']
  ])('xoá từ, %s: không lưu gì, không tạo lại dòng theo dõi', async (_name, text) => {
    const run = await startAndPause(text)
    c.study.removeWord('word:en:bank')
    expect(await run.finish()).toBe(0)
    expect(savedRows()).toEqual([])
    expect(tracking()).toEqual({})
  })

  it.each([
    [
      'trả lời tốt',
      () =>
        replyOf(
          { word: 'bank', sense_vi: 'bờ sông', sentences: bankSentences },
          { word: 'run', sentences: [sentence('They run a small hotel near here.')] }
        ),
      1
    ],
    ['trả lời sai định dạng', () => 'nope', 0]
  ])(
    'xoá rồi lưu lại từ với câu khác, %s: chỉ từ đó bị bỏ qua, lượt sau gửi câu mới',
    async (_name, text, saved) => {
      learn('run', 'She runs a small shop.')
      const run = await startAndPause(text)
      expect(cli.sent()).toHaveLength(2)
      replaceBank()
      expect(await run.finish()).toBe(saved)
      expect(savedRows().map((r) => r.content_id)).toEqual(saved ? ['word:en:run'] : [])
      expect(tracking()).toEqual({ run: { attempts: 1, last: START } })

      clock.advance(11 * MINUTE)
      cli.reply = bankReply
      expect(await c.clozeSentences.runOnce()).toBe(3)
      expect(cli.sent().find((w) => w.word === 'bank')?.saved).toBe(NEW_BANK)
    }
  )

  it('xoá rồi lưu lại từ với câu khác trong lúc dò CLI: chỉ gửi câu mới', async () => {
    duringProbe = replaceBank
    cli.reply = bankReply
    expect(await c.clozeSentences.runOnce()).toBe(3)
    expect(cli.sent().map((w) => w.saved)).toEqual([NEW_BANK])
    expect(JSON.stringify(cli.calls)).not.toContain(BANK)
  })

  it('gọi chồng, cả lúc còn đang dò CLI → chỉ một lượt', async () => {
    cli.reply = bankReply
    const saved = await Promise.all([c.clozeSentences.runOnce(), c.clozeSentences.runOnce()])
    expect(saved).toEqual([3, 0])
    expect(cli.calls).toHaveLength(1)
    expect(c.settings.get('review.aiSentencesUsage')).toBe(`2026-01-15:1:${START}`)
  })
})

describe('ClozeSentenceService: bỏ câu, xoá từ, đặt lại', () => {
  const ids = (): string[] =>
    (
      conn.sqlite.prepare('SELECT id FROM cloze_sentences ORDER BY id').all() as { id: string }[]
    ).map((r) => r.id)

  beforeEach(async () => {
    learn('bank', BANK)
    cli.reply = bankReply
    await c.clozeSentences.runOnce()
  })

  it('bỏ hết câu: không hiện lại, từ không được gửi lại', async () => {
    await c.study.backfill()
    for (const id of ids()) expect(c.clozeSentences.drop(id)).toBe(true)
    expect(c.clozeSentences.drop(ids()[0])).toBe(false)
    clock.advance(2 * DAY)
    const sources: Array<string | undefined> = []
    for (let i = 0; i < 4; i++) {
      const card = c.study.next().card!
      sources.push(card.cloze?.source)
      c.study.rate(card.cardId, 3, 1000)
      clock.advance(60 * DAY)
    }
    expect(sources).not.toContain('ai')
    await c.clozeSentences.runOnce()
    expect(cli.calls).toHaveLength(1)
  })

  it('id của hồ sơ khác hoặc không tồn tại → false, câu còn nguyên', () => {
    const a = c.profiles.activeId()
    c.profiles.switchTo(c.profiles.create({ name: 'B', track: 'general' }).id)
    expect(c.clozeSentences.drop(ids()[0])).toBe(false)
    c.profiles.switchTo(a)
    expect(c.clozeSentences.drop('khong-co')).toBe(false)
    expect(c.clozeSentences.drop(ids()[0])).toBe(true)
  })

  it('xoá từ: xoá hẳn dòng ở cả hai bảng, chỉ của hồ sơ đó', async () => {
    const a = c.profiles.activeId()
    const b = c.profiles.create({ name: 'B', track: 'general' }).id
    c.profiles.switchTo(b)
    c.settings.set('review.aiSentences', true)
    learn('bank', 'The bank was green.')
    clock.advance(11 * MINUTE)
    await c.clozeSentences.runOnce()
    expect(savedRows()).toHaveLength(6)
    c.clozeSentences.drop(ids()[3]) // câu đã bỏ cũng phải bị xoá hẳn

    expect(c.study.removeWord('word:en:bank')).toBe(true)
    expect(new Set(savedRows().map((r) => r.profile_id))).toEqual(new Set([a]))
    expect(conn.sqlite.prepare('SELECT profile_id FROM cloze_ai_words').all()).toEqual([
      { profile_id: a }
    ])
  })

  it('xoá từ bị lỗi giữa chừng: không xoá dở dang', () => {
    conn.sqlite.exec(
      "CREATE TRIGGER chan_xoa BEFORE DELETE ON cloze_ai_words BEGIN SELECT RAISE(ABORT, 'chặn xoá'); END"
    )
    expect(() => c.study.removeWord('word:en:bank')).toThrow('chặn xoá')
    expect(savedRows()).toHaveLength(3)
    expect(c.study.words().map((w) => w.lemma)).toEqual(['bank'])
  })

  it('đặt lại tiến độ: giữ câu', () => {
    c.study.resetWord('word:en:bank')
    expect(savedRows()).toHaveLength(3)
    expect(tracking().bank.attempts).toBe(1)
  })
})

describe('lưu lại từ đã xoá', () => {
  const S1 = 'The bank lent me some money.'
  const contexts = (): Array<string | null> =>
    (
      conn.sqlite
        .prepare(
          "SELECT context_sentence AS s FROM srs_cards WHERE content_id = 'word:en:bank' ORDER BY rowid"
        )
        .all() as Array<{ s: string | null }>
    ).map((r) => r.s)
  /** Bản app cũ xoá từ mà để lại các dòng này */
  const leaveOldRows = (): void => {
    const profileId = c.profiles.activeId()
    conn.sqlite
      .prepare(
        `INSERT INTO cloze_sentences (id, profile_id, content_id, en, vi, model, created_at, updated_at)
         VALUES ('cu', ?, 'word:en:bank', 'She opened a bank account today.', 'Câu cũ.', 'm', 1, 1)`
      )
      .run(profileId)
    conn.sqlite
      .prepare("INSERT INTO cloze_ai_words VALUES (?, 'word:en:bank', 'ngân hàng', 2, 1)")
      .run(profileId)
  }

  beforeEach(async () => {
    c.settings.set('review.dirViEn', true)
    learn('bank', S1)
    expect(contexts()).toEqual([S1, S1])
    c.study.removeWord('word:en:bank')
    leaveOldRows()
  })

  it('xoá từ thì xoá luôn câu đã lưu ở mọi thẻ của từ', () => {
    expect(contexts()).toEqual([null, null])
  })

  it('đặt lại tiến độ rồi xoá từ: thẻ phụ đã gỡ trước đó cũng không giữ câu', () => {
    learn('bank', S1)
    c.study.resetWord('word:en:bank')
    expect(contexts()).toEqual([S1, null]) // từ còn trong sổ nên thẻ gốc giữ câu
    c.study.removeWord('word:en:bank')
    expect(contexts()).toEqual([null, null])
  })

  it('lưu lại từ câu khác: thẻ, thẻ phụ và dữ liệu gửi đi chỉ còn câu mới, dòng cũ bị xoá', async () => {
    learn('bank', BANK)
    expect(contexts()).toEqual([BANK, BANK])
    expect(savedRows()).toEqual([])
    expect(tracking()).toEqual({})

    cli.reply = bankReply
    expect(await c.clozeSentences.runOnce()).toBe(3)
    expect(cli.sent().map((w) => w.saved)).toEqual([BANK])
    expect(JSON.stringify(cli.calls)).not.toContain(S1)
  })

  it('lưu lại không kèm câu: không còn câu cũ ở thẻ nào và không gửi gì', async () => {
    learn('bank', null)
    expect(contexts()).toEqual([null, null])
    expect(savedRows()).toEqual([])
    expect(await c.clozeSentences.runOnce()).toBe(0)
    expect(cli.calls).toEqual([])
  })

  it('xoá dòng cũ bị lỗi thì cả việc lưu lại được hoàn tác', () => {
    conn.sqlite.exec(
      "CREATE TRIGGER chan_xoa BEFORE DELETE ON cloze_ai_words BEGIN SELECT RAISE(ABORT, 'chặn xoá'); END"
    )
    expect(() => c.vocab.save({ contentId: 'word:en:bank', text: 'bank', context: BANK })).toThrow(
      'chặn xoá'
    )
    expect(c.study.words()).toEqual([])
    expect(contexts()).toEqual([null, null])
    expect(savedRows()).toHaveLength(1)
  })
})

it('lưu lại từ còn trong sổ: thẻ giữ câu cũ, câu AI còn nguyên', async () => {
  learn('bank', BANK)
  cli.reply = bankReply
  await c.clozeSentences.runOnce()
  c.vocab.save({ contentId: 'word:en:bank', text: 'bank', context: 'The bank was green.' })
  expect(conn.sqlite.prepare('SELECT context_sentence AS s FROM srs_cards').all()).toEqual([
    { s: BANK }
  ])
  expect(savedRows()).toHaveLength(3)
})

describe('kick và các kênh IPC', () => {
  type IpcReply = { ok: boolean; data?: unknown }
  const call = (channel: string, raw?: unknown): Promise<IpcReply> =>
    handlers.get(channel)!({ sender: {} }, raw) as Promise<IpcReply>

  beforeEach(async () => {
    const { registerAppIpc } = await import('../ipc/app.ipc')
    const unused = {} as never
    registerAppIpc(c, unused, unused, unused, unused, unused, unused)
    learn('bank', BANK)
    setDue('bank', START - 1)
  })

  it('study:next trả thẻ trước khi bắt đầu lượt nền; gọi nhiều lần chỉ có một lượt', async () => {
    const getForProfile = vi.spyOn(c.settings, 'getForProfile')
    cli.reply = bankReply
    const reply = await call('study:next')
    expect(reply).toMatchObject({ ok: true, data: { card: { lemma: 'bank' } } })
    expect(getForProfile).not.toHaveBeenCalled()
    await Promise.all([call('study:next'), call('study:next')])
    await vi.waitFor(() => expect(savedRows()).toHaveLength(3))
    expect(cli.calls).toHaveLength(1)
  })

  it('study:next không có thẻ đến hạn → không bắt đầu lượt nền', async () => {
    setDue('bank', START + DAY)
    cli.reply = bankReply
    const run = vi.spyOn(c.clozeSentences, 'runOnce')
    expect(await call('study:next')).toMatchObject({ ok: true, data: { card: null } })
    await new Promise((r) => setImmediate(() => setImmediate(r)))
    expect(run).not.toHaveBeenCalled()
  })

  it.each<[string, () => void, string[]]>([
    [
      'AI ném lỗi',
      () =>
        (cli.reply = () => {
          throw new Error('ai-cli: timeout')
        }),
      [
        '[ai] cloze_sentences request failed: ai-cli: timeout',
        '[cloze] background run failed: AI_FAILED'
      ]
    ],
    [
      'cơ sở dữ liệu lỗi',
      () => conn.sqlite.exec('DROP TABLE cloze_ai_words'),
      ['[cloze] background run failed: INTERNAL']
    ]
  ])('%s: study:next vẫn trả thẻ, không có unhandled rejection', async (_name, arrange, logs) => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      arrange()
      expect(await call('study:next')).toMatchObject({
        ok: true,
        data: { card: { lemma: 'bank' } }
      })
      // Dòng log cuối là lúc lượt nền đã kết thúc; thêm một vòng lặp để Node kịp báo rejection nếu có
      await vi.waitFor(() => expect(warn.mock.calls.flat()).toEqual(logs))
      await new Promise((r) => setImmediate(r))
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })

  it('study:drop-sentence bỏ câu; đầu vào sai bị từ chối', async () => {
    cli.reply = bankReply
    await c.clozeSentences.runOnce()
    const { id } = conn.sqlite.prepare('SELECT id FROM cloze_sentences').get() as { id: string }
    expect(await call('study:drop-sentence', { id })).toEqual({ ok: true, data: true })
    expect(await call('study:drop-sentence', { id })).toEqual({ ok: true, data: false })
    expect(await call('study:drop-sentence', { id: '' })).toMatchObject({ ok: false })
  })
})
