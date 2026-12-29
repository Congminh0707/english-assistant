<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { checkTyped, type TypedResult } from '@shared/cards'
import type { StudyCard, StudyRating } from '@shared/schemas/study'
import { invoke } from '@renderer/shared/ipc'
import { useSettingsStore } from '@renderer/shared/stores/settings'
import { useTts } from '@renderer/shared/composables/useTts'
import PictureImage from '@renderer/shared/components/PictureImage.vue'
import SpeakPractice from '@renderer/shared/components/SpeakPractice.vue'
import { pictureForWord } from '@shared/pictures'
import {
  clozeAttempt,
  contextPartsOf,
  enterCanRate,
  hintIsMeaning,
  isFixedBlank,
  sayItHelps,
  suggestedRating
} from '../clozeAttempt'
import { formatInterval } from '../format'
import { createSentenceDrop } from '../sentenceDrop'
import UiIcon from '@renderer/shared/components/UiIcon.vue'
import AuNote from './AuNote.vue'

// Phiên ôn thẻ SRS với 4 dạng thẻ: nhận diện (lật thẻ), Việt→Anh (gõ từ), nghe-gõ, điền từ.
// Gõ đáp án thì gợi ý mức chấm (đúng → Được, gần đúng → Khó, sai → Quên); phím 1–4 chấm, Enter chọn mức gợi ý,
// R mở/đóng khung nói to, X bỏ câu AI vừa hỏi, Z (hoặc U, Ctrl+Z) hoàn tác.
// Thẻ điền từ: từ đã nhớ lâu chỉ hiện nghĩa, gõ sai được thử lại một lần; đã nhờ trợ giúp thì gợi ý tối đa "Khó".
const emit = defineEmits<{ exit: []; changed: [] }>()

const { t } = useI18n()
const { speak } = useTts()
const settings = useSettingsStore()

const card = ref<StudyCard | null>(null)
const dueCount = ref(0)
const reviewed = ref(0)
const revealed = ref(false)
const loading = ref(true)
const busy = ref(false)
const typed = ref('')
const checked = ref<TypedResult | null>(null)
const canUndo = ref(false)
const answerInput = ref<HTMLInputElement>()
/** Thẻ điền từ: số chữ cái đầu đã lộ làm gợi ý (bắt đầu 1, từ đã nhớ lâu bắt đầu 0; bấm "Gợi ý" để lộ thêm) */
const shownLetters = ref(1)
/** Thẻ điền từ: đã dùng lượt thử lại */
const retried = ref(false)
/** Trước khi trả lời đã bấm Gợi ý, nghe câu, phải thử lại (thẻ điền từ), hoặc nghe/xem từ ở khung "nói to" */
const helped = ref(false)
/** Thẻ nhận diện có trắc nghiệm: lựa chọn đã bấm; mở khung "nói to" (tuỳ chọn) */
const picked = ref<number | null>(null)
const speakOpen = ref(false)
let shownAt = 0
/** Lúc lộ đáp án, để Enter bấm vội không chấm thẻ trước khi kịp đọc */
let revealedAt = 0
/** Tổng thời gian đã ôn trong phiên (ms), để ước lượng thời gian còn lại */
let spentMs = 0

const total = computed(() => reviewed.value + dueCount.value)
/** Ước lượng thời gian còn lại: trung bình đã đo (từ 3 thẻ), mặc định 20 giây/thẻ */
const eta = computed(() => {
  const per = reviewed.value >= 3 ? spentMs / reviewed.value : 20_000
  const min = Math.round((dueCount.value * per) / 60_000)
  return min < 1 ? t('study.review.etaShort') : t('study.review.eta', { n: min })
})
const percent = computed(() => Math.min(100, (reviewed.value / Math.max(total.value, 1)) * 100))
const finished = computed(() => !loading.value && !card.value)

/** Thẻ hình của bé: nghe từ → chạm hình đúng (không hiện chữ trước khi trả lời) */
const pictureCard = computed(() => !!card.value?.pictureId && !!card.value.pictureChoices?.length)
/** Thẻ nhận diện đang chờ chọn nghĩa (trắc nghiệm) hoặc thẻ hình đang chờ chạm hình */
const choiceMode = computed(
  () =>
    !!card.value &&
    card.value.direction === 'en_vi' &&
    (!!card.value.choices || pictureCard.value) &&
    !revealed.value
)
/** Có hành động trả lời (gõ hoặc chọn) trước khi lộ đáp án */
const answerable = computed(() => typing.value || choiceMode.value)

