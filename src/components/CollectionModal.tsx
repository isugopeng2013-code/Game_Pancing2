import React, { useMemo, useState } from 'react';
import { Trophy, X } from 'lucide-react';
import { FISH_LIST, FUTURE_CATALOG_SPECIES } from '../game/data';
import { FishSpecies, PlayerProgress } from '../game/types';

interface CollectionModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

const DEPTH_ZONE_LABEL: Record<string, string> = {
  bottom: 'Dasar',
  mid: 'Pertengahan',
  surface: 'Permukaan',
};

type EcoFilter = 'semua' | 'asli' | 'terancam' | 'invasif' | 'bonus';

function getEcoBadge(sp: FishSpecies): { label: string; cls: string } {
  if (sp.ecoStatus === 'bonus') {
    return { label: 'Haiwan Ajaib · Bonus', cls: 'bg-[#1c2836] text-[#8fe4ea] border border-[#4fd1d9]/50' };
  }
  if (sp.ecoStatus === 'terancam') {
    return { label: 'Terancam · Bernilai', cls: 'bg-[#3d2e14] text-[#f6cb6a] border border-[#d4a853]/45' };
  }
  if (sp.ecoStatus === 'invasif') {
    return { label: 'Invasif · Pendatang', cls: 'bg-[#3b1c19] text-[#f3a095] border border-[#d96254]/45' };
  }
  if (sp.alsoSensitive) {
    return { label: 'Asli · Perlu Perhatian', cls: 'bg-[#2e2d15] text-[#e8d580] border border-[#c9b458]/40' };
  }
  return { label: 'Asli Tempatan', cls: 'bg-[#173022] text-[#92dfb3] border border-[#4ca973]/40' };
}

