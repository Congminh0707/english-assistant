<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { findAuNotes } from '@shared/auEnglish'
import { useSettingsStore } from '@renderer/shared/stores/settings'

// Ghi chú "Ở Úc: …" cho một câu/từ tiếng Anh (cài đặt learning.auNotes, mặc định tắt; docs/decisions.md #74).
// Chỉ hiển thị, không đổi chữ gốc: câu đưa vào TTS/gói âm thanh vẫn giữ nguyên.
const props = defineProps<{ text: string }>()
const { t } = useI18n()
const settings = useSettingsStore()

const notes = computed(() =>
  settings.settings['learning.auNotes'] && props.text ? findAuNotes(props.text) : []
)
</script>

<template>
  <span v-if="notes.length" class="au-note">
    <span class="prefix">{{ t('study.auNote.prefix') }}</span>
    <template v-for="(n, i) in notes" :key="`${n.kind}:${n.us}`">
      <span
        class="item"
        :class="{ vocab: n.vi }"
        :title="n.vi ? `${n.us} → ${n.au}: ${n.vi}` : `${n.us} → ${n.au}`"
        >{{ n.au }}</span
      ><span v-if="i < notes.length - 1" class="sep"> · </span>
    </template>
  </span>
</template>

<style scoped>
.au-note {
  display: block;
  margin-top: var(--sp-1);
  font-size: var(--fs-xs);
  color: var(--c-ink-soft);
}
.prefix {
  margin-right: var(--sp-1);
  font-weight: 600;
}
.item {
  color: var(--c-ink);
}
/* Từ vựng có giải thích tiếng Việt khi rê chuột */
.item.vocab {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
  cursor: help;
}
</style>