/** Câu ngữ cảnh người dùng đã lưu, tách quanh từ cần ôn để tô đậm (giúp phân biệt nghĩa của từ nhiều nghĩa) */
const contextParts = computed(() => (card.value ? contextPartsOf(card.value) : null))

const hintText = computed(() =>
  revealed.value
    ? t('study.review.hintRate')
    : choiceMode.value
      ? pictureCard.value
        ? t('study.review.hintPicture')
        : t('study.review.hintChoice')
      : typing.value
        ? t('study.review.hintType')
        : t('study.review.hintFlip')
)

/**
 * Hình minh hoạ nếu từ của thẻ có hình (thẻ điền từ dùng hình của từ cần điền làm gợi ý). Thẻ hình của bé không dùng
 * hình này: hình nằm trong các lựa chọn theo `pictureId` (không tra theo lemma — hai hình có thể cùng từ, vd quả cam /
 * màu cam), sau khi chọn thì hình đúng được tô.
 */
const picture = computed(() => {
  const c = card.value
  if (!c || c.direction === 'audio_en' || c.pictureId) return undefined
  return pictureForWord(c.direction === 'cloze' && c.cloze ? c.cloze.answer : c.lemma)
})

/** Đọc từ của thẻ hình (chậm, giọng Mỹ — như KidsReview) */
function speakPicture(): void {
  if (card.value) speak(card.value.lemma, 'us', 0.8)
}

/** Ô chữ của thẻ điền từ: mỗi chữ cái một ô, chữ đầu (và các chữ đã xin gợi ý) hiện sẵn */
const slots = computed(() => {
  const answer = card.value?.cloze?.answer ?? ''
  return Array.from(answer).map((ch, i) => ({
    ch,
    shown: revealed.value || i < shownLetters.value || !/[a-z]/i.test(ch)
  }))
})
const fixedBlank = computed(() => isFixedBlank(shownLetters.value, revealed.value))
const canHintMore = computed(
  () =>
    fixedBlank.value ||
    (!revealed.value && shownLetters.value < (card.value?.cloze?.answer.length ?? 0) - 1)
)

function hintMore(): void {
  shownLetters.value++
  helped.value = true
  focusAnswer()
}

/** Nghe cả câu (gợi ý bằng tai); câu có đáp án nên chỉ nên dùng khi cần */
function speakSentence(): void {
  const c = card.value?.cloze
  if (!c) return
  helped.value = true
  speak(`${c.before}${c.answer}${c.after}`, undefined, 0.9)
  focusAnswer()
}

/** Thẻ có ô gõ đáp án: dạng gõ/nghe/điền và người dùng không tắt gõ trong cài đặt */
const typing = computed(
  () => !!card.value && card.value.direction !== 'en_vi' && settings.settings['review.typing']
)

/** Câu đang hỏi do AI viết (chưa có người duyệt): có nhãn, và nút "Bỏ câu này" sau khi trả lời */
const aiSentence = computed(() => {
  const c = card.value
  return c?.direction === 'cloze' && c.cloze?.source === 'ai' ? c.cloze : null
})
const { state: dropState, ...sentenceDrop } = createSentenceDrop((id) =>
  invoke('study:drop-sentence', { id })
)

/** "Bỏ câu này": chỉ sau khi trả lời, thẻ đang hỏi bằng câu AI */
function dropSentence(): void {
  const id = aiSentence.value?.sentenceId
  if (id && revealed.value) void sentenceDrop.drop(id)
}

/** Khung "nói to" đọc hoặc hiện từ trước khi trả lời thì tính là trợ giúp */
function onSayIt(event: 'listen' | 'scored'): void {
  if (card.value && !revealed.value && sayItHelps(card.value.direction, event)) helped.value = true
}

/** Đưa con trỏ về ô gõ khi thẻ còn chờ gõ (đang ở nút khác thì chữ gõ tiếp sẽ thành phím tắt) */
function focusAnswer(): void {
  if (typing.value && !revealed.value) void nextTick(() => answerInput.value?.focus())
}

/** Mức chấm gợi ý: đúng → Được (đã nhờ trợ giúp → Khó), gần đúng → Khó, sai hoặc bỏ cuộc → Quên */
const suggested = computed<StudyRating | null>(() =>
  suggestedRating(checked.value, {
    helped: helped.value,
    typing: typing.value
  })
)

