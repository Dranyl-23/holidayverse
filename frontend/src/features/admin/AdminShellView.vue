<script setup lang="ts">
// Protected HolidayVerse 2026 Editorial & Moderation CMS (Sanctum SPA + RBAC)
import { computed, onMounted, ref } from 'vue';
import {
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Gift,
  Home,
  LayoutDashboard,
  LogOut,
  MailOpen,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from '@lucide/vue';
import { RouterLink } from 'vue-router';
import HvBrandMark from '@/components/ui/HvBrandMark.vue';
import HvSelect, { type SelectOption } from '@/components/ui/HvSelect.vue';
import type { WorldConfig } from '@/contracts';
import type {
  AdminDashboard,
  AdminGift,
  AdminLetter,
  AdminUserProfile,
  AuditLogEntry,
  ModerationQueue,
} from './adminContracts';
import {
  adminLogin,
  adminLogout,
  createAdminGift,
  createAdminLetter,
  decideModerationItem,
  deleteAdminGift,
  fetchAdminDashboard,
  fetchAdminGifts,
  fetchAdminLetters,
  fetchAdminMe,
  fetchAdminWorldSettings,
  fetchAuditLogs,
  fetchModerationQueue,
  resolveModerationReport,
  transitionAdminLetter,
  updateAdminGift,
  updateAdminWorldSettings,
} from './adminService';

type AdminTab = 'overview' | 'letters' | 'gifts' | 'moderation' | 'settings' | 'audit';

const LETTER_CATEGORY_OPTIONS: readonly SelectOption[] = [
  { value: 'for-the-tired', label: 'For the Tired' },
  { value: 'for-the-lonely', label: 'For the Lonely' },
  { value: 'for-the-dreamers', label: 'For the Dreamers' },
  { value: 'for-the-overthinkers', label: 'For the Overthinkers' },
  { value: 'for-the-strong-ones', label: 'For the Strong Ones' },
  { value: 'new-beginnings', label: 'New Beginnings' },
  { value: 'christmas-greetings', label: 'Christmas Greetings' },
  { value: 'love-and-appreciation', label: 'Love and Appreciation' },
];

const LETTER_INITIAL_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'Ready for Review' },
];

const LETTER_FILTER_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: '', label: 'All Statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'in_review', label: 'In Review' },
  { value: 'published', label: 'Published' },
  { value: 'archived', label: 'Archived' },
];

const MOD_TYPE_OPTIONS: readonly SelectOption[] = [
  { value: 'all', label: 'All Types' },
  { value: 'wish', label: 'Wishes' },
  { value: 'kindness_message', label: 'Kindness Square' },
  { value: 'memory', label: 'Public Memories' },
  { value: 'resolution', label: '2027 Resolutions' },
];

const MOD_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected / Hidden' },
];

const DEST_STATUS_OPTIONS: readonly SelectOption[] = [
  { value: 'available', label: 'Available' },
  { value: 'preview', label: 'Preview' },
  { value: 'coming_soon', label: 'Coming Soon' },
];

const bootChecking = ref(true);
const currentUser = ref<AdminUserProfile | null>(null);
const activeTab = ref<AdminTab>('overview');
const globalToast = ref<string | null>(null);
const globalError = ref<string | null>(null);

// Login state
const loginEmail = ref('');
const loginPassword = ref('');
const showLoginPassword = ref(false);
const loginBusy = ref(false);
const loginError = ref<string | null>(null);

// Dashboard
const dashboard = ref<AdminDashboard | null>(null);
const dashboardLoading = ref(false);

// Letters Editorial CMS
const letters = ref<AdminLetter[]>([]);
const lettersLoading = ref(false);
const letterFilterStatus = ref('');
const letterSearch = ref('');
const showNewLetterForm = ref(false);
const newLetter = ref({
  category_slug: 'new-beginnings',
  title: '',
  body: '',
  attribution: 'HolidayVerse Editorial Desk',
  status: 'draft' as 'draft' | 'in_review',
});
const publishTarget = ref<AdminLetter | null>(null);
const publishChecklist = ref({
  tone_checked: false,
  inclusivity_checked: false,
  grammar_checked: false,
  duplication_checked: false,
});
const publishReason = ref('');

// Gifts CMS
const gifts = ref<AdminGift[]>([]);
const giftsLoading = ref(false);
const showNewGiftForm = ref(false);
const newGift = ref({
  category: 'warm-keepsakes',
  title: '',
  description: '',
  payload_type: 'keepsake_note' as 'keepsake_note' | 'holiday_quote' | 'gentle_prompt',
  message: '',
  is_active: true,
  weight: 10,
});

// Moderation Queue
const queue = ref<ModerationQueue>({ items: [], reports: [] });
const queueLoading = ref(false);
const modFilterType = ref('all');
const modFilterStatus = ref('pending');
const moderationReason = ref('');

// World Settings
const worldSettings = ref<WorldConfig | null>(null);
const settingsSaving = ref(false);

// Audit Log
const auditLogs = ref<AuditLogEntry[]>([]);
const auditLoading = ref(false);

const roleLabel = computed(() => {
  const role = currentUser.value?.role;
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'moderator') return 'Moderator';
  if (role === 'editor') return 'Editor';
  return '';
});

const checklistReady = computed(
  () =>
    publishChecklist.value.tone_checked &&
    publishChecklist.value.inclusivity_checked &&
    publishChecklist.value.grammar_checked &&
    publishChecklist.value.duplication_checked,
);

