import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  DEFAULT_AVATAR_PRESET,
  MAX_AVATAR_DATA_LENGTH,
  sanitizeDisplayName,
} from '../game/avatars';
import { LeaderboardEntry, PlayerProgress } from '../game/types';
import { firebaseAuth, firebaseDb, isFirebaseConfigured } from './config';
import { handleFirestoreError, OperationType } from './errors';

export const LEADERBOARD_COLLECTION = 'leaderboard';
export const PLAYERS_COLLECTION = 'players';

let connectionTested = false;

/**
 * Verifies Firestore connectivity at boot (required by firebase-integration-rpc).
 * Never throws; logs configuration errors clearly if offline.
 */
export async function testConnection(): Promise<void> {
  if (connectionTested || !isFirebaseConfigured || !firebaseDb) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(firebaseDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Sila semak konfigurasi Firebase anda (klien luar talian).');
    }
  }
}

export function subscribeAuthState(
  callback: (user: User | null) => void
): () => void {
  if (!isFirebaseConfigured || !firebaseAuth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(firebaseAuth, callback);
}

export async function signInWithGoogle(): Promise<User | null> {
  if (!isFirebaseConfigured || !firebaseAuth) return null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(firebaseAuth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  if (!isFirebaseConfigured || !firebaseAuth) return;
  await signOut(firebaseAuth);
}

function normalizeAvatarForCloud(raw: string): string {
  if (
    typeof raw === 'string' &&
    raw.length > 0 &&
    raw.length <= MAX_AVATAR_DATA_LENGTH &&
    (raw.startsWith('data:image/jpeg') ||
      raw.startsWith('data:image/png') ||
      raw.startsWith('data:image/svg+xml') ||
      raw.startsWith('https://') ||
      raw.startsWith('/assets/'))
  ) {
    return raw;
  }
  return DEFAULT_AVATAR_PRESET.url;
}

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export function computeHeaviestCatch(progress: PlayerProgress): {
  weightKg: number;
  fishName: string;
} {
  return progress.catches.reduce<{ weightKg: number; fishName: string }>(
    (best, c) => (c.weightKg > best.weightKg ? { weightKg: c.weightKg, fishName: c.speciesName } : best),
    { weightKg: 0, fishName: '—' }
  );
}

/**
 * Publishes or updates the signed-in player's public leaderboard card (strictly NO PII)
 * and private player progress snapshot inside Firestore.
 */
export async function syncPlayerAndLeaderboard(
  user: User,
  progress: PlayerProgress
): Promise<boolean> {
  if (!isFirebaseConfigured || !firebaseDb || !user.emailVerified) {
    return false;
  }

  const uid = sanitizeUid(user.uid);
  if (!uid) return false;

  const cleanName = sanitizeDisplayName(
    progress.playerProfile.name || user.displayName || 'Pemancing'
  );
  const displayName = cleanName.length >= 2 ? cleanName : 'Pemancing';
  const avatarData = normalizeAvatarForCloud(progress.playerProfile.avatarUrl);
  const heaviest = computeHeaviestCatch(progress);
  const score = Math.min(100000000, Math.max(0, Math.round(progress.totalScore || 0)));
  const totalLanded = Math.min(1000000, Math.max(0, Math.round(progress.totalLanded || 0)));
  const heaviestKg = Math.min(500, Math.max(0, Number(heaviest.weightKg.toFixed(2))));
  const bestFishName = (heaviest.fishName || '—').slice(0, 60);
  const coinsRm = Math.min(100000000, Math.max(0, Math.round(progress.coinsRm || 0)));
  const selectedLocationId = (progress.selectedLocationId || 'sungai_kinta')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);

  const lbPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  const lbPayload = {
    uid,
    displayName,
    avatarData,
    score,
    totalLanded,
    heaviestKg,
    bestFishName,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firebaseDb, LEADERBOARD_COLLECTION, uid), lbPayload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }

  const playerPath = `${PLAYERS_COLLECTION}/${uid}`;
  const playerPayload = {
    uid,
    displayName,
    avatarData,
    totalScore: score,
    coinsRm,
    totalLanded,
    heaviestKg,
    bestFishName,
    selectedLocationId,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(firebaseDb, PLAYERS_COLLECTION, uid), playerPayload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  return true;
}

/**
 * Fetches top leaderboard rows (one-time bounded query to protect Firestore quota).
 */
export async function fetchGlobalLeaderboard(maxRows = 50): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured || !firebaseDb) return [];
  const safeLimit = Math.min(50, Math.max(1, maxRows));
  const path = LEADERBOARD_COLLECTION;
  try {
    const q = query(
      collection(firebaseDb, LEADERBOARD_COLLECTION),
      orderBy('score', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawUpdated = data.updatedAt as Timestamp | number | undefined;
      const updatedMs =
        typeof rawUpdated === 'number'
          ? rawUpdated
          : rawUpdated && typeof rawUpdated.toMillis === 'function'
            ? rawUpdated.toMillis()
            : Date.now();
      return {
        uid: typeof data.uid === 'string' ? data.uid : d.id,
        displayName: typeof data.displayName === 'string' ? data.displayName : 'Pemancing',
        avatarData:
          typeof data.avatarData === 'string' && data.avatarData.length > 0
            ? data.avatarData
            : DEFAULT_AVATAR_PRESET.url,
        score: typeof data.score === 'number' ? data.score : 0,
        totalLanded: typeof data.totalLanded === 'number' ? data.totalLanded : 0,
        heaviestKg: typeof data.heaviestKg === 'number' ? data.heaviestKg : 0,
        bestFishName: typeof data.bestFishName === 'string' ? data.bestFishName : '—',
        updatedAt: updatedMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