export const CollectionModal: React.FC<CollectionModalProps> = ({ progress, onClose }) => {
  const [view, setView] = useState<'caught' | 'catalog'>('caught');
  const [ecoFilter, setEcoFilter] = useState<EcoFilter>('semua');

  const counts = useMemo(() => {
    const asli = FISH_LIST.filter((s) => s.ecoStatus === 'asli').length;
    const terancam = FISH_LIST.filter((s) => s.ecoStatus === 'terancam' || s.alsoSensitive).length;
    const invasif = FISH_LIST.filter((s) => s.ecoStatus === 'invasif').length;
    const bonus = FISH_LIST.filter((s) => s.ecoStatus === 'bonus').length;
    return { total: FISH_LIST.length, asli, terancam, invasif, bonus };
  }, []);

  const filteredSpecies = useMemo(() => {
    if (ecoFilter === 'semua') return FISH_LIST;
    if (ecoFilter === 'terancam') return FISH_LIST.filter((s) => s.ecoStatus === 'terancam' || s.alsoSensitive);
    return FISH_LIST.filter((s) => s.ecoStatus === ecoFilter);
  }, [ecoFilter]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f1712]">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0]">
              Koleksi &amp; Rekod Ikan
            </h2>
            <p className="text-xs text-[#aeb9b0]">
              <span className="font-mono-num">{progress.totalLanded}</span> jumlah tangkapan ·{' '}
              <span className="font-mono-num">
                {Object.keys(progress.bestCatchBySpecies).length}/{FISH_LIST.length}
              </span>{' '}
              spesies Kampung Pisang direkodkan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup koleksi"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 border-b border-white/10 bg-[#0c130f] px-4 py-2">
          <button
            type="button"
            onClick={() => setView('caught')}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              view === 'caught' ? 'bg-[#1f2e25] text-[#f0cb78]' : 'text-[#aeb9b0] hover:text-white'
            }`}
          >
            Spesies Aktif ({FISH_LIST.length}) &amp; Log
          </button>
          <button
            type="button"
            onClick={() => setView('catalog')}
            className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              view === 'catalog' ? 'bg-[#1f2e25] text-[#f0cb78]' : 'text-[#aeb9b0] hover:text-white'
            }`}
          >
            Ekosistem &amp; Akan Datang ({FUTURE_CATALOG_SPECIES.length})
          </button>
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-4 sm:p-5">
          {view === 'caught' ? (
            <div className="space-y-6">
              {/* Ecosystem Category Filters */}
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'semua', label: `Semua (${counts.total})` },
                    { id: 'asli', label: `Asli Tempatan (${counts.asli})` },
                    { id: 'terancam', label: `Terancam / Bernilai (${counts.terancam})` },
                    { id: 'invasif', label: `Pendatang / Invasif (${counts.invasif})` },
                    { id: 'bonus', label: `Haiwan Ajaib (${counts.bonus})` },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setEcoFilter(item.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      ecoFilter === item.id
                        ? 'border-[#d4a853]/70 bg-[#1e2d23] text-[#f0cb78]'
                        : 'border-white/12 bg-[#131d17] text-[#b4bfb6] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Active Playable Species Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredSpecies.map((sp) => {
                  const best = progress.bestCatchBySpecies[sp.id];
                  const badge = getEcoBadge(sp);
                  return (
                    <div
                      key={sp.id}
                      className={`flex flex-col justify-between rounded-lg border p-4 ${
                        best ? 'border-[#d4a853]/60 bg-[#17231c]' : 'border-white/12 bg-[#131d17]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                                {badge.label}
                              </span>
                            </div>
                            <h3 className="font-display text-xl font-bold text-[#f2f4f0] truncate">
                              {sp.localName}
                            </h3>
                            <p className="text-[11px] italic text-[#9da8a0] truncate">{sp.scientificName}</p>
                          </div>
                          {best && <Trophy className="w-4 h-4 text-[#f0cb78] shrink-0 mt-1" />}
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-[#bcc6be]">
                          {sp.description}
                        </p>
                      </div>

                      <div className="mt-3.5 space-y-1 border-t border-white/10 pt-2.5 text-xs font-mono-num">
                        <div className="flex justify-between">
                          <span className="text-[#8c978e]">Rekod Berat</span>
                          <span className="text-[#eef2ee]">
                            {best ? `${best.weightKg.toFixed(2)} kg` : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#8c978e]">Rekod Panjang</span>
                          <span className="text-[#eef2ee]">
                            {best ? `${best.lengthCm} cm` : '—'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#8c978e]">Zon Habitat</span>
                          <span className="text-[#d4a853]">{DEPTH_ZONE_LABEL[sp.depthZone] ?? sp.depthZone}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Recent Catch History */}
              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-[#f2f4f0] mb-3">
                  Tangkapan Terkini
                </h3>
                {progress.catches.length === 0 ? (
                  <p className="rounded-lg border border-white/10 bg-[#131d17] p-6 text-center text-sm text-[#9da8a0]">
                    Belum ada ikan direkodkan. Lontar pancing ke perairan Kampung Pisang untuk mencatat spesies asli, terancam atau invasif pertama anda.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#141f18] text-[#aeb9b0]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Spesies</th>
                          <th className="px-4 py-2.5 font-medium">Pemancing</th>
                          <th className="px-4 py-2.5 font-medium">Berat</th>
                          <th className="px-4 py-2.5 font-medium">Panjang</th>
                          <th className="px-4 py-2.5 font-medium">Umpan</th>
                          <th className="px-4 py-2.5 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8 bg-[#101813]">
                        {progress.catches.slice(0, 25).map((c) => (
                          <tr key={c.id} className="hover:bg-[#16211b]">
                            <td className="px-4 py-2.5 font-semibold text-[#f2f4f0]">
                              {c.speciesName}
                            </td>
                            <td className="px-4 py-2.5 text-[#cfd8d0]">
                              {c.anglerName || progress.playerProfile.name}
                            </td>
                            <td className="px-4 py-2.5 font-mono-num text-[#eef2ee]">
                              {c.weightKg.toFixed(2)} kg
                            </td>
                            <td className="px-4 py-2.5 font-mono-num text-[#eef2ee]">{c.lengthCm} cm</td>
                            <td className="px-4 py-2.5 text-[#aeb9b0]">{c.baitUsed}</td>
                            <td className="px-4 py-2.5 text-right text-[#d4a853]">
                              {c.released ? 'Dilepaskan' : `+RM ${c.rewardRm}`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Sungai Perak Ecosystem Overview */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="rounded-lg border border-[#4ca973]/40 bg-[#122118] p-4">
                  <h4 className="font-display text-lg font-bold text-[#92dfb3]">Ikan Asli Tempatan</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#c6d6cc]">
                    Lampam, Baung, Sebarau, Tengalan, Kerai, Jelawat, Kalui, Haruan, Toman, Bujuk, Kelabau, Tapah, Loma, Puyu, Sepat, Seluang, Pelaga, Keli Kampung, Tilan, Ketutu, Tengas &amp; Belida.
                  </p>
                </div>
                <div className="rounded-lg border border-[#d4a853]/45 bg-[#201b10] p-4">
                  <h4 className="font-display text-lg font-bold text-[#f6cb6a]">Terancam / Bernilai Tinggi</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#ddd4bb]">
                    Kelah, Temoleh, Kelisa, Patin Buah serta populasi liar Bujuk dan Lampam Sungai. Melepaskannya semula memberi bonus pemuliharaan tinggi!
                  </p>
                </div>
                <div className="rounded-lg border border-[#d96254]/45 bg-[#211413] p-4">
                  <h4 className="font-display text-lg font-bold text-[#f3a095]">Pendatang / Invasif</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#dec4c0]">
                    Tilapia Hitam, Lampam Siam, Peacock Bass, Baung Ekor Merah, Jelawat Siam, Keli Afrika, Patin Siam, Tongsan, Pacu, Rohu, Ikan Mas, Patin Mekong &amp; Arapaima (+20% bonus simpan!).
                  </p>
                </div>
                <div className="rounded-lg border border-[#4fd1d9]/45 bg-[#112026] p-4">
                  <h4 className="font-display text-lg font-bold text-[#8fe4ea]">Haiwan Ajaib / Bonus</h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#c2e4e8]">
                    Udang Galah (+35% simpan), Kura-Kura Katup, Labi-Labi, Biawak Air dan Ular Air (+30% bonus lepas!). Tarikan penuh tenaga &amp; suka lari ke reba.
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-[#f2f4f0] mb-3">
                  Spesies Akan Datang
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {FUTURE_CATALOG_SPECIES.map((sp) => (
                    <div
                      key={sp.localName}
                      className="rounded-lg border border-white/10 bg-[#131d17] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display text-lg font-bold text-[#eef2ee]">{sp.localName}</h4>
                        <span className="text-[11px] text-[#8c978e]">{sp.note}</span>
                      </div>
                      <p className="text-[11px] italic text-[#9da8a0]">{sp.scientificName}</p>
                      <p className="mt-1.5 text-xs text-[#cfd8d0]">{sp.group}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