function flashToast(msg: string): void {
  globalError.value = null;
  globalToast.value = msg;
  setTimeout(() => {
    if (globalToast.value === msg) globalToast.value = null;
  }, 4000);
}

function showError(err: unknown, fallback: string): void {
  globalError.value = err instanceof Error ? err.message : fallback;
}

async function checkSession(): Promise<void> {
  bootChecking.value = true;
  try {
    currentUser.value = await fetchAdminMe();
    await loadDashboard();
  } catch {
    currentUser.value = null;
  } finally {
    bootChecking.value = false;
  }
}

async function onSignIn(): Promise<void> {
  loginError.value = null;
  loginBusy.value = true;
  try {
    currentUser.value = await adminLogin(loginEmail.value.trim(), loginPassword.value);
    loginPassword.value = '';
    activeTab.value = 'overview';
    await loadDashboard();
  } catch (err) {
    loginError.value = err instanceof Error ? err.message : 'Unable to sign in right now.';
  } finally {
    loginBusy.value = false;
  }
}

async function onSignOut(): Promise<void> {
  try {
    await adminLogout();
  } finally {
    currentUser.value = null;
    dashboard.value = null;
    letters.value = [];
    gifts.value = [];
    queue.value = { items: [], reports: [] };
    worldSettings.value = null;
    auditLogs.value = [];
  }
}

async function selectTab(tab: AdminTab): Promise<void> {
  activeTab.value = tab;
  globalError.value = null;
  if (tab === 'overview') await loadDashboard();
  if (tab === 'letters') await loadLetters();
  if (tab === 'gifts') await loadGifts();
  if (tab === 'moderation') await loadQueue();
  if (tab === 'settings') await loadSettings();
  if (tab === 'audit') await loadAuditLogs();
}

async function loadDashboard(): Promise<void> {
  dashboardLoading.value = true;
  try {
    dashboard.value = await fetchAdminDashboard();
  } catch (err) {
    showError(err, 'Could not load dashboard counts.');
  } finally {
    dashboardLoading.value = false;
  }
}

async function loadLetters(): Promise<void> {
  lettersLoading.value = true;
  try {
    letters.value = await fetchAdminLetters({
      status: letterFilterStatus.value || undefined,
      search: letterSearch.value.trim() || undefined,
    });
  } catch (err) {
    showError(err, 'Could not load letters.');
  } finally {
    lettersLoading.value = false;
  }
}

async function onCreateLetter(): Promise<void> {
  try {
    await createAdminLetter({
      category_slug: newLetter.value.category_slug,
      title: newLetter.value.title.trim(),
      body: newLetter.value.body.trim(),
      attribution: newLetter.value.attribution.trim() || null,
      status: newLetter.value.status,
    });
    newLetter.value.title = '';
    newLetter.value.body = '';
    showNewLetterForm.value = false;
    flashToast('Letter saved to editorial workflow.');
    await loadLetters();
  } catch (err) {
    showError(err, 'Could not create letter.');
  }
}

function openPublishChecklist(letter: AdminLetter): void {
  publishTarget.value = letter;
  publishChecklist.value = {
    tone_checked: false,
    inclusivity_checked: false,
    grammar_checked: false,
    duplication_checked: false,
  };
  publishReason.value = '';
}

async function confirmPublishLetter(): Promise<void> {
  if (!publishTarget.value) return;
  try {
    await transitionAdminLetter(publishTarget.value.public_id, {
      target_status: 'published',
      reason: publishReason.value.trim() || undefined,
      checklist: { ...publishChecklist.value },
    });
    publishTarget.value = null;
    flashToast('Letter reviewed and published to The Letter House.');
    await loadLetters();
  } catch (err) {
    showError(err, 'Could not publish letter.');
  }
}

async function onSimpleTransition(
  letter: AdminLetter,
  targetStatus: 'draft' | 'in_review' | 'archived',
): Promise<void> {
  try {
    await transitionAdminLetter(letter.public_id, { target_status: targetStatus });
    flashToast(`Letter moved to ${targetStatus.replace('_', ' ')}.`);
    await loadLetters();
  } catch (err) {
    showError(err, 'Could not change letter status.');
  }
}

async function loadGifts(): Promise<void> {
  giftsLoading.value = true;
  try {
    gifts.value = await fetchAdminGifts();
  } catch (err) {
    showError(err, 'Could not load gifts.');
  } finally {
    giftsLoading.value = false;
  }
}

async function onCreateGift(): Promise<void> {
  try {
    await createAdminGift({
      ...newGift.value,
      title: newGift.value.title.trim(),
      description: newGift.value.description.trim(),
      message: newGift.value.message.trim(),
    });
    newGift.value.title = '';
    newGift.value.description = '';
    newGift.value.message = '';
    showNewGiftForm.value = false;
    flashToast('New gift added to the Mystery Gift Workshop.');
    await loadGifts();
  } catch (err) {
    showError(err, 'Could not add gift.');
  }
}

async function onToggleGift(gift: AdminGift): Promise<void> {
  try {
    await updateAdminGift(gift.public_id, { is_active: !gift.is_active });
    flashToast(`"${gift.title}" is now ${!gift.is_active ? 'active' : 'paused'}.`);
    await loadGifts();
  } catch (err) {
    showError(err, 'Could not update gift.');
  }
}

async function onDeleteGift(gift: AdminGift): Promise<void> {
  try {
    await deleteAdminGift(gift.public_id);
    flashToast(`Removed "${gift.title}".`);
    await loadGifts();
  } catch (err) {
    showError(err, 'Could not remove gift.');
  }
}

