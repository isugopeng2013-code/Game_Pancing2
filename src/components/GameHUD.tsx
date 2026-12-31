import React from 'react';
import {
  Anchor,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Crosshair,
  Disc,
  Eye,
  Home,
  Layers,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { getBait, getLine, getLocation, getReel, getRod } from '../game/data';
import { CameraMode, GameSettings, HudSnapshot, PlayerProgress } from '../game/types';
import { RotaryReelCrank } from './RotaryReelCrank';

interface GameHUDProps {
  hud: HudSnapshot;
  progress: PlayerProgress;
  settings: GameSettings;
  cameraMode: CameraMode;
  onToggleCamera: () => void;
  onCycleAtmosphere: () => void;
  onCycleDepth: () => void;
  onOpenLocations: () => void;
  onOpenLeaderboard: () => void;
  onOpenTackle: () => void;
  onOpenSettings: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => void;
  onStartChargeCast: () => void;
  onReleaseCast: () => void;
  onHook: () => void;
  onCrankVelocity: (radPerSec: number) => void;
  onEaseStart: () => void;
  onEaseStop: () => void;
  onPullBackStart: () => void;
  onPullBackStop: () => void;
  onLandFish: () => void;
  onRetrieve: () => void;
  onAdjustDrag: (delta: number) => void;
  onWalkStart: (dir: number) => void;
  onWalkStop: () => void;
  onAimPreset: (zone: 'kiri' | 'tengah' | 'kanan') => void;
  onAimGap: () => void;
  onResetAfterEnd: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  progress,
  settings,
  cameraMode,
  onToggleCamera,
  onCycleAtmosphere,
  onCycleDepth,
  onOpenLocations,
  onOpenLeaderboard,
  onOpenTackle,
  onOpenSettings,
  onBackToMenu,
  onToggleMute,
  onStartChargeCast,
  onReleaseCast,
  onHook,
  onCrankVelocity,
  onEaseStart,
  onEaseStop,
  onPullBackStart,
  onPullBackStop,
  onLandFish,
  onRetrieve,
  onAdjustDrag,
  onWalkStart,
  onWalkStop,
  onAimPreset,
  onAimGap,
  onResetAfterEnd,
}) => {
  const timeLabels: Record<GameSettings['timeOfDay'], string> = {
    morning: 'Pagi',
    noon: 'Tengah Hari',
    afternoon: 'Petang',
    dusk: 'Senja',
    night: 'Malam',
  };
  const rodPowerLabel: Record<string, string> = {
    Light: 'Ringan',
    Medium: 'Sederhana',
    'Medium-Heavy': 'Berat',
  };
  const playerProfile = progress.playerProfile;
  const activeLoc = getLocation(progress.selectedLocationId);
  const shortLocName = activeLoc.name.split('–')[0].trim();
  const bait = getBait(progress.equippedBaitId);
  const rod = getRod(progress.equippedRodId);
  const reel = getReel(progress.equippedReelId);
  const line = getLine(progress.equippedLineId);

  const tensionPct = Math.round(hud.tension * 100);
  const tensionColor =
    hud.tension > 0.85
      ? 'bg-red-500'
      : hud.tension > 0.62
        ? 'bg-amber-400'
        : 'bg-emerald-500';

  const isFighting = hud.phase === 'fighting' || hud.phase === 'landing';
  const isWaiting = hud.phase === 'floating' || hud.phase === 'nibble';
  const showCrank = isWaiting || hud.phase === 'fighting';
  const balanceVal = hud.balance ?? 1;
  const balancePct = Math.round(balanceVal * 100);
  const balanceColor =
    balanceVal < 0.34
      ? 'bg-red-500 animate-pulse'
      : balanceVal < 0.62
        ? 'bg-amber-400'
        : 'bg-sky-400';
  const edgePct = Math.round((hud.fallEdgeProgress ?? 0) * 100);
  const crankReserveClass =
    hud.phase === 'fighting'
      ? 'kp-crank-reserve-fight'
      : isWaiting
        ? 'kp-crank-reserve-idle'
        : '';

  return (
    <>
      <div className="kp-hud-shell pointer-events-none fixed inset-0 z-20 flex flex-col justify-between overflow-hidden">
        {/* Subtle top edge vignette so icons remain crisp over bright golden skies */}
        <div className="pointer-events-none fixed inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0b110d]/70 to-transparent -z-10" />

        {/* ULTRA-CLEAN TOP EDGE BAR (Angler + RM + Location left | Compact icon tools right) */}
        <div className="kp-topbar pointer-events-auto flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {/* Custom player avatar, name & score readout */}
            <div className="flex items-center gap-1.5 sm:gap-2 rounded-md border border-white/15 bg-[#0d1410]/88 px-1.5 sm:px-2 py-1 min-w-0">
              <img
                src={playerProfile.avatarUrl}
                alt={playerProfile.name}
                className="h-6 w-6 sm:h-7 sm:w-7 rounded-full object-cover border border-[#d4a853]/65 shrink-0 bg-[#16201a]"
              />
              <div className="min-w-0 leading-tight">
                <div className="font-display text-xs sm:text-sm font-bold tracking-wide text-[#f2f4f0] truncate">
                  {playerProfile.name} · {shortLocName}
                </div>
                <div className="font-mono-num text-[9px] sm:text-[10px] text-[#cfd8d0] truncate">
                  <span className="text-[#f0cb78] font-semibold">RM {progress.coinsRm}</span>
                  <span className="mx-1 text-white/25">|</span>
                  <span className="text-emerald-300 font-semibold">{progress.totalScore.toLocaleString('ms-MY')} Mata</span>
                </div>
              </div>
            </div>
          </div>

          {/* Compact Top-Right Utility Icons */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={onCycleAtmosphere}
              title="Tukar waktu & cuaca"
              className="kp-topbar-pill inline-flex h-7 sm:h-9 items-center gap-1 rounded-md border border-white/15 bg-[#0d1410]/88 px-1.5 sm:px-2 text-[10px] sm:text-[11px] font-medium text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              {settings.weather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-[#d4a853]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#d4a853]" />
              )}
              <span className="hidden md:inline">{timeLabels[settings.timeOfDay]}</span>
            </button>
            <button
              type="button"
              onClick={onToggleCamera}
              title="Tukar kamera Pertama / Ketiga"
              className="kp-topbar-pill inline-flex h-7 sm:h-9 items-center gap-1 rounded-md border border-white/15 bg-[#0d1410]/88 px-1.5 sm:px-2 text-[10px] sm:text-[11px] font-semibold text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-[#d4a853]" />
              <span>{cameraMode === 'third' ? '3P' : '1P'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              title="Carta Ranking"
              aria-label="Carta Ranking"
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#f0cb78] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenLocations}
              title="Peta Memancing"
              aria-label="Peta Memancing"
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#d4a853]" />
            </button>
            <button
              type="button"
              onClick={onOpenTackle}
              title="Kotak Alatan"
              aria-label="Kotak Alatan"
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={settings.muted ? 'Hidupkan bunyi' : 'Senyapkan bunyi'}
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Tetapan"
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              aria-label="Menu Utama"
              className="kp-topbar-btn flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] hover:border-[#d4a853]/65 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3D Floating Location Title visible at the top during mobile & desktop gameplay */}
        <div className="kp-3d-title-wrap" aria-label="Game Kampung Pisang Batu Gajah">
          <div className="kp-3d-title-top">Game Kampung Pisang</div>
          <div className="kp-3d-title-sub">Batu Gajah</div>
        </div>

        {/* CENTER OPEN VIEWPORT (only shows compact Bite prompt when active) */}
        <div className="pointer-events-none relative flex flex-1 items-center justify-center">
          {hud.phase === 'bite' && (
            <div className="pointer-events-auto flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onHook}
                className="rounded-lg border-2 border-[#f0cb78] bg-[#b53729] px-7 sm:px-9 py-2.5 sm:py-3.5 font-display text-2xl sm:text-3xl font-bold tracking-wider text-white shadow-xl active:scale-95 transition-transform cursor-pointer"
              >
                SENTAP SEKARANG!
              </button>
              <div className="h-1.5 w-40 sm:w-44 overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full bg-[#f0cb78] transition-all duration-75"
                  style={{ width: `${Math.round(hud.biteTimeLeft * 100)}%` }}
                />
              </div>
            </div>
          )}

          {hud.phase === 'fallen' && (
            <div className="pointer-events-none mx-4 max-w-sm rounded-xl border-2 border-sky-300/80 bg-[#0b1b26]/94 px-5 py-4 text-center shadow-2xl">
              <div className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-sky-200 animate-bounce">
                TERGOLEK KE SUNGAI!
              </div>
              <p className="mt-1 text-xs sm:text-sm font-semibold text-[#f0cb78]">
                &ldquo;Alamak! Tergolek masuk sungai la kome!&rdquo;
              </p>
              <p className="mt-1.5 font-mono-num text-[11px] text-sky-100/85">
                Umpan hanyut · Naik semula ke jeti dalam{' '}
                {Math.max(1, Math.ceil(hud.penaltyCooldownSec ?? 1))}s
              </p>
            </div>
          )}
        </div>

        {/* UNIFIED EDGE-PINNED BOTTOM LAYER */}
        <div className="kp-bottom-stack pointer-events-none flex flex-col gap-1.5 sm:gap-2">
          {/* Precision Left / Center / Right / Gap Aim Strip during idle or charging */}
          {(hud.phase === 'idle' || hud.phase === 'charging') && (
            <div className="kp-aim-strip-wrap pointer-events-auto mx-auto flex max-w-full flex-col items-center gap-1">
            {hud.aimGapActive && hud.aimGapLabel && (
              <div className="rounded border border-emerald-400/65 bg-[#0c1f17]/92 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                {hud.aimGapLabel} · +25% Peluang Ragut
              </div>
            )}
            <div className="kp-aim-strip flex items-center gap-0.5 sm:gap-1 rounded-md border border-white/15 bg-[#0d1410]/88 p-0.5 sm:p-1">
              {(
                [
                  { id: 'kiri', label: 'Kiri', key: '1' },
                  { id: 'tengah', label: 'Tengah', key: '2' },
                  { id: 'kanan', label: 'Kanan', key: '3' },
                ] as const
              ).map((z) => {
                const active = hud.aimZone === z.id && !hud.aimGapActive;
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => onAimPreset(z.id)}
                    title={`Sasaran ${z.label} (${z.key})`}
                    className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#d4a853] text-[#0b120e]'
                        : 'text-[#cfd8d0] hover:bg-white/10'
                    }`}
                  >
                    {z.label}
                  </button>
                );
              })}
              <span className="h-4 w-px bg-white/15 mx-0.5" />
              <button
                type="button"
                onClick={onAimGap}
                title="Bidik celah batu & kayu reba (G)"
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  hud.aimGapActive
                    ? 'bg-emerald-500 text-[#071911]'
                    : 'text-emerald-300 hover:bg-emerald-500/20'
                }`}
              >
                <Crosshair className="w-3 h-3" />
                Celah Batu/Kayu
              </button>
            </div>
          </div>
        )}

        {/* Compact obstacle notice while line is waiting */}
        {isWaiting && hud.snagActive && (
          <div className="kp-snag-banner mx-auto rounded-md border border-yellow-400/70 bg-[#1a160c]/92 px-3 py-1 text-[10px] sm:text-[11px] font-semibold text-yellow-200 animate-pulse">
            Halangan: {hud.snagObstacleLabel ?? 'Batu/Kayu'} — Gerak A/D atau karau perlahan
          </div>
        )}

        {/* Cast Power Bar when charging */}
        {hud.phase === 'charging' && (
          <div className="mx-auto w-full max-w-xs rounded-md border border-[#d4a853]/70 bg-[#0d1410]/90 px-3.5 py-2">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="font-semibold text-[#f0cb78]">Kuasa Lontaran</span>
              <span className="font-mono-num text-[#eef2ee]">{Math.round(hud.castPower * 100)}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded bg-black/60">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 via-[#d4a853] to-orange-500"
                style={{ width: `${Math.round(hud.castPower * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Compact Fight Tension & Stamina Strip */}
        {isFighting && (
          <div
            className={`kp-fight-banner mx-auto w-full max-w-lg rounded-md border px-2.5 sm:px-3 py-1.5 sm:py-2 transition-colors duration-100 ${
              hud.fightWarning === 'snap'
                ? 'border-red-500/80 bg-[#1a0f0e]/92'
                : hud.fightWarning === 'jump'
                  ? 'border-sky-400/85 bg-[#0c1b24]/92'
                  : hud.fightWarning === 'thrash'
                    ? 'border-amber-400/85 bg-[#1c160c]/92'
                    : hud.fightWarning === 'snag'
                      ? 'border-yellow-400/80 bg-[#1c170b]/92'
                      : hud.fightWarning === 'slack'
                        ? 'border-sky-400/75 bg-[#0e151d]/92'
                        : hud.fightWarning === 'surge_slip'
                          ? 'border-orange-400/75 bg-[#1b130d]/92'
                          : 'border-white/15 bg-[#0d1410]/88'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-sm font-bold tracking-wide text-[#f2f4f0] truncate">
                  {hud.hookedFishName ?? 'Ikan'} ·{' '}
                  {hud.fishJumping
                    ? 'Ikan Meloncat!'
                    : hud.fishThrashing
                      ? 'Meronta Kuat!'
                      : hud.fishSurging
                        ? 'Merentap Kuat!'
                        : hud.fightStage === 'near_bank'
                          ? 'Letih — Tepi Tebing'
                          : 'Stabil'}
                </span>
                {hud.fightWarning !== 'none' && (
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider animate-pulse ${
                      hud.fightWarning === 'snap'
                        ? 'bg-red-500/25 text-red-200 border border-red-400/60'
                        : hud.fightWarning === 'jump'
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/65'
                          : hud.fightWarning === 'thrash'
                            ? 'bg-amber-500/25 text-amber-200 border border-amber-400/65'
                            : hud.fightWarning === 'snag'
                              ? 'bg-yellow-500/25 text-yellow-200 border border-yellow-400/60'
                              : hud.fightWarning === 'slack'
                                ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                                : 'bg-orange-500/25 text-orange-200 border border-orange-400/60'
                    }`}
                  >
                    {hud.fightCue
                      ? hud.fightCue
                      : hud.fightWarning === 'snap'
                        ? 'Risiko Putus!'
                        : hud.fightWarning === 'jump'
                          ? 'Ikan Meloncat!'
                          : hud.fightWarning === 'thrash'
                            ? 'Meronta Kuat!'
                            : hud.fightWarning === 'snag'
                              ? `Sangkut: ${hud.snagObstacleLabel ?? 'Halangan'}`
                              : hud.fightWarning === 'slack'
                                ? 'Kendur Sekejap!'
                                : 'Brek Menggelincir'}
                  </span>
                )}
              </div>
              <span className="font-mono-num text-[#cfd8d0] shrink-0 text-[11px]">
                {hud.lineDistanceM.toFixed(1)} m · {tensionPct}%
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-[#aeb9b0]">
              <span>Ketegangan Tali</span>
              <span className="font-mono-num">{tensionPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded bg-black/60 border border-white/10">
              <div className={`h-full transition-all duration-75 ${tensionColor}`} style={{ width: `${tensionPct}%` }} />
            </div>

            {/* Balance (Imbangan) bar for Tug-of-War & Jetty Edge Risk */}
            <div className="mt-1.5 flex items-center justify-between text-[10px]">
              <span className={balanceVal < 0.34 ? 'font-bold text-red-300 animate-pulse' : 'text-sky-200'}>
                Imbangan{edgePct > 65 ? ' · Hujung Jeti!' : ''}
              </span>
              <span className={`font-mono-num font-semibold ${balanceVal < 0.34 ? 'text-red-300' : 'text-sky-200'}`}>
                {balancePct}%
              </span>
            </div>
            <div className="mt-0.5 h-2 w-full overflow-hidden rounded bg-black/60 border border-white/10">
              <div className={`h-full transition-all duration-75 ${balanceColor}`} style={{ width: `${balancePct}%` }} />
            </div>

            <div className="mt-1 flex items-center justify-between text-[10px] text-[#aeb9b0]">
              <span>
                Tenaga Ikan
                {hud.crankResistance > 0.25 && (
                  <span className="ml-1.5 text-[#d4a853]">· Beban {Math.round(hud.crankResistance * 100)}%</span>
                )}
              </span>
              <span className="font-mono-num">{Math.round(hud.fishStamina * 100)}%</span>
            </div>
            <div className="mt-0.5 h-1 w-full overflow-hidden rounded bg-black/50">
              <div className="h-full bg-[#d4a853]" style={{ width: `${Math.round(hud.fishStamina * 100)}%` }} />
            </div>
          </div>
        )}

        {/* BOTTOM EDGE DOCK: Walk arrows (left) | Quick Tackle Slots (center) | Drag + Cast/Action (right, clears fixed crank) */}
        <div
          className={`kp-dock-row ${
            hud.phase === 'fighting'
              ? 'is-crank-fight'
              : isWaiting
                ? 'is-crank-idle'
                : ''
          } ${crankReserveClass} pointer-events-auto flex items-end justify-between gap-1.5 sm:gap-2 min-w-0`}
        >
          {/* Bottom-Left: Minimal Bank Walk Arrows */}
          <div className="flex items-center gap-1 shrink-0 pb-0.5">
            <button
              type="button"
              aria-label="Gerak ke kiri"
              onPointerDown={() => onWalkStart(-1)}
              onPointerUp={onWalkStop}
              onPointerLeave={onWalkStop}
              onPointerCancel={onWalkStop}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] active:bg-[#23332a] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Gerak ke kanan"
              onPointerDown={() => onWalkStart(1)}
              onPointerUp={onWalkStop}
              onPointerLeave={onWalkStop}
              onPointerCancel={onWalkStop}
              className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-md border border-white/15 bg-[#0d1410]/88 text-[#eef2ee] active:bg-[#23332a] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Bottom-Center: Compact Quick Tackle Slots (hidden on narrow portrait & short landscape fights so crank is never crowded) */}
          <div
            className={`kp-quick-tackle ${
              isFighting ? '' : 'is-idle-only'
            } hidden md:flex flex-col items-center gap-1 min-w-0`}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenTackle}
                title={`Joran: ${rod.name} — Klik untuk tukar`}
                className="relative flex h-11 w-16 flex-col items-center justify-center rounded border border-[#d4a853]/80 bg-[#0d1410]/88 text-[#eef2ee] hover:bg-[#1a261f] cursor-pointer"
              >
                <Anchor className="w-3.5 h-3.5 text-[#d4a853]" />
                <span className="max-w-[58px] truncate text-[9px] leading-tight text-[#cfd8d0]">
                  {rodPowerLabel[rod.power] ?? rod.power}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenTackle}
                title={`Mesin: ${reel.name} · ${line.testLb}lb — Klik untuk tukar`}
                className="relative flex h-11 w-14 flex-col items-center justify-center rounded border border-white/20 bg-[#0d1410]/85 text-[#eef2ee] hover:border-[#d4a853]/70 cursor-pointer"
              >
                <Disc className="w-3.5 h-3.5 text-[#cfd8d0]" />
                <span className="font-mono-num text-[9px] leading-tight text-[#cfd8d0]">{line.testLb}lb</span>
              </button>
              <button
                type="button"
                onClick={onOpenTackle}
                title={`Umpan: ${bait.name} — Klik untuk tukar`}
                className="relative flex h-11 w-16 flex-col items-center justify-center rounded border border-white/20 bg-[#0d1410]/85 text-[#eef2ee] hover:border-[#d4a853]/70 cursor-pointer"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/40"
                  style={{ backgroundColor: bait.color }}
                />
                <span className="max-w-[58px] truncate text-[9px] leading-tight text-[#cfd8d0] mt-0.5">
                  {bait.name.split(' ')[0]}
                </span>
              </button>
            </div>
            {(isWaiting || isFighting) && (
              <div className="font-mono-num text-[10px] text-[#e8ece8]/90">
                Tali {hud.lineDistanceM.toFixed(1)} m · Dalam {hud.targetDepthM.toFixed(1)} m
              </div>
            )}
          </div>

          {/* Bottom-Right: Drag Control + Cast / Hook / Sauk (Rotary Crank lives on isolated z-[60] overlay) */}
          <div className="flex flex-col-reverse sm:flex-row items-end gap-1.5 sm:gap-2 shrink-0">
            {/* Compact Drag Control (visible when waiting or fighting) */}
            {(isWaiting || isFighting || hud.phase === 'bite') && (
              <div className="flex items-center rounded-md border border-white/15 bg-[#0d1410]/90 mb-0.5">
                <button
                  type="button"
                  aria-label="Kurangkan brek"
                  onClick={() => onAdjustDrag(-0.1)}
                  className="flex h-9 w-7 sm:h-10 sm:w-8 items-center justify-center text-[#cfd8d0] hover:text-white cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="w-8 sm:w-9 text-center leading-none">
                  <div className="text-[8px] uppercase text-[#8c978e]">Brek</div>
                  <div className="font-mono-num text-[11px] sm:text-xs font-bold text-[#f0cb78]">
                    {Math.round(hud.dragLevel * 100)}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Tambahkan brek"
                  onClick={() => onAdjustDrag(0.1)}
                  className="flex h-9 w-7 sm:h-10 sm:w-8 items-center justify-center text-[#cfd8d0] hover:text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Idle / Charging: Crisp Lontar button */}
            {hud.phase === 'idle' && (
              <button
                type="button"
                onPointerDown={onStartChargeCast}
                onPointerUp={onReleaseCast}
                onPointerLeave={onReleaseCast}
                className="relative flex h-11 sm:h-12 min-w-[104px] sm:min-w-[112px] items-center justify-center gap-2 rounded-full border-2 border-[#f0cb78] bg-[#d4a853] px-4 sm:px-5 font-display text-base sm:text-lg font-bold tracking-wide text-[#0b120e] shadow-lg active:bg-[#c29743] cursor-pointer whitespace-nowrap"
              >
                <span className="hidden sm:block absolute -top-2.5 right-2 rounded border border-[#f0cb78]/70 bg-[#1a221c] px-1.5 text-[9px] font-mono font-bold text-[#f0cb78]">
                  SPACE
                </span>
                Lontar
              </button>
            )}

            {hud.phase === 'charging' && (
              <button
                type="button"
                onPointerUp={onReleaseCast}
                onClick={onReleaseCast}
                className="flex h-11 sm:h-12 min-w-[104px] sm:min-w-[112px] items-center justify-center rounded-full border-2 border-white bg-[#e3ba68] px-4 sm:px-5 font-display text-base sm:text-lg font-bold tracking-wide text-[#0b120e] shadow-lg cursor-pointer whitespace-nowrap"
              >
                Lepas!
              </button>
            )}

            {hud.phase === 'bite' && (
              <button
                type="button"
                onClick={onHook}
                className="h-11 sm:h-12 rounded-full bg-[#b53729] border-2 border-[#f0cb78] px-5 sm:px-6 font-display text-base sm:text-lg font-bold tracking-wide text-white shadow-lg cursor-pointer whitespace-nowrap"
              >
                Sentap!
              </button>
            )}

            {hud.phase === 'fighting' && (
              <div className="flex items-end gap-1.5">
                {hud.canLand ? (
                  <button
                    type="button"
                    onClick={onLandFish}
                    className="h-10 sm:h-11 mb-0.5 rounded-md bg-[#d4a853] px-3 sm:px-4 font-display text-base sm:text-lg font-bold tracking-wide text-[#0b120e] shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    Sauk Ikan
                  </button>
                ) : (
                  <button
                    type="button"
                    onPointerDown={onEaseStart}
                    onPointerUp={onEaseStop}
                    onPointerLeave={onEaseStop}
                    onPointerCancel={onEaseStop}
                    title="Longgarkan tali (Space)"
                    className={`inline-flex h-8 sm:h-10 mb-0.5 items-center rounded-md border px-2.5 sm:px-3 text-[11px] sm:text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      hud.isEasing
                        ? 'border-[#8aa8c4] bg-[#1e2e3a] text-[#d6e6f5]'
                        : 'border-white/15 bg-[#0d1410]/90 text-[#cfd8d0] hover:text-white'
                    }`}
                  >
                    Longgar
                  </button>
                )}
              </div>
            )}

            {(hud.phase === 'lost' || hud.phase === 'snapped') && (
              <button
                type="button"
                onClick={onResetAfterEnd}
                className="h-11 rounded-full border border-[#f0cb78] bg-[#d4a853] px-5 font-display text-base sm:text-lg font-bold tracking-wide text-[#0b120e] cursor-pointer whitespace-nowrap"
              >
                Lontar Semula
              </button>
            )}
          </div>
        </div>
      </div>
    </div>

      {/* Right-Side Edge Depth Control positioned strictly above the crank / cast button */}
      {!isFighting && hud.phase !== 'bite' && (
        <div
          className={`pointer-events-auto fixed z-30 ${
            isWaiting ? 'kp-edge-above-crank-idle' : 'kp-edge-above-crank-none'
          }`}
        >
          <button
            type="button"
            onClick={onCycleDepth}
            title="Tukar kedalaman umpan (X)"
            className="group relative flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border border-white/30 bg-[#0d1410]/85 text-[#eef2ee] hover:border-[#d4a853] transition-colors cursor-pointer"
          >
            <span className="hidden sm:block absolute -top-2 right-0 rounded border border-white/25 bg-[#1a221c] px-1 text-[9px] font-mono font-bold text-[#f0cb78]">
              X
            </span>
            <Layers className="w-3.5 h-3.5 text-[#d4a853]" />
            <span className="font-mono-num text-[9px] sm:text-[10px] font-semibold leading-none mt-0.5">
              {hud.targetDepthM.toFixed(1)}m
            </span>
          </button>
        </div>
      )}

      {/* Left-Side Pull-Back (TARIK BELAKANG) Hold Button during fights — completely clear of the z-60 crank! */}
      {hud.phase === 'fighting' && (
        <div className="kp-edge-left-above-walk pointer-events-auto fixed z-30">
          <button
            type="button"
            onPointerDown={onPullBackStart}
            onPointerUp={onPullBackStop}
            onPointerLeave={onPullBackStop}
            onPointerCancel={onPullBackStop}
            title="Tahan untuk tarik badan ke belakang (B / Shift)"
            className={`relative flex h-14 w-16 sm:h-16 sm:w-20 flex-col items-center justify-center rounded-xl border-2 px-1 text-center shadow-xl transition-transform active:scale-95 cursor-pointer select-none touch-none ${
              hud.isPullingBack
                ? 'border-sky-300 bg-sky-600/90 text-white'
                : balanceVal < 0.38
                  ? 'border-red-400 bg-[#7a1e18]/95 text-red-100 animate-pulse'
                  : 'border-[#f0cb78]/85 bg-[#13221a]/92 text-[#f0cb78]'
            }`}
          >
            <span className="hidden sm:block absolute -top-2 left-1 rounded border border-white/25 bg-[#1a221c] px-1 text-[9px] font-mono font-bold text-[#f0cb78]">
              B
            </span>
            <ChevronLeft className="w-4 h-4 rotate-90 sm:rotate-0" />
            <span className="font-display text-[11px] sm:text-xs font-bold leading-none tracking-wide uppercase">
              Tarik
            </span>
            <span className="text-[8.5px] leading-tight opacity-90">Belakang</span>
          </button>
        </div>
      )}

      {/* Left-Side Retrieve (Tarik) Control strictly above the walk arrows */}
      {isWaiting && (
        <div className="kp-edge-left-above-walk pointer-events-auto fixed z-30">
          <button
            type="button"
            onClick={onRetrieve}
            title="Karau semula tali (Q)"
            className="relative flex h-11 w-11 sm:h-12 sm:w-12 flex-col items-center justify-center rounded-full border border-white/30 bg-[#0d1410]/85 text-[#eef2ee] hover:border-[#d4a853] transition-colors cursor-pointer"
          >
            <span className="hidden sm:block absolute -top-2 left-0 rounded border border-white/25 bg-[#1a221c] px-1 text-[9px] font-mono font-bold text-[#f0cb78]">
              Q
            </span>
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#d4a853]" />
            <span className="text-[9px] font-semibold leading-none mt-0.5">Tarik</span>
          </button>
        </div>
      )}

      {/* Dedicated Unobstructed Top-Layer Rotary Crank Reel (z-60, safe-area inset aware, pointer isolated) */}
      {showCrank && (
        <div className="kp-crank-layer">
          <RotaryReelCrank
            engineVelocityRadS={hud.crankVelocityRadS}
            tension={hud.tension}
            fishSurging={hud.phase === 'fighting' ? hud.fishSurging : false}
            lineDistanceM={hud.lineDistanceM}
            fighting={hud.phase === 'fighting'}
            crankResistance={hud.phase === 'fighting' ? hud.crankResistance : 0}
            backTorqueRadS={hud.phase === 'fighting' ? hud.backTorqueRadS : 0}
            dragSlipIntensity={hud.phase === 'fighting' ? hud.dragSlipIntensity : 0}
            fightWarning={
              hud.phase === 'fighting'
                ? hud.fightWarning
                : hud.snagActive
                  ? 'snag'
                  : 'none'
            }
            onVelocityChange={onCrankVelocity}
          />
        </div>
      )}
    </>
  );
};
