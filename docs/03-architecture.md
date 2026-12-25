# 03 — Kiến trúc hệ thống

> Đọc [glossary.md](glossary.md) nếu gặp thuật ngữ lạ (main process, renderer, preload, IPC...).

## 1. Electron trong 1 phút — giải thích bằng ngôn ngữ Laravel/Vue

Một app Electron có **hai loại tiến trình (process)**:

| Electron                                 | Nó là gì                                                                                                                  | So với Laravel + Vue                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **Main process** (1 cái)                 | Chương trình Node.js chạy nền. Tạo cửa sổ, đọc/ghi file, database, phím tắt, tray, gọi API ngoài. **Không có giao diện.** | Giống **Laravel backend**: routes, controllers, services, models, scheduler. |
| **Renderer process** (mỗi cửa sổ 1 cái)  | Một trang web Chromium hiển thị giao diện. Ở đây chạy **Vue**. Bị sandbox, không được tự đọc file/DB.                     | Giống **frontend Vue** chạy trên trình duyệt.                                |
| **Preload script**                       | Đoạn script nhỏ chạy trước renderer, "mở một cánh cửa" an toàn để renderer gọi main.                                      | Giống **API client** (axios) đã cấu hình sẵn các endpoint được phép.         |
| **IPC** (Inter-Process Communication)    | Kênh gửi tin nhắn giữa renderer ↔ main.                                                                                   | Giống **HTTP request** từ Vue lên Laravel, nhưng nội bộ, không cần mạng.     |
| `ipcMain.handle('pet:feed', ...)`        | Đăng ký xử lý một kênh.                                                                                                   | `Route::post('/pet/feed', [PetController::class, 'feed'])`                   |
| `ipcRenderer.invoke('pet:feed', data)`   | Gọi kênh và chờ kết quả.                                                                                                  | `await axios.post('/pet/feed', data)`                                        |
| `webContents.send('pet:updated', state)` | Main **chủ động đẩy** dữ liệu xuống cửa sổ.                                                                               | Giống **broadcast** (Laravel Echo/WebSocket).                                |

**Quy tắc vàng:** Renderer (Vue) **không bao giờ** truy cập trực tiếp DB, file, hệ thống. Mọi thứ đi qua `window.api.*` (do preload cung cấp) → IPC → main.
Giống như Vue không bao giờ kết nối thẳng MySQL mà phải gọi API Laravel.

## 2. Sơ đồ tổng thể

```mermaid
flowchart LR
  subgraph Renderers["Renderer processes (Vue 3)"]
    M["Mascot window<br/>(trong suốt, luôn trên cùng)"]
    S["Study window<br/>(cửa sổ Học tập)"]
    P["Popup window<br/>(dịch nhanh)"]
    O["OCR overlay<br/>(chọn vùng màn hình)"]
  end

  PL["preload: window.api"]

  subgraph Main["Main process (Node.js)"]
    IPC["IPC handlers<br/>(~ Controllers)"]
    SV["Services<br/>(~ app/Services)"]
    EV["Event bus<br/>(~ Laravel Events)"]
    SCH["Scheduler<br/>(~ Console Kernel)"]
    SYS["System: tray, shortcuts,<br/>clipboard, active window"]
    DB[("user.db<br/>SQLite")]
    CDB[("content/*.db<br/>gói nội dung")]
  end

  UP["Utility process<br/>(AI local: Whisper, dịch, OCR;<br/>aiCliWorker chạy Claude Code CLI)"]
  NET["Internet (tuỳ chọn):<br/>LLM API, LanguageTool,<br/>YouTube, Laravel sync"]

  M & S & P & O <--> PL <--> IPC
  IPC --> SV
  SV <--> DB
  SV --> CDB
  SV <--> EV
  SCH --> SV
  SYS --> SV
  SV <--> UP
  SV <-.-> NET
```

## 3. Các cửa sổ (windows)