async function loadQueue(): Promise<void> {
  queueLoading.value = true;
  try {
    queue.value = await fetchModerationQueue(modFilterType.value, modFilterStatus.value);
  } catch (err) {
    showError(err, 'Could not load moderation queue.');
  } finally {
    queueLoading.value = false;
  }
}

async function onModerate(
  type: 'wish' | 'kindness_message' | 'memory' | 'resolution',
  publicId: string,
  decision: 'approve' | 'reject',
): Promise<void> {
  try {
    await decideModerationItem({
      type,
      public_id: publicId,
      decision,
      reason: moderationReason.value.trim() || undefined,
    });
    moderationReason.value = '';
    flashToast(decision === 'approve' ? 'Approved and published to the village.' : 'Hidden from public display.');
    await loadQueue();
    await loadDashboard();
  } catch (err) {
    showError(err, 'Could not save moderation decision.');
  }
}

async function onResolveReport(reportId: number, action: 'keep' | 'hide_content'): Promise<void> {
  try {
    await resolveModerationReport(reportId, action, moderationReason.value.trim() || undefined);
    moderationReason.value = '';
    flashToast(
      action === 'hide_content'
        ? 'Report resolved and content hidden.'
        : 'Report dismissed; content kept visible.',
    );
    await loadQueue();
    await loadDashboard();
  } catch (err) {
    showError(err, 'Could not resolve report.');
  }
}

async function loadSettings(): Promise<void> {
  try {
    worldSettings.value = await fetchAdminWorldSettings();
  } catch (err) {
    showError(err, 'Could not load village settings.');
  }
}

async function onSaveWorldSettings(): Promise<void> {
  if (!worldSettings.value) return;
  settingsSaving.value = true;
  try {
    worldSettings.value = await updateAdminWorldSettings({
      submissions_enabled: worldSettings.value.features.submissions_enabled,
      new_year_target_iso: worldSettings.value.new_year_target_iso,
      destinations: worldSettings.value.destinations.map((d) => ({
        id: d.id,
        status: d.status,
        enabled: d.enabled,
      })),
    });
    flashToast('Village settings saved and recorded in the audit log.');
  } catch (err) {
    showError(err, 'Could not save village settings.');
  } finally {
    settingsSaving.value = false;
  }
}

async function loadAuditLogs(): Promise<void> {
  auditLoading.value = true;
  try {
    auditLogs.value = await fetchAuditLogs();
  } catch (err) {
    showError(err, 'Could not load audit log.');
  } finally {
    auditLoading.value = false;
  }
}

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

onMounted(() => {
  void checkSession();
});
</script>

