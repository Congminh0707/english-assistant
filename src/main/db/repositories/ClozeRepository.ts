import { and, asc, eq, gt, isNotNull, isNull, lt, notExists, or, sql } from 'drizzle-orm'
import type { ClozeCandidate } from '@shared/cards'
import { uuidv7 } from '@shared/ids'
import type { UserDb } from '../client'
import { clozeAiWords, clozeSentences, srsCards } from '../schema'

/** Câu luyện do AI viết (cloze_sentences) và theo dõi lượt viết của từng từ (cloze_ai_words) */
export class ClozeRepository {
  constructor(private readonly db: UserDb) {}

  /** Các câu còn dùng của một từ; thứ tự cố định vì thẻ chọn câu theo số lần ôn */
  forWord(
    profileId: string,
    contentId: string
  ): { senseVi: string | null; sentences: ClozeCandidate[] } {
    const sentences = this.db
      .select({ id: clozeSentences.id, en: clozeSentences.en, vi: clozeSentences.vi })
      .from(clozeSentences)
      .where(
        and(
          eq(clozeSentences.profileId, profileId),
          eq(clozeSentences.contentId, contentId),
          isNull(clozeSentences.deletedAt)
        )
      )
      .orderBy(asc(clozeSentences.id))
      .all()
    if (!sentences.length) return { senseVi: null, sentences }
    const word = this.db
      .select({ senseVi: clozeAiWords.senseVi })
      .from(clozeAiWords)
      .where(and(eq(clozeAiWords.profileId, profileId), eq(clozeAiWords.contentId, contentId)))
      .get()
    return { senseVi: word?.senseVi ?? null, sentences }
  }

  /**
   * Từ đang học còn thiếu câu AI, theo thứ tự nên thử: chưa thử lần nào, rồi thử lâu nhất, rồi sắp đến hạn. Từ đã có câu
   * thì bỏ qua, kể cả khi người học đã bỏ hết các câu đó.
   */
  candidates(
    profileId: string,
    maxAttempts: number
  ): Array<{ contentId: string; saved: string | null }> {
    return this.db
      .select({ contentId: srsCards.contentId, saved: srsCards.contextSentence })
      .from(srsCards)
      .leftJoin(
        clozeAiWords,
        and(
          eq(clozeAiWords.profileId, srsCards.profileId),
          eq(clozeAiWords.contentId, srsCards.contentId)
        )
      )
      .where(
        and(
          eq(srsCards.profileId, profileId),
          eq(srsCards.direction, 'en_vi'),
          isNull(srsCards.deletedAt),
          eq(srsCards.suspended, false),
          gt(srsCards.reps, 0),
          isNotNull(srsCards.contextSentence),
          or(isNull(clozeAiWords.attempts), lt(clozeAiWords.attempts, maxAttempts)),
          notExists(
            this.db
              .select({ id: clozeSentences.id })
              .from(clozeSentences)
              .where(
                and(
                  eq(clozeSentences.profileId, srsCards.profileId),
                  eq(clozeSentences.contentId, srsCards.contentId)
                )
              )
          )
        )
      )
      .orderBy(asc(clozeAiWords.lastAttemptAt), asc(srsCards.due)) // SQLite xếp NULL (chưa thử) lên đầu
      .all()
  }

  /** Ghi một lần thử; `answered` = Claude đã trả lời (mới tính vào số lần thử), `senseVi` null = giữ nghĩa cũ */
  recordAttempt(
    profileId: string,
    contentId: string,
    data: { answered: boolean; senseVi: string | null },
    now: number
  ): void {
    const add = data.answered ? 1 : 0
    this.db
      .insert(clozeAiWords)
      .values({ profileId, contentId, senseVi: data.senseVi, attempts: add, lastAttemptAt: now })
      .onConflictDoUpdate({
        target: [clozeAiWords.profileId, clozeAiWords.contentId],
        set: {
          attempts: sql`${clozeAiWords.attempts} + ${add}`,
          lastAttemptAt: now,
          senseVi: sql`coalesce(${data.senseVi}, ${clozeAiWords.senseVi})`
        }
      })
      .run()
  }

  /** Lưu các câu của một từ; trả về số câu thật sự thêm */
  insert(
    profileId: string,
    contentId: string,
    sentences: Array<{ en: string; vi: string }>,
    model: string,
    now: number
  ): number {
    let added = 0
    for (const { en, vi } of sentences) {
      added += this.db
        .insert(clozeSentences)
        .values({
          id: uuidv7(now),
          profileId,
          contentId,
          en,
          vi,
          model,
          createdAt: now,
          updatedAt: now
        })
        .onConflictDoNothing()
        .run().changes
    }
    return added
  }

  /** Bỏ một câu (xoá mềm, để từ không bị gửi lại); false nếu hồ sơ này không có câu đó hoặc đã bỏ */
  drop(profileId: string, id: string, now: number): boolean {
    return (
      this.db
        .update(clozeSentences)
        .set({ deletedAt: now, updatedAt: now })
        .where(
          and(
            eq(clozeSentences.profileId, profileId),
            eq(clozeSentences.id, id),
            isNull(clozeSentences.deletedAt)
          )
        )
        .run().changes > 0
    )
  }
}
