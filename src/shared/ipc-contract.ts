// Hợp đồng IPC: một nguồn định nghĩa duy nhất cho input/output của mọi kênh (docs/13-coding-conventions.md#3-ipc).
// Main validate input bằng các schema này; renderer/preload chỉ dùng kiểu (import type).
import { z } from 'zod'
import type { EventName, InvokeChannel, SendChannel } from './ipc-channels'
import {
  InventoryItemSchema,
  MascotReactionSchema,
  MascotSleepSchema,
  PetStageSchema,
  PetStateSchema
} from './schemas/pet'
import { SettingsSchema, SettingUpdateSchema } from './schemas/settings'
import {
  HardWordSchema,
  LookupResultSchema,
  PopupQuerySchema,
  SaveWordInputSchema,
  SaveWordResultSchema
} from './schemas/dictionary'
import { QuizAnswerInputSchema, QuizAnswerResultSchema, QuizSchema } from './schemas/quiz'
import {
  ShopBuyInputSchema,
  ShopEquipInputSchema,
  ShopSelectCharacterInputSchema,
  ShopStateSchema
} from './schemas/shop'
import {
  LessonCatalogSchema,
  LessonCompleteInputSchema,
  LessonCompleteResultSchema,
  LessonKindInputSchema,
  LessonSchema
} from './schemas/lesson'
import {
  KidsCompleteInputSchema,
  KidsCompleteResultSchema,
  KidsHomeSchema,
  KidsNextSchema,
  KidsRateInputSchema,
  KidsRateResultSchema,
  KidsRewardResultSchema,
  KidsStickersSchema,
  KidsTickInputSchema,
  KidsUnitsSchema,
  ParentExtendInputSchema,
  ParentForgotSchema,
  ParentResetInputSchema,
  ParentReportSchema,
  ParentSetPinInputSchema,
  ParentStatusSchema,
  ParentVerifyInputSchema,
  ParentVerifyResultSchema,
  UsageStatusSchema
} from './schemas/kids'
import {
  KidsVisitDoneInputSchema,
  KidsVisitDoneResultSchema,
  KidsVisitInputSchema,
  KidsVisitSchema,
  KidsWorldViewSchema
} from './schemas/kidsWorld'
import { CourseDetailSchema, CourseListSchema } from './schemas/course'
import { PhrasebookSchema } from './schemas/phrasebook'
import { StatsSchema } from './schemas/stats'
import { UpdateStatusSchema } from './schemas/update'
import { AudioClipInputSchema, AudioClipResultSchema } from './schemas/audio'
import { TtsPrefetchInputSchema, TtsSpeakInputSchema, TtsSpeakResultSchema } from './schemas/tts'
import {
  PronEvaluateInputSchema,
  PronunciationEvaluationSchema,
  PronunciationStatusSchema,
  SttTranscribeInputSchema,
  SttTranscribeResultSchema
} from './schemas/stt'
import {
  PracticeAnswerInputSchema,
  PracticeAnswerResultSchema,
  PracticeStartInputSchema,
  PracticeStartResultSchema
} from './schemas/practice'
import {
  PlacementAnswerInputSchema,
  PlacementAnswerResultSchema,
  PlacementStartSchema
} from './schemas/placement'
import {
  VideoPlayInputSchema,
  VideoPlaySchema,
  VideoResultSchema,
  VideoSubmitInputSchema,
  VideoSummarySchema
} from './schemas/video'
import {
  ToeicAttemptSchema,
  ToeicBankInfoSchema,
  ToeicResultSchema,
  ToeicStartInputSchema,
  ToeicStartResultSchema,
  ToeicSubmitInputSchema
} from './schemas/toeic'
import {
  ProfileInfoSchema,
  ProfileSetupInputSchema,
  ProfileUpdateInputSchema
} from './schemas/profile'
import {
  TranslateDirectionInputSchema,
  TranslateInputSchema,
  TranslateInstallInputSchema,
  TranslateOnlineStatusSchema,
  TranslateSetKeyInputSchema,
  TranslateSetCloudKeyInputSchema,
  TranslateClearCloudKeyInputSchema,
  TranslateResultSchema,
  TranslateStatusEventSchema,
  TranslateStatusSchema
} from './schemas/translate'
import {
  DailyPlanSchema,
  MissionsStateSchema,
  SaveManyInputSchema,
  SaveManyResultSchema,
  StudyBackfillResultSchema,
  StudyNextSchema,
  StudyOverviewSchema,
  StudyRateInputSchema,
  StudyRateResultSchema,
  WordListItemSchema
} from './schemas/study'
import { AiExplainInputSchema, AiStatusSchema, GrammarExplainSchema } from './schemas/ai'
import {
  TranslateCheckInputSchema,
  TranslateCheckResultSchema,
  WritingFeedbackRequestSchema,
  WritingResultSchema
} from './schemas/writing'
import { SpeakingFeedbackRequestSchema, SpeakingResultSchema } from './schemas/speaking'
import {
  DiaryCorrectResultSchema,
  DiaryEntrySchema,
  DiarySaveInputSchema,
  DiaryTodaySchema
} from './schemas/diary'
import {
  FreeWritingCreateInputSchema,
  FreeWritingEntrySchema,
  FreeWritingFeedbackResultSchema,
  FreeWritingIdInputSchema,
  FreeWritingListInputSchema,
  FreeWritingListSchema,
  FreeWritingUpdateInputSchema,
  FreeWritingViewSchema
} from './schemas/freeWriting'

