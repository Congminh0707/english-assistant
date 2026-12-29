# Changelog

Mỗi lần phát hành ghi một mục (tiếng Việt). `scripts/release/check-version.mjs` yêu cầu mục cho phiên bản mới nếu file này tồn tại.

## 2.10.0 — 2026-12-29

- Thẻ điền từ hỏi một câu khác ở mỗi lần ôn (khi từ có nhiều câu ví dụ), để nhớ từ chứ không nhớ câu
- Từ đã nhớ lâu thì ít gợi ý hơn: chỉ hiện bản dịch hoặc nghĩa; gõ sai lần đầu được thử lại một lần
- Mới: "Câu luyện do AI viết" (Cài đặt → Ôn thẻ, mặc định tắt, cần có Claude Code trên máy). Khi bật, từ đang học và câu bạn đã lưu được gửi cho Claude để viết câu luyện đúng nghĩa; hồ sơ trẻ em không dùng. Câu không hay thì bấm "Bỏ câu này" (phím X)
- Popup tra cứu có nút lưu nhanh các từ khó trong câu; tra đoạn dài hơn 500 ký tự thì lưu đúng câu chứa từ, lưu lỗi thì có báo
- Bấm "Không nhớ" ở thẻ gõ thì gợi ý "Quên"; bấm Enter vội sau khi trả lời sai không còn chấm thẻ trước khi kịp đọc đáp án
- Nghe từ trong khung "Nói to" trước khi trả lời thì gợi ý tối đa "Khó" (trừ thẻ nhận diện và thẻ nghe-gõ)
- Hoàn tác hiện lại đúng dạng thẻ và câu vừa hỏi
- Hồ sơ trẻ em không còn thấy câu ví dụ có từ nhạy cảm
- Xoá từ khỏi sổ thì xoá luôn câu đã lưu cùng từ; câu còn sót của các từ đã xoá trước đây được dọn khi cập nhật
- "Tạo thẻ cho từ đã thuộc" không làm app bị đứng, lỗi giữa chừng thì có báo

## 2.9.0 — 2026-12-22

- Hỗ trợ tiếng Anh Anh/Úc: khi gõ đáp án, viết chính tả kiểu Anh/Úc (colour, organise, centre, travelled) vẫn được chấm đúng ở ôn thẻ, điền chỗ trống, dịch câu và nghe chép
- Ở dịch câu và thẻ Việt → Anh, dùng từ kiểu Anh/Úc (holiday, mum, lift, flat, lollies…) cũng được tính đúng; bài học vẫn dạy tiếng Anh Mỹ
- Ghi chú "Anh/Úc: …" cạnh câu và từ (từ hai nước nói khác thì hiện cả hai, ví dụ "Úc: lollies · Anh: sweets"); bật trong Cài đặt → Hồ sơ và học tập → Ghi chú tiếng Anh Anh/Úc

## 2.8.0 — 2026-12-21

- Bảng "Câu nói với con": khi học cùng bé, bấm nút cạnh "Cho bé chơi" để mở 40 câu tiếng Anh thường dùng (khen con, hướng dẫn, hỏi, động viên…), bấm một câu để nghe rồi nói lại với bé
- Bài cho bố mẹ có nhãn "Bài cho bố mẹ"; khoá "Tiếng Anh cùng con" hiện ở cả hồ sơ bé và đứng thứ 2 ở hồ sơ người lớn
- Ôn thẻ hình của bé đổi sang "nghe rồi chạm vào hình đúng"; thẻ hình luôn hiện đúng hình (màu cam không còn hiện quả cam)
- Bé học xong các khoá của bé thì chờ bố mẹ nhập PIN mới học tiếp Tiếng Anh nền tảng (A1); bé đã học A1 từ trước thì không bị chặn
- Kho bài của hồ sơ người lớn không còn lẫn các chương của bé
- Gói âm thanh cập nhật theo phần: từ nay chỉ tải phần mới (lần này 9 KB) thay vì tải lại cả gói 360 MB