<template>
  <div class="hv-admin-page">
    <!-- Loading Session Check -->
    <main v-if="bootChecking" class="hv-admin-center">
      <div class="hv-login-card">
        <span class="hv-kicker">HOLIDAYVERSE ADMINISTRATION</span>
        <h1>Checking your session…</h1>
      </div>
    </main>

    <!-- Protected Sign-In Screen -->
    <main v-else-if="!currentUser" class="hv-admin-center">
      <form class="hv-login-card" @submit.prevent="onSignIn">
        <div class="hv-login-brand">
          <HvBrandMark :size="40" />
          <span class="hv-kicker">PROTECTED ADMIN WORKSPACE</span>
        </div>
        <h1>HolidayVerse Administration</h1>
        <p class="hv-login-desc">
          Sign in with your team account to curate letters, manage seasonal gifts, review community
          submissions, and update village settings.
        </p>

        <label class="hv-field">
          <span>Email Address</span>
          <input
            v-model="loginEmail"
            type="email"
            autocomplete="username"
            required
            placeholder="admin@holidayverse.local"
          >
        </label>

        <label class="hv-field">
          <span>Password</span>
          <div class="hv-pw-wrap">
            <input
              v-model="loginPassword"
              :type="showLoginPassword ? 'text' : 'password'"
              autocomplete="current-password"
              required
              minlength="8"
              placeholder="Enter password"
            >
            <button
              type="button"
              class="hv-pw-toggle"
              :aria-label="showLoginPassword ? 'Hide password' : 'Show password'"
              @click="showLoginPassword = !showLoginPassword"
            >
              <EyeOff v-if="showLoginPassword" :size="16" aria-hidden="true" />
              <Eye v-else :size="16" aria-hidden="true" />
            </button>
          </div>
        </label>

        <p v-if="loginError" class="hv-alert hv-alert--error" role="alert">{{ loginError }}</p>

        <button type="submit" class="hv-btn hv-btn--primary" :disabled="loginBusy">
          {{ loginBusy ? 'Signing In…' : 'Sign In to Admin CMS' }}
        </button>

        <RouterLink to="/" class="hv-link-back">
          <Home :size="15" aria-hidden="true" />
          <span>Return to Christmas Village</span>
        </RouterLink>
      </form>
    </main>

    <!-- Authenticated Role-Aware CMS Workspace -->
    <div v-else class="hv-cms-shell">
      <header class="hv-cms-header">
        <div class="hv-cms-brand">
          <HvBrandMark :size="32" />
          <span class="hv-wordmark-serif">HolidayVerse</span>
          <span class="hv-role-pill">{{ roleLabel }}</span>
        </div>

        <div class="hv-cms-user">
          <span class="hv-user-email">{{ currentUser.name }} · {{ currentUser.email }}</span>
          <RouterLink to="/" class="hv-btn hv-btn--ghost">
            <Home :size="15" aria-hidden="true" />
            <span>Public Village</span>
          </RouterLink>
          <button type="button" class="hv-btn hv-btn--outline" @click="onSignOut">
            <LogOut :size="15" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <nav class="hv-cms-tabs" aria-label="Administration sections">
        <button
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'overview' }"
          @click="selectTab('overview')"
        >
          <LayoutDashboard :size="16" aria-hidden="true" />
          <span>Overview</span>
        </button>

        <button
          v-if="currentUser.permissions.editorial"
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'letters' }"
          @click="selectTab('letters')"
        >
          <MailOpen :size="16" aria-hidden="true" />
          <span>Letters CMS</span>
        </button>

        <button
          v-if="currentUser.permissions.editorial"
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'gifts' }"
          @click="selectTab('gifts')"
        >
          <Gift :size="16" aria-hidden="true" />
          <span>Gift Workshop</span>
        </button>

        <button
          v-if="currentUser.permissions.moderation"
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'moderation' }"
          @click="selectTab('moderation')"
        >
          <ShieldAlert :size="16" aria-hidden="true" />
          <span>Moderation Queue</span>
          <span v-if="dashboard?.moderation.total_pending" class="hv-count-pill">
            {{ dashboard.moderation.total_pending }}
          </span>
        </button>

        <button
          v-if="currentUser.permissions.system"
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'settings' }"
          @click="selectTab('settings')"
        >
          <Settings :size="16" aria-hidden="true" />
          <span>Village Settings</span>
        </button>

        <button
          v-if="currentUser.permissions.system"
          type="button"
          class="hv-nav-tab"
          :class="{ 'hv-nav-tab--active': activeTab === 'audit' }"
          @click="selectTab('audit')"
        >
          <ClipboardList :size="16" aria-hidden="true" />
          <span>Audit Log</span>
        </button>
      </nav>

      <main class="hv-cms-main">
        <p v-if="globalToast" class="hv-alert hv-alert--ok" role="status">{{ globalToast }}</p>
        <p v-if="globalError" class="hv-alert hv-alert--error" role="alert">{{ globalError }}</p>

        <!-- TAB 1: OVERVIEW -->
        <section v-if="activeTab === 'overview'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Village Operations Overview</h2>
              <p>Live editorial, moderation, and seasonal activity summary.</p>
            </div>
            <button type="button" class="hv-btn hv-btn--outline" @click="loadDashboard">
              <RefreshCw :size="15" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          <p v-if="dashboardLoading" class="hv-muted">Loading overview…</p>

          <div v-else-if="dashboard" class="hv-stat-grid">
            <article class="hv-stat-card">
              <span>Published Letters</span>
              <strong>{{ dashboard.letters.published }}</strong>
              <small>{{ dashboard.letters.draft }} draft · {{ dashboard.letters.in_review }} in review</small>
            </article>

            <article class="hv-stat-card">
              <span>Active Mystery Gifts</span>
              <strong>{{ dashboard.gifts.active }}</strong>
              <small>{{ dashboard.gifts.total }} total surprises configured</small>
            </article>

            <article class="hv-stat-card hv-stat-card--accent">
              <span>Awaiting Moderation</span>
              <strong>{{ dashboard.moderation.total_pending }}</strong>
              <small>
                {{ dashboard.moderation.pending_wishes }} wishes ·
                {{ dashboard.moderation.pending_kindness }} kindness ·
                {{ dashboard.moderation.open_reports }} reports
              </small>
            </article>

            <article v-if="dashboard.audit_total !== null" class="hv-stat-card">
              <span>Immutable Audit Entries</span>
              <strong>{{ dashboard.audit_total }}</strong>
              <small>Every admin action recorded with timestamp</small>
            </article>
          </div>
        </section>

        <!-- TAB 2: LETTERS EDITORIAL CMS -->
        <section v-else-if="activeTab === 'letters'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Letters You Needed — Editorial CMS</h2>
              <p>Create, review, and publish curated letters using the 4-point editorial checklist.</p>
            </div>
            <button
              type="button"
              class="hv-btn hv-btn--primary"
              @click="showNewLetterForm = !showNewLetterForm"
            >
              <Plus :size="15" aria-hidden="true" />
              <span>{{ showNewLetterForm ? 'Close Form' : 'New Letter' }}</span>
            </button>
          </div>

          <form v-if="showNewLetterForm" class="hv-editor-box" @submit.prevent="onCreateLetter">
            <div class="hv-form-row">
              <div class="hv-field">
                <span>Theme Category</span>
                <HvSelect
                  v-model="newLetter.category_slug"
                  :options="LETTER_CATEGORY_OPTIONS"
                  aria-label="Theme Category"
                />
              </div>
              <div class="hv-field">
                <span>Initial Status</span>
                <HvSelect
                  v-model="newLetter.status"
                  :options="LETTER_INITIAL_STATUS_OPTIONS"
                  aria-label="Initial Status"
                />
              </div>
            </div>

            <label class="hv-field">
              <span>Letter Title</span>
              <input v-model="newLetter.title" type="text" required minlength="3" maxlength="160">
            </label>

            <label class="hv-field">
              <span>Letter Body</span>
              <textarea v-model="newLetter.body" rows="5" required minlength="20" maxlength="5000" />
            </label>

            <label class="hv-field">
              <span>Attribution (Optional)</span>
              <input v-model="newLetter.attribution" type="text" maxlength="120">
            </label>

            <button type="submit" class="hv-btn hv-btn--primary">Save Draft Letter</button>
          </form>

          <!-- Editorial Publish Checklist Modal -->
          <div v-if="publishTarget" class="hv-checklist-card">
            <h3>Editorial Review Checklist — “{{ publishTarget.title }}”</h3>
            <p>Confirm all four quality checks before publishing this letter to The Letter House:</p>

            <label class="hv-check-item">
              <input v-model="publishChecklist.tone_checked" type="checkbox">
              <span>Warm, sincere, and non-clinical emotional tone</span>
            </label>
            <label class="hv-check-item">
              <input v-model="publishChecklist.inclusivity_checked" type="checkbox">
              <span>Inclusive and welcoming for all holiday visitors</span>
            </label>
            <label class="hv-check-item">
              <input v-model="publishChecklist.grammar_checked" type="checkbox">
              <span>Grammar, clarity, and paragraph pacing verified</span>
            </label>
            <label class="hv-check-item">
              <input v-model="publishChecklist.duplication_checked" type="checkbox">
              <span>Checked for duplication across the letter catalog</span>
            </label>

            <input
              v-model="publishReason"
              type="text"
              placeholder="Optional editorial note for the audit log"
              aria-label="Editorial review note"
            >

            <div class="hv-inline-actions">
              <button
                type="button"
                class="hv-btn hv-btn--primary"
                :disabled="!checklistReady"
                @click="confirmPublishLetter"
              >
                <Check :size="15" aria-hidden="true" />
                <span>Confirm &amp; Publish</span>
              </button>
              <button type="button" class="hv-btn hv-btn--outline" @click="publishTarget = null">
                Cancel
              </button>
            </div>
          </div>

          <div class="hv-filter-bar">
            <HvSelect
              v-model="letterFilterStatus"
              :options="LETTER_FILTER_STATUS_OPTIONS"
              aria-label="Filter letters by status"
              compact
              @change="loadLetters"
            />
            <input
              v-model="letterSearch"
              type="search"
              placeholder="Search titles or text…"
              @keyup.enter="loadLetters"
            >
            <button type="button" class="hv-btn hv-btn--outline" @click="loadLetters">Filter</button>
          </div>

          <p v-if="lettersLoading" class="hv-muted">Loading letters…</p>

          <ul v-else class="hv-record-list">
            <li v-for="item in letters" :key="item.public_id" class="hv-record-card">
              <div class="hv-record-top">
                <div>
                  <span class="hv-tag">{{ item.category.name }}</span>
                  <span class="hv-status-tag" :class="`hv-status-tag--${item.status}`">
                    {{ item.status.replace('_', ' ') }}
                  </span>
                </div>
                <small>{{ formatDate(item.updated_at) }}</small>
              </div>
              <h3>{{ item.title }}</h3>
              <p class="hv-record-body">{{ item.body }}</p>
              <div class="hv-inline-actions">
                <button
                  v-if="item.status !== 'published'"
                  type="button"
                  class="hv-mini-btn hv-mini-btn--green"
                  @click="openPublishChecklist(item)"
                >
                  Review &amp; Publish
                </button>
                <button
                  v-if="item.status === 'draft'"
                  type="button"
                  class="hv-mini-btn"
                  @click="onSimpleTransition(item, 'in_review')"
                >
                  Send to Review
                </button>
                <button
                  v-if="item.status !== 'archived'"
                  type="button"
                  class="hv-mini-btn"
                  @click="onSimpleTransition(item, 'archived')"
                >
                  Archive
                </button>
              </div>
            </li>
          </ul>
        </section>

        <!-- TAB 3: GIFTS CMS -->
        <section v-else-if="activeTab === 'gifts'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Mystery Gift Workshop</h2>
              <p>Curate seasonal surprises, toggle availability, and adjust draw weights.</p>
            </div>
            <button
              type="button"
              class="hv-btn hv-btn--primary"
              @click="showNewGiftForm = !showNewGiftForm"
            >
              <Plus :size="15" aria-hidden="true" />
              <span>{{ showNewGiftForm ? 'Close Form' : 'Add Surprise' }}</span>
            </button>
          </div>

          <form v-if="showNewGiftForm" class="hv-editor-box" @submit.prevent="onCreateGift">
            <div class="hv-form-row">
              <label class="hv-field">
                <span>Category Slug</span>
                <input v-model="newGift.category" type="text" required pattern="[a-z0-9-]+">
              </label>
              <label class="hv-field">
                <span>Weight (1–100)</span>
                <input v-model.number="newGift.weight" type="number" min="1" max="100" required>
              </label>
            </div>
            <label class="hv-field">
              <span>Gift Title</span>
              <input v-model="newGift.title" type="text" required minlength="3" maxlength="140">
            </label>
            <label class="hv-field">
              <span>Short Description</span>
              <input v-model="newGift.description" type="text" required minlength="8" maxlength="600">
            </label>
            <label class="hv-field">
              <span>Keepsake Message</span>
              <textarea v-model="newGift.message" rows="3" required minlength="4" maxlength="600" />
            </label>
            <button type="submit" class="hv-btn hv-btn--primary">Create Mystery Gift</button>
          </form>

          <p v-if="giftsLoading" class="hv-muted">Loading gifts…</p>

          <ul v-else class="hv-record-list">
            <li v-for="gift in gifts" :key="gift.public_id" class="hv-record-card">
              <div class="hv-record-top">
                <div>
                  <span class="hv-tag">{{ gift.category }}</span>
                  <span
                    class="hv-status-tag"
                    :class="gift.is_active ? 'hv-status-tag--published' : 'hv-status-tag--archived'"
                  >
                    {{ gift.is_active ? 'Active' : 'Paused' }}
                  </span>
                </div>
                <small>Weight {{ gift.weight }}</small>
              </div>
              <h3>{{ gift.title }}</h3>
              <p class="hv-record-body">{{ gift.description }}</p>
              <div class="hv-inline-actions">
                <button type="button" class="hv-mini-btn" @click="onToggleGift(gift)">
                  {{ gift.is_active ? 'Pause Gift' : 'Activate Gift' }}
                </button>
                <button type="button" class="hv-mini-btn hv-mini-btn--danger" @click="onDeleteGift(gift)">
                  <Trash2 :size="13" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>
            </li>
          </ul>
        </section>

        <!-- TAB 4: UNIFIED MODERATION QUEUE -->
        <section v-else-if="activeTab === 'moderation'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Community Moderation Queue</h2>
              <p>
                Review public wishes, kindness notes, memories, resolutions, and community reports.
                Private wishes and private time capsules are strictly excluded.
              </p>
            </div>
            <button type="button" class="hv-btn hv-btn--outline" @click="loadQueue">
              <RefreshCw :size="15" aria-hidden="true" />
              <span>Refresh Queue</span>
            </button>
          </div>

          <div class="hv-filter-bar">
            <HvSelect
              v-model="modFilterType"
              :options="MOD_TYPE_OPTIONS"
              aria-label="Filter moderation queue by content type"
              compact
              @change="loadQueue"
            />
            <HvSelect
              v-model="modFilterStatus"
              :options="MOD_STATUS_OPTIONS"
              aria-label="Filter moderation queue by status"
              compact
              @change="loadQueue"
            />
            <input
              v-model="moderationReason"
              type="text"
              placeholder="Optional decision note for audit log…"
            >
          </div>

          <p v-if="queueLoading" class="hv-muted">Loading queue…</p>

          <template v-else>
            <!-- Open Community Reports -->
            <div v-if="queue.reports.length" class="hv-sub-block">
              <h3>Open Community Reports ({{ queue.reports.length }})</h3>
              <ul class="hv-record-list">
                <li v-for="rep in queue.reports" :key="rep.report_id" class="hv-record-card hv-record-card--warn">
                  <div class="hv-record-top">
                    <span class="hv-tag">Report · {{ rep.reportable_type }} · {{ rep.reason ?? 'other' }}</span>
                    <small>{{ formatDate(rep.created_at) }}</small>
                  </div>
                  <p class="hv-record-body">“{{ rep.target_excerpt }}”</p>
                  <p v-if="rep.details" class="hv-muted">Reporter note: {{ rep.details }}</p>
                  <div class="hv-inline-actions">
                    <button
                      type="button"
                      class="hv-mini-btn hv-mini-btn--danger"
                      @click="onResolveReport(rep.report_id, 'hide_content')"
                    >
                      Hide Content &amp; Resolve
                    </button>
                    <button
                      type="button"
                      class="hv-mini-btn"
                      @click="onResolveReport(rep.report_id, 'keep')"
                    >
                      Dismiss Report &amp; Keep
                    </button>
                  </div>
                </li>
              </ul>
            </div>

            <!-- Public UGC Submissions -->
            <div class="hv-sub-block">
              <h3>Submissions ({{ queue.items.length }})</h3>
              <p v-if="queue.items.length === 0" class="hv-muted">
                No items matching this filter right now.
              </p>
              <ul v-else class="hv-record-list">
                <li v-for="item in queue.items" :key="`${item.item_type}-${item.public_id}`" class="hv-record-card">
                  <div class="hv-record-top">
                    <div>
                      <span class="hv-tag">{{ item.item_type.replace('_', ' ') }}</span>
                      <span v-if="item.report_count > 0" class="hv-status-tag hv-status-tag--archived">
                        {{ item.report_count }} reports
                      </span>
                    </div>
                    <small>{{ formatDate(item.created_at) }}</small>
                  </div>
                  <h3 v-if="item.title">{{ item.title }}</h3>
                  <p class="hv-record-body">{{ item.content }}</p>
                  <small v-if="item.display_alias" class="hv-muted">— {{ item.display_alias }}</small>
                  <div class="hv-inline-actions">
                    <button
                      v-if="item.moderation_status !== 'approved'"
                      type="button"
                      class="hv-mini-btn hv-mini-btn--green"
                      @click="onModerate(item.item_type, item.public_id, 'approve')"
                    >
                      Approve
                    </button>
                    <button
                      v-if="item.moderation_status !== 'rejected'"
                      type="button"
                      class="hv-mini-btn hv-mini-btn--danger"
                      @click="onModerate(item.item_type, item.public_id, 'reject')"
                    >
                      Reject / Hide
                    </button>
                  </div>
                </li>
              </ul>
            </div>
          </template>
        </section>

        <!-- TAB 5: VILLAGE WORLD SETTINGS (SUPER ADMIN ONLY) -->
        <section v-else-if="activeTab === 'settings'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Village World Settings</h2>
              <p>Control destination availability and public submission switches globally.</p>
            </div>
          </div>

          <form v-if="worldSettings" class="hv-settings-form" @submit.prevent="onSaveWorldSettings">
            <label class="hv-switch-card">
              <div>
                <strong>Allow Public Visitor Submissions</strong>
                <small>Controls Wishes, Kindness Square, Public Memories, and 2027 Resolutions.</small>
              </div>
              <input
                v-model="worldSettings.features.submissions_enabled"
                type="checkbox"
                class="hv-switch"
              >
            </label>

            <label class="hv-field">
              <span>New Year Countdown Target (ISO 8601, Asia/Manila)</span>
              <input v-model="worldSettings.new_year_target_iso" type="text" required>
            </label>

            <ul class="hv-dest-settings">
              <li v-for="dest in worldSettings.destinations" :key="dest.id" class="hv-dest-row">
                <div>
                  <strong>{{ dest.name }}</strong>
                  <small>{{ dest.id }}</small>
                </div>
                <HvSelect
                  v-model="dest.status"
                  :options="DEST_STATUS_OPTIONS"
                  :aria-label="`Status for ${dest.name}`"
                  compact
                />
              </li>
            </ul>

            <button type="submit" class="hv-btn hv-btn--primary" :disabled="settingsSaving">
              <ShieldCheck :size="16" aria-hidden="true" />
              <span>{{ settingsSaving ? 'Saving…' : 'Save Village Settings' }}</span>
            </button>
          </form>
        </section>

        <!-- TAB 6: IMMUTABLE AUDIT LOG (SUPER ADMIN ONLY) -->
        <section v-else-if="activeTab === 'audit'" class="hv-panel">
          <div class="hv-panel-head">
            <div>
              <h2>Immutable Audit Log</h2>
              <p>Append-only record of administrative sign-ins, editorial actions, moderation, and configuration updates.</p>
            </div>
            <button type="button" class="hv-btn hv-btn--outline" @click="loadAuditLogs">
              <RefreshCw :size="15" aria-hidden="true" />
              <span>Refresh</span>
            </button>
          </div>

          <p v-if="auditLoading" class="hv-muted">Loading audit records…</p>

          <div v-else class="hv-table-wrap">
            <table class="hv-audit-table">
              <thead>
                <tr>
                  <th>Time (PH)</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="entry in auditLogs" :key="entry.public_id">
                  <td>{{ formatDate(entry.created_at) }}</td>
                  <td>{{ entry.actor_email }}</td>
                  <td><span class="hv-tag">{{ entry.actor_role }}</span></td>
                  <td><code>{{ entry.action }}</code></td>
                  <td><code>{{ entry.target_type }} {{ entry.target_public_id?.slice(-8) ?? '' }}</code></td>
                  <td>{{ entry.reason ?? '—' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<style scoped>
.hv-admin-page {
  min-height: 100dvh;
  background: var(--hv-bg-cream);
  color: var(--hv-ink-body);
}

.hv-admin-center {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: clamp(1.25rem, 4vw, 2.5rem);
  background: linear-gradient(150deg, var(--hv-bg-emerald-deep) 0%, var(--hv-bg-emerald-mid) 100%);
}

.hv-login-card {
  width: 100%;
  max-width: 460px;
  background: var(--hv-bg-cream);
  border-radius: var(--hv-radius-lg);
  padding: clamp(1.75rem, 4vw, 2.5rem);
  box-shadow: var(--hv-shadow-elevated);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.hv-login-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.hv-kicker {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--hv-accent-vermilion);
}

.hv-login-card h1 {
  font-size: 1.85rem;
  color: var(--hv-brand-green);
}

.hv-login-desc {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
}

.hv-link-back {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  color: var(--hv-brand-green);
  margin-top: 0.25rem;
}

/* Workspace Shell */
.hv-cms-shell {
  max-width: 1180px;
  margin: 0 auto;
  padding: clamp(0.85rem, 2.5vw, 1.25rem) clamp(0.85rem, 3vw, 1.5rem)
    max(3rem, env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.hv-cms-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.4rem;
  border-radius: var(--hv-radius-lg);
  background: var(--hv-bg-emerald-deep);
  color: var(--hv-ink-on-dark);
}

.hv-cms-brand {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.hv-wordmark-serif {
  font-family: var(--hv-font-editorial);
  font-size: 1.75rem;
  color: var(--hv-bg-cream);
}

.hv-role-pill {
  padding: 0.2rem 0.7rem;
  border-radius: var(--hv-radius-pill);
  background: rgba(0, 184, 101, 0.22);
  color: var(--hv-brand-emerald-bright);
  font-size: var(--hv-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.hv-cms-user {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.hv-user-email {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-on-dark-muted);
}

.hv-cms-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.hv-nav-tab {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 42px;
  padding: 0.45rem 1rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.hv-nav-tab--active {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-count-pill {
  padding: 0.1rem 0.5rem;
  border-radius: var(--hv-radius-pill);
  background: var(--hv-accent-vermilion);
  color: #ffffff;
  font-size: 0.72rem;
  font-weight: 700;
}

.hv-panel {
  background: var(--hv-bg-white);
  border: 1px solid var(--hv-border-light);
  border-radius: var(--hv-radius-lg);
  padding: clamp(1.25rem, 3vw, 2rem);
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.hv-panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-panel-head > div {
  flex: 1 1 320px;
}

.hv-panel-head h2 {
  font-size: 1.5rem;
  color: var(--hv-brand-green);
}

.hv-panel-head p {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
  margin-top: 0.2rem;
}

.hv-stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
  gap: 1rem;
}

.hv-stat-card {
  padding: 1.25rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.hv-stat-card--accent {
  border-color: rgba(255, 67, 16, 0.35);
  background: #fff7f4;
}

.hv-stat-card span {
  font-size: var(--hv-text-xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-ink-muted);
}

.hv-stat-card strong {
  font-family: var(--hv-font-display);
  font-size: 2.15rem;
  color: var(--hv-brand-green);
}

.hv-stat-card small {
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-body);
}

/* Forms & Buttons */
.hv-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: var(--hv-text-xs);
  font-weight: 700;
  color: var(--hv-ink-primary);
}

.hv-field input,
.hv-field textarea,
.hv-filter-bar input,
.hv-checklist-card input[type='text'] {
  padding: 0.6rem 0.85rem;
  border-radius: var(--hv-radius-sm);
  border: 1.5px solid var(--hv-border-light);
  background: var(--hv-bg-cream);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-sm);
  font-weight: 400;
}

.hv-pw-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.hv-pw-wrap input {
  width: 100%;
  padding-right: 2.75rem;
}

.hv-pw-toggle {
  position: absolute;
  right: 0.45rem;
  width: 34px;
  height: 34px;
  min-height: 34px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--hv-ink-muted);
  display: grid;
  place-items: center;
}

.hv-pw-toggle:hover {
  background: rgba(0, 96, 52, 0.08);
  color: var(--hv-brand-green);
}

.hv-switch-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.9rem 1.1rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-cream);
  border: 1.5px solid var(--hv-border-light);
  cursor: pointer;
}

.hv-switch-card strong {
  display: block;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
}

.hv-switch-card small {
  display: block;
  font-size: var(--hv-text-xs);
  color: var(--hv-ink-muted);
}

.hv-form-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 0.85rem;
}

.hv-editor-box,
.hv-checklist-card {
  padding: 1.25rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.hv-checklist-card {
  border-color: var(--hv-brand-green);
}

.hv-check-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-primary);
  cursor: pointer;
}

.hv-filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.hv-filter-bar input {
  flex: 1 1 220px;
}

.hv-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 42px;
  padding: 0.5rem 1.15rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid transparent;
  font-size: var(--hv-text-sm);
  font-weight: 600;
  white-space: nowrap;
  text-decoration: none;
}

