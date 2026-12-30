import React from 'react';
import {
  Anchor,
  BookOpen,
  Compass,
  MapPin,
  Settings,
  Trophy,
  User,
  UserPen,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FISH_LIST, getLocation } from '../game/data';
import { ActiveModal, GameSettings, PlayerProgress } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface MainMenuOverlayProps {
  progress: PlayerProgress;
  settings: GameSettings;
  onStartFishing: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onToggleMute: () => void;
}

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  progress,
  settings,
  onStartFishing,
  onOpenModal,
  onToggleMute,
}) => {
  const activeLoc = getLocation(progress.selectedLocationId);
  const playerProfile = progress.playerProfile;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-7">
      {/* Top gradient scrim for readability over 3D sky */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0b120e]/85 via-[#0b120e]/40 to-transparent" />
      {/* Bottom gradient scrim */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0b120e]/92 via-[#0b120e]/60 to-transparent" />

      {/* Top Navigation Bar */}
      <header className="pointer-events-auto relative z-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-xl sm:text-2xl font-bold tracking-wide text-[#f2f4f0] whitespace-nowrap shrink-0">
            Kampung Pisang
          </span>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#d2dcd4]">
          <button
            type="button"
            onClick={() => onOpenModal('leaderboard')}
            className="hover:text-[#f0cb78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Carta Ranking
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('locations')}
            className="hover:text-[#f0cb78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lokasi
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('tackle')}
            className="hover:text-[#f0cb78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Alat &amp; Umpan
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('collection')}
            className="hover:text-[#f0cb78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Koleksi
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('profile')}
            className="hover:text-[#f0cb78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Profil
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline font-mono-num text-xs font-medium text-[#f0cb78] mr-2">
            RM {progress.coinsRm}
          </span>
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? 'Hidupkan bunyi' : 'Senyapkan bunyi'}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#101914]/90 text-[#eef2ee] hover:border-[#d4a853]/60 transition-colors cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label="Tetapan"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#101914]/90 text-[#eef2ee] hover:border-[#d4a853]/60 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Center-Left Editorial Title & Primary CTA (leaving center-right open for live 3D angler & river) */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-end justify-between pb-2 sm:pb-4">
        <div className="pointer-events-auto max-w-xl">
          <p className="text-xs sm:text-sm font-medium tracking-wide text-[#d4a853]">
            {activeLoc.name} · Batu Gajah, Perak
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-6xl font-bold leading-[0.95] tracking-tight text-[#f4f6f2] [text-wrap:balance]">
            Angler&apos;s Legend
          </h1>
          <p className="mt-2.5 max-w-md text-sm sm:text-[15px] leading-relaxed text-[#cfd8d0]">
            Memancing perairan tersembunyi Kampung Pisang. Cipta profil pemancing anda, kumpul mata tertinggi, dan bertarung dengan spesies asli Perak.
          </p>

          {/* Custom Player Profile Card */}
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-[#d4a853]/45 bg-[#0f1712]/92 px-3 py-2.5 max-w-md">
            <img
              src={playerProfile.avatarUrl}
              alt={playerProfile.name}
              className="h-12 w-12 rounded-full object-cover border-2 border-[#d4a853]/75 shrink-0 bg-[#16201a]"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="font-display text-lg font-bold tracking-wide text-[#f4f6f2] truncate">
                {playerProfile.name}
              </div>
              <div className="mt-0.5 font-mono-num text-xs text-[#f0cb78]">
                {progress.totalScore.toLocaleString('ms-MY')} Mata
                <span className="mx-1.5 text-white/25">|</span>
                <span className="text-[#cfd8d0]">{progress.totalLanded} Tangkapan</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenModal('profile')}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-[#18241d] px-2.5 py-1.5 text-[11px] font-semibold text-[#eef2ee] hover:border-[#d4a853]/70 cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPen className="w-3.5 h-3.5 text-[#d4a853]" />
              Tukar Nama / Avatar
            </button>
          </div>

          {/* Primary Start Action */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartFishing}
              className="inline-flex items-center gap-2.5 rounded-md bg-[#d4a853] px-6 py-3 text-sm sm:text-base font-bold text-[#0b120e] hover:bg-[#e3ba68] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Anchor className="w-4 h-4" />
              Mula Memancing
            </button>
            <button
              type="button"
              onClick={() => onOpenModal('leaderboard')}
              className="inline-flex items-center gap-2 rounded-md border border-[#d4a853]/55 bg-[#101914]/92 px-4 py-3 text-sm font-semibold text-[#f0cb78] hover:bg-[#19261e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="w-4 h-4" />
              Carta Ranking
            </button>
          </div>
        </div>

        {/* Bottom-right quiet active stats summary (desktop) */}
        <div className="hidden md:flex flex-col items-end gap-1.5 text-right text-xs text-[#c7d1c8]">
          <div className="font-medium text-[#eef2ee]">{activeLoc.name}</div>
          <div className="font-mono-num">
            {progress.totalLanded} Tangkapan · {Object.keys(progress.bestCatchBySpecies).length}/{FISH_LIST.length} Spesies
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation Strip */}
      <div className="pointer-events-auto relative z-10 flex lg:hidden items-center justify-between gap-1 border-t border-white/10 pt-2.5">
        <button
          type="button"
          onClick={() => onOpenModal('leaderboard')}
          className="flex flex-1 flex-col items-center gap-1 py-1 text-[11px] font-medium text-[#f0cb78] hover:text-white cursor-pointer"
        >
          <Trophy className="w-4 h-4" />
          Ranking
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('locations')}
          className="flex flex-1 flex-col items-center gap-1 py-1 text-[11px] font-medium text-[#cfd8d0] hover:text-[#f0cb78] cursor-pointer"
        >
          <MapPin className="w-4 h-4" />
          Lokasi
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('tackle')}
          className="flex flex-1 flex-col items-center gap-1 py-1 text-[11px] font-medium text-[#cfd8d0] hover:text-[#f0cb78] cursor-pointer"
        >
          <Compass className="w-4 h-4" />
          Alatan
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('collection')}
          className="flex flex-1 flex-col items-center gap-1 py-1 text-[11px] font-medium text-[#cfd8d0] hover:text-[#f0cb78] cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          Log
        </button>
        <button
          type="button"
          onClick={() => onOpenModal('profile')}
          className="flex flex-1 flex-col items-center gap-1 py-1 text-[11px] font-medium text-[#cfd8d0] hover:text-[#f0cb78] cursor-pointer"
        >
          <User className="w-4 h-4" />
          Profil
        </button>
      </div>
    </div>
  );
};
