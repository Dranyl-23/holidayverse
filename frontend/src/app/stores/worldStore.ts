import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  AvatarOutfitThemeSchema,
  QualityPresetSchema,
  type AvatarOutfitTheme,
  type DestinationId,
  type HealthStatus,
  type QualityPreset,
  type WorldConfig,
} from '@/contracts';
import { ApiClientError } from '@/services/apiClient';
import { fetchApiHealth, fetchWorldConfig } from '@/services/worldService';
import {
  probeWebGLCapabilities,
  type WebGLCapabilityReport,
} from '@/world/core/webglCapabilities';

const QUALITY_STORAGE_KEY = 'hv2026_quality_preset';
const AUDIO_STORAGE_KEY = 'hv2026_audio_enabled';
const REDUCED_MOTION_STORAGE_KEY = 'hv2026_reduced_motion';
const AVATAR_OUTFIT_STORAGE_KEY = 'hv2026_avatar_outfit_v1';

function readStoredOutfit(): AvatarOutfitTheme {
  try {
    const raw = window.localStorage.getItem(AVATAR_OUTFIT_STORAGE_KEY);
    const parsed = AvatarOutfitThemeSchema.safeParse(raw);
    return parsed.success ? parsed.data : 'evergreen';
  } catch {
    return 'evergreen';
  }
}

function readStoredQuality(fallback: QualityPreset): QualityPreset {
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    const parsed = QualityPresetSchema.safeParse(raw);
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

function readStoredBoolean(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return fallback;
  } catch {
    return fallback;
  }
}

export const useWorldStore = defineStore('world', () => {
  const webgl = ref<WebGLCapabilityReport>({
    supported: false,
    version: 'none',
    renderer: null,
    maxTextureSize: 0,
    recommendedPreset: 'low',
  });

  const qualityPreset = ref<QualityPreset>('medium');
  // Audio is strictly opt-in and never autoplays on initial page load
  const audioEnabled = ref<boolean>(false);
  const reducedMotion = ref<boolean>(false);
  const avatarOutfit = ref<AvatarOutfitTheme>('evergreen');
  const prefer2DFallback = ref<boolean>(false);
  const focusedLandmark = ref<DestinationId>('christmas-village');

  const config = ref<WorldConfig | null>(null);
  const health = ref<HealthStatus | null>(null);
  const loading = ref<boolean>(false);
  const errorMessage = ref<string | null>(null);

  const isFallback2DMode = computed(() => !webgl.value.supported || prefer2DFallback.value);

  function initializePreferences(): void {
    const report = probeWebGLCapabilities();
    webgl.value = report;

    const systemPrefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    qualityPreset.value = readStoredQuality(report.recommendedPreset);
    audioEnabled.value = readStoredBoolean(AUDIO_STORAGE_KEY, false);
    reducedMotion.value = readStoredBoolean(REDUCED_MOTION_STORAGE_KEY, systemPrefersReduced);
    avatarOutfit.value = readStoredOutfit();
  }

  function setAvatarOutfit(theme: AvatarOutfitTheme): void {
    avatarOutfit.value = theme;
    try {
      window.localStorage.setItem(AVATAR_OUTFIT_STORAGE_KEY, theme);
    } catch {
      // Ignore storage failures
    }
  }

  function setQualityPreset(preset: QualityPreset): void {
    qualityPreset.value = preset;
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, preset);
    } catch {
      // Ignore storage quota or private-mode failures
    }
  }

  function setAudioEnabled(enabled: boolean): void {
    audioEnabled.value = enabled;
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage failures
    }
  }

  function setReducedMotion(enabled: boolean): void {
    reducedMotion.value = enabled;
    try {
      window.localStorage.setItem(REDUCED_MOTION_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage failures
    }
  }

  function setPrefer2DFallback(enabled: boolean): void {
    prefer2DFallback.value = enabled;
  }

  function setFocusedLandmark(id: DestinationId): void {
    focusedLandmark.value = id;
  }

  async function loadWorldBootstrap(signal?: AbortSignal): Promise<void> {
    loading.value = true;
    errorMessage.value = null;

    try {
      const [worldCfg, apiHealth] = await Promise.all([
        fetchWorldConfig(signal),
        fetchApiHealth(signal),
      ]);
      config.value = worldCfg;
      health.value = apiHealth;
    } catch (err) {
      if (err instanceof ApiClientError) {
        errorMessage.value = `${err.message} (${err.code})`;
      } else {
        errorMessage.value = 'Unable to reach the HolidayVerse server right now.';
      }
    } finally {
      loading.value = false;
    }
  }

  return {
    webgl,
    qualityPreset,
    audioEnabled,
    reducedMotion,
    avatarOutfit,
    prefer2DFallback,
    focusedLandmark,
    config,
    health,
    loading,
    errorMessage,
    isFallback2DMode,
    initializePreferences,
    setQualityPreset,
    setAudioEnabled,
    setReducedMotion,
    setAvatarOutfit,
    setPrefer2DFallback,
    setFocusedLandmark,
    loadWorldBootstrap,
  };
});
