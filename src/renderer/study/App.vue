<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ProfileInfo } from '@shared/schemas/profile'
import type { LessonKind } from '@shared/schemas/lesson'
import type { DailyPlan, DailyPlanItem, MissionsState, StudyOverview } from '@shared/schemas/study'
import { invoke } from '@renderer/shared/ipc'
import { usePetStore } from '@renderer/shared/stores/pet'
import { useSettingsStore } from '@renderer/shared/stores/settings'
import VillageMap from './components/VillageMap.vue'
import PlaceShell from './components/PlaceShell.vue'
import {
  PLACE_PAGES,
  placeOf,
  resolveStudyPage,
  type ListeningView,
  type Place,
  type StudyPage
} from './places'
import { nextPlanItem, planItemTarget } from './planItem'
import ReviewSession from './components/ReviewSession.vue'
import WordList from './components/WordList.vue'
import PlacementTest from './components/PlacementTest.vue'
import ToeicPage from './components/ToeicPage.vue'
import ListeningPage from './components/ListeningPage.vue'
import PracticeSession from './components/PracticeSession.vue'
import ShopPage from './components/ShopPage.vue'
import StatsPage from './components/StatsPage.vue'
import CoursesPage from './components/CoursesPage.vue'
import LessonsPage from './components/LessonsPage.vue'
import PhrasebookPage from './components/PhrasebookPage.vue'
import DiaryPage from './components/DiaryPage.vue'
import FreeWritingPage from './components/FreeWritingPage.vue'
import SettingsPage from './components/SettingsPage.vue'
import Onboarding from './components/Onboarding.vue'
import ParentReport from './components/ParentReport.vue'
import ParentPhrases from './components/ParentPhrases.vue'
import KidsApp from './kids/KidsApp.vue'
import ParentGate from './kids/ParentGate.vue'
import { needsParentGate } from './parentGate'
import PetPage from './components/PetPage.vue'
import TtsIndicator from '@renderer/shared/components/TtsIndicator.vue'
import UiIcon from '@renderer/shared/components/UiIcon.vue'
import EvolutionOverlay from './components/EvolutionOverlay.vue'
import { useEvolution } from './useEvolution'
import { isDark } from '@renderer/shared/theme'
import QuickSearch from './components/QuickSearch.vue'
import LeaveConfirm from './components/LeaveConfirm.vue'
import { confirmLeave, isLeaveGuarded, leavePrompt } from './leaveGuard'

// Cửa sổ Học tập v2 (docs/23): bản đồ làng, vào địa điểm thì có cảnh + nội dung trên giấy.
const { t, locale } = useI18n()
const settingsStore = useSettingsStore()
const petStore = usePetStore()
const { evolution, dismiss: dismissEvolution } = useEvolution(computed(() => petStore.pet))

const page = ref<StudyPage>('home')
const overview = ref<StudyOverview | null>(null)
/**
 * Hồ sơ đang dùng. Hồ sơ trẻ em mở thẳng giao diện Học tập (học cùng phụ huynh); giao diện của bé (KidsApp) chỉ mở
 * bằng nút "Cho bé chơi" (kidsPlay), thoát ra bằng PIN. Trang Phụ huynh / Cài đặt hỏi PIN một lần mỗi phiên (parentUnlocked).
 */
const activeProfile = ref<ProfileInfo | null>(null)
const isChild = computed(() => !!activeProfile.value?.isChild)
const kidsPlay = ref(false)
const parentUnlocked = ref(false)
let timeTimer = 0
const kidsMode = computed(() => isChild.value && kidsPlay.value)
/** Bảng "Câu nói với con" (hồ sơ trẻ em, giao diện Học tập): mở từ thanh "Đang học cùng bé", không chặn bài đang học */
const phrasesOpen = ref(false)
type GoTarget = {
  next: StudyPage
  start: { kind: LessonKind; id: string } | null
  view: ListeningView
}
/** Cổng PIN đang mở và trang sẽ vào khi nhập đúng */
const gate = ref<{ mode: 'enter' | 'set'; target: GoTarget } | null>(null)
// Đổi sang hồ sơ khác (hoặc hồ sơ người lớn) thì quên PIN đã nhập và thoát giao diện của bé; đang ở trang chỉ dành
// cho phụ huynh (hoặc trang Phụ huynh mà hồ sơ người lớn không có) thì về trang chủ
watch(
  () => [activeProfile.value?.id, activeProfile.value?.isChild] as const,
  ([id], [prevId]) => {
    if (id !== prevId || !isChild.value) {
      kidsPlay.value = false
      parentUnlocked.value = false
      gate.value = null
      if (page.value === 'parent' || needsParentGate(page.value, isChild.value, false)) {
        page.value = 'home'
      }
    }
  }
)
const missions = ref<MissionsState | null>(null)
const plan = ref<DailyPlan | null>(null)
/** Bài mở thẳng từ lộ trình hôm nay; đổi trang là xoá */
const startLesson = ref<{ kind: LessonKind; id: string } | null>(null)
/** Khung đang xem của trang Nghe (bài nghe / video); vào trang Nghe từ nơi khác thì về danh sách bài */
const listeningView = ref<ListeningView>('lessons')
/** Bài kiểm tra mở từ màn hình chào thì tự bắt đầu ngay */
const autostartTest = ref(false)
/** Kiểm tra lên cấp thay vì kiểm tra đầu vào */
const checkpointMode = ref(false)
const loaded = ref(false)
const searching = ref(false)
const cleanups: Array<() => void> = []

