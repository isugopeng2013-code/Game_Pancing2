import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center gap-2 rounded-md border border-[#d4a853]/60 bg-[#1a261f] text-[#f0cb78] hover:bg-[#24342b] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-sm font-medium'
        }`}
      >
        <Download className="w-4 h-4" />
        Pasang Aplikasi
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center gap-2 rounded-md border border-white/20 bg-[#131d17] text-[#eef2ee] hover:border-[#d4a853]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-4 py-2 text-sm font-medium'
          }`}
        >
          <Download className="w-4 h-4" />
          Pasang pada iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-lg border border-white/15 bg-[#121a15] p-6 text-[#eef2ee]">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-xl font-semibold tracking-wide">
                  Pasang pada iPhone atau iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup"
                  className="p-1 text-white/60 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#cfd8d0]">
                1. Ketik butang <strong>Kongsi</strong> dalam Safari.
                <br />
                2. Tatal ke bawah dan pilih <strong>Tambah ke Skrin Utama</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-md bg-[#d4a853] py-2.5 text-sm font-semibold text-[#0b120e] hover:bg-[#e1ba6a] transition-colors cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
