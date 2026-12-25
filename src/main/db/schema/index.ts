// Schema user.db — docs/10-data-model.md#3. Sửa schema xong chạy `pnpm db:generate` để sinh migration.
import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
  primaryKey
} from 'drizzle-orm/sqlite-core'
import { timestamps } from './_columns'

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(), // UUID v7
  name: text('name').notNull(),
  track: text('track', {
    enum: ['preschool', 'primary', 'teen', 'general', 'toeic', 'ielts']
  }).notNull(),
  isChild: integer('is_child', { mode: 'boolean' }).notNull().default(false),
  /** Hồ sơ trẻ em: phụ huynh (nhập PIN) đã cho bé học tiếp khoá chung sau khi xong các khoá dành cho bé */
  sharedCoursesApproved: integer('shared_courses_approved', { mode: 'boolean' })
    .notNull()
    .default(false),
  ...timestamps
})

export const petStates = sqliteTable(
  'pet_states',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    characterId: text('character_id').notNull(),
    name: text('name').notNull(),
    // level/xp/coins là bản tổng hợp từ sổ cái xp_events (luôn tính lại được)
    level: integer('level').notNull().default(1),
    totalXp: integer('total_xp').notNull().default(0),
    coins: integer('coins').notNull().default(0),
    hunger: real('hunger').notNull(),
    mood: real('mood').notNull(),
    energy: real('energy').notNull(),
    affection: integer('affection').notNull().default(0),
    /** Phụ kiện đang đeo: mảng JSON id ('acc:bow'...) */
    equipped: text('equipped').notNull().default('[]'),
    /** Giai đoạn ngoại hình người dùng chọn (≤ giai đoạn đã mở khoá); null = theo giai đoạn cao nhất */
    displayStage: text('display_stage'),
    lastTickAt: integer('last_tick_at').notNull(),
    ...timestamps
  },
  (t) => [uniqueIndex('pet_states_profile_unique').on(t.profileId)]
)

/** Sổ cái XP & xu (~ bảng transactions): tổng luôn tính lại được, tránh cộng sai */
export const xpEvents = sqliteTable(
  'xp_events',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    amount: integer('amount').notNull(),
    coins: integer('coins').notNull().default(0),
    reason: text('reason').notNull(),
    refId: text('ref_id'),
    multiplier: real('multiplier').notNull().default(1),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('xp_events_profile_created').on(t.profileId, t.createdAt)]
)

export const inventoryItems = sqliteTable(
  'inventory_items',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    itemId: text('item_id').notNull(),
    quantity: integer('quantity').notNull().default(0),
    ...timestamps
  },
  (t) => [uniqueIndex('inventory_profile_item_unique').on(t.profileId, t.itemId)]
)

/**
 * Cài đặt dạng key–value. scope = 'global' (toàn máy) hoặc id profile.
 * (Không dùng profile_id NULL làm khoá chính vì SQLite coi các NULL là khác nhau.)
 */
export const settings = sqliteTable(
  'settings',
  {
    scope: text('scope').notNull(),
    key: text('key').notNull(),
    value: text('value', { mode: 'json' }).notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [primaryKey({ columns: [t.scope, t.key] })]
)

/** Content pack đã cài (docs/09-content-pipeline.md#8). Nội dung nằm ở content.db riêng, chỉ đọc. */
export const installedPacks = sqliteTable('installed_packs', {
  id: text('id').primaryKey(), // 'core-dictionary'
  version: text('version').notNull(),
  path: text('path').notNull(), // đường dẫn content.db đã giải nén
  schemaVersion: integer('schema_version').notNull(),
  sha256: text('sha256').notNull(),
  installedAt: integer('installed_at').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true)
})

/** Từ người dùng đã tra/lưu (kể cả chưa thành thẻ SRS) */
export const savedWords = sqliteTable(
  'saved_words',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** 'word:en:go' — null nếu từ không có trong từ điển */
    contentId: text('content_id'),
    text: text('text').notNull(),
    /** Câu ngữ cảnh lúc copy (nếu có) */
    context: text('context'),
    lookupCount: integer('lookup_count').notNull().default(1),
    lastLookupAt: integer('last_lookup_at').notNull(),
    ...timestamps
  },
  (t) => [uniqueIndex('saved_words_profile_text_unique').on(t.profileId, t.text)]
)