const ratings = computed(() => [
  { value: 1 as StudyRating, label: t('study.review.again'), tone: 'again' },
  { value: 2 as StudyRating, label: t('study.review.hard'), tone: 'hard' },
  { value: 3 as StudyRating, label: t('study.review.good'), tone: 'good' },
  { value: 4 as StudyRating, label: t('study.review.easy'), tone: 'easy' }
])

function show(next: { card: StudyCard | null; dueCount: number }): void {
  card.value = next.card
  dueCount.value = next.dueCount
  revealed.value = false
  typed.value = ''
  checked.value = null
  shownLetters.value = next.card?.clozeHint === 'meaning' ? 0 : 1
  retried.value = false
  helped.value = false
  picked.value = null
  speakOpen.value = false
  sentenceDrop.reset()
  shownAt = performance.now()
  const c = next.card
  if (!c) return
  // Thẻ nghe-gõ và thẻ hình luôn tự đọc; thẻ nhận diện tự đọc từ nếu bật trong cài đặt
  if (pictureCard.value) speakPicture()
  else if (c.direction === 'audio_en') speak(c.lemma)
  else if (c.direction === 'en_vi' && settings.settings['review.autoPlay']) speak(c.lemma)
  focusAnswer()
}

async function loadNext(): Promise<void> {
  try {
    show(await invoke('study:next'))
  } catch (err) {
    console.warn('[study] next failed', err)
    card.value = null
  } finally {
    loading.value = false
  }
}

/** Chọn một nghĩa (hoặc một hình ở thẻ hình): lộ đáp án ngay, đúng → gợi ý "Được", sai → gợi ý "Quên" */
function pickChoice(i: number): void {
  const c = card.value
  if (!c || revealed.value || busy.value) return
  if (c.pictureId && c.pictureChoices) {
    if (i < 0 || i >= c.pictureChoices.length) return
    picked.value = i
    checked.value = c.pictureChoices[i] === c.pictureId ? 'correct' : 'wrong'
    revealed.value = true
    speakPicture()
    return
  }
  if (!c.choices) return
  picked.value = i
  checked.value = i === c.choiceAnswer ? 'correct' : 'wrong'
  revealed.value = true
}

function reveal(): void {
  if (card.value && !revealed.value) revealed.value = true
}

function checkAnswer(): void {
  const c = card.value
  if (!c || revealed.value) return
  if (c.direction === 'cloze') {
    const { action, result } = clozeAttempt(typed.value, c.answers, {
      hint: c.clozeHint,
      retried: retried.value
    })
    if (action === 'ignore') return
    if (action === 'retry') {
      retried.value = true
      helped.value = true
      shownLetters.value = Math.max(1, shownLetters.value)
      typed.value = ''
      focusAnswer()
      return
    }
    checked.value = result
  } else {
    checked.value = checkTyped(typed.value, c.answers)
  }
  revealed.value = true
  // Sau khi lộ đáp án, đọc lại từ/câu cho đúng
  if (c.direction === 'cloze' && c.cloze)
    speak(`${c.cloze.before}${c.cloze.answer}${c.cloze.after}`)
  else if (c.direction === 'vi_en') speak(c.lemma)
}

async function rate(rating: StudyRating): Promise<void> {
  const current = card.value
  if (!current || !revealed.value || busy.value) return
  busy.value = true
  try {
    await invoke('study:rate', {
      cardId: current.cardId,
      rating,
      elapsedMs: Math.round(performance.now() - shownAt)
    })
    spentMs += Math.min(performance.now() - shownAt, 120_000)
    reviewed.value++
    canUndo.value = true
    emit('changed')
    await loadNext()
  } catch (err) {
    console.warn('[study] rate failed', err)
  } finally {
    busy.value = false
  }
}

async function undo(): Promise<void> {
  if (!canUndo.value || busy.value) return
  busy.value = true
  try {
    const res = await invoke('study:undo')
    canUndo.value = false
    if (res.card) {
      reviewed.value = Math.max(0, reviewed.value - 1)
      loading.value = false
      show(res)
      emit('changed')
    }
  } catch (err) {
    console.warn('[study] undo failed', err)
  } finally {
    busy.value = false
  }
}