const dark = isDark
const place = computed(() => placeOf(page.value))

async function refresh(): Promise<void> {
  try {
    const profiles = await invoke('profile:list')
    activeProfile.value = profiles.find((p) => p.active) ?? null
    // Lộ trình lỗi thì chỉ mất khối "Hôm nay", không làm trống thống kê/nhiệm vụ
    const planReq = invoke('study:plan').catch((err) => {
      console.warn('[study] plan failed', err)
      return null
    })
    ;[overview.value, missions.value] = await Promise.all([
      invoke('study:overview'),
      invoke('study:missions')
    ])
    plan.value = await planReq
  } catch (err) {
    console.warn('[study] overview failed', err)
  }
}

function goPlace(p: Place): void {
  go(PLACE_PAGES[p][0])
}

function go(
  next: StudyPage,
  start: { kind: LessonKind; id: string } | null = null,
  view: ListeningView = 'lessons'
): void {
  // Mọi đường tới trang Phụ huynh / Cài đặt (tab, bản đồ, study:open-page...) đều qua đây: hồ sơ trẻ em phải nhập PIN
  if (needsParentGate(next, isChild.value, parentUnlocked.value)) {
    void openParentGate({ next, start, view })
    return
  }
  // Đang làm dở một phiên thì hỏi trước; không có gì dở thì đi ngay (không await) để thứ tự gọi cũ không đổi
  if (isLeaveGuarded()) {
    void confirmLeave().then((ok) => {
      if (ok) goNow(next, start, view)
    })
    return
  }
  goNow(next, start, view)
}

function goNow(
  next: StudyPage,
  start: { kind: LessonKind; id: string } | null = null,
  view: ListeningView = 'lessons'
): void {
  autostartTest.value = false
  checkpointMode.value = false
  startLesson.value = start
  listeningView.value = view
  page.value = next
  void refresh()
}

/** Mở cổng PIN; hỏi lại mỗi lần vì PIN có thể vừa được đặt trong giao diện của bé. Chưa có PIN thì đặt PIN */
async function openParentGate(target: GoTarget): Promise<void> {
  // Bé đang ở giao diện của bé (vd main yêu cầu mở trang): không bật cổng chồng lên, KidsApp có ổ khoá riêng
  if (kidsMode.value) return
  let pinSet = true
  try {
    pinSet = (await invoke('parent:status')).pinSet
  } catch (err) {
    console.warn('[study] parent status failed', err)
  }
  gate.value = { mode: pinSet ? 'enter' : 'set', target }
}

function gateOk(): void {
  const target = gate.value?.target
  gate.value = null
  parentUnlocked.value = true
  if (target) go(target.next, target.start, target.view)
}

/** Bé ra giao diện của bé (không cần PIN); quay lại đây phải nhập PIN nên quên PIN đã nhập */
async function letKidPlay(): Promise<void> {
  if (!(await confirmLeave())) return
  parentUnlocked.value = false
  if (needsParentGate(page.value, isChild.value, false)) page.value = 'home'
  kidsPlay.value = true
}

/** Phụ huynh nhập đúng PIN ở giao diện của bé: về giao diện Học tập, đã mở khoá trong phiên */
function onKidsParent(): void {
  kidsPlay.value = false
  parentUnlocked.value = true
}

/** Xong màn hình chào: vào bài kiểm tra (tự bắt đầu) hoặc trang chủ */
async function onboarded(startTest: boolean): Promise<void> {
  await Promise.all([settingsStore.load(), petStore.load()])
  if (startTest) {
    autostartTest.value = true
    page.value = 'placement'
  }
  void refresh()
}

/** Từ trang Thống kê: vào bài kiểm tra lên cấp và bắt đầu ngay */
function startCheckpoint(): void {
  go('placement')
  checkpointMode.value = true
  autostartTest.value = true
}

function openWords(): void {
  searching.value = false
  go('words')
}

async function setGoal(value: number): Promise<void> {
  await settingsStore.set('learning.dailyGoal', value as 5 | 10 | 20 | 30)
  void refresh()
}