/** Thẻ ôn tập — các cột theo thuật toán FSRS (ts-fsrs), docs/10-data-model.md */
export const srsCards = sqliteTable(
  'srs_cards',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    contentId: text('content_id').notNull(),
    direction: text('direction', {
      enum: ['en_vi', 'vi_en', 'audio_en', 'cloze', 'audio_picture']
    }).notNull(),
    contextSentence: text('context_sentence'),
    due: integer('due').notNull(),
    stability: real('stability').notNull().default(0),
    difficulty: real('difficulty').notNull().default(0),
    elapsedDays: integer('elapsed_days').notNull().default(0),
    scheduledDays: integer('scheduled_days').notNull().default(0),
    learningSteps: integer('learning_steps').notNull().default(0),
    reps: integer('reps').notNull().default(0),
    lapses: integer('lapses').notNull().default(0),
    state: integer('state').notNull().default(0), // 0 New, 1 Learning, 2 Review, 3 Relearning
    lastReview: integer('last_review'),
    suspended: integer('suspended', { mode: 'boolean' }).notNull().default(false),
    ...timestamps
  },
  (t) => [
    index('srs_cards_profile_due').on(t.profileId, t.due),
    uniqueIndex('srs_cards_profile_content_direction').on(t.profileId, t.contentId, t.direction)
  ]
)

/** Câu luyện do AI viết cho thẻ điền từ; theo hồ sơ vì nghĩa của từ chốt theo câu người đó đã lưu */
export const clozeSentences = sqliteTable(
  'cloze_sentences',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    contentId: text('content_id').notNull(),
    en: text('en').notNull(),
    vi: text('vi').notNull(),
    /** Model đã viết câu */
    model: text('model').notNull(),
    ...timestamps // deleted_at = người học đã bấm "Bỏ câu này"
  },
  (t) => [uniqueIndex('cloze_sentences_profile_content_en').on(t.profileId, t.contentId, t.en)]
)

/** Theo dõi việc nhờ AI viết câu: mỗi hồ sơ và mỗi từ một dòng */
export const clozeAiWords = sqliteTable(
  'cloze_ai_words',
  {
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    contentId: text('content_id').notNull(),
    /** Nghĩa AI đã chốt theo câu đã lưu (hiện sau khi trả lời câu AI) */
    senseVi: text('sense_vi'),
    /** Số lượt Claude đã trả lời cho từ này, kể cả trả lời sai định dạng */
    attempts: integer('attempts').notNull().default(0),
    lastAttemptAt: integer('last_attempt_at')
  },
  (t) => [primaryKey({ columns: [t.profileId, t.contentId] })]
)

/** Nhật ký mỗi lần ôn thẻ — để thống kê và sau này tối ưu tham số FSRS theo người dùng */
export const srsReviews = sqliteTable(
  'srs_reviews',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    cardId: text('card_id')
      .notNull()
      .references(() => srsCards.id),
    rating: integer('rating').notNull(), // 1 Quên, 2 Khó, 3 Được, 4 Dễ
    stateBefore: integer('state_before').notNull(),
    dueBefore: integer('due_before').notNull(),
    elapsedMs: integer('elapsed_ms'),
    source: text('source', { enum: ['study', 'mascot'] }).notNull(),
    reviewedAt: integer('reviewed_at').notNull()
  },
  (t) => [index('srs_reviews_profile_time').on(t.profileId, t.reviewedAt)]
)

/** Tiến độ bài học nền tảng (chữ cái, mẫu câu, các thì...) của từng hồ sơ */
export const lessonProgress = sqliteTable(
  'lesson_progress',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** 'tenses.present-simple' — id bài trong content/curated/lessons */
    lessonId: text('lesson_id').notNull(),
    /** Điểm cao nhất (0–100) */
    best: integer('best').notNull(),
    attempts: integer('attempts').notNull().default(1),
    /** Lần đầu đạt ngưỡng hoàn thành (null = chưa đạt) */
    completedAt: integer('completed_at'),
    ...timestamps
  },
  (t) => [uniqueIndex('lesson_progress_profile_lesson').on(t.profileId, t.lessonId)]
)

/** Thời gian dùng app mỗi ngày của từng hồ sơ (giới hạn thời gian cho trẻ em, báo cáo cho phụ huynh) */
export const usageDays = sqliteTable(
  'usage_days',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** Ngày cục bộ YYYY-MM-DD */
    day: text('day').notNull(),
    /** Số giây đã dùng trong ngày */
    seconds: integer('seconds').notNull().default(0),
    /** Số giây phụ huynh cho thêm trong ngày (nhập PIN để gia hạn) */
    bonusSeconds: integer('bonus_seconds').notNull().default(0),
    ...timestamps
  },
  (t) => [uniqueIndex('usage_days_profile_day').on(t.profileId, t.day)]
)

