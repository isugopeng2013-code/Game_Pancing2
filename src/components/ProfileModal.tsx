import React, { useRef, useState } from 'react';
import { type User } from 'firebase/auth';
import { Check, Cloud, LogIn, LogOut, Trophy, Upload, X } from 'lucide-react';
import { isFirebaseConfigured } from '../firebase/config';
import {
  AVATAR_PRESETS,
  compressAvatarFile,
  sanitizeDisplayName,
} from '../game/avatars';
import { getBait, getLine, getReel, getRod } from '../game/data';
import { PlayerProfile, PlayerProgress } from '../game/types';

interface ProfileModalProps {
  progress: PlayerProgress;
  authUser: User | null;
  onClose: () => void;
  onSaveProfile: (profile: PlayerProfile) => void;
  onOpenLeaderboard: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  progress,
  authUser,
  onClose,
  onSaveProfile,
  onOpenLeaderboard,
  onSignIn,
  onSignOut,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nameInput, setNameInput] = useState(progress.playerProfile.name);
  const [avatarUrl, setAvatarUrl] = useState(progress.playerProfile.avatarUrl);
  const [avatarPresetId, setAvatarPresetId] = useState(progress.playerProfile.avatarPresetId);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingUpload, setProcessingUpload] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const rod = getRod(progress.equippedRodId);
  const reel = getReel(progress.equippedReelId);
  const line = getLine(progress.equippedLineId);
  const bait = getBait(progress.equippedBaitId);

  const heaviest = progress.catches.reduce<number>((m, c) => Math.max(m, c.weightKg), 0);
  const longest = progress.catches.reduce<number>((m, c) => Math.max(m, c.lengthCm), 0);

  const handleSelectPreset = (presetId: string, url: string) => {
    setAvatarPresetId(presetId);
    setAvatarUrl(url);
    setUploadError(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProcessingUpload(true);
    setUploadError(null);
    try {
      const compressed = await compressAvatarFile(file);
      setAvatarUrl(compressed);
      setAvatarPresetId('custom_upload');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Gagal memuat naik gambar avatar.'
      );
    } finally {
      setProcessingUpload(false);
    }
  };

  const handleSave = () => {
    const clean = sanitizeDisplayName(nameInput);
    const finalName = clean.length >= 2 ? clean : 'Pemancing';
    onSaveProfile({
      name: finalName,
      avatarUrl,
      avatarPresetId,
    });
    setNameInput(finalName);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleAuthAction = async (mode: 'in' | 'out') => {
    setAuthBusy(true);
    try {
      if (mode === 'in') await onSignIn();
      else await onSignOut();
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#0f1712] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0]">
              Profil Pemancing
            </h2>
            <p className="text-[11px] text-[#aeb9b0]">
              Tetapkan nama panggilan dan pilih atau muat naik gambar profil anda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Custom Name & Active Avatar */}
          <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
            <div className="flex flex-col items-center gap-2 shrink-0">
              <img
                src={avatarUrl}
                alt={nameInput || 'Avatar pemancing'}
                className="h-24 w-24 rounded-full object-cover border-2 border-[#d4a853]/75 bg-[#16201a]"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={processingUpload}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#16201a] px-3 py-1.5 text-[11px] font-semibold text-[#eef2ee] hover:border-[#d4a853]/65 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#d4a853]" />
                {processingUpload ? 'Memproses...' : 'Muat Naik Gambar'}
              </button>
            </div>

            <div className="flex-1 w-full space-y-2.5">
              <div>
                <label
                  htmlFor="kp-player-name"
                  className="block text-xs font-semibold text-[#d4a853] mb-1"
                >
                  Nama Pemancing (dipaparkan di Carta Ranking)
                </label>
                <input
                  id="kp-player-name"
                  type="text"
                  maxLength={28}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Contoh: Abang Din Kinta"
                  className="w-full rounded-md border border-white/20 bg-[#141f18] px-3.5 py-2.5 text-sm font-semibold text-[#f4f6f2] placeholder-[#718075] focus:border-[#d4a853] focus:outline-none"
                />
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#8c978e]">
                  <span>2–28 aksara. Tidak boleh mengandungi simbol khas.</span>
                  <span className="font-mono-num">{nameInput.length}/28</span>
                </div>
              </div>

              {uploadError && (
                <div className="rounded-md border border-red-400/50 bg-[#2a1514] px-3 py-1.5 text-xs text-red-200">
                  {uploadError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#0b120e] hover:bg-[#e3ba68] cursor-pointer"
                >
                  {savedNotice ? (
                    <>
                      <Check className="w-4 h-4" />
                      Profil Disimpan!
                    </>
                  ) : (
                    'Simpan Profil'
                  )}
                </button>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#d4a853]/50 bg-[#1a261f] px-3.5 py-2 text-xs font-semibold text-[#f0cb78] hover:bg-[#223228] cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5" />
                  Lihat Carta Ranking
                </button>
              </div>
            </div>
          </div>

          {/* Preset Avatars */}
          <div>
            <div className="text-xs font-semibold text-[#d4a853] mb-1">
              Pilih Avatar Profil (Carta Ranking)
            </div>
            <p className="text-[11px] text-[#9fb0a3] mb-2">
              Gambar avatar pilihan atau muat naik anda akan dipaparkan bersama nama anda di Carta Ranking.
            </p>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const selected = avatarPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id, preset.url)}
                    title={preset.label}
                    className={`group flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#d4a853] bg-[#213026]'
                        : 'border-white/12 bg-[#131d17] hover:border-white/35'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                    <span className="max-w-full truncate text-[9px] text-[#c7d1c8]">
                      {preset.label.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Firebase Cloud Account Sync */}
          <div className="rounded-lg border border-white/12 bg-[#131d17] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Cloud className={`w-4 h-4 mt-0.5 shrink-0 ${authUser ? 'text-emerald-400' : 'text-[#8c978e]'}`} />
              <div className="min-w-0 text-xs">
                <div className="font-semibold text-[#f2f4f0]">
                  {authUser
                    ? `Disambungkan: ${authUser.displayName || 'Akaun Google'}`
                    : isFirebaseConfigured
                      ? 'Awan Firebase (Pilihan)'
                      : 'Mod Simpanan Tempatan'}
                </div>
                <p className="text-[11px] text-[#9fb0a3]">
                  {authUser
                    ? 'Skor, nama dan avatar anda disegerakkan ke Carta Ranking global.'
                    : isFirebaseConfigured
                      ? 'Log masuk Google untuk hantar skor & bersaing dengan pemain lain.'
                      : 'Data disimpan dalam peranti ini. Konfigurasikan Firebase untuk Carta Ranking global.'}
                </p>
              </div>
            </div>
            {isFirebaseConfigured && (
              <div className="shrink-0">
                {authUser ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleAuthAction('out')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#1a241e] px-3 py-1.5 text-xs font-semibold text-[#eef2ee] hover:border-red-400/60 disabled:opacity-50 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Log Keluar
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => void handleAuthAction('in')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#0b120e] hover:bg-[#e3ba68] disabled:opacity-50 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {authBusy ? 'Menyambung...' : 'Log Masuk Google'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Career Records */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-y border-white/10 py-4">
            <div>
              <div className="text-[11px] text-[#8c978e]">Mata (Skor)</div>
              <div className="mt-0.5 font-mono-num text-lg font-semibold text-[#f0cb78]">
                {progress.totalScore.toLocaleString('ms-MY')}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8c978e]">Dompet</div>
              <div className="mt-0.5 font-mono-num text-lg font-semibold text-[#eef2ee]">
                RM {progress.coinsRm}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8c978e]">Jumlah Tangkapan</div>
              <div className="mt-0.5 font-mono-num text-lg font-semibold text-[#eef2ee]">
                {progress.totalLanded}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#8c978e]">Ikan Terberat</div>
              <div className="mt-0.5 font-mono-num text-lg font-semibold text-[#eef2ee]">
                {heaviest > 0 ? `${heaviest.toFixed(2)} kg` : '—'}
              </div>
              {longest > 0 && (
                <div className="font-mono-num text-[10px] text-[#8c978e]">{longest} cm</div>
              )}
            </div>
          </div>

          {/* Current Rig */}
          <div>
            <h3 className="text-xs font-semibold text-[#d4a853] mb-2">Kelengkapan Aktif</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="flex justify-between rounded-md bg-[#131d17] px-3 py-2 border border-white/10">
                <span className="text-[#8c978e]">Joran</span>
                <span className="text-[#eef2ee] font-medium">{rod.name}</span>
              </div>
              <div className="flex justify-between rounded-md bg-[#131d17] px-3 py-2 border border-white/10">
                <span className="text-[#8c978e]">Mesin</span>
                <span className="text-[#eef2ee] font-medium">{reel.name}</span>
              </div>
              <div className="flex justify-between rounded-md bg-[#131d17] px-3 py-2 border border-white/10">
                <span className="text-[#8c978e]">Tali</span>
                <span className="text-[#eef2ee] font-medium">{line.name}</span>
              </div>
              <div className="flex justify-between rounded-md bg-[#131d17] px-3 py-2 border border-white/10">
                <span className="text-[#8c978e]">Umpan / Gewang</span>
                <span className="text-[#eef2ee] font-medium">{bait.name}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
