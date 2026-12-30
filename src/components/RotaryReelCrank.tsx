import React, { useEffect, useRef, useState } from 'react';
import { FightWarningType } from '../game/types';

interface RotaryReelCrankProps {
  /** Signed angular velocity reported by the engine (used to animate keyboard crank/ease/back-spin). */
  engineVelocityRadS: number;
  /** Current line tension 0..1 for visual arc cue. */
  tension: number;
  /** True when the hooked fish is actively surging/running. */
  fishSurging: boolean;
  /** Current line distance in meters displayed subtly on the hub. */
  lineDistanceM: number;
  /** Compact mode while floating/waiting; larger tactile mode during active fish fighting. */
  fighting: boolean;
  /** Perceived rotational resistance 0..1 based on drag %, fish weight/species, and tension. */
  crankResistance?: number;
  /** Negative back-torque angular velocity rad/s during fish surge. */
  backTorqueRadS?: number;
  /** Active drag slip intensity 0..1. */
  dragSlipIntensity?: number;
  /** Brief fight warning cue ('none' | 'slack' | 'snap' | 'surge_slip'). */
  fightWarning?: FightWarningType;
  /** Called with signed angular velocity in rad/s (+ clockwise reel in, - CCW ease). */
  onVelocityChange: (radPerSec: number) => void;
}

const MAX_CW_RAD_S = 22;
const MAX_CCW_RAD_S = -12;

function shortestAngleDelta(nextRad: number, prevRad: number): number {
  const diff = nextRad - prevRad;
  return Math.atan2(Math.sin(diff), Math.cos(diff));
}