/**
 * Bấm "Làm" ở một mục của lộ trình hôm nay: ôn thẻ, luyện tập, luyện TOEIC, hoặc mở thẳng bài học
 * (loại lạ/thiếu id bài → trang Lộ trình, không bao giờ là nút chết)
 */
function openPlanItem(item: DailyPlanItem): void {
  const { page: next, start } = planItemTarget(item)
  go(next, start)
}

/** Xong bài kiểm tra đầu vào: mở luôn mục đầu tiên chưa làm của lộ trình mới (theo trình độ vừa đo) */
async function startAfterPlacement(): Promise<void> {
  try {
    const fresh = await invoke('study:plan')
    plan.value = fresh
    const first = nextPlanItem(fresh)
    if (first) return openPlanItem(first)
  } catch (err) {
    console.warn('[study] plan failed', err)
  }
  go('home')
}

async function setMinutes(value: number): Promise<void> {
  await settingsStore.set('learning.dailyMinutes', value as 10 | 20 | 30 | 60)
  void refresh()
}

/** Ctrl K: mở ô tìm từ ở mọi màn (trừ giao diện của bé) */
function onGlobalKey(e: KeyboardEvent): void {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (!kidsMode.value) searching.value = !searching.value
  }
}

// XP đổi (ôn thẻ ở mascot, nhận thưởng nhiệm vụ...) → làm mới số liệu
watch(
  () => petStore.pet?.totalXp,
  () => void refresh()
)

watch(
  () => settingsStore.settings['ui.language'],
  (lang) => {
    locale.value = lang
  }
)

// Mascot cũng có thể ôn thẻ khi cửa sổ này đang mở → làm mới số liệu khi quay lại cửa sổ
const onFocus = (): void => void refresh()

onMounted(async () => {
  // Đăng ký trước mọi await: main gửi study:open-page ngay khi trang vừa nạp xong (bấm bong bóng nhắc nhật ký)
  cleanups.push(
    window.api.on('study:open-page', ({ page: next }) => {
      // Tên trang cũ 'videos' → Nghe, khung Video; tên lạ thì bỏ qua (places.ts)
      const target = resolveStudyPage(next)
      if (target) go(target.page, null, target.listeningView)
    })
  )
  window.addEventListener('focus', onFocus)
  window.addEventListener('keydown', onGlobalKey)
  // Thời gian học (người lớn): báo định kỳ khi cửa sổ đang hiện và được chọn. Hồ sơ trẻ em không báo ở đây: thời gian
  // học cùng phụ huynh trong giao diện Học tập không tính vào giới hạn phút/ngày của bé; KidsApp tự đếm khi bé chơi
  timeTimer = window.setInterval(() => {
    if (activeProfile.value?.isChild) return
    if (document.visibilityState !== 'visible' || !document.hasFocus()) return
    void invoke('study:tick', { seconds: 15 }).catch(() => undefined)
  }, 15_000)
  cleanups.push(settingsStore.listen(), petStore.listen())
  await Promise.all([settingsStore.load(), petStore.load(), refresh()])
  loaded.value = true
})
onUnmounted(() => {
  window.removeEventListener('focus', onFocus)
  window.removeEventListener('keydown', onGlobalKey)
  window.clearInterval(timeTimer)
  cleanups.forEach((fn) => fn())
})
</script>