function onKeyDown(e: KeyboardEvent): void {
  if (e.altKey || e.metaKey) return
  if (e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    void undo()
    return
  }
  if (e.ctrlKey) return
  // Đang dùng khung "nói to": phím Space/Enter/số thuộc về các nút trong khung đó
  if ((e.target as HTMLElement | null)?.closest?.('.speak-panel')) return
  // Đã Tab tới "Bỏ câu này" (bấm chuột không đưa focus vào nút): Space/Enter bấm nút, không chấm thẻ
  const onDrop = (e.target as HTMLElement | null)?.closest?.('.drop:not(:disabled)')
  if (onDrop && (e.key === ' ' || e.key === 'Enter')) return
  const inInput = (e.target as HTMLElement | null)?.tagName === 'INPUT'
  if (inInput && !revealed.value) return // đang gõ đáp án: Enter xử lý ở ô nhập
  if (e.key === ' ' || e.key === 'Enter') {
    if (finished.value || loading.value) return
    e.preventDefault()
    if (revealed.value) {
      const shownMs = performance.now() - revealedAt
      if (enterCanRate(suggested.value, { shownMs, repeat: e.repeat }))
        void rate(suggested.value ?? 3)
    } else if (!answerable.value) reveal()
  } else if (['1', '2', '3', '4'].includes(e.key)) {
    if (choiceMode.value) pickChoice(Number(e.key) - 1)
    else void rate(Number(e.key) as StudyRating)
  } else if (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'u') {
    void undo()
  } else if (e.key.toLowerCase() === 'x') {
    if (!e.repeat) dropSentence()
  } else if (e.key.toLowerCase() === 'r' && !inInput) {
    speakOpen.value = !speakOpen.value
  }
}

watch(
  revealed,
  (on) => {
    if (on) revealedAt = performance.now()
  },
  { flush: 'sync' }
)

watch(
  () => card.value?.cardId,
  () => focusAnswer()
)