export const RotaryReelCrank: React.FC<RotaryReelCrankProps> = ({
  engineVelocityRadS,
  tension,
  fishSurging,
  lineDistanceM,
  fighting,
  crankResistance = 0,
  backTorqueRadS = 0,
  dragSlipIntensity = 0,
  fightWarning = 'none',
  onVelocityChange,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const armRef = useRef<SVGGElement | null>(null);
  const angleRef = useRef<number>(-Math.PI * 0.25);
  const draggingRef = useRef<boolean>(false);
  const pointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const lastMoveTimeRef = useRef<number>(0);
  const smoothedVelRef = useRef<number>(0);
  const engineVelRef = useRef<number>(engineVelocityRadS);
  const resistanceRef = useRef<number>(crankResistance);
  const backTorqueRef = useRef<number>(backTorqueRadS);
  const slipRef = useRef<number>(dragSlipIntensity);
  const surgingRef = useRef<boolean>(fishSurging);
  const onVelocityChangeRef = useRef(onVelocityChange);
  engineVelRef.current = engineVelocityRadS;
  resistanceRef.current = crankResistance;
  backTorqueRef.current = backTorqueRadS;
  slipRef.current = dragSlipIntensity;
  surgingRef.current = fishSurging;
  onVelocityChangeRef.current = onVelocityChange;

  const [isDragging, setIsDragging] = useState(false);

  // Sync visual crank arm rotation with manual drag, resistance lag, surge back-spin & keyboard input
  useEffect(() => {
    let rafId = 0;
    let prevTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;

      const slip = slipRef.current;
      const backTorque = backTorqueRef.current;

      if (draggingRef.current) {
        // Stop reeling cleanly when finger/mouse pauses on the dial
        if (ts - lastMoveTimeRef.current > 65 && Math.abs(smoothedVelRef.current) > 0) {
          smoothedVelRef.current *= Math.exp(-18 * dt);
          if (Math.abs(smoothedVelRef.current) < 0.15) {
            smoothedVelRef.current = 0;
          }
          onVelocityChangeRef.current(smoothedVelRef.current);
        }
        // Subtle tactile back-spin slip even while thumb pauses or turns lightly during a strong surge
        if (surgingRef.current && backTorque < -0.5 && smoothedVelRef.current < 5.5) {
          const slipStep = backTorque * (smoothedVelRef.current < 0.5 ? 0.65 : 0.25) * dt;
          angleRef.current += slipStep;
        }
      } else {
        // Animate smoothly from keyboard crank/ease/back-spin velocity reported by engine
        const extVel = engineVelRef.current;
        if (Math.abs(extVel) > 0.08) {
          angleRef.current += extVel * dt;
        }
      }

      if (armRef.current) {
        // Add subtle physical chatter on the handle when drag is actively slipping
        const chatterDeg =
          slip > 0.12 ? Math.sin(ts * 0.095) * (1.2 + slip * 3.4) : 0;
        const deg = (angleRef.current * 180) / Math.PI + chatterDeg;
        armRef.current.setAttribute('transform', `rotate(${deg} 50 50)`);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const computePointerAngle = (
    clientX: number,
    clientY: number
  ): { angle: number; dist: number; radius: number } | null => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    return {
      angle: Math.atan2(dy, dx),
      dist: Math.hypot(dx, dy),
      radius: Math.min(rect.width, rect.height) * 0.5,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const info = computePointerAngle(e.clientX, e.clientY);
    if (!info) return;

    draggingRef.current = true;
    pointerIdRef.current = e.pointerId;
    lastAngleRef.current = info.angle;
    lastTimeRef.current = performance.now();
    lastMoveTimeRef.current = performance.now();
    smoothedVelRef.current = 0;
    setIsDragging(true);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
    e.preventDefault();
    e.stopPropagation();

    const info = computePointerAngle(e.clientX, e.clientY);
    const minRadius = info ? Math.max(8, info.radius * 0.2) : 8;
    if (!info || info.dist < minRadius) return;

    const now = performance.now();
    const dt = Math.max(0.008, Math.min(0.08, (now - lastTimeRef.current) / 1000));
    const deltaRad = shortestAngleDelta(info.angle, lastAngleRef.current);

    if (Math.abs(deltaRad) > 0.005) {
      // Apply subtle rotational resistance lag when turning clockwise under heavy fish load
      const visualScale = deltaRad > 0 ? 1 - resistanceRef.current * 0.52 : 1;
      angleRef.current += deltaRad * visualScale;
      const rawVel = deltaRad / dt;
      const clampedVel = Math.max(MAX_CCW_RAD_S, Math.min(MAX_CW_RAD_S, rawVel));
      smoothedVelRef.current = smoothedVelRef.current * 0.35 + clampedVel * 0.65;
      onVelocityChange(smoothedVelRef.current);
      lastMoveTimeRef.current = now;
    }

    lastAngleRef.current = info.angle;
    lastTimeRef.current = now;
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || e.pointerId !== pointerIdRef.current) return;
    draggingRef.current = false;
    pointerIdRef.current = null;
    smoothedVelRef.current = 0;
    setIsDragging(false);
    onVelocityChange(0);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const velNorm = Math.min(1, Math.abs(engineVelocityRadS) / 16);
  const isCW = engineVelocityRadS > 0.35;
  const isCCW = engineVelocityRadS < -0.35;
  const isBackSpinning = fishSurging && dragSlipIntensity > 0.25 && engineVelocityRadS < -0.25;

  const arcCircumference = 2 * Math.PI * 42;
  const arcDash = Math.max(0, Math.min(1, velNorm)) * arcCircumference;

  let activeColor = '#5a9b8e';
  if (fightWarning === 'snap' || tension > 0.84) {
    activeColor = '#ef4444';
  } else if (fightWarning === 'jump') {
    activeColor = '#38bdf8';
  } else if (fightWarning === 'thrash') {
    activeColor = '#f59e0b';
  } else if (fightWarning === 'snag') {
    activeColor = '#eab308';
  } else if (fightWarning === 'surge_slip' || isBackSpinning) {
    activeColor = '#f97316';
  } else if (fightWarning === 'slack') {
    activeColor = '#60a5fa';
  } else if (isCCW) {
    activeColor = '#8aa8c4';
  } else if (isCW) {
    if (fishSurging || tension > 0.62) activeColor = '#f59e0b';
    else activeColor = '#d4a853';
  }

  let labelText = fighting ? 'Pusing Mesin' : 'Karau Tali';
  if (fightWarning === 'snap') labelText = 'Risiko Putus!';
  else if (fightWarning === 'jump') labelText = 'Ikan Meloncat!';
  else if (fightWarning === 'thrash') labelText = 'Meronta Kuat!';
  else if (fightWarning === 'snag') labelText = 'Sangkut! Longgar / A·D';
  else if (isBackSpinning || fightWarning === 'surge_slip') labelText = 'Brek Gelincir!';
  else if (fightWarning === 'slack') labelText = 'Kendur Sekejap!';
  else if (isCCW) labelText = 'Longgar Tali';
  else if (isCW) labelText = crankResistance > 0.58 ? 'Tarikan Berat' : 'Menggulung';

  return (
    <div className="kp-crank-interactive flex flex-col items-center gap-0.5 select-none shrink-0">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Pemegang mesin pancing. Pusing ikut jam untuk karau masuk, lawan jam untuk longgarkan tali. Kekunci: tahan R atau Anak Panah Atas untuk karau, Space untuk longgar."
        aria-valuemin={MAX_CCW_RAD_S}
        aria-valuemax={MAX_CW_RAD_S}
        aria-valuenow={Math.round(engineVelocityRadS * 10) / 10}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        className={`kp-crank-dial ${fighting ? 'is-fighting' : ''} relative touch-none cursor-grab active:cursor-grabbing rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f0cb78]`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-xl">
          <defs>
            <radialGradient id="reelHousing" cx="50%" cy="42%" r="54%">
              <stop offset="0%" stopColor="#26332c" />
              <stop offset="72%" stopColor="#121a15" />
              <stop offset="100%" stopColor="#0a0f0c" />
            </radialGradient>
            <linearGradient id="brassArm" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f0cb78" />
              <stop offset="55%" stopColor="#c49540" />
              <stop offset="100%" stopColor="#856224" />
            </linearGradient>
            <radialGradient id="knobCork" cx="40%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#d1ad7a" />
              <stop offset="65%" stopColor="#8f6b41" />
              <stop offset="100%" stopColor="#4f3922" />
            </radialGradient>
          </defs>

          {/* Outer machined rim */}
          <circle
            cx="50"
            cy="50"
            r="47"
            fill="url(#reelHousing)"
            stroke={isDragging || Math.abs(engineVelocityRadS) > 0.35 ? activeColor : 'rgba(212,168,83,0.42)'}
            strokeWidth={isDragging ? 2.4 : 1.5}
          />

          {/* Subtle knurled ticks around spool perimeter */}
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            const x1 = 50 + Math.cos(a) * 37.5;
            const y1 = 50 + Math.sin(a) * 37.5;
            const x2 = 50 + Math.cos(a) * 41;
            const y2 = 50 + Math.sin(a) * 41;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="rgba(255,255,255,0.18)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            );
          })}

          {/* Dynamic angular velocity progress arc */}
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="3.2"
          />
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={activeColor}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeDasharray={`${arcDash} ${arcCircumference}`}
            transform="rotate(-90 50 50)"
          />

          {/* Subtle CW direction guide chevron at top-right */}
          <path
            d="M 65 20 A 32 32 0 0 1 78 33"
            fill="none"
            stroke="rgba(240,203,120,0.52)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <polygon points="79,35 79,29 74,33" fill="rgba(240,203,120,0.62)" />

          {/* Center hub housing */}
          <circle
            cx="50"
            cy="50"
            r="17"
            fill="#141e18"
            stroke="rgba(212,168,83,0.5)"
            strokeWidth="1.2"
          />

          {/* Rotating crank arm + machined cork knob */}
          <g ref={armRef} transform="rotate(-45 50 50)">
            {/* Counter-balance tail */}
            <rect x="38" y="47" width="12" height="6" rx="3" fill="#2c3531" stroke="#48544f" strokeWidth="0.6" />
            {/* Main brass arm */}
            <rect x="47" y="45.8" width="35" height="8.4" rx="4.2" fill="url(#brassArm)" stroke="#4f3914" strokeWidth="0.8" />
            {/* Center axle cap */}
            <circle cx="50" cy="50" r="6" fill="#2a332e" stroke="#f0cb78" strokeWidth="1.2" />
            <circle cx="50" cy="50" r="2.2" fill="#d4a853" />
            {/* Tactile spinning knob */}
            <circle cx="80" cy="50" r="10.2" fill="url(#knobCork)" stroke="#f0cb78" strokeWidth="1.6" />
            <circle cx="80" cy="50" r="3.4" fill="#1b241f" stroke="rgba(255,255,255,0.28)" strokeWidth="0.7" />
          </g>
        </svg>

        {/* Static readable hub distance readout (pointer-events-none so dragging works anywhere!) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="mt-[28%] rounded bg-[#0a0f0c]/90 px-1.5 py-0.5 text-center font-mono-num text-[9px] sm:text-[10px] font-semibold leading-none text-[#eef2ee] border border-white/10">
            {lineDistanceM.toFixed(1)}m
          </div>
        </div>
      </div>

      {/* Quiet label underneath */}
      <div className="flex max-w-[132px] items-center justify-center gap-1 rounded bg-[#0a0f0c]/75 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-medium leading-none tracking-wide text-[#cfd8d0] whitespace-nowrap">
        <span
          className={`truncate ${fightWarning !== 'none' || isBackSpinning ? 'font-semibold' : ''}`}
          style={{
            color:
              isCW || isCCW || fightWarning !== 'none' || isBackSpinning
                ? activeColor
                : undefined,
          }}
        >
          {labelText}
        </span>
        <span aria-hidden="true" className="kp-crank-keyhint text-white/30">·</span>
        <span className="kp-crank-keyhint font-mono-num text-[#9da8a0]">R / ↑</span>
      </div>
    </div>
  );
};