| Cửa sổ                 | File tạo                               | Đặc điểm                                                                                                                                                                                                                                                 | Khi nào hiện                        |
| ---------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Mascot**             | `src/main/windows/MascotWindow.ts`     | `transparent`, `frame:false`, `alwaysOnTop`, `skipTaskbar`, `resizable:false`, `focusable:false` (mặc định), kích thước ~ 360×580 (chứa nhân vật + bong bóng thoại). Vùng trong suốt **click xuyên qua** (`setIgnoreMouseEvents(true, {forward:true})`). | Luôn chạy khi app mở (trừ khi ẩn).  |
| **Study** (Học tập)    | `src/main/windows/studyWindow.ts`      | Cửa sổ thường (~1100×750), có thể dùng khung tuỳ biến kiểu pixel. Chứa router: Trang chủ, Từ vựng, Đọc, Nghe, Nói, Viết, Luyện thi, Thú cưng, Thống kê, Cài đặt.                                                                                         | Người dùng click "Học ngay" / tray. |
| **Popup** (Dịch nhanh) | `src/main/windows/popupWindow.ts`      | Nhỏ (~380×260), không khung, hiện cạnh con trỏ chuột, tự ẩn khi mất focus. Tạo sẵn 1 lần và ẩn/hiện để mở nhanh.                                                                                                                                         | Phím tắt dịch, click icon dịch.     |
| **OCR overlay**        | `src/main/windows/ocrOverlayWindow.ts` | Phủ toàn màn hình, trong suốt mờ, người dùng kéo chọn vùng.                                                                                                                                                                                              | Phím tắt OCR.                       |

> Mỗi cửa sổ là **một entry Vue riêng** (multi-page) để nhẹ: cửa sổ mascot không cần tải code của trang Luyện thi.

### Kỹ thuật cửa sổ mascot (quan trọng nhất của dự án)

1. **Trong suốt**: `transparent: true`, `backgroundColor: '#00000000'`, CSS `html, body { background: transparent }`.
2. **Click xuyên qua vùng trống**: mặc định `setIgnoreMouseEvents(true, { forward: true })` → chuột đi xuyên qua xuống app bên dưới, nhưng renderer vẫn nhận `mousemove`.
   Trong renderer, mỗi lần `mousemove` kiểm tra con trỏ có nằm trên **pixel không trong suốt** của nhân vật/bong bóng không:
   có → gọi `window.api.mascot.setClickThrough(false)`; không → `true`.
3. **Luôn trên cùng**: `win.setAlwaysOnTop(true, 'screen-saver')` (mức cao để nổi trên taskbar). Ẩn khi có app fullscreen (xem mục 6).
4. **Di chuyển**: main process giữ toạ độ, renderer gửi lệnh "đi sang trái/phải với tốc độ v"; main cập nhật `win.setPosition()` ~30 lần/giây.
   Giới hạn trong `screen.getDisplayNearestPoint(...).workArea` (vùng làm việc, không đè taskbar) — nhân vật "đứng" trên mép trên taskbar.
5. **Kéo thả**: khi `mousedown` trên nhân vật → renderer báo main bắt đầu kéo; main theo dõi `screen.getCursorScreenPoint()` và di chuyển cửa sổ; thả ra → animation rơi xuống mép dưới workArea.
6. **Không cướp focus**: `focusable: false` để người dùng đang gõ phím không bị mất focus. Khi cần nhập liệu trong bong bóng (trả lời quiz bằng bàn phím) → tạm `setFocusable(true)` rồi `focus()`.
7. **Nhiều màn hình**: dùng `screen.getAllDisplays()`; khi kéo sang màn hình khác thì dùng workArea của màn hình đó.
8. **DPI scaling**: Windows có scale 125%/150% → luôn dùng toạ độ DIP mà Electron trả về, sprite vẽ với `image-rendering: pixelated` và scale số nguyên (×2, ×3).

Phương án thay thế (chưa dùng): một cửa sổ trong suốt phủ cả màn hình, nhân vật di chuyển bên trong bằng CSS. Mượt hơn nhưng tốn tài nguyên hơn và rắc rối với nhiều màn hình. Ghi lại ở [decisions.md](decisions.md).