import {
  CharacterArtInputSchema,
  CharacterInstallResultSchema,
  CharacterPacksSchema,
  CharacterRemovePackInputSchema,
  PetArtSchema
} from './schemas/characterPack'

export const WalkResultSchema = z.object({ blocked: z.enum(['left', 'right']).nullable() })
export const DragEndResultSchema = z.object({ falling: z.boolean() })
export type WalkResult = z.infer<typeof WalkResultSchema>
export type DragEndResult = z.infer<typeof DragEndResultSchema>

export const invokeContract = {
  'mascot:drag-end': { input: z.void(), output: DragEndResultSchema },
  'mascot:walk': { input: z.number().finite().min(-20).max(20), output: WalkResultSchema },
  'pet:get': { input: z.void(), output: PetStateSchema },
  'pet:pat': { input: z.void(), output: PetStateSchema },
  'pet:feed': { input: z.object({ itemId: z.string().min(1) }), output: PetStateSchema },
  'pet:set-stage': { input: z.object({ stage: PetStageSchema }), output: PetStateSchema },
  'inventory:list': { input: z.void(), output: z.array(InventoryItemSchema) },
  'settings:get-all': { input: z.void(), output: SettingsSchema },
  'settings:set': { input: SettingUpdateSchema, output: SettingsSchema },
  'dictionary:lookup': {
    input: z.object({ text: z.string().max(2000) }),
    output: LookupResultSchema
  },
  /** Level của từng từ trong bài đọc (từ không có trong từ điển thì bỏ qua) — để tô màu từ khó */
  'dictionary:levels': {
    input: z.object({ words: z.array(z.string().max(60)).max(600) }),
    output: z.record(z.string(), z.string())
  },
  /** Từ trên trình độ, chưa có trong sổ, của câu đang tra ở popup (tiếng Việt → mảng rỗng) */
  'dictionary:hard-words': {
    input: z.object({ text: z.string().max(2000) }),
    output: z.array(HardWordSchema).max(8)
  },
  'vocab:save': { input: SaveWordInputSchema, output: SaveWordResultSchema },
  'quiz:answer': { input: QuizAnswerInputSchema, output: QuizAnswerResultSchema },
  'study:overview': { input: z.void(), output: StudyOverviewSchema },
  'study:next': { input: z.void(), output: StudyNextSchema },
  /** output: false nếu không có câu này ở hồ sơ đang dùng (hoặc đã bỏ rồi) */
  'study:drop-sentence': {
    input: z.object({ id: z.string().min(1).max(64) }),
    output: z.boolean()
  },
  'study:rate': { input: StudyRateInputSchema, output: StudyRateResultSchema },
  'study:tick': { input: KidsTickInputSchema, output: z.void() },
  'study:undo': { input: z.void(), output: StudyNextSchema },
  'study:backfill': { input: z.void(), output: StudyBackfillResultSchema },
  'study:missions': { input: z.void(), output: MissionsStateSchema },
  'study:plan': { input: z.void(), output: DailyPlanSchema },
  /** input: bật/tắt; output: trạng thái toàn màn hình sau khi đổi */
  'study:fullscreen': { input: z.boolean(), output: z.boolean() },
  'vocab:list': { input: z.void(), output: z.array(WordListItemSchema) },
  'vocab:remove': { input: z.object({ contentId: z.string().min(1) }), output: z.boolean() },
  'vocab:suspend': {
    input: z.object({ contentId: z.string().min(1), suspended: z.boolean() }),
    output: z.boolean()
  },
  'vocab:reset': { input: z.object({ contentId: z.string().min(1) }), output: z.boolean() },
  'vocab:save-many': { input: SaveManyInputSchema, output: SaveManyResultSchema },
  'vocab:save-phrase': {
    input: z.object({ contentId: z.string().min(1) }),
    output: SaveWordResultSchema
  },
  'profile:list': { input: z.void(), output: z.array(ProfileInfoSchema) },
  'profile:setup': { input: ProfileSetupInputSchema, output: ProfileInfoSchema },
  'profile:create': { input: ProfileSetupInputSchema, output: ProfileInfoSchema },
  'dev:grant-coins': {
    input: z.object({ coins: z.number().int().min(1).max(10_000_000) }),
    output: PetStateSchema
  },
  'dev:level-up': {
    input: z.object({ levels: z.number().int().min(1).max(100) }),
    output: PetStateSchema
  },
  'profile:update': { input: ProfileUpdateInputSchema, output: ProfileInfoSchema },
  'profile:switch': { input: z.object({ id: z.string().min(1) }), output: ProfileInfoSchema },
  'placement:start': { input: z.void(), output: PlacementStartSchema },
  'placement:checkpoint-start': { input: z.void(), output: PlacementStartSchema },
  'placement:answer': { input: PlacementAnswerInputSchema, output: PlacementAnswerResultSchema },
  'toeic:bank': { input: z.void(), output: ToeicBankInfoSchema },
  'toeic:start': { input: ToeicStartInputSchema, output: ToeicStartResultSchema },
  'toeic:submit': { input: ToeicSubmitInputSchema, output: ToeicResultSchema },
  'toeic:history': { input: z.void(), output: z.array(ToeicAttemptSchema) },
  'video:list': { input: z.void(), output: z.array(VideoSummarySchema) },
  'video:play': { input: VideoPlayInputSchema, output: VideoPlaySchema },
  'video:submit': { input: VideoSubmitInputSchema, output: VideoResultSchema },
  'translate:status': { input: TranslateDirectionInputSchema, output: TranslateStatusSchema },
  'translate:install': { input: TranslateInstallInputSchema, output: TranslateStatusSchema },
  'translate:cancel': { input: TranslateInstallInputSchema, output: z.void() },
  'translate:remove': { input: TranslateDirectionInputSchema, output: TranslateStatusSchema },
  'translate:text': { input: TranslateInputSchema, output: TranslateResultSchema },
  'translate:online-status': { input: z.void(), output: TranslateOnlineStatusSchema },
  'translate:set-key': { input: TranslateSetKeyInputSchema, output: TranslateOnlineStatusSchema },
  'translate:clear-key': { input: z.void(), output: TranslateOnlineStatusSchema },
  'translate:set-cloud-key': {
    input: TranslateSetCloudKeyInputSchema,
    output: TranslateOnlineStatusSchema
  },
  'translate:clear-cloud-key': {
    input: TranslateClearCloudKeyInputSchema,
    output: TranslateOnlineStatusSchema
  },
  'ai:status': { input: z.void(), output: AiStatusSchema },
  'ai:recheck-cli': { input: z.void(), output: AiStatusSchema },
  'ai:explain': { input: AiExplainInputSchema, output: GrammarExplainSchema },
  'diary:today': { input: z.void(), output: DiaryTodaySchema },
  'diary:save': { input: DiarySaveInputSchema, output: DiaryEntrySchema },
  'diary:correct': { input: z.void(), output: DiaryCorrectResultSchema },
  'diary:list': { input: z.void(), output: z.array(DiaryEntrySchema) },
  'writing:check-translation': {
    input: TranslateCheckInputSchema,
    output: TranslateCheckResultSchema
  },
  'writing:feedback': { input: WritingFeedbackRequestSchema, output: WritingResultSchema },
  'speaking:feedback': { input: SpeakingFeedbackRequestSchema, output: SpeakingResultSchema },
  'free-writing:view': { input: z.void(), output: FreeWritingViewSchema },
  'free-writing:create': { input: FreeWritingCreateInputSchema, output: FreeWritingEntrySchema },
  'free-writing:update': { input: FreeWritingUpdateInputSchema, output: FreeWritingEntrySchema },
  'free-writing:get': { input: FreeWritingIdInputSchema, output: FreeWritingEntrySchema },
  'free-writing:delete': { input: FreeWritingIdInputSchema, output: z.void() },
  'free-writing:list': { input: FreeWritingListInputSchema, output: FreeWritingListSchema },
  'free-writing:feedback': {
    input: FreeWritingIdInputSchema,
    output: FreeWritingFeedbackResultSchema
  },
  'practice:start': { input: PracticeStartInputSchema, output: PracticeStartResultSchema },
  'practice:answer': { input: PracticeAnswerInputSchema, output: PracticeAnswerResultSchema },
  'shop:state': { input: z.void(), output: ShopStateSchema },
  'shop:buy': { input: ShopBuyInputSchema, output: ShopStateSchema },
  'shop:equip': { input: ShopEquipInputSchema, output: ShopStateSchema },
  'shop:select-character': { input: ShopSelectCharacterInputSchema, output: ShopStateSchema },
  'characters:packs': { input: z.void(), output: CharacterPacksSchema },
  'characters:art': { input: CharacterArtInputSchema, output: PetArtSchema.nullable() },
  'characters:install-pack': { input: z.void(), output: CharacterInstallResultSchema },
  'characters:remove-pack': { input: CharacterRemovePackInputSchema, output: CharacterPacksSchema },
  'study:stats': { input: z.void(), output: StatsSchema },
  'phrasebook:list': { input: z.void(), output: PhrasebookSchema },
  'update:status': { input: z.void(), output: UpdateStatusSchema },
  'update:check': { input: z.void(), output: UpdateStatusSchema },
  'update:download': { input: z.void(), output: UpdateStatusSchema },
  'update:install': { input: z.void(), output: z.void() },
  'course:list': { input: z.void(), output: CourseListSchema },
  'course:get': { input: z.object({ id: z.string().min(1) }), output: CourseDetailSchema },
  // Phụ huynh (đã qua cổng PIN ở giao diện) cho hồ sơ trẻ em học tiếp khoá chung sau các khoá của bé
  'course:approve-shared': { input: z.void(), output: CourseListSchema },
  // Chế độ trẻ em và khu vực phụ huynh
  'kids:home': { input: z.void(), output: KidsHomeSchema },
  'kids:units': { input: z.void(), output: KidsUnitsSchema },
  'kids:next': { input: z.void(), output: KidsNextSchema },
  'kids:rate': { input: KidsRateInputSchema, output: KidsRateResultSchema },
  'kids:complete': { input: KidsCompleteInputSchema, output: KidsCompleteResultSchema },
  'kids:stickers': { input: z.void(), output: KidsStickersSchema },
  'kids:reward': { input: z.void(), output: KidsRewardResultSchema },
  'kids:tick': { input: KidsTickInputSchema, output: UsageStatusSchema },
  'kids:world': { input: z.void(), output: KidsWorldViewSchema },
  'kids:visit': { input: KidsVisitInputSchema, output: KidsVisitSchema },
  'kids:arrive': { input: KidsVisitInputSchema, output: z.void() },
  'kids:visit-done': { input: KidsVisitDoneInputSchema, output: KidsVisitDoneResultSchema },
  'parent:status': { input: z.void(), output: ParentStatusSchema },
  'parent:set-pin': { input: ParentSetPinInputSchema, output: ParentStatusSchema },
  'parent:verify': { input: ParentVerifyInputSchema, output: ParentVerifyResultSchema },
  'parent:extend': { input: ParentExtendInputSchema, output: UsageStatusSchema },
  'parent:forgot': { input: z.void(), output: ParentForgotSchema },
  'parent:reset': { input: ParentResetInputSchema, output: ParentVerifyResultSchema },
  'parent:report': { input: z.void(), output: ParentReportSchema },
  'lesson:catalog': { input: LessonKindInputSchema, output: LessonCatalogSchema },
  'lesson:get': {
    input: LessonKindInputSchema.extend({ id: z.string().min(1) }),
    output: LessonSchema
  },
  'lesson:complete': {
    input: LessonKindInputSchema.extend(LessonCompleteInputSchema.shape),
    output: LessonCompleteResultSchema
  },
  'tts:status': { input: z.void(), output: TranslateStatusSchema },
  'tts:install': { input: z.void(), output: TranslateStatusSchema },
  'tts:cancel': { input: z.void(), output: z.void() },
  'tts:speak': { input: TtsSpeakInputSchema, output: TtsSpeakResultSchema },
  'tts:prefetch': { input: TtsPrefetchInputSchema, output: z.void() },
  'audio:status': { input: z.void(), output: TranslateStatusSchema },
  'audio:install': { input: z.void(), output: TranslateStatusSchema },
  'audio:cancel': { input: z.void(), output: z.void() },
  'audio:remove': { input: z.void(), output: TranslateStatusSchema },
  'audio:clip': { input: AudioClipInputSchema, output: AudioClipResultSchema },
  'stt:status': { input: z.void(), output: TranslateStatusSchema },
  'stt:install': { input: z.void(), output: TranslateStatusSchema },
  'stt:cancel': { input: z.void(), output: z.void() },
  'stt:transcribe': { input: SttTranscribeInputSchema, output: SttTranscribeResultSchema },
  'pron:status': { input: z.void(), output: PronunciationStatusSchema },
  'pron:install': { input: z.void(), output: PronunciationStatusSchema },
  'pron:cancel': { input: z.void(), output: z.void() },
  'pron:remove': { input: z.void(), output: PronunciationStatusSchema },
  'pron:evaluate': { input: PronEvaluateInputSchema, output: PronunciationEvaluationSchema }
} satisfies Record<InvokeChannel, { input: z.ZodType; output: z.ZodType }>

