<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { CONTEXT_MAX_CHARS, type DictEntry, type LookupResult } from '@shared/schemas/dictionary'
import {
  TRANSLATE_MAX_CHARS,
  type TranslateDirection,
  type TranslateResult
} from '@shared/schemas/translate'
import { contextForWord, looksVietnamese } from '@shared/sentences'
import { invoke, IpcError } from '@renderer/shared/ipc'
import { useSettingsStore } from '@renderer/shared/stores/settings'
import { useTts } from '@renderer/shared/composables/useTts'
import TtsIndicator from '@renderer/shared/components/TtsIndicator.vue'
import { useTranslateModels } from '@renderer/shared/composables/useTranslateModels'
import UiIcon from '@renderer/shared/components/UiIcon.vue'
import { AI_EXPLAIN_MAX_CHARS } from '@shared/schemas/ai'
import ExplainBlock from './ExplainBlock.vue'
import HardWords from './HardWords.vue'
import { createHardWordsPick, hardWordsToast } from './hardWordsPick'
import { createSettleGate } from './settleGate'

// Popup tra từ offline (docs/12-ui-ux-guidelines.md#popup-dịch-nhanh).
// Mở bằng phím tắt: main đọc clipboard rồi gửi 'popup:query'; người dùng cũng có thể gõ để tra.
const SHORTCUT = 'Ctrl + Alt + T'

const { t, locale } = useI18n()
const settingsStore = useSettingsStore()
const { speak } = useTts()

const input = ref('')
const inputEl = ref<HTMLInputElement>()
const bodyEl = ref<HTMLElement>()
const result = ref<LookupResult | null>(null)
const selected = ref(0)
const loading = ref(false)
const toast = ref('')
/** Câu gốc khi người dùng copy cả câu rồi bấm vào một từ — lưu làm ngữ cảnh cho thẻ SRS */
const contextSentence = ref<string | null>(null)
/** Bản dịch cả câu (opus-mt offline) cho câu/cụm không có trong từ điển */
/** Văn bản vượt giới hạn nên chỉ dịch phần đầu */
const truncated = ref(false)
const translation = ref<{
  phase: 'idle' | 'loading' | 'done' | 'error'
  text: string
  errorKey: string
  /** Engine đã dịch (nhãn "dịch máy" / online) */
  engine: TranslateResult['engine'] | null
}>({ phase: 'idle', text: '', errorKey: '', engine: null })
const models = useTranslateModels()
/** Chiều dịch của văn bản đang tra (tự nhận: có dấu tiếng Việt → Việt→Anh) */
const direction = computed<TranslateDirection>(() =>
  looksVietnamese(result.value?.query ?? '') ? 'vi-en' : 'en-vi'
)
/** Dịch online đã bật trong cài đặt và có key: Claude hoặc Google/Azure (key người dùng nhập) */
const onlineHasKey = ref(false)
const cloudAvailable = ref(false)
const onlineReady = computed(
  () =>
    (onlineHasKey.value && !!settingsStore.settings['translate.online']) ||
    (cloudAvailable.value && !!settingsStore.settings['translate.cloud'])
)
/** AI đã bật (không phải hồ sơ trẻ em) và có key Claude → hiện nút giải thích ngữ pháp */
const aiReady = ref(false)
/** Câu/cụm tiếng Anh đủ ngắn để hỏi AI giải thích ngữ pháp */
const canExplain = computed(
  () =>
    aiReady.value &&
    !!result.value &&
    !looksVietnamese(result.value.query) &&
    result.value.query.length <= AI_EXPLAIN_MAX_CHARS
)
/** Dịch được ngay: dịch online, hoặc opus-mt của chiều này (NLLB-200 đã ngừng — docs/decisions.md #65) */
const canTranslate = computed(
  () => onlineReady.value || models.statuses[direction.value].value?.state === 'ready'
)
/** Trạng thái tải model opus-mt của chiều này */
const modelStatus = computed(() => models.statuses[direction.value].value)
/** Văn bản đang chờ dịch (đợi người dùng tải model) */
let pendingText: string | null = null
let translateSeq = 0
/** Lượt dịch đang có hiệu lực, do bất kỳ chỗ nào gọi `translate` (tra từ, model vừa sẵn sàng) */
const translating = createSettleGate()
const MB = 1024 * 1024
/** Từ khó trong câu đang hiện, để chọn rồi lưu một lần (docs/07 §3) */
const hardWords = createHardWordsPick({
  load: (text) => invoke('dictionary:hard-words', { text }),
  save: (items) => invoke('vocab:save-many', { items })
})
const hardWordsEl = ref<InstanceType<typeof HardWords>>()
const cleanups: Array<() => void> = []
let toastTimer = 0
let lookupSeq = 0

