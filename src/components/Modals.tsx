import { useState } from 'react';
import { Coins, X } from 'lucide-react';
import { ITEMS, ItemId, NpcDef, RECIPES, Recipe } from '../../shared/types.ts';
import { HudSnapshot } from '../game/engine.ts';
import { LANDMARKS } from '../game/world.ts';
import { ItemIcon } from './ItemIcon.tsx';

export type ActiveModal =
  | null
  | { kind: 'craft' }
  | { kind: 'inv' }
  | { kind: 'storage' }
  | { kind: 'map' }
  | { kind: 'chat' }
  | { kind: 'npc'; npc: NpcDef };

interface Props {
  hud: HudSnapshot;
  modal: ActiveModal;
  onClose: () => void;
  countItem: (id: ItemId) => number;
  onCraft: (recipeId: string) => void;
  onUseItem: (id: ItemId) => void;
  onBuy: (id: ItemId) => void;
  onSell: (id: ItemId) => void;
  onHeal: () => void;
  onUpgradeCore: () => void;
  onOpenStorage: () => void;
  onDeposit: (id: ItemId, count: number) => void;
  onWithdraw: (id: ItemId, count: number) => void;
  onTeleport: (landmarkId: string) => void;
  onSendChat: (text: string) => void;
}

export function GameModals({
  hud,
  modal,
  onClose,
  countItem,
  onCraft,
  onUseItem,
  onBuy,
  onSell,
  onHeal,
  onUpgradeCore,
  onOpenStorage,
  onDeposit,
  onWithdraw,
  onTeleport,
  onSendChat,
}: Props) {
  const [craftTab, setCraftTab] = useState<'semua' | Recipe['category']>('semua');
  const [chatText, setChatText] = useState('');

  if (!modal) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-black/55">
      <div className="voxel-panel w-full max-w-2xl max-h-[82vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/15 bg-slate-900/70">
          <h2 className="font-display font-bold text-lg text-amber-300 tracking-wide">
            {modal.kind === 'craft' && 'Meja Crafting'}
            {modal.kind === 'inv' && 'Tas & Perlengkapan'}
            {modal.kind === 'storage' && 'Gudang Logistik (Penyimpanan Bersama)'}
            {modal.kind === 'map' && 'Peta Dunia & Lokasi Penting'}
            {modal.kind === 'chat' && `Chat Ruang ${hud.roomId}`}
            {modal.kind === 'npc' && `${modal.npc.name} — ${modal.npc.roleLabel}`}
          </h2>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 text-xs font-mono-num text-amber-300 font-bold">
              <Coins className="w-3.5 h-3.5" /> {hud.coins}
            </span>
            <button
              onClick={onClose}
              aria-label="Tutup"
              className="voxel-btn bg-slate-700 p-1 text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto voxel-scroll flex-1">
          {modal.kind === 'craft' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['semua', 'Semua'],
                    ['alat', 'Alat & Senjata'],
                    ['bangunan', 'Bangunan'],
                    ['makanan', 'Makanan & Medis'],
                    ['perlengkapan', 'Perlengkapan'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setCraftTab(key)}
                    className={`voxel-btn px-3 py-1 text-xs font-display font-semibold whitespace-nowrap ${
                      craftTab === key ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RECIPES.filter((r) => craftTab === 'semua' || r.category === craftTab).map((r) => {
                  const out = ITEMS[r.out];
                  const canCraft = r.ingredients.every((ing) => countItem(ing.item) >= ing.count);
                  return (
                    <div key={r.id} className="voxel-slot p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ItemIcon id={r.out} size={30} />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">
                            {out.name} {r.count > 1 ? `×${r.count}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-2">
                            {r.ingredients.map((ing) => {
                              const have = countItem(ing.item);
                              return (
                                <span
                                  key={ing.item}
                                  className={have >= ing.count ? 'text-emerald-300' : 'text-rose-300'}
                                >
                                  {ITEMS[ing.item].name} {have}/{ing.count}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      <button
                        disabled={!canCraft}
                        onClick={() => onCraft(r.id)}
                        className={`voxel-btn px-3 py-1.5 text-xs font-display font-bold whitespace-nowrap ${
                          canCraft ? 'bg-emerald-500 text-slate-950' : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        Buat
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {modal.kind === 'inv' && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-slate-300">
                Klik item untuk memasang ke slot hotbar aktif, atau gunakan langsung jika makanan/obat.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {hud.inventory.length === 0 && (
                  <p className="col-span-full text-sm text-slate-400 py-6 text-center">
                    Tas cadangan masih kosong. Tambang blok atau panen hasil kebun!
                  </p>
                )}
                {hud.inventory.map((slot, idx) => {
                  const def = ITEMS[slot.item];
                  return (
                    <button
                      key={`${slot.item}_${idx}`}
                      onClick={() => onUseItem(slot.item)}
                      className="voxel-slot p-2.5 flex items-center gap-2.5 hover:border-amber-400 text-left"
                    >
                      <ItemIcon id={slot.item} size={28} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{def.name}</div>
                        <div className="text-[11px] font-mono-num text-amber-300">
                          ×{slot.count} · {def.category === 'food' || def.category === 'med' ? 'Pakai' : 'Pasang'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {modal.kind === 'storage' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="font-display font-bold text-sm text-sky-300 mb-2">Isi Gudang Logistik</h3>
                <div className="flex flex-col gap-1.5">
                  {hud.storage.length === 0 && <p className="text-xs text-slate-400">Gudang kosong.</p>}
                  {hud.storage.map((s) => (
                    <div key={s.item} className="voxel-slot px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <ItemIcon id={s.item} size={24} />
                        <span className="text-xs truncate">{ITEMS[s.item].name}</span>
                        <span className="font-mono-num text-xs text-amber-300">×{s.count}</span>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => onWithdraw(s.item, 1)} className="voxel-btn bg-sky-600 text-white px-2 py-0.5 text-[11px]">
                          +1
                        </button>
                        <button onClick={() => onWithdraw(s.item, 8)} className="voxel-btn bg-sky-700 text-white px-2 py-0.5 text-[11px]">
                          +8
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-display font-bold text-sm text-emerald-300 mb-2">Simpan dari Tas / Hotbar</h3>
                <div className="flex flex-col gap-1.5">
                  {[...hud.hotbar.filter((x): x is NonNullable<typeof x> => Boolean(x)), ...hud.inventory]
                    .filter((item, idx, arr) => arr.findIndex((a) => a.item === item.item) === idx)
                    .map((s) => {
                      const total = countItem(s.item);
                      return (
                        <div key={s.item} className="voxel-slot px-2.5 py-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon id={s.item} size={24} />
                            <span className="text-xs truncate">{ITEMS[s.item].name}</span>
                            <span className="font-mono-num text-xs text-slate-300">×{total}</span>
                          </div>
                          <button
                            onClick={() => onDeposit(s.item, Math.min(8, total))}
                            className="voxel-btn bg-emerald-600 text-white px-2 py-0.5 text-[11px] whitespace-nowrap"
                          >
                            Simpan
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>
          )}

          {modal.kind === 'npc' && (
            <div className="flex flex-col gap-4">
              <div className="voxel-slot p-3 text-sm text-slate-100 leading-relaxed">
                “{modal.npc.greeting}”
              </div>

              {/* Special NPC Role Services */}
              <div className="flex flex-wrap gap-2">
                {modal.npc.role === 'dokter' && (
                  <button onClick={onHeal} className="voxel-btn bg-rose-500 text-white px-4 py-2 text-xs font-display font-bold">
                    Sembuhkan Luka Penuh (15 Koin)
                  </button>
                )}
                {modal.npc.role === 'walikota' && (
                  <button onClick={onUpgradeCore} className="voxel-btn bg-sky-500 text-slate-950 px-4 py-2 text-xs font-display font-bold">
                    Perkuat Inti Markas +250 HP (80 Koin)
                  </button>
                )}
                {modal.npc.role === 'gudang' && (
                  <button onClick={onOpenStorage} className="voxel-btn bg-amber-500 text-slate-950 px-4 py-2 text-xs font-display font-bold">
                    Buka Penyimpanan Gudang
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <h3 className="font-display font-bold text-xs text-emerald-300 mb-2">Beli dari {modal.npc.name}</h3>
                  <div className="flex flex-col gap-1.5">
                    {modal.npc.sells.map((itemId) => {
                      const def = ITEMS[itemId];
                      return (
                        <div key={itemId} className="voxel-slot p-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon id={itemId} size={24} />
                            <span className="text-xs font-medium truncate">{def.name}</span>
                          </div>
                          <button
                            onClick={() => onBuy(itemId)}
                            className="voxel-btn bg-emerald-600 text-white px-2.5 py-1 text-[11px] font-mono-num whitespace-nowrap"
                          >
                            {def.buyPrice} Koin
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <h3 className="font-display font-bold text-xs text-amber-300 mb-2">Jual ke {modal.npc.name}</h3>
                  <div className="flex flex-col gap-1.5">
                    {modal.npc.buys.map((itemId) => {
                      const def = ITEMS[itemId];
                      const have = countItem(itemId);
                      return (
                        <div key={itemId} className="voxel-slot p-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <ItemIcon id={itemId} size={24} />
                            <span className="text-xs font-medium truncate">
                              {def.name} ({have})
                            </span>
                          </div>
                          <button
                            disabled={have <= 0}
                            onClick={() => onSell(itemId)}
                            className={`voxel-btn px-2.5 py-1 text-[11px] font-mono-num whitespace-nowrap ${
                              have > 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            +{def.sellPrice} Koin
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {modal.kind === 'map' && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-slate-300">
                Pilih lokasi untuk berpindah cepat atau gunakan Kuda/Banteng (`[R]`) untuk menjelajahi seluruh dunia voxel.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {LANDMARKS.map((lm) => (
                  <button
                    key={lm.id}
                    onClick={() => {
                      onTeleport(lm.id);
                      onClose();
                    }}
                    className="voxel-slot p-3 flex items-center gap-2.5 hover:border-amber-400 text-left"
                  >
                    <span className="w-3.5 h-3.5 shrink-0 border border-black" style={{ backgroundColor: lm.color }} />
                    <div>
                      <div className="text-xs font-display font-bold text-white">{lm.label}</div>
                      <div className="text-[10px] font-mono-num text-slate-400">
                        {lm.x}, {lm.z}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {modal.kind === 'chat' && (
            <div className="flex flex-col gap-3 h-[340px]">
              <div className="voxel-slot flex-1 p-3 overflow-y-auto voxel-scroll flex flex-col gap-1.5">
                {hud.chat.map((m) => (
                  <div key={m.id} className="text-sm leading-snug">
                    <strong style={{ color: m.color }}>{m.sender}: </strong>
                    <span className="text-slate-100">{m.text}</span>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatText.trim()) return;
                  onSendChat(chatText);
                  setChatText('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  maxLength={140}
                  autoFocus
                  placeholder="Tulis pesan untuk teman..."
                  className="voxel-slot flex-1 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                <button type="submit" className="voxel-btn bg-sky-500 text-slate-950 px-4 py-2 text-sm font-display font-bold">
                  Kirim
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
