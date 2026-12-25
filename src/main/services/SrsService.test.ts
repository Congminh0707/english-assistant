import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createContainer, type Container } from '../container'
import { FakeClock } from '../core/Clock'
import { openUserDb, type UserDbConnection } from '../db/client'

const MIGRATIONS = resolve('src/main/db/migrations')

let tmp: string
let conn: UserDbConnection
let c: Container
/** Giờ dùng để đo thời gian của một lô: đứng yên, để máy chậm không làm lô bị chia khác đi */
let elapsed: number

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'ea-srs-'))
  conn = openUserDb(':memory:', MIGRATIONS)
  c = createContainer(conn, new FakeClock(), { packsDir: join(tmp, 'packs') })
  c.settings.set('review.dirAudio', false)
  elapsed = 0
  vi.spyOn(performance, 'now').mockImplementation(() => elapsed)
})

afterEach(() => {
  vi.restoreAllMocks()
  conn.close()
  rmSync(tmp, { recursive: true, force: true })
})

/** Thêm các từ w0, w1… đã vào ôn dài hạn; không cần gói từ điển vì chỉ tạo thẻ Việt→Anh / nghe-gõ */
function addLearned(count: number): void {
  for (let i = 0; i < count; i++) {
    c.vocab.save({ contentId: `word:en:w${i}`, text: `w${i}`, context: null })
  }
  conn.sqlite.prepare("UPDATE srs_cards SET state = 2 WHERE direction = 'en_vi'").run()
}

const wordsWith = (direction: string): string[] =>
  (
    conn.sqlite
      .prepare('SELECT content_id AS id FROM srs_cards WHERE direction = ? ORDER BY rowid')
      .all(direction) as { id: string }[]
  ).map((r) => r.id.replace('word:en:', ''))

/** Nhường event loop cho tới khi điều kiện đúng */
async function turnsUntil(done: () => boolean): Promise<void> {
  for (let i = 0; !done(); i++) {
    if (i > 1000) throw new Error('chờ quá lâu')
    await new Promise((r) => setImmediate(r))
  }
}

/** Đếm mức tăng của `value` giữa hai vòng event loop liên tiếp, tới khi `run` xong */
async function stepsDuring(run: Promise<unknown>, value: () => number): Promise<number[]> {
  const steps: number[] = []
  let finished = false
  void run.finally(() => (finished = true))
  let last = value()
  await turnsUntil(() => {
    expect(conn.sqlite.inTransaction).toBe(false)
    const now = value()
    if (now > last) steps.push(now - last)
    last = now
    return finished
  })
  return steps
}

describe('SrsService.backfillSiblings', () => {
  it('nhường event loop sau mỗi 25 từ', async () => {
    addLearned(60)
    const run = c.study.backfill()
    expect(await stepsDuring(run, () => wordsWith('vi_en').length)).toEqual([25, 25, 10])
    expect(await run).toBe(60)
  })

  it('từ tra lâu: nhường event loop sớm hơn, giữa từng từ', async () => {
    addLearned(4)
    const lookup = vi.spyOn(c.dictionary, 'entryById').mockImplementation(() => {
      elapsed += 60
      return null
    })
    const run = c.study.backfill()
    expect(await stepsDuring(run, () => lookup.mock.calls.length)).toEqual([1, 1, 1, 1])
    expect(await run).toBe(4)
  })

  it('đổi hồ sơ giữa chừng thì dừng, trả số thẻ đã tạo, không đụng hồ sơ mới', async () => {
    addLearned(60)
    const other = c.profiles.create({ name: 'B', track: 'general' })
    const run = c.study.backfill()
    await turnsUntil(() => wordsWith('vi_en').length > 0)
    c.profiles.switchTo(other.id)
    addLearned(1)
    expect(await run).toBe(25)
    expect(wordsWith('vi_en')).toHaveLength(25)

    // Hồ sơ mới gọi thì chạy cho hồ sơ mới
    expect(await c.study.backfill()).toBe(1)
  })

  it('gọi chồng: lượt sau chờ lượt trước rồi chạy lại, nhận cài đặt vừa đổi', async () => {
    addLearned(60)
    const first = c.study.backfill()
    await turnsUntil(() => wordsWith('vi_en').length > 0)
    c.settings.set('review.dirAudio', true)
    let audioWhenFirstDone = 0
    const second = c.study.backfill()
    void first.then(() => (audioWhenFirstDone = wordsWith('audio_en').length))
    expect(await Promise.all([first, second])).toEqual([60 + 35, 25])
    expect(audioWhenFirstDone).toBe(35)
    expect(new Set(wordsWith('audio_en')).size).toBe(60)
    expect(wordsWith('audio_en')).toHaveLength(60)
  })

  it('từ bị xoá, tạm dừng hoặc đặt lại trong lúc chạy thì bỏ qua; từ tạm dừng từ trước vẫn được tạo', async () => {
    addLearned(60)
    c.study.setSuspended('word:en:w56', true)
    const run = c.study.backfill()
    await turnsUntil(() => wordsWith('vi_en').length > 0)
    c.study.removeWord('word:en:w57')
    c.study.setSuspended('word:en:w58', true)
    c.study.resetWord('word:en:w59')
    expect(await run).toBe(57)
    expect(wordsWith('vi_en').slice(-2)).toEqual(['w55', 'w56'])
  })

  it('lỗi giữa chừng tới được nơi gọi; gọi lại thì làm nốt', async () => {
    addLearned(60)
    conn.sqlite.exec(
      `CREATE TRIGGER chan BEFORE INSERT ON srs_cards WHEN NEW.content_id = 'word:en:w30'
       BEGIN SELECT RAISE(ABORT, 'chặn thêm'); END`
    )
    const failed = c.study.backfill()
    const queued = c.study.backfill()
    await expect(failed).rejects.toThrow('chặn thêm')
    await expect(queued).rejects.toThrow('chặn thêm')
    expect(wordsWith('vi_en')).toHaveLength(25) // lô hỏng không ghi dở dang
    conn.sqlite.exec('DROP TRIGGER chan')
    expect(await c.study.backfill()).toBe(35)
  })
})
