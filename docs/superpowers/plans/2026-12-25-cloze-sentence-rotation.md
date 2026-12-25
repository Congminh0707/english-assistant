# Thẻ điền từ đổi câu mỗi lần ôn: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mỗi lần ôn, thẻ điền từ dùng một câu khác (câu từ điển, câu do Claude CLI viết), và popup có nút lưu từ khó trong câu.

**Architecture:** Hàm thuần trong `src/shared/cards.ts` chọn câu; `StudyService` và `SrsService` dùng chung hàm đó. `ClozeSentenceService` chạy nền sau `study:next`, gọi tác vụ mới của `AiService` chỉ qua CLI và lưu câu vào DB. Renderer chỉ hiển thị.

**Tech Stack:** Electron, TypeScript strict, Vue 3, better-sqlite3 + Drizzle, zod, Vitest. Không thêm thư viện.

**Spec:** [2026-12-25-cloze-sentence-rotation-design.md](../specs/2026-12-25-cloze-sentence-rotation-design.md)

## Global Constraints

- Làm trên nhánh `feat/cloze-rotation`. Commit không có dòng Co-Authored-By hay "Generated with". Không push, không phát hành.
- Kho câu tối đa 8 câu; từ 3 câu AI trở lên thì chỉ dùng câu AI.
- Ngưỡng giảm gợi ý: `stability >= 21`.
- Lô AI: tối đa 6 từ × 5 câu, tối đa 5 lượt nền mỗi ngày, cách nhau 10 phút, chừa 10 lượt CLI, mỗi từ thử tối đa 2 lần.
- Tác vụ câu AI không bao giờ gọi client API trả tiền.
- Không log câu, từ hay kết quả AI. Không hạ cấu hình bảo mật, không đổi bộ cờ của `ClaudeCliClient`.
- `src/shared/` không import `electron`, `node:*`, Vue. Service không import `electron`.
- Chuỗi giao diện ở cả `src/shared/i18n/vi.json` và `en.json`. Giao diện theo `docs/18`.
- Test chỉ dùng `openUserDb(':memory:', MIGRATIONS)` và client giả. Không chạy `claude` thật trong test, không đụng DB người dùng.
- Migration chỉ thêm bảng, sinh bằng `pnpm db:generate`, không sửa tay migration cũ.

## Review Focus

- Đổi hồ sơ khi lượt AI đang chạy: câu phải lưu cho hồ sơ đã gửi, không phải hồ sơ vừa đổi sang (Việc 5).
- Xoá từ hoặc tắt công tắc khi lượt AI đang chạy: kết quả bị bỏ, không lưu (Việc 5).
- Câu đã lưu chứa email, link hoặc mã số: không có trong prompt (Việc 5).
- Bấm Enter hai lần nhanh sau khi gõ sai ở mức "chỉ nghĩa": không được tính là đã dùng lượt thử lại với ô trống (Việc 3).
- Hoàn tác thẻ điền từ dùng câu đã lưu: hiện lại đúng câu cũ, không đổi câu vì "đã hiện hôm nay" (Việc 2).

---

### Task 1: Chọn câu và lấy câu từ điển

**Files:**
- Modify: `src/shared/cards.ts`, `src/main/content/DictionaryService.ts`
- Test: `src/shared/cards.test.ts`, `src/main/content/content.test.ts`

**Interfaces — Produces:**

```ts
// src/shared/cards.ts
export type ClozeSource = 'saved' | 'ai' | 'dictionary'
export interface ClozeCandidate { en: string; vi: string | null; id?: string }
export interface PickedCloze extends Cloze {
  en: string; vi: string | null; source: ClozeSource; sentenceId: string | null
}
export interface ClozeInputs {
  saved: string | null; ai: ClozeCandidate[]; dictionary: ClozeCandidate[]
}
export function clozePool(lemma: string, inputs: ClozeInputs): PickedCloze[] // không gồm câu đã lưu
export function pickCloze(
  lemma: string, inputs: ClozeInputs, opts: { reps: number; savedAllowed: boolean }
): PickedCloze | null
export const CLOZE_MATURE_DAYS = 21
export const clozeHintLevel = (stability: number): 'full' | 'meaning'
export function suggestRating(result: TypedResult, helped: boolean): 1 | 2 | 3
export const canCloze = (lemma: string): boolean // một từ chỉ gồm chữ cái

// DictionaryService
clozeExamples(wordId: string, level: LevelCode, options?: DictionaryOptions): ClozeCandidate[] // ≤ 20
```