## 4. Cấu trúc thư mục

```text
english-assistant/
├─ AGENTS.md                    # hướng dẫn cho AI agent
├─ docs/                        # tài liệu (bạn đang đọc)
├─ package.json
├─ electron.vite.config.ts      # cấu hình build (~ vite.config.js)
├─ electron-builder.yml         # cấu hình đóng gói installer
├─ drizzle.config.ts            # cấu hình migration
├─ resources/                   # icon app, icon tray, âm thanh hệ thống (được copy vào bản build)
├─ assets-src/                  # file gốc art (.aseprite), KHÔNG đưa vào bản build
├─ content/                     # nguồn nội dung & gói nội dung đã build (xem 09)
│  ├─ raw/                      # dữ liệu thô tải về (gitignore nếu lớn)
│  ├─ curated/                  # JSON/YAML đã chuẩn hoá & duyệt
│  └─ packs/                    # file .db/.zip đã đóng gói
├─ scripts/                     # script pipeline nội dung (tsx); design-data/mascot/ sinh mascot v3, phụ kiện, huy hiệu (Python → SVG/JSON)
├─ src/
│  ├─ main/                     # ===== MAIN PROCESS (~ Laravel app/) =====
│  │  ├─ index.ts               # khởi động app (~ bootstrap/app.php)
│  │  ├─ container.ts           # khởi tạo & nối các service (~ Service Providers)
│  │  ├─ windows/               # tạo/quản lý từng cửa sổ
│  │  ├─ ipc/                   # IPC handlers theo domain (~ Controllers + routes)
│  │  │  ├─ index.ts            # đăng ký tất cả handler
│  │  │  ├─ pet.ipc.ts
│  │  │  ├─ dictionary.ipc.ts
│  │  │  ├─ characters.ipc.ts   # characters:packs|art|install-pack|remove-pack — gói nhân vật (.eapack); cài/gỡ chỉ nhận từ cửa sổ Học tập, main mở hộp thoại chọn file
│  │  │  ├─ study.ipc.ts        # study:fullscreen — toàn màn hình cửa sổ Học tập (màn game bé), chỉ nhận từ cửa sổ đó
│  │  │  └─ ...
│  │  ├─ services/              # nghiệp vụ (~ app/Services)
│  │  │  ├─ PetService.ts
│  │  │  ├─ CharacterPackService.ts # nạp/kiểm tra/cài/gỡ gói nhân vật ngoài giấy phép MIT từ userData/character-packs/ (không import electron; dựng ở index.ts trước container); xem 05 §12
│  │  │  ├─ XpService.ts
│  │  │  ├─ SrsService.ts
│  │  │  ├─ DictionaryService.ts
│  │  │  ├─ TranslateService.ts
│  │  │  ├─ LessonService.ts       # bài học/ngữ pháp/đọc/nghe dùng chung (theo `kind`); bài đọc lần đầu đạt → `onFirstPass` tự lưu ≤ 8 từ khó (`content/hardWords.ts`)
│  │  │  ├─ CourseService.ts       # khoá học Course → Unit → Lesson; lọc theo `course.audience` và `isChild` của hồ sơ đang dùng; kênh `course:list` (kèm `awaitingParent`), `course:get`, `course:approve-shared` (2026-12-21: phụ huynh cho bé học tiếp khoá chung, lưu ở `profiles.shared_courses_approved`). Quy tắc lộ trình của bé dùng chung main/renderer ở `src/shared/coursePath.ts`
│  │  │  ├─ DailyPlanService.ts    # lộ trình hôm nay (kênh `study:plan`): ôn thẻ → bài kế tiếp của khoá → kỹ năng yếu nhất (hồ sơ trẻ em: chỉ ôn thẻ + khoá của bé); suy ra, không ghi DB
│  │  │  ├─ DiaryService.ts        # nhật ký tiếng Anh (kênh `diary:today|save|correct|list`, bảng `diary_entries`, AI sửa qua `AiService.correctDiary`, chỉ người lớn — docs/07 §14)
│  │  │  ├─ FreeWritingService.ts  # viết tự do theo đề (kênh `free-writing:view|create|update|get|delete|list|feedback`, bảng `free_writing_entries`, đề từ `FreeWritingTopics` (content/curated/free-writing), nhận xét qua `AiService.writingFeedback`, lưu trước rồi mới gọi AI, thưởng ngày `free-writing.written`, nhận xét mới đầu tiên mỗi bài ghi Elo kỹ năng Viết một lần qua `ProgressService` (`rated_at`, decisions #62), chỉ người lớn — docs/07 "Viết tự do")
│  │  │  ├─ WritingService.ts      # chấm dạng bài luyện viết trong bài học (kênh `writing:check-translation|feedback`): lấy đề/đáp án từ nội dung theo `kind + lessonId + index`, so khớp câu dịch (`shared/translationMatch.ts`) rồi mới gọi `AiService.checkTranslation`; bài viết gọi `AiService.writingFeedback`; lỗi AI → chấm không AI kèm `aiReason`, không ném — docs/07 "Luyện viết", #59
│  │  │  ├─ SpeakingService.ts     # chấm dạng bài `respond` (trả lời câu hỏi bằng giọng nói, kênh `speaking:feedback`): lấy câu hỏi/`minWords` từ nội dung theo `kind + lessonId + index`, tự tính lại số liệu trôi chảy từ `words[]` (`shared/speech.ts` `answerFluency`), chỉ gọi `AiService.speakingFeedback` khi `useAi` (người học bấm "Nhận xét bằng AI"); lỗi AI → chấm theo số từ kèm `aiReason`; không lưu/log lời nhận dạng — docs/07, #61
│  │  │  ├─ ClozeSentenceService.ts # câu luyện AI cho thẻ điền từ (bảng `cloze_sentences`, `cloze_ai_words` qua `ClozeRepository`): `kick()` sau `study:next` chạy nền không chặn thẻ, gọi `AiService.clozeSentences` khi hồ sơ bật `review.aiSentences`; kênh `study:drop-sentence` bỏ một câu; câu tới `StudyService`/`SrsService` qua `aiSentences` nối ở `container.ts` — docs/07, docs/16 §5, #75
│  │  │  ├─ ProgressService.ts     # Elo theo kỹ năng, độ chính xác, thời gian học
│  │  │  ├─ PlacementService.ts    # kiểm tra đầu vào + bài kiểm tra lên cấp (checkpoint)
│  │  │  ├─ PracticeService.ts, StatsService.ts (kênh `study:stats`; từ 2026-11-11 có dòng kỹ năng Viết + khối viết tự do từ `FreeWritingRepository.summary`, ẩn với trẻ em), KidsService.ts, KidsWorldService.ts (bản đồ thế giới của bé, docs/19), ParentService.ts
│  │  │  └─ ...
│  │  ├─ content/               # thư viện nội dung đóng gói sẵn: LessonLibrary, CourseLibrary, KidsLibrary,
│  │  │                         #   PhrasebookLibrary, FreeWritingTopics, PlacementBank, bundledLessons (glob content/curated/**);
│  │  │                         #   hardWords.ts chọn từ khó cho bài đọc và cho câu ở popup (kênh `dictionary:hard-words`)
│  │  ├─ db/
│  │  │  ├─ schema/             # Drizzle schema (~ Models + migrations định nghĩa)
│  │  │  ├─ migrations/         # file SQL sinh bởi drizzle-kit
│  │  │  ├─ repositories/       # truy vấn (~ Eloquent scopes/repositories)
│  │  │  └─ client.ts           # mở kết nối user.db & content packs
│  │  ├─ events/                # event bus có kiểu (~ app/Events + Listeners)
│  │  ├─ jobs/                  # tác vụ định kỳ (~ app/Console/Kernel schedule)
│  │  ├─ system/                # tray, globalShortcut, clipboard, activeWindow, autostart, UpdateManager (cập nhật app)
│  │  ├─ ai/                    # LLM BYOK (docs/11 §5): AiClient.ts (interface + AnthropicClient), prompts.ts (prompt TS có {{level}}), AiService.ts (kênh `ai:status`, `ai:recheck-cli`, `ai:explain`; tác vụ `grammar_explain`, `diary_correct`, `translation_check`, `writing_feedback`, `speaking_feedback` (chỉ chữ nhận dạng, không âm thanh; thẻ `<question>`/`<transcript>`/`<fluency>`), `cloze_sentences` (chỉ CLI, không thử lại, chạy nền từ `ClozeSentenceService`); chọn nhà cung cấp `ai.provider` auto/api/cli, tách JSON + zod, thử lại 1 lần, cache LRU 100 theo provider + model, đếm lượt tháng `ai.usage`, CLI: 1 tiến trình + tối đa 2 chờ, hạn mức ngày `ai.cliDailyLimit`/`ai.cliUsage` (hoặc `ai.cliUnlimited`: bỏ hạn mức, vẫn đếm; hạn mức 0 thắng — `src/shared/aiLimit.ts`), tắt với hồ sơ trẻ em), ClaudeCliClient.ts (`claude -p` không tool, dữ liệu qua stdin), cliRunner.ts (spawn không shell, env tối thiểu, cwd mkdtemp riêng, timeout 45 s + taskkill cả cây, stdout ≤ 512 KB), resolveClaudeCli.ts (where.exe → claude.exe, `claude auth status`, cache 10 phút), cliWorker.ts (entry utilityProcess `aiCliWorker.js`, serviceName "English Assistant AI CLI": mọi lần chạy CLI gọi `runCli` ở đây, không bao giờ spawn trên main), cliWorkerClient.ts (runner phía main: gọi–trả lời theo id, watchdog `timeoutMs + 5 s` → kill + tạo lại worker, tắt khi rảnh 5 phút) — #57
│  │  └─ utility/               # code chạy trong utilityProcess (AI local nặng)
│  ├─ preload/
│  │  └─ index.ts               # contextBridge.exposeInMainWorld('api', {...})
│  ├─ renderer/                 # ===== RENDERER (~ resources/js) =====
│  │  ├─ mascot/                # index.html + main.ts + App.vue (cửa sổ mascot)
│  │  ├─ study/                 # index.html + main.ts + router + pages/
│  │  ├─ popup/                 # dịch nhanh
│  │  ├─ ocr/                   # overlay chọn vùng
│  │  └─ shared/
│  │     ├─ art/                # hình từ vector vẽ bằng canvas: kit.ts (bộ nét chung), pictures/<nhóm>.ts, index.ts (vectorPictureUrl, PictureImage ưu tiên) — docs/19 §5.5
│  │     ├─ components/         # PixelButton, PixelPanel, AudioPlayer, ...
│  │     ├─ composables/        # useTts, useRecorder, useHotkeys...
│  │     ├─ stores/             # Pinia stores (đồng bộ với main qua sự kiện); `writing.ts`: gọi `writing:*`, kênh lỗi → chấm tại chỗ như không có AI; `speaking.ts`: gọi `speaking:feedback` (cắt lời nhận dạng về giới hạn bằng `boundAnswer`, kênh lỗi → chấm theo số từ)
│  │     ├─ exercises/          # (thực tế nằm ở renderer/study/exercises/: registry lessonExercises.ts (cả xáo lựa chọn khi hiển thị) + ChoiceList, WordOrderBoard, MatchBoard, HeadingsBoard (ghép tiêu đề với đoạn), SummaryBoard (tóm tắt + ngân hàng từ), AudioPrompt, WriteBoard (ô viết + đếm từ), RespondBoard (ghi âm ≤ 30 s → Whisper → "Máy nghe được" + số liệu trôi chảy + Ghi lại), WritingFeedback (nhận xét AI / đáp án mẫu, dùng chung cho bài viết và câu trả lời nói)); shared/components/SttModelSetup.vue: mời tải model Whisper/wav2vec2, dùng chung SpeakPractice + RespondBoard
│  │     ├─ i18n/               # vi.json, en.json
│  │     └─ styles/
│  └─ shared/                   # ===== DÙNG CHUNG main + renderer =====
│     ├─ ipc-contract.ts        # định nghĩa kiểu của mọi kênh IPC
│     ├─ schemas/               # zod schema: content, exercise, settings
│     ├─ constants.ts           # level, XP table, ...
│     ├─ progress.ts            # kỹ năng, ánh xạ dạng bài → kỹ năng, công thức Elo
│     ├─ placement.ts, kids.ts, trace.ts   # kế hoạch kiểm tra, quy tắc chế độ trẻ em, chấm nét tô chữ
│     ├─ auEnglish.ts           # danh sách Mỹ ↔ Úc: toUsSpelling/toUsSpellingText (chấm chính tả Úc ở cards, practice, translationMatch, renderer/study/lessonText), auSynonyms + withAuAnswers (từ Úc ở dịch câu, thẻ vi_en), findAuNotes (ghi chú AuNote.vue) — #74
│     ├─ pixelGrid.ts, badgeArt.ts, pictures.ts   # pixel art vẽ bằng code (hình minh hoạ; huy hiệu nay là SVG ở renderer/shared/assets/badges, docs/06)
│     ├─ i18n/                  # vi.json, en.json (+ usedKeys.test.ts kiểm tra khoá thiếu)
│     └─ types.ts
└─ tests/
   ├─ unit/
   └─ e2e/
```