const entry = computed<DictEntry | null>(() => result.value?.entries[selected.value] ?? null)
const others = computed(() =>
  (result.value?.entries ?? []).map((e, i) => ({ e, i })).filter(({ i }) => i !== selected.value)
)
const sentenceTokens = computed(() =>
  result.value?.kind === 'sentence'
    ? looksVietnamese(result.value.query)
      ? []
      : [...new Set(result.value.query.split(/[^A-Za-z'-]+/).filter((w) => w.length > 1))].slice(
          0,
          60
        )
    : []
)

const sizeMb = computed(() => Math.round((modelStatus.value?.sizeBytes ?? 0) / MB))
const doneMb = computed(() => Math.round((modelStatus.value?.receivedBytes ?? 0) / MB))
/** Câu, hoặc từ/cụm không có trong từ điển → dịch máy (từ có trong từ điển thì chỉ dùng từ điển) */
function needsTranslation(r: LookupResult): boolean {
  if (r.packMissing) return false
  return r.kind === 'sentence' || ((r.kind === 'phrase' || r.kind === 'word') && !r.entries.length)
}
const showTranslation = computed(() => !!result.value && needsTranslation(result.value))

function translate(text: string): Promise<void> {
  return translating.track(runTranslate(text))
}

async function runTranslate(text: string): Promise<void> {
  const seq = ++translateSeq
  pendingText = text
  // Trạng thái model có thể đã cũ (tải ở cửa sổ khác, popup mở từ lâu): hỏi lại main trước khi quyết định
  await Promise.all([
    models.refresh(),
    invoke('translate:online-status')
      .then((st) => {
        onlineHasKey.value = st.hasKey
        cloudAvailable.value = st.cloud
      })
      .catch(() => undefined),
    invoke('ai:status')
      .then((st) => {
        aiReady.value = st.enabled && st.ready
      })
      .catch(() => {
        aiReady.value = false
      })
  ])
  if (seq !== translateSeq) return
  if (!canTranslate.value) {
    translation.value = { phase: 'idle', text: '', errorKey: '', engine: null }
    return
  }
  translation.value = { phase: 'loading', text: '', errorKey: '', engine: null }
  try {
    const res = await invoke('translate:text', { text })
    if (seq !== translateSeq) return
    pendingText = null
    translation.value = { phase: 'done', text: res.text, errorKey: '', engine: res.engine }
  } catch (err) {
    if (seq !== translateSeq) return
    const key = err instanceof IpcError ? err.info.messageKey : 'errors.translateFailed'
    translation.value = { phase: 'error', text: '', errorKey: key, engine: null }
  }
}

async function installModel(): Promise<void> {
  try {
    // Khi tải xong, sự kiện 'translate:status-changed' sẽ kích hoạt dịch câu đang chờ
    await models.install(direction.value)
  } catch (err) {
    console.warn('[popup] install model failed', err)
  }
}

function cancelInstall(): void {
  models.cancel(direction.value)
}

async function lookup(text: string): Promise<void> {
  const seq = ++lookupSeq
  input.value = text
  selected.value = 0
  loading.value = true
  try {
    const res = await invoke('dictionary:lookup', { text })
    if (seq !== lookupSeq) return // đã có lần tra mới hơn
    result.value = res
    if (bodyEl.value) bodyEl.value.scrollTop = 0 // lần tra trước có thể đã cuộn xuống danh sách từ khó
    if (res.kind === 'sentence') contextSentence.value = res.query
    truncated.value = res.truncated === true
    translateSeq++
    translation.value = { phase: 'idle', text: '', errorKey: '', engine: null }
    pendingText = null
    if (needsTranslation(res)) void translate(res.query)
    const english = res.kind === 'sentence' && !res.packMissing && !looksVietnamese(res.query)
    void hardWords.show(english ? res.query : null, translating.settled())
  } catch (err) {
    console.warn('[popup] lookup failed', err)
  } finally {
    if (seq === lookupSeq) loading.value = false
  }
}

function lookupToken(word: string): void {
  void lookup(word)
}

function onSubmit(): void {
  contextSentence.value = null
  void lookup(input.value)
}

async function save(): Promise<void> {
  const e = entry.value
  if (!e || e.saved) return
  const full = contextSentence.value
  // Đoạn dài hơn giới hạn thì chỉ lưu câu chứa từ đã bấm (có thể là dạng chia, khác từ gốc)
  const context = full && contextForWord(full, result.value?.query ?? e.lemma, CONTEXT_MAX_CHARS)
  try {
    await invoke('vocab:save', { contentId: e.id, text: e.lemma, context })
    e.saved = true
    showToast(t('popup.savedToast'))
  } catch (err) {
    console.warn('[popup] save failed', err)
    showToast(t('popup.saveFailed'))
  }
}

function showHardWords(): void {
  hardWordsEl.value?.$el.scrollIntoView({ block: 'start' })
}

async function saveHardWords(): Promise<void> {
  const res = await hardWords.save()
  if (!res) return
  const { key, params } = hardWordsToast(res)
  showToast(t(key, params, params.n ?? 1))
}

function showToast(message: string): void {
  toast.value = message
  window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.value = ''), 1800)
}

function hide(): void {
  window.api.send('popup:hide')
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.key === 'Escape') hide()
  else if (e.key.toLowerCase() === 's' && e.ctrlKey) {
    e.preventDefault()
    void save()
  }
}