- [ ] **Bước 1: Viết test hỏng** trong `src/shared/cards.test.ts`

```ts
describe('chọn câu cho thẻ điền từ', () => {
  const s = (en: string, id?: string) => ({ en, vi: 'x', id })
  const saved = 'I go to school.'
  const dictionary = [s('We go home.'), s('They go out.'), s('No match here.'), s(saved)]
  const base = { saved, ai: [], dictionary }

  it('lần đầu dùng câu đã lưu, các lần sau xoay câu khác', () => {
    const at = (reps: number) => pickCloze('go', base, { reps, savedAllowed: true })!
    expect(at(0)).toMatchObject({ en: saved, source: 'saved' })
    expect([1, 2, 3].map((r) => at(r).en)).toEqual(['They go out.', 'We go home.', 'They go out.'])
  })
  it('câu đã lưu không được dùng thì lấy câu đầu trong kho', () => {
    expect(pickCloze('go', base, { reps: 0, savedAllowed: false })!.en).toBe('We go home.')
  })
  it('kho trống: lần đầu dùng câu đã lưu, sau đó không có câu', () => {
    const only = { saved, ai: [], dictionary: [] }
    expect(pickCloze('go', only, { reps: 0, savedAllowed: true })!.source).toBe('saved')
    expect(pickCloze('go', only, { reps: 1, savedAllowed: true })).toBeNull()
  })
  it('đủ 3 câu AI thì bỏ câu từ điển; ít hơn thì AI đứng trước; tối đa 8 câu', () => {
    const ai = [s('I go fast.', 'a'), s('You go slow.', 'b'), s('We go now.', 'c')]
    expect(clozePool('go', { ...base, ai }).map((p) => p.sentenceId)).toEqual(['a', 'b', 'c'])
    expect(clozePool('go', { ...base, ai: ai.slice(0, 1) }).map((p) => p.source)).toEqual(
      ['ai', 'dictionary', 'dictionary'])
    const many = Array.from({ length: 12 }, (_, i) => s(`We go home ${'a'.repeat(i + 1)}.`))
    expect(clozePool('go', { saved: null, ai: [], dictionary: many })).toHaveLength(8)
  })
  it.each([[20.9, 'full'], [21, 'meaning']] as const)('stability %s → %s', (st, level) =>
    expect(clozeHintLevel(st)).toBe(level))
  it.each([
    ['correct', false, 3], ['correct', true, 2], ['close', false, 2], ['wrong', true, 1]
  ] as const)('%s, có trợ giúp %s → mức %s', (r, helped, want) =>
    expect(suggestRating(r, helped)).toBe(want))
})
```

Trong `content.test.ts`: `clozeExamples('word:en:book', 'A1_1')` trả mọi câu mẫu có "book", cùng thứ tự khi gọi hai lần; `clozeExamples('word:en:garden', 'A1_1', { childSafe: true })` không có câu chứa "crap".

- [ ] **Bước 2: Chạy, thấy hỏng.** `pnpm vitest run src/shared/cards.test.ts src/main/content/content.test.ts`
- [ ] **Bước 3: Viết code.** `clozePool` bỏ câu mà `makeCloze` trả null và câu trùng (so bằng `normalizeAnswer`, gồm cả câu đã lưu). `clozeExamples` gộp `data.examples` với `sentence_words`; SQL lọc `length(en) BETWEEN 12 AND 90` và xếp: level không quá một bậc trên `level`, có `vi`, ngắn trước, rồi `id` để thứ tự cố định.
- [ ] **Bước 4: Chạy lại, thấy qua.** Commit `feat: pick a rotating sentence for cloze cards`.

### Task 2: Phiên ôn dùng câu xoay vòng

**Files:**
- Modify: `src/main/services/StudyService.ts`, `src/main/services/SrsService.ts`, `src/main/container.ts`, `src/shared/schemas/study.ts`
- Test: `src/main/content/content.test.ts`

**Interfaces**
- Consumes: mọi thứ ở Việc 1.
- Produces: `StudyCard.cloze` thêm `source: ClozeSource`, `sentenceId: string | null`. `StudyCard` thêm `clozeHint: 'full' | 'meaning'` và `senseVi: string | null`. Dependency tuỳ chọn của cả hai service: `aiSentences?: (profileId: string, contentId: string) => { senseVi: string | null; sentences: ClozeCandidate[] }`, thiếu thì coi như rỗng (Việc 5 nối vào).

