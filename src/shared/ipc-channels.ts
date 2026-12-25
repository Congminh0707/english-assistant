// Tên các kênh IPC — file này KHÔNG import thư viện nào để preload (sandbox) dùng được.
// Kiểu dữ liệu & validate nằm ở ipc-contract.ts. Thêm kênh: thêm tên ở đây + định nghĩa ở ipc-contract.ts.

/** renderer → main, chờ kết quả (ipcRenderer.invoke) */
export const INVOKE_CHANNELS = [
  'mascot:drag-end',
  'mascot:walk',
  'pet:get',
  'pet:pat',
  'pet:feed',
  'pet:set-stage',
  'inventory:list',
  'settings:get-all',
  'settings:set',
  'dictionary:lookup',
  'dictionary:levels',
  /** Từ khó trong câu đang tra ở popup, để chọn rồi lưu một lần */
  'dictionary:hard-words',
  'vocab:save',
  'quiz:answer',
  'study:overview',
  'study:next',
  /** Bỏ một câu AI của thẻ điền từ (không hiện lại nữa) */
  'study:drop-sentence',
  'study:rate',
  'study:tick',
  'study:undo',
  'study:backfill',
  'study:missions',
  /** Lộ trình hôm nay: ôn thẻ, bài kế tiếp của khoá, kỹ năng yếu nhất (docs/07 §13) */
  'study:plan',
  /** Cửa sổ Học tập vào/thoát toàn màn hình (chỉ khi người dùng bấm — màn game của bé) */
  'study:fullscreen',
  'vocab:list',
  'vocab:remove',
  'vocab:suspend',
  'vocab:reset',
  'vocab:save-many',
  'vocab:save-phrase',
  'profile:list',
  'profile:setup',
  'profile:create',
  'profile:update',
  /** Chỉ bản dev (app chưa đóng gói): cộng xu thử nghiệm — main không đăng ký handler khi đã đóng gói */
  'dev:grant-coins',
  /** Chỉ bản dev: tăng level thú cưng bằng cách cộng đủ XP (ghi sổ XP) */
  'dev:level-up',
  'profile:switch',
  'placement:start',
  'placement:checkpoint-start',
  'placement:answer',
  'toeic:bank',
  'toeic:start',
  'toeic:submit',
  'toeic:history',
  'video:list',
  'video:play',
  'video:submit',
  'translate:status',
  'translate:install',
  'translate:cancel',
  'translate:remove',
  'translate:text',
  'translate:online-status',
  'translate:set-key',
  'translate:clear-key',
  'translate:set-cloud-key',
  'translate:clear-cloud-key',
  /** AI dùng key Claude của người dùng (docs/11 §5): trạng thái, giải thích ngữ pháp một câu */
  'ai:status',
  'ai:recheck-cli',
  'ai:explain',
  /** Nhật ký tiếng Anh buổi tối (docs/07 §14): hôm nay, lưu, AI sửa, 30 ngày gần nhất */
  'diary:today',
  'diary:save',
  'diary:correct',
  'diary:list',
  /** Luyện viết trong bài học (docs/07 "Luyện viết"): chấm câu dịch, chấm bài viết theo đề (so khớp / AI) */
  'writing:check-translation',
  'writing:feedback',
  /** Trả lời câu hỏi bằng giọng nói trong bài học (docs/07): chấm lời nhận dạng (chữ) tại máy hoặc bằng AI khi người học bấm */
  'speaking:feedback',
  /** Viết tự do theo đề (docs/07 "Viết tự do"): đề + trạng thái AI, lưu/sửa/xem/xoá bài, danh sách, nhận xét AI */
  'free-writing:view',
  'free-writing:create',
  'free-writing:update',
  'free-writing:get',
  'free-writing:delete',
  'free-writing:list',
  'free-writing:feedback',
  'practice:start',
  'practice:answer',
  'shop:state',
  'shop:buy',
  'shop:equip',
  'shop:select-character',
  /** Gói nhân vật (.eapack) người dùng tự cài: danh sách (không có hình), hình một nhân vật, cài (main mở hộp chọn file), gỡ */
  'characters:packs',
  'characters:art',
  'characters:install-pack',
  'characters:remove-pack',
  'study:stats',
  'lesson:catalog',
  'phrasebook:list',
  'update:status',
  'update:check',
  'update:download',
  'update:install',
  'course:list',
  'course:get',
  'course:approve-shared',
  'kids:home',
  'kids:units',
  'kids:next',
  'kids:rate',
  'kids:complete',
  'kids:stickers',
  'kids:reward',
  'kids:tick',
  'kids:world',
  'kids:visit',
  'kids:arrive',
  'kids:visit-done',
  'parent:status',
  'parent:set-pin',
  'parent:verify',
  'parent:extend',
  'parent:forgot',
  'parent:reset',
  'parent:report',
  'lesson:get',
  'lesson:complete',
  'tts:status',
  'tts:install',
  'tts:cancel',
  'tts:speak',
  'tts:prefetch',
  'audio:status',
  'audio:install',
  'audio:cancel',
  'audio:remove',
  'audio:clip',
  'stt:status',
  'stt:install',
  'stt:cancel',
  'stt:transcribe',
  'pron:status',
  'pron:install',
  'pron:cancel',
  'pron:remove',
  'pron:evaluate'
] as const

/** renderer → main, không chờ kết quả (ipcRenderer.send) */
export const SEND_CHANNELS = [
  'mascot:set-click-through',
  'mascot:drag-start',
  'mascot:context-menu',
  /** Bấm bong bóng nhắc viết nhật ký → mở cửa sổ Học tập ở trang nhật ký */
  'mascot:open-diary',
  /** Bấm bong bóng nhắc lộ trình hôm nay → mở cửa sổ Học tập ở trang chủ */
  'mascot:open-study',
  'popup:hide',
  /** Popup có phần giải thích ngữ pháp → nới rộng (true) / về cỡ gốc (false) */
  'popup:expand'
] as const

/** main → renderer (webContents.send) */
export const EVENT_NAMES = [
  'mascot:landed',
  'mascot:react',
  'pet:updated',
  'settings:changed',
  'popup:query',
  'mascot:quiz',
  'mascot:sleep',
  'translate:status-changed',
  'update:status-changed',
  'tts:status-changed',
  'audio:status-changed',
  'stt:status-changed',
  'pron:status-changed',
  /** Mở cửa sổ Học tập ở một trang cụ thể (vd 'diary' khi bấm bong bóng nhắc nhật ký) */
  'study:open-page'
] as const

export type InvokeChannel = (typeof INVOKE_CHANNELS)[number]
export type SendChannel = (typeof SEND_CHANNELS)[number]
export type EventName = (typeof EVENT_NAMES)[number]
