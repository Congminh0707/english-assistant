import { z } from 'zod'

export const PetStageSchema = z.enum(['egg', 'baby', 'teen', 'adult', 'legend'])

export const PetStateSchema = z.object({
  name: z.string(),
  characterId: z.string(),
  /** Giai đoạn đang hiển thị (người dùng có thể chọn lại giai đoạn đã qua; mặc định = maxStage) */
  stage: PetStageSchema,
  /** Giai đoạn cao nhất đã mở khoá theo level — dùng cho tiến hoá, không phụ thuộc lựa chọn hiển thị */
  maxStage: PetStageSchema,
  level: z.number().int(),
  xpInLevel: z.number().int(),
  xpForNext: z.number().int(),
  totalXp: z.number().int(),
  coins: z.number().int(),
  hunger: z.number(),
  mood: z.number(),
  energy: z.number(),
  affection: z.number().int(),
  /** Phụ kiện đang đeo ('acc:bow'...) */
  equipped: z.array(z.string())
})
export type PetState = z.infer<typeof PetStateSchema>

export const InventoryItemSchema = z.object({
  itemId: z.string(),
  quantity: z.number().int()
})
export type InventoryItem = z.infer<typeof InventoryItemSchema>

/** Phản ứng một lần của mascot do main yêu cầu (renderer chọn animation + câu thoại) */
export const MascotReactionSchema = z.object({
  /**
   * 'diary': nhắc viết nhật ký tối (bấm bong bóng → mở trang nhật ký)
   * 'plan': nhắc lộ trình hôm nay còn dở (bấm bong bóng → trang chủ cửa sổ Học tập)
   */
  kind: z.enum(['eat', 'hungry', 'level-up', 'mission', 'achievement', 'diary', 'plan']),
  /** kind = 'achievement': thành tựu nổi bật nhất vừa mở khoá và số thành tựu mới */
  achievementId: z.string().optional(),
  /** kind = 'achievement': số thành tựu mới; kind = 'plan': số mục chưa xong */
  count: z.number().int().optional(),
  /** kind = 'plan': tổng phút của các mục chưa xong */
  minutes: z.number().int().optional()
})
export type MascotReaction = z.infer<typeof MascotReactionSchema>

/** Mascot đi ngủ / thức dậy (main quyết định) */
export const MascotSleepSchema = z.object({
  sleeping: z.boolean(),
  reason: z.enum(['afk', 'tired']).nullable()
})
export type MascotSleep = z.infer<typeof MascotSleepSchema>
