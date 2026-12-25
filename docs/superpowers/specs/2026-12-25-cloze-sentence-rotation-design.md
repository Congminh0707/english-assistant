# Thẻ điền từ: mỗi lần ôn một câu khác (thiết kế)

Ngày: 2026-12-25. Trạng thái: **chủ dự án đã duyệt** (2026-12-25), gồm việc app tự gửi từ và câu đã lưu cho Claude khi công tắc được bật, và nút "Lưu từ khó trong câu" (§4.5).

## 1. Mục đích

Chủ dự án nhận xét: thẻ điền từ cứng nhắc, lưu một câu thì app lấy vài từ trong câu đó ra hỏi, người học nhớ câu là nhớ luôn đáp án.

Nguyên nhân trong code hiện tại:

- `StudyService.toCard` luôn thử `contextSentence` trước, nên một thẻ gặp đúng một câu ở mọi lần ôn.
- Nhiều từ lưu từ cùng một câu đều dùng câu đó. Bài của từ này để lộ đáp án của từ kia. `StudyService.next` chỉ tránh hai thẻ cùng câu đứng liền nhau.
- Thẻ luôn hiện chữ cái đầu, số chữ cái và nghĩa. Nút nghe câu đọc luôn đáp án mà không ảnh hưởng mức chấm gợi ý.

## 2. Mục tiêu, không làm, tránh

**Mục tiêu**

- Một từ gặp nhiều câu khác nhau qua các lần ôn.
- Câu đã lưu mà hôm nay đã hiện ra thì không dùng làm bài điền nữa, nên mỗi câu chỉ điền tối đa một từ trong một ngày.
- Câu mới đúng nghĩa người học đã lưu và vừa trình độ.
- Từ càng thuộc thì càng ít gợi ý.

**Không làm trong đợt này**

- Phiên "Học từ mới", thẻ nói, Luyện tập theo sổ từ (các đợt sau).
- Đổi thuật toán FSRS hoặc cách mascot hỏi.
- Mẫu câu Phrasebook (không có thẻ điền từ) và thẻ hình của bé.

**Tránh**

- Phiên ôn phải chờ AI. Không có mạng, AI tắt hoặc CLI lỗi thì vẫn ôn bình thường bằng câu từ điển.
- Tự gửi câu của người dùng đi khi họ chưa bật.
- Lượt gọi nền dùng hết hạn mức CLI của các tính năng người dùng tự bấm.

## 3. Các phương án đã cân nhắc

- **A. Chỉ xoay câu trong từ điển.** Miễn phí, offline. Đo trên gói 1.7.0 theo đúng quy tắc `makeCloze` (2026-12-25): 91–100% số từ mỗi bậc A1–C1 có từ 3 câu dùng được, C2 chỉ 16%. Điểm yếu: câu có thể dùng nghĩa khác với nghĩa đã lưu, và ít bản dịch Việt (có từ 3 câu kèm bản dịch: A1 84–90%, B1 22–41%, B2 trở lên dưới 10%).
- **B. Chỉ dùng AI.** Đúng nghĩa và có bản dịch, nhưng không chạy được khi AI tắt, hết lượt hoặc mất mạng.
- **C (đã chọn). Từ điển là nền, AI bổ sung qua kênh Claude CLI có sẵn.** Có câu AI thì ưu tiên câu AI. Không có thì vẫn dùng câu từ điển.

Cách gọi AI:

- **Gọi lúc thẻ hiện ra**: loại, vì mỗi lượt CLI mất khoảng 3–4 giây trở lên và tốn một lượt cho mỗi thẻ.
- **Nút bấm mỗi lần**: đúng quy tắc riêng tư hiện tại nhưng người học phải nhớ bấm.
- **Gọi nền theo lô, có công tắc riêng, mặc định tắt**: người học đồng ý một lần. Mỗi lượt viết câu cho nhiều từ và kết quả được lưu lại.

## 4. Thiết kế

### 4.1 Chọn câu