<template>
  <div class="study modern">
    <KidsApp v-if="kidsMode" class="kids-fill" @parent="onKidsParent" @changed="refresh" />

    <!-- Trang chủ của hồ sơ trẻ em: thanh nhỏ giữa đỉnh bản đồ (hai góc trên là HUD của bản đồ) -->
    <p v-if="loaded && isChild && !kidsMode && page === 'home'" class="parent-banner home-banner">
      <span class="home-banner-text">{{ t('study.parent.banner') }}</span>
      <span class="banner-actions">
        <button
          type="button"
          class="btn btn--sm"
          :aria-pressed="phrasesOpen"
          @click="phrasesOpen = !phrasesOpen"
        >
          <UiIcon name="chat" /> {{ t('study.parent.phrases.open') }}
        </button>
        <button type="button" class="btn btn--sm" @click="letKidPlay">
          <UiIcon name="play" /> {{ t('study.parent.letKidPlay') }}
        </button>
      </span>
    </p>
    <ParentPhrases
      v-if="loaded && isChild && !kidsMode && phrasesOpen"
      @close="phrasesOpen = false"
    />

    <VillageMap
      v-if="loaded && !kidsMode && page === 'home'"
      :streak="overview?.streakDays ?? 0"
      :coins="petStore.pet?.coins ?? 0"
      :level="petStore.pet?.level ?? 1"
      :due="overview?.dueCount ?? 0"
      :overview="overview"
      :missions="missions"
      :plan="plan"
      :pet="petStore.pet"
      :dark="dark"
      @go="goPlace"
      @start="go('review')"
      @settings="go('settings')"
      @search="searching = true"
      @goal="setGoal"
      @minutes="setMinutes"
      @open="openPlanItem"
    />
    <PlaceShell
      v-else-if="loaded && !kidsMode"
      :place="place"
      :page="page"
      :dark="dark"
      :parent-tab="!!activeProfile?.isChild"
      @home="go('home')"
      @go="go"
    >
      <p v-if="isChild" class="parent-banner">
        {{ t('study.parent.banner') }}
        <span class="banner-actions">
          <button
            type="button"
            class="btn btn--sm"
            :aria-pressed="phrasesOpen"
            @click="phrasesOpen = !phrasesOpen"
          >
            <UiIcon name="chat" /> {{ t('study.parent.phrases.open') }}
          </button>
          <button type="button" class="btn btn--sm" @click="letKidPlay">
            <UiIcon name="play" /> {{ t('study.parent.letKidPlay') }}
          </button>
        </span>
      </p>
      <ParentReport v-if="page === 'parent'" />
      <CoursesPage v-else-if="page === 'courses'" @changed="refresh" />
      <LessonsPage
        v-else-if="page === 'lessons'"
        kind="lesson"
        :start-id="startLesson?.kind === 'lesson' ? startLesson.id : undefined"
        @changed="refresh"
      />
      <LessonsPage
        v-else-if="page === 'reading'"
        kind="reading"
        :start-id="startLesson?.kind === 'reading' ? startLesson.id : undefined"
        @changed="refresh"
      />
      <ListeningPage
        v-else-if="page === 'listening'"
        v-model:view="listeningView"
        :start-id="startLesson?.kind === 'listening' ? startLesson.id : undefined"
        @changed="refresh"
      />
      <LessonsPage
        v-else-if="page === 'grammar'"
        kind="grammar"
        :start-id="startLesson?.kind === 'grammar' ? startLesson.id : undefined"
        @changed="refresh"
      />
      <PhrasebookPage v-else-if="page === 'phrasebook'" />
      <ReviewSession v-else-if="page === 'review'" @exit="go('home')" @changed="refresh" />
      <PracticeSession v-else-if="page === 'practice'" @changed="refresh" />
      <WordList v-else-if="page === 'words'" @changed="refresh" />
      <DiaryPage v-else-if="page === 'diary'" @changed="refresh" />
      <FreeWritingPage v-else-if="page === 'writing'" @changed="refresh" />
      <PetPage v-else-if="page === 'pet'" @changed="refresh" />
      <ShopPage v-else-if="page === 'shop'" @changed="refresh" />
      <StatsPage v-else-if="page === 'stats'" @checkpoint="startCheckpoint" />
      <PlacementTest
        v-else-if="page === 'placement'"
        :autostart="autostartTest"
        :mode="checkpointMode ? 'checkpoint' : 'placement'"
        @done="go('home')"
        @start="startAfterPlacement"
      />
      <ToeicPage v-else-if="page === 'toeic'" />
      <SettingsPage v-else @retest="go('placement')" @changed="refresh" />
    </PlaceShell>

    <QuickSearch v-if="searching && !kidsMode" @close="searching = false" @words="openWords" />
    <TtsIndicator />
    <LeaveConfirm v-if="leavePrompt" />
    <ParentGate v-if="gate" :mode="gate.mode" @ok="gateOk" @close="gate = null" />

    <EvolutionOverlay
      v-if="loaded && evolution"
      :character="evolution.character"
      :name="evolution.name"
      :from="evolution.from"
      :to="evolution.to"
      :accessories="evolution.accessories"
      @close="dismissEvolution"
    />

    <Onboarding v-if="loaded && !settingsStore.settings['app.onboarded']" @done="onboarded" />
  </div>
</template>

<style scoped>
.kids-fill {
  flex: 1;
  min-width: 0;
}
.parent-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 var(--sp-4);
  padding: var(--sp-2) var(--sp-3);
  border-radius: var(--r-md);
  background: var(--c-warning-soft);
  color: var(--c-warning);
  font-weight: 600;
}
.banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.home-banner {
  position: fixed;
  top: var(--sp-4);
  left: 50%;
  z-index: 3;
  margin: 0;
  transform: translateX(-50%);
  white-space: nowrap;
}
/* Cửa sổ hẹp (mặc định 900px): giữa đỉnh không đủ chỗ giữa hai cụm HUD → nằm dưới cụm trái, chỉ còn nút */
@media (max-width: 1080px) {
  .home-banner {
    top: calc(var(--sp-4) + 44px);
    left: var(--sp-5);
    transform: none;
    padding: var(--sp-1);
  }
  .home-banner-text {
    display: none;
  }
}
.study {
  display: flex;
  height: 100vh;
  background: var(--c-bg);
  color: var(--c-ink);
}
</style>
