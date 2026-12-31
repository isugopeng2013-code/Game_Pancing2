import React from 'react';
import { Smartphone, Volume2, VolumeX, X } from 'lucide-react';
import { haptics, isHapticsSupported } from '../game/haptics';
import { AudioDialogMode, CameraMode, GameSettings, TimeOfDay, VisualQuality, WeatherType } from '../game/types';
import { voiceEngine } from '../game/voice';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
  onResetProgress: () => void;
  onTestDalca?: () => void;
}

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Pagi' },
  { id: 'noon', label: 'Tengah Hari' },
  { id: 'afternoon', label: 'Petang' },
  { id: 'dusk', label: 'Senja' },
  { id: 'night', label: 'Malam' },
];

const WEATHERS: { id: WeatherType; label: string }[] = [
  { id: 'clear', label: 'Cerah' },
  { id: 'cloudy', label: 'Mendung' },
  { id: 'rain', label: 'Hujan' },
];

const QUALITIES: { id: VisualQuality; label: string; note: string }[] = [
  { id: 'low', label: 'Rendah', note: 'Sesuai untuk Android lama & jimat bateri' },
  { id: 'medium', label: 'Sederhana', note: 'Imbangan pantulan air & kabus' },
  { id: 'high', label: 'Tinggi', note: 'Kilauan air, langit & bayang penuh' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
  onResetProgress,
  onTestDalca,
}) => {
  const vibeOk = isHapticsSupported();

  const patch = (partial: Partial<GameSettings>) => {
    onUpdate({ ...settings, ...partial });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f1712]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0]">
            Tetapan &amp; Kawalan
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tetapan"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5 space-y-6 text-sm">
          {/* Audio */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#d4a853]">Audio</h3>
              <button
                type="button"
                onClick={() => patch({ muted: !settings.muted })}
                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-[#16201a] px-3 py-1.5 text-xs font-medium text-[#eef2ee] cursor-pointer"
              >
                {settings.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {settings.muted ? 'Senyap' : 'Bunyi Hidup'}
              </button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[#cfd8d0]">
                <span>Kelantangan Utama</span>
                <span className="font-mono-num">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => patch({ masterVolume: Number(e.target.value) })}
                className="brass-slider w-full"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[#cfd8d0]">
                <span>Muzik Tema</span>
                <span className="font-mono-num">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => patch({ musicVolume: Number(e.target.value) })}
                className="brass-slider w-full"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs text-[#cfd8d0]">
                <span>Suasana Sungai &amp; Kesan Bunyi</span>
                <span className="font-mono-num">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
                className="brass-slider w-full"
              />
            </label>

            <div className="pt-2 space-y-2 border-t border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#d4a853]">Mode Audio Dialog</div>
                  <div className="text-[11px] text-[#9da8a0]">
                    3 rakaman asal anda sentiasa diutamakan; mod campur menambah dialog lawak loghat Perak.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      voiceEngine.unlock();
                      void voiceEngine.play('mula', 0);
                    }}
                    className="rounded-md border border-white/15 bg-[#16201a] px-2.5 py-1.5 text-[11px] font-medium text-[#9ff7c9] hover:border-[#46b87d]/60 cursor-pointer whitespace-nowrap"
                  >
                    Uji Mula
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      voiceEngine.unlock();
                      void voiceEngine.play('dapat', 0);
                    }}
                    className="rounded-md border border-white/15 bg-[#16201a] px-2.5 py-1.5 text-[11px] font-medium text-[#9ff7c9] hover:border-[#46b87d]/60 cursor-pointer whitespace-nowrap"
                  >
                    Uji Dapat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      voiceEngine.unlock();
                      void voiceEngine.playDialog('big_record', 0, true);
                    }}
                    className="rounded-md border border-white/15 bg-[#16201a] px-2.5 py-1.5 text-[11px] font-medium text-[#f0cb78] hover:border-[#d4a853]/60 cursor-pointer whitespace-nowrap"
                  >
                    Uji Dialog
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (onTestDalca) {
                        onTestDalca();
                      } else {
                        voiceEngine.unlock();
                        void voiceEngine.playDialog('dalca', 0, true);
                      }
                    }}
                    className="rounded-md border border-[#f59e0b]/45 bg-[#2e1b08] px-2.5 py-1.5 text-[11px] font-bold text-[#fde68a] hover:border-[#fbbf24] cursor-pointer whitespace-nowrap"
                  >
                    Uji Dalca
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {
                      id: 'original_only' as AudioDialogMode,
                      label: 'Rakaman Asal Sahaja',
                      desc: 'Hanya 3 rakaman suara & ketawa asal',
                    },
                    {
                      id: 'mixed' as AudioDialogMode,
                      label: 'Campur Dialog',
                      desc: 'Rakaman asal + dialog lawak Perak',
                    },
                  ]
                ).map((opt) => {
                  const active = settings.audioDialogMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patch({ audioDialogMode: opt.id })}
                      className={`rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#d4a853] bg-[#d4a853] text-[#0b120e]'
                          : 'border-white/12 bg-[#16201a] text-[#cfd8d0] hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{opt.label}</div>
                      <div
                        className={`mt-0.5 text-[10px] leading-tight ${
                          active ? 'text-[#1c241b]' : 'text-[#8c978e]'
                        }`}
                      >
                        {opt.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Vibration */}
          <section className="space-y-2 border-t border-white/10 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-semibold text-[#d4a853]">Getaran Telefon (Haptik)</h3>
                <p className="text-xs text-[#9da8a0]">
                  {vibeOk
                    ? 'Web Vibration API dikesan untuk ragutan, larian ikan dan tangkapan.'
                    : 'Tidak disokong oleh pelayar atau peranti ini. Paling baik pada Android Chrome.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => patch({ hapticsEnabled: !settings.hapticsEnabled })}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    settings.hapticsEnabled
                      ? 'border-[#d4a853] bg-[#1a261f] text-[#f0cb78]'
                      : 'border-white/15 bg-[#131d17] text-[#9da8a0]'
                  }`}
                >
                  {settings.hapticsEnabled ? 'Hidup' : 'Mati'}
                </button>
                <button
                  type="button"
                  onClick={() => haptics.test(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#16201a] px-2.5 py-1.5 text-xs text-[#eef2ee] cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Uji
                </button>
              </div>
            </div>
          </section>

          {/* Atmosphere & Camera */}
          <section className="space-y-3 border-t border-white/10 pt-5">
            <h3 className="text-xs font-semibold text-[#d4a853]">Suasana &amp; Kamera</h3>
            <div>
              <div className="mb-1.5 text-xs text-[#cfd8d0]">Waktu</div>
              <div className="flex flex-wrap gap-1.5">
                {TIMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patch({ timeOfDay: t.id })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      settings.timeOfDay === t.id
                        ? 'bg-[#d4a853] text-[#0b120e] font-bold'
                        : 'bg-[#16201a] text-[#cfd8d0] border border-white/10'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs text-[#cfd8d0]">Cuaca</div>
              <div className="flex flex-wrap gap-1.5">
                {WEATHERS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => patch({ weather: w.id })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                      settings.weather === w.id
                        ? 'bg-[#d4a853] text-[#0b120e] font-bold'
                        : 'bg-[#16201a] text-[#cfd8d0] border border-white/10'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs text-[#cfd8d0]">Kamera Utama</div>
              <div className="flex gap-2">
                {(['third', 'first'] as CameraMode[]).map((cam) => (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => patch({ cameraDefault: cam })}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                      settings.cameraDefault === cam
                        ? 'bg-[#d4a853] text-[#0b120e] font-bold'
                        : 'bg-[#16201a] text-[#cfd8d0] border border-white/10'
                    }`}
                  >
                    {cam === 'third' ? 'Orang Ketiga' : 'Orang Pertama'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-xs text-[#cfd8d0]">Kualiti Grafik</div>
              <div className="grid grid-cols-3 gap-2">
                {QUALITIES.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => patch({ visualQuality: q.id })}
                    className={`rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      settings.visualQuality === q.id
                        ? 'bg-[#d4a853] text-[#0b120e]'
                        : 'bg-[#16201a] text-[#cfd8d0] border border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-bold leading-none">{q.label}</div>
                    <div
                      className={`mt-1 text-[10px] leading-tight ${
                        settings.visualQuality === q.id ? 'text-[#1c241b]' : 'text-[#8c978e]'
                      }`}
                    >
                      {q.note}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Controls Reference */}
          <section className="space-y-2 border-t border-white/10 pt-5 text-xs text-[#bcc6be]">
            <h3 className="font-semibold text-[#d4a853]">Panduan Kawalan</h3>
            <p>
              <strong className="text-[#eef2ee]">Komputer:</strong> Gerak tetikus atas air untuk halakan sasaran · Tekan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">1</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">2</kbd>/<kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">3</kbd> untuk Kiri/Tengah/Kanan atau <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">G</kbd> untuk Celah Batu/Kayu · Tahan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Space</kbd> untuk cas &amp; lontar · Tekan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Space</kbd> bila ikan meragut untuk sentap · Tekan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">X</kbd> tukar kedalaman · Pusing pemegang mesin mengikut arah jam (atau tahan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">R</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">↑</kbd>) untuk karau · Tahan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">B</kbd> / <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Shift</kbd> untuk <strong>Tarik Belakang</strong> supaya tidak jatuh ke sungai · Tahan <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Space</kbd> untuk kendurkan tali · <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">A/D</kbd> jalan di jeti · <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">W/S</kbd> atau <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">↓</kbd> laras brek · <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono">Q</kbd> gulung balik tali.
            </p>
            <p>
              <strong className="text-[#eef2ee]">Telefon / Sentuh:</strong> Ketik atau seret pada air untuk sasaran · Gunakan butang <strong>Kiri / Tengah / Kanan / Celah Batu/Kayu</strong> · Ketik <strong>Dalam</strong> untuk set kedalaman · Tahan <strong>Lontar</strong> dan lepas · Ketik <strong>SENTAP</strong> bila ikan meragut · Pusing <strong>engkol mesin</strong> ikut arah jam untuk karau · Tahan butang <strong>TARIK BELAKANG</strong> bila ikan menarik kuat agar bar Imbangan tidak habis &amp; jatuh sungai · Laras <strong>Brek +/-</strong> semasa lawan ikan.
            </p>
          </section>

          {/* Install PWA + Reset */}
          <section className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={onResetProgress}
              className="rounded-md border border-red-400/35 bg-red-950/30 px-3.5 py-2 text-xs font-medium text-red-200 hover:bg-red-950/60 cursor-pointer"
            >
              Set Semula Data Simpanan
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
