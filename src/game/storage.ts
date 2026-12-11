import { DEFAULT_SETTINGS, GameSettings, QualityTier } from './config';

export const STORAGE_KEY = 'dino_run_save_v1';
export const STORAGE_VERSION = 1;

export interface PersistedData {
  version: number;
  bestScore: number;
  bestTokensPerSec: number;
  bestDistance: number;
  settings: GameSettings;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidQuality(value: unknown): value is QualityTier {
  return value === 'auto' || value === 'low' || value === 'high';
}

export function createDefaultPersistedData(): PersistedData {
  let prefersReduced = false;
  try {
    if (typeof window !== 'undefined' && window.matchMedia) {
      prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
  } catch {
    prefersReduced = false;
  }
  return {
    version: STORAGE_VERSION,
    bestScore: 0,
    bestTokensPerSec: 0,
    bestDistance: 0,
    settings: {
      ...DEFAULT_SETTINGS,
      reducedMotion: prefersReduced,
    },
  };
}

export function loadPersistedData(storage: StorageLike | null = getDefaultStorage()): PersistedData {
  const fallback = createDefaultPersistedData();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fallback;
    const obj = parsed as Record<string, unknown>;
    if (obj.version !== STORAGE_VERSION) return fallback;

    const bestScore =
      typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
        ? Math.floor(obj.bestScore)
        : 0;
    const bestTokensPerSec =
      typeof obj.bestTokensPerSec === 'number' &&
      Number.isFinite(obj.bestTokensPerSec) &&
      obj.bestTokensPerSec >= 0
        ? Math.round(obj.bestTokensPerSec)
        : 0;
    const bestDistance =
      typeof obj.bestDistance === 'number' &&
      Number.isFinite(obj.bestDistance) &&
      obj.bestDistance >= 0
        ? Math.round(obj.bestDistance)
        : 0;

    const rawSettings =
      obj.settings && typeof obj.settings === 'object'
        ? (obj.settings as Record<string, unknown>)
        : {};

    const settings: GameSettings = {
      muted: typeof rawSettings.muted === 'boolean' ? rawSettings.muted : fallback.settings.muted,
      volume:
        typeof rawSettings.volume === 'number' && Number.isFinite(rawSettings.volume)
          ? Math.max(0, Math.min(1, rawSettings.volume))
          : fallback.settings.volume,
      quality: isValidQuality(rawSettings.quality) ? rawSettings.quality : fallback.settings.quality,
      reducedMotion:
        typeof rawSettings.reducedMotion === 'boolean'
          ? rawSettings.reducedMotion
          : fallback.settings.reducedMotion,
      highContrast:
        typeof rawSettings.highContrast === 'boolean'
          ? rawSettings.highContrast
          : fallback.settings.highContrast,
    };

    return {
      version: STORAGE_VERSION,
      bestScore,
      bestTokensPerSec,
      bestDistance,
      settings,
    };
  } catch {
    return fallback;
  }
}

export function savePersistedData(
  data: PersistedData,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    const payload: PersistedData = {
      version: STORAGE_VERSION,
      bestScore: Math.max(0, Math.floor(data.bestScore)),
      bestTokensPerSec: Math.max(0, Math.round(data.bestTokensPerSec)),
      bestDistance: Math.max(0, Math.round(data.bestDistance)),
      settings: {
        muted: Boolean(data.settings.muted),
        volume: Math.max(0, Math.min(1, data.settings.volume)),
        quality: isValidQuality(data.settings.quality) ? data.settings.quality : 'auto',
        reducedMotion: Boolean(data.settings.reducedMotion),
        highContrast: Boolean(data.settings.highContrast),
      },
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