## 5. Luồng dữ liệu & đồng bộ giữa các cửa sổ

- **Main là nguồn sự thật duy nhất** (single source of truth). Pinia store trong renderer chỉ là bản sao để hiển thị.
- Khi dữ liệu thay đổi, service phát event → main **broadcast** tới mọi cửa sổ đang mở → store cập nhật.

```mermaid
sequenceDiagram
  participant U as Người dùng
  participant S as Study window (Vue)
  participant M as Main: LessonService
  participant E as Event bus
  participant P as PetService / XpService
  participant W as Mascot window (Vue)

  U->>S: Hoàn thành bài nghe
  S->>M: api.lesson.complete({lessonId, score})
  M->>M: Lưu attempt vào user.db
  M->>E: emit('lesson.completed', {...})
  E->>P: cộng XP, thưởng xu & đồ ăn, kiểm tra thành tựu
  P-->>W: broadcast 'pet:updated' + 'reward:granted'
  W->>U: Mascot nhảy lên vui mừng + bong bóng "Giỏi quá!"
  M-->>S: trả kết quả (XP nhận được, level mới?)
```

### Event bus (giống Laravel Events)

Các event chính (định nghĩa kiểu trong `src/main/events/types.ts`):

| Event                         | Ai phát           | Ai nghe                                                 |
| ----------------------------- | ----------------- | ------------------------------------------------------- |
| `lesson.completed`            | LessonService     | XpService, PetService, AchievementService, QuestService |
| `card.reviewed`               | SrsService        | XpService, QuestService                                 |
| `word.saved`                  | DictionaryService | QuestService                                            |
| `pet.fed` / `pet.played`      | PetService        | AchievementService                                      |
| `level.up` (profile hoặc pet) | XpService         | PetService (mở khoá), NotificationService               |
| `quiet-mode.changed`          | QuietModeService  | MascotController (ẩn/hiện, dừng nhắc)                   |
| `settings.changed`            | SettingsService   | nhiều nơi                                               |

