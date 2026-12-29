import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { backupBeforeMigrate, openUserDb } from './client'

const FULL = resolve('src/main/db/migrations')

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ea-db-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

/** Bản sao thư mục migration chỉ giữ `count` migration đầu (mô phỏng app phiên bản cũ) */
function partialMigrations(count: number): string {
  const copy = join(dir, `migrations-${count}`)
  cpSync(FULL, copy, { recursive: true })
  const journalPath = join(copy, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: unknown[] }
  journal.entries = journal.entries.slice(0, count)
  writeFileSync(journalPath, JSON.stringify(journal))
  return copy
}

const backupsOf = (): string[] => readdirSync(dir).filter((f) => f.includes('.bak-'))

describe('sao lưu user.db trước khi migrate', () => {
  it('DB mới tinh và DB đã cập nhật đủ thì không sao lưu', () => {
    const file = join(dir, 'user.db')
    openUserDb(file, FULL).close()
    expect(backupsOf()).toEqual([])
    openUserDb(file, FULL).close() // mở lại: không còn migration nào chờ
    expect(backupsOf()).toEqual([])
  })

  it('còn migration chưa áp dụng thì sao lưu trước, dữ liệu cũ vẫn nguyên sau khi nâng cấp', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(2))
    old.sqlite
      .prepare("INSERT INTO settings (scope, key, value, updated_at) VALUES ('global','x','1',1)")
      .run()
    old.close()
    expect(backupsOf()).toEqual([])

    const upgraded = openUserDb(file, FULL)
    const backups = backupsOf()
    expect(backups).toHaveLength(1)
    // Bản sao lưu là DB phiên bản cũ nhưng có đủ dữ liệu
    const backup = openUserDb(join(dir, backups[0]), partialMigrations(2))
    const row = backup.sqlite.prepare("SELECT value FROM settings WHERE key = 'x'").get() as {
      value: string
    }
    expect(row.value).toBe('1')
    backup.close()
    // DB chính đã lên bản mới và giữ dữ liệu
    const names = upgraded.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((r) => (r as { name: string }).name)
    expect(names).toContain('usage_days')
    expect(
      (
        upgraded.sqlite.prepare("SELECT count(*) AS n FROM settings WHERE key = 'x'").get() as {
          n: number
        }
      ).n
    ).toBe(1)
    upgraded.close()
  })

  it('chỉ giữ 3 bản sao lưu gần nhất', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(2))
    for (let i = 1; i <= 5; i++) {
      const stamp = new Date(Date.UTC(2026, 0, i, 12))
      expect(backupBeforeMigrate(old.sqlite, file, FULL, () => stamp)).not.toBeNull()
    }
    const kept = backupsOf().sort()
    expect(kept).toHaveLength(3)
    expect(kept[0]).toContain('20260103')
    expect(existsSync(file)).toBe(true)
    old.close()
  })

  it(':memory: không bao giờ sao lưu', () => {
    const conn = openUserDb(':memory:', FULL)
    expect(backupBeforeMigrate(conn.sqlite, ':memory:', FULL)).toBeNull()
    conn.close()
  })
})

describe('migration 0007: Webby thành Lupo', () => {
  it('chuyển thú cưng và vật phẩm nhân vật webster sang lupo, giữ nguyên nhân vật khác và tên tự đặt', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(7))
    const ins = (id: string, ch: string, name: string): void => {
      old.sqlite
        .prepare(
          "INSERT INTO profiles (id, name, track, created_at, updated_at) VALUES (?, 'p', 'general', 1, 1)"
        )
        .run(id)
      old.sqlite
        .prepare(
          `INSERT INTO pet_states (id, profile_id, character_id, name, hunger, mood, energy, last_tick_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 1, 1, 1, 1, 1, 1)`
        )
        .run('pet-' + id, id, ch, name)
      old.sqlite
        .prepare(
          'INSERT INTO inventory_items (id, profile_id, item_id, quantity, created_at, updated_at) VALUES (?, ?, ?, 1, 1, 1)'
        )
        .run('inv-' + id, id, 'char:' + ch)
    }
    ins('a', 'webster', 'Webby')
    ins('b', 'webster', 'Nhện nhỏ')
    ins('c', 'bi', 'Bi')
    old.close()

    const db = openUserDb(file, FULL)
    const pets = db.sqlite
      .prepare('SELECT profile_id p, character_id c, name n FROM pet_states ORDER BY profile_id')
      .all()
    expect(pets).toEqual([
      { p: 'a', c: 'lupo', n: 'Lupo' },
      { p: 'b', c: 'lupo', n: 'Nhện nhỏ' },
      { p: 'c', c: 'bi', n: 'Bi' }
    ])
    const items = db.sqlite
      .prepare('SELECT item_id i FROM inventory_items ORDER BY profile_id')
      .all()
    expect(items).toEqual([{ i: 'char:lupo' }, { i: 'char:lupo' }, { i: 'char:bi' }])
    db.close()
  })
})

