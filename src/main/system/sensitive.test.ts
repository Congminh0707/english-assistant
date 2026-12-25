import { describe, expect, it } from 'vitest'
import { sentenceLooksSensitive } from './sensitive'

describe('sentenceLooksSensitive', () => {
  it.each([
    ['mã số', 'My code is 4821.'],
    ['email', 'Mail me at a@b.com'],
    ['link có giao thức', 'See https://x.io/a'],
    ['link không có giao thức', 'Read it on example.com/news today.'],
    ['khoá API', 'Use sk-abc123 now'],
    ['khoá API trong ngoặc kép', 'Use "sk-abc123", please.'],
    ['mật khẩu kết thúc bằng dấu câu', 'My password is Passw0rd123!'],
    ['số thẻ tách bằng khoảng trắng', 'Card 12 34 56 is mine.'],
    ['số điện thoại tách bằng gạch', 'Call 090-123-456 now.'],
    ['số tách bằng gạch dài', 'Room 12–34 is free.'],
    ['năm dính với số khác', 'Dial 1998 22 for help.'],
    ['năm dính trong mã', 'The code is AB1998.'],
    ['ngày sinh tách bằng gạch chéo', 'I was born on 12/05/1998.'],
    ['ngày sinh có khoảng trắng', 'I was born on 12 / 05 / 1998.'],
    ['ngày sinh tách bằng dấu chấm', 'I was born on 12.05.1998.'],
    ['số điện thoại tách bằng dấu chấm', 'Call 090.123.456 now.'],
    ['khoá API có sở hữu cách', "The sk-abc123's owner left."],
    ['4 chữ số không phải năm', 'It cost 2500 dollars.']
  ])('chặn: %s', (_name, text) => {
    expect(sentenceLooksSensitive(text)).toBe(true)
  })

  it.each([
    ['năm', 'I was born in 1998.'],
    ['năm 20xx trong ngoặc', 'The show (2024) was great.'],
    ['thập niên', 'Music from the 1990s is fun.'],
    ['số ngắn', 'She has 12 cats.'],
    ['từ dài viết hoa kèm dấu phẩy', 'Unfortunately, we missed the train.'],
    ['sở hữu cách', "Grandmother's house is old."],
    ['sở hữu cách, dấu nháy cong', 'I like Shakespeare’s plays.'],
    ['năm cuối câu', 'He left in 1998. She stayed.'],
    ['câu thường', 'He seemed reluctant to talk, e.g. about work.']
  ])('cho qua: %s', (_name, text) => {
    expect(sentenceLooksSensitive(text)).toBe(false)
  })
})
