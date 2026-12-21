<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  PARENT_PHRASE_ACCENT,
  PARENT_PHRASE_RATE,
  PARENT_PHRASES,
  type ParentPhrase
} from '@shared/parentPhrases'
import { useTts } from '@renderer/shared/composables/useTts'
import UiIcon from '@renderer/shared/components/UiIcon.vue'

// "Câu nói với con": bảng nổi không chặn (bài học bên dưới vẫn chạy), bấm câu → đọc to + đánh dấu câu vừa nói.
// Chỉ mở từ thanh "Đang học cùng bé" của hồ sơ trẻ em (App.vue). Esc đóng bảng trước, không đưa trang về làng.
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { speak } = useTts()
const panel = ref<HTMLElement | null>(null)
const last = ref<string | null>(null)

function say(p: ParentPhrase): void {
  last.value = p.en
  speak(p.en, PARENT_PHRASE_ACCENT, PARENT_PHRASE_RATE)
}

/** Pha capture: chạy trước Esc của vỏ trang/bản đồ; có hộp thoại khác đang mở (hỏi rời trang…) thì để hộp đó xử lý */
function onEsc(e: KeyboardEvent): void {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  const other = [...document.querySelectorAll('[role="dialog"]')].some((d) => d !== panel.value)
  if (other) return
  e.preventDefault()
  e.stopPropagation()
  emit('close')
}
onMounted(() => window.addEventListener('keydown', onEsc, true))
onUnmounted(() => window.removeEventListener('keydown', onEsc, true))
</script>

<template>
  <aside
    ref="panel"
    class="phrases"
    role="dialog"
    aria-modal="false"
    :aria-label="t('study.parent.phrases.title')"
  >
    <header class="top">
      <h2>{{ t('study.parent.phrases.title') }}</h2>
      <button
        type="button"
        class="btn btn--ghost btn--icon btn--sm"
        :title="t('study.parent.phrases.close')"
        :aria-label="t('study.parent.phrases.close')"
        @click="emit('close')"
      >
        <UiIcon name="close" />
      </button>
    </header>
    <p class="hint">{{ t('study.parent.phrases.hint') }}</p>

    <section v-for="group in PARENT_PHRASES" :key="group.id" class="group">
      <h3>{{ t(`study.parent.phrases.groups.${group.id}`) }}</h3>
      <ul>
        <li v-for="p in group.phrases" :key="p.en">
          <button
            type="button"
            class="phrase"
            :class="{ active: last === p.en }"
            :aria-pressed="last === p.en"
            @click="say(p)"
          >
            <UiIcon name="volume" />
            <span class="texts">
              <span class="en">{{ p.en }}</span>
              <span class="vi">{{ p.vi }}</span>
            </span>
          </button>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.phrases {
  position: fixed;
  top: var(--sp-4);
  right: var(--sp-4);
  bottom: var(--sp-4);
  z-index: 6;
  width: min(360px, calc(100% - 2 * var(--sp-4)));
  overflow-y: auto;
  padding: var(--sp-4);
  border: 2px solid var(--c-line);
  border-radius: var(--r-lg);
  background: var(--c-bg);
  color: var(--c-ink);
  box-shadow: var(--shadow-md);
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
}
.top h2 {
  margin: 0;
  font-size: var(--fs-lg);
}
.hint {
  margin: var(--sp-1) 0 var(--sp-3);
  color: var(--c-ink-soft);
  font-size: var(--fs-sm);
}
.group + .group {
  margin-top: var(--sp-3);
}
.group h3 {
  margin: 0 0 var(--sp-1);
  color: var(--c-ink-soft);
  font-size: var(--fs-xs);
  font-weight: 700;
  text-transform: uppercase;
}
.group ul {
  display: grid;
  gap: var(--sp-1);
  margin: 0;
  padding: 0;
  list-style: none;
}
.phrase {
  display: flex;
  align-items: flex-start;
  gap: var(--sp-2);
  width: 100%;
  padding: var(--sp-2);
  border: 1px solid var(--c-line);
  border-radius: var(--r-md);
  background: var(--c-surface);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.phrase:hover {
  background: var(--c-surface-2);
}
.phrase:focus-visible {
  outline: 2px solid var(--c-primary);
  outline-offset: 1px;
}
.phrase.active {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
}
.phrase .ui-icon {
  margin-top: 2px;
  color: var(--c-primary);
}
.texts {
  display: grid;
  gap: 2px;
}
.en {
  font-weight: 700;
}
.vi {
  color: var(--c-ink-soft);
  font-size: var(--fs-sm);
}
</style>
