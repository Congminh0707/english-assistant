<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { HardWord } from '@shared/schemas/dictionary'
import UiIcon from '@renderer/shared/components/UiIcon.vue'

// Danh sách từ khó của câu đang tra: bỏ chọn từ không cần rồi lưu một lần. Trạng thái nằm ở hardWordsPick.ts.
defineProps<{ words: HardWord[]; selected: ReadonlySet<string>; saving: boolean }>()
const emit = defineEmits<{ toggle: [text: string]; save: [] }>()

const { t } = useI18n()
</script>

<template>
  <fieldset class="hard-words" :disabled="saving">
    <legend>{{ t('popup.hardWordsTitle') }}</legend>
    <label v-for="w in words" :key="w.text" class="row">
      <input type="checkbox" :checked="selected.has(w.text)" @change="emit('toggle', w.text)" />
      <span class="word">
        <strong>{{ w.lemma }}</strong>
        <span class="chip chip--primary">{{ w.level.replace('_', '.') }}</span>
        <span class="vi">{{ w.vi || t('popup.noVi') }}</span>
      </span>
    </label>
    <button
      type="button"
      class="btn btn--sm"
      :disabled="saving || !selected.size"
      @click="emit('save')"
    >
      <UiIcon name="save" :size="14" />
      {{ t('popup.hardWordsSave', { n: selected.size }, selected.size) }}
    </button>
  </fieldset>
</template>

<style scoped>
.hard-words {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--sp-1);
  justify-items: start;
  min-width: 0;
  margin: var(--sp-2) 0;
  padding: 0;
  border: 0;
  font-size: var(--fs-sm);
}
.hard-words legend {
  padding: 0;
  font-weight: 700;
}
.row {
  display: flex;
  align-items: baseline;
  gap: var(--sp-2);
  max-width: 100%;
  cursor: pointer;
}
.row input {
  flex: none;
  margin: 0;
}
.word {
  min-width: 0;
  overflow-wrap: anywhere;
}
.word .chip {
  margin: 0 var(--sp-1);
}
.vi {
  color: var(--c-ink-soft);
}
.hard-words .btn {
  margin-top: var(--sp-1);
}
</style>
