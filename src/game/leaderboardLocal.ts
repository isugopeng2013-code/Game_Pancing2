import { LeaderboardEntry, PlayerProgress } from '../game/types';

const LEADERBOARD_KEY = 'kp_anglers_legend_leaderboard_v1';
const LOCAL_UID_KEY = 'kp_anglers_legend_local_uid_v1';

export function getOrCreateLocalPlayerId(): string {
  try {
    const existing = localStorage.getItem(LOCAL_UID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) return existing;
    const generated = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(LOCAL_UID_KEY, generated);
    return generated;
  } catch {
    return 'local_angler_default';
  }
}

export function loadLocalLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (e): e is LeaderboardEntry =>
          Boolean(e) &&
          typeof e.uid === 'string' &&
          typeof e.displayName === 'string' &&
          typeof e.score === 'number'
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function upsertLocalLeaderboardEntry(
  progress: PlayerProgress,
  uidOverride?: string
): LeaderboardEntry[] {
  const uid = uidOverride || getOrCreateLocalPlayerId();
  const heaviest = progress.catches.reduce<{ w: number; name: string }>(
    (best, c) => (c.weightKg > best.w ? { w: c.weightKg, name: c.speciesName } : best),
    { w: 0, name: '—' }
  );
  const entry: LeaderboardEntry = {
    uid,
    displayName: progress.playerProfile.name || 'Pemancing',
    avatarData: progress.playerProfile.avatarUrl,
    score: Math.max(0, Math.round(progress.totalScore || 0)),
    totalLanded: Math.max(0, Math.round(progress.totalLanded || 0)),
    heaviestKg: Number(heaviest.w.toFixed(2)),
    bestFishName: heaviest.name,
    updatedAt: Date.now(),
  };

  const list = loadLocalLeaderboard().filter((item) => item.uid !== uid);
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, 50);
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
  return trimmed;
}
