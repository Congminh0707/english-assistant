<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { findAuNotes, type AuNote } from '@shared/auEnglish'
import { useSettingsStore } from '@renderer/shared/stores/settings'

// Ghi chú "Anh/Úc: …" cho một câu/từ tiếng Anh (cài đặt learning.auNotes, mặc định tắt; docs/decisions.md #74).
// Từ Anh và Úc giống nhau gom dưới nhãn "Anh/Úc:"; từ khác nhau hiện "Úc: … · Anh: …".
// Chỉ hiển thị, không đổi chữ gốc: câu đưa vào TTS/gói âm thanh vẫn giữ nguyên.
const props = defineProps<{ text: string }>()
const { t } = useI18n()
const settings = useSettingsStore()

const notes = computed(() =>
  settings.settings['learning.auNotes'] && props.text ? findAuNotes(props.text) : []
)
/** Anh và Úc nói/viết giống nhau */
const same = computed(() => notes.value.filter((n) => n.uk === undefined))
/** Anh khác Úc */
const differ = computed(() => notes.value.filter((n) => n.uk !== undefined))

function title(n: AuNote): string {
  const forms =
    n.uk === undefined
      ? n.au
      : [n.au && `${t('study.auNote.au')} ${n.au}`, `${t('study.auNote.uk')} ${n.uk}`]
          .filter(Boolean)
          .join(', ')
  return n.vi ? `${n.us} → ${forms}: ${n.vi}` : `${n.us} → ${forms}`
}
</script>

<template>
  <span v-if="notes.length" class="au-note">
    <template v-if="same.length">
      <span class="prefix">{{ t('study.auNote.both') }}</span>
      <template v-for="(n, i) in same" :key="`${n.kind}:${n.us}`">
        <span class="item" :class="{ vocab: n.vi }" :title="title(n)">{{ n.au }}</span
        ><span v-if="i < same.length - 1" class="sep"> · </span>
      </template>
    </template>
    <template v-for="(n, i) in differ" :key="`${n.kind}:${n.us}`">
      <span v-if="same.length || i > 0" class="sep"> · </span>
      <template v-if="n.au">
        <span class="prefix">{{ t('study.auNote.au') }}</span>
        <span class="item" :class="{ vocab: n.vi }" :title="title(n)">{{ n.au }}</span>
        <span class="sep"> · </span>
      </template>
      <span class="prefix">{{ t('study.auNote.uk') }}</span>
      <span class="item" :class="{ vocab: n.vi }" :title="title(n)">{{ n.uk }}</span>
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