export const sendContract = {
  'mascot:set-click-through': { input: z.boolean() },
  'mascot:drag-start': { input: z.void() },
  'mascot:context-menu': { input: z.void() },
  'mascot:open-diary': { input: z.void() },
  'mascot:open-study': { input: z.void() },
  'popup:hide': { input: z.void() },
  'popup:expand': { input: z.boolean() }
} satisfies Record<SendChannel, { input: z.ZodType }>

export const eventContract = {
  'mascot:landed': z.void(),
  'mascot:react': MascotReactionSchema,
  'pet:updated': PetStateSchema,
  'settings:changed': SettingsSchema,
  'popup:query': PopupQuerySchema,
  'mascot:quiz': QuizSchema,
  'mascot:sleep': MascotSleepSchema,
  'translate:status-changed': TranslateStatusEventSchema,
  'update:status-changed': UpdateStatusSchema,
  'tts:status-changed': TranslateStatusSchema,
  'audio:status-changed': TranslateStatusSchema,
  'stt:status-changed': TranslateStatusSchema,
  'pron:status-changed': PronunciationStatusSchema,
  'study:open-page': z.object({ page: z.string().min(1).max(32) })
} satisfies Record<EventName, z.ZodType>

// --- Kiểu suy ra từ hợp đồng ---

