# 05 — Hệ thống Mascot

> **Mascot v4 (2026-11-10, [decisions #55](decisions.md)).** Giữ mặt, tỉ lệ chibi, tay cố định và chỗ đeo phụ kiện của v3; đổi phần phụ thành **chuỗi khớp lắc lư** (overlapping action: khúc sau lồng trong khúc trước, trễ pha 0,12 s, biên độ tăng dần về chóp) cho mọi giai đoạn: đuôi cáo/sói/rồng 7 khúc tô gradient ngang thân có túm lông mép, từng lá của Bi rung lệch nhịp, bờm lửa Draco lắc từng ngọn, cánh Draco vỗ trễ nửa ngoài, ăng-ten lò xo và ô lục giác sáng lần lượt của Robo. Mắt mới (mống chuyển màu, mi cong, 3 điểm sáng; Robo giữ mắt đèn), Kitsu và Lupo có ria. **Ánh sáng Huyền thoại nhỏ lại**: quầng nền r 78 độ đục 34% + vòng chấm mảnh xoay 48 s (v3: r 100, 80%), đốm sáng r 1–2,5 trôi chậm, sao 4 cánh mảnh, lửa ma (kitsunebi) nhỏ; bỏ `fg` to của v3. Thiên Hồ: 9 đuôi xoè quạt chóp xanh băng, đai vàng nạm hồng ngọc; Nguyệt Lang: đuôi ngân hà, trăng khuyết mảnh, chòm sao (bỏ bờm cực quang); cánh Thần Rừng, Long Thần, Thần Cơ Giáp thu nhỏ. Nguồn: `fx4.py` (CSS `.sg .mt .tk .kb .hl .pu` + `chain`), `detail4.py` (`plume`, đuôi, `eyes4`), `chars4.py` (ghép trên `chars2/chars3`), `build4.py` (nền Huyền thoại); `export.py` dùng `chars4.CHARS4`. Bảng duyệt: `boards4.py`, xem nhanh khung hình đứng yên: `preview4.py`. Canvas: https://claude.ai/artifact/WQjkL5Rc57N5oKQeBLgu2b. Khi `animate` tắt (`.still`) các đốm sáng ẩn, đuôi đứng yên.

> **Mascot v3 (2026-11-09, [decisions #53](decisions.md)).** Vẽ lại cả 5 con kiểu chibi mềm: không viền mực, khối tròn đổ bóng gradient, mắt to có lòng màu + 2 điểm sáng, má hồng mờ, miệng "w"; chi tiết riêng từng con (lông tơ tai, má xù, ngón chân, vân sừng, ốc vít). **Mỗi giai đoạn vẽ riêng** (không còn dùng chung hình + CSS): Bé/Thiếu niên/Trưởng thành thêm dần phụ kiện đặc trưng (mầm → nụ hoa, đuôi 1→3→5, cánh, khăn...), **Huyền thoại** đổi hẳn bóng dáng: Bi Thần Rừng (vương miện cành hoa, cánh lá vàng, mặt trời), Kitsu Thiên Hồ (lông trắng, 9 đuôi chóp lửa ma), Draco Long Thần (sừng vàng phân nhánh, bờm lửa, cánh hoàng hôn, mây lành, ngọc rồng), Robo Thần Cơ Giáp (giáp trắng viền vàng, mào V, cánh lục giác, vòng bánh răng), Lupo Nguyệt Lang (trăng khuyết, bờm cực quang, đuôi ngân hà). **Tay cố định độ dài** (khúc dài 24, chỉ xoay quanh vai: vẫy 125°, cổ vũ 135°, lên cấp 140°, giật mình 100°, cầm đồ −50°) — sửa lỗi tay bị kéo dài khi giơ (hàm cũ vẽ tới toạ độ bàn tay). Một bộ vector dùng chung cho 48/96/144 px, không gói tải thêm.
>
> **Nguồn & xuất:** `scripts/design-data/mascot/` (`chars*.py` nhân vật, `acc2.py` phụ kiện, `export.py` → `pnpm mascot`), xem nhanh `preview_pets.py`. `pets/<id>.pet.json` = `css`, `vb`, `egg`, `stages{baby|teen|adult|legend: {scale, defs, bg, fg, states{19 dáng}}}`, `acc{25 phụ kiện: slot, defs, b, f}`. `PetFigure` ráp defs + nền Huyền thoại + `<g scale giai đoạn>[phụ kiện sau thân + dáng + phụ kiện trước thân]`. Thiết kế duyệt trên canvas https://claude.ai/artifact/XxBFjpKLhPvmFRhCpA4En8. Đoạn "Thú cưng chibi đã áp dụng (2026-11-01)" dưới đây là bản v2 cũ.

> **Thiết kế v2 "Làng chữ" đã duyệt ([23](23-design-v2-spec.md)).** Giao diện mới bỏ pixel, thú cưng vẽ chibi, Lupo thay Webby, mỗi con 16 trạng thái và 3 dáng đi xe, thuyền, máy bay. Bong bóng (`say`, `stats`, `quiz`) và popup Dịch nhanh đã áp dụng v2 (2026-11-01: gốc `.modern`, đuôi bong bóng là ô vuông xoay có viền, bản tối theo `documentElement.dataset.theme`). Chưa có kênh dữ liệu cho `word-card`, `reward`, `translate-hint` nên chưa làm giao diện; **Thú cưng chibi đã áp dụng (2026-11-01):** `PetSprite` (props giữ nguyên, thêm `pose`) vẽ vector chibi qua `PetFigure.vue` từ `src/renderer/shared/art/pets/<id>.pet.json`, sinh bằng `scripts/design-data/export-mascot.py` (nguồn `review/gen_mascot.py` + `Char*.dc.html`). Mỗi con có 19 trạng thái (16 hoạt ảnh `idle walk run jump sit sleep eat drink read listen say hello happy sad surprised levelup` + 3 dáng `car boat plane`) và hình trứng; 4 giai đoạn sau trứng dùng chung hình, khác tỉ lệ + màu (CSS lớp `.st-*`), Kitsu 1/3/5/9 đuôi. App hiện chỉ dùng `idle` và `walk`; các trạng thái còn lại đã xuất đủ, gọi bằng prop `pose`. Phụ kiện là biểu tượng đặt theo vị trí đeo (chưa vẽ riêng từng con). **Cửa sổ mascot (desktop) cũng dùng vector (2026-11-01):** `mascot/App.vue` vẽ `PetSprite`, `engine/PoseAnimator.ts` đổi trạng thái của `MascotBrain` thành dáng (`idle walk`, kéo/rơi = `surprised`, hạ cánh = `sit`, ăn `eat`, ngủ `sleep`, vui `happy`, lên cấp và tiến hoá `levelup`, quiz `read`, vẫy `hello`...; dáng một lần giữ vài giây rồi về idle). Vùng bấm là elip bao thân co theo giai đoạn (hình trong Shadow DOM nên không đọc được alpha). Phụ kiện là biểu tượng. Không còn `quirk_*`/`click_*` riêng từng nhân vật. Sprite pixel, `SpriteAnimator`, `hires.ts`, gói 288px và kênh `sprites:*` đã gỡ. Phần còn lại theo tài liệu này.


## 1. Nhân vật

- **Tên tạm**: _Bi_ (đổi được). Một sinh vật chibi tròn trịa, dễ thương với cả trẻ em và người lớn.
- **Phong cách (v2)**: chibi vẽ vector (SVG), nét viền mực, màu phẳng có đổ bóng nhẹ, 16 trạng thái và 3 dáng đi xe, thuyền, máy bay (`src/renderer/shared/art/pets/`, hiển thị bằng `PetSprite`/`PetFigure`). Mascot hiển thị cỡ 1/2/3 = 48/96/144 px. Không còn pixel art ([decisions #39](decisions.md), [23 §2](23-design-v2-spec.md)).
- **Tính cách**: tò mò, hay khen, hơi lười buổi trưa, thích ăn. Câu thoại ngắn, có cả tiếng Anh và tiếng Việt tuỳ level người dùng.
- **Tiến hoá** (theo level thú cưng): Trứng (lv 1) → Bé (lv 2–9) → Thiếu niên (lv 10–24) → Trưởng thành (lv 25–49) → Huyền thoại (lv 50+). Mỗi giai đoạn là một bộ sprite mới.
  - **Nhiều nhân vật (2026-10-20):** `src/shared/characters.ts` — `bi`, `lupo` (Ngân Lang — sói bạc, trăng trên trán; **thay Webby từ 2026-11-01**, id cũ `webster`; vẽ vector như bốn con còn lại), `draco` (rồng: sừng, bụng kem, đuôi gai, cánh từ thiếu niên, lửa ở huyền thoại), `robo` (robot: kính tối đèn xanh, ăng-ten, tấm ngực, vầng sáng), `kitsu` (cáo: tai chóp nâu, đuôi xù 1→3 đuôi). **Năm nhân vật này là thiết kế gốc, không dùng nhân vật có bản quyền** (nhện hero cũ chỉ lấy ý "anh hùng mặt nạ nhện"). Từ 2026-11-13 có thêm nhân vật khách mời vẽ theo nhân vật thật nằm ngoài repo, trong gói nhân vật cài bằng tay: xem §12. Sprite: `characters/<id>/<giai đoạn>/` do `make-placeholder.mjs` sinh (`CHARACTER_SPECS`; `PREVIEW=1` ghi ảnh tổng hợp `content/.build/characters-preview.png`). `pet_states.character_id` lưu id; bản cũ `placeholder` được coi là `bi`. Cửa sổ mascot chọn sheet theo `<nhân vật>/<giai đoạn>`.
  - **Màn hình tiến hoá:** trang "Thú cưng" (`PetPage.vue`) có cây tiến hoá từng nhân vật (giai đoạn chưa đạt hiện bóng đen `???`), và `EvolutionOverlay.vue` tự hiện khi thú cưng lên giai đoạn mới (`useEvolution.ts`, nhớ giai đoạn đã xem theo nhân vật trong localStorage; lần đầu thấy một nhân vật không báo).
  - **Sprite hiện tại (2026-10-20, làm lại chi tiết gấp 4):** sinh bằng code trong `scripts/sprites/` — `gfx.mjs` (lõi: hình khối SDF, đổ bóng 5 tông có dither Bayer, viền theo màu, PNG), `creature.mjs` (5 nhân vật × 5 giai đoạn: thân, tai/sừng/ăng-ten, đuôi, cánh, chân nhện, tay, chân, mặt, hoa văn, hiệu ứng nhỏ), `accessories.mjs` (12 phụ kiện, có lớp sau lưng cho áo choàng/cánh), `anim.mjs` (hoạt ảnh), `make-characters.mjs` (xuất `characters/<nhân vật>/<giai đoạn>/sheet.png|json`, `acc-<id>.png` lớp trước, `accb-<id>.png` lớp sau). `pnpm sprites:characters [nhân vật] [giai đoạn]`; `PREVIEW=1` ảnh tổng hợp, `PREVIEW=anim` mọi frame, `PREVIEW=acc` thử phụ kiện (ghi vào `content/.build/`). Sheet 768×2304 (8 cột × 24 hàng, 186 frame).
  - **20 hoạt ảnh:** idle (thở+chớp mắt), look, wag, yawn, stretch, wave, dance, spin, think (tự chơi khi rảnh), walk, drag, fall, land, happy, eat, sleep, sad (khi đói), surprised, angry, love (khi bị vuốt). `MascotBrain` chọn ngẫu nhiên hoạt ảnh tự chơi (~35% mỗi lần hết thời gian nghỉ), click → happy/love, đói → sad, lên cấp → dance, thức dậy → stretch, chào → wave.
  - **Cách thay bằng art thật sau:** giữ tên file, tên hoạt ảnh trong `sheet.json`, khung 96×96, 8 cột. Phụ kiện phải khớp bố cục frame của sheet chính.

## 2. Sprite sheet — định dạng chuẩn

> **Đã gỡ (2026-11-01, [decisions #45](decisions.md)):** toàn bộ sprite pixel/sprite sheet và script `scripts/sprites/` (trừ `make-icon.mjs`) đã xoá; phần mô tả dưới đây chỉ là lịch sử.

Mỗi bộ nhân vật nằm trong `src/renderer/mascot/assets/characters/<characterId>/<stage>/`:

```text
characters/bi/baby/
├─ sheet.png        # tất cả frame xếp lưới, nền trong suốt
└─ sheet.json       # metadata (xuất từ Aseprite: File > Export Sprite Sheet, định dạng JSON "Array" + Tags)
```

Quy ước `sheet.json` (chuẩn hoá từ Aseprite, script `scripts/sprites/normalize.ts` chuyển đổi):

```json
{
  "frameSize": { "w": 48, "h": 48 },
  "anchor": { "x": 24, "y": 47 },
  "animations": {
    "idle": { "frames": [0, 1, 2, 3], "fps": 6, "loop": true },
    "walk": { "frames": [4, 5, 6, 7, 8, 9], "fps": 10, "loop": true },
    "sleep": { "frames": [10, 11], "fps": 2, "loop": true },
    "drag": { "frames": [12, 13], "fps": 8, "loop": true },
    "fall": { "frames": [14], "fps": 1, "loop": true },
    "land": { "frames": [15, 16, 17], "fps": 12, "loop": false, "next": "idle" },
    "happy": { "frames": [18, 19, 20, 21], "fps": 10, "loop": false, "next": "idle" },
    "sad": { "frames": [22, 23], "fps": 4, "loop": false, "next": "idle" },
    "eat": { "frames": [24, 25, 26, 27], "fps": 8, "loop": false, "next": "happy" },
    "talk": { "frames": [28, 29], "fps": 8, "loop": true },
    "think": { "frames": [30, 31, 32], "fps": 4, "loop": true },
    "yawn": { "frames": [33, 34, 35, 36], "fps": 6, "loop": false, "next": "idle" },
    "wave": { "frames": [37, 38, 39, 40], "fps": 8, "loop": false, "next": "idle" },
    "hold-sign": { "frames": [41, 42], "fps": 3, "loop": true }
  }
}
```

- `anchor`: điểm "chân" nhân vật, dùng để đặt nhân vật đứng đúng mép taskbar.
- Nhân vật luôn vẽ **quay mặt sang phải**; đi sang trái thì lật ngang bằng canvas (`scale(-1, 1)`).
- Phụ kiện/trang phục là **layer riêng** cùng kích thước frame (`accessories/<itemId>.png` + json cùng frame index), vẽ chồng lên → không cần vẽ lại cả nhân vật.

### Danh sách animation tối thiểu cho MVP

`idle`, `walk`, `sleep`, `drag`, `fall`, `land`, `happy`, `talk`, `eat`. Các animation còn lại thêm dần.

### Quy trình art

1. Vẽ trong **LibreSprite** (công cụ chính của dự án), mỗi animation là một **Tag** (Frame → Tags).
2. File → Export Sprite Sheet: layout lưới (By Rows), xuất PNG + JSON. Lưu file gốc `.ase`/`.aseprite` vào `assets-src/`.
3. Chạy `pnpm sprites:build` → chuẩn hoá JSON, kiểm tra đủ animation bắt buộc.
   - Nếu JSON xuất ra **không có** thông tin tag (tuỳ bản LibreSprite), khai báo `animations` thủ công trong file `assets-src/<character>/<stage>.anim.json` (cùng định dạng ở trên); script sẽ ưu tiên file này. Kiểm tra điều này ngay ở Phase 0.
4. **Tạm thời chưa có hoạ sĩ?** Dùng asset CC0 (ví dụ từ Kenney, OpenGameArt — xem [08](08-content-sources.md#8-hình-ảnh-âm-thanh-font-cho-giao-diện)) để làm prototype, giữ đúng định dạng JSON trên để thay sau.

## 3. Bộ máy animation (renderer)

`src/renderer/mascot/engine/SpriteAnimator.ts` — trách nhiệm duy nhất: vẽ frame đúng thời điểm.

```ts
export class SpriteAnimator {
  private current = 'idle'
  private frameIdx = 0
  private acc = 0

  constructor(
    private sheet: SpriteSheet,
    private ctx: CanvasRenderingContext2D
  ) {}

  play(name: string, restart = false) {
    if (name === this.current && !restart) return
    this.current = name
    this.frameIdx = 0
    this.acc = 0
  }

  /** gọi mỗi khung hình requestAnimationFrame với dt (giây) */
  update(dt: number, flip: boolean) {
    const anim = this.sheet.animations[this.current]
    this.acc += dt
    const frameTime = 1 / anim.fps
    while (this.acc >= frameTime) {
      this.acc -= frameTime
      this.frameIdx++
      if (this.frameIdx >= anim.frames.length) {
        if (anim.loop) this.frameIdx = 0
        else {
          this.play(anim.next ?? 'idle')
          return
        }
      }
    }
    this.draw(anim.frames[this.frameIdx], flip)
  }

  private draw(frame: number, flip: boolean) {
    /* drawImage cắt ô frame từ sheet, lật nếu flip */
  }
}
```

- Vòng lặp dùng `requestAnimationFrame`, nhưng **chỉ vẽ lại khi frame thay đổi** (hoạt ảnh 6–12 fps) để tiết kiệm CPU.
- Khi cửa sổ bị ẩn (chế độ yên lặng) → dừng vòng lặp hoàn toàn.
- Chế độ hiệu năng thấp: giới hạn tối đa 8 fps.

## 4. State machine hành vi (brain)

Tách **"bộ não"** (quyết định làm gì) khỏi **"cơ thể"** (animation). Bộ não chạy trong renderer mascot, nhận dữ liệu từ main (chỉ số pet, sự kiện, chế độ yên lặng).

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Walking: hẹn giờ ngẫu nhiên 5–20s
  Walking --> Idle: tới đích / chạm mép
  Idle --> Sleeping: energy < 20 hoặc người dùng không hoạt động 10 phút
  Sleeping --> Idle: được click / người dùng quay lại / energy hồi
  Idle --> Talking: có tin nhắn (nhắc học, dịch, khen)
  Talking --> Idle: hết thời gian hiển thị / người dùng đóng
  Idle --> Quizzing: MicroLessonJob yêu cầu
  Quizzing --> Celebrating: trả lời đúng
  Quizzing --> Idle: sai / bỏ qua
  Celebrating --> Idle
  Idle --> Eating: được cho ăn
  Eating --> Celebrating
  state "Bất kỳ trạng thái" as Any
  Any --> Dragged: mousedown + di chuột
  Dragged --> Falling: thả chuột
  Falling --> Landing: chạm mép dưới
  Landing --> Idle
  Any --> Hidden: chế độ yên lặng
  Hidden --> Idle: hết chế độ yên lặng
```

Bảng trạng thái → animation & hành động:

| Trạng thái      | Animation                       | Hành động                                                                 |
| --------------- | ------------------------------- | ------------------------------------------------------------------------- |
| Idle            | `idle` (đôi khi `yawn`, `wave`) | Chờ, chọn hành động tiếp theo theo trọng số (mood cao → đi dạo nhiều hơn) |
| Walking         | `walk`                          | Gửi `mascot:move-by` mỗi tick, tốc độ ~ 40 px/s, đổi hướng ở mép          |
| Sleeping        | `sleep`                         | Hiện "Zzz", hồi energy nhanh hơn                                          |
| Talking         | `talk`                          | Hiện bong bóng thoại                                                      |
| Quizzing        | `hold-sign` / `think`           | Hiện thẻ hỏi; bật focusable nếu cần gõ                                    |
| Celebrating     | `happy`                         | Hiệu ứng ngôi sao, cộng điểm                                              |
| Eating          | `eat`                           | Món ăn bay vào                                                            |
| Dragged         | `drag`                          | Main di chuyển cửa sổ theo chuột                                          |
| Falling/Landing | `fall` → `land`                 | Main di chuyển cửa sổ xuống mép dưới với gia tốc                          |
| Hidden          | —                               | Cửa sổ `hide()`, dừng render                                              |

Hiện thực: một class `MascotBrain` với `state`, `enter(state)`, `exit(state)`, `tick(dt)`. Không cần thư viện; nếu muốn có thể dùng XState.

## 5. Bong bóng thoại & thẻ tương tác

> ✅ **Đã làm**: `say`, thẻ chỉ số (`stats`, khi rê chuột), `quiz` (hỏi ôn / từ của khoảnh khắc / học nhanh từ đã lưu — `QuizCard.vue`, không tự đóng, có nút "Để sau"). Hàng đợi ưu tiên: stats 0 < ambient 1 < reaction 2 < quiz 2.5 < important 3. Job `micro-quiz` (`src/main/jobs/quizJobs.ts`) chỉ hỏi khi mascot đang hiện và popup không mở. Từ 2026-12-08 quiz xoay cả sổ từ, không lặp một từ cho đến khi các từ khác trong vòng đã hiện ([decisions #70](decisions.md)).

Nằm trong cùng cửa sổ mascot, phía trên đầu nhân vật. Các loại:

| Loại             | Nội dung                            | Thời gian tự đóng              |
| ---------------- | ----------------------------------- | ------------------------------ |
| `say`            | Một câu ngắn ("Chào buổi sáng! ☀️") | 4–6 giây                       |
| `word-card`      | Từ + IPA + nghĩa + nút 🔊 💾 ✖      | 15 giây hoặc khi hover thì giữ |
| `quiz`           | Câu hỏi 2–4 lựa chọn                | Không tự đóng; có nút "Để sau" |
| `translate-hint` | "Dịch đoạn vừa copy?"               | 5 giây                         |
| `reward`         | "+20 XP, +1 🍙"                     | 3 giây                         |

Quy tắc: **tối đa 1 bong bóng** tại một thời điểm, có hàng đợi ưu tiên (`quiz` < `reward` < phản hồi trực tiếp của người dùng). Không hiện bong bóng chủ động khi ở chế độ yên lặng.

> Code hiện tại (`src/renderer/mascot/composables/useBubble.ts`, cập nhật 2026-11-11): `BubblePriority` = `stats 0 < ambient 1 < reaction 2 < quiz 2.5 < important 3`, hàng đợi tối đa 3. Quiz đang mở chỉ bị thay bởi bong bóng ưu tiên **cao hơn** quiz; ngang hoặc thấp hơn thì xếp hàng và hiện sau khi quiz đóng. Bong bóng có `action` (bấm để mở, vd nhắc nhật ký `diary`) giữ **60 giây** thay vì tự đóng theo độ dài chữ (vẫn đóng khi bấm), **không bao giờ đè quiz đang mở** và không bị bỏ khỏi hàng đợi: hàng đầy thì bỏ bong bóng thường cũ nhất.

Câu thoại lưu ở `src/renderer/mascot/dialogue/<characterId>.json`, phân theo ngữ cảnh và level ngôn ngữ:

```json
{
  "greeting.morning": {
    "kids": ["Good morning! ☀️ Chào buổi sáng!"],
    "basic": ["Good morning! Ready to learn?", "Chào buổi sáng! Học 5 phút nhé?"],
    "advanced": ["Morning! Fancy a quick review before work?"]
  },
  "hungry": {
    "kids": ["Bi đói rồi... 🍙"],
    "basic": ["I'm hungry! Học một bài lấy cơm cho mình nhé?"]
  }
}
```

### Câu thoại theo nhân vật

Câu thoại nằm trong i18n: `mascot.lines.<chủ đề>` (chung) và `mascot.chars.<nhân vật>.<chủ đề>` (riêng: Bi hay "nyaa", Lupo nói dịu dàng kiểu sói hú trăng ("ao~"), Draco "khè" + lửa, Robo "bíp bíp", Kitsu "hihi" lém lỉnh). `useLines` dùng câu riêng ~65% số lần (có thì mới dùng), còn lại câu chung; không lặp câu vừa nói. Chủ đề mới `idle`: thỉnh thoảng (4–9 phút một lần, khi mascot rảnh, đang hiện và không ngủ) mascot nói vài câu bâng quơ (nhắc học, uống nước, nghỉ mắt). Test `src/shared/i18n/mascotLines.test.ts` bắt buộc mỗi nhân vật có ≥ 3 câu cho mọi chủ đề ở cả vi/en. Thêm chủ đề → thêm vào danh sách trong test.

## 6. Chỉ số nuôi (pet stats)

Lưu trong main (`pet_state` — xem [10](10-data-model.md)), main tính toán, renderer chỉ hiển thị.

| Chỉ số                   | Khoảng | Giảm theo thời gian                   | Tăng khi                                                 |
| ------------------------ | ------ | ------------------------------------- | -------------------------------------------------------- |
| `hunger` (no)            | 0–100  | −4/giờ khi app mở, −1/giờ khi app tắt | Cho ăn (đồ ăn kiếm từ học)                               |
| `mood` (vui)             | 0–100  | −3/giờ                                | Chơi, được vuốt (click), học xong bài, trả lời đúng quiz |
| `energy` (năng lượng)    | 0–100  | −2/giờ khi thức                       | Ngủ (+10/giờ), đồ uống                                   |
| `affection` (thân thiết) | 0–∞    | Không giảm                            | Mỗi ngày có học, cho ăn, tương tác                       |

**Quy tắc mềm (không phạt):**

- Chỉ số có **sàn 10** — không bao giờ về 0, thú cưng không chết, không bỏ đi.
- Khi app tắt lâu, tính giảm tối đa **24 giờ** (tắt 1 tuần quay lại vẫn chỉ "hơi đói").
- Chỉ số thấp chỉ ảnh hưởng **biểu cảm & câu thoại** (buồn, đói), không khoá chức năng học.
- Với profile trẻ em: tốc độ giảm ×0.5 và không bao giờ hiện trạng thái "buồn" quá lâu.

**Ảnh hưởng của chỉ số lên XP:** mood ≥ 70 → +10% XP ("Bi đang vui nên học vào hơn!"). Chỉ thưởng, không trừ.

## 7. Tương tác của người dùng

Cập nhật 2026-11-10 (đúng với `mascot/App.vue`). Mọi phản ứng dùng lại 19 dáng vector; trạng thái của não → dáng + **chuyển động cả thân** (`PoseAnimator`: bảng `POSE` và `MOTION`; `PetFigure` prop `motion` → lớp CSS `m-*` trên khung, đổi lớp không dựng lại hình).

| Hành động                                   | Trạng thái não | Dáng + chuyển động        | Ghi chú                                                                 |
| ------------------------------------------- | -------------- | ------------------------- | ----------------------------------------------------------------------- |
| Rê chuột tới nhân vật                       | `notice`       | `idle` + `perk`           | Nhún lên, đuôi vẫy nhanh; nghỉ 6 giây giữa hai lần; chỉ khi đang rảnh   |
| Con trỏ ở gần, lệch một bên                 | (vẫn `idle`)   | quay mặt theo             | Lệch quá 0,8 bề ngang; con trỏ phải ở yên bên đó 0,6 giây, hai lần quay cách nhau ≥ 2,5 giây (`MascotBrain.followPointer`); quay bằng transition 0,26 giây |
| Bấm 1 lần                                   | `happy` / `love` / `giggle` / `nuzzle` | `happy`, `happy` + `sway`, `happy` + `wiggle`, `sit` + `squash` | Vuốt ve: gọi `pet:pat`, nói câu `pat`/`patTired` |
| Bấm đúp (2 lần trong 1,6 giây)              | `trick`        | `hello` + `bounce`        | Nhún lấy đà rồi nhảy cẫng hai nhịp, vẫy tay; câu `trick`; không gọi `pet:pat` lần hai |
| Bấm dồn (≥ 4 lần trong 1,6 giây)            | `dizzy`        | `surprised` + `dizzy`     | Lảo đảo; câu `dizzy`                                                    |
| Rê qua lại trên nhân vật, không bấm         | `purr`         | `happy` + `sway`          | ≥ 3 lần đổi chiều, quãng đường ≥ 1,2 bề ngang trong 2 giây; nghỉ 6 giây; câu `stroke` |
| Lăn chuột trên nhân vật                     | `groove`       | `listen` + `shimmy`       | Đeo tai nghe, bước ngang trái phải theo nhạc                            |
| Kéo thả                                     | `drag` → `fall` → `land` | `surprised` → `sit` |                                                                         |
| Chuột phải                                  |                |                           | Menu ngữ cảnh (xem [01](01-features.md) A5); hồ sơ người lớn có đầu menu "Hôm nay: còn N việc · M phút" / "Hôm nay: xong rồi" (mở trang chủ cửa sổ Học tập) và ô "Nhắc lộ trình hôm nay" (`plan.reminderHour` 10 giờ / tắt) |
| Giữ chuột trên nhân vật 0,9 giây            |                |                           | Thẻ chỉ số                                                              |

Động tác tự chơi cũng có chuyển động: `look` = `peek` (nghiêng đầu), `wag` = đuôi/lá vẫy nhanh, `dance` = `sway`, `spin` = dáng `walk` + `shimmy`. Không dùng xoay 360° hay lật ngang cả thân (hình 2D trông giả). Mọi chuyển động `m-*` bắt đầu và kết thúc ở tư thế nghỉ với số vòng hữu hạn; `PetFigure` đặt `--f` = đồng hồ chung nên đổi dáng (dựng lại hình) đuôi vẫn lắc tiếp đúng nhịp. Đang ngủ thì chỉ bấm 1 lần có phản hồi (câu `sleepyPat`).

> **Nhắc lộ trình hôm nay (2026-11-11):** `planJob.ts` gửi `mascot:react {kind:'plan', count, minutes}` một lần mỗi ngày vào giờ `plan.reminderHour`; bong bóng có `action: 'plan'` (giữ 60 giây như nhật ký), bấm → `mascot:open-study` → cửa sổ Học tập ở trang chủ. **Không dùng bấm đúp để mở cửa sổ Học tập**: lần bấm thứ hai của bấm đúp đã là cử chỉ `trick` ở bảng trên.

**Vùng bấm** (`engine/hitRegion.ts`): hình nằm trong Shadow DOM nên không đọc được alpha; mỗi con ở mỗi giai đoạn được phủ bằng vài elip trong toạ độ hình vẽ (đầu + thân chung, rồi tai/sừng/mầm, đuôi, cánh; Huyền thoại có quạt đuôi Thiên Hồ, cánh Long Thần/Thần Rừng/Thần Cơ Giáp, đuôi ngân hà). Con trỏ được đổi sang toạ độ hình theo viewBox (`xMidYMax meet`), tỉ lệ giai đoạn và hướng lật. Đổi hình trong `chars4.py` hoặc `vb`/`scale` trong `export.py` thì phải sửa bảng `EXTRA`/`VIEW_BOX`/`STAGE_SCALE` ở đây.

Cử chỉ (`engine/gestures.ts`): `ClickBurst` đếm bấm liên tiếp, `StrokeDetector` nhận vuốt ve.

## 8. Chế độ yên lặng (Quiet mode)

Do `QuietModeService` trong main quyết định, mascot chỉ làm theo:

> ✅ **Đã làm (Phase 0)** — `src/main/services/QuietModeService.ts` + `src/main/system/win32.ts`:
>
> - Mỗi 2 giây đọc cửa sổ đang active qua Win32 (koffi). Cửa sổ **phủ kín cả màn hình** (kể cả vùng taskbar) và nằm **cùng màn hình với mascot** → ẩn. Cửa sổ maximize thường (còn thấy taskbar) không tính.
> - `SHQueryUserNotificationState` báo game DirectX độc quyền hoặc chế độ trình chiếu → ẩn ở mọi màn hình.
> - Bỏ qua cửa sổ shell (desktop, taskbar, Alt+Tab, Start) và cửa sổ của chính app.
> - Ẩn ngay, nhưng chỉ hiện lại sau 2 lần kiểm tra liên tiếp (~4 giây) để không nhấp nháy khi Alt+Tab.
> - "Người dùng tự ẩn" (tray) và "tạm ẩn vì yên lặng" là hai cờ riêng; tray hiển thị dòng "Đang tạm ẩn vì có app toàn màn hình".
> - Khi bị ẩn, renderer dừng hẳn vòng lặp animation (0% CPU).
>
> ✅ **Đã làm (Phase 1)**: app họp nhận theo tên file `.exe` (Zoom, Teams, Webex, Skype...) hoặc tiêu đề tab trình duyệt (Meet, Teams, Webex...) — quy tắc thuần ở `src/shared/quiet.ts`; khung giờ không làm phiền theo đồng hồ (vắt qua nửa đêm được). Cả hai chỉnh trong menu chuột phải → "Chế độ yên lặng" hoặc trang Cài đặt. `QuietModeService` nhận `QuietEnv` (đọc Win32) qua tham số nên test được không cần Windows.

### Trạng thái ngủ (sleep)

✅ `SleepService` (main) quyết định, mascot chỉ làm theo qua sự kiện `mascot:sleep`: ngủ khi người dùng không đụng máy ≥ 10 phút (`powerMonitor.getSystemIdleTime`) hoặc năng lượng ≤ 20 (ngủ tới khi hồi ≥ 45 — có độ trễ để không chập chờn). Lúc ngủ năng lượng hồi 12/giờ, mascot nằm yên với "Zzz", không hỏi ôn, không nhắc đói; click vào chỉ nhận câu "để Bi ngủ thêm" (không tính vuốt ve). Quy tắc thuần ở `src/shared/sleep.ts`.

| Điều kiện                                                           | Hành vi                                               |
| ------------------------------------------------------------------- | ----------------------------------------------------- |
| Cửa sổ active đang fullscreen (game, video, PowerPoint trình chiếu) | Ẩn mascot hoàn toàn                                   |
| Cửa sổ active là app họp (Zoom, Teams, Webex, tab Meet)             | Ẩn, không nhắc (✅ đã làm, bật/tắt: `quiet.meetings`) |
| Trong khung giờ không làm phiền (`quiet.dnd.*`, vd 22:00–07:00)     | Ẩn, không nhắc (✅ đã làm)                            |
| Người dùng đang gõ phím liên tục (tuỳ chọn)                         | Không hiện bong bóng chủ động, mascot vẫn đứng        |
| Người dùng bấm "Ẩn 30 phút / 1 giờ / đến mai"                       | Ẩn theo thời gian                                     |
| Giờ "Không làm phiền" trong cài đặt (vd 22:00–7:00)                 | Mascot ngủ, không nhắc                                |

Danh sách app họp/game có thể chỉnh trong Cài đặt (lưu theo tên process: `Zoom.exe`, `Teams.exe`, `ms-teams.exe`...).

## 9. Kiểm thử thủ công cho mascot (checklist)

- [ ] Nền trong suốt trên Windows 10 và 11, scale 100%/125%/150%.
- [ ] Click vào vùng trống quanh nhân vật trúng app bên dưới.
- [ ] Kéo sang màn hình thứ hai, nhân vật đứng đúng trên taskbar màn hình đó.
- [ ] Taskbar đặt ở cạnh trái/trên/tự ẩn → nhân vật vẫn đứng hợp lý.
- [ ] Mở video fullscreen → mascot ẩn; thoát → hiện lại.
- [ ] Đang gõ trong Word, mascot hiện bong bóng → không mất focus của Word.
- [ ] CPU khi idle < 2% (Task Manager).

## 10. Biểu cảm & hành động riêng từng nhân vật (2026-10-21)

> **Lịch sử:** các mô tả sprite sheet, script `scripts/sprites/` và gói 288px ở §2, §10, §10b, §11 là bản pixel cũ, đã gỡ ở v2. Hành vi (tương tác, biểu cảm, câu thoại) vẫn đúng.

> **Đã gỡ (2026-11-01, [decisions #45](decisions.md)):** hoạt ảnh `quirk_*`/`click_*` không còn (hình vector dùng 19 dáng chung).

Trước đây cả 5 nhân vật dùng chung một bộ hoạt ảnh. Nay `scripts/sprites/anim.mjs` giữ bộ **chung** (20 hoạt ảnh) và `scripts/sprites/anim-chars.mjs` thêm:

- **TWEAKS** — chỉnh hoạt ảnh chung theo nhân vật (đổi mắt, hiệu ứng, đuôi/cánh): vd Robo "love" mắt thành trái tim, "sad" mắt chữ X, "sleep" tắt đèn; Draco "idle" vỗ cánh nhẹ + khói mũi, "angry" có lửa; Kitsu "happy" nhảy zích-zắc kèm lửa ma xanh; Webby "happy" bắn tơ, "surprised" có vạch giác quan nhện.
- **QUIRKS** — hoạt ảnh đặc trưng `quirk_*`, `MascotBrain` tự chọn ngẫu nhiên khi rảnh (mỗi quirk trọng số 3, xấp xỉ 1/3 số lần "tự chơi"); danh sách lấy từ `sheet.json` của nhân vật đang dùng nên đổi nhân vật là đổi bộ động tác:

| Nhân vật          | Hoạt ảnh đặc trưng                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bi (mèo con)      | `quirk_groom` ngồi liếm chân rửa mặt · `quirk_pounce` rình rồi vồ · `quirk_loaf` nằm co thành ổ bánh mì, gừ gừ                                                   |
| Webby (nhện hero) | `quirk_web` bắn tơ lên cao rồi đu · `quirk_hero` tạo dáng chống hông · `quirk_crawl` bò ngang kiểu nhện                                                          |
| Draco (rồng)      | `quirk_fire` hít vào rồi phun lửa · `quirk_roar` ngửa đầu gầm, xoè cánh · `quirk_tailswish` quật đuôi, ngoái nhìn                                                |
| Robo              | `quirk_scan` quét bằng mắt + tia quét · `quirk_robodance` nhảy robot từng nhịp · `quirk_beep` bíp bíp, sóng âm từ ăng-ten · `quirk_reboot` tắt–chập chờn–bật lại |
| Kitsu (cáo)       | `quirk_pounce` nhảy cao chụp mồi · `quirk_tailfan` xoè đuôi như quạt · `quirk_sneeze` hắt hơi ra lửa ma · `quirk_sit` ngồi ngay ngắn vẫy đuôi                    |

- Kiểu mắt mới (`creature.mjs`): `heart`, `x`, `off`, `scan`, `star` (vẽ riêng cho mắt thường, kính của Webby và visor của Robo). Hiệu ứng mới: `web`, `fire`, `sound`, `sense`, `beep`, `scan`.
- `sheet.json` nay **riêng từng nhân vật** (số frame khác nhau; mọi giai đoạn của một nhân vật cùng bố cục). `idle` luôn là 8 frame đầu. `SpriteAnimator.setSheet(image, meta)` đổi cả metadata khi đổi nhân vật.
- Xem nhanh bằng `node scripts/sprites/preview-quirks.mjs <nhân vật> [giai đoạn] [tên,...]` → `content/.build/quirks-*.png`.
- Thêm động tác mới: thêm vào `QUIRKS[nhân vật]` (tên bắt đầu `quirk_`) rồi `pnpm sprites:characters <nhân vật>`; không cần sửa Brain.

### Tương tác riêng từng nhân vật: bấm, kéo, thả, rơi, ăn

- **Bấm vào** (`click_*`, `MascotBrain.pickClickReaction`): chọn ngẫu nhiên giữa `happy`/`love` chung (trọng số 2) và các phản ứng riêng của nhân vật (trọng số 3):

| Nhân vật | Phản ứng khi bấm                                                                   |
| -------- | ---------------------------------------------------------------------------------- |
| Bi       | `click_purr` gừ gừ nhắm mắt, tim nổi · `click_boop` bị chạm mũi giật mình rồi cười |
| Webby    | `click_spidey` giác quan nhện báo động rồi tạo dáng · `click_flip` lộn nhào kèm tơ |
| Draco    | `click_puff` phụt đốm lửa nhỏ · `click_flapjoy` vỗ cánh nhảy cẫng                  |
| Robo     | `click_beepboop` mắt trái tim, ăng-ten bíp · `click_glitch` chập mạch giật cục     |
| Kitsu    | `click_foxfire` xoay vòng toả lửa ma · `click_tailwag` vẫy đuôi tít, tai dựng      |

- **Kéo / rơi / chạm đất / ăn** (`INTERACTION_TWEAKS` trong `anim-chars.mjs`, chỉnh `drag`, `fall`, `land`, `eat` theo tính cách): Bi bị xách gáy mềm oặt, rơi vẫn tiếp đất bằng bốn chân; Webby bị kéo lên thì **treo lủng lẳng trên một sợi tơ** như anh hùng nhện, bắn tơ bám trần khi rơi, tiếp đất tư thế anh hùng; Draco dang cánh khi rơi, tiếp đất rung bụi, ăn xong ợ khói; Robo bị kéo thì chập chờn tia lửa, rơi báo động, chạm đất khởi động lại; Kitsu xù đuôi cụp tai khi bị nhấc, tiếp đất nhẹ nhàng.
- Thêm phản ứng bấm mới: thêm hoạt ảnh `click_*` vào `CLICKS[nhân vật]` rồi `pnpm sprites:characters <nhân vật>`; Brain tự nhận từ `sheet.json`.
- Ghi chú: file `characters/**/sheet.json` do script sinh nên đã nằm trong `.prettierignore` — đừng chạy prettier lên chúng.

## 10b. Lề khung sprite (2026-10-28)

Chân nhện, đuôi/cánh rồng, tơ, cánh phụ kiện của level cao vượt vùng nhân vật 96×96 và từng bị cắt ngay trong sheet. Nay mỗi khung gồm **vùng nhân vật 96×96 + lề**: 28 px mỗi bên (đối xứng để lật ngang quanh tâm), 20 px phía trên, **không lề đáy** (chân vẫn chạm đáy cửa sổ). Khung = **152×116** (sheet 8 cột = 1216 px rộng). Toạ độ vẽ vẫn tính từ góc vùng 96×96 (âm/≥96 hợp lệ); `gfx.mjs` có `PAD_X`/`PAD_TOP` (env `SPRITE_PAD_X/TOP`, bội số của 4 để dither không đổi). `sheet.json` có `pad: {x, top}` (px thật); `SpriteAnimator` tính tỉ lệ theo vùng nhân vật (`frameSize.w - 2·pad.x`) nên nhân vật không nhỏ đi, và bù lề trên bằng margin âm. Gói 288px cũ (không `pad`) vẫn chạy nhưng còn bị cắt đến khi build lại gói (§11). Hằng số renderer: `shared/pet/sprites.ts` (`PAD_X`, `PAD_TOP`).

## 11. Sprite độ phân giải cao 288px (gói tải thêm, 2026-10-23)

> **Đã gỡ (2026-11-01, [decisions #45](decisions.md)):** gói 288px, `SpritePackManager/Service`, kênh `sprites:*`, panel Cài đặt đã xoá; khi khởi động app tự xoá `userData/sprite-packs/` của người đã tải.

Bộ cài giữ sprite **96×96** (≈ 22 MB). Chủ dự án muốn nét hơn → có thêm **gói tải thêm 288px (3×)** cho cả 5 nhân vật × 5 giai đoạn + toàn bộ lớp phụ kiện, cài trong **Cài đặt → "Thú cưng nét hơn"** (như gói âm thanh bài nghe).

- **Cách vẽ:** lõi `scripts/sprites/gfx.mjs` có hệ số `SPRITE_SCALE` (1 mặc định). Toạ độ vẽ trong `creature.mjs`/`accessories.mjs` vẫn là toạ độ logic 96×96; canvas thật là `96 × SCALE`, hình khối SDF lấy mẫu ở độ phân giải thật nên đường nét mịn hơn (bóng, dither, viền dày ≈ 1 pixel logic). Thiết kế nhân vật không đổi, chỉ nét hơn. `SPRITE_OUT=<thư mục>` ghi sang chỗ khác để không đè sprite 96px của bộ cài.
- **Sinh:** `SPRITE_SCALE=3 SPRITE_OUT=content/.build/sprites-hires node scripts/sprites/make-characters.mjs` (~45 phút) → `node scripts/sprites/build-hires-pack.mjs [ver]` (cần Python + Pillow: PNG → WebP lossless) → `content/.build/pet-sprites-hires-<ver>.zip` + `.sha256`.
- **Chạy trong app:** main (`SpritePackManager`/`SpritePackService`, kênh `sprites:*`) tải gói, kiểm kích thước + sha256, giải nén vào `userData/sprite-packs/`, chỉ nhận đường dẫn đúng mẫu `<nhân vật>/<giai đoạn>/(sheet|acc-*|accb-*).webp|sheet.json`. Ảnh trả cho renderer dạng data URL (CSP đã có `img-src data:`). Renderer: `shared/pet/hires.ts` theo dõi trạng thái; `PetSprite` (cửa sổ Học tập) và `mascot/App.vue` (cửa sổ mascot) dùng gói khi đã cài và rơi về sprite 96px khi chưa cài/thiếu lớp. `SpriteAnimator` vốn đã suy ra tỉ lệ từ `meta.frameSize` nên không đổi bố cục hoạt ảnh. Không trộn hai độ phân giải: thân 288px thì chỉ dùng phụ kiện 288px.
- **Hiển thị:** mascot cỡ 1×–3× hiển thị 48–144px (vector nên luôn nét; gói 288px đã gỡ).
- Dung lượng, số liệu: [17-metrics.md §4](17-metrics.md). Quyết định: [decisions #29](decisions.md).

> **Hiệu năng sprite 288px (2026-10-23):** mỗi sheet trong gói 288px là 2304×8928 px (≈ 82 MB khi giải mã) vì chứa mọi hoạt ảnh. `PetSprite` (cửa sổ Học tập) chỉ cần hoạt ảnh idle nên cắt **hàng đầu** thành `ImageBitmap` (`hiresIdleBitmap`) và vẽ bằng canvas; không dùng nguyên sheet làm `background-image` (12 sprite ≈ 1 GB gây giật). Cửa sổ mascot cần mọi hoạt ảnh nên vẫn nạp cả sheet.

## 12. Gói nhân vật (character pack) — nhân vật ngoài giấy phép MIT (2026-11-16)

> Repo này giấy phép MIT nên **không chứa nhân vật có bản quyền của bên khác**. Nhân vật như vậy đi riêng trong một **gói `.eapack` do chủ dự án giữ riêng và cài bằng tay**; mã nguồn công khai chỉ có cơ chế nạp gói. Quyết định: [decisions #69](decisions.md) (lịch sử: #66–#68).

**Cái gì nằm ở đâu.**

| Phần | Vị trí | Công khai? |
| --- | --- | --- |
| Cơ chế: sơ đồ gói (zod), đăng ký nhân vật lúc chạy, `CharacterPackService`, kênh IPC `characters:*`, mục "Gói nhân vật" trong Cài đặt, công cụ đóng gói `pnpm pack:characters` | `src/shared/schemas/characterPack.ts`, `src/shared/characters.ts`, `src/main/services/CharacterPackService.ts`, `src/main/ipc/characters.ipc.ts`, `src/renderer/shared/characterPacks.ts`, `scripts/character-pack/build.ts` | Có |
| Mã vẽ và xuất (`fan.py`, `fan_<id>.py`, `preview_fan.py`), hình đã xuất, lời thoại, vùng bấm, thiết kế | `private/guest-pack/` (`.gitignore` có `/private/`) | **Không**: bản duy nhất, chưa có quản lý phiên bản |
| Gói đã đóng | `private/guest-pack/dist/guest-characters.eapack` | Không |

**Định dạng gói.** Một file JSON: `format: "english-assistant.character-pack"`, `formatVersion: 1`, `id`, `name`, `version`, `characters[]`; mỗi nhân vật có `id`, `price`, `minLevel`, `emoji`, `name`, `i18n.{vi,en}` (`name`, `desc`, `lines{chủ đề: câu[]}`), `hit` (elip vùng bấm theo giai đoạn), `quirks` (`walk`, `quirks{tên: {seconds, variants}}`) và `art` (đúng nội dung `<id>.pet.json`). Đóng gói: `pnpm pack:characters <thư mục nguồn> [file ra]` (kiểm sơ đồ và tính nhất quán: đủ 19 dáng + trứng ở 4 giai đoạn, khoá quirk khớp hình, CSS có `.tv-<walk> .mv`, lời thoại vi/en cùng chủ đề).

**Cài và gỡ (người dùng).** Cài đặt → "Mascot và yên lặng" → "Gói nhân vật" → "Cài gói nhân vật…" (chọn file `.eapack`) hoặc "Gỡ". Main chép file vào `userData/character-packs/<id gói>.eapack`, đăng ký lại rồi nạp lại mọi cửa sổ (không có nạp nóng). Khi khởi động main nạp mọi gói trong thư mục đó; gói lỗi bị bỏ qua và ghi log, app vẫn chạy. Gỡ gói **không** sửa `pet_states.character_id` hay túi đồ: id lạ tự về Bi (`normalizeCharacterId`), cài lại thì lựa chọn và quyền sở hữu trở lại. Nhân vật của gói vào cửa hàng nhóm "Khách mời đặc biệt"; màn chào chỉ mời 5 nhân vật gốc.

**Kiểm tra gói (không tin nội dung gói).** `unsafeMarkup` và sơ đồ zod trong `characterPack.ts` chạy ở main khi nạp/cài: tối đa 30 MB; id `^[a-z][a-z0-9-]{1,23}$`, không trùng 5 id gốc và không trùng giữa các gói; svg/css (đi vào `innerHTML` và `<style>` của Shadow DOM) bị từ chối nếu có `<script`, `<foreignObject`, `<iframe`, `<object`, `<embed`, `<link`, `<meta`, `<base`, `<form`, thuộc tính `on…=`, `javascript:`, `@import`, `</style`, `expression(`, `href` hay `url(` không trỏ `#id` nội bộ, URL `http(s)`/`//`, `data:`, ký tự `\` (escape CSS) và `&` (thực thể HTML), bình luận/CDATA `<!` (che chuỗi cấm trong `<style>` của SVG), `<style` trong svg (CSS chỉ nằm ở `art.css`), `<set`/`<animate*`, `<image`/`<img`/`<video`/`<audio`, thuộc tính `src=`, `@font-face`, `behavior:`/`-moz-binding`, `:host` (không cho gói tạo kiểu phần tử chủ để phủ lên cửa sổ khác), hoặc thẻ bị cắt giữa chừng giữa hai chuỗi; lời thoại không được chứa `{ } @ |` (cú pháp vue-i18n); id không được là tên thiết bị Windows (`con`, `nul`, `com1`…) vì thành tên file. Danh sách cấm là lớp chặn thứ nhất; lớp thứ hai là CSP của các trang (`default-src 'self'`, `img-src 'self' data:`) không đổi, nên dù lọt cũng không tải được tài nguyên ngoài hay chạy script.

**Đăng ký lúc chạy.** `src/shared/characters.ts` giữ 5 nhân vật gốc (kiểu `BuiltinCharacterId`) và một sổ đăng ký (`registerCharacters`, `allCharacterIds`, `characterDef`, `isPackCharacter`); `CharacterId` là `string`. Main đăng ký gói trước khi dựng service và cửa sổ; mỗi renderer (`mascot`, `study`, `popup`) gọi `loadCharacterPacks(i18n)` trước khi mount: đăng ký nhân vật, trộn chuỗi vào vue-i18n (`characters.<id>.*`, `mascot.chars.<id>.*`), vùng bấm (`registerHitRegions`), manifest quirk (`registerQuirks`). `PetFigure` nạp hình từ file `art/pets` có sẵn, nếu không có thì lấy qua IPC `characters:art` (có nhớ đệm).

**Hoạt ảnh tự do, cách di chuyển riêng, quy tắc 2D (dùng chung mọi nhân vật; vòng 3, 2026-11-14, [decisions #67](decisions.md)).** Khi rảnh, mascot tự diễn một `quirk_*` (trọng số 6 trong `MascotBrain`), diễn một lần rồi về idle; khi đi (dáng `walk`) dùng cách di chuyển riêng. Nguồn: `QUIRKS`, `WALK`, `ROOT` trong module vẽ; `export.py` ghi thêm dáng `quirk_*` vào `pet.json` và `<id>.quirks.json` cho `shared/pet/quirks.ts` / `PoseAnimator`. "Ngẫu nhiên" = biến thể (`quirk_x_1.._N`), module vẽ không dùng random. Quirk có `acc=False` thì ẩn phụ kiện lúc diễn (`hideAcc`). Quy tắc chuyển động 2D (chủ dự án: "2D mà lật nhìn xấu"): chỉ nhấc/hạ thẳng đứng, đu đưa ngang, bẹp/giãn dọc, tay-chân-đuôi quay quanh khớp; cấm lật ngang giả 3D, hoạt ảnh nghiêng chúi/lắc trước-sau, lộn vòng, treo ngược. Ngoại lệ có chủ đích: tư thế bay vẽ tĩnh với thân kéo chéo ra sau và đầu thẳng; con lắc treo trên tơ xoay thân tới ±25°. Khi đi, chuyển động chỉ áp lên nhóm `.mv` (thân + phụ kiện) bằng CSS `.tv-<WALK> .mv` (đơn vị hình); nền và cảnh Huyền thoại đứng yên (phần trước dấu `<!--MV-->` thành `still` trong `pet.json`). Vùng bấm không đi theo thân khi bay/nhảy (lệch ≤ ~10%). Fidget `spin` dùng dáng `walk`, nên nhân vật có cách di chuyển riêng "bay tại chỗ" khi xoay.

**Vẽ và xuất nhân vật của gói.** Đặt `MASCOT_EXTRA_DIR=<thư mục có fan.py>` (`MASCOT_EXTRA_OUT` mặc định `<thư mục>/../art`) rồi chạy `python scripts/design-data/mascot/export.py <id…>`; khi không đặt biến, `pnpm mascot` chỉ xuất 5 nhân vật gốc và cho kết quả giống hệt (`git diff --quiet src/renderer/shared/art/pets`). Hợp đồng module (`ID`, `draw`, `props`, `QUIRKS`, `WALK`, `ROOT`, `EGG`, `ANCHOR`, `BACKDROP`, `CSS`, `HIT`) ghi ở đầu `private/guest-pack/mascot/fan.py`; hướng dẫn dựng lại gói: `private/guest-pack/README.md`.

**Còn lại / rủi ro.** Gỡ gói thì tên thú cưng mặc định của nhân vật đó vẫn giữ cho tới khi người dùng đổi. File `.eapack` của gói nội dung (từ điển) cùng đuôi: chọn nhầm sẽ báo "gói không hợp lệ". Nhân vật có bản quyền vẫn nằm trong lịch sử git nếu từng commit — nhánh `feat/shop-characters` chưa commit nên chưa có; **không commit thư mục `private/`, không phát hành `dist/`** (chỉ chủ dự án phát tay). Tất cả vẫn chỉ xem qua khung chụp và `pnpm ui:shot`; chưa ai dùng thử lâu dài.


**Lỗi cũ phát hiện khi làm (chưa sửa, ngoài phạm vi):** `export.tag_neck` bọc thừa phần tử đứng ngay sau đồ cổ mặc định vào `<g class="nk">` — vd Kitsu thiếu niên mất nền tai trái, Bi thiếu niên mất tai trái khi đeo phụ kiện cổ. Nguyên nhân: giới hạn `j < len(bare) - i` dùng `i` trước khi lùi về đầu thẻ. Sửa thì phải xuất lại 5 file `pet.json` gốc.