Hàm thuần mới trong `src/shared/cards.ts` nhận câu đã lưu, câu AI, câu từ điển và số lần đã ôn, rồi trả về câu cần dùng. Hàm này dùng `makeCloze`, bỏ câu không chứa từ và bỏ câu trùng.

- **Kho câu xoay vòng**: có từ 3 câu AI trở lên thì chỉ dùng câu AI (đúng nghĩa, có bản dịch). Ít hơn thì câu AI đứng trước, sau đó tới câu từ điển, tổng tối đa 8 câu.
- **Lần đầu của thẻ `cloze` (`reps = 0`)**: dùng câu đã lưu, nếu hôm nay câu đó chưa hiện ra. Đã hiện rồi thì lấy câu đầu tiên trong kho.
- **Các lần sau**: lấy câu số `reps mod số câu` trong kho, nên hai lần ôn liền nhau không trùng câu khi kho có từ 2 câu. Cách tính này không cần lưu trạng thái: gọi lại hoặc hoàn tác vẫn ra đúng câu cũ, trừ khi kho câu vừa thay đổi.
- **Câu đã hiện thì không đem ra điền**: `StudyService` nhớ trong bộ nhớ những câu đã lưu đã hiện trong ngày, dù ở mặt trước thẻ `en_vi`, trong bài điền hay sau khi trả lời. Nhờ vậy thẻ của từ này không để lộ đáp án của từ kia. Ngoại lệ: chính thẻ đang làm bài điền đó, để gọi lại hoặc hoàn tác vẫn ra câu cũ. Dùng "ngày" thay cho "phiên" vì main không biết lúc phiên bắt đầu. Khởi động lại app thì bộ nhớ này mất, chấp nhận được.
- **Thẻ `en_vi` hỏi xen kiểu điền từ (`askAsCloze`)**: giữ mọi điều kiện hiện nay, gồm cả điều kiện từ phải có câu đã lưu, chỉ đổi câu đem ra hỏi sang câu trong kho. Kho trống thì giữ kiểu hỏi nghĩa.
- **Kho trống** (từ chỉ có câu đã lưu): không tạo thẻ `cloze` mới. Thẻ `cloze` đã có từ trước vẫn dùng câu đã lưu ở lần đầu, các lần sau hiện như thẻ nhìn nghĩa, gõ từ (`vi_en`) thay vì rơi về `en_vi` như hiện nay. Lịch ôn vẫn tính cho thẻ `cloze`. Không quay lại câu đã lưu, vì đó là lỗi cần sửa.
- `SrsService.ensureSiblings` dùng cùng kho câu (không tính câu đã lưu) để quyết định có tạo thẻ `cloze` hay không. Kho có câu sau này thì thẻ được tạo ở lần ôn `en_vi` kế tiếp.

Câu từ điển lấy bằng một truy vấn mới trong `DictionaryService`, không đổi `MAX_EXAMPLES` của popup. Truy vấn ưu tiên câu có level không quá một bậc trên trình độ người học, rồi câu có bản dịch, rồi câu ngắn. Hồ sơ trẻ em vẫn bỏ câu nhạy cảm như hiện nay.

### 4.2 Gợi ý giảm dần

| Trạng thái thẻ | Hiện sẵn |
|---|---|
| `stability` dưới 21 ngày | Nghĩa hoặc bản dịch, chữ cái đầu, số chữ cái |
| `stability` từ 21 ngày | Chỉ nghĩa hoặc bản dịch, chỗ trống không lộ số chữ cái |

- Bấm "Gợi ý" hoặc "Nghe cả câu" thì mức chấm gợi ý tối đa là "Khó". Người học vẫn tự chọn được mức khác.
- Khi chỉ hiện nghĩa mà gõ sai, app hiện chữ cái đầu và cho thử lại **một lần**, mức gợi ý tối đa "Khó". Lý do: một từ khác cũng có thể hợp với câu.
- Câu có bản dịch thì chỉ hiện bản dịch, không kèm nghĩa của từ. Câu không có bản dịch thì hiện tối đa hai nghĩa đầu của từ. Với câu AI, `sense_vi` chỉ hiện sau khi trả lời.
- Trả lời xong: hiện câu gốc đã lưu bên dưới, từ cần học in đậm, nếu câu vừa hỏi không phải câu đó.

