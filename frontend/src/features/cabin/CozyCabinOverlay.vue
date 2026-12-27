<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Check,
  Coffee,
  Flag,
  Flame,
  Hand,
  MessageCircle,
  Send,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from '@lucide/vue';
import HvRangeSlider from '@/components/ui/HvRangeSlider.vue';
import HvSelect, { type SelectOption } from '@/components/ui/HvSelect.vue';
import ReportContentModal, {
  type ReportTargetDescriptor,
} from '@/components/ui/ReportContentModal.vue';
import type {
  CabinAudioMix,
  CabinGuest,
  CabinMessage,
  CabinMood,
  CabinReactionKey,
  CabinSeat,
  ReportReceipt,
} from '@/contracts';
import { useWorldStore } from '@/app/stores/worldStore';
import {
  fetchCabinLounge,
  leaveCabinLounge,
  postCabinMessage,
  sendCabinHeartbeat,
} from '@/services/destinationsService';
import { ApiClientError } from '@/services/apiClient';

const props = defineProps<{
  open: boolean;
  initialMix: CabinAudioMix;
}>();

const emit = defineEmits<{
  close: [];
  'update-mix': [mix: CabinAudioMix];
  'cabin-reaction': [reaction: CabinReactionKey];
}>();

const SESSION_STORAGE_KEY = 'hv2026_cabin_session';
const ALIAS_STORAGE_KEY = 'hv2026_cabin_alias';
const SEAT_STORAGE_KEY = 'hv2026_cabin_seat';
const MOOD_STORAGE_KEY = 'hv2026_cabin_mood';

const SEAT_OPTIONS: readonly SelectOption[] = [
  { value: 'hearth', label: 'By the Hearth' },
  { value: 'sofa', label: 'Velvet Sofa' },
  { value: 'window', label: 'Snowy Window' },
  { value: 'bookshelf', label: 'Bookshelf Nook' },
];

const MOOD_OPTIONS: readonly SelectOption[] = [
  { value: 'fireplace', label: 'Warming Up' },
  { value: 'cocoa', label: 'Sipping Cocoa' },
  { value: 'snow', label: 'Snow Watching' },
  { value: 'music', label: 'Listening to Ambience' },
  { value: 'reading', label: 'Quiet Reading' },
];

const SEAT_LABELS: Record<CabinSeat, string> = {
  hearth: 'By the Hearth',
  sofa: 'Velvet Sofa',
  window: 'Snowy Window',
  bookshelf: 'Bookshelf Nook',
};

const MOOD_LABELS: Record<CabinMood, string> = {
  fireplace: 'Warming Up',
  cocoa: 'Sipping Cocoa',
  snow: 'Snow Watching',
  music: 'Listening',
  reading: 'Reading',
};

const REACTION_BUTTONS: ReadonlyArray<{
  key: CabinReactionKey;
  label: string;
}> = [
  { key: 'fire', label: 'Stoke Fire' },
  { key: 'cocoa', label: 'Share Cocoa' },
  { key: 'wave', label: 'Wave Hello' },
  { key: 'snow', label: 'Snow Cheer' },
];

