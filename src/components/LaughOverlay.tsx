import React from 'react';

export type LaughReason = 'fall' | 'snapped' | 'lost';

interface LaughOverlayProps {
  reason: LaughReason;
  fishName?: string | null;
  onDismiss: () => void;
}

const COPY_MAP: Record<LaughReason, { title: string; sub: string; tag: string }> = {
  fall: {
    title: 'WEK! HAHAHA!',
    sub: 'Tergolek masuk sungai la kome!',
    tag: '💦 JATUH AIR',
  },
  snapped: {
    title: 'WEK! HAHAHA!',
    sub: 'Tali putus! Kuat sangat ikan tarik!',
    tag: '✂️ TALI PUTUS',
  },
  lost: {
    title: 'WEK! HAHAHA!',
    sub: 'Ikan terlepas! Cuba lagi kome!',
    tag: '🐟 IKAN LEPAS',
  },
};

export const LaughOverlay: React.FC<LaughOverlayProps> = ({
  reason,
  fishName,
  onDismiss,
}) => {
  const copy = COPY_MAP[reason];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(max(12px,var(--safe-top))+78px)] z-[45] flex justify-center px-3">
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Tutup muka wek gelak"
        className="kp-wek-card pointer-events-auto flex flex-col items-center gap-1 rounded-2xl border-2 border-[#f4c65d]/85 bg-[#19150b]/92 px-5 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.65)] cursor-pointer max-w-[300px]"
      >
        <div className="relative flex items-center justify-center">
          {/* Comic Laughing "WEK!" Teasing Face SVG */}
          <svg
            viewBox="0 0 120 120"
            className="kp-wek-face h-20 w-20 sm:h-24 sm:w-24 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
            role="img"
            aria-label="Muka wek gelak"
          >
            {/* Head */}
            <defs>
              <radialGradient id="wekSkin" cx="38%" cy="32%" r="68%">
                <stop offset="0%" stopColor="#ffe86b" />
                <stop offset="68%" stopColor="#f5be2e" />
                <stop offset="100%" stopColor="#d98c14" />
              </radialGradient>
              <linearGradient id="wekTongue" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ff738f" />
                <stop offset="100%" stopColor="#d8335b" />
              </linearGradient>
            </defs>

            <circle cx="60" cy="60" r="49" fill="url(#wekSkin)" stroke="#6c3d00" strokeWidth="4" />

            {/* Laughing eyebrows */}
            <path d="M26 35 Q39 27 49 34" fill="none" stroke="#5a3100" strokeWidth="4" strokeLinecap="round" />
            <path d="M94 35 Q81 27 71 34" fill="none" stroke="#5a3100" strokeWidth="4" strokeLinecap="round" />

            {/* Squinting laughing > < eyes */}
            <path d="M27 43 L47 50 L28 57" fill="none" stroke="#3c1e00" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M93 43 L73 50 L92 57" fill="none" stroke="#3c1e00" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />

            {/* Rosy puffed cheeks */}
            <ellipse cx="26" cy="68" rx="9" ry="5.5" fill="#ff7a6b" opacity="0.52" />
            <ellipse cx="94" cy="68" rx="9" ry="5.5" fill="#ff7a6b" opacity="0.52" />

            {/* Laughing teardrops */}
            <g className="kp-wek-tear">
              <path d="M22 54 C14 60 11 69 17 73 C23 76 26 67 22 54 Z" fill="#5ce1ff" stroke="#187ca3" strokeWidth="1.5" />
            </g>
            <g className="kp-wek-tear kp-wek-tear-delay">
              <path d="M98 54 C106 60 109 69 103 73 C97 76 94 67 98 54 Z" fill="#5ce1ff" stroke="#187ca3" strokeWidth="1.5" />
            </g>

            {/* Huge grinning mouth */}
            <path
              d="M27 69 Q60 64 93 69 Q91 96 60 97 Q29 96 27 69 Z"
              fill="#4b111a"
              stroke="#3c1e00"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            {/* Upper teeth band */}
            <path d="M31 70 Q60 66 89 70 L87 78 Q60 76 33 78 Z" fill="#fffaf0" />

            {/* Wagging mocking tongue sticking out (WEK!) */}
            <g className="kp-wek-tongue" style={{ transformOrigin: '60px 80px' }}>
              <path
                d="M46 79 C46 108 51 116 60 116 C69 116 74 108 74 79 Z"
                fill="url(#wekTongue)"
                stroke="#7f1632"
                strokeWidth="3"
              />
              <path d="M60 82 L60 108" stroke="#a62447" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          </svg>
        </div>

        <span className="rounded-full bg-[#d9483b]/90 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-white uppercase">
          {copy.tag}
        </span>
        <div className="font-display text-2xl font-black tracking-wide text-[#ffe875] drop-shadow-[0_2px_0_rgba(84,48,0,0.95)] leading-none">
          {copy.title}
        </div>
        <div className="text-center text-xs font-bold text-[#f7f5ed] leading-snug">
          {fishName && reason !== 'fall' ? `${fishName} terlepas! ${copy.sub}` : copy.sub}
        </div>
      </button>
    </div>
  );
};
