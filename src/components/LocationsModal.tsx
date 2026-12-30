import React, { useState } from 'react';
import { Anchor, Compass, MapPin, X } from 'lucide-react';
import { getLocation, LOCATIONS } from '../game/data';
import { LocationInfo } from '../game/types';

interface LocationsModalProps {
  selectedLocationId: string;
  onClose: () => void;
  onLaunchLocation: (locationId: string) => void;
}

const WATER_TYPE_LABEL: Record<string, string> = {
  River: 'Sungai',
  'Mining Lake': 'Lombong',
  Reservoir: 'Takungan',
};

export const LocationsModal: React.FC<LocationsModalProps> = ({
  selectedLocationId,
  onClose,
  onLaunchLocation,
}) => {
  const [selectedLoc, setSelectedLoc] = useState<LocationInfo>(() => getLocation(selectedLocationId));
  const isCurrentActive = selectedLoc.id === selectedLocationId;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f1712]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0]">
              Peta Memancing Kampung Pisang
            </h2>
            <p className="text-xs text-[#aeb9b0]">
              Batu Gajah, Perak · Semua 8 lokasi boleh dipilih dan dimainkan dengan bentuk muka bumi &amp; air 3D berbeza.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup peta lokasi"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="custom-scroll grid flex-1 grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto p-5">
          {/* Stylized kampung water map */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="relative h-72 sm:h-80 w-full overflow-hidden rounded-lg border border-white/12 bg-[#14201a]">
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="riverGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#265249" />
                    <stop offset="100%" stopColor="#1b3a34" />
                  </linearGradient>
                </defs>
                {/* Background terrain grid contour lines */}
                <path d="M0,20 Q30,12 60,22 T100,18" fill="none" stroke="#26382d" strokeWidth="0.6" />
                <path d="M0,78 Q35,68 65,80 T100,72" fill="none" stroke="#26382d" strokeWidth="0.6" />
                {/* Railway line track hint on left */}
                <line x1="12" y1="0" x2="18" y2="100" stroke="#626965" strokeWidth="1.0" strokeDasharray="2,2" />
                {/* Sungai Kinta curve */}
                <path
                  d="M0,45 C22,42 36,52 52,49 C68,46 82,36 100,40"
                  fill="none"
                  stroke="url(#riverGrad)"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                {/* Mining lake shapes matching distinct water moods */}
                <ellipse cx="24" cy="32" rx="7" ry="4.5" fill="#17383b" />
                <ellipse cx="68" cy="28" rx="8" ry="4.5" fill="#355237" />
                <ellipse cx="74" cy="62" rx="6.5" ry="4" fill="#225747" />
                <ellipse cx="30" cy="70" rx="6" ry="3.8" fill="#286b65" />
                <ellipse cx="56" cy="78" rx="9" ry="5" fill="#1e4659" />
                <ellipse cx="16" cy="56" rx="4.5" ry="3" fill="#27423c" />
              </svg>

              <div className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#aeb9b0]">
                <Compass className="w-3.5 h-3.5 text-[#d4a853]" />
                Perairan Kampung Pisang (8 Lokasi Aktif)
              </div>

              {LOCATIONS.map((loc) => {
                const isSel = selectedLoc.id === loc.id;
                const isActive = selectedLocationId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedLoc(loc)}
                    style={{ left: `${loc.mapX}%`, top: `${loc.mapY}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border transition-transform cursor-pointer ${
                      isActive
                        ? 'border-white bg-[#e8bf62] text-[#0b120e] shadow-lg'
                        : 'border-[#f0cb78] bg-[#d4a853] text-[#0b120e]'
                    } ${isSel ? 'scale-125 ring-2 ring-[#f0cb78]/70 z-10' : 'hover:scale-110'}`}
                    title={loc.name}
                  >
                    <MapPin className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>

            {/* Spot selector list */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {LOCATIONS.map((loc) => {
                const isSel = selectedLoc.id === loc.id;
                const isActive = selectedLocationId === loc.id;
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => setSelectedLoc(loc)}
                    className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                      isSel
                        ? 'border-[#d4a853] bg-[#1a261f] text-[#f2f4f0]'
                        : 'border-white/10 bg-[#131d17] text-[#c7d1c8] hover:border-white/25'
                    }`}
                  >
                    <span className="truncate text-xs font-medium">{loc.name}</span>
                    <span
                      className={`shrink-0 text-[11px] font-medium ${
                        isActive ? 'text-emerald-300' : 'text-[#f0cb78]'
                      }`}
                    >
                      {isActive ? 'Aktif' : 'Boleh Main'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Location Details */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-lg border border-white/12 bg-[#131d17] p-5">
            <div>
              <div className="text-xs font-medium text-[#d4a853]">
                {WATER_TYPE_LABEL[selectedLoc.waterType] ?? selectedLoc.waterType} · {selectedLoc.difficultyLabel}
              </div>
              <h3 className="mt-1 font-display text-3xl font-bold leading-tight text-[#f2f4f0]">
                {selectedLoc.name}
              </h3>
              <p className="mt-0.5 text-xs text-[#aeb9b0]">{selectedLoc.subtitle}</p>
              <p className="mt-3 text-sm leading-relaxed text-[#cfd8d0]">
                {selectedLoc.atmosphere}
              </p>

              <div className="mt-5 space-y-3 border-t border-white/10 pt-4 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-[#8c978e]">Julat Kedalaman</span>
                  <span className="font-mono-num text-[#eef2ee]">{selectedLoc.depthMeters}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8c978e]">Dasar &amp; Struktur</span>
                  <span className="text-right text-[#eef2ee]">{selectedLoc.bottomType}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[#8c978e]">Spesies Sasaran</span>
                  <span className="text-right text-[#eef2ee]">{selectedLoc.speciesList.join(' · ')}</span>
                </div>
              </div>

              {selectedLoc.isDraftName && (
                <p className="mt-4 text-xs leading-relaxed text-[#d4a853]">
                  Nama lokasi sementara — tertakluk kepada pengesahan penduduk Kampung Pisang.
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => onLaunchLocation(selectedLoc.id)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#d4a853] px-3 py-3 text-sm font-bold text-[#0b120e] hover:bg-[#e3ba68] cursor-pointer"
              >
                <Anchor className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isCurrentActive ? `Pancing di ${selectedLoc.name}` : `Pergi ke ${selectedLoc.name}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
