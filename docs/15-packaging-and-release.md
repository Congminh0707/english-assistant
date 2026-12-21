# 15 — Đóng gói & phát hành

## 1. Build installer cho Windows

Dùng **electron-builder** với target **NSIS** (installer `.exe` quen thuộc).

`electron-builder.yml` (tối thiểu):

```yaml
appId: net.gonbi.englishassistant # đổi theo domain thật
productName: English Assistant
directories:
  buildResources: resources
  output: dist
files: # danh sách CHO PHÉP — đừng đổi sang kiểu loại trừ:
  - out/**/* # code đã build bởi electron-vite (node_modules production tự thêm)
  - '!**/*.map' # kiểu loại trừ từng cuốn cả .claude/worktrees vào app → installer ~1 GB
asarUnpack:
  - '**/node_modules/better-sqlite3/**' # native module phải nằm ngoài asar
extraResources:
  - from: src/main/db/migrations # migration của user.db
    to: migrations
  - from: content/packs # .eapack do pipeline build (pnpm content:build) — phải có trước khi build installer
    to: packs
    filter: ['*.eapack']
win:
  target:
    - target: nsis
      arch: [x64]
  icon: resources/icon.ico
nsis:
  oneClick: false
  perMachine: false # cài cho user hiện tại, không cần quyền admin
  allowToChangeInstallationDirectory: true
  createDesktopShortcut: true
  shortcutName: English Assistant
publish:
  provider: github # dùng GitHub Releases cho auto-update
  owner: <github-user>
  repo: english-assistant
```

Lệnh:

```powershell
pnpm build:win
```

Kết quả trong `dist/`: `English Assistant Setup x.y.z.exe`, `latest.yml` (cho auto-update), `.blockmap`.

> Content pack lớn (TOEIC, IELTS, B2+) **không** đưa vào installer — tải trong app để installer gọn (< 150 MB).

> ⚠️ **Icon khay hệ thống:** main nạp `resources/icon.png` qua `?asset` (đường dẫn `<asar>/resources/icon.png` khi đã đóng gói). File này phải nằm trong `files` của `electron-builder.yml` — từng thiếu nên icon khay bị trống ở bản cài (2026-10-20, đã sửa). Sau mỗi lần đổi cấu hình `files`, kiểm tra: `pnpm exec electron-builder --win --dir` rồi xem `dist/win-unpacked/resources/app.asar.unpacked/resources/icon.png`.

## 2. Đường dẫn khi chạy