.hv-btn:hover {
  text-decoration: none;
}

.hv-btn--primary {
  background: var(--hv-brand-green);
  color: var(--hv-ink-on-brand);
}

.hv-btn--primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.hv-btn--outline {
  background: transparent;
  border-color: var(--hv-border-light);
  color: inherit;
}

.hv-btn--ghost {
  background: rgba(255, 255, 255, 0.1);
  color: var(--hv-ink-on-dark);
}

/* Records */
.hv-record-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.hv-record-card {
  padding: 1.1rem 1.25rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hv-record-card--warn {
  border-color: rgba(255, 67, 16, 0.45);
  background: #fff7f4;
}

.hv-record-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.hv-record-card h3 {
  font-size: 1.08rem;
  color: var(--hv-brand-green);
}

.hv-record-body {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-body);
  white-space: pre-line;
}

.hv-tag,
.hv-status-tag {
  display: inline-block;
  padding: 0.15rem 0.6rem;
  border-radius: var(--hv-radius-pill);
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-right: 0.35rem;
}

.hv-tag {
  background: var(--hv-surface-cream-pill);
  color: var(--hv-brand-green);
}

.hv-status-tag--published {
  background: rgba(0, 184, 101, 0.16);
  color: var(--hv-brand-green);
}

.hv-status-tag--draft,
.hv-status-tag--in_review {
  background: rgba(213, 168, 88, 0.22);
  color: #7c5209;
}