- [ ] **Bước 1: Viết test hỏng** trong `describe('thẻ ôn tập nhiều hướng')`:
  - `'ôn thẻ điền từ hai lần gặp hai câu khác nhau'`: tắt `review.dirViEn` và `review.dirAudio`, `saveAndGraduate('go', 'I go to school.')`, sang ngày sau câu là `I go to school.` với `source: 'saved'`; chấm 3, tua tới hạn kế, câu khác và `source: 'dictionary'`.
  - `'hoàn tác thẻ điền từ hiện lại đúng câu cũ'`: chấm thẻ dùng câu đã lưu rồi `undo()`; `card.cloze` bằng thẻ trước.
  - `'gọi next() hai lần khi chưa chấm ra cùng một câu'`.
  - `'câu đã hiện ở thẻ này không thành bài điền của thẻ khác trong ngày'`: `read` và `book` cùng câu `We read a good book every night.`; trong một ngày tối đa một thẻ có `source: 'saved'`; sang ngày mới được dùng lại.
  - `'từ chỉ có câu đã lưu: không tạo thẻ điền từ; thẻ cũ lần sau hiện kiểu vi_en'`: dùng từ mẫu không có ví dụ (thêm vào gói mẫu), kiểm `direction === 'vi_en'`, `answers` là từ gốc, và lượt chấm ghi vào thẻ `cloze`.
- [ ] **Bước 2: Chạy, thấy hỏng.** `pnpm vitest run src/main/content/content.test.ts -t "nhiều hướng"`
- [ ] **Bước 3: Viết code.**
  - `StudyService` giữ `shownSentences: { day: string; byText: Map<string, string | null> }`. Giá trị là `cardId` đã dùng câu đó làm bài điền, `null` nếu chỉ hiện ra. Đánh dấu khi `next()` và `undo()` trả thẻ. `savedAllowed` đúng khi câu chưa có trong map hoặc giá trị bằng chính thẻ đó. Đổi ngày cục bộ thì xoá map.
  - `askAsCloze` giữ mọi điều kiện, chỉ đổi điều kiện cuối thành `clozePool(...)` không rỗng; thẻ này chọn câu với `savedAllowed: false`.
  - Hết câu: thẻ `cloze` hiện kiểu `vi_en`. `hint` là bản dịch của câu, không có thì hai nghĩa đầu nối bằng `; `.
  - `ensureSiblings` tạo thẻ `cloze` khi `canCloze(lemma)` và `clozePool` không rỗng.
- [ ] **Bước 4:** Test cũ `'thẻ điền từ dùng câu ngữ cảnh của người dùng…'` ôn ba thẻ cùng ngày nên câu đã lưu có thể đã hiện. Tắt hai hướng còn lại trong phần kiểm `cloze`, giữ nguyên các phần kiểm khác. Đây là đổi hành vi đã duyệt, không phải nới test.
- [ ] **Bước 5: Chạy cả file, thấy qua.** Commit `feat: rotate cloze sentences across reviews`.

### Task 3: Gợi ý giảm dần trong giao diện ôn

**Files:**
- Create: `src/renderer/study/clozeAttempt.ts`, `src/renderer/study/clozeAttempt.test.ts`
- Modify: `src/renderer/study/components/ReviewSession.vue`, hai file i18n

**Interfaces**
- Consumes: `clozeHint`, `senseVi`, `suggestRating`, `checkTyped`.
- Produces: `clozeAttempt(typed: string, answers: string[], state: { hint: 'full' | 'meaning'; retried: boolean }): { action: 'ignore' | 'retry' | 'reveal'; result: TypedResult | null }`