## 6. Tác vụ nền (scheduler)

Chạy trong main bằng `setInterval` được quản lý tập trung ở `src/main/jobs/` (giống `$schedule->...` trong Laravel):

| Job              | Chu kỳ           | Việc làm                                                                                                                       |
| ---------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `QuietModeJob`   | 2 giây           | Kiểm tra cửa sổ active: fullscreen? app họp (Zoom, Teams, Meet trên trình duyệt)? → bật/tắt chế độ yên lặng.                   |
| `PetDecayJob`    | 1 phút           | Giảm nhẹ hunger/mood/energy theo thời gian thực (tính theo `last_tick_at`, nên tắt máy vẫn đúng — có giới hạn sàn).            |
| `MicroLessonJob` | 1 phút           | Đến giờ nhắc & không ở chế độ yên lặng & người dùng không gõ phím liên tục → yêu cầu mascot hiện "Từ của khoảnh khắc"/thẻ SRS. |
| `DiaryReminderJob` (`diaryJob.ts`) | 5 phút | Tới giờ `diary.hour`, hôm nay chưa viết nhật ký, mascot đang hiện, hồ sơ người lớn → mascot nhắc (`mascot:react` kind `diary`), tối đa 1 lần/ngày; bấm bong bóng → `mascot:open-diary` → cửa sổ Học tập mở trang nhật ký (`study:open-page`). |
| `PlanReminderJob` (`planJob.ts`) | 5 phút | Tới giờ `plan.reminderHour` (mặc định 10, `null` = tắt), chưa nhắc hôm nay (`plan.remindedDay`, khoá nội bộ chỉ main), hồ sơ người lớn, `canShow` như nhật ký/thẻ hỏi, lộ trình còn việc (`planRemaining`) → `mascot:react` kind `plan` `{count, minutes}`; bấm bong bóng → kênh send `mascot:open-study` → cửa sổ Học tập ở trang chủ. |
| `DailyResetJob`  | khi qua ngày mới | Reset nhiệm vụ ngày, tính streak.                                                                                              |
| `BackupJob`      | 1 ngày           | Sao lưu `user.db` (giữ 7 bản gần nhất).                                                                                        |

