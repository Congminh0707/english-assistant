# Danh sách câu tiếng Anh cần chủ dự án duyệt (học cùng con)

Ngày: 2026-12-20. Nội dung các chương `parenting`, `parenting2`, `parenting3`, `kidsletters`, `kidstown`, `kidsreviewtown`, `kidsbasics`, `kidsvn`, `kidsworld` do AI soạn, `license: proprietary-own`, **chưa có người thật duyệt** ([08](../../08-content-sources.md)). Kiểm tra độc lập đã đọc gần hết các bài và không thấy lỗi ngữ pháp nặng; dưới đây là những câu người soạn và người kiểm tra ít chắc nhất. Duyệt xong thì ghi vào docs/08.

## Câu có thể gượng hoặc cần xác nhận cách dùng

- "Durian smells very strong!", "Good night. Sleep tight.", "Look at the jellyfish, but don't touch it.", "Hold my hand when we cross the road.", "Come here. Big hug! I love you.", "Here's your rice and an egg.", "Wiggle your fingers!", "Stamp your feet!", "Just one lollipop, okay?" (bài `parenting`, `kidstown`)
- "This is paper." (kidstown.school-3), "Let's sing together!" (kidstown.jobs-2)
- "Purple is my favorite color.", "The clock looks like a circle.", "Look, the moon is a crescent tonight.", "Wow, one hundred! That's a lot!", "Show me one hundred.", "Find red.", "Point to light blue.", "Five more minutes on the laptop.", "One cookie after dinner.", "Put on your helmet.", "Hold my hand. Look both ways.", "You're the party star!" (kidsbasics, kidsvn)
- "I spy with my little eye something red.", "Wake up, sleepyhead!", "Hello! I'm a llama from Peru.", "Open your arms wide, like the big statue!", "Just one piece of chocolate.", "The snake says sss.", "The owl says hoot, hoot.", "You didn't say Simon says!" (kidsworld, parenting2)
- "Apple starts with A." (TTS có thể đọc A thành "uh"), "I is for ice cream.", "The queen has a crown.", "Fox ends with X.", "I'm drawing a letter on your back. Guess!", "Let's dress up!", "I'm thinking of something. It's round.", "Let's count cars. I see one taxi." (kidsletters, kidsreviewtown)
- Mẹo "lỗi người Việt" trong `tip` của `parenting3`: `Follow me.`, `Your time.`, `No touch!`, `Say sorry with your friend.`; "Say please." dịch "Con xin đi nào." (parenting3)
- Hội thoại streets-1 có "Wee-woo!" dịch "Bíp bo!"; tip `tasty-2` nói chữ `t` giữa trong `water` "gần như /d/"; tip `home-2` phiên âm "tây-bồ" (kidstown)
- Câu mẫu lấy nguyên từ file nơi của Kid Worlds, đã duyệt trước đây: "I see a lime bean." (dễ nghe nhầm "lima bean"; đã đổi thành "lime green bean" trong bài K2).

## Kết quả rà soát AI lần 2 (2026-12-20, trước bản 2.7.0)

Năm reviewer Sonnet đọc riêng từng nhóm file (parenting ×3, kidstown, kidsvn, kidsbasics + kidsreviewtown + kidsletters, kidsworld), mỗi người trả lời cả các mục ở danh sách trên. Không có lỗi sai đáp án và không có nội dung không an toàn cho bé. Đã sửa khoảng 100 chỗ, nhóm chính:

- **Tiếng Anh gượng** → câu tự nhiên: "This is my jam." → "I like jam."; "This is my cherry." → "I see a cherry."; "open your mouth very big" → "really wide"; "Find red." → "Point to red."; "party star" → "the star of the party"; "stairs" → "steps"; "Just one candy" → "Just one piece of candy"; "How do we go to school?" → "get to"; "What do you want to be?" → thêm "when you grow up"; "Look, the moon is a crescent tonight." → "Look at the moon tonight. It's a crescent!".
- **Bản dịch**: thêm loại từ còn thiếu (một cái bánh vòng, một chiếc tên lửa…), "đồng hồ báo thức" → "đồng hồ", "khăn tắm" → "khăn" khi lau tay, "đoàn tàu" → "tàu hoả", "Bíp bo" → "Ò e ò e", "Ò ò" (bò) → "Ụm bò".
- **Sự thật**: Chichén Itzá là thành phố cổ có kim tự tháp; Tượng Chúa Cứu Thế đứng trên núi Corcovado; Đà Lạt thuộc Tây Nguyên (bài ôn "miền Nam" đổi thành "miền Nam và Tây Nguyên"); thêm tên tiếng Anh của 6 kỳ quan vào phần giới thiệu để phụ huynh nói được.
- **An toàn**: nĩa thật khi bé chạy (bài Dọn bàn), nho nguyên quả cho bé dưới 5 tuổi, củ hành gần mắt.
- **Kiểm tra giọng đọc bằng phonemizer (chính thư viện Kokoro dùng)**: `say: "ay"` bị đọc thành /aɪ/ ("eye") và `"eff"` thành "ee-ef-ef"; "Shh", "mmm", "sss", "zzz" bị đánh vần từng chữ. Đã đổi: `A`, `ef`, "Shush", "Yum", "hiss", "buzz, buzz". Hai chỗ `ay`/`eff` cũng nằm trong bài chữ cái cũ `01-alphabet.json` (gói âm thanh 1.8.0 đang đọc sai) — đã sửa luôn.
- **Chưa sửa (tuỳ chọn, người duyệt quyết)**: "postman"/"builder"/"police" nghiêng Anh–Anh (giữ vì là id hình, đã ghi chú "mail carrier"/"police officer" ở phần giải thích); "shop" thay vì "store"; "motorbike" thay vì "motorcycle"; "No touch!" nên mềm hơn trong tip parenting3; một vài biến thể câu hỏi như "Do you like your school?"; thêm mẹo thirteen/thirty và zee/zed; "thi" cho chữ T.

## Chỗ chưa kiểm chứng bằng máy hay người

- Giọng TTS đọc tên chữ cái ("ay", "bee", "double-you…") và các từ khó ("pho", "lychee", "wiggle").
- Chấm giọng nói (Whisper) với giọng trẻ 4–8 tuổi: bài `speak` đạt khi ≥ 70%, bé có thể bị chấm thấp.
- Bố cục hình trong bài học và trang ôn thẻ hình trên màn hình thật (ngoài ảnh chụp trang chủ và trang Lộ trình của hồ sơ bé).
- Chữ cái Q, X, I dùng từ gần nhất: Q = queen (hình `crown`), X = fox ("Fox ends with X."), I = ice cream (đọc "ai").