| Thứ                | Dev                       | Production                                                              |
| ------------------ | ------------------------- | ----------------------------------------------------------------------- |
| Code               | `src/` qua Vite           | `resources/app.asar`                                                    |
| Pack đi kèm        | `content/packs/bundled`   | `process.resourcesPath + '/packs'` → copy sang `userData/packs` lần đầu |
| Dữ liệu người dùng | `app.getPath('userData')` | `%APPDATA%\english-assistant\`                                          |
| Model AI           | `userData/models`         | như dev                                                                 |
| Log                | `userData/logs`           | như dev                                                                 |

Luôn dùng helper `paths.ts` thay vì viết cứng đường dẫn.

## 3. Phiên bản & changelog

- Semantic Versioning: `MAJOR.MINOR.PATCH` (`0.x` trong giai đoạn trước phát hành rộng).
- Version nằm trong `package.json`. Ghi `CHANGELOG.md` (tiếng Việt) mỗi lần phát hành.
- Content pack có version riêng, độc lập với app; `schemaVersion` của pack phải tương thích với app (app khai báo `SUPPORTED_PACK_SCHEMA = [1]`).

## 4. Auto-update

> ✅ **Đã làm** (`src/main/system/UpdateManager.ts`): kiểm tra GitHub Releases sau 45 giây khi mở app và mỗi 6 giờ (cài đặt `app.autoUpdate`, mặc định bật; chỉ bản đã đóng gói). Không tự tải hay tự cài: Cài đặt → Cập nhật hiện "có bản mới (~x MB)" → người dùng bấm tải → "Khởi động lại để cài". Phát hành: `GH_TOKEN=<token> pnpm release:win` (electron-builder đẩy installer + `latest.yml` + `.blockmap` lên GitHub Release của tag trùng version trong `package.json`). Kênh `beta` và thông báo qua mascot để sau.

- `electron-updater` kiểm tra GitHub Releases khi khởi động + mỗi 6 giờ.
- Tải nền, hỏi người dùng "Cập nhật khi thoát app?" — mascot báo bằng bong bóng thay vì dialog hệ thống.
- Kênh: `latest` (ổn định) và `beta` (tuỳ chọn trong Cài đặt).
- Migration DB chạy tự động sau cập nhật; **`user.db` được sao lưu trước khi migrate** (✅ `backupBeforeMigrate` trong `src/main/db/client.ts`: chỉ khi còn migration chưa áp dụng, lưu `user.db.bak-<yyyymmddhhmmss>` cạnh file gốc, giữ 3 bản gần nhất).

## 5. Code signing

- Chưa ký số → Windows SmartScreen hiện cảnh báo "Windows protected your PC". Chấp nhận được khi thử nghiệm nội bộ.
- Phát hành rộng: mua chứng chỉ code signing (OV/EV) hoặc dùng dịch vụ ký trên cloud (ví dụ Azure Trusted Signing) và cấu hình trong electron-builder. Ghi quyết định vào [decisions.md](decisions.md).

## 6. CI phát hành (GitHub Actions)

> ✅ **Đã làm (2026-10-20):** `.github/workflows/release.yml` (chưa chạy thử trên GitHub). Không ký số (quyết định của chủ dự án — bàn lại khi cần).

**Chỉ chạy khi push lên nhánh `release`.** Cách phát hành một phiên bản:

1. Trên `master`: tăng `version` trong `package.json` (semver `x.y.z`), commit.
2. Đẩy sang nhánh phát hành: `git push origin master:release`. **Không push tag** — workflow tự tạo release và tag `v<version>` (trỏ đúng commit vừa push).

**Chỉ phát hành khi có version mới** (`scripts/release/check-version.mjs`, chạy thử trên máy: `node scripts/release/check-version.mjs`): so `version` trong package.json với các tag `v*` hiện có.

- Chưa có tag `v<version>` → phát hành.
- Đã có tag đó → workflow dừng ngay, thành công, không build/không đăng gì (push `release` mà không đổi version thì vô hại).
- Version thấp hơn tag cao nhất → lỗi (nhắc tăng version). Version không đúng semver → lỗi. Nếu có `CHANGELOG.md` thì phải có mục cho version mới.

**Các job** (tách riêng để lỗi ở đâu chạy lại đúng chỗ đó): `version` → song song `lint` / `typecheck` / `test` / `content-pack` (tải + kiểm tra sha256) → `build` (windows, `pnpm build:win`, cần cả 4 job trên xanh) → `publish` (`gh release create v<version>` kèm `*-setup.exe`, `*.blockmap`, `latest.yml`; electron-updater đọc `latest.yml`; đánh dấu "latest", **công khai ngay**).
Job lỗi: vào lần chạy trên tab Actions → **Re-run failed jobs** (chỉ chạy lại job lỗi và các job phụ thuộc; job đã xanh giữ nguyên; artifact `content-pack`/`installer` giữ 7 ngày). Nếu `publish` đã tạo release rồi mà muốn làm lại cùng version: xoá release + tag (`gh release delete v1.0.1 --cleanup-tag`) rồi push lại `release`.

**Content pack (làm một lần):** file `content/packs/core-dictionary-*.eapack` (~26 MB) bị `.gitignore` nên CI không có sẵn; workflow tải nó từ một release phụ có tag `content-pack-1.7.0` (biến `CONTENT_PACK_TAG` trong workflow) và kiểm tra sha256. Tải lên một lần từ máy có pack (chỉ đưa file của đúng version — workflow tải theo mẫu `core-dictionary-*`):

```powershell
gh release create content-pack-1.7.0 content/packs/core-dictionary-1.7.0.eapack content/packs/core-dictionary-1.7.0.eapack.sha256 --prerelease --title "Content pack 1.7.0" --notes "Gói từ điển đi kèm bản cài (không phải bản app)"
```

Release này là `--prerelease` và tag `content-pack-*` không bị `check-version` coi là version app (chỉ tag `v*`), nên không ảnh hưởng auto-update. Khi build lại pack với version mới: tải lên release mới và đổi `CONTENT_PACK_TAG`. Repo đang công khai: pack gồm dữ liệu CC BY-SA/Wiktionary nên cần giữ ghi công trong app (docs/08).

## 6b. Gói âm thanh bài nghe (tải thêm)

Không nằm trong bộ cài. Gói chứa mọi câu tĩnh app đọc to (bài nghe, bài học/ngữ pháp/bài đọc, TOEIC Part 1–4, câu nghe của bài kiểm tra trình độ, sổ tay mẫu câu, chế độ trẻ em, câu thử giọng — bảng nguồn ở [11 §3](11-ai-and-speech.md#3-đọc-to-tts)). Tạo và đăng khi một trong các nội dung đó đổi (hoặc lần đầu):

0. Có bản thu thật mới/thay thế trong `content/curated/listening-audio/` thì chuẩn hoá âm lượng trước (cần ffmpeg): `node scripts/audio/normalize-recordings.mjs` (đích -22 LUFS như giọng Kokoro, true peak <= -1,5 dBTP; `--check` chỉ đo; chạy lại an toàn). Xem [decisions #58](decisions.md).
1. Bật "Giọng tự nhiên" trong app một lần để có model Kokoro trong `%APPDATA%/english-assistant/models`.
2. Xem trước số clip theo từng nguồn (không tạo âm thanh, vài giây): `node scripts/audio/build-listening-audio.mjs --list`.
   Build: `node scripts/audio/build-listening-audio.mjs <ver> --base <zip gói cũ>` (`--base` dùng lại clip trùng khoá, chỉ tạo phần thiếu; không có gói cũ thì bỏ `--base`) → `content/.build/audio/listening-audio-<ver>.zip` + `.sha256`.
   Tốc độ đo trên i5-12400F ngày 2026-12-20: ~1,5 giây/clip (CPU 6 nhân đã bão hoà, `--jobs` không nhanh hơn) — gói 1.9.0 thêm 6 913 clip mới mất khoảng 3 giờ. Nên thêm `--cache content/.build/audio/cache-<ver>`: mỗi clip xong được ghi ra thư mục đó, chạy lại cùng lệnh thì làm tiếp từ chỗ dừng (không có `--cache` thì ngắt giữa chừng là mất hết, vì zip chỉ ghi ở cuối). `--jobs <n>` tạo n clip song song (chỉ có ích khi CPU còn nhàn rỗi).
3. Đăng lên release phụ (pre-release, không ảnh hưởng auto-update): `gh release create listening-audio-<ver> content/.build/audio/listening-audio-<ver>.zip content/.build/audio/listening-audio-<ver>.zip.sha256 --prerelease --title "Listening audio <ver>"`.
4. Điền `size` + `sha256` thật vào `src/main/audio/packSpec.ts` (bắt buộc: app từ chối gói sai kích thước/sha256), rồi phát hành app như bình thường.
   Đổi nội dung: chỉ thêm câu → làm gói bổ sung (bên dưới); cắt gói gốc mới → build lại, đổi `BASE_VERSION` trong `packSpec.ts` và tag release mới.

**Gói bổ sung (add-on) — cách phát hành thường dùng khi chỉ thêm nội dung** (từ 2026-12-21, [decisions #72](decisions.md)). Người đã có gói gốc chỉ tải phần mới thay vì tải lại ~360 MB:

1. Xem trước: `node scripts/audio/build-listening-audio.mjs <ver> --list --addon-from content/.build/audio/listening-audio-<gốc>.zip [--addons <zip bổ sung trước>,<...>]` — in số clip mới và số khoá bỏ. `--addons` liệt kê **mọi** gói bổ sung đã phát hành, đúng thứ tự trong `packSpec.ts`.
2. Build: cùng lệnh, bỏ `--list`, thêm `--cache content/.build/audio/cache-<ver>` → `content/.build/audio/listening-audio-<ver>.zip` + `.sha256`. Zip chỉ chứa clip có khoá chưa nằm trong gói gốc + các gói bổ sung trước; manifest có `base` = phiên bản gói gốc và `remove` = khoá không còn dùng (clip cũ vẫn nằm trên đĩa người dùng, chỉ bỏ khỏi manifest). `--addon-from` không dùng chung với `--base`.
3. Đăng release phụ `listening-audio-<ver>` như bước 3 ở trên.
4. Thêm một mục **vào cuối** `ADDONS` trong `src/main/audio/packSpec.ts`: `{ version: '<ver>', url: packUrl('<ver>'), size: <byte thật>, sha256: '<thật>' }`. Không sửa `BASE`, không đổi thứ tự hay xoá mục cũ (lệch thứ tự thì app cài lại cả gói). Rồi phát hành app như bình thường.
5. Khi tổng các gói bổ sung lớn dần (ví dụ > 20–25% gói gốc) hoặc có nhiều `remove`: cắt **gói gốc mới** bằng chế độ đầy đủ (`--base <zip gốc cũ>` để dùng lại clip), đổi `BASE_VERSION`/`size`/`sha256` và làm rỗng `ADDONS`. Người dùng cũ khi đó tải lại cả gói một lần.

## 6c. Gói sprite thú cưng 288px (tải thêm) — đã bỏ 2026-11-01

> Không còn gói này (decisions #45); phần dưới chỉ là lịch sử. Release `pet-sprites-hires-*` có thể để nguyên hoặc xoá.

Không nằm trong bộ cài (bộ cài chỉ có sprite 96px). Tạo và đăng khi nhân vật/phụ kiện đổi:

1. `SPRITE_SCALE=3 SPRITE_OUT=content/.build/sprites-hires node scripts/sprites/make-characters.mjs` (~45 phút).
2. `node scripts/sprites/build-hires-pack.mjs 1.0.0` → `content/.build/pet-sprites-hires-1.0.0.zip` + `.sha256` (in ra size + sha256).
3. Đăng lên release phụ (pre-release, không ảnh hưởng auto-update): `gh release create pet-sprites-hires-1.0.0 content/.build/pet-sprites-hires-1.0.0.zip content/.build/pet-sprites-hires-1.0.0.zip.sha256 --prerelease --title "Pet sprites 288px 1.0.0" --notes "Gói sprite độ phân giải cao (tải thêm)"`.
4. Điền `size` + `sha256` thật vào `src/main/sprites/packSpec.ts` (app từ chối gói sai kích thước/sha256), rồi phát hành app như bình thường.
   Đổi nội dung: build lại, tăng `VERSION` trong `packSpec.ts` và dùng tag release mới.

## 6d. Gói bản đồ thế giới của bé `kids-world` (📋 chưa làm)

Tài nguyên bản đồ 3D + âm thanh nền ([19 §6](19-kids-world.md), [decisions #36](decisions.md)), cùng cơ chế với gói sprite 288px: build bằng script → zip + `.sha256` → release phụ `kids-world-<ver>` (pre-release) → điền `size` + `sha256` vào `src/main/world/packSpec.ts`. Lệnh cụ thể ghi khi làm.

## 6d. Cập nhật content và gói tải thêm cho người đã cài

- **Từ điển (content pack đi kèm bộ cài):** tự cập nhật. Mỗi lần khởi động `ContentPackService.ensureBundled` cài bản đi kèm nếu mới hơn bản đang dùng; người dùng chỉ cần cập nhật app (auto-update). Từ đã lưu giữ nguyên vì tham chiếu theo word id.
- **Gói tải thêm (âm thanh bài nghe, sprite 288px):** đổi `VERSION` trong `packSpec.ts` thì app mới coi bản đã cài là **cũ nhưng vẫn dùng được** (`updateAvailable`): panel Cài đặt hiện nhãn "Có bản mới" + nút **Cập nhật (… MB)**. **Không tự tải ngầm** (gói lớn, tốn dữ liệu); người dùng bấm mới tải, tải lỗi/huỷ thì bản cũ còn nguyên. Khi cập nhật xong, cửa sổ mascot/Học tập nạp lại ảnh mới. Muốn buộc người dùng có bản mới (đổi định dạng không tương thích) → đổi `id`/cấu trúc gói thì bản cũ không còn hợp lệ.

## 7. Checklist trước mỗi bản phát hành

- [ ] Cài mới trên Windows 10 và 11 sạch (máy ảo).
- [ ] Nâng cấp từ bản trước: dữ liệu người dùng còn nguyên, migration chạy OK.
- [ ] Mascot: checklist ở [05](05-mascot-system.md#9-kiểm-thử-thủ-công-cho-mascot-checklist).
- [ ] Dịch offline hoạt động khi ngắt mạng.
- [ ] Gỡ cài đặt sạch (hỏi có xoá dữ liệu người dùng không).
- [ ] Màn hình "Giấy phép & ghi công" hiển thị đủ nguồn của các pack.
- [ ] CHANGELOG cập nhật.
- [ ] Nội dung có câu đọc to đã đổi → build lại gói âm thanh (§6b, xem trước bằng `--list`) và cập nhật `packSpec.ts`.