> Không dùng cron hệ thống. Khi app tắt thì job tắt; khi mở lại, các job tự "bù" dựa trên timestamp lưu trong DB.

## 7. Backend Laravel (tuỳ chọn, giai đoạn sau)

App chạy **hoàn toàn offline** không cần backend. Khi cần, thêm một backend Laravel — đúng thế mạnh của team:

```mermaid
flowchart LR
  subgraph Cloud["Laravel (VPS)"]
    API["REST API + Sanctum<br/>/api/v1/sync, /api/v1/packs"]
    STUDIO["Content Studio<br/>(Filament admin)"]
    DBM[("MySQL/PostgreSQL")]
    STORE[("Storage: packs, audio")]
  end
  APP["Desktop app"] -- "đồng bộ tiến độ (tuỳ chọn)" --> API
  APP -- "tải gói nội dung mới" --> API
  STUDIO --> DBM
  STUDIO -- "xuất gói .db/.zip" --> STORE
  API --> DBM
  API --> STORE
```

- **Content Studio**: soạn/duyệt bài học, gắn level, upload audio, chạy job sinh nội dung bằng AI, xuất **content pack** (cùng định dạng ở [09](09-content-pipeline.md)).
- **Sync API**: đồng bộ bảng người dùng theo cơ chế "last-write-wins + updated_at" (mỗi bản ghi có `uuid`, `updated_at`, `deleted_at`). Thiết kế schema đã chuẩn bị sẵn cho việc này (xem [10](10-data-model.md)).
- Cho đến khi có backend, gói nội dung được đóng sẵn trong installer hoặc tải từ GitHub Releases.

