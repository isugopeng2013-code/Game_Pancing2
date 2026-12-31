import { DEFAULT_PROGRESS } from './data';
import { GameSettings, PlayerProgress } from './types';

const PROGRESS_KEY = 'kp_anglers_legend_progress_v1';
const SETTINGS_KEY = 'kp_anglers_legend_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.78,
  musicVolume: 0.45,
  sfxVolume: 0.85,
  muted: false,
  audioDialogMode: 'mixed',
  hapticsEnabled: true,
  cameraDefault: 'third',
  timeOfDay: 'afternoon',
  weather: 'clear',
  visualQuality: 'high',
  showHints: true,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      playerProfile:
        parsed.playerProfile &&
        typeof parsed.playerProfile.name === 'string' &&
        typeof parsed.playerProfile.avatarUrl === 'string'
          ? {
              name: parsed.playerProfile.name.trim() || DEFAULT_PROGRESS.playerProfile.name,
              avatarUrl: parsed.playerProfile.avatarUrl || DEFAULT_PROGRESS.playerProfile.avatarUrl,
              avatarPresetId: parsed.playerProfile.avatarPresetId || DEFAULT_PROGRESS.playerProfile.avatarPresetId,
            }
          : { ...DEFAULT_PROGRESS.playerProfile },
      totalScore:
        typeof parsed.totalScore === 'number' && Number.isFinite(parsed.totalScore)
          ? Math.max(0, Math.round(parsed.totalScore))
          : 0,
      selectedLocationId:
        typeof parsed.selectedLocationId === 'string' && parsed.selectedLocationId.length > 0
          ? parsed.selectedLocationId
          : DEFAULT_PROGRESS.selectedLocationId,
      ownedRodIds: Array.isArray(parsed.ownedRodIds) && parsed.ownedRodIds.length > 0 ? parsed.ownedRodIds : DEFAULT_PROGRESS.ownedRodIds,
      ownedReelIds: Array.isArray(parsed.ownedReelIds) && parsed.ownedReelIds.length > 0 ? parsed.ownedReelIds : DEFAULT_PROGRESS.ownedReelIds,
      ownedLineIds: Array.isArray(parsed.ownedLineIds) && parsed.ownedLineIds.length > 0 ? parsed.ownedLineIds : DEFAULT_PROGRESS.ownedLineIds,
      ownedBaitIds: Array.isArray(parsed.ownedBaitIds) && parsed.ownedBaitIds.length > 0 ? parsed.ownedBaitIds : DEFAULT_PROGRESS.ownedBaitIds,
      catches: Array.isArray(parsed.catches) ? parsed.catches : [],
      bestCatchBySpecies: parsed.bestCatchBySpecies ?? {},
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota failures
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      audioDialogMode:
        parsed.audioDialogMode === 'original_only' || parsed.audioDialogMode === 'mixed'
          ? parsed.audioDialogMode
          : DEFAULT_SETTINGS.audioDialogMode,
      visualQuality:
        parsed.visualQuality === 'low' || parsed.visualQuality === 'medium' || parsed.visualQuality === 'high'
          ? parsed.visualQuality
          : DEFAULT_SETTINGS.visualQuality,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota failures
  }
}

export function clearAllProgress(): PlayerProgress {
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_PROGRESS };
}
