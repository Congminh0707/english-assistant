# 17 — Bảng số liệu (nguồn duy nhất cho các con số)

Mọi con số có thể thay đổi theo thời gian (số từ, số bài, dung lượng pack, số test…) **ghi ở đây**; các tài liệu khác chỉ nêu số liệu **lịch sử** (kèm ngày) hoặc trỏ về trang này. Số liệu **đo bằng lệnh**, không ước lượng bằng tay.

## Cách cập nhật (bắt buộc)

Chạy lại và sửa bảng bên dưới **mỗi khi**: build content pack mới, thêm/xoá nội dung trong `content/curated/`, thêm kênh IPC/migration/nhân vật/vật phẩm, đổi phiên bản, hoặc trước mỗi lần phát hành.

```bash
pnpm content:stats     # từ điển: số từ, nghĩa Việt, câu, dạng từ, từ nhạy cảm, nghĩa AI sinh (đọc pack mới nhất trong content/packs)
pnpm stats             # app: phiên bản, bài học/đọc/nghe/ngữ pháp…, nhân vật, vật phẩm, kênh IPC, migration
pnpm lint && pnpm test # số file/số test ở cuối kết quả
pnpm content:validate --release   # kiểm tra nghĩa AI sinh đã `approved` (in số từ AI sinh)
```

Sau khi sửa bảng, cập nhật cột **Đo ngày** và (nếu đổi) nhắc lại trong mục tương ứng của [09 §10.3](09-content-pipeline.md) / [14](14-roadmap.md).

## 1. App