```text
Trước khi trả lời                     Sau khi trả lời
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│ Điền từ còn thiếu     [Câu AI]   │  │ She was reluctant to leave early. │
│ She was ________ to leave early. │  │ Cô ấy miễn cưỡng về sớm.          │
│ Cô ấy miễn cưỡng về sớm.         │  │ Câu bạn đã lưu:                   │
│ [Nghe cả câu]  [Gợi ý]           │  │ "He seemed **reluctant** to talk."│
│ [ gõ đáp án...                 ] │  │ [Bỏ câu này]   Quên Khó Được Dễ   │
└──────────────────────────────────┘  └──────────────────────────────────┘
```

### 4.3 Câu do AI viết

**Kênh**: thêm tác vụ `cloze_sentences` vào `AiService`, đi qua `run()` như các tác vụ khác. Nhờ vậy dùng lại toàn bộ `ClaudeCliClient`: bộ cờ bảo mật, worker, hàng đợi, hạn mức, kiểm tra zod, thử lại một lần. Không viết đường gọi CLI thứ hai.

**Chỉ dùng CLI**, đúng yêu cầu của chủ dự án: tác vụ này không bao giờ gọi API trả tiền theo lượt, kể cả khi máy có key và `ai.provider` là `auto`. `run()` cần thêm tuỳ chọn ép nhà cung cấp `cli`, gồm cả việc dò CLI khi máy có key (`cliRelevant` hiện bỏ qua trường hợp này). `ai.provider = api` hoặc CLI chưa sẵn sàng thì không viết câu AI.

**Công tắc**: `review.aiSentences`, mặc định **tắt**, trong mục Ôn thẻ của Cài đặt. Chỉ bật được khi AI đang bật và CLI sẵn sàng. Mô tả ghi rõ: "Gửi từ đang học và câu bạn đã lưu cho Claude (qua Claude Code) để viết câu luyện mới. App tự gửi khi bạn ôn thẻ." Công tắc lưu **riêng cho từng hồ sơ**, vì câu đã lưu là dữ liệu riêng của người dùng hồ sơ đó. Các cài đặt hiện nay dùng chung cho cả app, nên `SettingsService` cần hỗ trợ phạm vi hồ sơ cho khoá này.

**Khi nào gọi**: khi có yêu cầu `study:next`, sau khi đã trả thẻ (không có thẻ thì không chạy). Service mới `ClozeSentenceService` chạy nền nếu đủ các điều kiện:

- Công tắc bật, AI bật, CLI sẵn sàng, không phải hồ sơ trẻ em.
- Không có lượt CLI nào đang chạy hoặc chờ.
- Hôm nay chưa quá **5 lượt nền** và lượt trước cách ít nhất 10 phút. Bộ đếm lưu ở `review.aiSentencesUsage`, renderer không ghi được.
- Sau lượt nền, hạn mức CLI trong ngày còn ít nhất 10 lượt cho các tính năng người dùng tự bấm, trừ khi đang để không giới hạn.

**Khi người dùng bấm một tính năng AI khác trong lúc đang chạy nền**: yêu cầu đó vào hàng đợi như hiện nay và chờ lượt nền xong (đo được 9–16 giây, tối đa 45 giây mỗi lần chạy). Không huỷ lượt nền, vì huỷ vẫn mất lượt. Lượt nền không thử lại khi sai định dạng, để người dùng không phải chờ hai lần.

**Một lượt gọi**: tối đa 6 từ, mỗi từ 5 câu. Chọn từ đã học ít nhất một lần, có câu đã lưu gửi được, chưa có câu AI, chưa thử quá 2 lần, sắp đến hạn nhất. Từ mà `makeCloze` không bao giờ khớp (nhiều chữ, có gạch nối) bị loại trước khi gửi. Câu mới có mặt từ các thẻ sau, không thay thẻ đang hiện.