onMounted(() => {
  window.addEventListener('keydown', onKeyDown)
  void loadNext()
})
onUnmounted(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <section class="review">
    <p v-if="loading" class="muted">…</p>

    <div v-else-if="finished" class="card done">
      <UiIcon name="party" :size="32" class="done-icon" />
      <h2>{{ t('study.review.doneTitle') }}</h2>
      <p>{{ t('study.review.doneBody', { n: reviewed }) }}</p>
      <div class="row">
        <button type="button" class="btn btn--primary" @click="emit('exit')">
          {{ t('study.review.backHome') }}
        </button>
        <button v-if="canUndo" type="button" class="btn btn--ghost btn--sm" @click="undo">
          <UiIcon name="reset" /> {{ t('study.review.undo') }} <kbd>Z</kbd>
        </button>
      </div>
    </div>

    <template v-else-if="card">
      <div class="progress">
        <div
          class="bar"
          role="progressbar"
          aria-label="progress"
          :aria-valuenow="Math.round(percent)"
        >
          <div class="fill" :style="{ width: `${percent}%` }" />
        </div>
        <span class="muted"
          >{{ t('study.review.remaining', { count: dueCount }) }} · {{ eta }}</span
        >
      </div>

      <div class="card main">
        <div class="face">
          <span v-if="card.isNew" class="chip chip--success">{{ t('study.review.new') }}</span>
          <span class="chip chip--xp">{{ card.level.replace('_', '.') }}</span>
          <span class="chip">{{
            t(`study.review.kind.${pictureCard ? 'picture' : card.direction}`)
          }}</span>
          <span v-if="aiSentence" class="chip">{{ t('study.review.aiSentence') }}</span>

          <PictureImage v-if="picture" :id="picture" :size="96" class="pic" />

          <!-- Thẻ hình của bé: nghe từ → chạm hình đúng -->
          <template v-if="pictureCard && card.pictureChoices">
            <p class="prompt">{{ t('study.review.tapPicture') }}</p>
            <div class="pron">
              <button type="button" class="btn btn--sm" @click="speakPicture">
                <UiIcon name="volume" /> {{ t('study.review.listenAgain') }}
              </button>
            </div>
            <ul class="pic-choices">
              <li v-for="(id, i) in card.pictureChoices" :key="id">
                <button
                  type="button"
                  class="pic-choice"
                  :class="{
                    right: revealed && id === card.pictureId,
                    wrong: revealed && picked === i && id !== card.pictureId
                  }"
                  :disabled="revealed"
                  :aria-label="t('study.review.pictureOption', { n: i + 1 })"
                  @click="pickChoice(i)"
                >
                  <kbd>{{ i + 1 }}</kbd>
                  <PictureImage :id="id" :size="96" />
                </button>
              </li>
            </ul>
          </template>

          <!-- Nhận diện: thấy từ → nhớ nghĩa -->
          <template v-else-if="card.direction === 'en_vi'">
            <div class="lemma" :class="{ long: card.isPhrase }">{{ card.lemma }}</div>
            <div class="pron">
              <button type="button" class="btn btn--sm" @click="speak(card.lemma, 'us')">
                <UiIcon name="volume" /> US <span v-if="card.ipaUs">{{ card.ipaUs }}</span>
              </button>
              <button type="button" class="btn btn--sm" @click="speak(card.lemma, 'uk')">
                <UiIcon name="volume" /> UK <span v-if="card.ipaUk">{{ card.ipaUk }}</span>
              </button>
              <span class="muted pos">{{ card.pos.join(', ') }}</span>
            </div>
            <p v-if="contextParts" class="ctx">
              “{{ contextParts.before }}<mark v-if="contextParts.word">{{ contextParts.word }}</mark
              >{{ contextParts.after }}”
            </p>
            <ul v-if="card.choices" class="choices">
              <li v-for="(opt, i) in card.choices" :key="i">
                <button
                  type="button"
                  class="choice"
                  :class="{
                    right: revealed && i === card.choiceAnswer,
                    wrong: revealed && picked === i && i !== card.choiceAnswer
                  }"
                  :disabled="revealed"
                  @click="pickChoice(i)"
                >
                  <kbd>{{ i + 1 }}</kbd> {{ opt }}
                </button>
              </li>
            </ul>
          </template>

          <!-- Việt → Anh: thấy nghĩa → gõ từ -->
          <template v-else-if="card.direction === 'vi_en'">
            <p class="prompt">{{ t('study.review.typeEnglish') }}</p>
            <div class="vi big">{{ card.vi.join('; ') }}</div>
            <span class="muted pos">{{ card.pos.join(', ') }}</span>
          </template>

          <!-- Nghe → gõ -->
          <template v-else-if="card.direction === 'audio_en'">
            <p class="prompt">{{ t('study.review.typeWhatYouHear') }}</p>
            <div class="pron">
              <button type="button" class="btn btn--sm" @click="speak(card.lemma, undefined, 0.9)">
                <UiIcon name="volume" /> {{ t('study.lessons.play') }}
              </button>
              <button type="button" class="btn btn--sm" @click="speak(card.lemma, undefined, 0.6)">
                <UiIcon name="slow" /> {{ t('study.lessons.slow') }}
              </button>
            </div>
          </template>

          <!-- Điền chỗ trống -->
          <template v-else-if="card.cloze">
            <p class="prompt">{{ t('study.review.fillBlank') }}</p>
            <p class="sentence">
              {{ card.cloze.before }}<span v-if="fixedBlank" class="blank" /><span
                v-else
                class="slots"
                :class="checked"
                ><span v-for="(s, i) in slots" :key="i" class="slot" :class="{ shown: s.shown }">{{
                  s.shown ? s.ch : ''
                }}</span></span
              >{{ card.cloze.after }}
            </p>
            <!-- Câu có bản dịch thì chỉ hiện bản dịch; không có thì hiện nghĩa của từ -->
            <p v-if="hintIsMeaning(card)" class="meaning">
              {{ t('study.review.meaning') }}: <strong>{{ card.hint }}</strong>
            </p>
            <p v-else-if="card.hint" class="muted sentence-vi">{{ card.hint }}</p>
            <p v-if="!fixedBlank" class="muted letters">
              {{ t('study.review.letters', { n: card.cloze.answer.length }) }}
            </p>
            <div v-if="!revealed" class="cloze-tools">
              <button type="button" class="btn btn--sm" @click="speakSentence">
                <UiIcon name="volume" /> {{ t('study.review.hearSentence') }}
              </button>
              <button v-if="canHintMore" type="button" class="btn btn--sm" @click="hintMore">
                <UiIcon name="hint" /> {{ t('study.review.moreHint') }}
              </button>
            </div>
          </template>
        </div>

        <!-- Ô gõ đáp án -->
        <form v-if="typing" class="type" @submit.prevent="checkAnswer">
          <input
            ref="answerInput"
            v-model="typed"
            type="text"
            spellcheck="false"
            autocomplete="off"
            :disabled="revealed"
            :placeholder="t('study.review.typeHere')"
          />
          <button v-if="!revealed" type="submit" class="btn btn--primary" :disabled="!typed.trim()">
            {{ t('study.lessons.check') }}
          </button>
        </form>
        <p v-if="retried && !revealed" class="result close" role="status">
          {{ t('study.review.tryAgain') }}
        </p>
        <p v-if="checked" class="result" :class="checked">
          {{ t(`study.review.result.${checked}`) }}
          <strong v-if="checked !== 'correct'">{{ card.answers[0] }}</strong>
        </p>

        <div v-if="revealed" class="back">
          <div v-if="card.direction !== 'en_vi' || pictureCard" class="answer-word">
            {{ card.lemma }}
            <button type="button" class="btn btn--xs btn--icon" @click="speak(card.lemma, 'us')">
              <UiIcon name="volume" />
            </button>
            <span v-if="card.ipaUs" class="muted ipa">{{ card.ipaUs }}</span>
          </div>
          <!-- Chỉ ở mặt sau: mặt trước thẻ Việt→Anh/nghe-gõ thì từ chính là đáp án -->
          <AuNote :text="card.lemma" />
          <p v-if="card.direction !== 'vi_en'" class="vi">
            <template v-if="card.vi.length">{{ card.vi.join('; ') }}</template>
            <span v-else class="muted">{{ t('study.review.noAnswer') }}</span>
          </p>
          <p v-if="card.senseVi" class="sense-vi">
            <span class="muted">{{ t('study.review.senseInSentence') }}:</span> {{ card.senseVi }}
          </p>
          <ol v-if="card.senses.length" class="senses">
            <li v-for="(s, i) in card.senses.slice(0, 3)" :key="i">
              <em>{{ s.pos }}</em> {{ s.en }}
            </li>
          </ol>
          <div v-if="card.direction === 'cloze' && contextParts" class="context">
            <span class="muted">{{ t('study.review.context') }}:</span> {{ contextParts.before
            }}<strong>{{ contextParts.word }}</strong
            >{{ contextParts.after }}
          </div>
          <div v-else-if="card.direction !== 'cloze' && card.context" class="context">
            <span class="muted">{{ t('study.review.context') }}:</span> {{ card.context }}
          </div>
          <!-- mousedown.prevent: bấm chuột không chuyển focus vào nút, phím chấm điểm vẫn dùng như thường -->
          <button
            v-if="aiSentence?.sentenceId"
            type="button"
            class="btn btn--sm drop"
            :disabled="dropState !== 'idle'"
            @mousedown.prevent
            @click="dropSentence"
          >
            <UiIcon :name="dropState === 'dropped' ? 'check' : 'trash'" />
            {{
              dropState === 'dropped'
                ? t('study.review.sentenceDropped')
                : t('study.review.dropSentence')
            }}
            <kbd v-if="dropState !== 'dropped'">X</kbd>
          </button>
          <div v-for="(ex, i) in card.examples" :key="i" class="example">
            <button type="button" class="btn btn--xs btn--icon" @click="speak(ex.en)">
              <UiIcon name="volume" />
            </button>
            <div>
              <div>{{ ex.en }}</div>
              <div v-if="ex.vi" class="muted">{{ ex.vi }}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="actions">
        <button
          v-if="!revealed && !answerable"
          type="button"
          class="btn btn--primary btn--lg"
          @click="reveal"
        >
          {{ t('study.review.show') }}
        </button>
        <button v-else-if="!revealed" type="button" class="btn btn--ghost" @click="reveal">
          {{ t('study.review.giveUp') }}
        </button>
        <div v-else class="rates">
          <button
            v-for="(r, i) in ratings"
            :key="r.value"
            type="button"
            class="rate"
            :class="[r.tone, { suggested: suggested === r.value }]"
            :disabled="busy"
            :title="
              t(`study.review.rateTip.${r.value}`, { when: formatInterval(card.intervals[i], t) })
            "
            @click="rate(r.value)"
          >
            <span class="rate-label">{{ r.value }} · {{ r.label }}</span>
            <span class="rate-interval">{{ formatInterval(card.intervals[i], t) }}</span>
          </button>
        </div>
        <p v-if="revealed && suggested" class="suggest">
          <UiIcon name="hint" :size="14" />
          {{ t('study.review.suggest', { rating: ratings[suggested - 1].label }) }}
        </p>
        <p class="muted hint">{{ hintText }}</p>
        <div class="foot">
          <button
            v-if="canUndo"
            type="button"
            class="btn btn--ghost btn--sm"
            :disabled="busy"
            @click="undo"
          >
            <UiIcon name="reset" /> {{ t('study.review.undo') }} <kbd>Z</kbd>
          </button>
          <span v-else />
          <button type="button" class="btn btn--sm btn--ghost" @click="speakOpen = !speakOpen">
            <UiIcon name="mic" />
            {{ speakOpen ? t('study.review.closeSay') : t('study.review.sayIt') }} <kbd>R</kbd>
          </button>
        </div>
        <div v-if="speakOpen" class="speak-panel">
          <SpeakPractice
            :key="card.cardId"
            :expected="card.lemma"
            can-listen
            phonemes
            @listen="onSayIt('listen')"
            @scored="onSayIt('scored')"
          />
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.review {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
  max-width: 720px;
  min-height: calc(100vh - 64px);
  margin: 0 auto;
}
.muted {
  color: var(--c-ink-soft);
}
.progress {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.bar {
  flex: 1;
  height: 8px;
  overflow: hidden;
  border-radius: var(--r-pill);
  background: var(--c-surface-2);
}
.fill {
  height: 100%;
  border-radius: var(--r-pill);
  background: var(--c-primary);
  transition: width 0.3s ease;
}
.card.main {
  display: grid;
  gap: var(--sp-4);
  padding: var(--sp-6) var(--sp-5);
}
kbd {
  font: inherit;
  font-size: var(--fs-xs);
  font-weight: 600;
  opacity: 0.7;
}
.pic {
  display: block;
  margin: 10px auto 0;
}
.face {
  text-align: center;
}
.face .chip {
  margin: 0 var(--sp-1);
}
.lemma {
  margin: 8px 0;
  font-size: 48px;
  font-weight: 700;
}
.lemma.long {
  font-size: 26px;
  line-height: 1.3;
}
.pron {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}
.pos {
  font-style: italic;
}
.prompt {
  margin: 10px 0 4px;
  font-weight: 600;
  color: var(--c-xp);
}
.sentence {
  margin: 10px 0 6px;
  font-size: 30px;
  line-height: 1.6;
}
.sentence-vi {
  margin: 0 0 4px;
  font-size: 15px;
}
.meaning {
  margin: 4px 0;
  padding: 4px 10px;
  display: inline-block;
  font-size: 14px;
  background: var(--c-primary-soft);
  border-left: 4px solid var(--c-primary);
  border-radius: var(--r-sm);
}
.letters {
  margin: 0;
  font-size: var(--fs-sm);
}
.cloze-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  margin-top: 6px;
}
.slots {
  display: inline-flex;
  gap: 3px;
  margin: 0 6px;
  vertical-align: baseline;
}
.slot {
  display: inline-block;
  min-width: 0.8em;
  height: 1.25em;
  text-align: center;
  color: var(--c-primary);
  font-weight: 700;
  border-bottom: 3px solid var(--c-primary);
}
.slot.shown {
  min-width: 0.65em;
}
.slots.correct .slot {
  color: var(--c-success);
  border-color: var(--c-success);
}
.slots.close .slot,
.slots.wrong .slot {
  color: var(--c-danger);
  border-color: var(--c-danger);
}
/* Trắc nghiệm nghĩa của thẻ nhận diện */
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;
}
.choice {
  width: 100%;
  padding: 12px 10px;
  border: 2px solid var(--c-line);
  background: var(--c-surface);
  color: inherit;
  font: inherit;
  font-size: var(--fs-lg);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  border-radius: var(--r-md);
}
.choice:hover:not(:disabled) {
  background: var(--c-primary-soft);
}
.choice kbd {
  display: inline-block;
  min-width: 1.3em;
  margin-right: 6px;
  padding: 0 4px;
  text-align: center;
  font-size: 12px;
  background: var(--c-bg);
  border: 1px solid var(--c-line);
  border-radius: var(--r-sm);
}
.choice.right {
  background: var(--c-success-soft);
  border-color: var(--c-success);
}
.choice.wrong {
  background: var(--c-danger-soft);
  border-color: var(--c-danger);
}
.choice:disabled {
  cursor: default;
}
/* Thẻ hình của bé: lưới hình để chạm */
.pic-choices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: var(--sp-3);
  margin: var(--sp-4) 0 0;
  padding: 0;
  list-style: none;
}
.pic-choice {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  padding: var(--sp-3);
  border: 2px solid var(--c-line);
  background: var(--c-surface);
  color: inherit;
  font: inherit;
  cursor: pointer;
  border-radius: var(--r-md);
}
.pic-choice:hover:not(:disabled) {
  background: var(--c-primary-soft);
}
.pic-choice kbd {
  position: absolute;
  top: var(--sp-1);
  left: var(--sp-2);
}
.pic-choice.right {
  background: var(--c-success-soft);
  border-color: var(--c-success);
}
.pic-choice.wrong {
  background: var(--c-danger-soft);
  border-color: var(--c-danger);
}
.pic-choice:disabled {
  cursor: default;
}
.ctx {
  margin: 8px auto 0;
  max-width: 90%;
  font-size: 15px;
  font-style: italic;
  color: var(--c-ink-soft);
}
.ctx mark {
  padding: 0 2px;
  font-style: normal;
  font-weight: 700;
  color: var(--c-ink);
  background: var(--c-warning-soft);
}
.speak-panel {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  border-radius: var(--r-md);
}
/* Chỗ trống dài cố định: không lộ số chữ cái */
.blank {
  display: inline-block;
  width: 4em;
  height: 1.25em;
  margin: 0 6px;
  vertical-align: baseline;
  border-bottom: 3px solid var(--c-primary);
}
.type {
  display: flex;
  gap: 8px;
}
.type input {
  box-sizing: border-box;
  flex: 1;
  padding: 10px 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  font: inherit;
  font-size: 18px;
  outline: none;
  border-radius: var(--r-md);
}
.type input:focus {
  border-color: var(--c-primary);
  box-shadow: 0 0 0 3px var(--c-primary-soft);
}
.result {
  margin: 0;
  font-weight: 700;
  text-align: center;
}
.result.correct {
  color: var(--c-success);
}
.result.close {
  color: var(--c-warning);
}
.result.wrong {
  color: var(--c-danger);
}
.back {
  display: grid;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px dashed var(--c-ink-soft);
}
.answer-word {
  font-size: 24px;
  font-weight: 700;
  text-align: center;
}
.ipa {
  margin-left: 6px;
  font-size: 14px;
  font-weight: 400;
}
.vi {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  text-align: center;
}
.vi.big {
  margin: 6px 0;
}
.sense-vi {
  margin: 0;
  font-size: var(--fs-md);
  text-align: center;
}
.senses {
  margin: 0;
  padding-left: 20px;
  font-size: 13px;
  color: var(--c-ink-soft);
}
.senses em {
  color: var(--c-ink);
}
.context {
  padding: 6px 8px;
  font-size: 13px;
  background: var(--c-warning-soft);
  border-left: 3px solid var(--c-warning);
  border-radius: var(--r-md);
}
.drop {
  justify-self: center;
}
.example {
  display: flex;
  gap: 6px;
  font-size: 13px;
}
.actions {
  display: grid;
  gap: 8px;
  justify-items: center;
}
.rates {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  width: 100%;
}
.rate {
  display: grid;
  gap: 2px;
  padding: var(--sp-3) var(--sp-1);
  font-size: var(--fs-md);
  border: 2px solid var(--c-line);
  font: inherit;
  cursor: pointer;
  border-radius: var(--r-md);
}
.rate:disabled {
  opacity: 0.6;
  cursor: default;
}
.rate:hover:not(:disabled) {
  filter: brightness(1.08);
}
.rate.suggested {
  outline: 3px solid var(--c-ink);
  outline-offset: 2px;
}
.rate-label {
  font-weight: 700;
}
.rate-interval {
  font-size: var(--fs-xs);
  opacity: 0.9;
}
.rate.again {
  border-color: var(--c-danger);
  background: var(--c-danger-soft);
  color: var(--c-danger);
}
.rate.hard {
  border-color: var(--c-warning);
  background: var(--c-warning-soft);
  color: var(--c-warning);
}
.rate.good {
  border-color: var(--c-success);
  background: var(--c-success-soft);
  color: var(--c-success);
}
.rate.easy {
  border-color: var(--c-xp);
  background: var(--c-xp-soft);
  color: var(--c-xp);
}
.suggest {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: var(--c-ink-soft);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
}
.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
.actions .speak-panel {
  width: 100%;
}
.hint {
  margin: 0;
  font-size: 12px;
}
.done {
  padding: var(--sp-6);
  text-align: center;
}
.done-icon {
  color: var(--c-coin);
}
.done h2 {
  margin: 0 0 8px;
}
</style>