function loadOrCreateSessionToken(): string {
  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{12,64}$/.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(SESSION_STORAGE_KEY, token);
    return token;
  } catch {
    return `cabin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadStoredAlias(): string {
  try {
    const saved = window.localStorage.getItem(ALIAS_STORAGE_KEY);
    if (saved && saved.trim().length > 0) {
      return saved.trim().slice(0, 32);
    }
  } catch {
    // Ignore storage restriction
  }
  const suffix = Math.floor(100 + Math.random() * 900);
  return `Traveler ${suffix}`;
}

function loadStoredSeat(): CabinSeat {
  try {
    const saved = window.localStorage.getItem(SEAT_STORAGE_KEY);
    if (saved === 'hearth' || saved === 'sofa' || saved === 'window' || saved === 'bookshelf') {
      return saved;
    }
  } catch {
    // Ignore
  }
  return 'hearth';
}

function loadStoredMood(): CabinMood {
  try {
    const saved = window.localStorage.getItem(MOOD_STORAGE_KEY);
    if (
      saved === 'fireplace' ||
      saved === 'cocoa' ||
      saved === 'snow' ||
      saved === 'music' ||
      saved === 'reading'
    ) {
      return saved;
    }
  } catch {
    // Ignore
  }
  return 'fireplace';
}

const worldStore = useWorldStore();
const activeTab = ref<'hangout' | 'mixer'>('hangout');

// Soundscape state
const fireLevel = ref(Math.round(props.initialMix.fire * 100));
const windLevel = ref(Math.round(props.initialMix.wind * 100));
const chimesLevel = ref(Math.round(props.initialMix.chimes * 100));

// Hangout lounge state
const sessionToken = ref<string>(loadOrCreateSessionToken());
const displayName = ref<string>(loadStoredAlias());
const seat = ref<CabinSeat>(loadStoredSeat());
const mood = ref<CabinMood>(loadStoredMood());
const guests = ref<CabinGuest[]>([]);
const activeCount = ref<number>(0);
const messages = ref<CabinMessage[]>([]);
const draftMessage = ref<string>('');
const loadingLounge = ref<boolean>(false);
const sendingMessage = ref<boolean>(false);
const reactionBusy = ref<CabinReactionKey | null>(null);
const hearthFlare = ref<boolean>(false);
const loungeError = ref<string | null>(null);
const loungeNotice = ref<string | null>(null);
const savedProfileFlag = ref<boolean>(false);
const reportedIds = ref<Set<string>>(new Set());
const reportTarget = ref<ReportTargetDescriptor | null>(null);
const chatFeedRef = ref<HTMLDivElement | null>(null);

let pollTimer: ReturnType<typeof setInterval> | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let flareTimer: ReturnType<typeof setTimeout> | null = null;
let noticeTimer: ReturnType<typeof setTimeout> | null = null;
let hasJoinedSession = false;

const displayCountLabel = computed(() => {
  const n = Math.max(activeCount.value, guests.value.length);
  if (n <= 1) return '1 visitor by the fire';
  return `${n} visitors by the fire`;
});

const safeDisplayName = computed(() => {
  const trimmed = displayName.value.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 32) : 'Cozy Traveler';
});

function showTransientNotice(text: string): void {
  loungeNotice.value = text;
  if (noticeTimer !== null) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    loungeNotice.value = null;
    noticeTimer = null;
  }, 3200);
}

function triggerHearthFlare(): void {
  hearthFlare.value = true;
  if (flareTimer !== null) clearTimeout(flareTimer);
  flareTimer = setTimeout(() => {
    hearthFlare.value = false;
    flareTimer = null;
  }, 1150);
}

function persistProfileLocally(): void {
  try {
    window.localStorage.setItem(ALIAS_STORAGE_KEY, safeDisplayName.value);
    window.localStorage.setItem(SEAT_STORAGE_KEY, seat.value);
    window.localStorage.setItem(MOOD_STORAGE_KEY, mood.value);
  } catch {
    // Ignore storage issues
  }
}

function scrollChatToBottom(force = false): void {
  const el = chatFeedRef.value;
  if (!el) return;
  const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  if (force || nearBottom) {
    void nextTick(() => {
      if (chatFeedRef.value) {
        chatFeedRef.value.scrollTop = chatFeedRef.value.scrollHeight;
      }
    });
  }
}

async function syncHeartbeat(silent = true): Promise<void> {
  persistProfileLocally();
  try {
    const res = await sendCabinHeartbeat({
      session_token: sessionToken.value,
      display_name: safeDisplayName.value,
      mood: mood.value,
      seat: seat.value,
    });
    activeCount.value = res.active_count;
    hasJoinedSession = true;
    if (!silent) {
      savedProfileFlag.value = true;
      setTimeout(() => {
        savedProfileFlag.value = false;
      }, 1500);
      await refreshLounge(false);
    }
  } catch {
    // Non-blocking: lounge refresh will surface network error if unreachable
  }
}

async function refreshLounge(forceScroll = false): Promise<void> {
  try {
    const prevLastId = messages.value[messages.value.length - 1]?.public_id ?? null;
    const state = await fetchCabinLounge(sessionToken.value);
    guests.value = state.guests;
    activeCount.value = state.active_count;
    messages.value = state.messages;
    loungeError.value = null;

    const nextLastId = state.messages[state.messages.length - 1]?.public_id ?? null;
    if (forceScroll || (nextLastId && nextLastId !== prevLastId)) {
      scrollChatToBottom(forceScroll);
    }
  } catch (err) {
    if (!messages.value.length) {
      loungeError.value =
        err instanceof ApiClientError
          ? err.message
          : 'Could not reach the Cozy Cabin lounge right now. Please try again.';
    }
  }
}

function stopLoungeTimers(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (heartbeatTimer !== null) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

async function enterLounge(): Promise<void> {
  stopLoungeTimers();
  loadingLounge.value = true;
  loungeError.value = null;
  await syncHeartbeat(true);
  await refreshLounge(true);
  loadingLounge.value = false;

  pollTimer = setInterval(() => {
    if (props.open) {
      void refreshLounge(false);
    }
  }, 4000);

  heartbeatTimer = setInterval(() => {
    if (props.open) {
      void syncHeartbeat(true);
    }
  }, 20000);
}

function leaveLoungeQuietly(): void {
  stopLoungeTimers();
  if (!hasJoinedSession) return;
  hasJoinedSession = false;
  void leaveCabinLounge(sessionToken.value).catch(() => {
    // Presence auto-expires after 2 minutes if offline
  });
}

async function onSendChat(): Promise<void> {
  const body = draftMessage.value.trim();
  if (!body || sendingMessage.value) return;

  sendingMessage.value = true;
  loungeError.value = null;
  try {
    const res = await postCabinMessage({
      session_token: sessionToken.value,
      display_name: safeDisplayName.value,
      kind: 'chat',
      body,
    });
    draftMessage.value = '';
    if (res.moderation_status === 'approved') {
      await refreshLounge(true);
    } else {
      showTransientNotice('Your note is being checked before appearing by the fire.');
    }
  } catch (err) {
    loungeError.value =
      err instanceof ApiClientError ? err.message : 'Unable to send your message right now.';
  } finally {
    sendingMessage.value = false;
  }
}

async function onSendReaction(key: CabinReactionKey): Promise<void> {
  if (reactionBusy.value !== null) return;
  reactionBusy.value = key;
  loungeError.value = null;
  triggerHearthFlare();
  emit('cabin-reaction', key);

  try {
    await postCabinMessage({
      session_token: sessionToken.value,
      display_name: safeDisplayName.value,
      kind: 'reaction',
      reaction_key: key,
    });
    await refreshLounge(true);
  } catch (err) {
    loungeError.value =
      err instanceof ApiClientError ? err.message : 'Unable to share that moment right now.';
  } finally {
    reactionBusy.value = null;
  }
}

function openReportModal(msg: CabinMessage): void {
  if (reportedIds.value.has(msg.public_id)) return;
  reportTarget.value = {
    targetType: 'cabin',
    publicId: msg.public_id,
    itemLabel: 'Cabin Message',
    previewText: `${msg.display_name}: ${msg.body}`,
  };
}

function onReportSubmitted(payload: { publicId: string; receipt: ReportReceipt }): void {
  const next = new Set(reportedIds.value);
  next.add(payload.publicId);
  reportedIds.value = next;
  reportTarget.value = null;
  showTransientNotice(payload.receipt.message);
}

function formatMessageTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function pushMix(): void {
  emit('update-mix', {
    fire: fireLevel.value / 100,
    wind: windLevel.value / 100,
    chimes: chimesLevel.value / 100,
  });
}

function toggleAudio(): void {
  worldStore.setAudioEnabled(!worldStore.audioEnabled);
}

function onClose(): void {
  leaveLoungeQuietly();
  emit('close');
}

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape' && props.open && !reportTarget.value) {
    ev.stopPropagation();
    onClose();
  }
}

function onBeforeUnload(): void {
  if (!hasJoinedSession) return;
  hasJoinedSession = false;
  try {
    const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1').replace(/\/+$/, '');
    const payload = new Blob([JSON.stringify({ session_token: sessionToken.value })], {
      type: 'application/json',
    });
    navigator.sendBeacon?.(`${apiBase}/cabin/leave`, payload);
  } catch {
    // Ignore
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      reportTarget.value = null;
      fireLevel.value = Math.round(props.initialMix.fire * 100);
      windLevel.value = Math.round(props.initialMix.wind * 100);
      chimesLevel.value = Math.round(props.initialMix.chimes * 100);
      void enterLounge();
    } else {
      reportTarget.value = null;
      leaveLoungeQuietly();
    }
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('beforeunload', onBeforeUnload);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('beforeunload', onBeforeUnload);
  leaveLoungeQuietly();
  if (flareTimer !== null) clearTimeout(flareTimer);
  if (noticeTimer !== null) clearTimeout(noticeTimer);
});
</script>

<template>
  <div v-if="open" class="hv-dest-backdrop" role="dialog" aria-modal="true" aria-labelledby="cabin-title">
    <article class="hv-dest-sheet">
      <header class="hv-dest-head">
        <div class="hv-dest-brand">
          <span class="hv-dest-icon"><Flame :size="18" aria-hidden="true" /></span>
          <div>
            <span class="hv-dest-kicker">THE COZY CABIN · FIRESIDE HANGOUT &amp; SOUND LOUNGE</span>
            <h2 id="cabin-title" class="hv-dest-title">Gather by the Winter Fireplace</h2>
          </div>
        </div>
        <button type="button" class="hv-dest-close" aria-label="Close Cozy Cabin" @click="onClose">
          <X :size="18" aria-hidden="true" />
        </button>
      </header>

      <!-- Warm Hearth Banner with Live Presence & Quick Sound Toggle -->
      <section
        class="hv-hearth-stage"
        :class="{
          'hv-hearth-stage--calm': worldStore.reducedMotion,
          'hv-hearth-stage--flare': hearthFlare,
        }"
      >
        <div class="hv-flame-glow" aria-hidden="true" />
        <div class="hv-hearth-row">
          <div class="hv-hearth-copy">
            <span class="hv-live-pill">
              <span class="hv-live-dot" aria-hidden="true" />
              <Users :size="14" aria-hidden="true" />
              <span>{{ displayCountLabel }}</span>
            </span>
            <p>
              Pull up a chair, say hello to other village visitors, or mix warm fireplace sounds while
              you hang out.
            </p>
          </div>
          <button
            type="button"
            class="hv-audio-toggle"
            :aria-pressed="worldStore.audioEnabled"
            @click="toggleAudio"
          >
            <Volume2 v-if="worldStore.audioEnabled" :size="16" aria-hidden="true" />
            <VolumeX v-else :size="16" aria-hidden="true" />
            <span>{{ worldStore.audioEnabled ? 'Sound: On' : 'Turn On Fire Sound' }}</span>
          </button>
        </div>
      </section>

      <!-- Tab Switcher -->
      <div class="hv-tab-bar" role="tablist" aria-label="Cozy Cabin areas">
        <button
          type="button"
          role="tab"
          class="hv-tab-btn"
          :class="{ 'hv-tab-btn--active': activeTab === 'hangout' }"
          :aria-selected="activeTab === 'hangout'"
          @click="activeTab = 'hangout'"
        >
          <MessageCircle :size="15" aria-hidden="true" />
          <span>Fireside Hangout</span>
        </button>
        <button
          type="button"
          role="tab"
          class="hv-tab-btn"
          :class="{ 'hv-tab-btn--active': activeTab === 'mixer' }"
          :aria-selected="activeTab === 'mixer'"
          @click="activeTab = 'mixer'"
        >
          <SlidersHorizontal :size="15" aria-hidden="true" />
          <span>Sound Mixer</span>
        </button>
      </div>

      <!-- TAB 1: Live Fireside Hangout -->
      <section v-if="activeTab === 'hangout'" class="hv-hangout-body" aria-label="Fireside hangout lounge">
        <!-- Traveler Seat & Mood Bar -->
        <div class="hv-profile-strip">
          <label class="hv-profile-field">
            <span>Your Name</span>
            <input
              v-model="displayName"
              type="text"
              maxlength="32"
              placeholder="Cozy Traveler"
              class="hv-name-input"
              @blur="syncHeartbeat(false)"
              @keydown.enter.prevent="syncHeartbeat(false)"
            >
          </label>
          <div class="hv-profile-field">
            <span>Seat</span>
            <HvSelect
              :model-value="seat"
              :options="SEAT_OPTIONS"
              compact
              aria-label="Choose your seat in the cabin"
              @update:model-value="
                (v) => {
                  seat = v as CabinSeat;
                  void syncHeartbeat(false);
                }
              "
            />
          </div>
          <div class="hv-profile-field">
            <span>Mood</span>
            <HvSelect
              :model-value="mood"
              :options="MOOD_OPTIONS"
              compact
              aria-label="Choose your cozy mood"
              @update:model-value="
                (v) => {
                  mood = v as CabinMood;
                  void syncHeartbeat(false);
                }
              "
            />
          </div>
          <span v-if="savedProfileFlag" class="hv-saved-pill" role="status">
            <Check :size="13" aria-hidden="true" />
            <span>Updated</span>
          </span>
        </div>

        <!-- Active Guests Roster -->
        <div class="hv-guests-wrap" aria-label="Visitors currently inside the cabin">
          <div v-if="guests.length === 0 && !loadingLounge" class="hv-guests-empty">
            You’re first by the fire — grab a seat and spark up the lounge!
          </div>
          <div v-else class="hv-guest-chips">
            <span
              v-for="(guest, idx) in guests"
              :key="`${guest.display_name}-${idx}`"
              class="hv-guest-chip"
              :class="{ 'hv-guest-chip--self': guest.is_self }"
            >
              <span class="hv-guest-dot" aria-hidden="true" />
              <strong>{{ guest.display_name }}{{ guest.is_self ? ' (You)' : '' }}</strong>
              <span class="hv-guest-meta">{{ SEAT_LABELS[guest.seat] }} · {{ MOOD_LABELS[guest.mood] }}</span>
            </span>
          </div>
        </div>

        <!-- One-Tap Warm Cabin Reactions -->
        <div class="hv-reactions-bar" aria-label="Quick fireside actions">
          <button
            v-for="item in REACTION_BUTTONS"
            :key="item.key"
            type="button"
            class="hv-reaction-btn"
            :disabled="reactionBusy !== null"
            @click="onSendReaction(item.key)"
          >
            <Flame v-if="item.key === 'fire'" :size="14" aria-hidden="true" />
            <Coffee v-else-if="item.key === 'cocoa'" :size="14" aria-hidden="true" />
            <Hand v-else-if="item.key === 'wave'" :size="14" aria-hidden="true" />
            <Snowflake v-else :size="14" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </div>

        <!-- Error / Notice Feedback -->
        <p v-if="loungeError" class="hv-inline-error" role="alert">{{ loungeError }}</p>
        <p v-else-if="loungeNotice" class="hv-inline-notice" role="status">{{ loungeNotice }}</p>

        <!-- Live Fireside Chat Stream -->
        <div ref="chatFeedRef" class="hv-chat-feed" role="log" aria-live="polite" aria-label="Cabin fireside chat">
          <p v-if="loadingLounge && messages.length === 0" class="hv-chat-placeholder">
            Warming up the fireplace chat...
          </p>
          <p v-else-if="messages.length === 0" class="hv-chat-placeholder">
            The hearth is crackling quietly. Say hello or stoke the fire to start the hangout!
          </p>

          <div
            v-for="msg in messages"
            :key="msg.public_id"
            class="hv-chat-item"
            :class="{ 'hv-chat-item--reaction': msg.kind === 'reaction' }"
          >
            <template v-if="msg.kind === 'reaction'">
              <Sparkles :size="14" class="hv-reaction-icon" aria-hidden="true" />
              <span class="hv-reaction-text">
                <strong>{{ msg.display_name }}</strong> {{ msg.body }}
              </span>
              <time class="hv-chat-time">{{ formatMessageTime(msg.created_at) }}</time>
            </template>

            <template v-else>
              <div class="hv-chat-meta">
                <strong>{{ msg.display_name }}</strong>
                <div class="hv-chat-meta-right">
                  <time class="hv-chat-time">{{ formatMessageTime(msg.created_at) }}</time>
                  <button
                    type="button"
                    class="hv-report-btn"
                    :disabled="reportedIds.has(msg.public_id)"
                    :title="reportedIds.has(msg.public_id) ? 'Reported' : 'Report message'"
                    aria-label="Report this chat message"
                    @click="openReportModal(msg)"
                  >
                    <Flag :size="12" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <p class="hv-chat-body">{{ msg.body }}</p>
            </template>
          </div>
        </div>

        <!-- Message Composer -->
        <form class="hv-chat-composer" @submit.prevent="onSendChat">
          <input
            v-model="draftMessage"
            type="text"
            maxlength="240"
            placeholder="Share a warm holiday greeting by the fire..."
            aria-label="Type a message for the Cozy Cabin"
            class="hv-chat-input"
            :disabled="sendingMessage"
          >
          <button
            type="submit"
            class="hv-send-btn"
            :disabled="sendingMessage || draftMessage.trim().length === 0"
          >
            <Send :size="15" aria-hidden="true" />
            <span>{{ sendingMessage ? 'Sending...' : 'Send' }}</span>
          </button>
        </form>
      </section>

      <!-- TAB 2: Three-Channel Soundscape Mixer -->
      <section v-else class="hv-mixer-card" aria-label="Ambient soundscape mixer">
        <p class="hv-mixer-note">
          Sounds stay muted until you turn them on. Adjust each layer to shape your ideal cozy winter cabin.
        </p>

        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Flame :size="16" aria-hidden="true" />
            <span>Fireplace Crackle</span>
          </span>
          <HvRangeSlider
            v-model="fireLevel"
            accent="ember"
            aria-label="Fireplace Crackle volume"
            @input="pushMix"
          />
          <strong>{{ fireLevel }}%</strong>
        </div>

        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Wind :size="16" aria-hidden="true" />
            <span>Winter Pine Wind</span>
          </span>
          <HvRangeSlider
            v-model="windLevel"
            accent="evergreen"
            aria-label="Winter Pine Wind volume"
            @input="pushMix"
          />
          <strong>{{ windLevel }}%</strong>
        </div>

        <div class="hv-slider-row">
          <span class="hv-slider-label">
            <Sparkles :size="16" aria-hidden="true" />
            <span>Soft Evening Chimes</span>
          </span>
          <HvRangeSlider
            v-model="chimesLevel"
            accent="gold"
            aria-label="Soft Evening Chimes volume"
            @input="pushMix"
          />
          <strong>{{ chimesLevel }}%</strong>
        </div>
      </section>

      <div class="hv-cabin-foot">
        <button
          type="button"
          class="hv-outline-btn"
          :aria-pressed="worldStore.reducedMotion"
          @click="worldStore.setReducedMotion(!worldStore.reducedMotion)"
        >
          {{ worldStore.reducedMotion ? 'Gentle Motion: On' : 'Turn On Gentle Motion' }}
        </button>
        <button type="button" class="hv-primary-btn" @click="onClose">
          Back to Village
        </button>
      </div>
    </article>

    <ReportContentModal
      :target="reportTarget"
      @close="reportTarget = null"
      @submitted="onReportSubmitted"
    />
  </div>
</template>

<style scoped>
.hv-dest-backdrop {
  position: absolute;
  inset: 0;
  z-index: 15;
  background: rgba(3, 40, 23, 0.76);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: clamp(0.85rem, 2.5vw, 1.75rem);
  overflow-y: auto;
}

.hv-dest-sheet {
  width: 100%;
  max-width: 780px;
  max-height: min(94%, 760px);
  overflow-y: auto;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  border-radius: var(--hv-radius-lg);
  padding: clamp(1.15rem, 2.8vw, 1.85rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: 1.05rem;
}

.hv-dest-sheet > *,
.hv-hangout-body > * {
  flex-shrink: 0;
}

.hv-dest-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--hv-space-3);
  padding-bottom: 0.75rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-dest-brand {
  display: flex;
  gap: 0.85rem;
}

.hv-dest-icon {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hv-dest-kicker {
  display: block;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.09em;
  color: var(--hv-accent-vermilion);
}

.hv-dest-title {
  margin-top: 0.1rem;
  font-family: var(--hv-font-editorial);
  font-size: clamp(1.45rem, 2.8vw, 2rem);
  font-weight: 400;
  color: var(--hv-brand-green);
}

.hv-dest-close {
  width: 40px;
  height: 40px;
  min-height: 40px;
  border-radius: 50%;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  display: grid;
  place-items: center;
}

.hv-hearth-stage {
  position: relative;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: var(--hv-radius-md);
  background:
    radial-gradient(circle at 20% 75%, rgba(255, 96, 36, 0.36), transparent 56%),
    linear-gradient(145deg, #062517, #0c3322);
  color: var(--hv-ink-on-dark);
  padding: 1rem 1.2rem;
  transition: box-shadow 0.35s ease;
}

.hv-hearth-stage--flare {
  box-shadow: 0 0 0 2px rgba(255, 134, 58, 0.72), 0 12px 32px rgba(255, 96, 36, 0.28);
}

.hv-flame-glow {
  position: absolute;
  left: -30px;
  bottom: -45px;
  width: 190px;
  height: 190px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 134, 58, 0.55), transparent 70%);
  animation: hv-hearth-pulse 3.2s ease-in-out infinite;
  pointer-events: none;
}

.hv-hearth-stage--flare .hv-flame-glow {
  transform: scale(1.28);
  opacity: 1;
}

.hv-hearth-stage--calm .hv-flame-glow {
  animation: none;
}

@keyframes hv-hearth-pulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 0.8;
  }
  50% {
    transform: scale(1.12);
    opacity: 1;
  }
}

.hv-hearth-row {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.85rem;
}

.hv-hearth-copy {
  flex: 1 1 280px;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.hv-hearth-copy p {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-on-dark-muted);
  margin: 0;
}

.hv-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  width: fit-content;
  padding: 0.2rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: var(--hv-text-xs);
  font-weight: 700;
}

.hv-live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.25);
}

.hv-audio-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 40px;
  padding: 0.45rem 1.05rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.hv-tab-bar {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.hv-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 38px;
  padding: 0.4rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-body);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-tab-btn--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

.hv-hangout-body {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
}

.hv-profile-strip {
  display: grid;
  grid-template-columns: minmax(140px, 1.15fr) minmax(135px, 1fr) minmax(145px, 1fr) auto;
  gap: 0.65rem;
  align-items: end;
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: 0.75rem 0.9rem;
}

.hv-profile-field {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  color: var(--hv-brand-green);
}

.hv-name-input {
  min-height: 38px;
  padding: 0.35rem 0.7rem;
  border-radius: 10px;
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
}

.hv-saved-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.3rem 0.65rem;
  border-radius: var(--hv-radius-pill);
  background: #e6f4ec;
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 700;
}

.hv-guests-wrap {
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: 0.65rem 0.85rem;
}

.hv-guests-empty {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-guest-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.hv-guest-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.28rem 0.68rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-primary);
}

.hv-guest-chip--self {
  border-color: var(--hv-brand-green);
  background: #edf7f1;
}

.hv-guest-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--hv-brand-green-mid, #00b865);
  flex-shrink: 0;
}

.hv-guest-meta {
  color: var(--hv-ink-muted);
}

.hv-reactions-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.hv-reaction-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.38rem;
  min-height: 36px;
  padding: 0.35rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
  transition: transform 0.14s ease, border-color 0.14s ease, background-color 0.14s ease;
}

.hv-reaction-btn:hover:not(:disabled) {
  border-color: var(--hv-accent-vermilion);
  background: #fff5f1;
  transform: translateY(-1px);
}

.hv-inline-error {
  margin: 0;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: #fdeceb;
  color: #9e2212;
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-inline-notice {
  margin: 0;
  padding: 0.55rem 0.85rem;
  border-radius: 10px;
  background: #e9f6ef;
  color: var(--hv-brand-green);
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-chat-feed {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: 0.85rem;
  min-height: 175px;
  max-height: 245px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.hv-chat-placeholder {
  margin: auto 0;
  text-align: center;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

.hv-chat-item {
  padding: 0.55rem 0.75rem;
  border-radius: 12px;
  background: var(--hv-bg-cream);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.hv-chat-item--reaction {
  flex-direction: row;
  align-items: center;
  gap: 0.45rem;
  background: #fff7f2;
  border: 1px dashed rgba(255, 67, 16, 0.25);
  font-size: var(--hv-text-xs);
}

.hv-reaction-icon {
  color: var(--hv-accent-vermilion);
  flex-shrink: 0;
}

.hv-reaction-text {
  flex: 1;
  color: var(--hv-ink-body);
}

.hv-chat-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: var(--hv-text-xs);
  color: var(--hv-brand-green);
}

.hv-chat-meta-right {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
}

.hv-chat-time {
  font-family: var(--hv-font-mono);
  font-size: 0.72rem;
  color: var(--hv-ink-muted);
}

.hv-report-btn {
  border: none;
  background: transparent;
  color: var(--hv-ink-muted);
  padding: 0.15rem;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.hv-report-btn:hover:not(:disabled) {
  color: var(--hv-accent-vermilion);
}

.hv-chat-body {
  margin: 0;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
  line-height: 1.45;
  word-break: break-word;
}

.hv-chat-composer {
  display: flex;
  gap: 0.55rem;
  align-items: center;
}

.hv-chat-input {
  flex: 1;
  min-height: 44px;
  padding: 0.55rem 0.95rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-ink);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
}

.hv-send-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 44px;
  padding: 0.55rem 1.2rem;
  border-radius: var(--hv-radius-pill);
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
}

.hv-send-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.hv-mixer-card {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-md);
  padding: var(--hv-space-4);
  display: flex;
  flex-direction: column;
  gap: var(--hv-space-3);
}

.hv-mixer-note {
  margin: 0;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-slider-row {
  display: grid;
  grid-template-columns: 165px 1fr 44px;
  align-items: center;
  gap: var(--hv-space-3);
  font-size: var(--hv-text-sm);
}

.hv-slider-label {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 600;
  color: var(--hv-brand-green);
}

.hv-slider-row strong {
  font-family: var(--hv-font-mono);
  font-size: var(--hv-text-xs);
  text-align: right;
}

.hv-cabin-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--hv-space-2);
  padding-top: 0.25rem;
}

.hv-primary-btn,
.hv-outline-btn {
  min-height: 42px;
  padding: 0.5rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  font-size: var(--hv-text-sm);
  font-weight: 600;
}

.hv-primary-btn {
  border: none;
  background: var(--hv-brand-green);
  color: #ffffff;
}

.hv-outline-btn {
  border: 1px solid var(--hv-border-ink);
  background: transparent;
  color: var(--hv-ink-primary);
}

@media (max-width: 660px) {
  .hv-profile-strip {
    grid-template-columns: 1fr 1fr;
  }

  .hv-profile-strip .hv-profile-field:first-child {
    grid-column: 1 / -1;
  }

  .hv-chat-composer {
    flex-direction: column;
    align-items: stretch;
  }
}

@media (max-width: 560px) {
  .hv-slider-row {
    grid-template-columns: 1fr 44px;
  }

  .hv-slider-label {
    grid-column: 1 / -1;
  }
}
</style>
