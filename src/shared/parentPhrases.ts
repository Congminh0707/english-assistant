// "Câu nói với con": câu tiếng Anh ngắn bố mẹ nói ngay khi bé đang học trên giao diện Học tập (hồ sơ trẻ em).
// Nội dung tự soạn (license proprietary-own, như content/curated), lấy đúng câu chữ của các bài "Học cùng con"
// (content/curated/lessons/12-parenting.json, 19-parenting-2.json, 20-parenting-3.json) để trùng khoá âm thanh của gói.
// Script build gói âm thanh (scripts/audio/build-listening-audio.mjs) nạp file này bằng Node: giữ thuần, không import.

export type ParentPhraseGroupId = 'praise' | 'instruct' | 'ask' | 'encourage' | 'start' | 'finish'

export interface ParentPhrase {
  en: string
  /** Nghĩa tiếng Việt hiện cho bố mẹ */
  vi: string
}

export interface ParentPhraseGroup {
  /** Tên nhóm qua i18n: `study.parent.phrases.groups.<id>` */
  id: ParentPhraseGroupId
  phrases: ParentPhrase[]
}

/** Giọng + tốc độ khi đọc (ParentPhrases.vue: speak(en, 'us', 0.9)) — gói âm thanh tạo đúng khoá này */
export const PARENT_PHRASE_ACCENT = 'us'
export const PARENT_PHRASE_RATE = 0.9

export const PARENT_PHRASES: ParentPhraseGroup[] = [
  {
    id: 'praise',
    phrases: [
      { en: 'Good job!', vi: 'Con làm tốt lắm!' },
      { en: 'Well done!', vi: 'Giỏi lắm!' },
      { en: 'Great!', vi: 'Tuyệt!' },
      { en: 'You did it!', vi: 'Con làm được rồi!' },
      { en: 'You listened carefully!', vi: 'Con nghe kỹ lắm!' },
      { en: 'High five!', vi: 'Đập tay nào!' },
      { en: "I'm proud of you.", vi: 'Bố mẹ tự hào về con.' }
    ]
  },
  {
    id: 'instruct',
    phrases: [
      { en: 'Look!', vi: 'Nhìn này!' },
      { en: 'Listen!', vi: 'Nghe này!' },
      { en: 'Point to the cat.', vi: 'Con chỉ vào con mèo đi.' },
      { en: 'Pick one!', vi: 'Con chọn một cái đi!' },
      { en: 'Repeat after me.', vi: 'Con nói theo bố mẹ nhé.' },
      { en: 'Say it with me.', vi: 'Cùng nói với bố mẹ nào.' },
      { en: 'Your turn.', vi: 'Đến lượt con.' },
      { en: "Let's count! One, two, three.", vi: 'Mình đếm nào! Một, hai, ba.' },
      { en: 'Clap your hands.', vi: 'Vỗ tay nào.' },
      { en: 'Turn the page, please.', vi: 'Con lật trang đi.' }
    ]
  },
  {
    id: 'ask',
    phrases: [
      { en: 'What is this?', vi: 'Đây là cái gì?' },
      { en: 'Is it a cat?', vi: 'Có phải con mèo không?' },
      { en: 'Which one is the dog?', vi: 'Cái nào là con chó?' },
      { en: 'What color is it?', vi: 'Nó màu gì?' },
      { en: 'How many?', vi: 'Có mấy cái?' },
      { en: 'What do you see?', vi: 'Con thấy gì?' },
      { en: 'Can you say it?', vi: 'Con nói được không?' }
    ]
  },
  {
    id: 'encourage',
    phrases: [
      { en: "Nice try! Let's try again.", vi: 'Con đã cố gắng rồi! Mình thử lại nhé.' },
      { en: "It's okay. Try again.", vi: 'Không sao đâu. Con thử lại nhé.' },
      { en: "It's okay. That word is hard.", vi: 'Không sao đâu. Từ đó khó mà.' },
      { en: "Don't give up. You can do it!", vi: 'Đừng bỏ cuộc. Con làm được mà!' },
      { en: 'Take a deep breath.', vi: 'Con hít một hơi thật sâu nào.' },
      { en: 'One more time!', vi: 'Thêm một lần nữa nhé!' }
    ]
  },
  {
    id: 'start',
    phrases: [
      { en: 'Are you ready?', vi: 'Con sẵn sàng chưa?' },
      { en: "Let's play!", vi: 'Mình chơi nào!' },
      { en: 'Come here, please.', vi: 'Con lại đây nào.' },
      { en: 'Sit down, please.', vi: 'Con ngồi xuống nào.' },
      { en: "Let's read a book.", vi: 'Mình đọc sách nào.' }
    ]
  },
  {
    id: 'finish',
    phrases: [
      { en: 'All done!', vi: 'Xong rồi!' },
      { en: 'Time to stop.', vi: 'Đến giờ dừng rồi.' },
      { en: "Let's take a break.", vi: 'Mình nghỉ một chút nhé.' },
      { en: 'Do you want a hug?', vi: 'Con có muốn bố mẹ ôm không?' },
      { en: 'See you tomorrow!', vi: 'Mai gặp lại nhé!' }
    ]
  }
]
