import React, { useCallback, useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import { Cloud, HardDrive, LogIn, Medal, RefreshCw, Trophy, X } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';
import { fetchGlobalLeaderboard } from '../firebase/service';
import {
  getOrCreateLocalPlayerId,
  loadLocalLeaderboard,
  upsertLocalLeaderboardEntry,
} from '../game/leaderboardLocal';
import { LeaderboardEntry, PlayerProgress } from '../game/types';

interface LeaderboardModalProps {
  progress: PlayerProgress;
  authUser: User | null;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onOpenProfile: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  progress,
  authUser,
  onClose,
  onSignIn,
  onOpenProfile,
}) => {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [source, setSource] = useState<'cloud' | 'local'>('local');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const localUid = getOrCreateLocalPlayerId();
  const activeUid = authUser?.uid || localUid;

  const loadBoard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    // Keep local leaderboard fresh with current player's latest score & avatar
    const localList = upsertLocalLeaderboardEntry(progress, activeUid);

    if (isFirebaseConfigured) {
      try {
        const cloudList = await fetchGlobalLeaderboard(50);
        if (cloudList.length > 0) {
          setEntries(cloudList);
          setSource('cloud');
          setLoading(false);
          return;
        }
        // Cloud database reachable but empty: show current player locally with cloud ready label
        setEntries(localList);
        setSource('cloud');
        setLoading(false);
        return;
      } catch (err) {
        console.warn('Gagal memuat carta dalam talian, guna simpanan tempatan:', err);
        setErrorMsg('Sambungan dalam talian terganggu — memaparkan rekod peranti ini.');
      }
    }

    setEntries(localList);
    setSource('local');
    setLoading(false);
  }, [activeUid, progress]);

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  const handleSignInClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
      await loadBoard();
    } finally {
      setSigningIn(false);
    }
  };

  const myRankIndex = entries.findIndex((e) => e.uid === activeUid);

  const renderRankBadge = (idx: number) => {
    if (idx === 0) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#f5d06e] bg-[#403212] text-[#ffd978] font-mono-num text-xs font-bold shrink-0">
          <Medal className="w-4 h-4" />
        </span>
      );
    }
    if (idx === 1) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#c8d4de] bg-[#242c33] text-[#e2ebf2] font-mono-num text-xs font-bold shrink-0">
          2
        </span>
      );
    }
    if (idx === 2) {
      return (
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#cf8b5e] bg-[#362217] text-[#f2b388] font-mono-num text-xs font-bold shrink-0">
          3
        </span>
      );
    }
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-[#aeb9b0] font-mono-num text-xs font-semibold shrink-0">
        {idx + 1}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-[#d4a853]/45 bg-[#0f1712] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#f0cb78] shrink-0" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0] truncate">
                Carta Ranking
              </h2>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#aeb9b0]">
              <span className="inline-flex items-center gap-1">
                {source === 'cloud' ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                    Dalam Talian (Firebase)
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5 text-amber-400" />
                    Simpanan Tempatan
                  </>
                )}
              </span>
              {myRankIndex >= 0 && (
                <span className="text-[#f0cb78] font-mono-num">
                  · Kedudukan Anda: #{myRankIndex + 1}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadBoard()}
              disabled={loading}
              title="Muat semula carta"
              aria-label="Muat semula carta"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup carta ranking"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Auth / Cloud Sync Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0b120e] px-4 sm:px-5 py-2.5 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={progress.playerProfile.avatarUrl}
              alt={progress.playerProfile.name}
              className="h-8 w-8 rounded-full object-cover border border-[#d4a853]/60 shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="font-semibold text-[#f2f4f0] truncate">
                {progress.playerProfile.name}
              </div>
              <div className="font-mono-num text-[11px] text-[#f0cb78]">
                {progress.totalScore.toLocaleString('ms-MY')} Mata · {progress.totalLanded} Tangkapan
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md border border-white/20 bg-[#16201a] px-2.5 py-1.5 text-[11px] font-semibold text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
            >
              Ubah Profil
            </button>
            {isFirebaseConfigured && !authUser && (
              <button
                type="button"
                onClick={() => void handleSignInClick()}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-3 py-1.5 text-[11px] font-bold text-[#0b120e] hover:bg-[#e3ba68] disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                {signingIn ? 'Menyambung...' : 'Log Masuk & Hantar Skor'}
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="border-b border-amber-400/25 bg-[#261d0e] px-4 py-2 text-[11px] text-amber-200">
            {errorMsg}
          </div>
        )}

        {/* Leaderboard List */}
        <div className="custom-scroll flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {loading ? (
            <div className="py-12 text-center text-sm text-[#9da8a0]">
              Memuatkan Carta Ranking...
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-lg border border-white/10 bg-[#131d17] p-8 text-center text-sm text-[#9da8a0]">
              Belum ada rekod tangkapan dalam carta. Mula memancing untuk menjadi pemancing nombor satu Kampung Pisang!
            </div>
          ) : (
            entries.map((entry, idx) => {
              const isMe = entry.uid === activeUid;
              return (
                <div
                  key={`${entry.uid}_${idx}`}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                    isMe
                      ? 'border-[#d4a853]/75 bg-[#1b291f]'
                      : idx === 0
                        ? 'border-[#d4a853]/40 bg-[#172119]'
                        : 'border-white/10 bg-[#131c16]'
                  }`}
                >
                  {renderRankBadge(idx)}

                  <img
                    src={entry.avatarData}
                    alt={entry.displayName}
                    className="h-10 w-10 rounded-full object-cover border border-white/20 shrink-0 bg-[#1c2821]"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-display text-base sm:text-lg font-bold tracking-wide text-[#f2f4f0] truncate">
                        {entry.displayName}
                      </span>
                      {isMe && (
                        <span className="shrink-0 rounded bg-[#d4a853]/20 border border-[#d4a853]/50 px-1.5 py-0.5 text-[9px] font-bold text-[#f0cb78]">
                          Anda
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#9fb0a3] truncate">
                      {entry.totalLanded} tangkapan
                      {entry.heaviestKg > 0 && (
                        <>
                          {' '}
                          · Terberat: {entry.bestFishName} ({entry.heaviestKg.toFixed(2)} kg)
                        </>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-base sm:text-lg font-bold text-[#f0cb78] leading-tight">
                      {entry.score.toLocaleString('ms-MY')}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-[#8c978e]">Mata</div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer note */}
        <div className="border-t border-white/10 bg-[#0b120e] px-4 py-2 text-[11px] text-[#8c978e] flex flex-wrap items-center justify-between gap-2">
          <span>
            {loadLocalLeaderboard().length > 0 && source === 'local'
              ? 'Skor disimpan pada peranti ini sehingga Firebase dikonfigurasikan.'
              : 'Log masuk Google untuk berkongsi mata & avatar dengan semua pemain.'}
          </span>
          <span className="font-mono-num text-[#d4a853]">Top 50 Pemancing</span>
        </div>
      </div>
    </div>
  );
};