| Hạng mục                                       | Giá trị                                                                                     | Đo bằng      | Đo ngày    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------ | ---------- |
| Phiên bản app                                  | 2.9.0                                                                                       | `pnpm stats` | 2026-12-22 |
| Test (Vitest)                                  | 1300 test / 96 file                                                                         | `pnpm test`  | 2026-12-28 |
| Kênh IPC                                       | 134 invoke · 7 send · 14 event                                                              | `pnpm stats` | 2026-12-25 |
| Tạo bù thẻ điền từ cho 1000 từ đã thuộc (gói 1.7.0) | main bị chặn lâu nhất 34–49 ms mỗi lần, tổng 1,6–2,1 giây; trước khi chia lô là một lần 1,5–1,9 giây (2,9–3,6 giây khi đo trong app). Hồ sơ trẻ em: lâu nhất 84–121 ms, tổng khoảng 60 giây vì mỗi từ phải lọc câu nhạy cảm; từ 2026-12-28 danh sách câu nhạy cảm chỉ tính một lần cho mỗi gói, riêng phần chọn câu cho 1000 từ còn 3,5 giây (chưa đo lại cả việc tạo thẻ) | script tạm chạy `SrsService` thật bằng Node với `user.db` thử, chưa đo lại trong app | 2026-12-25 |
| Migration DB (Drizzle)                         | 15 (`0000`–`0014`)                                                                          | `pnpm stats` | 2026-12-25 |
| Nhân vật thú cưng                              | 5 gốc (Bi, Lupo, Draco, Robo, Kitsu) + nhân vật của gói nhân vật cài bằng tay (không nằm trong repo: [05 §12](05-mascot-system.md), [decisions #69](decisions.md)) | `pnpm stats` | 2026-11-15 |
| Dáng vector mỗi nhân vật | 19 dáng × 4 giai đoạn vẽ riêng + trứng = 77 hình mỗi con (mascot v4, xem 05; nhân vật của gói cũng đủ 19 dáng, kiểm lúc đóng gói) | `pnpm stats` | 2026-11-13 |
| Vật phẩm cửa hàng                              | 46 = 17 đồ ăn + 25 phụ kiện (5 vị trí, vẽ riêng cho từng con) + 4 nhân vật bán (gốc); nhân vật của gói cài thêm vào cửa hàng lúc chạy | `pnpm stats` | 2026-11-13 |

## 2. Nội dung tự soạn (`content/curated/`)

| Hạng mục               | Số lượng                                         | Ghi chú                                                                          | Đo ngày    |
| ---------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------- | ---------- |
| Bài học nền tảng       | 185 bài / 20 chương / 1872 bài tập               | thêm 2026-12-20 cho học cùng con: `parenting` (12 bài), `parenting2` (4), `parenting3` (3) cho phụ huynh; `kidsletters` (10: bảng chữ cái + ôn), `kidstown` (21) + `kidsreviewtown` (7), `kidsbasics` (9), `kidsvn` (28), `kidsworld` (21) cho bé; trước đó chữ cái–phát âm, mẫu câu, các thì, cấu trúc, giao tiếp, hình minh hoạ, luyện nói, luyện viết (6 bài: 25 câu dịch + 6 đề viết), trả lời câu hỏi bằng giọng nói (6 bài: 26 câu `respond`) | 2026-12-20 |
| Điểm ngữ pháp          | 56                                               |                                                                                  | 2026-11-05 |
| Bài đọc                | 74 bài; 51 bài B1–C2 có 481 bài tập              | 51 bài B1–C2 soạn lại 2026-11-12: 46 `headings`, 51 `summary`, 199 `mcq` (61 suy luận, 51 từ trong ngữ cảnh, 40 mục đích, 31 ý chính), 145 `tf`, 40 `gap`; đáp án được giải độc lập khớp 481/481; đáp án đúng là lựa chọn dài nhất ở 76/199 `mcq` | 2026-11-12 |
| Bài nghe               | 58                                               | đọc bằng TTS; có gói audio MP3 tạo sẵn tải thêm (12 bài VOA dùng bản thu thật)   | 2026-11-11 |
| Sổ mẫu câu             | 108 mẫu câu                                      |                                                                                  | 2026-10-22 |
| Đề viết tự do          | 30 đề (A1 8 · A2 8 · B1 7 · B2 7)                | `content/curated/free-writing/topics.json`, tự soạn, xem 07 "Viết tự do"          | 2026-11-11 |
| Câu kiểm tra đầu vào   | 60                                               |                                                                                  | 2026-10-22 |
| Hoạt động trẻ em       | 25                                               |                                                                                  | 2026-10-22 |
| Bản đồ thế giới của bé | 37 nơi / 337 từ / 21 công trình voxel            | tầng 1 VN 12×10, 6 nước 6×7, 9 kỳ quan 9×3, Làng của bé 7×16, Màu-số-hình 3×12 (docs/28); cả 37 nơi đã duyệt; 10 nơi `town`/`basics` được chủ dự án duyệt 2026-11-06 (`reviewed: true`) | 2026-11-05 |
| Hình từ (bé)           | 337 = pixel tự vẽ + Twemoji + thẻ ChatGPT                      | `ALL_PICTURE_IDS`                                                                | 2026-11-01 |
| Hình từ vector (bé)    | 189/189 (mọi hình từ), ưu tiên hơn pixel/Twemoji | `pnpm stats` (`src/renderer/shared/art/pictures/`)                               | 2026-11-01 |
| Khoá học               | 10 khoá / 58 unit                                | 5 khoá người lớn cũ + `english-with-kids` (người lớn, 6 chương, 19 bài phụ huynh) + 4 khoá cho bé (`audience: child`): `kids-letters` (12 bước), `kids-start` (35), `kids-explore` (41), `kids-world` (29) = 117 bước, ≈ 21,6 giờ, phủ 337/337 từ có hình của Kid Worlds; `foundation-a1` là `all` (bé tiểu học sang khoá này sau khoá của bé). Không thêm chương vào `foundation-a1`/`communication-a2` để không kéo lùi tiến độ người lớn | 2026-12-20 |
| Video (YouTube nhúng) | 12 video / 12 câu hỏi (mỗi video 1 câu ở cuối)   | `content/curated/videos/`; 8 video VOA đầy đủ, 4 đoạn podcast VOA; chỉ nhúng, không tải | 2026-11-05 |
| Ngân hàng TOEIC        | 267 câu / 7 Part (12·45·45·36·45·24·60)          | `content/curated/toeic/`; đủ mini + full; AI sinh + AI tự duyệt, đo bằng `ToeicBank.info()` | 2026-11-05 |

Tất cả do AI soạn, **chưa có giáo viên người thật duyệt** ([08](08-content-sources.md)).

## 3. Từ điển (`core-dictionary` 1.7.0 — `pnpm content:stats`, đo 2026-11-06; đo lại 2026-11-12 trước bản 2.4.0, không đổi)

| Hạng mục                               | Số lượng                                                                                                                                                                                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| File `.eapack` / `content.db` giải nén | 29,1 MB / 155,0 MB                                                                                                                                                                                                                                                                                |
| Mục từ (`words`)                       | **43.434**                                                                                                                                                                                                                                                                                        |
| — trong top 10k (`freq_rank ≤ 10.000`) | 10.000, 9.999 có nghĩa Việt (1 từ chưa có)                                                                                                                                                                                                                                                               |
| — ngoài top 10k                        | 33.434: 32.459 có nghĩa Việt, **975 chưa có nghĩa Việt**                                                                                                                                                                                                                                        |
| Từ có nghĩa Việt (`vi_short`)          | 42.458 (97,8 %)                                                                                                                                                                                                                                                                                     |
| Từ có IPA Mỹ                           | 36.926                                                                                                                                                                                                                                                                                            |
| Từ dùng nghĩa Việt **AI sinh**         | 31.262 (5.536 trong top 10k), tất cả `approved` (`validate --release` đạt). File curated `vi-generated.json` có 32.933 mục: 31.925 `approved`, 0 `draft`, 1.008 `rejected` (đo 2026-11-06; 31.925 `approved` gồm 3.240 mục `replace` của vi-recheck); đã sinh đủ, 0 từ chưa sinh. Pack 1.7.0 đã build lại sau khi duyệt hết (2026-11-06). Người duyệt (`review.by`): `gpt-6` 29.912 mục (AI), `Minh` 2.864, `claude-cli-review` 123, `claude-cli (user-delegated)` 34; chủ dự án xác nhận đã approve toàn bộ (2026-11-06) |
| Từ gắn cờ nhạy cảm (`sensitive`)       | 562 (106 liệt kê tay trong `sensitive-words.json` + tự gắn cho từ mới có nhãn tục/xúc phạm)                                                                                                                                                                                                       |
| Dạng từ (`word_forms`)                 | 78.334                                                                                                                                                                                                                                                                                            |
| Câu (`sentences`) / có bản dịch Việt   | 77.446 / 19.594                                                                                                                                                                                                                                                                                   |
| `sentence_words`                       | 368.213                                                                                                                                                                                                                                                                                           |
| Decks                                  | 12                                                                                                                                                                                                                                                                                                |

Các bản trước (1.0.0 → 1.2.0) ghi ở [09 §10.3](09-content-pipeline.md) như lịch sử.

## 4. Model offline tải thêm (app hiển thị theo MiB; docs ghi MB thập phân kèm MiB)

| Model                      | Kích thước tải                                                      | Ghi chú                                                                                         |
| -------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| opus-mt en→vi / vi→en      | ~107 MB (102 MiB) mỗi chiều                                         | dịch nhanh, chất lượng trung bình                                                               |
| NLLB-200 (chất lượng cao)  | ~870 MB (831 MiB); **không còn dùng từ 2026-11-12** ([decisions #65](decisions.md)), chỉ còn nút xoá nếu file còn trên máy | đã bỏ `translate.highQuality`                                                                       |
| Whisper base.en            | ~80 MB                                                              | chấm nói                                                                                        |
| wav2vec2 phoneme int8      | ~355 MB; **không còn mời tải từ 2026-11-12** ([decisions #65](decisions.md)), ai đã tải vẫn dùng và xoá được | chấm âm vị                                                                          |
| Gói audio bài nghe         | 360,0 MB (359.983.378 byte, 19 085 đoạn: bài nghe Anh + Mỹ gồm B2–C2, từ/câu trẻ em × 4 tốc độ, bài học + ngữ pháp + bài đọc + cụm từ + TOEIC Part 1–4 + kiểm tra nghe + Luyện viết + Trả lời câu hỏi + bài của bé và khoá Tiếng Anh cùng con, 12 bản thu thật) | gói `listening-audio-1.9.0` đã đăng 2026-12-21 (đo 2026-12-21; bản cũ 1.8.0 là 274,4 MB, 12 176 đoạn). Gói bổ sung `listening-audio-1.9.1`: 9.217 byte, 1 đoạn (câu "Time to stop." của bảng Câu nói với con), đăng 2026-12-21 |
| Đoạn âm thanh cần cho gói (`--list`) | 19 085 (+6 909 so với gói 1.8.0: tạo mới 6 913 đoạn cho bài của bé + khoá Tiếng Anh cùng con, 4 đoạn cũ không còn trong danh sách; gói 1.9.0 build 2026-12-21 có đủ 19 085 đoạn). Lịch sử: 12 176 ở gói 1.8.0 (+288 so với gói 1.7.0: +78 ví dụ + lời giải `gap`/`order` của 6 bài Luyện viết, +210 của 6 bài Trả lời câu hỏi — câu hỏi 0,9/0,6, câu trả lời mẫu, ví dụ, lời giải; gói 1.8.0 build 2026-11-12 có đủ 12 176 đoạn) | `node scripts/audio/build-listening-audio.mjs --list`, đo 2026-12-21 |
| Gói bản đồ bé `kids-world` | 📋 chưa build — đo khi build ([19 §6](19-kids-world.md))            | mục tiêu ≤ 50 MB                                                                                |
| Bản đồ bé: fps đo trong app thật (2026-11-01, 1600×900, máy dev, hồ sơ trẻ em mới) | 2D cao 56, 2D thấp 56, 3D cao 56, 3D thấp 56, quả cầu cao 56 | đếm `requestAnimationFrame` trong 5 giây; chưa đo trên máy yếu thật. Tự hạ khi dưới 24 fps ([19](19-kids-world.md)) |
| Gói sprite thú cưng 288px  | đã bỏ 2026-11-01 (decisions #45); bộ cài không còn sprite pixel, thú cưng vector `art/pets` 5 file = 5.402 KB (bi 837, kitsu 1.854, draco 1.146, robo 581, lupo 984); nhân vật của gói nhân vật không nằm trong bộ cài (gói riêng của chủ dự án: 5,37 MB, không công khai) | `pnpm mascot` | 2026-11-15 |

> Các kích thước model lấy từ `modelFiles.ts` / manifest; đổi model → đo lại và sửa bảng.