- [ ] **Bước 1: Viết test hỏng**: ô trống → `ignore`; mức `meaning` gõ sai lần đầu → `retry`; gõ sai lần hai → `reveal` với `wrong`; mức `full` gõ sai → `reveal`; gần đúng hoặc đúng → `reveal`.
- [ ] **Bước 2: Chạy, thấy hỏng.** `pnpm vitest run src/renderer/study/clozeAttempt.test.ts`
- [ ] **Bước 3: Viết code.** Khi `retry`: xoá ô gõ, giữ focus, lộ chữ cái đầu, hiện `study.review.tryAgain` ("Chưa đúng. Đã mở chữ cái đầu, thử lại một lần."). Biến `helped` bật khi bấm Gợi ý, bấm Nghe cả câu trước khi trả lời, hoặc sau `retry`; `suggested` lấy từ `suggestRating` cho thẻ điền từ.
- [ ] **Bước 4: Giao diện.** Mức `meaning`: chỗ trống là một vạch dài cố định, không hiện số chữ cái cho tới khi có gợi ý. Bỏ dòng nghĩa khi câu có bản dịch. Mặt sau: "Câu bạn đã lưu" in đậm từ, chỉ khi khác câu vừa hỏi; `senseVi` nếu có.
- [ ] **Bước 5:** `pnpm vitest run src/renderer/study`, `pnpm typecheck:web`, `pnpm ui:audit` (0 lỗi). Commit `feat: fade cloze hints as a word matures`.

### Task 4: Tác vụ AI chỉ qua CLI và cài đặt theo hồ sơ

**Files:**
- Modify: `src/main/ai/AiService.ts`, `src/main/ai/prompts.ts`, `src/shared/schemas/ai.ts`, `src/shared/schemas/settings.ts`, `src/main/services/SettingsService.ts`
- Create: `src/main/services/SettingsService.test.ts` (nếu chưa có)
- Test: `src/main/ai/AiService.test.ts`

**Interfaces — Produces:**

```ts
// AiService
clozeSentences(input: ClozeSentencesInput): Promise<ClozeSentences>
/** AI bật, CLI sẵn sàng, không ai đang chạy/chờ, còn ≥ minLeft lượt (bỏ qua khi không giới hạn) */
backgroundCliReady(minLeft: number): Promise<boolean>
export class AiBadReplyError extends AppError {} // Claude đã trả lời nhưng sai định dạng

// schemas/ai.ts
interface ClozeSentencesInput {
  level: string; words: Array<{ word: string; pos: string; saved: string }>
}
type ClozeSentences = {
  words: Array<{ word: string; sense_vi: string; sentences: Array<{ en: string; vi: string }> }>
}

// settings.ts
'review.aiSentences': z.boolean().default(false)
'review.aiSentencesUsage': z.string().max(48).default('') // 'YYYY-MM-DD:n:msLượtCuối', MAIN_ONLY
export const PROFILE_SETTING_KEYS: readonly SettingKey[] = ['review.aiSentences']
```

- [ ] **Bước 1: Viết test hỏng.**
  - AI: máy có key và `ai.provider = 'auto'` thì `cli.calls` là 1, `api.calls` là 0; `ai.provider = 'api'` thì từ chối và không gọi client nào; sai định dạng thì ném `AiBadReplyError` sau đúng **một** lượt; từ chứa `</words>` không thoát khỏi thẻ; hồ sơ trẻ em bị từ chối. `backgroundCliReady(10)`: false khi còn 9 lượt, true khi không giới hạn, false khi đang có lượt chạy.
  - Cài đặt: bật ở hồ sơ A, đổi sang B đọc ra `false`, quay lại A đọc ra `true`, tạo lại `SettingsService` vẫn đúng; renderer ghi `review.aiSentencesUsage` bị `FORBIDDEN`.
- [ ] **Bước 2: Chạy, thấy hỏng.** `pnpm vitest run src/main/ai src/main/services/SettingsService.test.ts`
- [ ] **Bước 3: Viết code.** `run()` nhận thêm `{ provider?: 'cli'; retry?: boolean }`. Khi ép `cli` thì dò CLI dù máy có key. Khoá theo hồ sơ lưu ở scope `profile:<id>` với id là hồ sơ đang dùng; đặt `app.activeProfileId` thì nạp lại các khoá này trước khi phát `settings.changed`. Prompt dùng đúng bản đã thử ở §7 của thiết kế: chốt `sense_vi` theo câu đã lưu trước, cả 5 câu chỉ một nghĩa, 5–14 từ, từ dùng nguyên dạng hoặc đuôi quy tắc, đúng một lần mỗi câu, ngữ cảnh đủ rõ, không khó hơn trình độ, không chép câu đã lưu, có bản dịch, trả một JSON. Dữ liệu là JSON trong thẻ `<words>`; thêm `words` vào `neutralizeDelimiters`.
- [ ] **Bước 4: Chạy lại, thấy qua**, gồm mọi test AI cũ. Commit `feat: CLI-only AI task for cloze sentences`.

