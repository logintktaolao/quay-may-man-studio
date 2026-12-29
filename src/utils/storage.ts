import { BUILT_IN_PRESETS, clonePreset } from '../data/presets';
import type { PersistedAppState } from '../types';

const STORAGE_KEY = 'quay_may_man_v1';

export function buildDefaultState(): PersistedAppState {
  const first = clonePreset(BUILT_IN_PRESETS[0]);
  return {
    version: 1,
    settings: {
      soundEnabled: true,
      autoRemoveWinner: true,
      spinDurationSec: 6,
      prizeOrder: 'desc',
      theme: 'office',
      eventTitle: first.eventTitle,
      eventSubtitle: first.eventSubtitle,
      companyLogo: null,
    },
    participants: first.participants,
    prizes: first.prizes,
    selectedPrizeId: first.prizes[0]?.id ?? null,
    history: [],
    presets: BUILT_IN_PRESETS.map(clonePreset),
    activePresetId: first.id,
    mode: 'wheel',
  };
}

export function loadAppState(): PersistedAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildDefaultState();
    const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
    const fallback = buildDefaultState();
    return {
      version: 1,
      settings: { ...fallback.settings, ...(parsed.settings ?? {}) },
      participants: Array.isArray(parsed.participants) ? parsed.participants : fallback.participants,
      prizes: Array.isArray(parsed.prizes) ? parsed.prizes : fallback.prizes,
      selectedPrizeId:
        parsed.selectedPrizeId !== undefined
          ? parsed.selectedPrizeId
          : (parsed.prizes?.[0]?.id ?? fallback.selectedPrizeId),
      history: Array.isArray(parsed.history) ? parsed.history : [],
      presets:
        Array.isArray(parsed.presets) && parsed.presets.length > 0
          ? parsed.presets
          : fallback.presets,
      activePresetId: parsed.activePresetId ?? fallback.activePresetId,
      mode: parsed.mode ?? 'wheel',
    };
  } catch {
    return buildDefaultState();
  }
}

export function saveAppState(state: PersistedAppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully if user uploads huge data
  }
}

/** Resize uploaded logo via offscreen canvas so localStorage never overflows. */
export function resizeLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh logo'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ'));
      img.onload = () => {
        const maxH = 200;
        const maxW = 320;
        let w = img.width;
        let h = img.height;
        const ratio = Math.min(maxW / w, maxH / h, 1);
        w = Math.max(1, Math.round(w * ratio));
        h = Math.max(1, Math.round(h * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