describe('migration 0010: bảng viết tự do', () => {
  it('nâng cấp từ 0009 thêm free_writing_entries + index, giữ nguyên nhật ký', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(10))
    expect(
      old.sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'free_writing_entries'"
        )
        .get()
    ).toBeUndefined()
    old.sqlite
      .prepare(
        "INSERT INTO profiles (id, name, track, created_at, updated_at) VALUES ('p', 'p', 'general', 1, 1)"
      )
      .run()
    old.sqlite
      .prepare(
        "INSERT INTO diary_entries (id, profile_id, day, text, created_at, updated_at) VALUES ('d', 'p', '2026-11-10', 'Hello diary.', 1, 1)"
      )
      .run()
    old.close()

    const db = openUserDb(file, FULL)
    const cols = (
      db.sqlite.prepare('PRAGMA table_info(free_writing_entries)').all() as Array<{
        name: string
      }>
    ).map((c) => c.name)
    expect(cols).toEqual(
      expect.arrayContaining([
        'profile_id',
        'topic_id',
        'task',
        'min_words',
        'feedback_json',
        'score'
      ])
    )
    expect(
      db.sqlite
        .prepare(
          "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'free_writing_entries_profile_created'"
        )
        .get()
    ).toBeTruthy()
    expect(db.sqlite.prepare('SELECT id, text FROM diary_entries').all()).toEqual([
      { id: 'd', text: 'Hello diary.' }
    ])
    db.close()
  })
})

describe('migration 0013: phụ huynh cho phép khoá chung', () => {
  it('hồ sơ bé đã xong bài ngoài chương bé/bố mẹ được cho phép sẵn; còn lại thì không', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(13))
    const profile = (id: string, isChild: number): void => {
      old.sqlite
        .prepare(
          "INSERT INTO profiles (id, name, track, is_child, created_at, updated_at) VALUES (?, 'p', 'primary', ?, 1, 1)"
        )
        .run(id, isChild)
    }
    const progress = (profileId: string, lessonId: string, completedAt: number | null): void => {
      old.sqlite
        .prepare(
          'INSERT INTO lesson_progress (id, profile_id, lesson_id, best, completed_at, created_at, updated_at) VALUES (?, ?, ?, 100, ?, 1, 1)'
        )
        .run(`${profileId}-${lessonId}`, profileId, lessonId, completedAt)
    }
    profile('kid-shared', 1)
    progress('kid-shared', 'kidsletters.a-d', 1)
    progress('kid-shared', 'alphabet.letters', 1)
    profile('kid-only', 1)
    progress('kid-only', 'kidsletters.a-d', 1)
    progress('kid-only', 'parenting.praise', 1)
    profile('kid-unfinished', 1)
    progress('kid-unfinished', 'alphabet.letters', null)
    profile('adult', 0)
    progress('adult', 'alphabet.letters', 1)
    old.close()

    const db = openUserDb(file, FULL)
    expect(
      db.sqlite.prepare('SELECT id, shared_courses_approved a FROM profiles ORDER BY id').all()
    ).toEqual([
      { id: 'adult', a: 0 },
      { id: 'kid-only', a: 0 },
      { id: 'kid-shared', a: 1 },
      { id: 'kid-unfinished', a: 0 }
    ])
    db.close()
  })
})

describe('migration 0011: đánh dấu bài viết tự do đã tính Elo', () => {
  it('nâng cấp từ 0010 thêm cột rated_at (null), giữ nguyên bài đã viết', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(11))
    old.sqlite
      .prepare(
        "INSERT INTO profiles (id, name, track, created_at, updated_at) VALUES ('p', 'p', 'general', 1, 1)"
      )
      .run()
    old.sqlite
      .prepare(
        "INSERT INTO free_writing_entries (id, profile_id, title, task, band, length, min_words, max_words, text, word_count, score, feedback_json, created_at, updated_at) VALUES ('w', 'p', 't', 't', 'A1', 'short', 20, 40, 'Hello.', 1, 70, '{}', 1, 1)"
      )
      .run()
    const before = (
      old.sqlite.prepare('PRAGMA table_info(free_writing_entries)').all() as Array<{
        name: string
      }>
    ).map((c) => c.name)
    expect(before).not.toContain('rated_at')
    old.close()

    const db = openUserDb(file, FULL)
    expect(
      db.sqlite.prepare('SELECT id, text, score, rated_at FROM free_writing_entries').all()
    ).toEqual([{ id: 'w', text: 'Hello.', score: 70, rated_at: null }])
    db.close()
  })
})

describe('migration 0015: xoá câu đã lưu của thẻ đã xoá', () => {
  it('chỉ xoá câu ở thẻ đã xoá mềm, thẻ còn dùng giữ câu', () => {
    const file = join(dir, 'user.db')
    const old = openUserDb(file, partialMigrations(15))
    old.sqlite.exec(`
      INSERT INTO profiles (id, name, track, created_at, updated_at) VALUES ('p', 'p', 'general', 1, 1);
      INSERT INTO srs_cards (id, profile_id, content_id, direction, context_sentence, due, stability, difficulty, created_at, updated_at, deleted_at)
      VALUES ('con', 'p', 'word:en:go', 'en_vi', 'I go home.', 1, 0, 0, 1, 1, NULL),
             ('xoa', 'p', 'word:en:bank', 'en_vi', 'My bank is closed.', 1, 0, 0, 1, 1, 5);
    `)
    old.close()

    const upgraded = openUserDb(file, FULL)
    const rows = upgraded.sqlite
      .prepare('SELECT id, context_sentence AS s, deleted_at AS d FROM srs_cards ORDER BY id')
      .all()
    upgraded.close()
    expect(rows).toEqual([
      { id: 'con', s: 'I go home.', d: null },
      { id: 'xoa', s: null, d: 5 }
    ])
  })
})