### Task 5: Lưu câu AI và chạy nền

**Files:**
- Create: `src/main/db/repositories/ClozeRepository.ts`, `src/main/services/ClozeSentenceService.ts`, `src/main/services/ClozeSentenceService.test.ts`, migration `0014_*`
- Modify: `src/main/db/schema/index.ts`, `src/main/db/repositories/VocabRepository.ts`, `src/main/system/sensitive.ts`, `src/main/container.ts`, `src/main/ipc/app.ipc.ts`, `src/shared/ipc-channels.ts`, `src/shared/ipc-contract.ts`

**Interfaces**
- Consumes: Việc 1, 2 và 4.
- Produces: `c.clozeSentences.kick(): void`, `c.clozeSentences.runOnce(): Promise<number>` (số câu đã lưu, để test chờ được), `c.clozeSentences.drop(id: string): boolean`. `sentenceLooksSensitive(text: string): boolean`. Kênh `study:drop-sentence`: input `{ id: string }`, output `boolean`. Bảng `cloze_sentences` và `cloze_ai_words` theo §4.4 của thiết kế.

- [ ] **Bước 1: Viết test hỏng** (CLI giả như `setupCli` trong `AiService.test.ts`):
  - Lô có một từ tốt và một từ hỏng: lưu câu tốt, bỏ câu không chứa từ, câu lặp từ hai lần, câu thiếu bản dịch, câu trùng câu đã lưu, từ không nằm trong lô. Sau đó thẻ ôn nhận câu với `source: 'ai'`.
  - Không gọi client, mỗi điều kiện một trường hợp `it.each`: công tắc tắt, hồ sơ trẻ em, đã 5 lượt hôm nay, lượt trước cách chưa tới 10 phút, còn ít hơn 10 lượt CLI, không có từ phù hợp.
  - Trả lời sai định dạng hai lần: từ đó không được chọn nữa. Lỗi mạng: `attempts` vẫn là 0.
  - Đổi hồ sơ giữa lượt chạy: câu thuộc hồ sơ cũ. Xoá từ hoặc tắt công tắc giữa lượt chạy: không lưu gì.
  - `drop`: câu không hiện lại, từ không được gửi lại; id của hồ sơ khác trả `false`.
  - Xoá từ khỏi sổ: xoá hẳn dòng ở cả hai bảng. Đặt lại tiến độ: giữ câu.
  - `sentenceLooksSensitive`: true với `My code is 4821.`, `Mail me at a@b.com`, `See https://x.io/a`, `Use sk-abc123 now`; false với `I was born in 1998.` và `She has 12 cats.`; câu bị chặn không có trong prompt đã ghi.
  - AI ném lỗi: `study:next` vẫn trả thẻ và không có unhandled rejection.
- [ ] **Bước 2: Chạy, thấy hỏng.** `pnpm vitest run src/main/services/ClozeSentenceService.test.ts`
- [ ] **Bước 3: Sửa schema rồi `pnpm db:generate`.** Mở file SQL sinh ra, xác nhận chỉ có `CREATE TABLE` và `CREATE INDEX`.
- [ ] **Bước 4: Viết code.** Thứ tự trong `runOnce`: kiểm điều kiện, ghi `aiSentencesUsage` **trước** khi gọi, giữ `profileId` lúc bắt đầu, gọi AI, kiểm lại công tắc của hồ sơ đó và từ còn trong sổ, lưu trong một transaction. Chọn từ `en_vi` có `reps > 0`, không tạm dừng, có câu đã lưu ≤ 300 ký tự và không nhạy cảm, `canCloze`, chưa có dòng nào trong `cloze_sentences`, `attempts < 2`, theo `due` tăng dần. Handler `study:next` gọi `kick()` sau khi có kết quả; `kick` không chạy chồng và nuốt lỗi, chỉ log mã.
- [ ] **Bước 5: Chạy** `pnpm vitest run src/main`, thấy qua. Commit `feat: write cloze sentences in the background via Claude CLI`.

### Task 6: Công tắc và nút "Bỏ câu này"

**Files:**
- Modify: `src/renderer/study/components/SettingsPage.vue`, `src/renderer/study/components/ReviewSession.vue`, hai file i18n