type InvokeDefs = typeof invokeContract
type SendDefs = typeof sendContract
type EventDefs = typeof eventContract

export type InvokeInput<K extends InvokeChannel> = z.input<InvokeDefs[K]['input']>
export type InvokeOutput<K extends InvokeChannel> = z.output<InvokeDefs[K]['output']>
export type SendInput<K extends SendChannel> = z.input<SendDefs[K]['input']>
export type EventPayload<E extends EventName> = z.output<EventDefs[E]>

/** Kênh không có input thì gọi không cần đối số */
export type ArgsOf<T> = [T] extends [void] ? [] : [T]

export interface IpcErrorInfo {
  code: string
  /** Khoá i18n để renderer hiển thị thông báo */
  messageKey: string
}

export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: IpcErrorInfo }

/** API mà preload expose ra window.api */
export interface AppApi {
  invoke<K extends InvokeChannel>(
    channel: K,
    ...args: ArgsOf<InvokeInput<K>>
  ): Promise<IpcResult<InvokeOutput<K>>>
  send<K extends SendChannel>(channel: K, ...args: ArgsOf<SendInput<K>>): void
  /** Lắng nghe sự kiện từ main. Trả về hàm huỷ đăng ký. */
  on<E extends EventName>(event: E, cb: (payload: EventPayload<E>) => void): () => void
}
