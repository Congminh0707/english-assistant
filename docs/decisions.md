# Nhật ký quyết định (Decision log)

Mỗi quyết định kiến trúc/công nghệ quan trọng ghi một mục. Không xoá mục cũ — nếu đổi ý, thêm mục mới và đánh dấu mục cũ là "Bị thay thế bởi #N".

Mẫu:

```
## #N — Tiêu đề (YYYY-MM-DD) — Trạng thái: Đề xuất | Chấp nhận | Bị thay thế bởi #M
**Bối cảnh:** ...
**Quyết định:** ...
**Lý do:** ...
**Hệ quả / đánh đổi:** ...
```

---

## #1 — Dùng Electron + Vue 3 + TypeScript (2026-10-18) — Chấp nhận

**Bối cảnh:** Dev chính mạnh Laravel/Vue, chưa làm desktop. Cần cửa sổ trong suốt, click-through, always-on-top, chạy AI local, nhiều thư viện.
**Quyết định:** Electron (scaffold electron-vite), renderer Vue 3 + Pinia + Tailwind, toàn bộ TypeScript.
**Lý do:** Một ngôn ngữ cho cả app; Vue tái sử dụng kỹ năng; hệ sinh thái npm lớn (SQLite, Whisper, OCR, FSRS); nhiều tài liệu & ví dụ desktop pet; AI hỗ trợ code tốt.
**Hệ quả:** Installer ~ 100 MB, RAM 150–300 MB. Chấp nhận. Nếu sau này cần nhẹ hơn, có thể chuyển lớp vỏ sang Tauri và giữ renderer Vue.
**Phương án bị loại:** Tauri (cần Rust), NativePHP (thêm lớp PHP, thiếu ví dụ mascot), WPF/WinUI (C#, không tái dùng Vue), Flutter (Dart).

## #2 — SQLite với better-sqlite3 + Drizzle ORM (2026-10-18) — Chấp nhận

**Quyết định:** `user.db` (đọc/ghi) + mỗi content pack một `content.db` (read-only). Drizzle cho schema/migration.
**Lý do:** Offline, một file, nhanh; Drizzle có migration & kiểu TS gần cảm giác Eloquent + migrations.
**Hệ quả:** `better-sqlite3` là native module → cần rebuild cho Electron (`electron-builder install-app-deps`).

## #3 — Cửa sổ mascot nhỏ di chuyển (thay vì overlay toàn màn hình) (2026-10-18) — Chấp nhận

**Bối cảnh:** Hai cách cho nhân vật đi lại: (A) cửa sổ nhỏ và di chuyển chính cửa sổ; (B) cửa sổ trong suốt phủ toàn màn hình, nhân vật di chuyển bằng CSS.
**Quyết định:** (A).
**Lý do:** Ít tài nguyên GPU, ít rủi ro chặn chuột nhầm, xử lý nhiều màn hình đơn giản hơn.
**Hệ quả:** Di chuyển cửa sổ ~30 lần/giây có thể hơi giật trên vài máy → chấp nhận cho pixel art fps thấp; xem lại nếu cần hiệu ứng vật lý phức tạp.

## #4 — Offline-first, AI là tuỳ chọn BYOK (2026-10-18) — Chấp nhận

**Quyết định:** Chức năng cốt lõi chạy offline (từ điển, SRS, bài đọc/nghe, opus-mt, Whisper local). LLM qua provider người dùng tự cấu hình (Ollama local / Claude / OpenAI / Gemini).
**Lý do:** Mục tiêu miễn phí, riêng tư, không phụ thuộc chi phí server.
**Hệ quả:** Chất lượng chấm Writing/Speaking khi không có LLM chỉ ở mức cơ bản.

## #5 — Nội dung đóng gói thành content pack tách khỏi app (2026-10-18) — Chấp nhận

**Quyết định:** Pack `.eapack` (zip: manifest + content.db + media + LICENSES), id nội dung là chuỗi ổn định.
**Lý do:** Cập nhật nội dung không cần cập nhật app; tách license (pack share-alike riêng); sau này Laravel Content Studio xuất cùng định dạng.

## #6 — Thang năng lực nội bộ 0–1200 + Elo (2026-10-18) — Chấp nhận

**Quyết định:** Một thang rating thống nhất từ mầm non tới C2, chia 12 bậc; cập nhật bằng Elo cho người học & độ khó item; track chỉ quyết định phong cách nội dung.
**Lý do:** Đơn giản, thích ứng, phủ được mọi đối tượng; ánh xạ sang CEFR/TOEIC/IELTS để hiển thị.

## #7 — Laravel chỉ dùng cho backend tuỳ chọn ở giai đoạn sau (2026-10-18) — Chấp nhận

**Quyết định:** Không có backend ở MVP. Phase 4: Laravel + Sanctum (sync API) + Filament (Content Studio).
**Lý do:** Tận dụng thế mạnh team ở đúng chỗ; app vẫn chạy độc lập.

## #8 — Dùng koffi gọi Win32 API thay vì get-windows (2026-10-18) — Chấp nhận

**Bối cảnh:** Chế độ yên lặng cần biết cửa sổ đang active có toàn màn hình không, nằm ở màn hình nào, có phải cửa sổ shell không; sau này cần thêm tên process (app họp).
**Quyết định:** Dùng `koffi` (FFI, MIT) gọi trực tiếp `GetForegroundWindow`, `GetWindowRect`, `MonitorFromWindow`, `GetMonitorInfoW`, `GetClassNameW`, `GetWindowThreadProcessId`, `SHQueryUserNotificationState` — gom trong `src/main/system/win32.ts`.
**Lý do:** koffi có binary dựng sẵn theo N-API (không cần biên dịch lại cho từng phiên bản Electron), kiểm soát được chính xác logic (so màn hình của mascot, loại trừ cửa sổ shell), và dùng lại được cho các nhu cầu Win32 khác. `SHQueryUserNotificationState` là API chính thức của Windows cho câu hỏi "có nên hiện thông báo không".
**Hệ quả:** Code Win32 chỉ chạy trên Windows (service tự tắt trên nền tảng khác). koffi cần được duyệt install script trong pnpm; electron-builder tự giải nén `koffi.node` ra `app.asar.unpacked`.

## #9 — Nền tảng Phase 1: IPC tách tên kênh, settings theo scope, menu gốc Windows (2026-10-18) — Chấp nhận

**Quyết định:**

- Tên kênh IPC nằm ở `ipc-channels.ts` (không dependency), schema zod ở `ipc-contract.ts`. Lý do: preload chạy sandbox, không `require` được `zod`; tách ra để preload vẫn kiểm tra được tên kênh.
- Bảng `settings` dùng khoá chính `(scope, key)` với `scope = 'global' | <profile id>` thay vì `profile_id NULL` (SQLite coi các NULL là khác nhau nên khoá chính không chặn trùng).
- `better-sqlite3` v13 (N-API, có binary dựng sẵn) → test chạy bằng Vitest trong Node, không cần chạy Vitest bằng Electron hay `electron-rebuild`.
- Menu chuột phải của mascot dùng **menu gốc của Windows** (`Menu.popup`) thay vì vẽ bằng Vue: quen thuộc, không bị cắt bởi kích thước cửa sổ mascot. Vì cửa sổ mascot `focusable: false`, tạm bật focusable trong lúc menu mở để menu đóng đúng khi click ra ngoài.
- Câu thoại mascot nằm trong i18n (`mascot.lines.*`, mảng nhiều biến thể); main chỉ gửi loại phản ứng (`mascot:react`), renderer chọn câu & animation.

**Hệ quả:** container/services/repositories không được import `electron` (để test trong Node); phần phụ thuộc Electron nối ở `src/main/index.ts`.

## #10 — Script pipeline nội dung dùng `node:sqlite` + `fflate` (2026-10-18) — Chấp nhận

**Bối cảnh:** `content:build` phải ghi `content.db` (SQLite + FTS5) và nén thành `.eapack`. App dùng `better-sqlite3` — native module được `electron-builder install-app-deps` rebuild cho ABI của Electron, nên chạy nó bằng Node thường trong script dễ lỗi "was compiled against a different Node.js version".
**Quyết định:** Script dùng `node:sqlite` (`DatabaseSync`, có sẵn trong Node 22, có FTS5) để ghi/đọc `content.db`; `fflate` (MIT, JS thuần) để zip theo luồng; `seek-bzip` (MIT) giải nén dump Tatoeba; chạy bằng `tsx`. Schema dùng chung đặt ở `src/shared/schemas/content/` (zod).
**Lý do:** Không cần build native cho script, không đụng tới binary `better-sqlite3` của app; file `content.db` là SQLite chuẩn nên app vẫn mở bằng `better-sqlite3` (read-only) như kế hoạch.
**Hệ quả:** `node:sqlite` còn gắn nhãn experimental (in cảnh báo khi chạy) — chỉ dùng trong script build, không dùng trong app. Nếu API đổi, chỉ phải sửa `scripts/content/build.ts`, `validate.ts`, `lookup.ts`.

## #11 — Sinh nghĩa tiếng Việt thiếu bằng Claude lúc build, lưu thành file curated (2026-10-18) — Chấp nhận

**Bối cảnh:** 2.762 từ trong top 10k không có nghĩa Việt nào từ Wiktionary; docs/08 §3 chọn sinh nghĩa ngắn bằng LLM lúc build rồi duyệt.
**Quyết định:** Lệnh `pnpm content:enrich vi` gọi Claude API (`@anthropic-ai/sdk`, devDependency; mặc định `claude-opus-5-5`, structured outputs + zod), kết quả ghi vào `content/curated/vocab/vi-generated.json` (commit, khoá = word id, `source.id = "generated"`, `generatedBy = model@ngày`, `review.status`). Stage `merge` chỉ đọc file này — không gọi API — và chỉ dùng cho từ không có nghĩa Wiktionary. Key chỉ lấy từ `ANTHROPIC_API_KEY`; có `--dry-run` và `--import` để chạy không cần key.
**Lý do:** Build lặp lại được và không tốn tiền/không cần mạng (API chỉ chạy một lần cho mỗi từ, idempotent); người duyệt sửa trực tiếp file JSON qua PR; nghĩa đã duyệt không bao giờ bị ghi đè khi chạy lại.
**Hệ quả:** Bản build dev chứa nghĩa `draft`; `content:validate --release` chặn phát hành khi còn nghĩa AI sinh chưa `approved`. Đổi model/prompt không tự sinh lại các mục cũ — muốn sinh lại phải xoá mục.

## #12 — Dịch câu offline bằng opus-mt trong utilityProcess, model tải về có xác minh (2026-10-19) — Chấp nhận

**Bối cảnh:** App phải miễn phí, hạn chế phụ thuộc API tốn tiền; dịch cả câu là tính năng còn thiếu của popup.
**Quyết định:** Dịch en→vi bằng **Helsinki-NLP opus-mt** (bản ONNX lượng tử hoá 8-bit của Xenova, Apache-2.0, ~107 MB) qua `@huggingface/transformers` (4.3.1) + `onnxruntime-node`, chạy trong **utilityProcess** (`src/main/translate/worker.ts` → `out/main/translateWorker.js`), tự tắt sau 5 phút rảnh. Model **không nằm trong bộ cài**: người dùng bấm "Tải model" trong popup (đồng ý rõ ràng), `ModelManager` tải từ Hugging Face đúng revision đã ghim, **kiểm tra kích thước + sha256 từng file** trước khi dùng, lưu ở `userData/models/`. Worker đặt `allowRemoteModels = false` — không bao giờ tự tải từ mạng. Văn bản được tách từng câu (`src/shared/sentences.ts`) vì model hay bỏ sót câu sau khi nhận cả đoạn. LLM (API) chỉ là phương án mở rộng sau, không phải mặc định.
**Lý do:** Miễn phí, riêng tư (văn bản không rời máy), ~0,3–0,5 giây/câu sau khi nạp model; tách tiến trình để mascot không bị đơ; xác minh hash vì đây là file tải từ ngoài và được nạp vào bộ chạy ONNX.
**Hệ quả:** `pnpm-workspace.yaml` không cho chạy script cài của `onnxruntime-node`/`protobufjs` (binary đã có sẵn trong gói npm). Bản cài **chỉ giữ binary Windows x64** của onnxruntime-node và bỏ `onnxruntime-web` (`electron-builder.yml`); thư viện native nằm ngoài asar (`asarUnpack`) → bộ cài tăng khoảng 60–70 MB. Chất lượng trung bình (ví dụ "dental appointment" dịch sai) → giao diện gắn nhãn "Máy dịch". Chỉ hỗ trợ en→vi; vi→en là model thứ hai làm sau.

## #13 — Bài luyện tập sinh từ câu Tatoeba có bản dịch + từ vựng trong gói từ điển (2026-10-19) — Chấp nhận

**Bối cảnh:** Chưa có kho bài tập soạn tay; gói `core-dictionary` đã có ~17k câu Tatoeba có bản dịch Việt, gắn level và liên kết với từ.
**Quyết định:** `PracticeService` sinh phiên 10 bài tại chỗ: điền từ (đáp án nhiễu cùng loại từ, gần level), sắp xếp câu, nghe chọn nghĩa, nghe chép, ghép từ–nghĩa. Đáp án chỉ ở main (chấm ở main); văn bản câu nghe/chép phải gửi sang renderer để TTS đọc (không phải ranh giới bảo mật — là máy của chính người dùng). XP: 5 + số bài đúng và 5 xu mỗi phiên, tối đa 5 phiên/ngày được thưởng.
**Lý do:** Không cần soạn/duyệt nội dung mới, giấy phép đã rõ (Tatoeba CC BY 2.0 FR trong pack), dùng được ngay mọi level; câu thật thay vì câu máy sinh.
**Hệ quả:** Chất lượng phụ thuộc Tatoeba (câu đôi khi lạ, bản dịch đôi khi lỏng); bài đọc hiểu, ngữ pháp có giải thích, nghe bằng audio thật vẫn cần nội dung soạn riêng sau. Profile trẻ em lọc câu chứa từ nhạy cảm.

> **Cập nhật 2026-10-19:** thêm chiều vi→en (`Xenova/opus-mt-vi-en`, revision và sha256 ghim trong `modelFiles.ts`). Chiều dịch tự nhận theo chữ có dấu tiếng Việt; mỗi chiều một model tải riêng, có thể xoá trong Cài đặt (xoá thì tắt tiến trình nền trước để nhả file). Kênh IPC `translate:*` nhận `direction`; thêm `translate:remove`.

## #14 — Giọng đọc tự nhiên offline bằng Kokoro-82M, tuỳ chọn song song với giọng Windows (2026-10-19) — Chấp nhận (kèm rủi ro giấy phép)

**Bối cảnh:** Giọng `speechSynthesis` của Windows khác nhau giữa các máy, đôi khi ra giọng Anh ("zed") và đọc kém chữ cái đơn — ảnh hưởng bài phát âm. App phải miễn phí, hạn chế API tốn tiền.
**Quyết định:** Thêm **Kokoro-82M** (Apache-2.0, bản ONNX lượng tử hoá 8-bit, ~92 MB) làm tuỳ chọn "Giọng tự nhiên" trong Cài đặt; mặc định vẫn là giọng Windows. Chạy trong **utilityProcess riêng** (`src/main/tts/worker.ts` → `out/main/ttsWorker.js`) qua `kokoro-js` + `@huggingface/transformers` dùng chung bản 4.3.1 với dịch câu (ép bằng `overrides` trong `pnpm-workspace.yaml` để không nhân đôi onnxruntime). Model **không nằm trong bộ cài**: người dùng bấm "Tải model", `ModelManager` tải đúng revision đã ghim và kiểm tra sha256 (dùng chung `ModelInstaller` với dịch câu). Âm thanh tạo ra được lưu **bộ nhớ đệm trên đĩa** (`userData/tts-cache`, khoá = giọng + tốc độ + văn bản) nên nghe lại tức thì; `prefetch` tạo trước ở nền cho ví dụ/bài tập của bài học (nhường chỗ khi người dùng bấm nghe). Lỗi hoặc model chưa sẵn sàng → tự rơi về giọng Windows. 8 giọng chọn lọc (Mỹ: Heart, Bella, Michael, Fenrir; Anh: Emma, Isabella, George, Fable); chỉ giữ giọng tiếng Anh trong bộ cài.
**Đo thực tế (CPU máy dev, trong Electron, cả layout đóng gói):** ~0,9 giây cho một từ, ~2 giây cho câu ngắn (~0,85× thời gian thực), lần đầu +~3 giây nạp model; bộ cài tăng thêm ~20 MB.
**Hệ quả / rủi ro:**

- ⚠️ `phonemizer` (npm, Apache-2.0) **đóng gói eSpeak-NG dạng WASM — eSpeak-NG là GPL-3.0**. Dự án hiện là MIT, mã nguồn mở, chưa thương mại; nhưng **trước khi phân phối thương mại phải giải quyết**: (a) chuyển eSpeak WASM thành tệp tải về khi người dùng bật giọng tự nhiên (không đóng trong bộ cài) và ghi nguồn/giấy phép GPL, hoặc (b) thay bằng bộ phiên âm khác (ví dụ G2P dựa trên CMUdict đã có trong pipeline), hoặc (c) xin ý kiến pháp lý. Xem [08 §9](08-content-sources.md).
- Kokoro huấn luyện trên dữ liệu "permissive/non-copyrighted" gồm cả giọng tổng hợp từ TTS đóng và âm thanh CC BY (Koniwa CC BY 3.0, SIWIS CC BY 4.0) → ghi công trong Cài đặt → "Giấy phép & ghi công" (đã làm).
- Giọng nói chất lượng khác nhau theo giọng (bảng đánh giá của Kokoro: Heart A, Bella A-, Emma B-, Michael C+, George C).
- Câu mới nghe lần đầu có độ trễ 1–3 giây (rồi được lưu); khi hết nội dung cố định có thể sinh sẵn audio lúc build để tức thì.

## #15 — Bài đọc, ngữ pháp, bài học nền tảng dùng chung một cơ chế "lesson" (2026-10-19) — Chấp nhận

**Bối cảnh:** Phase 2 cần bài đọc tương tác, trang ngữ pháp và thêm dạng bài tập; mỗi thứ đều là "nội dung tự soạn có giải thích + bài tập chấm tại chỗ + tiến độ + thưởng lần đầu đạt" — giống hệt bài học nền tảng đã có.
**Quyết định:** Mở rộng thay vì viết dịch vụ mới: `LessonLibrary` nhận schema theo loại (`ReadingUnitFileSchema`, `GrammarUnitFileSchema`), `LessonService` được tạo ba bản (`lessons`, `grammar`, `readings`), các kênh `lesson:*` nhận thêm `kind`, `LessonsPage.vue` nhận prop `kind`. Thêm block `passage` (đoạn văn tương tác) và hai dạng bài tập `tf`, `picture` vào schema bài học. Tiến độ dùng chung bảng `lesson_progress` (id không trùng giữa các loại — có test) nên không cần migration. Mẫu câu giao tiếp và ngân hàng placement là thư viện riêng vì không có bài tập/tiến độ.
**Lý do:** Ít code mới, giao diện và thưởng nhất quán, thêm loại nội dung sau này chỉ cần thêm thư mục + schema.
**Hệ quả:** "Số bài đã học" (thành tựu, thống kê) đếm cả bài đọc và ngữ pháp. Thưởng XP bài đọc/ngữ pháp bằng bài học (15 XP, 5 xu, +5 nếu 100%).

## #16 — Thưởng khi mở khoá thành tựu (2026-10-19) — Chấp nhận

**Quyết định:** `AchievementService` tính thành tựu từ thống kê (không bảng riêng) và ghi sổ XP `reason = achievement.unlocked`, `refId = <id thành tựu>` để mỗi hồ sơ chỉ nhận một lần; thưởng theo hạng (đồng 20 XP/5 xu … kim cương 300/60). Lần đầu sau khi cập nhật sẽ thưởng bù các thành tựu đã đạt và báo gộp một thông báo ở mascot.

## #17 — Thẻ phụ tự tạo khi từ đã thuộc (2026-10-19) — Chấp nhận

**Bối cảnh:** Thẻ chỉ có một dạng (thấy từ → nhớ nghĩa) — nhận diện dễ hơn nhớ lại chủ động; schema `srs_cards.direction` đã có sẵn nhiều hướng.
**Quyết định:** Chỉ thẻ gốc `en_vi` được tạo khi lưu từ. Khi thẻ gốc vào ôn dài hạn, `SrsService.ensureSiblings` tạo `vi_en`, `audio_en`, `cloze` (đến hạn từ ngày mai), mỗi loại bật/tắt trong cài đặt; có "tạo thẻ bù" cho từ đã thuộc. Hạn mức từ mới/ngày chỉ tính thẻ gốc chưa học để thẻ phụ không bị kẹt. Mascot chỉ hỏi thẻ `en_vi`. Thẻ không dựng được nội dung (câu điền từ không còn chứa từ) tự rơi về dạng `en_vi`.
**Lý do:** Cách của Anki ("sibling mở khoá sau khi học") — không nhân đôi khối lượng ngay từ đầu, từ nào thuộc rồi mới được kiểm tra sâu hơn.
**Hệ quả:** "Tổng số thẻ" và số thẻ theo trạng thái tính cả thẻ phụ (Sổ từ vẫn hiện một dòng mỗi từ); từ hay quên cộng dồn số lần quên của mọi hướng; hoàn tác không thu hồi XP (sổ XP chỉ ghi thêm).

## #18 — Chế độ trẻ em: giao diện riêng, thẻ nghe–chạm hình, hình pixel tự vẽ, PIN phụ huynh (2026-10-19) — Chấp nhận

**Bối cảnh:** Trẻ chưa biết đọc không dùng được giao diện chữ (thanh bên, thẻ lật tự chấm 4 mức, đoạn giải thích tiếng Việt); emoji hệ thống khác nhau giữa các máy và khó nhận ra khi nhỏ.
**Quyết định:**

- Hồ sơ `isChild` hiển thị `KidsApp` thay cho giao diện người lớn; mọi tương tác là chạm vào hình lớn, có đọc to bằng TTS. Phụ huynh vào khu vực người lớn qua ổ khoá + PIN 4 số (khoá chặn bấm nhầm, không phải bảo mật cao).
- Thẻ của trẻ là hướng `audio_picture` (đã dành sẵn trong schema), `content_id = 'pic:<hình>'` để không phụ thuộc gói từ điển; vẫn dùng FSRS: số lần thử (1/2/0) quy ra Được-Dễ / Khó / Quên, bé chỉ thấy cười hoặc thử lại. Thẻ trẻ và thẻ người lớn tách theo hướng (`REVIEW_DIRECTIONS` cho người lớn).
- **Hình pixel tự vẽ bằng code** (`src/shared/pictures.ts`, 60 hình): vẽ theo toạ độ 32×32 nhưng dựng trên lưới 64×64 ô (`Grid` có `scale`) rồi tự đổ sáng/tối và viền, vẽ SVG không làm mờ; nội dung cũ dùng emoji tự đổi sang hình pixel qua `PicText`. Không cần ghi công và không vướng bản quyền (các bộ Twemoji/OpenMoji/Fluent… đã cân nhắc, không chọn).
- Giới hạn thời gian là **theo ngày** (`kids.dailyMinutes`, mặc định 15 phút; 0 = tắt), đếm ở main từ báo cáo định kỳ của giao diện; hết giờ hiện màn hình nghỉ ngơi, phụ huynh nhập PIN để gia hạn 10 phút. Thêm bảng `usage_days` (migration `0005`).
- Phần thưởng cho bé là sticker (album) và đồ ăn cho thú cưng (tối đa 8 quà/ngày), không hiện số XP.
  **Hệ quả:** Quên PIN chưa có cách đặt lại trong app. Âm đọc đơn lẻ của TTS (ví dụ "buh", "kuh") còn thô vì model giọng đọc không được huấn luyện cho âm đơn — cần audio thật sau này. Chưa có picture book, tập viết, nói lặp lại.

## #19 — Rating Elo theo kỹ năng và bài kiểm tra lên cấp (2026-10-20) — Chấp nhận

**Bối cảnh:** Level chung (A2.1...) không nói được người học yếu/mạnh ở đâu; placement chỉ chạy một lần.
**Quyết định:** 4 kỹ năng (từ vựng, ngữ pháp, đọc, nghe). Mỗi dạng bài của bài học/luyện tập được gán một kỹ năng (`shared/progress.ts`), mỗi lần làm bài ghi vào `exercise_stats` (độ chính xác theo ngày/dạng bài/kỹ năng) và cập nhật Elo (`skill_ratings`, độ khó = level của bài, K = 24 rồi 12 sau 30 câu, chia căn bậc hai số câu của một loạt). Rating khởi đầu lấy từ trình độ theo kỹ năng của bài kiểm tra đầu vào. Khi rating vượt level hiện tại ≥ 1 bậc (đủ ≥ 20 câu) Thống kê gợi ý làm **bài kiểm tra lên cấp**: 10 câu không thích nghi ở bậc kế tiếp, đạt ≥ 80% thì lên một bậc (lần đầu qua mỗi bậc thưởng 60 XP + 30 xu).
**Hệ quả:** Elo chỉ phản ánh bài tập có chấm (không tính thẻ SRS, vốn đo trí nhớ). Ngân hàng câu placement/checkpoint còn mỏng ở các bậc cao (cần soạn thêm).

## #20 — Thú cưng tiến hoá bằng sheet sinh từ code (2026-10-20) — Chấp nhận

**Quyết định:** `PetStage` (egg/baby/teen/adult/legend, theo level thú cưng) mỗi giai đoạn có sheet và phụ kiện riêng, cùng bố cục frame và `sheet.json`; `make-placeholder.mjs` sinh đủ cả 5 giai đoạn (kích thước thân, tai, bảng màu, nét trang trí). Mascot đổi sheet + phụ kiện khi đổi giai đoạn và nói một câu ăn mừng. Sheet baby giữ nguyên từng pixel so với bản cũ.
**Hệ quả:** Vẫn là sprite tạm — khi có art thật chỉ cần thay thư mục từng giai đoạn.

## #21 — Cập nhật tự động chỉ khi người dùng đồng ý, sao lưu DB trước khi migrate (2026-10-20) — Chấp nhận

**Quyết định:** `UpdateManager` bao `electron-updater` với `autoDownload = false`, `autoInstallOnAppQuit = false`; kiểm tra nền (tắt được), tải khi bấm nút, cài khi khởi động lại. Nguồn: GitHub Releases (`Congminh0707/english-assistant`). `openUserDb` sao lưu `user.db` trước khi chạy migration mới (giữ 3 bản).
**Lý do:** App chạy nền cạnh công việc của người dùng, không được tự đổi phiên bản sau lưng họ; cập nhật là lúc rủi ro nhất cho dữ liệu học nên cần bản sao lưu.
**Hệ quả:** Chưa ký số nên SmartScreen cảnh báo; đã thử cập nhật thật v1.0.0 → v1.0.1 (OK, 2026-10-21).

## #22 — Bài nghe dựa trên TTS, chưa sinh sẵn audio (2026-10-20) — Chấp nhận

**Bối cảnh:** Trình nghe cần phát từng câu, chỉnh tốc độ, lặp A–B; sinh sẵn audio lúc build (WAV 24 kHz) làm bộ cài phình (~50 KB/giây, 30 bài ≈ vài chục MB) và cần bộ nén (Opus) chưa có trong chuỗi công cụ.
**Quyết định:** Phát bằng TTS ngay trong app (giọng Windows hoặc Kokoro, có bộ nhớ đệm trên đĩa và tạo trước ở nền); người nói A/B dùng hai giọng Mỹ/Anh. Việc sinh sẵn audio lúc build để sau, gắn với chuyện chốt dung lượng và bộ mã hoá.
**Hệ quả:** Lần đầu nghe một câu bằng Kokoro có độ trễ 1–3 giây (rồi được nhớ); âm đơn lẻ cho phonics ("buh", "kuh") vẫn thô vì model không huấn luyện cho âm đơn.

## #26 — Âm thanh bài nghe tạo sẵn là gói tải thêm (2026-10-21) — Chấp nhận

**Bối cảnh:** Decision #22 hoãn việc tạo sẵn audio vì WAV làm bộ cài phình. Người dùng muốn có âm thanh tạo sẵn nhưng không nhét vào bộ cài.
**Quyết định:** Tạo sẵn bằng Kokoro rồi nén **MP3 mono 40 kbps** (`scripts/audio/build-listening-audio.mjs`; ~650 đoạn = 173 câu × giọng Mỹ/Anh × 4 tốc độ, ~10 MB) và phát hành thành gói `.zip` trên GitHub Release (tag `listening-audio-<ver>`, pre-release). App **không** đóng gói gói này: người dùng tải trong Cài đặt hoặc từ thanh mời ở trang Nghe (`AudioPackManager` tải + kiểm tra sha256 + giải nén; `AudioPackService`; kênh `audio:*`). `useTts` thử clip có sẵn trước (khoá = giọng Mỹ/Anh + tốc độ + câu, `shared/audioPack.ts`), không có thì dùng giọng tự nhiên rồi giọng Windows. Giọng trong gói cố định (`af_heart`/`bf_emma` = mặc định cài đặt).
**Hệ quả:** Có gói thì bài nghe phát tức thì bằng giọng tự nhiên mà không cần model giọng ~92 MB; câu không có trong gói (hoặc tốc độ khác) vẫn rơi về TTS. Bộ mã hoá MP3 `@breezystack/lamejs` (LGPL-3.0) chỉ là devDependency dùng lúc build, không vào app. Đổi nội dung bài nghe → build lại gói + tăng version trong `packSpec.ts`.

## #23 — Nhiều nhân vật thú cưng, đều là thiết kế gốc (2026-10-20) — Chấp nhận

**Bối cảnh:** Người dùng muốn thêm 3–4 thú cưng (có nhắc Spider-Man) kèm tiến hoá và vật phẩm cửa hàng.
**Quyết định:** 4 nhân vật mới tự thiết kế (Webby nhện hero, Draco rồng, Robo, Kitsu cáo), mỗi con 5 giai đoạn. **Không dùng nhân vật/biểu tượng có bản quyền** (quy tắc AGENTS.md về nội dung): Webby chỉ gợi ý tưởng "anh hùng mặt nạ nhện" với màu, hoạ tiết và tên riêng. Nhân vật mua bằng xu như vật phẩm (`char:<id>` trong `inventory`) nên không cần migration; level/XP thuộc về hồ sơ, đổi nhân vật không mất tiến độ.
**Hệ quả:** Sprite vẫn là placeholder sinh bằng code (~1.5 MB cho 5 nhân vật × 5 giai đoạn × 12 sheet); thay bằng art thật chỉ cần giữ tên file/khung. Chưa có câu thoại riêng từng nhân vật.

## #24 — Sprite 96×96 vẽ bằng SDF + đổ bóng, thay khung 48 (2026-10-20) — Chấp nhận

**Bối cảnh:** Sprite 48×48 (hình elip phẳng, mặt vài pixel) bị đánh giá chưa đẹp; cần chi tiết gấp 3–4 lần và nhiều hoạt ảnh hơn.
**Quyết định:** Khung 96×96 (gấp 4 số pixel), vẽ bằng code: hình khối SDF + đổ bóng 5 tông (sáng ấm → tối lạnh) + dither Bayer + viền theo màu từng bộ phận; mặt có mắt kèm ánh sáng, má hồng, mũi/miệng theo cảm xúc; tay/chân/đuôi/cánh có hoạt ảnh; 20 hoạt ảnh/186 frame. Kích thước hiển thị vẫn tính theo khung 48 (`mascot.scale` × 48 px) nên `SpriteAnimator` thu 96→48/96/144 (làm mịn khi tỉ lệ lẻ). Phụ kiện có lớp sau lưng (`accb-*`) để áo choàng/cánh nằm sau thân.
**Hệ quả:** Bộ sheet ~16 MB trong repo/bộ cài (25 bộ × 12 phụ kiện); sinh lại mất ~80 giây. Vẫn là art sinh bằng code — họa sĩ thật thay được bằng cách giữ tên file/hoạt ảnh/khung.

## #25 — Nói: Whisper base.en offline; wav2vec2 là tuỳ chọn tải thêm (2026-10-21) — Chấp nhận

**Bối cảnh:** Phase 3 cần nhận dạng giọng nói để chấm bài nói; Web Speech API không chạy trong Electron.
**Quyết định:** Dùng **Whisper base.en** (ONNX q8 của Xenova, ~80 MB) qua transformers.js trong utilityProcess riêng, theo đúng khuôn của giọng đọc/dịch (`ModelManager` + `ModelInstaller` + `WorkerProcess`); chấm cấp 1–2 bằng so khớp từ + mốc thời gian. Nhận dạng âm vị (wav2vec2, cấp 3) là **tuỳ chọn người dùng tự tải thêm** — hiện chỉ có khung vì chưa có ONNX đáng tin; ý định dài hạn có thể là gói trả phí nhưng **chưa khoá gì**.
**Lý do:** Whisper tái dùng thư viện đã có (không thêm dependency), chạy đủ nhanh trên CPU (~1 s/câu); chấm âm vị cần model riêng nặng và cần chuyển đổi/host ONNX nên làm sau.
**Hệ quả:** Whisper hay "tự sửa" câu nói sai nên điểm chỉ mang tính tham khảo (có ghi trên giao diện); chưa chỉ ra được _âm_ nào sai.

## #26 — Chấm phát âm theo âm vị bằng wav2vec2 ONNX int8, tải tuỳ chọn (2026-10-21) — Chấp nhận

**Bối cảnh:** Người dùng muốn luyện phát âm theo từng âm cho bảng chữ cái/ngữ âm; Whisper chỉ cho biết từ đúng hay sai.
**Quyết định:** Dùng model phoneme CTC `wav2vec2-lv-60-espeak-cv-ft` (Apache-2.0), bản ONNX int8 (355 MB) đã có người chuyển đổi và công bố quy trình + sha256 (`duyentq/sonari-wav2vec2-phoneme-int8`), ghim commit và băm file; tải khi người dùng chọn. Chạy bằng `onnxruntime-node` + phonemizer (espeak) trong utilityProcess riêng; so khớp âm vị ở `shared/phonemes.ts`. Thêm `onnxruntime-node`, `phonemizer` làm dependency trực tiếp (cùng phiên bản đã có sẵn gián tiếp).
**Lý do:** Không cần tự chuyển đổi model (không có PyTorch trong môi trường); bảng âm của model chính là espeak IPA nên khớp trực tiếp với phonemizer; tốc độ ~100–150 ms.
**Rủi ro/hệ quả:** Phụ thuộc repo HF bên thứ ba (nên cân nhắc mirror lên release của dự án nếu repo biến mất); kém ổn định với từ đơn rất ngắn; ngưỡng điểm chưa hiệu chỉnh với giọng người Việt; eSpeak-NG GPL-3.0 (như #14). Ý định dài hạn có thể là gói trả phí, hiện chưa khoá gì.

## #30 — Không dùng ảnh thật cho hình từ vựng trẻ em (2026-10-23) — Chấp nhận

**Bối cảnh:** Đã thử thay 60 hình pixel của chế độ trẻ em bằng ảnh thật (Wikimedia Commons + Openverse, CC0/PD/CC BY, ưu tiên bối cảnh Việt Nam; 59/60 từ có ảnh).
**Quyết định:** Huỷ — giữ hình pixel tự vẽ bằng code (license `proprietary-own`, không cần ghi công, nhẹ, đồng nhất phong cách). Đã gỡ `KidPicture`, thư mục `kids/photos`, `PhotoCredits`, `scripts/images/`, mục docs/08 §8b.
**Đã cân nhắc:** Google Images (không xác minh license), Flickr API, Pexels/Pixabay/Unsplash (license riêng), minh hoạ phẳng Twemoji/OpenMoji/OpenClipart.
**Hệ quả:** Nếu muốn lại ảnh thật: cần ghi công từng ảnh CC BY và nguồn trong docs/08; lịch sử trong git (chưa commit) không còn — phải làm lại.

## #28 — Giao diện cửa sổ Học tập chuyển sang phong cách phẳng hiện đại (2026-10-23) — Chấp nhận

**Bối cảnh:** Giao diện pixel (viền đen 2px, bóng bậc thang, emoji làm icon) bị đánh giá xấu, nút/chữ không đồng đều; thẻ Cửa hàng/Thú cưng lệch hàng; thanh nhiệm vụ "ôn hết thẻ đến hạn" tụt về 0 sau khi đã xong.
**Quyết định:** Thêm thang token (bán kính, bóng, khoảng cách, cỡ chữ), stylesheet dùng chung `shared/styles/ui.css` (`.btn/.card/.chip`) chỉ áp trong `.study`; icon bằng `lucide-vue-next` (ISC, thêm thư viện nhỏ); `PxPanel`/`PxBar` đọc biến để popup/mascot giữ pixel. Quét tự động các `<style>` cũ (viền đậm → viền mảnh + bo góc), làm tay các trang mẫu (Trang chủ, thanh bên, Nhiệm vụ, Cửa hàng, Thú cưng, Thống kê). Sửa lỗi nhiệm vụ: `MissionService.state` giữ đủ thanh khi đã thưởng.
**Đã cân nhắc:** đổi `--c-border` toàn cục (làm vỡ popup/mascot) — chọn phạm vi `.study`; Tailwind (đã có trong stack nhưng chưa dùng ở đâu, đổi sang sẽ phải viết lại mọi component).
**Hệ quả:** Trang chưa làm tay (Ôn từ, Bài học, Luyện tập…) mới được quét tự động nên có thể còn chỗ chưa đồng đều — rà dần theo phản hồi. Popup dịch còn kiểu pixel. Ảnh thật thay pixel art cần quyết định nguồn/license riêng (docs/08) — chưa làm.

## #27 — Dịch: thêm mBART-50 làm model chất lượng cao tuỳ chọn (2026-10-22) — Chấp nhận

**Bối cảnh:** Dịch bằng phím tắt (Ctrl+C / Ctrl+Alt+T) với opus-mt-en-vi chưa chuẩn: dịch sai từ nhiều nghĩa, nuốt từ, đoạn văn kém.
**Quyết định:** Giữ opus-mt làm bản nhanh (nhỏ, ~0,4 s) và thêm **mBART-50 many-to-many** (MIT) làm bản chất lượng cao tuỳ chọn tải thêm (~890 MB (848 MiB), một model cho cả hai chiều), được ưu tiên khi đã tải. Dịch theo nhóm 2–3 câu.
**Đã cân nhắc và loại:** NLLB-200 600M (chất lượng tốt nhưng CC-BY-NC — vi phạm chính sách license), VinAI en2vi v2 (AGPL-3.0), MADLAD-400 3B (Apache nhưng ~3 GB, quá chậm cho popup), M2M100 418M (chất lượng không hơn rõ). LLM qua API (Claude) vẫn là hướng nâng cấp tiếp theo nếu cần chất lượng cao nhất.
**Hệ quả:** Chậm hơn (2–5 s/câu) và nặng RAM hơn khi bật; vẫn sai ở thành ngữ/cụm động từ; thẻ model HF không ghi license (cần xác nhận trước khi thương mại hoá).

## #34 — Dịch: NLLB-200 thay mBART-50; thêm dịch online tuỳ chọn (2026-10-29) — Chấp nhận (thay thế phần chọn model của #27)

> **Bị thay một phần bởi #65 (2026-11-12):** NLLB-200 đã bỏ (không dịch, không tải); phần dịch online còn hiệu lực.

**Bối cảnh:** mBART-50 dịch sai nặng ("Removes unused" → "Cấy loại những gì chưa được sử dụng", có khi chèn chữ Nga). Đã đo trên máy (q8): chỉnh `num_beams`/luồng không cải thiện; VinAI en2vi v2 (bản ONNX) chạy qua transformers.js bị lặp chữ; NLLB-200 600M đúng hơn rõ ("sa thải" thay vì "lao động", "Chức năng trả lại null…"), 1–4 s/câu.
**Quyết định:** (1) Model chất lượng cao = NLLB-200 distilled 600M (một model hai chiều, mã `eng_Latn`/`vie_Latn`), giữ khoá `high`. License CC-BY-NC-4.0 chấp nhận vì app miễn phí và model do người dùng tự tải, không phân phối kèm (ghi ở docs/08). (2) Thêm dịch online **tuỳ chọn, mặc định tắt**: gọi Claude qua `fetch` với API key do người dùng nhập, lưu mã hoá bằng `safeStorage`, lỗi thì rơi về model offline.
**Đã cân nhắc:** LLM nhỏ offline (Qwen/Gemma ~2 GB, chậm, thêm runtime lớn), NLLB 1.3B/MADLAD 3B (nặng, chậm), Google/DeepL không chính thức (vi phạm ToS/cần key riêng).
**Hệ quả:** Người đã tải mBART phải tải NLLB (~870 MB); thư mục mBART cũ được xoá một lần khi khởi động. Khi online bật, văn bản bôi đen được gửi tới Anthropic (cảnh báo trong Cài đặt). Thương mại hoá app phải bỏ NLLB.

## #29 — Sprite 288px là gói tải thêm, bộ cài giữ 96px (2026-10-23) — Chấp nhận

**Bối cảnh:** Chủ dự án muốn thú cưng/phụ kiện nét hơn khung 96×96. Bản mẫu Bi ở 192/288/384px cho thấy cùng thiết kế mịn hơn rõ; nhưng đo thật (Bi trưởng thành): thư mục sprite 0,8 MB (96px) → 3,8 MB (288px PNG, 4,6×), toàn bộ đo thật 94 MB PNG → **57,2 MB** gói zip (WebP lossless) so với 22 MB hiện nay.
**Quyết định:** Giữ sprite 96px trong bộ cài; làm sprite **288px (3×)** thành gói tải thêm (WebP lossless trong zip), tải khi người dùng đồng ý, cùng cơ chế gói âm thanh (`downloadVerified`, `ModelInstaller`, release phụ `pet-sprites-hires-<ver>`). Vẽ lại bằng cùng mã (hệ số `SPRITE_SCALE`) nên không đổi thiết kế. Renderer dùng gói khi có, rơi về 96px khi chưa cài.
**Đã cân nhắc:** nhét 288px vào bộ cài (+~60–100 MB, mọi người đều phải tải); cắt gọn lớp phụ kiện theo vùng vẽ (giảm dung lượng nhưng tăng độ phức tạp, để sau nếu cần); giao thức tuỳ chỉnh `ea-sprites://` (phải đổi CSP) — chọn data URL qua IPC vì CSP đã cho `data:`.
**Hệ quả:** Cần tải một lần (~60 MB); ảnh data URL lớn mỗi lần đổi giai đoạn (có cache theo khoá); mascot cỡ nhỏ thu 288→48–144px bằng làm mịn. Huy hiệu và vật phẩm pixel (`pictures.ts`, `badgeArt.ts` vẽ SVG 32×32) chưa nâng cấp — làm riêng.

## #35 — Mở rộng từ vựng trẻ em: thế giới từ theo chủ đề, chuỗi 5 bước, mini-game (2026-10-29) — Đề xuất (chủ dự án đã đồng ý làm giai đoạn A + B)

**Bối cảnh:** Thẻ trẻ em chỉ có `audio_picture` (≤ 6 hình mới/ngày) và 4 hoạt động chữ/âm; số từ bị giới hạn bởi số hình pixel vẽ tay, mỗi từ chỉ được dạy một cách, bé không có bản đồ tiến độ, phụ huynh chưa có việc làm cùng bé.
**Quyết định:** Tổ chức từ thành ~25 chủ đề (~250–300 từ) trên một bản đồ; mỗi từ đi qua 5 bước (làm quen → chạm hình → chơi → nói theo → dùng trong câu); thêm mini-game dùng chung bộ từ (memory, bóng bay, Simon says, phân loại); sau đó dùng hoạt ảnh mascot dạy động từ/tính từ và cho bé "dạy" thú cưng; phân tầng 3–4 / 5–6 / 7–8 tuổi; gói phụ huynh. Chi tiết và thứ tự: [14 — Phase 2b](14-roadmap.md#phase-2b--mở-rộng-từ-vựng-trẻ-em-đề-xuất-2026-10-29).
**Bản đồ thế giới (chốt 2026-10-29):** 3 tầng — tỉnh/thành Việt Nam (bắt đầu, ~8–10 nơi) → quốc gia (vài nước) → Trái Đất (cấp cao nhất, ôn tổng hợp). Bé đi dần từ nhỏ ra lớn, thú cưng di chuyển trên bản đồ. "Ngang nhau" = cùng độ khó và cùng số từ trong một tầng (lấy từ kho từ chung theo bậc), khác chủ điểm/bản sắc từng nơi. Mở tầng sau khi xong đủ N trên M nơi (không bắt học hết). Bản đầu: Việt Nam + vài nước + Trái Đất; mở rộng thêm tỉnh/nước sau bằng cách thêm "khuôn" cùng cấp. Bản đồ cách điệu, không vẽ biên giới/chủ quyền.
**Giữ nguyên:** hình pixel tự vẽ (#30), không chấm khắt khe/không AI hội thoại tự do với trẻ, lọc từ nhạy cảm, nội dung tự soạn có `source.license`, bé không thấy điểm FSRS.
**Phương án đã cân nhắc:** chỉ thêm hình cho `audio_picture` (không giải quyết việc mỗi từ chỉ một cách học); ảnh thật (đã huỷ, #30).
**Hệ quả:** nội dung cần người thật duyệt (cờ `reviewed` từng nơi); thiết kế chi tiết giai đoạn A ở [19](19-kids-world.md) (2026-10-29, sửa lần 1 cùng ngày): mỗi nơi là một chủ điểm có công trình nổi bật vẽ pixel (thay cho "~25 chủ đề"), tầng 1 = 12 nơi × 10 từ = 120 từ, luật mở tầng viết dạng tỉ lệ 75 % (= 6/8 đã chốt), tận dụng hình có sẵn (pixel + Twemoji; số hình thiếu do validator liệt kê, thay cho ước "~200 hình"), **không cần migration** (mức nhớ suy từ `srs_cards`, tiến độ ở `lesson_progress`, vị trí thú cưng ở `settings`), kênh IPC mới; bản đồ 3D + gói tải thêm ở #36; cập nhật docs/07 §9, docs/10, docs/03, docs/17 khi code.

## #36 — Bản đồ thế giới của bé: 3D bằng three.js, tài nguyên trong gói tải thêm, bản 2D dự phòng (2026-10-29) — Đề xuất

**Bối cảnh:** Chủ dự án muốn bản đồ có độ chi tiết cao, sống động (tham khảo grandvalley.pages.dev — diorama 3D có tàu, sông, mây, ngày–đêm, thời tiết), mỗi nơi có công trình nổi bật; đồng thời không muốn bộ cài nặng thêm.
**Quyết định:**

- Bản đồ 3D dùng **three.js** (MIT), đóng gói cùng renderer, **nạp lười** (dynamic import) chỉ khi mở bản đồ bé; không đổi CSP (tài nguyên đọc ở main → IPC `ArrayBuffer`, texture dựng bằng `DataTexture`/`CanvasTexture`, như #29). Không tắt tăng tốc phần cứng (app hiện không tắt).
- Tài nguyên 3D + âm thanh nền nằm trong gói **`kids-world`** tải thêm (mẫu gói sprite 288px: `packSpec` size + sha256, release phụ); tải ở bước tạo hồ sơ trẻ em / Cài đặt / nhắc trong khu phụ huynh — bé không tự kích hoạt tải; không tải trong bộ cài NSIS.
- **Bản đồ 2D** (SVG + công trình pixel 2D, đi kèm app) luôn có và đủ chức năng: dùng khi chưa tải gói, không có WebGL, fps thấp hoặc phụ huynh chọn bản nhẹ.
- Làm **spike** (1 cảnh, 2–3 nơi) đo fps trên GPU tích hợp đời cũ, RAM, dung lượng gói trước khi làm đủ.
- **Kiểu vẽ: voxel** (chủ dự án chốt 2026-10-29): công trình, nhà, cây, người, xe và cả địa hình dựng bằng khối lập phương, xoay nhìn mọi phía. Mô hình là file TS thuần dữ liệu (`src/shared/voxels/`, hàm tiện ích `voxelGrid.ts`, vẽ bằng code như `pixelGrid.ts`); lúc build: greedy meshing → hình học màu theo đỉnh trong gói `kids-world`, và **chiếu isometric ra hình pixel 2D** đi kèm app cho bản đồ 2D + sticker — một nguồn, không vẽ hai lần.

**Phương án đã cân nhắc:** sprite pixel 2D đặt trong cảnh 3D kiểu "HD-2D" (một bản vẽ, nhẹ hơn, nhưng góc nhìn bị giới hạn — không chọn); PixiJS 2.5D (nhẹ hơn nhưng khó có chiều sâu/ánh sáng/camera bay như tham khảo); CSS 3D transform (không đủ cho địa hình/nước/cây dày); Babylon.js (nặng hơn, không cần tính năng game engine); đóng tài nguyên vào bộ cài (bộ cài nặng thêm cho cả người lớn không dùng).
**Hệ quả:** thêm thư viện three.js (~vài trăm KB, chỉ trong chunk bản đồ bé) → ghi [02](02-tech-stack.md); thêm quy trình build/đăng gói ở [15](15-packaging-and-release.md), dung lượng ở [17](17-metrics.md) (đo khi build); công vẽ voxel (địa hình, 12 công trình, cây/nước/người/xe, hiệu ứng) là phần tốn nhất của Phase 2b — làm theo đợt; ngân sách hiệu năng theo [03 §8](03-architecture.md#8-hiệu-năng--ngân-sách-tài-nguyên) (render theo yêu cầu, dừng khi ẩn, giải phóng khi rời bản đồ).


## #37 — Tầng Việt Nam vẽ theo bản đồ Việt Nam thật (giản lược), có Hoàng Sa và Trường Sa; đi lại bằng xe/thuyền/máy bay (2026-10-30) — Chấp nhận (thay phần "bản đồ cách điệu, không dựng hình lãnh thổ" của #35/#36 cho tầng 1)

**Bối cảnh:** Màn game toàn màn hình (docs/19 §5.4) ban đầu dùng dải đất cách điệu. Chủ dự án yêu cầu các nơi nằm đúng vị trí trên bản đồ Việt Nam, "có thể không chi tiết 100 % nhưng phải thể hiện được đó là bản đồ Việt Nam"; đường đi bám theo đất liền; đi ô tô trên đất, đi xa thì bay, ra biển thì đi thuyền.
**Quyết định:**
- Hình chữ S tự vẽ giản lược (src/shared/vnMap.ts, toạ độ kinh/vĩ độ, ~100 điểm bờ + đảo Phú Quốc, đảo nhỏ, sông Hồng/Mê Kông, vùng núi), chiếu phẳng đều (projectVn). **Luôn vẽ quần đảo Hoàng Sa và Trường Sa** kèm nhãn "(Việt Nam)" và nhãn "Biển Đông". **Không vẽ nước láng giềng và đường biên giới đất liền** (đất ngoài Việt Nam để biển trống) — tránh tranh chấp vẽ sai biên.
- Mỗi nơi có geo (vĩ/kinh độ thật) + ia (các điểm đường đi qua từ nơi trước, đại khái theo QL1/đường thật) + erry (đoạn cuối đi biển). Bệ công trình dời vừa đủ để không đè và ưu tiên giữ trên đất (separatePlaces(…, onLand)); test bắt buộc mọi đoạn đường bộ nằm trên đất (lệch ≤ ~0,1 độ).
- Đi lại: ô tô trên đất, thuyền khi đường ở ngoài biển (đường bộ dừng ở bờ, có bến gỗ), máy bay khi quãng đường bộ > `FLY_MIN` (bay thẳng, có độ cao + bóng). Mỗi xe đi đều tốc độ riêng.
**Phương án đã cân nhắc:** dùng dữ liệu bản đồ có sẵn (Natural Earth — public domain, nhưng đường biên/chủ quyền theo chuẩn quốc tế, có thể không thể hiện Hoàng Sa/Trường Sa đúng quan điểm Việt Nam) — không chọn; dải đất cách điệu — chủ dự án không chọn.
**Hệ quả:** hình bản đồ và vị trí các nơi cần người thật duyệt (địa lý, chủ quyền) cùng cờ `reviewed`; tầng 2/3 (quốc gia, Trái Đất) vẫn cách điệu, không vẽ biên giới.

## #38 — Tầng 2–3 của bản đồ bé dùng hết 63 hình còn lại; 3D bắt đầu bằng công trình xoay được (2026-10-30) — Chấp nhận
**Bối cảnh:** sau tầng 1 (120 từ) chỉ còn 63 hình từ chưa dùng (183 tổng), mà thiết kế gốc cần 8×12 + 4×12 = 144 từ cho tầng 2–3.
**Quyết định:** không vẽ thêm hàng chục hình vector; hạ `wordsPerPlace` còn **7** cho cả hai tầng: tầng 2 `world` = 6 nước (Nhật, Trung Quốc, Úc, Kê-ni-a, Pháp, Hoa Kỳ) × 7 = 42 từ, tầng 3 `earth` = 3 vùng (Hành tinh hoang dã, Băng giá & bầu trời, Đồ vật thông minh) × 7 = 21 từ; `wordRange` đổi thành [30, 120] và [15, 60]. Luật mở tầng (75 % nơi + 60 % từ ≥ mầm) giữ nguyên (tầng 2 cần 9/12 nơi VN). Muốn thêm nơi/từ về sau thì vẽ thêm hình trước rồi thêm file `places/*.json`.
**3D:** cài `three` (0.186) và làm **bước nhỏ trước**: thẻ "Bắt đầu" của mỗi nơi có công trình voxel xoay được (kéo để xoay, tự xoay chậm), dựng thẳng từ lưới voxel bằng `meshVoxels` — không cần gói tải thêm vì công trình chỉ vài nghìn khối. Bản đồ 3D đầy đủ + gói `kids-world` (#36) **chưa làm**, vẫn là phần còn lại của bước 5–6 docs/19.
**Hệ quả:** nội dung tầng 2–3 do AI soạn, `reviewed: false` như tầng 1 — cần người duyệt (đặc biệt cờ/địa danh/món ăn từng nước) trước khi phát hành.

## #39 — Bỏ hẳn phong cách pixel trong thiết kế lại giao diện (2026-10-30) — Đề xuất

**Bối cảnh:** Chủ dự án đã chuyển giao diện sang hiện đại thay cho pixel; prompt Claude Design đầu tiên ([20](20-claude-design-prompt.md)) vẫn giữ pixel cho nhân vật nên ra bản thiết kế lai pixel.
**Quyết định:** Bản thiết kế lại **không dùng pixel ở đâu cả** (chữ, viền, icon, nhân vật). Nhân vật/vật phẩm/huy hiệu sẽ được vẽ lại bằng vector hiện đại. Sprite pixel hiện có (docs/05) chỉ là hiện trạng, sẽ thay khi có art mới. Chưa đổi code; khi áp thiết kế vào code phải sửa docs/12, 18, 05 trước.

**Cập nhật #39 (2026-10-30):** Kitsu và Robo đã được duyệt; Webby bỏ dạng người, chuyển sang **nhện công** (peacock spider) xoè quạt rồi thoát xác; Draco vẽ lại tròn dễ thương, cấp cuối cánh vàng khổng lồ kiểu rồng phương Tây; Bi tiến hoá "wow" (cánh lá → cánh hoa → cánh cầu vồng + mandala). Chi tiết [21 §4](21-redesign-v2.md).

## #40 — KidsWorld v3: hướng hình ảnh và thư viện (2026-10-31) — Đề xuất

**Bối cảnh:** chủ dự án muốn làm đẹp lại toàn bộ KidsWorld (3D + 2D), được dùng thư viện miễn phí.
**Đề xuất:** giữ three.js, thêm hậu kỳ có sẵn trong `three/examples` (GTAO, bloom) theo mức chất lượng; tài nguyên phụ CC0 dạng GLB không nén, tô lại theo bảng màu; công trình nổi tiếng tiếp tục tự dựng; bản 2D là nền nướng từ cảnh 3D trên canvas thường.
**Không chọn:** Draco/meshopt (cần wasm, phải nới CSP); GSAP (điều kiện khi sản phẩm thu phí); PixiJS (Canvas còn thử nghiệm, chưa cần).
**Chi tiết:** [21 §10](21-redesign-v2.md). Chờ duyệt lát mẫu và đo fps trên máy thật.

## #41 — Chốt thiết kế v2 "Làng chữ" (2026-10-31) — Đã quyết định

**Bối cảnh:** giao diện cũ theo lối mòn, pixel không còn hợp; chủ dự án thiết kế lại toàn app trên canvas.
**Quyết định:** dùng hướng "Làng chữ": app là ngôi làng Việt Nam vẽ phẳng, bỏ pixel hoàn toàn, thú cưng chibi, Lupo (Ngân Lang) thay Webby. Kids World: bản đồ 2D kiểu Làng chữ, công trình 3D trên bệ tròn, cảnh chi tiết cho từng nơi lấy Hội An làm chuẩn. Tầng 2 dùng máy bay thay chim hạc. Tầng 3 là quả địa cầu quay, 7 châu lục, địa điểm là kỳ quan thế giới.
**Thay thế:** hướng Cozy Paper Farm trong [21](21-redesign-v2.md), phần nhện của #39. Hướng hình ảnh của #40 đổi theo quyết định này; lựa chọn thư viện ở #40 giữ nguyên.
**Hệ quả:** phải vẽ lại mascot, đổi `tokens`, viết lại `ui:audit`, soạn lại nội dung tầng 3 (`e-*.json`). Chi tiết: [23](23-design-v2-spec.md).

## #42 — Font đóng gói và tranh nhúng Shadow DOM (2026-10-31) — Đã quyết định

**Quyết định:** đóng gói font bằng `@fontsource` thay vì Google Fonts, để chạy offline và giữ CSP. CSP thêm `font-src 'self' data:`. Tranh Làng chữ là SVG sinh từ `scripts/design-data/export-art.py`, nhúng qua `ArtScene.vue` trong Shadow DOM để id và lớp CSS không đụng trang, nạp chậm. Nhãn địa điểm vẽ bằng HTML để đi qua i18n.
**Hệ quả:** thêm khoảng 15 MB tranh vào bộ cài, chưa tối ưu.

## #43 — Thú cưng chibi vector và Lupo thay Webby (2026-11-01) — Đã quyết định

**Quyết định:** `PetSprite` vẽ vector từ `art/pets/<id>.pet.json` (sinh bằng `export-mascot.py`), nhúng Shadow DOM như `ArtScene`. Giai đoạn baby/teen/adult/legend dùng chung một hình, khác tỉ lệ và màu bằng CSS (Kitsu thêm số đuôi), trứng lấy từ bảng `Char*`; thiết kế chỉ vẽ dáng đầy đủ nên không có hình riêng từng giai đoạn. Lupo thay Webby: id `webster` đổi thành `lupo`, migration `0007_webby_to_lupo` chuyển hồ sơ đang dùng hoặc sở hữu Webby (không sửa migration cũ).
**Hệ quả:** cửa sổ mascot (desktop) vẫn dùng sprite pixel; thư mục sprite `webster` chỉ đổi tên thành `lupo` để test còn qua, vẫn là hình nhện cũ cho tới khi mascot chuyển sang vector.

## #44 — Thẻ từ SVG của thiết kế v2 (2026-11-01) — Đã quyết định

**Quyết định:** 183 thẻ từ là SVG sinh từ `review/gen_cards.py` bằng `scripts/design-data/export-cards.py` vào `src/renderer/shared/art/cards/<id hình>.svg` (khoảng 323 KB), giữ nguyên id hình. `PixelPicture` ưu tiên thẻ này, rồi mới tới hình canvas, PNG, Twemoji, pixel cũ (còn làm dự phòng cho id ngoài 183 từ, chưa xoá).
**Hệ quả:** test `art/cards.test.ts` bắt buộc mọi từ trong `content/curated/kids/world/places` có thẻ.

## #45 — Gỡ sprite pixel và gói sprite 288px (2026-11-01) — Đã quyết định

**Bối cảnh:** thiết kế v2 bỏ pixel ([#41](#41--chốt-thiết-kế-v2-làng-chữ-2026-10-31--đã-quyết-định)); cửa sổ mascot đã chuyển sang `PetSprite` vector nên gói 288px không còn người dùng.
**Quyết định:** xoá sprite sheet (`mascot/assets/characters`, ~24 MB), `SpriteAnimator`, `hires.ts`, `SpritePackManager/Service`, `packSpec`, kênh `sprites:*`, `SpritePackPanel`, i18n `spritePack`, script sinh sprite (giữ `scripts/sprites/make-icon.mjs` cho icon app). `MascotBrain` giữ nguyên, chỉ đổi cơ thể thành `PoseAnimator` (trạng thái → dáng vector). Người đã tải gói: khi khởi động app xoá thư mục `userData/sprite-packs/`, không cần migration vì không có dữ liệu trong DB; cài đặt `mascot.scale` giữ nguyên ý nghĩa (khung = 48 × scale × 1,5 px).
**Hệ quả:** mất hoạt ảnh `quirk_*`/`click_*` riêng từng nhân vật; vùng bấm của mascot là elip xấp xỉ. Release GitHub `pet-sprites-hires-*` không còn dùng.

## #46 — Cảnh 6 nước tầng 2 dùng tranh ChatGPT Image (2026-11-02) — Đã quyết định

**Bối cảnh:** tranh SVG vẽ tay của 6 nước (Nhật, Trung Quốc, Úc, Kê-ni-a, Pháp, Hoa Kỳ) bị chê lỗi công trình, thú xấu, cảnh vật sai thực tế.
**Quyết định:** dùng 6 tranh 16:9 do chủ dự án tạo bằng ChatGPT Image (WebP q80, nhúng base64 trong `src/renderer/shared/art/scenes/kids-p<nước>.art.html`, ~0,45–0,63 MB mỗi tranh). Toạ độ biển chạm ở `game/placeArtPhoto.ts`, ghi đè `placeArt.generated.ts`. Ngoại lệ của quy tắc "tranh là vector" ([18](18-ui-rules.md)) chỉ cho 6 cảnh này. Bước sau: nền trống + sprite 4 khung để làm động.
**Hệ quả:** `export-art.py` / `gen_places_<nước>.py` không còn sinh 6 tranh này (chạy lại sẽ ghi đè mất). Nguồn gốc ảnh: ChatGPT Image, chủ dự án tự kiểm điều khoản dùng thương mại trước khi phát hành. Từ học Trung Quốc (tiger, deer, fox, wolf, bear) chưa khớp tranh.

## #47 — Thẻ từ dùng ảnh ChatGPT Image, bỏ vẽ SVG tay (2026-11-03) — Đã quyết định

**Bối cảnh:** thẻ SVG vẽ bằng toạ độ (`gen_cards.py`, rồi hướng chibi giống mascot) nhiều vòng vẫn bị chê: hình khối chung chung, con vật xấu ([#44](#44--thẻ-từ-svg-của-thiết-kế-v2-2026-11-01--đã-quyết-định)). Chủ dự án thử ChatGPT Image với phong cách nét bút mực + màu bột (gouache) và duyệt.
**Quyết định:** 13 batch sprite sheet (lưới 4×4, nền trong suốt) tạo bằng ChatGPT Image, cắt từng vật bằng `scripts/design-data/cut-cards.py` thành `art/cards/<id>.svg` chứa ảnh WebP 256 px nhúng base64 (≈ 22 KB/thẻ, 188 thẻ ≈ 4,1 MB). `PictureImage.vue` và `cards.test.ts` không đổi. Dừng việc vẽ lại thẻ bằng SVG/chibi; thẻ mới làm theo cùng quy trình ([24](24-card-art-prompts.md), [25](25-card-batch-prompts.md)). Giống [#46](#46--cảnh-6-nước-tầng-2-dùng-tranh-chatgpt-image-2026-11-02--đã-quyết-định): ngoại lệ của quy tắc "tranh là vector" ([18](18-ui-rules.md)).
**Hệ quả:** `export-cards.py` / `gen_cards.py` không được chạy lại (ghi đè mất thẻ mới); dung lượng app tăng ~4 MB; chủ dự án tự kiểm điều khoản thương mại của ChatGPT Image trước khi phát hành. `umbrella` còn thẻ vector cũ.

## #48 — Cảnh 12 nơi tầng 1 làm lại bằng ChatGPT Image + vật động ngẫu nhiên (2026-11-04) — Đã quyết định

**Bối cảnh:** tranh SVG của các nơi Việt Nam (vd Hà Nội) bị chê chưa đẹp; chủ dự án muốn cùng cách 6 nước ([#46](#46--cảnh-6-nước-tầng-2-dùng-tranh-chatgpt-image-2026-11-02--đã-quyết-định)) nhưng hợp phong cách Làng chữ, mộc mạc, có hoạt ảnh. Thử 6 bản nền Hà Nội: sơn bóng, tranh dân gian (quá giấy), vector sạch (chưa mộc mạc) → chốt bản prompt chuẩn kèm ảnh Làng chữ.
**Quyết định:** mỗi nơi = một **tranh nền trống** (không người/xe/thú, không mây/chim/mặt trời: trời và thời tiết là lớp riêng) + **sprite 6 khung** cho vật đứng yên tại chỗ, prompt chuẩn ở [26](26-scene-art-prompts.md). Nhúng bằng `scripts/design-data/embed-scene.py`: nền WebP q80 trong `kids-p<nơi>.art.html`, khung WebP trong `game/sceneAnim/<nơi>/` (Vite đóng gói thành file `'self'`, CSP không đổi), vị trí/nhịp ở `game/sceneAnim/<nơi>.json`. `SceneAnim.vue` + `sceneAnim.ts` (`ActorScheduler`): vật đứng ở khung 0, thỉnh thoảng làm một lượt ping-pong; mỗi vật nghỉ 5–10 s ngẫu nhiên, hai lượt bất kỳ bắt đầu cách nhau 2–4 s, tối đa 2 vật cùng lúc, không chọn lại vật vừa chạy, ưu tiên vật chờ lâu; lá rơi liên tục, bất quy tắc. Giảm chuyển động → chỉ khung 0, không lá. Không cho người/xe đi ngang rồi nhảy về chỗ cũ. Bầu trời là lớp riêng dùng chung (`sceneAnim/sky/`: mây trôi, hạc bay, mặt trời, mặt trăng, mây mưa) theo thời tiết; thời tiết chọn ngẫu nhiên một lần khi vào nơi đó từ bản đồ (`KidsGame`), giữ nguyên khi đang ở cảnh/bài học — thay cho luật cũ "cố định theo ngày và nơi".
**Hệ quả:** chạy lại `export-art.py` sẽ ghi đè các nơi đã làm lại (như #46). `PlaceScene` đổi toạ độ biển/thú cưng theo cách tranh phủ khung (`xMidYMid slice`), không co giãn x, y riêng — áp cho mọi cảnh. Hà Nội: nền 270 KB (bản SVG cũ 544 KB) + sprite 659 KB. Nguồn ảnh ChatGPT Image: chủ dự án tự kiểm điều khoản thương mại trước khi phát hành.

## #49 — 5 game của bé vẽ lại bằng ChatGPT Image cùng style cảnh Hà Nội (2026-11-04) — Đã quyết định

**Bối cảnh:** game của bé dùng khung CSS viền đen, nền phẳng, không cùng nét với cảnh "Làng chữ" đã vẽ lại ([#48](#48--cảnh-12-nơi-tầng-1-làm-lại-bằng-chatgpt-image--vật-động-ngẫu-nhiên-2026-11-04--đã-quyết-định)).
**Quyết định:** mỗi game = một tranh nền ChatGPT Image (style Hà Nội) + sprite 6 khung (thẻ, bóng + nổ, đĩa/bát/bướm, cá + bong bóng/gợn/bắn nước, ô chữ/bút chì). Logic chơi giữ nguyên; chỉ đổi lớp hình (`GameStage.vue`, `SpriteLoop.vue`, `gameArt.ts`). Hình từ vựng bên trong vẫn là thẻ ChatGPT. Câu cá: cảnh bờ nén 28 % trên cùng, nước mặt cắt chiếm 72 % để cá bơi trong lòng ao.
**Hệ quả:** ảnh tải tay (trang ChatGPT chặn gửi ảnh sang máy), nhúng bằng `scripts/design-data/embed-kids-games.py` (bảng có nền caro giả được xoá bằng lan từ mép ô). WebP nền q80 + sprite q88, ~2 MB. Giảm chuyển động: sprite đứng khung 0.
**Cập nhật cùng ngày:** màn game phủ toàn cửa sổ (không khung viền), hình/thẻ to theo cỡ cửa sổ (`useStageScale`); chi tiết ở [27](27-kids-game-art-prompts.md#màn-game-toàn-màn-hình-2026-11-04-chủ-dự-án-yêu-cầu).

## #50 — 11 cảnh còn lại của tầng 1 dựng bằng pipeline cấu hình (2026-11-05) — Đã quyết định

**Bối cảnh:** làm tay từng cảnh như Hà Nội ([#48](#48--cảnh-12-nơi-tầng-1-làm-lại-bằng-chatgpt-image--vật-động-ngẫu-nhiên-2026-11-04--đã-quyết-định)) tốn thời gian và dễ lệch giữa các nơi.
**Quyết định:** mỗi nơi cấu hình ở `scripts/design-data/scene_cfg/<nơi>.py` (đăng ký trong `scene_config.py`), `scene_build.py <nơi>` tách nền sprite sheet và ghi bản duyệt vào `review/kids-games/out/<nơi>/`; `--embed` (chỉ sau khi chủ dự án duyệt) ghi vào app. Thêm động cơ `lane` (vật chạy ngang theo làn), sương (`gen_mist.py`, `sceneAnim/mist/`), lửa/nước rồng chỉ hiện ban đêm. Trên Windows chạy với `PYTHONIOENCODING=utf-8` (in tiếng Việt lỗi cp1252 sau khi đã ghi file).
**Hệ quả:** 11 cảnh nhúng cùng một lúc (2026-11-05), chưa chủ dự án duyệt/thử tay.

## #51 — Nhúng YouTube qua giao thức `eaplayer://` (2026-11-05) — Đã quyết định

**Bối cảnh:** cửa sổ Học tập chạy từ `file://`, YouTube từ chối phát (lỗi 153, thiếu Referer hợp lệ). Roadmap 306 cần video library ([07 §10](07-learning-modules.md), [11 §8](11-ai-and-speech.md)).
**Quyết định:** không đổi cách nạp renderer. Đăng ký giao thức `eaplayer://` (standard + secure), main phục vụ một trang máy phát nhỏ (`src/main/system/videoPlayerPage.ts`) có CSP riêng (`default-src 'none'`, script chỉ của nó + `youtube.com`, khung chỉ `youtube-nocookie.com`); cửa sổ Học tập nhúng trang này bằng iframe (`frame-src eaplayer:` trong CSP của `study/index.html`) và nói chuyện bằng `postMessage` (chỉ thời gian/trạng thái, kiểm `event.source`). Yêu cầu `…/embed/*` được gắn `Referer: https://english-assistant.app/` qua `webRequest.onBeforeSendHeaders`.
**Giữ nguyên:** `contextIsolation`, `sandbox`, `nodeIntegration: false`, chặn mở cửa sổ/điều hướng ngoài.
**Rủi ro:** lúc quyết định chưa thử phát thật trong app (môi trường dev không chạy được YouTube); nếu lỗi 153 thì thử đổi Referer hoặc `origin` trong `playerVars`. **Cập nhật 2026-11-11:** chủ dự án đã thử phát thật trong app, video chạy được.
**Hệ quả:** mốc dừng theo giây cần transcript có thời gian thật; hiện mỗi video chỉ có 1 câu ở cuối (`at: "end"`). Kết quả lưu ở `exam_attempts` với `exam = 'video'`.

## #52 — Bản thu thật VOA đi chung gói `listening-audio` (2026-11-06) — Đã quyết định

- **Bối cảnh**: bài nghe chỉ có TTS; chủ dự án muốn giọng người thật. VOA Learning English là public domain (trừ tin AP/Reuters/AFP), nên đóng gói MP3 gốc được ([08 §6](08-content-sources.md)).
- **Quyết định**: block `audio` thêm `recording` {id, sourceUrl, credit, seconds}; file bài nghe được `license: public-domain` + `source` (chỉ nguồn `voa`). MP3 nguyên bản (không chuẩn hoá, máy chưa có ffmpeg) để ở `content/curated/listening-audio/<id>.mp3`, `build-listening-audio.mjs` đưa vào cùng gói zip với khoá `packClipKey('us', 1, realAudioText(id))` → dùng lại kênh `audio:clip`, **không thêm kênh IPC**. Trình phát `RealAudioPlayer` phát cả file (không căn giờ từng câu), chỉnh tốc độ 0,6–1×, hiện lời thoại + dịch, ghi công dưới trình phát.
- **Chưa có gói mới**: người học thấy lời thoại và nút tải gói; âm thanh chỉ có sau khi chủ dự án build + đăng gói mới (đổi `packSpec.ts`: version/size/sha256).
- **Test**: mỗi bài VOA phải có MP3, `sourceUrl` thuộc `learningenglish.voanews.com`, không lẫn AP/Reuters/AFP.

## #53 — Mascot v3: mỗi giai đoạn vẽ riêng, tay cố định, phụ kiện vẽ theo từng con, huy hiệu vector (2026-11-09) — Đã quyết định

- **Bối cảnh**: chủ dự án chê mascot v2: tay bị kéo dài khi vẫy/giơ (hàm `arm()` vẽ đường cong tới toạ độ bàn tay), Huyền thoại chỉ đổi màu + phát sáng nên "chưa wow", phụ kiện là biểu tượng dán theo vị trí nên bị che/lẫn, huy hiệu pixel cũ.
- **Quyết định**: vẽ lại bằng script Python sinh SVG (`scripts/design-data/mascot/`), duyệt qua nhiều vòng trên canvas thiết kế. Tay là khúc dài cố định chỉ xoay quanh vai. Mỗi giai đoạn có hình riêng; Huyền thoại đổi bóng dáng (thần thoại). Phụ kiện vẽ riêng cho từng con theo toạ độ neo, thêm vị trí `hand`; bỏ ba lô, bờm tai mèo và hoàn xu (`RETIRED_ACCESSORIES`). Huy hiệu thành tựu thành SVG vector theo từng thành tựu (thay PNG pixel 256px, xoá `scripts/badges/make-badges.ts`).
- **Hệ quả**: `pet.json` to hơn (≈ 0,5–0,7 MB mỗi con, tải lười theo nhân vật) vì 19 dáng × 4 giai đoạn đều là SVG đầy đủ. Không đổi DB (id phụ kiện/giá giữ nguyên, `equipped` lọc id lạ). `gen_mascot.py`/`Char*.dc.html` (v2) chỉ còn để tra cứu; `export-mascot.py` cũ đã xoá. Lupo giữ mặt nạ husky (chủ dự án chọn phương án A, bỏ bản sói xám mõm dài).

## #54 — Giảm RAM worker dịch + dịch online Google/Azure nhúng key lúc build (2026-11-09) — Đã quyết định

> **Bị thay một phần bởi #65 (2026-11-12):** các mục về NLLB (thời gian rảnh 3 phút, tắt arena CPU) không còn áp dụng vì NLLB-200 đã bỏ; phần opus-mt và Google/Azure còn hiệu lực.

- **Bối cảnh**: chủ dự án thấy app chiếm 2,6–3,7 GB RAM. Đo từng tiến trình (Task Manager, private bytes, bản cài 2.1.0, 30 giây sau khi mở, chưa thao tác gì): main 110 MB, gpu 100 MB, 2 renderer 48 + 31 MB, network 12 MB, **worker dịch 3.725 MB**. Nguyên nhân: `setTimeout(warmup, 8000)` lúc khởi động nạp NLLB-200 (~850 MB q8 trên đĩa) khi model đã tải và `translate.highQuality` bật, rồi giữ tiến trình 20 phút. Đo NLLB riêng bằng Node (RSS): nạp xong 1,77 GB; sau lần dịch đầu 2,85 GB, vì arena CPU của onnxruntime giữ thêm ~1,1 GB và không trả lại. Viết lại bằng Rust/Tauri chỉ bớt được phần vỏ Electron (~300 MB), không bớt RAM của model nên không làm.
- **Quyết định**:
  1. Bỏ warmup lúc khởi động. Chỉ nạp sẵn khi mở popup tra, và không nạp khi có dịch online.
  2. `WorkerProcess.call(payload, { idleMs })` rút ngắn thời gian rảnh của tiến trình hiện tại: opus-mt 10 phút (trước 20), đã dùng NLLB thì 3 phút.
  3. NLLB tạo session với `enableCpuMemArena: false, enableMemPattern: false`: RAM ~1,75 GB thay vì ~2,85 GB, đổi lại dịch chậm ~2 lần (câu 18 từ: 3,5 → 7,0 giây). opus-mt giữ nguyên.
  4. Dịch online Google Cloud Translation v2 → Azure Translator v3 (`CloudTranslator`), **key do người dùng tự nhập** trong Cài đặt → Dịch, lưu mã hoá bằng `safeStorage` (`SecretStore`: `google-translate`, `azure-translator`, `azure-translator-region`). Kênh `translate:set-cloud-key` / `translate:clear-cloud-key`; `translate:online-status` trả thêm `cloud` + `cloudKeys`. Thứ tự: Claude → Google → Azure → offline. Không có key thì nhà cung cấp đó không tồn tại; key sai (401/403) thì tắt tới khi đổi key; lỗi tạm (mạng, 429, 5xx, rỗng) thì nghỉ 5 phút. Không bao giờ báo lỗi cho người dùng vì online. Cài đặt `translate.cloud` mặc định bật.
     - *Đã cân nhắc và bỏ*: nhúng key của chủ dự án lúc build (`MAIN_VITE_*` + GitHub secrets, làm thử trong ngày). Key nằm dạng chữ trong `app.asar`, ai có bản cài cũng trích ra được (mã hoá trong app vô ích vì app phải tự giải mã được). Muốn khách dùng được ngay mà không cần key thì phải có server trung gian giữ key + giới hạn theo máy, để sau.
- **Hệ quả**: lúc rảnh app còn ~335 MB (đo bản dev 2026-11-09: main 70, gpu 98, renderer 91 + 61, network 15). Key là của người dùng nên chủ dự án không chịu phí hay rủi ro lộ key. Văn bản người dùng bôi đen được gửi tới Google/Microsoft khi đã có key và `translate.cloud` bật. Chưa đo NLLB với arena tắt trong chính Electron, vì chủ dự án đã xoá model trên máy dev.

## #55 — Mascot v4: phần phụ nối khớp lắc lư, ánh sáng Huyền thoại nhỏ (2026-11-10) — Đã quyết định

- **Bối cảnh**: chủ dự án thấy mascot v3 "chưa đủ đỉnh": đuôi Kitsu to và thô, cả quạt đuôi chỉ phồng lên xuống cùng lúc, không lắc lư như hồ ly chín đuôi; ánh sáng Huyền thoại to, che nhân vật. Yêu cầu research trước, sửa cả giai đoạn thấp, chăm chút Huyền thoại.
- **Quyết định**:
  1. Phần phụ (đuôi, lá, bờm, cánh, ăng-ten) thành chuỗi `<g>` lồng nhau, mỗi khúc một hoạt ảnh `rotate` cùng chu kỳ, `animation-delay` âm tăng dần và biên độ tăng dần về chóp (overlapping action). Chỉ CSS, không JS.
  2. Đuôi 7 khúc, một lượt vẽ, tô `linearGradient` ngang thân (objectBoundingBox) nên khớp nối không lộ; túm lông ở mép; chóp vẽ nhiều lớp.
  3. Ánh sáng: quầng gradient nhỏ thay `feGaussianBlur` động; đốm r 1–2,5; không còn lớp `fg` trước nhân vật.
  4. Giữ nguyên định dạng `pet.json`, `PetFigure.vue`, mặt, tay, vị trí phụ kiện, id vật phẩm.
- **Đánh đổi**: `art/pets/*.pet.json` tăng từ 3,1 MB lên 5,3 MB (Kitsu 1,85 MB vì 19 dáng × 4 giai đoạn đều chứa đủ chuỗi đuôi); nạp lười theo nhân vật nên chỉ tốn khi chọn con đó. Thiên Hồ có 72 khúc đuôi cùng chuyển động: chưa đo CPU cửa sổ mascot. Ở 48 px đốm sáng gần như không thấy.
- **Thay thế đã cân nhắc**: SMIL/JS uốn path đuôi (mượt hơn nhưng phải chạy script trong Shadow DOM mỗi khung hình); sprite sheet (trái với quyết định #45 bỏ pixel).

## #56 — AI BYOK v1 chỉ Anthropic, dùng chung key dịch online (2026-11-10) — Đã quyết định

- **Bối cảnh**: docs/11 §5 thiết kế LLM nhiều nhà cung cấp (Ollama, Claude, OpenAI, Gemini) với ô nhập key riêng. Người dùng đã có thể nhập key Claude cho "Dịch online (Claude)" (secret `'anthropic'` trong `SafeStorageSecretStore`). Tính năng AI đầu tiên cần làm là giải thích ngữ pháp trong popup (B8), sau đó là sửa nhật ký (Task 5). Thêm ô key thứ hai cho cùng một nhà cung cấp làm người dùng bối rối, còn nhiều nhà cung cấp thì phải viết và thử nhiều client, nhiều kiểu prompt.
- **Quyết định**:
  1. v1 chỉ có Anthropic. `AnthropicClient` gọi Messages API bằng `fetch` như `OnlineTranslator` (không thêm SDK), timeout 15 s. Phía sau là interface `AiClient.complete({ system, user, maxTokens, effort? })` nên thêm nhà cung cấp sau không phải đổi `AiService`.
  2. Dùng **chung key** `'anthropic'` với Dịch online. Cài đặt riêng `ai.enabled` (mặc định tắt) và `ai.model` (`claude-haiku-5-5` mặc định | `claude-sonnet-5-5`). Có key nhưng chưa bật `ai.enabled` thì không gửi gì.
  3. Prompt là hằng string trong `src/main/ai/prompts.ts` (biến `{{level}}`), không phải file `.md`. Đóng gói cùng main, không đọc file lúc chạy, sửa prompt có typecheck và review như code.
  4. Kết quả luôn là JSON: tách từ `{` đầu tới `}` cuối, validate zod, sai thì thử lại 1 lần, rồi báo `AI_FAILED`. Cache LRU 100 trong bộ nhớ, theo hash FNV-1a của input + trình độ. Đếm lượt gọi theo tháng trong cài đặt `ai.usage` (`'YYYY-MM:n'`).
  5. Hồ sơ trẻ em: tắt hẳn (`enabled: false`, gọi thì `FORBIDDEN`). Không dùng trong giao diện bé.
- **Đánh đổi**: người không có key Claude chưa dùng được AI (Ollama local, OpenAI, Gemini để sau). Tắt Dịch online không tắt AI và ngược lại, vì hai cài đặt độc lập dù chung key. Xoá key ở mục Dịch online thì AI cũng mất key. Cache mất khi tắt app. Bộ đếm chỉ để xem, chưa có giới hạn lượt. Mỗi lần thử lại cũng tính là một lượt.
- **Thay thế đã cân nhắc**: dùng SDK `@anthropic-ai/sdk` (thêm dependency, trong khi chỉ cần một request POST); ô key riêng cho AI (trùng với key Dịch online); làm nhiều nhà cung cấp ngay (nhiều việc mà chưa có người dùng cần); prompt dạng file `.md` (phải copy vào bản đóng gói, đọc file lúc chạy, không có kiểm tra kiểu).

## #57 — AI qua Claude Code CLI headless cho người có gói Pro/Max (2026-11-11) — Đã quyết định

- **Bối cảnh**: AI (#56) chỉ chạy với key API trả theo lượt. Chủ dự án (và nhiều người dùng) có gói Claude Pro/Max và đã cài Claude Code, nhưng không có key API. Chủ dự án dặn: "chú ý bảo mật và hạn chế cli quá mức".
- **Quyết định**:
  1. Thêm `ClaudeCliClient` (cài `AiClient`) chạy `claude -p` của người dùng như tiến trình con, dùng đăng nhập claude.ai. Cài đặt `ai.provider` auto/api/cli; `auto` ưu tiên key API, không key thì dùng CLI nếu đã cài + `claude auth status` báo `loggedIn`.
  2. Bộ cờ cố định: `--tools ""`, `--setting-sources ""`, `--strict-mcp-config`, `--disable-slash-commands`, `--safe-mode`, `--no-session-persistence`, `--output-format json`, `--system-prompt <cố định>`, `--model haiku|sonnet`, `--effort low`. Không `--bare` (tắt OAuth), không cờ bỏ qua quyền, không nạp MCP/plugin/settings/thư mục ngoài. Dữ liệu người dùng chỉ qua stdin. `spawn` không shell, exe tuyệt đối (`claude.exe`, không `.cmd`), env bỏ biến key/endpoint/header/model/nhà cung cấp/Node/`CLAUDECODE`, cwd `mkdtemp` riêng mỗi tiến trình, timeout 45 s (taskkill cả cây trước, kill gốc chỉ khi taskkill hỏng), stdout ≤ 512 KB.
  3. Hạn chế dùng: 1 tiến trình mỗi lúc (tối đa 2 chờ → `AI_BUSY`), hạn mức ngày `ai.cliDailyLimit` (mặc định 30, 0 = tắt), lượt thử lại cũng tính; hàng đợi và hạn mức nằm ở `AiService` (không phụ thuộc nhà cung cấp, test bằng client giả), `ClaudeCliClient` là adapter không trạng thái.
  4. Có dùng `--safe-mode` (sửa sau review 2026-11-11): đo 2026-11-11 số token đầu vào như nhau có/không cờ này (651), tức bộ cờ còn lại đã không nạp CLAUDE.md/tool/MCP; giữ `--safe-mode` làm lớp chặn thứ hai (tắt CLAUDE.md, skill, plugin, hook, MCP) vì chủ dự án ưu tiên bảo mật, đăng nhập OAuth vẫn chạy với cờ này.
  5. CLI chạy trong utilityProcess `aiCliWorker` (bổ sung 2026-11-11): `spawn` claude.exe từ main của Electron chặn luồng main 0,7–1,4 giây (từ Node thường 10–16 ms; nguyên nhân ngoài code — chi phí tạo tiến trình của Windows/AV với tiến trình cha electron.exe) và làm đơ chuột toàn hệ thống qua global mouse hook của mascot. Mọi lần chạy CLI (model, `auth status`, where.exe) chuyển sang worker, vẫn dùng chung `runCli`; main chỉ trao đổi thông điệp (watchdog `timeoutMs + 5 s`, tắt khi rảnh 5 phút). Xem docs/11 §5.
- **Đánh đổi**: độ trễ ~3–4 s mỗi lần (khởi động CLI) so với ~1–2 s qua API; dùng chung hạn mức gói Claude với Claude Code và claude.ai (hết gói → `errors.aiPlanLimit`); phụ thuộc phiên bản CLI (cờ đổi tên/bỏ thì provider hỏng — đã kiểm bằng `claude --help` 2.1.317); điều khoản dùng gói Pro/Max qua app bên thứ ba cần xem lại trước khi phát hành cho người khác (hiện để tuỳ chọn, mặc định `auto` chỉ dùng khi người dùng đã bật AI). `max_tokens` không áp được qua CLI.
- **Thay thế đã cân nhắc**: Claude Agent SDK (thêm dependency lớn, vẫn cần key hoặc CLI); `--bare` + key (không phục vụ người chỉ có gói); gọi qua `cmd /c claude` để nhận cả bản npm `.cmd` (phải qua shell — từ chối); `--disallowedTools` liệt kê từng tool (thừa vì `--tools ""` đã tắt hết theo `--help`).

## #58 — Chuẩn hoá âm lượng bản thu VOA về -22 LUFS, loudnorm 2 lượt tuyến tính (2026-11-11) — Đã quyết định

- **Bối cảnh**: 12 bản thu VOA gốc lệch nhau nhiều (đo 2026-11-11: -15,2 đến -23,3 LUFS tích hợp, vài file true peak sát 0 dBTP) trong khi giọng Kokoro trong gói âm thanh nằm quanh -22 LUFS; chuyển giữa bài TTS và bản thu thật, hoặc giữa hai bản thu, phải chỉnh volume.
- **Quyết định**:
  1. Mục tiêu **-22 LUFS tích hợp** (khớp mức Kokoro) chứ không phải -16 LUFS của podcast: -16 làm bản thu to hơn hẳn mọi clip TTS trong cùng gói. True peak <= -1,5 dBTP.
  2. ffmpeg `loudnorm` **hai lượt** (lượt 1 đo `print_format=json`, lượt 2 truyền `measured_*` + `offset` + `linear=true`) nên chỉ đổi độ lợi tuyến tính, không nén động. Nếu loudnorm tự rơi về chế độ dynamic (bản thu cần tăng nhưng peak không còn chỗ) thì script cảnh báo tên file; lần chuẩn hoá 2026-11-11 chỉ `voa-wts-power-couple` rơi về dynamic.
  3. Giữ 44100 Hz và số kênh của từng file; mã hoá libmp3lame CBR **mono 64k, stereo 96k** (nguồn stereo 64k bị mã hoá lại nên cho thêm bit để giảm hao hụt thế hệ). Giữ metadata (`-map_metadata 0`).
  4. Script `scripts/audio/normalize-recordings.mjs` chạy lại được (bỏ qua file đã trong ±0,5 LU và true peak <= -1,0), `--check` chỉ đo, ghi file tạm rồi thay bản gốc sau khi đo lại đạt; lệch thời lượng > 0,1 s thì từ chối.
- **Đánh đổi**: gói âm thanh tăng ~3,4 MB (stereo 96k); mã hoá lại 64k → 64k/96k có hao hụt nhẹ; cần ffmpeg khi thêm/thay bản thu (chỉ lúc soạn nội dung, không đóng vào app).

## #59 — Chấm luyện viết trong bài học: so khớp đáp án mẫu trước, AI sau, không AI vẫn học được (2026-11-11) — Đã quyết định

- **Bối cảnh**: cần luyện Viết thật trong bài học (dịch câu Việt → Anh, viết đoạn theo đề) trong khi AI là tuỳ chọn (key API hoặc Claude Code CLI có hạn mức ngày, tắt với hồ sơ trẻ em) và mỗi lượt gọi tốn tiền/lượt. Docs/07 §2 định dùng LanguageTool + AI cho `write_free`.
- **Quyết định**:
  1. Hai dạng bài `translate`, `write` trong `LessonExerciseSchema` (tên ngắn như `gap`, `speak`); không thêm `LessonKind`, không đổi schema DB.
  2. **`translate`: so khớp tại máy trước** (`shared/translationMatch.ts`, chuẩn hoá hoa/thường, dấu câu, nháy, khai triển viết tắt; `'s`/`'d` mơ hồ thì thử cả hai nghĩa). Khớp → đúng, không gọi AI. Không khớp → AI `translation_check` quyết định nếu dùng được; không thì **sai + hiện đáp án mẫu**. Nội dung phải liệt kê đủ bản dịch hợp lý vì khi tắt AI đó là cách chấm duy nhất.
  3. **`write`: AI `writing_feedback` đạt khi `overall ≥ 60`** (`WRITE_PASS`; 60 = "đạt yêu cầu đề ở trình độ này" theo prompt). Không có AI → **đạt khi đủ `minWords`** + hiện bài mẫu + lý do không có AI. `minWords`/`maxWords` khoá nút nộp ở cả hai chế độ (main kiểm lại), tối đa 1.200 ký tự như nhật ký.
  4. Chấm ở **main** (`WritingService`): renderer chỉ gửi `kind + lessonId + index + chữ`, main tự lấy đề/đáp án từ nội dung nên phần đề trong prompt là nội dung tin cậy. Mọi lỗi AI (tắt, trẻ em, hết lượt, bận, lỗi mạng/định dạng) quy về chấm không AI kèm `aiReason`, **không bao giờ chặn bài**; kênh IPC lỗi thì store chấm tại chỗ bằng cùng hàm thuần.
  5. Elo: cả hai tính vào **ngữ pháp** (chưa có kỹ năng Viết); `write` chấm không AI không vào Elo, chỉ vào điểm bài. _(Phần "tính vào ngữ pháp" đã được thay bởi #62 từ 2026-11-11: tính vào kỹ năng Viết; quy tắc `write` không AI không vào Elo giữ nguyên.)_
  6. Chưa dùng LanguageTool (thêm server/thư viện lớn), không lưu bài viết/kết quả AI, không cache riêng ngoài cache LRU sẵn có của `AiService`.
- **Đánh đổi**: khi tắt AI, bản dịch đúng mà không có trong danh sách bị tính sai; `write` không AI chỉ kiểm độ dài (dễ "qua" bằng chữ bất kỳ — chấp nhận vì không ảnh hưởng Elo, chỉ điểm bài); mỗi câu dịch không khớp và mỗi bài viết tốn 1 lượt AI (thêm 1 lượt nếu model trả sai định dạng).

## #60 — Hạn mức AI "Không giới hạn" + Viết tự do theo đề (2026-11-11) — Đã quyết định

- **Bối cảnh**: chủ dự án thử luyện viết trong bài học (#59) và muốn (1) hạn mức AI cao hơn, có tuỳ chọn không giới hạn; (2) viết tự do theo đề để không bị giới hạn trong 6 bài "Luyện viết" cố định.
- **Quyết định (phần A — hạn mức)**:
  1. Cài đặt boolean riêng `ai.cliUnlimited` (mặc định `false`) thay vì một giá trị đặc biệt của `ai.cliDailyLimit` (giữ nguyên schema 0–200, không phải chuyển dữ liệu cũ). Không giới hạn = `AiService` bỏ kiểm tra hạn mức nhưng vẫn đếm `ai.cliUsage`.
  2. **`ai.cliDailyLimit = 0` (tắt CLI) luôn thắng**: `pickProvider`/`cliRelevant` không đổi, `cliUnlimitedActive(limit, unlimited) = unlimited && limit > 0`. Ô chọn duy nhất ở Cài đặt gộp hai cài đặt (`src/shared/aiLimit.ts`) và ghi theo thứ tự an toàn nên không tạo được "0 + không giới hạn"; nếu DB có trạng thái đó thì CLI vẫn tắt.
  3. Mặc định hạn mức 30 → 60; các mức 10/30/60/100/150/200 + Không giới hạn + Tắt (giữ 10 và 30 để giá trị đã chọn vẫn hiện đúng). Cài đặt chỉ được ghi khi người dùng chọn → ai chưa đổi nhận 60, ai đã chọn giữ giá trị cũ.
- **Đánh đổi (A)**: không giới hạn thì chỉ còn hạn mức gói Claude của người dùng chặn (hết gói → `errors.aiPlanLimit`); giao diện ghi rõ điều này. Đường key API vẫn chưa có trần.
- **Quyết định (phần B — Viết tự do)**:
  1. Tab "Viết tự do" ở **Hội trường** cạnh "Luyện tập" (trang `writing` trong `PLACE_PAGES.hall`), không đụng luồng luyện tập nhanh; ẩn với hồ sơ trẻ em, main chặn `FORBIDDEN` như nhật ký.
  2. Đề tự soạn trong `content/curated/free-writing/` (30 đề A1–B2) + đề tự đặt ≤ 200 ký tự. Renderer chỉ gửi **mã đề** (main lấy chữ đề từ nội dung) hoặc đề tự đặt; chữ đề luôn là dữ liệu trong thẻ `<task>` của `writing_feedback` (dùng lại, không thêm tác vụ/prompt).
  3. **Bảng riêng** `free_writing_entries` (migration `0010`), nhiều bài mỗi ngày; lưu cả khoảng số từ lúc viết để nhận xét lại sau đúng khoảng đã hiện. **Lưu trước, nhận xét sau** (hai kênh `create` + `feedback`) → AI chậm/lỗi không mất bài, bài đã lưu có nút nhận xét lại.
  4. **Không có ngưỡng đạt** (khác bài `write`): `WritingFeedback.vue` thêm prop `graded` (mặc định `true` để bài học không đổi). Không Elo. _(Phần "Không Elo" đã được thay bởi #62 từ 2026-11-11: nhận xét AI mới đầu tiên mỗi bài tính một lần vào kỹ năng Viết; giao diện vẫn không hiện đạt/trượt.)_
  5. Thưởng giống nhật ký: bài đầu tiên ≥ 20 từ mỗi ngày → +15 XP, +5 xu (`free-writing.written`, idempotent theo ngày). Sửa chữ chỉ tính khi bài được tạo hôm nay (mở bài cũ ra lưu lại không phải bài mới).
  6. Khoảng số từ 3 mức theo bậc, dài nhất 300 từ (vừa `max_tokens` 4096 của `writing_feedback`); ô viết 3.000 ký tự (`FREE_WRITING_MAX_CHARS`, kiểm ở zod IPC).
- **Đánh đổi (B)**: mỗi lần nhận xét tốn 1 lượt AI (đã có nhận xét thì không gọi lại); bản nháp chưa lưu chỉ nằm trong bộ nhớ của cửa sổ (đóng cửa sổ là mất); không chặn lưu khi lệch khoảng số từ (chỉ gợi ý + tiêu chí "đúng đề" của AI); đề chưa có giáo viên duyệt.
- **Thay thế đã cân nhắc**: gộp vào bảng `diary_entries` (unique theo ngày, khác ngữ nghĩa); một kênh "lưu + nhận xét" duy nhất (lỗi AI dễ làm mất bài hoặc phải lưu ở renderer); đặt trong Thư viện cạnh Nhật ký (chủ dự án muốn ở khu luyện tập).

## #61 — Trả lời câu hỏi bằng giọng nói: gửi chữ nhận dạng (không âm thanh) cho AI khi người học bấm, không chấm phát âm (2026-11-11) — Đã quyết định

- **Bối cảnh**: bảng dạng bài (docs/07 §2) có `speak_answer` và docs/11 có tác vụ `speaking_feedback` từ đầu. Docs/16 hứa lời nhận dạng không rời máy. Whisper base.en nghe nhầm giọng có trọng âm và tự "làm đẹp" ngữ pháp; AI không nghe được âm thanh.
- **Quyết định**:
  1. Tên dạng bài trong schema là **`respond`** (`speak` đã là đọc to/shadowing); docs/07 ghi `respond` = `speak_answer`. Chỉ có AI method + dạng bài + nội dung; không trang nói tự do, không lịch sử, không bảng DB/migration, không Elo, không cài đặt/nhà cung cấp/model mới.
  2. **Riêng tư**: âm thanh không bao giờ rời đường renderer → main → Whisper, không lưu, không log. Lời nhận dạng (chữ) hiện cho người học trước; chỉ gửi cho Claude khi bấm **"Nhận xét bằng AI"** (kênh mang cờ `useAi`, main không gọi AI khi `false` dù AI đang bật; Enter không gửi), cạnh nút có dòng báo gửi chữ, không gửi âm thanh. Không lưu lời nhận dạng. Docs/16 sửa cùng lúc.
  3. **ASR không phải sự thật**: system prompt nói rõ là bản ghi máy, có thể sai, không có dấu câu/hoa thường tin cậy; cấm sửa chính tả/dấu câu/viết hoa, không trừ điểm từ có vẻ nghe nhầm. Ghi lại bao nhiêu lần tuỳ ý trước khi gửi; kết quả ghi "tham khảo".
  4. **Không điểm phát âm từ AI**: 4 tiêu chí `task`, `grammar`, `vocabulary`, `fluency` (0–5) + `overall` (0–100); giao diện ghi "không chấm phát âm — luyện ở các bài đọc to".
  5. **Số liệu trôi chảy tính tại máy** (`answerFluency`, gọi lại `fluencyStats`, cùng ngưỡng ngừng > 0,8 s), main tính lại từ `words[]` (không tin số renderer), đưa cho AI làm dữ liệu; từ đệm chỉ `um/uh/er/erm/hmm`.
  6. **Giới hạn 30 giây giữ nguyên** (một cửa sổ Whisper), không chia đoạn; chạm giới hạn thì tự dừng và nhận dạng phần đã ghi. Giới hạn kênh: lời nhận dạng ≤ 1.500 ký tự, ≤ 200 từ, mỗi từ ≤ 40 ký tự, mốc thời gian 0–35 s, `end ≥ start` (renderer cắt về giới hạn trước khi gửi bằng `boundAnswer`).
  7. **Đạt**: có AI → `overall ≥ 60` (`RESPOND_PASS`, cùng mức `WRITE_PASS`); không AI → nói đủ `minWords` từ. AI lỗi sau khi bấm → chưa chốt câu, cho thử lại hoặc chấm không cần AI. Không micro/không model → như `speak` (mời tải model, "Bỏ qua câu này" = chưa đạt). Không vào Elo (chỉ điểm bài).
  8. Dịch vụ riêng **`SpeakingService`** (không gộp vào `WritingService`): đầu vào là lời nói (mốc thời gian, số liệu trôi chảy), deps hẹp (`ai.status` + `ai.speakingFeedback`).
- **Đánh đổi**: chấm không AI chỉ đếm từ (nói lan man vẫn "đạt" — chấp nhận vì không vào Elo); lời Whisper "làm đẹp" có thể che lỗi ngữ pháp thật; AI không chấm được phát âm/ngữ điệu; mỗi lần nhận xét tốn 1 lượt AI.
- **Thay thế đã cân nhắc**: gửi âm thanh cho mô hình nghe được (vi phạm cam kết riêng tư, tốn hơn); tự gửi AI ngay sau khi ghi âm (người học chưa kịp thấy lời nhận dạng); chia đoạn để nói > 30 giây (phức tạp, Whisper base.en dễ lặp vòng).

## #62 — Kỹ năng Viết (`writing`) trong Elo + thống kê Viết (2026-11-11) — Đã quyết định

- **Bối cảnh**: luyện viết trong bài học (#59) và Viết tự do (#60) đã có nhưng Elo chỉ có 4 kỹ năng: `translate`/`write` bị tính vào ngữ pháp, Viết tự do không vào Elo, trang Thống kê không có gì về Viết (roadmap: "chưa có thống kê Writing/Elo").
- **Quyết định**:
  1. Thêm kỹ năng thứ năm **`writing`** vào `SKILLS` (`src/shared/progress.ts`). Cột `skill` của `skill_ratings`/`exercise_stats` là text → không cần migration cho việc này.
  2. **Bài học**: `lessonExerciseSkill` đưa `translate` và `write` vào `writing` (**thay phần "tính vào ngữ pháp" của #59.5**). `countsForSkill` giữ nguyên: `write` chỉ tính khi AI chấm, `respond` không bao giờ, `speak` vẫn ở từ vựng.
  3. **Lịch sử không chuyển**: dòng `exercise_stats` cũ của `translate`/`write` ở lại `grammar`, rating ngữ pháp đã nhận các câu đó giữ nguyên; không backfill.
  4. **Rating khởi đầu** của Viết = giữa bậc `learning.level` (chưa bài kiểm tra nào đo Viết); không thêm cài đặt `learning.levelWriting`. `SKILL_LEVEL_SETTING` khai `satisfies Record<Skill, SettingKey>`.
  5. **Viết tự do vào Elo** (**thay phần "Không Elo" của #60.B4**): ghi ở main trong `FreeWritingService.feedback` chỉ khi lưu nhận xét AI **mới** (không khi trả nhận xét đã có, AI tắt/lỗi, `stale`, hay đổi hồ sơ trong lúc chờ AI). Mỗi bài một "câu": `total = 1`, `correct = overall ≥ WRITE_PASS (60) ? 1 : 0`, `source = 'free-writing'`, `kind = 'free'`; độ khó = bậc đề qua `bandDifficultyLevel`: A1 → A1_1, A2 → A2_1, B1 → B1_1, B2 → B2_1 (bậc con đầu: đề viết cho người vào bậc đó; `bandOfLevel(bandDifficultyLevel(b)) === b`).
  6. **Một lần mỗi bài, mãi mãi**: cột `free_writing_entries.rated_at` (migration **0011**), đặt bằng `UPDATE … WHERE rated_at IS NULL` trong cùng transaction với lưu nhận xét + ghi Elo → hai yêu cầu chồng nhau chỉ tính một lần. Sửa chữ xoá nhận xét nhưng không xoá `rated_at`; nhận xét sau vẫn lưu điểm mới, không ghi Elo nữa.
  7. **Lộ trình hằng ngày** không xét Viết: `WEAK_SKILLS` là danh sách tường minh ngữ pháp/đọc/nghe (`satisfies readonly (Skill & LessonKind)[]`, bỏ cast cũ vốn sẽ để lọt `writing` và gọi kho bài không tồn tại).
  8. **Lên cấp** không xét Viết: `LEVEL_UP_SKILLS` (4 kỹ năng bài kiểm tra đo); `StatsService` trả `ahead = 0` cho Viết nên nút "Sẵn sàng lên cấp" không hiện ở dòng Viết. `PlacementService` (đầu vào/lên cấp) có danh sách kỹ năng riêng, không đổi.
  9. **Chỉ người lớn**: `StatsService` bỏ dòng Viết, độ chính xác Viết và khối viết tự do (`writing: null`) với hồ sơ trẻ em.
  10. **Thống kê**: mở rộng kênh có sẵn `study:stats` (không thêm kênh/trang): dòng kỹ năng Viết + khối "Viết tự do" ở tab Trình độ (số bài, số từ, bài 30 ngày, bài có nhận xét AI, điểm AI trung bình), tính bằng một truy vấn `FreeWritingRepository.summary`.
- **Đánh đổi**: một bài viết tự do chỉ là 1 câu Elo dù dài (tránh "cày" bằng sửa/nhận xét lại, và K đã giảm theo căn số câu); điểm AI có độ nhiễu nên rating Viết chỉ để xem, không dùng gợi ý lên cấp; 30 ngày đầu bảng độ chính xác có thể hiện "Dịch câu" hai dòng (ngữ pháp cũ + Viết mới); đề tự đặt lấy bậc người học chọn khi lọc nên độ khó chỉ gần đúng.
- **Thay thế đã cân nhắc**: chuyển dữ liệu cũ sang `writing` (không tách được phần rating ngữ pháp đã cộng, và sửa lịch sử); cài đặt `learning.levelWriting` (thêm cài đặt không có bài kiểm tra nào ghi); tính Elo mỗi lần nhận xét (dễ cày bằng sửa chữ); kênh IPC/trang thống kê Viết riêng (thừa so với kênh `study:stats`).

## #63 — Mục tiêu TOEIC có mục trong lộ trình hằng ngày; Trường làng gom tab, Kiểm tra trình độ chuyển sang Tháp Bút (2026-11-11) — Đã quyết định

- **Bối cảnh**: rà UI/UX cho người lớn: lộ trình bị giấu trong ngăn kéo, người mới không biết bắt đầu từ đâu, Trường làng có 8 tab ngang hàng, `track = toeic` chọn lúc làm quen chưa có tác dụng.
- **Quyết định**: (1) hồ sơ `track = toeic` có mục `toeic` "Luyện TOEIC" 10 phút trong lộ trình, xong khi hôm nay có bất kỳ bài TOEIC nào (không đòi mini test 30 phút vì vượt mục tiêu ngày 20 phút mặc định); (2) tab Trường làng gom thành Lộ trình / Kho bài / Luyện thi (`PLACE_GROUPS`), `placement` chuyển sang Tháp Bút cạnh Thống kê (kết quả trình độ thuộc về "theo dõi tiến bộ"); (3) thẻ "Hôm nay" cố định ở trang chủ + nhắc lộ trình qua mascot (`plan.reminderHour`).
- **Đánh đổi**: người quen đường cũ phải tìm Kiểm tra trình độ ở Tháp Bút; nút nhóm nhiều trang cần thêm một cú bấm; mục TOEIC không phân biệt Part nên luyện 1 phút vẫn tính là xong.
- **Thay thế đã cân nhắc**: mục TOEIC mini test 30 phút; bấm đúp mascot để mở Học tập (trùng cử chỉ `trick`).

## #64 — Bài đọc nâng cao: `headings`/`summary` chấm tất cả hoặc không, xáo lựa chọn khi hiển thị, không đọc to (2026-11-12) — Đã quyết định

- **Bối cảnh**: 74 bài đọc chỉ có `mcq` (phần lớn 3 lựa chọn), `tf`, `gap`, hỏi chi tiết bề mặt; người học B1+ cần ý chính, suy luận, từ trong ngữ cảnh, ghép tiêu đề, tóm tắt. Đo trong bài đọc: 84/151 câu `mcq` có đáp án đúng ở vị trí đầu và không có chỗ nào xáo lựa chọn. docs/07 §2 dự kiến `matching_headings` chấm "tỉ lệ đúng".
- **Quyết định**: (1) hai dạng mới `headings` (ghép tiêu đề với đoạn của block `passage` đầu tiên, có tiêu đề thừa) và `summary` (đoạn tóm tắt 2–6 chỗ trống, ngân hàng từ = đáp án + từ nhiễu) **chấm tất cả hoặc không**: câu chỉ đúng khi mọi đoạn/chỗ trống đúng, vì hệ thống bài học ghi một kết quả đúng/sai cho mỗi bài tập (`correct/total`, `byType`); sau khi chấm vẫn tô đúng/sai từng mục và hiện đáp án mục sai. (2) `mcq` có `focus` tuỳ chọn (`detail`, `main_idea`, `inference`, `vocab`, `purpose`) chỉ để hiện nhãn. (3) Lựa chọn của `mcq`, `listen`, `picture`, `gap` có `choices` được **xáo lúc hiển thị** trong registry (`ExerciseState.order`), chấm theo vị trí hiển thị quy về chỉ số nội dung; `tf` không xáo (thứ tự Đúng/Sai/Không có thông tin cố định); `keepOrder: true` (mcq, gap, listen) giữ nguyên thứ tự cho lựa chọn nhắc tới lựa chọn khác hoặc cặp Có/Không. (4) Hai dạng mới **không đọc to** (không vào `speaksSolution`, không vào gói `listening-audio`), không chấm ở main, tính Elo như dạng chấm tại chỗ (trong bài đọc → kỹ năng Đọc). (5) Bài đọc tối đa 12 bài tập (trước là 8).
- **Đánh đổi**: chấm tất cả hoặc không khắt khe hơn tỉ lệ (sai một đoạn là mất cả câu) — chấp nhận để không đổi kênh `lesson:complete`, bảng `exercise_stats` và cách tính điểm bài; xáo lựa chọn làm thứ tự mỗi lần làm lại khác nhau (giúp tránh nhớ vị trí); câu hỏi nhắc "In paragraph 2…" nên trang bài tập phải cho xem lại bài đọc: nút "Xem bài đọc" (phím R) mở bài đọc có đánh số đoạn cho mọi dạng bài — cột bên phải từ 1100 px, ngăn kéo khi hẹp hơn ([07](07-learning-modules.md)); nút "Xem cả đoạn" riêng của `headings` đã bỏ.
- **Thay thế đã cân nhắc**: chấm tỉ lệ (cần đổi `correct/total` thành điểm lẻ hoặc tách mỗi mục thành một câu, làm lệch số câu và Elo); xáo trong nội dung bằng script (sửa hàng trăm bài, vẫn lộ vị trí khi làm lại); đọc to đoạn tóm tắt (thêm vào gói âm thanh đã phát hành).

## #65 — Dọn gọn: bỏ NLLB-200, ngừng mời tải wav2vec2, giấu bản đồ 3D, gộp Video vào trang Nghe; không bao giờ tự xoá model đã tải (2026-11-12) — Đã quyết định

- **Bối cảnh**: rà sản phẩm 2026-11 ([30 §3](30-product-review-2026-11.md)), chủ dự án duyệt bốn việc "bỏ hoặc đóng băng": NLLB-200 (870 MB) giấy phép CC-BY-NC chặn thương mại, nạp vào ~3,7 GB RAM, ~4 s một đoạn; wav2vec2 chấm âm vị (355 MB) nghe sai giọng Việt (think → /f/), ngưỡng chưa hiệu chỉnh; bản đồ 3D three.js (≈ 7.700 dòng) bị chê "xấu hơn 2D", fps máy yếu chưa đo; Video chỉ có 12 bài, mỗi bài 1 câu hỏi, quá mỏng cho một trang riêng.
- **Quyết định**:
  1. **NLLB-200**: app không dịch bằng NLLB nữa — `TranslationService` luôn dùng opus-mt cho dịch offline; bỏ `preferHigh`, cài đặt `translate.highQuality`, nút tải ở popup/Cài đặt, đường NLLB trong `worker.ts`/`OpusMtEngine`/`engine.ts`, engine `nllb-200` của `TranslateResultSchema` (kết quả dịch chỉ nhớ trong bộ nhớ, không có giá trị cũ lưu lại), dòng ghi công NLLB. `translate:install`/`translate:cancel` chỉ nhận `en-vi`/`vi-en` (zod từ chối `high`); `translate:status`/`translate:remove` vẫn nhận `high` để Cài đặt hiện "Model dịch chất lượng cao (NLLB-200) không còn được dùng" + dung lượng + nút Xoá khi file cũ còn trên đĩa (kể cả bản tải dở). Giá trị `translate.highQuality` còn trong DB bị bỏ qua khi đọc (`SettingsService.load` bỏ khoá không còn trong `settingDefinitions`), không xoá dòng.
  2. **wav2vec2**: không chỗ nào trong giao diện mời tải (Cài đặt, `SttModelSetup`, banner `SpeakPractice`, nút micro âm đơn của `LessonViewer` khi chưa có model); `phoneme-only` thiếu model → chấm theo từ bằng Whisper. Máy đã tải: chấm âm vị chạy như cũ, Cài đặt chỉ còn mục đã tải + nút Xoá (kênh mới `pron:remove`). Giữ `PronunciationService`, `Wav2Vec2Engine`, worker, `shared/phonemes.ts`.
  3. **Bản đồ 3D**: cài đặt mới `kids.map3d` (mặc định tắt, "Bản đồ 3D (thử nghiệm)", trang Phụ huynh). Tắt: không có nút 3D/2D trên HUD, bản đồ luôn 2D, bỏ qua `localStorage` cũ. Bật: như trước (kể cả về 2D khi WebGL lỗi). Ngừng đầu tư, giữ code.
  4. **Video**: bỏ trang/tab `videos`; trang Nghe (`ListeningPage.vue`) có hai khung "Bài nghe" / "Video" (dùng lại `VideoLibrary.vue`). `study:open-page` với `'videos'` cũ → Nghe + khung Video (`resolveStudyPage`). `VideoService`, `VideoBank`, kênh IPC, DB giữ nguyên.
  5. **Không bao giờ tự xoá model đã tải**: model bị bỏ hay ngừng mời tải chỉ bị xoá khi người dùng bấm nút xoá. Không thêm bước tự xoá lúc khởi động như mBART (#34) — bước mBART giữ nguyên vì đã phát hành.
- **Đánh đổi**: người chỉ có NLLB (chưa tải opus-mt) nay thấy popup mời tải opus-mt (~100 MB/chiều) hoặc phải bật dịch online; người chưa có wav2vec2 mất cách xem âm nào sai và nút luyện âm đơn trong bài phonics; 870 MB file NLLB nằm lại trên đĩa tới khi người dùng tự xoá; bản đồ 3D gần như không ai thấy; kênh `pron:install`/`pron:cancel` còn trong contract dù không giao diện nào gọi.
- **Thay thế đã cân nhắc**: tự xoá NLLB/wav2vec2 lúc khởi động (mất dữ liệu người dùng không hỏi — loại); giữ NLLB nhưng tắt mặc định (vẫn vướng giấy phép); bỏ hẳn kênh `pron:install` (đụng contract, không cần cho mục tiêu "không mời tải"); ẩn Video tới khi ≥ 40 video có checkpoint giữa bài (mất 12 video đã làm).

## #66 — Nội dung nhân vật ngoài giấy phép MIT (2026-11-13) — Bị thay thế bởi #69

- **Bối cảnh**: chủ dự án muốn cửa hàng có thêm nhân vật khách mời. Bản ghi chi tiết nằm ngoài repo.
- **Quyết định**: không đưa nhân vật có bản quyền của bên khác vào repo công khai hay bộ cài; cách đóng gói theo #69.

## #67 — Hoạt ảnh tự do và cách di chuyển riêng của nhân vật: dùng lại khe `quirk_*` của não, dòng thời gian bằng CSS trong hình (2026-11-14) — Đã quyết định

- **Bối cảnh**: một số nhân vật cần màn diễn riêng lúc rảnh và cách di chuyển riêng (bay, nhảy). Hình vector chỉ có 19 dáng lặp; `MascotBrain` còn sẵn khe `quirk_*` nhưng `PoseAnimator.names()` trả rỗng.
- **Quyết định**:
  1. **Không thêm hệ thống mới**: module nhân vật khai `QUIRKS` (tên → `seconds`, `variants`, `acc`), `export.py` xuất thêm dáng `quirk_*` vào `pet.json` và ghi `<id>.quirks.json`; `PoseAnimator` đọc (qua `shared/pet/quirks.ts`) để trả tên cho não và giữ dáng đúng `seconds`. Độ dài hoạt ảnh CSS và thời gian giữ dáng cùng một nguồn (module Python).
  2. **Màn diễn là hoạt ảnh CSS chạy một lần từ t = 0** (`animation … 1 both`), khung đầu và cuối trùng dáng idle. Không dùng JavaScript điều khiển từng khung.
  3. **"Ngẫu nhiên" = biến thể**: module vẽ 2–3 biến thể (`quirk_x_1.._N`), `PoseAnimator` chọn ngẫu nhiên mỗi lần diễn; xuất lại cho kết quả giống hệt.
  4. **Di chuyển = vẽ lại dáng `walk` + chuyển động của lớp thân**: module khai `WALK`, `PetSprite` truyền `travel` cho `PetFigure`, lớp `tv-<WALK>` lên `<svg>`; chỉ nhấc nhóm `.mv` (thân + phụ kiện), phần cảnh đứng yên (`still` trong `pet.json`, tách bằng `<!--MV-->`). Não và cửa sổ không đổi.
  5. **Quy tắc chuyển động 2D**: chỉ nhấc/hạ, đu đưa (≤ ±6°, hoặc con lắc quanh điểm treo), bẹp/giãn dọc, tay/chân/đuôi quay quanh khớp. Cấm lật ngang giả 3D, lộn vòng, treo ngược.
  6. **Phụ kiện**: quirk mà thân rời chỗ (`acc=False`) thì `PetFigure` ẩn phụ kiện trong lúc diễn (`hideAcc`); đồ cầm tay ẩn ở mọi quirk.
  7. Tắt khi `prefers-reduced-motion` và ở giai đoạn trứng. Trọng số chọn quirk tăng từ 3 lên 6.
- **Đánh đổi**: mỗi dáng quirk lặp lại cả hình thân nên `pet.json` nặng thêm; vùng bấm chuột không đi theo khung khi bay/nhảy.
- **Thay thế đã cân nhắc**: biến CSS đặt vị trí ngẫu nhiên lúc dựng hình (khó xem trước, khó kiểm); điều khiển bằng Web Animations (phải đọc vào Shadow DOM).

## #68 — Thay một nhân vật khách mời (2026-11-15) — Đã quyết định

- Nội dung liên quan riêng tới gói ngoài repo (#69); bản ghi chi tiết nằm ngoài repo.

## #69 — Nhân vật ngoài giấy phép MIT chuyển sang gói riêng cài bằng tay (2026-11-16) — Đã quyết định

- **Bối cảnh**: các nhân vật khách mời là fan art của nhân vật có bản quyền (#66, #68), không thể mang giấy phép MIT của repo công khai. Chủ dự án: "vì các nhân vật này không thể MIT nên hãy build nó thành 1 gói private để chỉ cài được thủ công (đơn giản)". Nhánh `feat/shop-characters` chưa commit, chưa push nên chưa có hình nào vào lịch sử git.
- **Quyết định**:
  1. **Repo công khai không chứa nhân vật có bản quyền**: không mã vẽ, hình, lời thoại, vùng bấm hay id của chúng trong `src/`, `scripts/`. App công khai chỉ có 5 nhân vật gốc và cơ chế "gói nhân vật" dùng chung.
  2. **Một gói = một file JSON `.eapack`** (sơ đồ zod `src/shared/schemas/characterPack.ts`), đặt vào `userData/character-packs/` bằng nút "Cài gói nhân vật…" trong Cài đặt (main mở hộp thoại chọn file, service kiểm rồi chép). Nạp lúc khởi động, cài/gỡ xong thì nạp lại mọi cửa sổ; không tải qua mạng, không kênh cập nhật, không nạp nóng.
  3. **Nguồn nằm ngoài git**: `private/guest-pack/` (`.gitignore` có `/private/`) giữ mã vẽ (`fan*.py`), hình đã xuất, lời thoại, vùng bấm và thiết kế; gói đã đóng ở `private/guest-pack/dist/`. Công cụ đóng gói chung là `pnpm pack:characters`; `export.py` chỉ nạp module ngoài khi đặt `MASCOT_EXTRA_DIR`.
  4. **Gói là dữ liệu không tin cậy**: svg/css đi vào `innerHTML` và `<style>` của Shadow DOM, nên main kiểm bằng sơ đồ zod, giới hạn 30 MB, danh sách cấm (thẻ chủ động, thuộc tính `on…`, URL ngoài, `data:`, `@import`, escape CSS, thực thể HTML, bình luận/CDATA, `<style>`/`<set>`/`<animate>`/`<image>` trong svg, `:host`, thẻ bị cắt) và id không trùng nhân vật gốc hay tên thiết bị Windows. Danh sách cấm là lớp thứ nhất, CSP của các trang là lớp thứ hai (không đổi); checker độc lập đã thử các mẫu độc hại và các lỗ hổng tìm được đã bịt, có test.
  5. **Gỡ gói không đụng dữ liệu người dùng**: `pet_states.character_id` và túi đồ giữ nguyên; id lạ hiện như Bi, cài lại thì trở lại. Nhân vật chưa từng phát hành không cần mục hoàn xu trong `RETIRED_ACCESSORIES`.
  6. **Phát hành**: chỉ chủ dự án tự đưa file gói cho người được phép; không đưa vào bộ cài, không commit `private/`.
- **Đánh đổi**: `private/guest-pack/` là **bản duy nhất, chưa có quản lý phiên bản hay sao lưu** (một bản chép tạm nằm trong thư mục tạm của phiên làm việc) — cần chủ dự án quyết một kho git riêng hoặc sao lưu; thêm mã cơ chế công khai (loader, kiểm tra, UI, công cụ đóng gói); `CharacterId` thành `string` nên mất kiểm tra kiểu theo danh sách cố định cho id của gói; ai cài gói thì tên thú cưng mặc định của nhân vật gói giữ lại sau khi gỡ.
- **Thay thế đã cân nhắc**: xoá hẳn nhân vật khỏi app (mất công vẽ, trái ý chủ dự án); giữ trong repo nhưng chặn lúc build (hình vẫn nằm trong lịch sử git công khai); gói tải riêng có kênh cập nhật (quá phức tạp so với "đơn giản", cần máy chủ); đặt file gói ngay trong `userData` mà không có giao diện (khó dùng).

## #70 — Popup học nhanh xoay cả sổ từ (2026-12-08) — Đã quyết định

- **Bối cảnh**: mascot hỏi ôn bằng cách bốc trong nhóm thẻ đến hạn sớm nhất. Sổ đã lưu vài trăm từ thì popup vẫn lặp một vài từ đến hạn; phần còn lại không được hiện.
- **Quyết định**: một vòng (`src/shared/quickWords.ts`) đi qua mọi thẻ `en_vi` còn dùng. Lượt đầu không lặp. Từ đến hạn được hỏi (trắc nghiệm, chấm FSRS) và đứng trước; từ đang học, hay quên hoặc độ nhớ thấp có 3 suất, từ đến hạn còn lại 2 suất, suất thêm chỉ sau khi cả sổ đã hiện một lần và được rải cách nhau. Từ chưa đến hạn (kể cả từ mới vượt hạn mức ngày) hiện nghĩa, không chấm lịch. Khi không còn từ cần hỏi, cuối lượt đầu xen một từ mới. Bỏ qua thì từ đó về cuối vòng nếu không còn suất. Vòng chỉ nằm trong bộ nhớ, tắt app thì xáo lại. Từ vừa ôn vẫn ẩn theo `review.hideMinutes`.
- **Lý do**: kho lớn phải được xoay hết; từ yếu vẫn gặp thường hơn, nhưng không chiếm popup trước khi các từ khác xuất hiện.
- **Đánh đổi**: từ chưa đến hạn hiện nghĩa ngay (không kiểm tra nhớ) để khỏi đụng lịch FSRS; một vòng hàng trăm từ thì suất thêm của từ yếu đến khá muộn; vòng không sống sót qua lần tắt app.

## #71 — Lộ trình học cho hồ sơ trẻ em, học cùng con ở giao diện Học tập (2026-12-20) — Đã quyết định

- **Bối cảnh**: hồ sơ trẻ em chỉ có KidsApp (bản đồ, trò chơi) và không có lộ trình; trang Lộ trình chỉ có 5 khoá người lớn. Phụ huynh (tiếng Anh chưa giỏi) ngồi dạy con nên cần một lộ trình có thứ tự, tự chuyển khoá, và cần học luôn những câu mình nói với con.
- **Quyết định**: (1) khoá có trường `audience` (`adult` mặc định, `child`, `all`); `CourseService` lọc theo `isChild` của hồ sơ đang dùng, khoá `child` đứng trước khoá `all` ở hồ sơ trẻ em; khoá sai nhóm trả `NOT_FOUND`. (2) Bước khoá giữ nguyên là bài học thường (`<chương>.<bài>`), không thêm loại bước trỏ vào Kid Worlds. (3) Mục của khối `examples` và `sounds` thêm `picture` tuỳ chọn để có hình minh hoạ. (4) Lộ trình hằng ngày của hồ sơ trẻ em chỉ gồm ôn thẻ và các bước của khoá bé (bỏ mục kỹ năng yếu, luyện tập, TOEIC). (5) Mỗi bài là một buổi 10–15 phút, có phần từ vựng có hình cho bé và phần câu cho phụ huynh; chương `parenting` (12 bài) dùng chung cho khoá người lớn "Tiếng Anh cùng con" và khoá của bé. (6) Hồ sơ trẻ em mở thẳng giao diện Học tập; KidsApp mở bằng nút "Cho bé chơi" (không cần PIN), thoát KidsApp vẫn cần PIN; tab Phụ huynh và Cài đặt cần PIN khi vào.
- **Lý do**: dùng lại đường học và tiến độ của người lớn (không bảng mới, không migration, không kênh IPC); chủ dự án muốn học ở giao diện gốc, Kid Worlds tạm ít dùng.
- **Đánh đổi**: thời gian học trong giao diện Học tập không tính vào giới hạn phút/ngày của bé (có phụ huynh ngồi cùng); tiến độ bài phụ huynh lưu ở hồ sơ đang dùng, không ghi chéo hồ sơ; `foundation-a1` là khoá `all` nên bé bậc tiểu học tự sang khoá này sau khoá của bé; câu tiếng Anh chưa được người thật duyệt.
- **Bổ sung 2026-12-20 (ôn tập)**: bài học nền tảng của hồ sơ trẻ em, lần đầu đạt ≥ 70%, tạo thẻ ôn `pic:<id>` (hướng `audio_picture`, cùng cơ chế KidsApp) cho mọi `picture` ở khối `sounds` (`container.ts` `onFirstPass`; chống trùng ở chỗ gọi vì `introducePicture` không chống trùng; không bị hạn mức `kids.newPerDay`). `SrsService.defaultDirections()` cho hồ sơ trẻ em tính thêm `audio_picture` vào số thẻ đến hạn; `StudyService.toPictureCard` hiển thị thẻ hình ở trang ôn dạng "thấy từ + hình → chọn nghĩa" (không phải "nghe → chạm hình" của KidsApp, vì đổi sẽ phải sửa `StudyCardSchema`). Hệ quả: thẻ tạo từ bài học trừ vào `newLeftToday` của bản đồ Kid Worlds trong ngày; `pictureForWord` chọn hình theo chữ nên từ trùng chữ (orange màu/quả) hiện hình quả cam; "Đặt lại tiến độ" chỉ xử lý thẻ `en_vi`.
- **Bổ sung 2026-12-21 (ôn "nghe → chạm hình")**: thẻ hình ở trang ôn đổi sang "nghe → chạm hình" như KidsApp. `StudyCardSchema` có thêm hai trường tuỳ chọn `pictureId` và `pictureChoices` (4 id hình đã xáo, ưu tiên hình đã học, thiếu thì hình bất kỳ); thẻ khác không đổi, `direction` vẫn là `en_vi` (không thêm hướng mới để giữ nguyên `toDirection`, ô gõ và nhãn của các dạng thẻ cũ). Giao diện hiện hình theo `pictureId`, không tra `pictureForWord(lemma)` nữa → hết lỗi "màu cam hiện quả cam". Lựa chọn bỏ hình đọc giống đáp án (nghe "orange" không phân biệt được quả cam / màu cam). Thẻ hình luôn có lựa chọn hình, không phụ thuộc cài đặt `review.choices`. `StudyService.resetWord('pic:<id>')` đặt lại thẻ `audio_picture` và không gỡ thẻ nào khác. Sổ từ (`listCards`) chỉ liệt kê thẻ `en_vi` nên chưa có nút "Đặt lại tiến độ" cho thẻ hình trên giao diện. KidsApp (`KidsService.toCard`) vẫn có thể chọn hình cùng từ làm lựa chọn nhiễu — chưa sửa.
- Thiết kế: [superpowers/specs/2026-12-20-kids-learning-path-design.md](superpowers/specs/2026-12-20-kids-learning-path-design.md).

## #72 — Gói âm thanh bổ sung (add-on) thay vì tải lại cả gói (2026-12-21) — Đã quyết định

- **Bối cảnh**: gói âm thanh 1.9.0 nặng 360 MB. Mỗi lần thêm vài câu (ví dụ "Câu nói với con") mà tăng phiên bản gói thì người dùng phải tải lại toàn bộ.
- **Quyết định**: `packSpec` = `base` (gói đầy đủ) + `addons` (gói bổ sung theo thứ tự, mỗi gói chỉ chứa clip mới, manifest có `base` + `remove`). App chỉ tải phần còn thiếu khi gói gốc trùng phiên bản và các gói đã áp dụng là phần đầu của danh sách; ngược lại cài lại cả gói. Mỗi phần kiểm sha256 trước khi áp dụng, manifest gộp ghi tạm rồi đổi tên, marker ghi sau mỗi phần. Marker giữ trường `version` (= gói gốc) để bản app cũ vẫn thấy gói đã cài. Không đổi kênh IPC: `sizeBytes` của trạng thái là dung lượng sẽ tải.
- **Lý do**: không cần máy chủ hay so sánh từng file; định dạng zip giống gói gốc nên script build và trình cài dùng lại gần hết mã cũ.
- **Đánh đổi**: clip bị `remove` vẫn nằm trên đĩa tới lần cài lại gói gốc; danh sách `addons` chỉ được nối thêm ở cuối; gói bổ sung lớn dần thì phải cắt gói gốc mới (người dùng tải lại một lần) — [15 §6b](15-packaging-and-release.md).

## #73 — Bé xong khoá của bé thì chờ phụ huynh cho học khoá chung; Kho bài lọc chương theo hồ sơ (2026-12-21) — Đã quyết định

- **Bối cảnh**: khoá "Tiếng Anh cùng con" chỉ hiện với người lớn ở cuối danh sách nên phụ huynh khó thấy; Kho bài của người lớn lẫn các chương của bé; bé học xong khoá của bé thì tự bị chuyển sang Nền tảng A1 (khoá cho mọi người) mà bố mẹ không biết.
- **Quyết định**: (1) `english-with-kids` thành `all`, thứ tự 2; bài `parenting*.` gắn `forParent`, khoá toàn bài cho bố mẹ không bao giờ tự theo cho bé (quy tắc dùng chung `src/shared/coursePath.ts`). (2) Chương bài học có `audience`, `catalog()` lọc theo hồ sơ, `get(id)` không lọc. (3) Bé xong mọi khoá `child` → chờ phụ huynh nhập PIN ở trang Lộ trình; lựa chọn lưu theo hồ sơ ở cột mới `profiles.shared_courses_approved` (migration 0013), kênh `course:approve-shared`.
- **Lý do lưu ở `profiles`**: bảng `settings` là chung cho cả máy (PIN cũng lưu chung), không có chỗ lưu theo hồ sơ sẵn; một cột boolean là cách nhỏ nhất đúng nghĩa "theo hồ sơ", không để lại bản ghi mồ côi như một map id hồ sơ trong `settings`.
- **Đánh đổi**: kênh duyệt không nhận PIN; cổng PIN nằm ở giao diện (như trang Cài đặt/Phụ huynh) — đủ để chặn bé bấm nhầm, không phải bảo mật cao. Bé không có khoá `child` nào (không có file khoá của bé) cũng phải chờ phụ huynh. Chưa có nút thu hồi quyền.

## #74 — Tiếng Anh Anh/Úc: giữ nội dung Mỹ, chấp nhận chính tả/từ Anh và Úc khi chấm, ghi chú tuỳ chọn (2026-12-22) — Đã quyết định

- **Bối cảnh**: chủ dự án làm việc chủ yếu với người Úc; bài học dạy tiếng Anh Mỹ. Người học gõ "colour", "holiday" thì bị chấm gần đúng/sai. Cập nhật cùng ngày: tiếng Anh Úc gần với Anh-Anh nhưng không trùng hẳn, nên ghi chú và chấm bao cả tiếng Anh Anh.
- **Quyết định**: (1) nội dung bài học, gói âm thanh, TTS, prompt AI giữ nguyên tiếng Anh Mỹ, không có công tắc "đổi cả bài sang Úc". (2) Danh sách dùng chung `src/shared/auEnglish.ts`: cặp chính tả Mỹ → Úc (liệt kê từng từ và dạng chia, chỉ từ có trong `content/curated`) và cặp từ vựng Mỹ → Úc kèm ghi chú tiếng Việt. (3) Chỗ nào người học **gõ** tiếng Anh thì chính tả Úc luôn đúng: chuẩn hoá hai phía về dạng Mỹ ở `normalizeAnswer` (thẻ ôn, điền chỗ trống) và `normalizeWords` (nghe chép, dịch câu). Từ vựng Úc chỉ được nhận ở dạng dịch câu (`matchesTranslation` thêm đáp án thay thế bằng `auSynonyms`) và thẻ ôn Việt → Anh (`withAuAnswers`), không ở nghe chép / điền chỗ trống / thẻ nghe-gõ / điền từ, vì ở đó phải gõ đúng từ đã nghe hoặc có trong câu. (4) Ghi chú (`AuNote.vue`) bật bằng cài đặt `learning.auNotes` (giữ tên khoá cũ, nhãn "Ghi chú tiếng Anh Anh/Úc"), mặc định tắt; ghi chú là phần tử riêng, không đổi chữ gốc. Anh và Úc giống nhau → "Anh/Úc: holiday · colour"; khác nhau → "Úc: lollies · Anh: sweets". (5) Tiếng Anh Anh: chính tả Anh = Úc, trừ "programme" (Úc viết "program") — chỉ nhận khi chấm, không ghi chú. Từ vựng: mỗi cặp có dạng Úc và thêm dạng Anh (`uk`) khi khác; dạng Anh được nhận ở cùng chỗ với dạng Úc (dịch câu, thẻ Việt → Anh), kể cả sửa mạo từ ("a flat" cho "an apartment").

  | Mỹ | Úc | Anh |
  |---|---|---|
  | candy | lollies | sweets |
  | apartment | unit / apartment | flat |
  | sidewalk | footpath | pavement |
  | (french) fries | hot chips | chips |
  | appetizer | entree | starter |
  | soda | soft drink | fizzy drink |
  | undershirt | singlet | vest |
  | sweatpants | trackpants / trackies | joggers / tracksuit bottoms |
  | pants | (như Mỹ) | trousers — ở Anh "pants" là quần lót |
  | program | program | programme (chỉ chấm) |
- **Lý do**: gói âm thanh khoá theo đúng từng chữ của câu, đổi chữ là mất clip; nội dung dùng chung với người học tiếng Anh Mỹ; danh sách liệt kê (không quy tắc "-ize → -ise" chung) để không đụng `size`, `prize`, `seize`. Chấm theo chính tả Úc luôn bật vì không có hại cho người học kiểu Mỹ.
- **Loại cố ý**: từ mơ hồ hoặc nhiều nghĩa: `football` (ở Úc và Anh mỗi nơi một môn), `gas`, `trash`, `fall`, `store`, `line`, `truck`, `soccer`, `cooler`, `pickup`, `trunk`, `hood`, `downtown`, `kindergarten`. Không nhận `tyre`, `cheque`, `kerb`, `metre` vì từ Mỹ `tire`, `check`, `curb`, `meter` còn nghĩa khác (gõ "cheque" cho "kiểm tra" sẽ thành đúng). `license`/`practice` (Úc phân biệt danh từ/động từ), `dialog`, `donut`, `toward`, `learnt`… chỉ dùng khi chấm, không ghi chú. "analyses" không đổi sang "analyzes" (còn là số nhiều của "analysis").
- **Chặn nghĩa khác**: một số cặp có điều kiện ngữ cảnh: không ghi chú/không thay "cotton candy", "candy bar", "baking soda", "soda water", "power of attorney", "Attorney General", "out of the closet", "Mall" viết hoa giữa câu (tên riêng), "fries" sau chủ ngữ hoặc trước tân ngữ (động từ). Đáp án thay thế sửa "a/an" ngay trước từ mới (an apartment → a unit); so câu dịch vẫn phân biệt "a"/"an" (bài A1 dạy mạo từ); mọi bộ chuẩn hoá bỏ dấu (entrée = entree). Câu có nhiều chỗ thay quá 16 tổ hợp thì sinh từng chỗ riêng lẻ + một câu thay tất cả.
- **Đánh đổi**: danh sách phải cập nhật tay khi nội dung có từ mới; điều kiện ngữ cảnh chỉ là quy tắc chữ đơn giản nên vẫn có thể sót nghĩa khác hiếm gặp; quy tắc "a/an" dựa vào chữ cái đầu (có ngoại lệ "u" đọc /ju/).

## #75 — Claude CLI viết câu luyện theo lô, chạy nền, có công tắc riêng từng hồ sơ (2026-12-25) — Đã quyết định

- **Bối cảnh**: thẻ điền từ cần nhiều câu đúng nghĩa đã lưu, có bản dịch. Câu từ điển có thể lệch nghĩa và ít bản dịch ở bậc cao. Trước đây mọi lượt AI đều do người dùng bấm ([16](16-privacy-and-security.md)).
- **Quyết định**: `ClozeSentenceService` chạy nền sau `study:next`, mỗi lượt tối đa 6 từ, chỉ qua Claude Code CLI. Công tắc `review.aiSentences` mặc định tắt và lưu riêng từng hồ sơ, vì câu đã lưu là dữ liệu của người dùng hồ sơ đó. Giới hạn 5 lượt mỗi ngày, cách nhau 10 phút, chừa 10 lượt CLI cho tính năng người dùng tự bấm; lượt được ghi trước khi gọi để app tắt đột ngột cũng không gọi lại vô hạn. Lượt nền không xếp hàng sau yêu cầu của người dùng và xét lại sự đồng ý ngay trước khi gửi, để không gửi gì sau khi công tắc đã tắt. Kết quả lưu ở hai bảng mới (migration `0014`).
- **Lý do**: gọi lúc thẻ hiện ra thì phải chờ 3–4 giây trở lên và tốn một lượt mỗi thẻ; nút bấm mỗi lần thì người học phải nhớ bấm. Gọi theo lô rồi lưu lại thì phiên ôn không bao giờ chờ AI.
- **Thứ tự thử**: từ chưa thử, rồi từ thử lâu nhất, rồi từ sắp đến hạn. Lỗi nào cũng ghi thời điểm thử, nhưng chỉ tính lần thử khi Claude đã trả lời (tối đa 2), nên một lô bị từ chối không chặn các từ khác và lỗi mạng không làm mất lượt của từ.
- **Đánh đổi**: đây là ngoại lệ duy nhất của quy tắc "chỉ gửi khi bấm"; bộ lọc câu nhạy cảm không nhận ra được tên người hay chuyện riêng ([16 §5](16-privacy-and-security.md)). Câu AI chưa có người duyệt nên có nút bỏ câu; từ đã bỏ hết câu không được viết lại.
- Thiết kế: [superpowers/specs/2026-12-25-cloze-sentence-rotation-design.md](superpowers/specs/2026-12-25-cloze-sentence-rotation-design.md).
