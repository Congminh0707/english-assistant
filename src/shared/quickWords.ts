/**
 * Vòng từ cho popup học nhanh của mascot.
 * Một vòng hiện mỗi từ trong sổ đúng một lần (không lặp cho đến khi hết kho),
 * rồi mới thêm suất của từ đang cần ôn. Từ yếu có nhiều suất hơn, nhưng suất thêm
 * nằm sau lượt đầu của cả kho và được rải cách nhau.
 */

/** Suất của một từ trong một vòng. 1 = một lần, 3 = nhiều nhất. */
export interface QuickWordCard {
  id: string
  slots: number
}

/** Ô xen một từ mới khi cả kho đang nghỉ (không có từ cần hỏi). */
export const QUICK_WORD_DISCOVER = 'quick:discover'

export interface QuickWordDrawOptions {
  /** Từ vừa hiện: vòng mới không mở đầu bằng từ này nếu còn từ khác */
  avoid?: readonly string[]
  /** Id không phải thẻ (vd từ mới). Mỗi vòng một suất, sau lượt đầu của mọi từ đã lưu */
  extras?: readonly string[]
}

/**
 * Số suất trong một vòng.
 * Không được hỏi (chưa đến hạn, hoặc từ mới vượt hạn mức ngày) → 1.
 * Đến hạn và đang học / hay quên / độ nhớ còn thấp → 3. Đến hạn còn lại → 2.
 */
export function quickWordSlots(
  card: { due: number; state: number; stability: number; lapses: number },
  now: number,
  gradeable: boolean
): number {
  if (!gradeable || card.due > now) return 1
  const learning = card.state === 0 || card.state === 1 || card.state === 3
  if (learning || card.lapses >= 2 || (card.stability > 0 && card.stability < 7)) return 3
  return 2
}

function clampSlots(slots: number): number {
  if (!Number.isFinite(slots) || slots < 1) return 1
  return Math.min(3, Math.floor(slots))
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

function orderAvoid(
  ids: readonly string[],
  avoid: ReadonlySet<string>,
  random: () => number
): string[] {
  const shuffled = shuffle(ids, random)
  if (!avoid.size || shuffled.length < 2) return shuffled
  const fresh = shuffled.filter((id) => !avoid.has(id))
  if (!fresh.length) return shuffled
  return [...fresh, ...shuffled.filter((id) => avoid.has(id))]
}

/** A B C A B C — không dồn hai suất của cùng một từ cạnh nhau khi còn từ khác. */
function spreadCopies(ids: readonly string[], random: () => number): string[] {
  if (!ids.length) return []
  const counts = new Map<string, number>()
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
  const unique = shuffle([...counts.keys()], random)
  const max = Math.max(...counts.values())
  const out: string[] = []
  for (let round = 0; round < max; round++) {
    for (const id of unique) {
      const left = counts.get(id) ?? 0
      if (left <= 0) continue
      out.push(id)
      counts.set(id, left - 1)
    }
  }
  return out
}

export function buildQuickWordQueue(
  cards: readonly QuickWordCard[],
  random: () => number,
  opts: QuickWordDrawOptions = {}
): string[] {
  const avoid = new Set(opts.avoid ?? [])
  const priority: string[] = []
  const rest: string[] = []
  const extra: string[] = []
  for (const card of cards) {
    const slots = clampSlots(card.slots)
    if (slots >= 2) priority.push(card.id)
    else rest.push(card.id)
    for (let i = 1; i < slots; i++) extra.push(card.id)
  }
  const first = [...orderAvoid(priority, avoid, random), ...orderAvoid(rest, avoid, random)]
  return [...first, ...(opts.extras ?? []), ...spreadCopies(extra, random)]
}

/** Lấy từ kế tiếp. Hết hàng thì dựng vòng mới. Id không còn trong kho bị bỏ. */
export function takeQuickWord(
  cards: readonly QuickWordCard[],
  queue: readonly string[],
  random: () => number,
  opts: QuickWordDrawOptions = {}
): { id: string | null; queue: string[] } {
  const alive = new Set(cards.map((c) => c.id))
  const extras = new Set(opts.extras ?? [])
  let next = queue.filter((id) => alive.has(id) || extras.has(id))
  if (!next.length) next = buildQuickWordQueue(cards, random, opts)
  if (!next.length) return { id: null, queue: [] }
  return { id: next[0], queue: next.slice(1) }
}