## 8. Hiệu năng — ngân sách tài nguyên

| Hạng mục                   | Mục tiêu                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------- |
| RAM khi chỉ có mascot chạy | < 250 MB                                                                               |
| CPU khi mascot idle        | < 1–2% (animation 12 fps cho pixel art là đủ, dừng hẳn khi ẩn)                         |
| Mở popup dịch              | < 300 ms (cửa sổ tạo sẵn, ẩn/hiện)                                                     |
| Khởi động app              | < 3 giây tới khi mascot xuất hiện                                                      |
| Model AI local             | Chỉ tải khi dùng lần đầu, chạy trong utilityProcess, giải phóng khi không dùng 10 phút (không nạp sẵn lúc khởi động — decisions #54). Model đã ngừng (NLLB-200) hay không còn mời tải (wav2vec2) chỉ được xoá khi người dùng bấm, không bao giờ tự xoá (decisions #65) |

Mẹo: cửa sổ Study chỉ tạo khi mở và có thể huỷ khi đóng (giải phóng RAM); cửa sổ Mascot và Popup luôn tồn tại.

## Khung cửa sổ Học tập v2

`App.vue`: `page === 'home'` hiện `VillageMap`; trang khác nằm trong `PlaceShell` (cảnh + giấy + tab). Trang nào thuộc địa điểm nào ở `src/renderer/study/places.ts` (cập nhật 2026-11-11: `PLACE_GROUPS` gom tab Trường làng thành 3 nhóm Lộ trình [courses] / Kho bài [lessons, grammar, reading, listening] / Luyện thi [toeic], `PlaceShell` vẽ hàng nhóm + hàng tab con; `placement` chuyển sang Tháp Bút: `tower = [stats, placement]`; `data-nav` của nút nhóm nhiều trang là `lessons` khi chưa chọn, `group-bank` khi đang chọn). Hàm dùng chung của lộ trình hôm nay (thẻ ở trang chủ, `TodayDrawer`, `App.vue`) ở `src/renderer/study/planItem.ts`. `pnpm ui:shot` chụp app thật, chạy dữ liệu riêng qua biến `EA_USER_DATA`; cờ `--open-study` mở thẳng cửa sổ Học tập.

Cập nhật 2026-11-12 ([decisions #65](decisions.md)): trang `videos` bỏ khỏi `StudyPage`/`PLACE_GROUPS`; trang Nghe là `ListeningPage.vue` (khung "Bài nghe" = `LessonsPage kind="listening"`, khung "Video" = `VideoLibrary.vue`, đổi bằng hàng tab kiểu `ShopPage`; ẩn khi đang học bài/đang xem video). `resolveStudyPage()` (`places.ts`) đổi tên trang main gửi qua `study:open-page`: `'videos'` cũ → Nghe + khung Video, tên lạ → bỏ qua. Kênh `pron:remove` mới (xoá model âm vị đã tải).
nCửa sổ Học tập luôn mở **phóng to** (`StudyWindow.open` gọi `maximize()`, thanh tác vụ vẫn hiện); cỡ 900×640 chỉ là cỡ khi người dùng bấm thu nhỏ lại.

Cập nhật 2026-12-20 ([decisions #71](decisions.md)): hồ sơ trẻ em mở thẳng giao diện Học tập. `src/renderer/study/App.vue` giữ `kidsPlay` (đang ở KidsApp) và `parentUnlocked` (đã nhập PIN trong phiên); `kidsMode = isChild && kidsPlay`. `parentGate.ts` (`needsParentGate(page, isChild, unlocked)`) chặn tab Phụ huynh và Cài đặt của hồ sơ trẻ em bằng `ParentGate` (kênh có sẵn `parent:status`, `parent:verify`), chặn ở một chỗ duy nhất đầu hàm `go()`. Không thêm kênh IPC, bảng hay migration.

Cập nhật 2026-12-21 ([decisions #73](decisions.md)): kênh mới `course:approve-shared` (không input, trả `CourseList`). Trang Lộ trình (`CoursesPage.vue`) mở `ParentGate` (chế độ `enter`, hoặc `set` khi chưa có PIN — kênh `parent:status`/`parent:verify` có sẵn) rồi gọi kênh này. `LessonService.catalog()` lọc chương theo `unit.audience` và hồ sơ đang dùng (không thêm dependency, dùng `profiles` có sẵn); `get(id)` không lọc.
