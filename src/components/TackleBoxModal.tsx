import React, { useState } from 'react';
import { Check, ShoppingBag, X } from 'lucide-react';
import { BAITS, LINES, REELS, RODS } from '../game/data';
import { PlayerProgress } from '../game/types';

type TackleTab = 'rods' | 'reels' | 'lines' | 'baits';

interface TackleBoxModalProps {
  progress: PlayerProgress;
  onClose: () => void;
  onEquipRod: (id: string) => void;
  onBuyRod: (id: string, price: number) => void;
  onEquipReel: (id: string) => void;
  onBuyReel: (id: string, price: number) => void;
  onEquipLine: (id: string) => void;
  onBuyLine: (id: string, price: number) => void;
  onEquipBait: (id: string) => void;
  onBuyBait: (id: string, price: number) => void;
}

const CATEGORY_LABEL: Record<string, string> = {
  'Natural Bait': 'Umpan Semula Jadi',
  'Artificial Lure': 'Gewang Tiruan',
  'Live Bait': 'Umpan Hidup',
};

const POWER_LABEL: Record<string, string> = {
  Light: 'Ringan',
  Medium: 'Sederhana',
  'Medium-Heavy': 'Sederhana-Berat',
};

const MATERIAL_LABEL: Record<string, string> = {
  Monofilament: 'Monofilamen',
  Fluorocarbon: 'Fluorokarbon',
  Braided: 'Sulam (Braided)',
};