async function onQuery({ text }: { text: string }): Promise<void> {
  contextSentence.value = null
  if (text) await lookup(text)
  else {
    input.value = ''
    result.value = null
    void hardWords.show(null)
  }
  await nextTick()
  inputEl.value?.focus()
  inputEl.value?.select()
}

watch(
  () => settingsStore.settings['ui.language'],
  (lang) => {
    locale.value = lang
  }
)

// Model vừa sẵn sàng (tải xong ở nơi khác, hoặc trạng thái được làm mới) mà còn câu đang chờ → dịch luôn
watch(canTranslate, (ok) => {
  if (ok && pendingText) void translate(pendingText)
})

onMounted(async () => {
  window.addEventListener('keydown', onKeyDown)
  cleanups.push(
    settingsStore.listen(),
    window.api.on('popup:query', onQuery),
    // Tải xong từ nơi khác (Cài đặt) trong lúc popup đang chờ → dịch luôn
    window.api.on('translate:status-changed', ({ direction: dir, status }) => {
      if (dir === direction.value && status.state === 'ready' && pendingText) {
        void translate(pendingText)
      }
    })
  )
  await settingsStore.load()
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  cleanups.forEach((fn) => fn())
})
</script>

<template>
  <div class="popup modern">
    <header class="header">
      <span class="title">{{ t('popup.title') }}</span>
      <button
        class="btn btn--xs btn--icon btn--ghost close"
        type="button"
        :aria-label="t('popup.close')"
        @click="hide"
      >
        <UiIcon name="close" :size="14" />
      </button>
    </header>

    <form class="search" @submit.prevent="onSubmit">
      <input
        ref="inputEl"
        v-model="input"
        type="text"
        spellcheck="false"
        :placeholder="t('popup.searchPlaceholder')"
      />
    </form>

    <main ref="bodyEl" class="body">
      <p v-if="loading && !result" class="muted">{{ t('popup.loading') }}</p>

      <p v-else-if="!result || result.kind === 'empty'" class="muted">
        {{ t('popup.empty', { shortcut: SHORTCUT }) }}
      </p>

      <p v-else-if="result.packMissing" class="muted">{{ t('popup.packMissing') }}</p>

      <div v-else-if="result.kind === 'sentence'">
        <p class="muted">{{ t('popup.sentence') }}</p>
        <div v-if="showTranslation" class="translation">
          <div class="tr-head">
            <strong>{{ t('translate.title') }}</strong>
            <span
              v-if="translation.engine === 'claude'"
              class="chip chip--primary ai"
              :title="t('translate.onlineHintPopup')"
              >{{ t('translate.onlineBadge') }}</span
            >
            <span
              v-else-if="translation.engine === 'google' || translation.engine === 'azure'"
              class="chip chip--primary ai"
              :title="t('translate.cloudHintPopup')"
              >{{ t(`translate.cloudBadge.${translation.engine}`) }}</span
            >
            <span v-else class="chip chip--warning ai" :title="t('translate.machineHint')">{{
              t('translate.machineBadge')
            }}</span>
          </div>
          <p v-if="translation.phase === 'loading'" class="muted">
            {{ t('translate.translating') }}
          </p>
          <p v-else-if="translation.phase === 'done'" class="tr-text">{{ translation.text }}</p>
          <p v-else-if="translation.phase === 'error'" class="tr-error">
            {{ t(translation.errorKey) }}
          </p>
          <div v-else-if="modelStatus?.state === 'downloading'" class="tr-download">
            <span class="muted">{{
              t('translate.downloading', { done: doneMb, total: sizeMb })
            }}</span>
            <progress :value="modelStatus.receivedBytes" :max="modelStatus.sizeBytes" />
            <button type="button" class="btn btn--xs btn--pill" @click="cancelInstall">
              {{ t('translate.cancel') }}
            </button>
          </div>
          <div v-else-if="modelStatus && !canTranslate" class="tr-download">
            <span class="muted">{{ t('translate.needModel', { size: sizeMb }) }}</span>
            <span v-if="modelStatus.errorKey" class="tr-error">{{ t(modelStatus.errorKey) }}</span>
            <button type="button" class="btn btn--sm btn--success" @click="installModel">
              {{ modelStatus.errorKey ? t('translate.retry') : t('translate.download') }}
            </button>
          </div>
          <p v-if="truncated" class="tr-upgrade">
            {{ t('translate.truncated', { max: TRANSLATE_MAX_CHARS }) }}
          </p>
        </div>
        <ExplainBlock v-if="canExplain" :key="result.query" :sentence="result.query" />
        <div class="tokens">
          <button
            v-for="w in sentenceTokens"
            :key="w"
            type="button"
            class="btn btn--xs btn--pill"
            @click="lookupToken(w)"
          >
            {{ w }}
          </button>
        </div>
        <!-- Đến sau bản dịch nên nằm dưới cùng: không đẩy các nút từ đang có dưới con trỏ -->
        <HardWords
          v-if="hardWords.words.value.length"
          ref="hardWordsEl"
          :words="hardWords.words.value"
          :selected="hardWords.selected.value"
          :saving="hardWords.saving.value"
          @toggle="hardWords.toggle"
          @save="saveHardWords"
        />
      </div>

      <div v-else-if="!entry">
        <p class="muted">{{ t('popup.notFound', { query: result.query }) }}</p>
        <div v-if="result.suggestions.length" class="tokens">
          <span class="muted">{{ t('popup.didYouMean') }}</span>
          <button
            v-for="w in result.suggestions"
            :key="w"
            type="button"
            class="btn btn--xs btn--pill"
            @click="lookupToken(w)"
          >
            {{ w }}
          </button>
        </div>
        <div v-if="showTranslation" class="translation">
          <div class="tr-head">
            <strong>{{ t('translate.title') }}</strong>
            <span
              v-if="translation.engine === 'claude'"
              class="chip chip--primary ai"
              :title="t('translate.onlineHintPopup')"
              >{{ t('translate.onlineBadge') }}</span
            >
            <span
              v-else-if="translation.engine === 'google' || translation.engine === 'azure'"
              class="chip chip--primary ai"
              :title="t('translate.cloudHintPopup')"
              >{{ t(`translate.cloudBadge.${translation.engine}`) }}</span
            >
            <span v-else class="chip chip--warning ai" :title="t('translate.machineHint')">{{
              t('translate.machineBadge')
            }}</span>
          </div>
          <p v-if="translation.phase === 'loading'" class="muted">
            {{ t('translate.translating') }}
          </p>
          <p v-else-if="translation.phase === 'done'" class="tr-text">{{ translation.text }}</p>
          <p v-else-if="translation.phase === 'error'" class="tr-error">
            {{ t(translation.errorKey) }}
          </p>
          <div v-else-if="modelStatus?.state === 'downloading'" class="tr-download">
            <span class="muted">{{
              t('translate.downloading', { done: doneMb, total: sizeMb })
            }}</span>
            <progress :value="modelStatus.receivedBytes" :max="modelStatus.sizeBytes" />
            <button type="button" class="btn btn--xs btn--pill" @click="cancelInstall">
              {{ t('translate.cancel') }}
            </button>
          </div>
          <div v-else-if="modelStatus && !canTranslate" class="tr-download">
            <span class="muted">{{ t('translate.needModel', { size: sizeMb }) }}</span>
            <button type="button" class="btn btn--sm btn--success" @click="installModel">
              {{ t('translate.download') }}
            </button>
          </div>
          <p v-if="truncated" class="tr-upgrade">
            {{ t('translate.truncated', { max: TRANSLATE_MAX_CHARS }) }}
          </p>
        </div>
        <ExplainBlock
          v-if="canExplain && showTranslation && result.kind === 'phrase'"
          :key="result.query"
          :sentence="result.query"
        />
      </div>

      <article v-else class="entry">
        <div class="headline">
          <span class="lemma">{{ entry.lemma }}</span>
          <span class="chip chip--primary" :title="entry.level">{{
            entry.level.replace('_', '.')
          }}</span>
          <span class="pos">{{ entry.pos.join(', ') }}</span>
        </div>
        <p v-if="entry.via === 'form'" class="form-of">
          “{{ result.query }}” — {{ t('popup.formOf', { tags: entry.formTags.join(', ') }) }}
          <strong>{{ entry.lemma }}</strong>
        </p>
        <div class="ipa">
          <button
            type="button"
            class="btn btn--xs"
            :title="t('popup.listen')"
            @click="speak(entry.lemma, 'us')"
          >
            <UiIcon name="volume" :size="14" /> US <span v-if="entry.ipaUs">{{ entry.ipaUs }}</span>
          </button>
          <button
            type="button"
            class="btn btn--xs"
            :title="t('popup.listen')"
            @click="speak(entry.lemma, 'uk')"
          >
            <UiIcon name="volume" :size="14" /> UK <span v-if="entry.ipaUk">{{ entry.ipaUk }}</span>
          </button>
        </div>

        <p class="vi">
          <template v-if="entry.vi.length">{{ entry.vi.join('; ') }}</template>
          <span v-else class="muted">{{ t('popup.noVi') }}</span>
          <span v-if="entry.viGenerated" class="chip chip--warning ai" :title="t('popup.aiHint')">{{
            t('popup.aiBadge')
          }}</span>
        </p>

        <ol class="senses">
          <li v-for="(s, i) in entry.senses.slice(0, 2)" :key="i">
            <em>{{ s.pos }}</em> {{ s.en }}
          </li>
        </ol>

        <div v-if="entry.examples.length" class="examples">
          <div v-for="(ex, i) in entry.examples" :key="i" class="example">
            <button
              type="button"
              class="btn btn--xs btn--icon"
              :title="t('popup.listen')"
              :aria-label="t('popup.listen')"
              @click="speak(ex.en)"
            >
              <UiIcon name="volume" :size="14" />
            </button>
            <div>
              <div>{{ ex.en }}</div>
              <div v-if="ex.vi" class="muted">{{ ex.vi }}</div>
            </div>
          </div>
        </div>

        <div v-if="others.length" class="others">
          <span class="muted">{{ t('popup.otherResults') }}:</span>
          <button
            v-for="{ e, i } in others"
            :key="e.id"
            type="button"
            class="btn btn--xs btn--pill"
            @click="selected = i"
          >
            {{ e.lemma }}
          </button>
        </div>
      </article>
    </main>

    <footer class="footer">
      <span role="status">{{ toast || t('popup.footer') }}</span>
      <button
        v-if="entry"
        type="button"
        class="btn btn--sm"
        :class="entry.saved ? '' : 'btn--success'"
        :disabled="entry.saved"
        @click="save"
      >
        <UiIcon :name="entry.saved ? 'saved' : 'save'" :size="14" />
        {{ entry.saved ? t('popup.saved') : t('popup.save') }}
      </button>
      <!-- Danh sách từ khó thường nằm dưới mép cửa sổ nhỏ này: báo ở chân popup, chỗ luôn nhìn thấy -->
      <button
        v-else-if="hardWords.words.value.length"
        type="button"
        class="btn btn--sm"
        @click="showHardWords"
      >
        {{
          t(
            'popup.hardWordsShow',
            { n: hardWords.words.value.length },
            hardWords.words.value.length
          )
        }}
      </button>
    </footer>
    <TtsIndicator />
  </div>
