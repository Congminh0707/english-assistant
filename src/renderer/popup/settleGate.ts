export interface SettleGate {
  /** Ghi nhận một lượt chạy mới, trả lại chính promise đó */
  track: (run: Promise<void>) => Promise<void>
  /** Xong khi lượt mới nhất đã kết thúc (kể cả lỗi), dù lượt đó bắt đầu sau khi đã gọi hàm này */
  settled: () => Promise<void>
}

/**
 * Chờ lượt dịch đang có hiệu lực. Lượt đầu có thể bị lượt sau thay thế (model vừa sẵn sàng) và kết thúc sớm khi chưa
 * dịch gì, nên chỉ chờ promise của lượt đầu là chưa đủ.
 */
export function createSettleGate(): SettleGate {
  let latest: Promise<void> = Promise.resolve()

  function track(run: Promise<void>): Promise<void> {
    latest = run
    return run
  }

  async function settled(): Promise<void> {
    let waited: Promise<void>
    do {
      waited = latest
      await waited.catch(() => undefined)
    } while (waited !== latest)
  }

  return { track, settled }
}