/** Kết quả bài tập cộng dồn theo ngày, nguồn, dạng bài và kỹ năng — để thống kê độ chính xác */
export const exerciseStats = sqliteTable(
  'exercise_stats',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** Ngày cục bộ YYYY-MM-DD */
    day: text('day').notNull(),
    /** lesson | grammar | reading | listening | practice | checkpoint */
    source: text('source').notNull(),
    /** Dạng bài: mcq, gap, order, match, listen, tf, picture, cloze, dictation... */
    kind: text('kind').notNull(),
    /** vocab | grammar | reading | listening */
    skill: text('skill').notNull(),
    correct: integer('correct').notNull().default(0),
    total: integer('total').notNull().default(0),
    ...timestamps
  },
  (t) => [uniqueIndex('exercise_stats_unique').on(t.profileId, t.day, t.source, t.kind, t.skill)]
)

/** Rating Elo theo kỹ năng của từng hồ sơ (thang 0–1200 như level) */
export const skillRatings = sqliteTable(
  'skill_ratings',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    skill: text('skill').notNull(),
    rating: real('rating').notNull(),
    /** Số câu đã dùng để cập nhật rating (quyết định hệ số K) */
    games: integer('games').notNull().default(0),
    ...timestamps
  },
  (t) => [uniqueIndex('skill_ratings_profile_skill').on(t.profileId, t.skill)]
)

/** Lần làm đề luyện thi (TOEIC...): lưu kết quả tổng hợp để xem lịch sử và tiến bộ */
export const examAttempts = sqliteTable(
  'exam_attempts',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** toeic (IELTS thêm sau) */
    exam: text('exam').notNull(),
    /** part | mini | full */
    mode: text('mode').notNull(),
    /** Part được luyện (chế độ part), ngược lại null */
    part: integer('part'),
    correct: integer('correct').notNull(),
    total: integer('total').notNull(),
    /** Điểm ước lượng từng phần (null nếu không làm phần đó) và tổng */
    estListening: integer('est_listening'),
    estReading: integer('est_reading'),
    estTotal: integer('est_total').notNull(),
    /** Kết quả từng Part: mảng JSON [{part, correct, total}] */
    partResults: text('part_results').notNull(),
    elapsedSec: integer('elapsed_sec').notNull(),
    finishedAt: integer('finished_at').notNull(),
    ...timestamps
  },
  (t) => [index('exam_attempts_profile_finished').on(t.profileId, t.finishedAt)]
)

/** Nhật ký tiếng Anh buổi tối (docs/07 §14): mỗi hồ sơ một đoạn mỗi ngày, AI sửa khi người dùng bấm */
export const diaryEntries = sqliteTable(
  'diary_entries',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** Ngày cục bộ YYYY-MM-DD */
    day: text('day').notNull(),
    text: text('text').notNull(),
    /** Bản AI sửa (null = chưa sửa) */
    corrected: text('corrected'),
    /** JSON {changes: [{from, to, note_vi}], praise_vi} của lần sửa gần nhất (null = chưa sửa) */
    changesJson: text('changes_json'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [uniqueIndex('diary_entries_profile_day').on(t.profileId, t.day)]
)

/** Viết tự do theo đề (docs/07 "Viết tự do"): nhiều bài mỗi ngày, AI nhận xét khi người dùng bấm */
export const freeWritingEntries = sqliteTable(
  'free_writing_entries',
  {
    id: text('id').primaryKey(), // UUID v7
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id),
    /** Mã đề tự soạn (content/curated/free-writing); null = đề tự đặt */
    topicId: text('topic_id'),
    /** Tên hiện trong danh sách (tên đề, hoặc đề tự đặt) */
    title: text('title').notNull(),
    /** Chữ đề như đã hiện cho người học (gửi cho AI trong thẻ <task>) */
    task: text('task').notNull(),
    /** Bậc A1/A2/B1/B2 */
    band: text('band').notNull(),
    /** short | medium | long */
    length: text('length').notNull(),
    minWords: integer('min_words').notNull(),
    maxWords: integer('max_words').notNull(),
    text: text('text').notNull(),
    wordCount: integer('word_count').notNull(),
    /** JSON kết quả writing_feedback gần nhất (null = chưa có / đã sửa chữ sau lần nhận xét) */
    feedbackJson: text('feedback_json'),
    /** Điểm tổng 0–100 của lần nhận xét gần nhất */
    score: integer('score'),
    /**
     * Lúc bài đã được tính vào rating Viết (ms, migration 0011); null = chưa. Mỗi bài tính một lần: sửa chữ xoá nhận
     * xét nhưng không xoá cột này (decisions #62).
     */
    ratedAt: integer('rated_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [index('free_writing_entries_profile_created').on(t.profileId, t.createdAt)]
)