## 2.7.1 — 2026-12-21

- Sửa hồ sơ trẻ em: trang Lộ trình và lộ trình hằng ngày bắt đầu từ khoá đầu tiên của bé, không còn bị chọn sẵn khoá Tiếng Anh nền tảng (A1) khi bé từng học dở bài ở khoá đó; các khoá của bé đi lần lượt, hết thì sang khoá kế

## 2.7.0 — 2026-12-21

- Hồ sơ trẻ em có lộ trình học riêng trong cửa sổ Học tập: 4 khoá (chữ cái, bắt đầu, khám phá, thế giới), 96 bài, học xong tự sang khoá Nền tảng A1; bài học có hình minh hoạ và tạo thẻ ôn hình cho bé
- Khoá mới "Tiếng Anh cùng con" cho phụ huynh: 19 bài với câu nói thường ngày khi học cùng con (khen, hướng dẫn, chọn một cái, hỏi "cái này là gì"…), xen vào lộ trình của bé
- Hồ sơ trẻ em mở thẳng giao diện Học tập; nút "Cho bé chơi" mở màn hình chơi của bé, thoát phải nhập mã PIN; mở Cài đặt và khu Phụ huynh cũng hỏi PIN
- Gói âm thanh 1.9.0 (khoảng 360 MB, thêm khoảng 6 900 đoạn cho bài của bé và khoá Tiếng Anh cùng con); sửa lỗi đọc sai chữ A và F trong bài bảng chữ cái. Ai đã cài gói âm thanh cần bấm "Cập nhật" để tải lại cả gói
- Rà soát lại câu tiếng Anh của các bài mới: sửa khoảng 100 chỗ về cách nói, chú thích tiếng Việt và cách đọc của giọng tự nhiên

## 2.6.1 — 2026-12-09

- Popup học nhanh của thú cưng xoay hết từ đã lưu: mỗi từ hiện một lần rồi mới lặp; từ đang học hoặc hay quên được hỏi thêm sau khi cả sổ đã đi qua
- Từ chưa đến hạn hiện nghĩa (Học nhanh) và không đổi lịch ôn

## 2.6.0 — 2026-12-03

- Thú cưng lên cấp vẫn dùng lại được các dạng đã qua (ví dụ cấp 50 vẫn dùng trứng): trang Thú cưng → cây tiến hoá → "Dùng dạng này"; đổi dạng không bị tính là tiến hoá
- Sửa bong bóng thẻ ôn của mascot bị cắt phần trên khi nghĩa/đáp án dài (cửa sổ mascot cao hơn)

## 2.5.0 — 2026-11-27

- Bài đọc B1–C2: soạn lại bài tập 51 bài, thêm hai dạng mới là nối tiêu đề với đoạn văn và điền tóm tắt từ ngân hàng từ; thêm câu hỏi suy luận và đoán nghĩa từ theo ngữ cảnh
- Khi làm bài đọc vẫn xem lại được bài đọc: cột bên phải trên màn hình rộng, ngăn kéo trên màn hình hẹp (phím R)
- Câu trắc nghiệm được xáo thứ tự lựa chọn, độ dài các lựa chọn được cân lại để khó đoán đáp án
- Cửa hàng thiết kế mới: tab Thú cưng mới, Phụ kiện, Đồ ăn; xem trước thú cưng chuyển động và các giai đoạn tiến hoá
- Gói nhân vật: có thể cài thêm nhân vật từ file `.eapack` trong Cài đặt, gỡ lúc nào cũng được
- Dịch offline chỉ dùng opus-mt (bỏ tuỳ chọn NLLB); không còn mời tải model chấm âm vị wav2vec2. Model đã tải không bị tự xoá, Cài đặt có nút xoá
- Video chuyển vào trang Nghe; bản đồ 3D của bé chỉ hiện khi phụ huynh bật
- Sửa lỗi không nộp được câu hỏi của video
- Nút "Làm bài tập" ở bài chỉ có một cột không còn kéo hết chiều ngang

## 2.4.0 — 2026-11-12

