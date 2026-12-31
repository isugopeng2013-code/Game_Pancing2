import React from 'react';

export type DalcaReason = 'big_catch' | 'tug' | 'fall' | 'test';

interface DalcaShoutOverlayProps {
  reason: DalcaReason;
  label?: string | null;
}

const SUB_COPY: Record<DalcaReason, string> = {
  big_catch: 'LESEN BESAR KOME!',
  tug: 'TARIK BELAKANG!',
  fall: 'GEDEBUSH MASUK SUNGAI!',
  test: 'JERITAN LOGHAT PERAK',
};

export const DalcaShoutOverlay: React.FC<DalcaShoutOverlayProps> = ({ reason, label }) => {
  const isFall = reason === 'fall';
  const positionClass = isFall
    ? 'top-[calc(max(12px,var(--safe-top))+276px)]'
    : 'top-[calc(max(12px,var(--safe-top))+92px)]';

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 ${positionClass} z-[70] flex justify-center px-3`}
      aria-live="assertive"
    >
      <div className="kp-dalca-burst relative flex flex-col items-center">
        {/* Slanted comic shout banner */}
        <div className="relative -rotate-3 rounded-xl border-[3px] border-[#3d1600] bg-gradient-to-br from-[#ffde3b] via-[#ff9d1a] to-[#e6391f] px-5 py-2 shadow-[0_6px_0_#3d1600,0_14px_30px_rgba(0,0,0,0.62)]">
          {/* Comic speed spike accents */}
          <span
            aria-hidden="true"
            className="absolute -left-2.5 -top-2.5 text-lg font-black text-[#fff3a1] drop-shadow-[0_2px_0_#3d1600]"
          >
            ✦
          </span>
          <span
            aria-hidden="true"
            className="absolute -right-2.5 -bottom-2 text-lg font-black text-[#fff3a1] drop-shadow-[0_2px_0_#3d1600]"
          >
            ✦
          </span>

          <div className="kp-dalca-text font-display text-center text-[clamp(26px,7.2vw,42px)] font-black uppercase tracking-wider leading-[0.95] text-[#fffbe0]">
            DALCA, DALCA KOMEE!!
          </div>
          <div className="mt-1 flex justify-center">
            <span className="rounded bg-[#3d1600] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#ffe875]">
              {label || SUB_COPY[reason]}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