.hv-status-tag--archived {
  background: rgba(180, 48, 22, 0.14);
  color: #9e2208;
}

.hv-inline-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.hv-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  min-height: 34px;
  padding: 0.25rem 0.85rem;
  border-radius: var(--hv-radius-pill);
  border: 1px solid var(--hv-border-light);
  background: var(--hv-bg-white);
  color: var(--hv-ink-primary);
  font-size: var(--hv-text-xs);
  font-weight: 600;
}

.hv-mini-btn--green {
  background: var(--hv-brand-green);
  border-color: var(--hv-brand-green);
  color: #ffffff;
}

.hv-mini-btn--danger {
  border-color: rgba(196, 39, 0, 0.35);
  color: #b52400;
}

.hv-sub-block {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.hv-settings-form {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.hv-dest-settings {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.hv-dest-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border-radius: var(--hv-radius-md);
  background: var(--hv-bg-cream);
  border: 1px solid var(--hv-border-light);
}

.hv-dest-row strong {
  display: block;
  color: var(--hv-ink-primary);
}

.hv-dest-row small {
  color: var(--hv-ink-muted);
  font-size: var(--hv-text-xs);
}

/* Audit Log Table */
.hv-table-wrap {
  overflow-x: auto;
}

.hv-audit-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--hv-text-xs);
}

.hv-audit-table th,
.hv-audit-table td {
  padding: 0.7rem 0.85rem;
  text-align: left;
  border-bottom: 1px solid var(--hv-border-light);
}

.hv-audit-table th {
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--hv-ink-muted);
}

.hv-alert {
  padding: 0.75rem 1rem;
  border-radius: var(--hv-radius-md);
  font-size: var(--hv-text-sm);
  font-weight: 500;
}

.hv-alert--ok {
  background: rgba(0, 184, 101, 0.14);
  color: var(--hv-brand-green);
}

.hv-alert--error {
  background: rgba(196, 39, 0, 0.1);
  color: #a62000;
}

.hv-muted {
  font-size: var(--hv-text-sm);
  color: var(--hv-ink-muted);
}

@media (max-width: 640px) {
  .hv-cms-header {
    padding: 0.9rem 1rem;
    gap: 0.75rem;
  }

  .hv-wordmark-serif {
    font-size: 1.4rem;
  }

  .hv-cms-user {
    width: 100%;
    justify-content: space-between;
  }

  .hv-user-email {
    width: 100%;
  }

  .hv-cms-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 0.25rem;
    -webkit-overflow-scrolling: touch;
  }

  .hv-dest-row {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