export const TackleBoxModal: React.FC<TackleBoxModalProps> = ({
  progress,
  onClose,
  onEquipRod,
  onBuyRod,
  onEquipReel,
  onBuyReel,
  onEquipLine,
  onBuyLine,
  onEquipBait,
  onBuyBait,
}) => {
  const [tab, setTab] = useState<TackleTab>('baits');

  const tabs: { id: TackleTab; label: string }[] = [
    { id: 'baits', label: 'Umpan & Gewang' },
    { id: 'rods', label: 'Joran' },
    { id: 'reels', label: 'Mesin' },
    { id: 'lines', label: 'Tali' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-6">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-white/15 bg-[#0f1712]">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f2f4f0]">
              Kotak Alatan &amp; Kedai
            </h2>
            <p className="text-xs text-[#aeb9b0]">
              Baki: <span className="font-mono-num font-semibold text-[#f0cb78]">RM {progress.coinsRm}</span> · Tukar kelengkapan bila-bila masa tanpa meninggalkan Kampung Pisang.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kotak alatan"
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#16201a] text-[#eef2ee] hover:border-[#d4a853]/60 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-white/10 bg-[#0c130f] px-4 py-2 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#1f2e25] text-[#f0cb78]'
                  : 'text-[#aeb9b0] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="custom-scroll flex-1 overflow-y-auto p-5">
          {tab === 'baits' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BAITS.map((bait) => {
                const owned = progress.ownedBaitIds.includes(bait.id);
                const equipped = progress.equippedBaitId === bait.id;
                const canAfford = progress.coinsRm >= bait.priceRm;
                return (
                  <div
                    key={bait.id}
                    className={`flex flex-col justify-between rounded-lg border p-4 ${
                      equipped ? 'border-[#d4a853] bg-[#1a261f]' : 'border-white/12 bg-[#131d17]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-xl font-bold text-[#f2f4f0]">
                            {bait.name}
                          </h3>
                          <p className="text-[11px] text-[#d4a853]">
                            {CATEGORY_LABEL[bait.category] ?? bait.category} · {bait.targetText}
                          </p>
                        </div>
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/25 mt-1"
                          style={{ backgroundColor: bait.color }}
                        />
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#bcc6be]">
                        {bait.description}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between pt-3 border-t border-white/10">
                      <span className="font-mono-num text-xs text-[#aeb9b0]">
                        {owned ? 'Dimiliki' : `RM ${bait.priceRm}`}
                      </span>
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f0cb78]">
                          <Check className="w-3.5 h-3.5" /> Dipasang
                        </span>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipBait(bait.id)}
                          className="rounded-md bg-[#23342a] px-3.5 py-1.5 text-xs font-semibold text-[#eef2ee] hover:bg-[#2d4236] cursor-pointer"
                        >
                          Pasang
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyBait(bait.id, bait.priceRm)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-3.5 py-1.5 text-xs font-bold text-[#0b120e] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Beli RM {bait.priceRm}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'rods' && (
            <div className="grid grid-cols-1 gap-3">
              {RODS.map((rod) => {
                const owned = progress.ownedRodIds.includes(rod.id);
                const equipped = progress.equippedRodId === rod.id;
                const canAfford = progress.coinsRm >= rod.priceRm;
                return (
                  <div
                    key={rod.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border p-4 ${
                      equipped ? 'border-[#d4a853] bg-[#1a261f]' : 'border-white/12 bg-[#131d17]'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#f2f4f0]">{rod.name}</h3>
                      <p className="text-xs text-[#d4a853]">
                        Aksi {POWER_LABEL[rod.power] ?? rod.power} · {rod.lengthFt} · Tegangan Maks {rod.maxTensionKg} kg · Lontaran {rod.castRangeM} m
                      </p>
                      <p className="mt-1.5 text-xs text-[#bcc6be]">{rod.description}</p>
                    </div>
                    <div className="shrink-0">
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f0cb78]">
                          <Check className="w-4 h-4" /> Dipasang
                        </span>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipRod(rod.id)}
                          className="rounded-md bg-[#23342a] px-4 py-2 text-xs font-semibold text-[#eef2ee] hover:bg-[#2d4236] cursor-pointer"
                        >
                          Pasang Joran
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyRod(rod.id, rod.priceRm)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#0b120e] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Beli RM {rod.priceRm}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'reels' && (
            <div className="grid grid-cols-1 gap-3">
              {REELS.map((reel) => {
                const owned = progress.ownedReelIds.includes(reel.id);
                const equipped = progress.equippedReelId === reel.id;
                const canAfford = progress.coinsRm >= reel.priceRm;
                return (
                  <div
                    key={reel.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border p-4 ${
                      equipped ? 'border-[#d4a853] bg-[#1a261f]' : 'border-white/12 bg-[#131d17]'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#f2f4f0]">{reel.name}</h3>
                      <p className="text-xs text-[#d4a853]">
                        Saiz Spinning {reel.size} · Brek Maks {reel.maxDragKg} kg · Kelajuan Karau {reel.retrieveSpeed}
                      </p>
                      <p className="mt-1.5 text-xs text-[#bcc6be]">{reel.description}</p>
                    </div>
                    <div className="shrink-0">
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f0cb78]">
                          <Check className="w-4 h-4" /> Dipasang
                        </span>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipReel(reel.id)}
                          className="rounded-md bg-[#23342a] px-4 py-2 text-xs font-semibold text-[#eef2ee] hover:bg-[#2d4236] cursor-pointer"
                        >
                          Pasang Mesin
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyReel(reel.id, reel.priceRm)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#0b120e] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Beli RM {reel.priceRm}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'lines' && (
            <div className="grid grid-cols-1 gap-3">
              {LINES.map((line) => {
                const owned = progress.ownedLineIds.includes(line.id);
                const equipped = progress.equippedLineId === line.id;
                const canAfford = progress.coinsRm >= line.priceRm;
                return (
                  <div
                    key={line.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border p-4 ${
                      equipped ? 'border-[#d4a853] bg-[#1a261f]' : 'border-white/12 bg-[#131d17]'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-[#f2f4f0]">{line.name}</h3>
                      <p className="text-xs text-[#d4a853]">
                        {MATERIAL_LABEL[line.material] ?? line.material} · Ujian {line.testLb} lb · Kekuatan ×{line.strengthMultiplier.toFixed(2)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      {equipped ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#f0cb78]">
                          <Check className="w-4 h-4" /> Dipasang
                        </span>
                      ) : owned ? (
                        <button
                          type="button"
                          onClick={() => onEquipLine(line.id)}
                          className="rounded-md bg-[#23342a] px-4 py-2 text-xs font-semibold text-[#eef2ee] hover:bg-[#2d4236] cursor-pointer"
                        >
                          Pasang Tali
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyLine(line.id, line.priceRm)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-[#d4a853] px-4 py-2 text-xs font-bold text-[#0b120e] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          Beli RM {line.priceRm}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
