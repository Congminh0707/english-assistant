# Lộ trình học cho hồ sơ trẻ em, học cùng con (thiết kế)

Ngày: 2026-12-20. Trạng thái: **chủ dự án đã duyệt** (phương án C, hai đề xuất cuối). Nhánh: `feat/kids-learning-path`.

## 1. Mục đích

Chủ dự án (phụ huynh, tiếng Anh chưa giỏi) dạy con tiếng Anh. Hồ sơ trẻ em hiện **không có lộ trình**: giao diện của bé (KidsApp) là bản đồ và trò chơi, còn trang Lộ trình chỉ có 5 khoá người lớn (A1 → C2). Vì vậy việc ngồi học cùng con đang khó.

Cần một lộ trình như hồ sơ người lớn: học xong khoá này thì tự sang khoá kế tiếp, mỗi buổi 10–15 phút ngồi cùng con. Bé học từ qua hình. Phụ huynh học luôn những câu mình cần nói với con ("What is this?", "Pick one!", "Well done!"), rồi dùng ngay trong buổi đó.

## 2. Mục tiêu, không làm, tránh

**Mục tiêu**
- Hồ sơ trẻ em có khoá riêng, có thứ tự, tự chuyển khoá, có tiến độ và lộ trình hằng ngày.
- Mỗi buổi học ghép từ vựng có hình của bé với câu của phụ huynh.
- Hồ sơ người lớn có khoá "Tiếng Anh cùng con" và có bài trò chuyện với con trong lộ trình.
- Học ngay trong giao diện Học tập (giao diện gốc). KidsApp chỉ mở bằng nút "Cho bé chơi".

**Không làm**
- Không sửa KidsApp, `KidsGame`, `KidsVisit`, `KidsActivity`, bản đồ Kid Worlds.
- Không thêm bảng DB, migration hay kênh IPC.
- Không đổi luật mở tầng của Kid Worlds.

**Tránh**
- Bé ngồi một mình mở được trang Phụ huynh hoặc Cài đặt.
- Hồ sơ trẻ em thấy bài người lớn qua mục "kỹ năng yếu" của lộ trình hằng ngày.

## 3. Các phương án đã cân nhắc

- **A. Chỉ thêm bài học mới trong định dạng bài học hiện tại.** Rẻ, nhưng không có chỗ cho hình ở phần giải thích và không có khoá riêng cho bé.
- **B. Bước khoá trỏ tới `KidsVisit` / `KidsActivity` trong giao diện Học tập.** Bị loại: chủ dự án muốn học ngay ở giao diện gốc, Kid Worlds tạm ít dùng. Còn vướng id hai dấu chấm (`kids.place.<id>`).
- **C (đã chọn).** Khoá cho bé gồm bài học thường có hình, xen bài "Học cùng con" cho phụ huynh. Cùng bộ bài này dùng cho khoá người lớn.

## 4. Thiết kế đã chốt

### 4.1 Dữ liệu và dịch vụ
- `CourseFile.course.audience`: `'adult' | 'child' | 'all'`, mặc định `'adult'`.
- `CourseService.list()` và `get()` lọc theo hồ sơ đang dùng: hồ sơ trẻ em thấy khoá `child` và `all`, hồ sơ người lớn thấy `adult` và `all`. Khoá thuộc nhóm khác thì `get()` trả `NOT_FOUND`. Với hồ sơ trẻ em, khoá `child` đứng trước khoá `all`.
- `foundation-a1` đổi thành `all`: bé bậc tiểu học học xong K3 thì tự sang khoá này (lựa chọn của tôi, chủ dự án có thể đổi). Hồ sơ mầm non có thể dừng ở K3 và ôn.
- Bước khoá **không đổi**: vẫn `kind` + `id` dạng `<chương>.<bài>`. Tiến độ vẫn ở `lesson_progress`.
- Bài học: mục của `examples` và `sounds` thêm trường tùy chọn `picture` (id hình trong `ALL_PICTURE_IDS`). Bài cũ không bị ảnh hưởng. Bài tập `picture` đã nhận id hình (`PicText` với `ids`).
- `DailyPlanService` cho hồ sơ trẻ em: ôn thẻ (nếu có) + các bước kế tiếp của khoá bé. **Bỏ** mục kỹ năng yếu và mục luyện tập.

### 4.2 Nội dung
Một bài = một buổi 10–15 phút. Mỗi bài có:
1. Phần cho bé: 4–6 từ, hình to, bấm nghe, câu mẫu ngắn.
2. Phần cho phụ huynh: 3–5 câu nói với con trong buổi đó, có nghĩa Việt, âm thanh, mẹo dùng.
3. Một đoạn hội thoại mẫu Phụ huynh–Bé.
4. Bài tập trộn: bé làm nghe chọn hình (nhìn hình là làm được); phụ huynh làm nghe chọn nghĩa, ghép Anh–Việt, nói theo.

Các khoá (`content/curated/courses/`):
- **K1 "Bước đầu"** (giai đoạn 1): từ vựng tầng `town` (7 nơi, 112 từ) chia thành các bài 5–6 từ, xen các bài phụ huynh P1–P4.
- **K2 "Màu sắc, con số, đồ ăn"** và **K3 "Vòng quanh thế giới"** (giai đoạn 2): từ vựng các tầng `basics`, `vn`, `world`, `earth`, xen P5–P12.
- **Người lớn:** khoá "Tiếng Anh cùng con" (A1 → A2) gồm 12 bài phụ huynh. **Không** xen chương vào `foundation-a1` và `communication-a2` (chủ dự án chọn 2026-12-20: thêm chương cuối làm người đã xong A1/A2 bị kéo lùi, vì lộ trình hằng ngày chọn khoá có tỉ lệ xong cao nhất). Lộ trình hằng ngày chỉ gợi ý các bài này khi người học đã bắt đầu khoá "Tiếng Anh cùng con".