**Khi lỗi**: không báo lên giao diện, chỉ ghi log mã lỗi. Claude đã trả lời (kể cả sai định dạng) thì tính một lần thử cho mọi từ trong lô, nên một từ khó không chặn mãi các từ khác. Lỗi mạng, hết giờ, hết hạn mức hoặc chưa đăng nhập thì không tính.

**Dữ liệu gửi**: từ, loại từ, trình độ và câu đã lưu. Không gửi danh sách nghĩa Việt của từ điển, vì thử nghiệm cho thấy danh sách đó làm câu trộn nhiều nghĩa (§7). Từ có câu đã lưu trống, dài quá 300 ký tự hoặc có vẻ nhạy cảm thì không gửi; từ đó dùng câu từ điển. `looksSensitive` hiện có luôn trả về `false` với chuỗi có khoảng trắng nên không lọc được câu. Cần hàm mới cho cả câu: chặn khi có từ bị `looksSensitive` đánh dấu, có email, có link, hoặc có dãy từ 4 chữ số trở lên (trừ năm 19xx, 20xx). Mọi dữ liệu nằm trong thẻ phân cách ở phần `user`; thêm tên thẻ mới vào `neutralizeDelimiters`.

**Yêu cầu trong prompt**: trước hết chốt một nghĩa của từ trong câu đã lưu và trả về ở `sense_vi`, sau đó cả 5 câu chỉ dùng nghĩa đó; mỗi câu 5–14 từ, tình huống khác nhau; các từ còn lại không khó hơn trình độ; ngữ cảnh đủ rõ để chỉ từ đó hợp nhất; dùng nguyên dạng từ hoặc dạng chia theo quy tắc; có bản dịch Việt; không chép lại câu đã lưu.

**Kiểm tra ở main trước khi lưu**: từ trả về nằm trong lô đã gửi; `makeCloze` tìm được từ; từ chỉ xuất hiện một lần; độ dài 4–16 từ; có bản dịch; không trùng câu đã lưu hoặc câu khác. Bỏ từng câu hỏng, không bỏ cả lô.

**Bỏ câu**: câu AI chưa có người duyệt nên thẻ có nhãn "Câu AI" và nút "Bỏ câu này" sau khi trả lời. Câu bị bỏ không hiện lại. Cần một kênh IPC mới `study:drop-sentence`.

### 4.4 Dữ liệu

Một migration chỉ thêm hai bảng, không sửa bảng cũ. Bảng `cloze_sentences`:

| Cột | Ghi chú |
|---|---|
| `id`, `profile_id`, `content_id` | Câu thuộc một hồ sơ, vì nghĩa phụ thuộc câu người đó đã lưu |
| `en`, `vi` | Câu và bản dịch |
| `model` | Model đã viết câu |
| các cột `timestamps` | `deleted_at` dùng cho "Bỏ câu này" |

Khoá duy nhất: `(profile_id, content_id, en)`.

Bảng `cloze_ai_words`, mỗi hồ sơ và mỗi từ một dòng: `sense_vi` (nghĩa AI đã chốt, hiện sau khi trả lời câu AI), `attempts` và `last_attempt_at`.

Xoá từ khỏi sổ thì xoá hẳn câu AI và dòng theo dõi của từ đó, vì câu có thể dựa trên nội dung riêng của người dùng. Đặt lại tiến độ thì giữ câu. Từ đã có câu AI, kể cả câu đã bỏ, thì không gọi lại trong đợt này.

`StudyCard.cloze` thêm nguồn câu (`saved`, `dictionary`, `ai`) và id câu AI. `StudyCard` thêm mức gợi ý (`full` hoặc `meaning`).

### 4.5 Nút "Lưu từ khó trong câu" ở popup

Hiện nay tra một câu trong popup thì chỉ từ nào người học bấm vào rồi bấm Lưu mới thành thẻ ôn. Thêm nút **"Lưu từ khó trong câu"** khi popup đang hiện một câu tiếng Anh:

- App gợi ý từ có level cao hơn `learning.level`, chưa có trong sổ, bỏ tên riêng, tối đa 8 từ. Dùng lại `pickHardWords`, không viết cách chọn thứ hai.
- Các từ hiện thành danh sách đã chọn sẵn. Người học bỏ chọn từ không cần rồi bấm lưu một lần. App không tự lưu.
- Lưu qua kênh `vocab:save-many` có sẵn, kèm câu làm ngữ cảnh.
- Câu không có từ khó thì không hiện nút. Hồ sơ trẻ em vẫn bỏ từ nhạy cảm.

## 5. Kiểm thử

- Từ khó trong câu: bỏ từ đã có trong sổ, từ dễ và tên riêng; lưu kèm đúng câu.

- Chọn câu: lần đầu dùng câu đã lưu; các lần sau đổi câu; hoàn tác ra câu cũ; đủ 3 câu AI thì không dùng câu từ điển.
- Hai từ cùng một câu đã lưu: câu đã hiện ở thẻ này thì không thành bài điền của thẻ kia trong ngày; sang ngày mới dùng lại được.
- Hết câu thì thẻ hiện kiểu `vi_en`, lịch vẫn ghi vào thẻ `cloze`.
- Ngưỡng gợi ý ở `stability` 21 ngày.
- Gọi nền: mỗi điều kiện chặn là một trường hợp; lỗi AI không làm hỏng `study:next`.
- Riêng tư: công tắc tắt hoặc hồ sơ trẻ em thì không gọi client; hồ sơ này bật không làm hồ sơ khác bị gửi; câu nhạy cảm không nằm trong prompt.
- Lọc kết quả AI: giữ câu tốt, bỏ câu hỏng trong cùng lô; từ hỏng 2 lần không được chọn nữa; lỗi mạng không tính lần thử.
- Chỉ dùng CLI: máy có key API và `ai.provider` là `auto` thì client API không được gọi.
- Thử tay trong `pnpm dev`: một lượt CLI thật, giao diện hai mức gợi ý, nút "Bỏ câu này".

Test dùng SQLite trong bộ nhớ và client AI giả như các test hiện có.

## 6. Tài liệu phải cập nhật khi làm

- `docs/16`: hiện ghi CLI "chỉ gọi khi người dùng bấm". Thêm ngoại lệ có công tắc này, dữ liệu gửi đi và nơi lưu.
- `docs/decisions.md`: quyết định mới về gọi nền theo lô.
- `docs/07`, `docs/10`, `docs/11`, `docs/14`, `docs/17`: hành vi thẻ, bảng mới, tác vụ AI, tiến độ, số kênh IPC, migration và test.

## 7. Rủi ro

- **Đã thử hai lô thật** (2026-12-25, model `haiku`, 6 từ mẫu × 5 câu): 9 và 16 giây, 1.820 và 3.767 token. Lô đầu gửi kèm danh sách nghĩa: `charge` và `issue` bị trộn nghĩa. Lô sau chỉ gửi câu đã lưu và bắt chốt nghĩa trước: cả 6 từ, gồm `bank` (bờ sông) và `run` (điều hành), giữ đúng một nghĩa. Mẫu nhỏ và chưa có giáo viên rà câu.
- **Đã chạy qua worker của app** (2026-12-25, cùng model, hai lượt × 6 từ × 5 câu): 16,4 và 10,6 giây, 60/60 câu qua bộ lọc, 12/12 từ giữ một nghĩa; `study:next` không phải chờ (tối đa 41 ms trong lúc chạy nền).
- Câu từ điển vẫn có thể lệch nghĩa khi chưa có câu AI.
- `makeCloze` không nhận dạng bất quy tắc (`go` và `went`), nên các câu đó bị bỏ qua như hiện nay.
- Kho câu đổi giữa hai lần ôn thì một câu có thể lặp lại sớm. Chấp nhận.

## 8. Để người làm tự quyết

Tên hàm, cách chia file, lời prompt cụ thể, câu chữ i18n và kiểu dáng chi tiết theo `docs/18`.
