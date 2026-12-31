import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide once already running as an installed standalone PWA
  if (isInstalled) return null;

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-md border border-[#d4a853]/65 bg-[#1a261f] text-[#f0cb78] hover:bg-[#24342b] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-xs font-semibold' : 'px-4 py-2 text-sm font-semibold'
        }`}
      >
        <Download className="w-4 h-4" />
        {isInstallable ? 'Pasang App' : isIOS ? 'Pasang (iOS)' : 'Pasang App'}
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#d4a853]/45 bg-[#121a15] p-5 text-[#eef2ee] shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#f0cb78]" />
                <h3 className="font-display text-xl font-bold tracking-wide">
                  {isIOS ? 'Pasang di iPhone / iPad' : 'Pasang App ke Telefon'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Tutup"
                className="p-1 text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isIOS ? (
              <p className="mt-3 text-sm leading-relaxed text-[#cfd8d0]">
                1. Buka pautan permainan dalam <strong>Safari</strong>.
                <br />
                2. Ketik butang <strong>Kongsi (Share)</strong>.
                <br />
                3. Tatal ke bawah dan pilih <strong>Tambah ke Skrin Utama</strong>.
              </p>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-[#cfd8d0]">
                1. Buka pautan permainan dalam <strong>Google Chrome</strong> pada telefon bimbit (bukan dalam bingkai pratonton).
                <br />
                2. Ketik menu <strong>⋮ (tiga titik)</strong> di penjuru atas.
                <br />
                3. Pilih <strong>Pasang aplikasi / Add to Home screen</strong>.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-md bg-[#d4a853] py-2.5 text-sm font-bold text-[#0b120e] hover:bg-[#e1ba6a] transition-colors cursor-pointer"
            >
              Faham
            </button>
          </div>
        </div>
      )}
    </>
  );
};
