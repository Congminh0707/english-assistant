/**
 * Chuỗi có vẻ là dữ liệu nhạy cảm (mật khẩu, token, OTP, số thẻ) → không xử lý, không lưu
 * (docs/16-privacy-and-security.md#2).
 */
export function looksSensitive(text: string): boolean {
  const t = text.trim()
  if (!t || /\s/.test(t)) return false
  if (/^\d[\d -]{5,}$/.test(t)) return true // OTP, số thẻ, số tài khoản
  if (t.length >= 12) {
    const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(t)).length
    if (kinds >= 3) return true // chuỗi kiểu mật khẩu / API key
  }
  return /^(sk|pk|ghp|gho|xox[bp])[-_]/i.test(t)
}

const EMAIL = /[^\s@]+@[^\s@]+/
/** Có giao thức, có www., hoặc tên miền trần kiểu example.com */
const LINK = /[a-z][a-z\d+.-]*:\/\/|\bwww\.|\b[a-z\d-]+\.[a-z]{2,}\b/i
/** Từ 4 chữ số trở lên, kể cả khi tách nhóm bằng khoảng trắng, gạch, gạch chéo hay dấu chấm (ngày sinh, số điện thoại) */
const DIGIT_RUN = /\d(?:[\s\p{Pd}./]*\d){3,}/gu
const YEAR = /^(?:19|20)\d\d$/

/**
 * Như `looksSensitive` nhưng cho cả câu: có từ giống mật khẩu/khoá, email, link hoặc dãy số dài (trừ năm 19xx, 20xx).
 * Thà chặn nhầm còn hơn gửi nhầm. Không nhận ra được tên người, địa chỉ hay bí mật viết bằng chữ thường.
 */
export function sentenceLooksSensitive(text: string): boolean {
  const t = text.normalize('NFKC')
  if (EMAIL.test(t) || LINK.test(t)) return true
  for (const m of t.matchAll(DIGIT_RUN)) {
    // Năm đứng riêng (kể cả "1990s") thì cho qua, dính với chữ khác thì là mã
    const attached =
      /[\p{L}_]$/u.test(t.slice(0, m.index)) ||
      /^(?!s\b)[\p{L}_]/u.test(t.slice(m.index + m[0].length))
    if (!YEAR.test(m[0]) || attached) return true
  }
  return t.split(/\s+/).some((raw) => {
    // Sở hữu cách làm từ thường trông như mật khẩu (Grandmother's: hoa, thường, dấu) nên bỏ đi trước khi xét
    const token = raw.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '').replace(/['’]s$/i, '')
    // Dấu ở cuối có thể thuộc về mật khẩu (Passw0rd123!) nên từ có chữ số thì xét cả dạng chưa cắt
    return looksSensitive(token) || (/\d/.test(raw) && looksSensitive(raw))
  })
}