- Luyện viết trong bài học: dạng bài dịch Việt → Anh (so với đáp án mẫu, không khớp thì AI kiểm tra) và viết theo đề (AI nhận xét, đạt từ 60/100; không có AI thì đạt khi đủ số từ); chương "Luyện viết" 6 bài A1–B1
- Viết tự do theo đề: tab "Viết tự do" ở Hội trường, 30 đề A1–B2 hoặc đề tự đặt, 3 mức độ dài, lưu bài và xem lại, AI nhận xét, thưởng XP/xu lần đầu trong ngày
- Trả lời câu hỏi bằng giọng nói: ghi âm tối đa 30 giây, Whisper nhận dạng tại máy, hiện số liệu trôi chảy; chỉ khi bấm "Nhận xét bằng AI" mới gửi phần chữ (không gửi âm thanh); chương mới 6 bài A1–B1
- Viết là kỹ năng thứ năm trong trình độ (Elo); trang Thống kê có dòng Viết và khối "Viết tự do"
- "Bắt đầu từ đâu": thẻ "Hôm nay" luôn hiện ở trang chủ làng với một nút chính, kết quả kiểm tra trình độ có nút "Bắt đầu bài đầu tiên", ghim địa điểm có dòng chức năng, Trường làng gom tab thành 3 nhóm (Lộ trình / Kho bài / Luyện thi), lộ trình TOEIC thêm mục "Luyện TOEIC"
- Mascot: mục "Hôm nay" trong menu chuột phải, nhắc lộ trình theo giờ chọn trong Cài đặt (mặc định 10:00)
- Hạn mức AI qua Claude Code: mặc định 60 lượt mỗi ngày (trước là 30), thêm lựa chọn "Không giới hạn"
- Gói âm thanh 1.8.0: thêm 288 đoạn cho các bài Luyện viết và Trả lời câu hỏi

## 2.3.0 — 2026-11-11

- Lộ trình hằng ngày: khối "Hôm nay" ở đầu ngăn Hôm nay gợi ý tối đa 5 việc (ôn thẻ, bài kế tiếp của khoá đang theo, bài của kỹ năng yếu nhất), chọn mục tiêu 10/20/30/60 phút mỗi ngày trong Cài đặt
- Bài đọc: từ khó tự vào sổ từ (ôn thẻ) khi lần đầu đạt bài, hiện chip "Đã lưu N từ mới"; tắt được trong Cài đặt → Ôn thẻ
- AI giải thích ngữ pháp trong cửa sổ dịch nhanh (nút "Giải thích ngữ pháp"); cửa sổ rộng hơn và tự xuống dòng khi câu dài
- Nhật ký tiếng Anh buổi tối: mascot nhắc viết nhật ký (giờ chọn trong Cài đặt, mặc định 21:00), có 12 câu gợi ý, thưởng XP/xu lần đầu trong ngày, AI sửa bài viết khi bật
- AI qua Claude Code (`claude -p`, đăng nhập gói Pro/Max, không cần API key) hoặc API key Anthropic của riêng bạn; Cài đặt → AI chọn nhà cung cấp, xem trạng thái Claude Code, đặt hạn mức lượt mỗi ngày (mặc định 30); không dùng AI với hồ sơ trẻ em
- Sửa đơ chuột toàn hệ thống mỗi lần gọi AI qua Claude Code (chạy CLI trong tiến trình riêng)
- Bong bóng nhắc của mascot giữ 60 giây và không đè lên câu hỏi ôn đang mở
- Nội dung: thêm cờ `ng` cho các câu đúng/sai/không có thông tin ở 49 bài đọc và bài nghe
- Bài nghe VOA: chuẩn hoá âm lượng 12 bản thu (gói âm thanh 1.7.0)

## 2.2.0 — 2026-11-09

- Giảm RAM worker dịch (lúc rảnh từ 3,7 GB xuống khoảng 335 MB), dịch online Google/Azure bằng key bạn tự nhập (mã hoá cục bộ)