</template>

<style scoped>
.popup {
  box-sizing: border-box;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--c-line);
  border-radius: var(--r-lg);
  background: var(--c-surface);
  box-shadow: var(--shadow-sm);
  color: var(--c-ink);
  font-size: var(--fs-md);
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex: none;
  height: 32px;
  padding: 0 var(--sp-2) 0 var(--sp-4);
  font-size: var(--fs-sm);
}
.title {
  font-weight: 700;
}
.close {
  color: var(--c-ink-soft);
}
.search {
  padding: var(--sp-3) var(--sp-4) 0;
}
.search input {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--btn-h);
  padding: 0 var(--sp-3);
  border-radius: var(--r-md);
  background: var(--c-surface-2);
  border-color: var(--c-primary);
}
.search input:focus {
  border-color: var(--c-primary);
  background: var(--c-surface);
}
.body {
  flex: 1;
  overflow-y: auto;
  padding: var(--sp-3) var(--sp-4);
}
.muted {
  color: var(--c-ink-soft);
}
.headline {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-wrap: wrap;
}
.lemma {
  font-size: var(--fs-2xl);
  font-weight: 700;
  letter-spacing: -0.01em;
}
.pos {
  color: var(--c-ink-soft);
  font-style: italic;
}
.form-of {
  margin: 2px 0;
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
}
.ipa {
  display: flex;
  gap: var(--sp-2);
  margin: var(--sp-2) 0;
}
.vi {
  margin: var(--sp-2) 0;
  font-size: var(--fs-lg);
  font-weight: 600;
}
.ai {
  margin-left: var(--sp-2);
  cursor: help;
}
.senses {
  margin: var(--sp-2) 0;
  padding-left: 18px;
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
}
.senses em {
  color: var(--c-ink);
}
.examples {
  display: grid;
  gap: var(--sp-2);
  margin-top: var(--sp-2);
  font-size: var(--fs-xs);
}
.example {
  display: flex;
  gap: var(--sp-2);
}
.example .btn {
  align-self: flex-start;
}
.translation {
  display: grid;
  gap: var(--sp-2);
  margin: var(--sp-2) 0;
  padding: var(--sp-3);
  border-radius: var(--r-md);
  background: var(--c-primary-soft);
}
.tr-head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
}
.tr-upgrade {
  margin: var(--sp-2) 0 0;
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
}
.tr-text {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.tr-error {
  margin: 0;
  font-size: var(--fs-xs);
  color: var(--c-danger);
}
.tr-download {
  display: grid;
  gap: var(--sp-2);
  justify-items: start;
  font-size: var(--fs-xs);
}
.tr-download progress {
  width: 100%;
  height: 8px;
  accent-color: var(--c-primary);
}
.tokens,
.others {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  margin-top: var(--sp-2);
  font-size: var(--fs-xs);
}
.footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
  flex: none;
  min-height: 44px;
  padding: 0 var(--sp-4);
  border-top: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
  /* nằm trong khung .popup đã bo góc + overflow: hidden */
  border-radius: 0;
}
</style>