**Interfaces — Consumes:** `review.aiSentences`, `ai:status`, `study:drop-sentence`, `cloze.source`, `cloze.sentenceId`.

- [ ] **Bước 1: Cài đặt.** Công tắc ở mục Ôn thẻ. Vô hiệu khi AI tắt, `cliState !== 'ready'` hoặc `ai.provider = 'api'`, kèm một dòng nói lý do; đang bật thì luôn tắt được. Mô tả đúng nguyên văn: "Gửi từ đang học và câu bạn đã lưu cho Claude (qua Claude Code) để viết câu luyện mới. App tự gửi khi bạn ôn thẻ."
- [ ] **Bước 2: Thẻ ôn.** Nhãn "Câu AI" (`chip`) khi `source === 'ai'`. Nút "Bỏ câu này" chỉ hiện sau khi trả lời; bấm xong nút đổi thành "Đã bỏ", thẻ vẫn chấm bình thường.
- [ ] **Bước 3:** `pnpm typecheck`, `pnpm ui:audit`, `pnpm ui:contrast`. Commit `feat: AI sentence toggle and drop button`.

### Task 7: Nút "Lưu từ khó trong câu" ở popup

**Files:**
- Modify: `src/main/content/hardWords.ts`, `src/main/container.ts`, `src/main/ipc/app.ipc.ts`, `src/shared/ipc-channels.ts`, `src/shared/ipc-contract.ts`, `src/renderer/popup/App.vue`, hai file i18n
- Create: `src/renderer/popup/HardWords.vue`
- Test: `src/main/content/content.test.ts`

**Interfaces — Produces:** kênh `dictionary:hard-words`: input `{ text: string (≤ 2000) }`, output `Array<{ text: string; lemma: string; vi: string; level: string; context: string }>` (≤ 8).

- [ ] **Bước 1: Viết test hỏng**: câu có từ dễ, tên riêng, từ khó đã lưu và từ khó chưa lưu thì chỉ trả từ cuối, `context` là đúng câu chứa từ; câu dài hơn 500 ký tự cho `context` cắt ở 500 (giới hạn của `SaveManyInputSchema`) và vẫn lưu được; hồ sơ trẻ em không nhận từ nhạy cảm; văn bản tiếng Việt trả mảng rỗng.
- [ ] **Bước 2: Chạy, thấy hỏng**, rồi viết code bằng `pickHardWords`. Phần nối trong `container.ts` dùng chung với `onFirstPass` của bài đọc, không chép lại.
- [ ] **Bước 3: Giao diện.** `HardWords.vue` hiện khi `result.kind === 'sentence'` và có từ: danh sách từ + nghĩa, chọn sẵn, nút "Lưu N từ khó trong câu". Không chọn từ nào thì nút bị vô hiệu. Lưu qua `vocab:save-many`, báo bằng `showToast`. Tra câu khác thì danh sách cũ biến mất, kết quả đến muộn bị bỏ (theo `lookupSeq`).
- [ ] **Bước 4:** `pnpm vitest run src/main/content`, `pnpm typecheck`, `pnpm ui:audit`. Commit `feat: save hard words from a sentence in the popup`.

### Task 8: Tài liệu và kiểm tra cuối

**Files:** `docs/07`, `docs/10`, `docs/11`, `docs/14`, `docs/16`, `docs/17`, `docs/03`, `docs/decisions.md` (#75)

- [ ] **Bước 1:** Mỗi việc ở trên cập nhật tài liệu của nó ngay khi xong. Ở đây rà lại đủ §6 của thiết kế, nhất là câu "chỉ gọi khi người dùng bấm" trong `docs/16`.
- [ ] **Bước 2:** Chạy song song `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm ui:audit`, `pnpm ui:contrast`; sau đó `pnpm stats` và sửa `docs/17`.
- [ ] **Bước 3: Thử tay bằng bản dev với thư mục dữ liệu riêng**, không dùng dữ liệu thật của chủ dự án: một lượt CLI thật qua worker (ghi thời gian), hai mức gợi ý, thử lại một lần, "Bỏ câu này", nút popup, chụp màn hình sáng và tối.
- [ ] **Bước 4:** Một agent độc lập soát toàn nhánh so với thiết kế. Sửa lỗi, chạy lại Bước 2. Commit `docs: cloze sentence rotation`.