12 bài phụ huynh: file `content/curated/lessons/12-parenting.json` (chương `parenting`). Chủ đề: khen ngợi, ra lệnh, "What is this?", mở đầu và kết thúc buổi học, màu và số, cảm xúc, bữa ăn, giờ tắm, giờ đi ngủ, đọc truyện, chơi ngoài trời, "Hôm nay con làm gì?". P9–P12 có bài tập `respond` (trả lời bằng giọng nói) để luyện trò chuyện tự nhiên.

Bài cho bé: file `content/curated/lessons/13-kids-*.json`. Nguồn từ: `content/curated/kids/world/places/*.json` (id hình, câu mẫu, nghĩa Việt). Script sinh khung chỉ là công cụ tạm, không đưa vào repo. Chỉ commit file JSON đã biên tập.

Toàn bộ câu tiếng Anh phải để `reviewed: false` trong ghi chú docs/08 cho tới khi chủ dự án duyệt.

### 4.3 Giao diện
- Hồ sơ trẻ em **mở thẳng giao diện Học tập** (trang chủ + Lộ trình của bé), không mở KidsApp trước.
- Nút "Cho bé chơi" (thay nút "Về màn hình bé" trong thanh phụ huynh) mở KidsApp hiện tại, không cần PIN.
- Thoát KidsApp bằng nút khoá + PIN như hiện nay.
- Tab **Phụ huynh** và **Cài đặt** của hồ sơ trẻ em yêu cầu PIN khi vào (nhớ trong phiên, xoá khi đổi hồ sơ hoặc khi bấm "Cho bé chơi"). Chưa đặt PIN thì dùng luồng "đặt PIN" có sẵn của `ParentGate`.
- Thời gian học trong giao diện Học tập **không** tính vào giới hạn phút/ngày của bé (có phụ huynh ngồi cùng). Ghi rõ trong docs.
- Hiển thị `picture` trong `examples` / `sounds` ở `LessonViewer.vue`; chuỗi giao diện qua i18n; theo `docs/18-ui-rules.md`, chạy `pnpm ui:audit`.

### 4.4 Tiến độ bài phụ huynh
Lưu vào **hồ sơ đang dùng** (bé, khi học trong hồ sơ bé). Không ghi chéo hồ sơ.

## 5. Chia việc

| Phần | Người làm | File chính |
| --- | --- | --- |
| Schema (hợp đồng giữa A và B) | brain | `src/shared/schemas/course.ts`, `lesson.ts` |
| A: lọc khoá, lộ trình hằng ngày, test | opus-builder A | `CourseService.ts`, `DailyPlanService.ts`, `content.test.ts` |
| B: nội dung phụ huynh + K1 + khoá người lớn | opus-builder B | `content/curated/lessons/12-*, 13-*`, `courses/*.json`, `docs/08` |
| C: giao diện (sau A) | opus-builder C | `study/App.vue`, `LessonViewer.vue`, `CoursesPage.vue`, i18n |
| Docs, đo số liệu | brain | `docs/07 §13`, `03`, `17`, `decisions.md`, `14` |
| Kiểm tra | sonnet-checker | chỉ đọc và chạy test |

Giai đoạn 1: schema + A + B (K1, P1–P12, khoá người lớn) + C.

**Giai đoạn 2 (2026-12-20, chủ dự án yêu cầu làm K2, K3 và đánh giá chất lượng/số lượng):** đánh giá độc lập K1 và bài phụ huynh cho thấy 5 điểm yếu: từ bài học không thành thẻ ôn, mọi bài K1 cùng một khuôn bài tập và cùng một hội thoại, thứ tự từ K1 khó trước dễ sau, không có chữ cái, và thiếu bài phụ huynh về cách dạy từ, an toàn, động viên. Đã làm: (1) thẻ ôn hình `pic:<id>` tạo khi bé lần đầu đạt bài (decisions #71); (2) mẫu bài V2: mỗi từ ≥ 2 lần (từ rồi câu), nhiễu lấy từ bài trước, hội thoại riêng từng bài, trò chơi 1 phút, đáp án `listen` không dài nhất; (3) bài ôn tập (7 bài cho K1, 3 + 3 + 1 cho K2, 3 + 1 cho K3, 4 cho chữ cái); (4) khoá `kids-letters` (26 chữ, 10 bài); (5) K1 sắp lại: body, home, tasty, streets, jobs, wild, school; (6) K2 `kids-explore`: 12 nơi Việt Nam trước, 3 chương basics sau (vn dạy số 1–10 và màu cơ bản, basics dạy số 11–100 và màu thêm); K3 `kids-world`: 6 nước và 9 kỳ quan; (7) 7 bài phụ huynh mới: `parenting2` (Simon says, I spy, buổi sáng, sau giờ học), `parenting3` (nói theo, an toàn và lịch sự, động viên). Tổng: 4 khoá cho bé, 117 bước, ≈ 21,6 giờ, 337/337 từ có hình.

## 6. Việc để người làm quyết

- Cách chia bài K1 (số từ mỗi bài trong khoảng 5–6) và thứ tự P1–P4 xen kẽ.
- Cách trình bày thanh nút câu nói của phụ huynh nếu cần ngoài khối `examples` (chỉ làm nếu `examples` không đủ).
- Tên file test mới: theo quy ước hiện có.

## 7. Rủi ro

- Bé ngồi một mình dùng giao diện Học tập không bị giới hạn giờ.
- Câu tiếng Anh chưa được người thật duyệt.
- Lộ trình hằng ngày của hồ sơ trẻ em đổi hành vi (không còn mục kỹ năng yếu/luyện tập): cần test.
