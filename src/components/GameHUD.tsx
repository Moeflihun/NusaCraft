import {
  Camera,
  Cloud,
  CloudLightning,
  CloudRain,
  Coins,
  Eye,
  EyeOff,
  Gamepad2,
  Heart,
  MapPin,
  MessageSquare,
  Moon,
  Pause,
  Shield,
  Sun,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { ITEMS, WORLD_SIZE } from '../../shared/types.ts';
import { HudSnapshot } from '../game/engine.ts';
import { LANDMARKS } from '../game/world.ts';
import { ItemIcon } from './ItemIcon.tsx';

interface Props {
  hud: HudSnapshot;
  onSelectSlot: (idx: number) => void;
  onOpenCraft: () => void;
  onOpenInv: () => void;
  onOpenStorage: () => void;
  onOpenMap: () => void;
  onOpenChat: () => void;
  onSummonHorse: () => void;
  onSkipNight: () => void;
  onToggleCamera: () => void;
  onToggleShowCharacter: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function formatClock(t: number): string {
  const hours = Math.floor(t * 24);
  const mins = Math.floor((t * 24 - hours) * 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function GameHUD({
  hud,
  onSelectSlot,
  onOpenCraft,
  onOpenInv,
  onOpenStorage,
  onOpenMap,
  onOpenChat,
  onSummonHorse,
  onSkipNight,
  onToggleCamera,
  onToggleShowCharacter,
  touchEnabled,
  onToggleTouch,
  onToggleMute,
  onPause,
}: Props) {
  const cameraLabel =
    hud.cameraMode === 'third' ? '3P' : hud.cameraMode === 'wide' ? 'Jauh' : '1P';
  const weatherLabel =
    hud.weather === 'cerah'
      ? 'Cerah'
      : hud.weather === 'berawan'
      ? 'Berawan'
      : hud.weather === 'hujan'
      ? 'Hujan'
      : 'Badai';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Screen-edge damage vignette */}
      {hud.damageFlash > 0.02 && (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle, transparent 45%, rgba(220,38,38,${hud.damageFlash}) 100%)`,
          }}
        />
      )}

      {/* Top-Left: Survival Status & Markas Core */}
      <div className="absolute top-3 left-3 flex flex-col gap-2 max-w-[270px]">
        <div className="voxel-panel px-3 py-2 flex flex-col gap-1.5">
          {/* HP */}
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="flex-1 h-2.5 bg-slate-900 border border-black overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-[width] duration-150"
                style={{ width: `${Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100))}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] w-7 text-right">{hud.hp}</span>
          </div>
          {/* Hunger */}
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="flex-1 h-2 bg-slate-900 border border-black overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-[width] duration-150"
                style={{ width: `${Math.max(0, Math.min(100, hud.hunger))}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] w-7 text-right">{hud.hunger}</span>
          </div>
          {/* Stamina */}
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="flex-1 h-1.5 bg-slate-900 border border-black overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-[width] duration-150"
                style={{ width: `${Math.max(0, Math.min(100, hud.stamina))}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px] w-7 text-right">{hud.stamina}</span>
          </div>
          {/* Base Core HP */}
          <div className="flex items-center gap-2 pt-1 border-t border-white/10">
            <Shield className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-[11px] text-sky-200 whitespace-nowrap">Markas</span>
            <div className="flex-1 h-2 bg-slate-900 border border-black overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-[width] duration-150"
                style={{ width: `${Math.max(0, Math.min(100, (hud.coreHp / hud.coreMaxHp) * 100))}%` }}
              />
            </div>
            <span className="font-mono-num text-[11px]">{hud.coreHp}</span>
          </div>
        </div>

        {/* Day / Clock / Weather / Coins strip */}
        <div className="voxel-panel px-3 py-1.5 flex items-center gap-2.5 text-xs">
          {hud.isNight ? (
            <Moon className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
          ) : (
            <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          )}
          <span className="font-display font-bold whitespace-nowrap">Hari {hud.day}</span>
          <span className="text-slate-500">·</span>
          <span className="font-mono-num">{formatClock(hud.timeOfDay)}</span>
          <span className="text-slate-500">·</span>
          <span className="flex items-center gap-1 whitespace-nowrap">
            {hud.weather === 'cerah' && <Sun className="w-3.5 h-3.5 text-yellow-300" />}
            {hud.weather === 'berawan' && <Cloud className="w-3.5 h-3.5 text-slate-300" />}
            {hud.weather === 'hujan' && <CloudRain className="w-3.5 h-3.5 text-sky-300" />}
            {hud.weather === 'badai' && <CloudLightning className="w-3.5 h-3.5 text-amber-300" />}
            {weatherLabel}
          </span>
        </div>

        <div className="voxel-panel px-3 py-1 flex items-center justify-between text-xs gap-3">
          <span className="flex items-center gap-1.5 font-mono-num text-amber-300 font-bold">
            <Coins className="w-3.5 h-3.5" />
            {hud.coins}
          </span>
          <span className="text-slate-300 whitespace-nowrap">
            Zombie: <strong className="font-mono-num text-rose-400">{hud.zombiesAlive}</strong>
          </span>
          <span className="text-slate-400 whitespace-nowrap font-mono-num">
            {hud.kills} Kalah
          </span>
        </div>

        {hud.riding && (
          <div className="voxel-panel px-3 py-1 text-xs text-amber-300 font-display font-semibold">
            Menunggangi {hud.riding} · [E] Turun
          </div>
        )}
      </div>

      {/* Top-Right: Minimap + Controls */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-2">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {hud.mode === 'online' && (
            <div className="voxel-panel px-2.5 py-1.5 flex items-center gap-1.5 text-xs">
              <Users className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-mono-num">{hud.playersOnline}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono-num text-sky-300">{hud.roomId}</span>
            </div>
          )}
          <button
            onClick={onSkipNight}
            title="Lompat ke malam"
            className="voxel-btn bg-indigo-900/90 px-2 py-1.5 text-[11px] font-display font-semibold text-indigo-100 whitespace-nowrap"
          >
            {hud.isNight ? 'Malam Aktif' : 'Uji Malam'}
          </button>
          <button
            onClick={onToggleCamera}
            title="Ganti sudut kamera [V]"
            aria-label="Ganti kamera"
            className="voxel-btn bg-slate-800/90 px-2 py-1.5 text-[11px] font-display font-bold text-amber-200 flex items-center gap-1 whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{cameraLabel}</span>
          </button>
          <button
            onClick={onToggleShowCharacter}
            title={hud.showCharacter ? 'Sembunyikan karakter [H]' : 'Tampilkan karakter [H]'}
            aria-label={hud.showCharacter ? 'Sembunyikan karakter' : 'Tampilkan karakter'}
            className={`voxel-btn px-2 py-1.5 text-[11px] font-display font-bold flex items-center gap-1 whitespace-nowrap ${
              hud.showCharacter
                ? 'bg-sky-600/95 text-slate-950'
                : 'bg-slate-800/90 text-slate-300'
            }`}
          >
            {hud.showCharacter ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{hud.showCharacter ? 'Orang' : 'Tersembunyi'}</span>
          </button>
          <button
            onClick={onToggleTouch}
            title="Tampilkan/sembunyikan kontrol sentuh"
            aria-label="Kontrol sentuh"
            className={`voxel-btn p-1.5 ${
              touchEnabled ? 'bg-emerald-600/95 text-slate-950' : 'bg-slate-800/90 text-slate-200'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label="Toggle suara"
            className="voxel-btn bg-slate-800/90 p-1.5 text-slate-100"
          >
            {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            onClick={onPause}
            aria-label="Jeda"
            className="voxel-btn bg-slate-800/90 p-1.5 text-slate-100"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Crisp mini-map */}
        <div className="voxel-panel p-1 w-[92px] h-[92px] sm:w-[124px] sm:h-[124px] relative">
          <div className="w-full h-full bg-[#1e3528] relative overflow-hidden border border-black">
            {/* Ocean edges */}
            <div className="absolute inset-0 border-[6px] border-[#1f5d8c]" />
            {/* Landmark dots */}
            {LANDMARKS.map((lm) => (
              <div
                key={lm.id}
                title={lm.label}
                className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 border border-black"
                style={{
                  left: `${(lm.x / WORLD_SIZE) * 100}%`,
                  top: `${(lm.z / WORLD_SIZE) * 100}%`,
                  backgroundColor: lm.color,
                }}
              />
            ))}
            {/* Zombie dots */}
            {hud.zombieDots.map((z, i) => (
              <div
                key={i}
                className="absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 bg-rose-500"
                style={{
                  left: `${Math.max(4, Math.min(96, (z.x / WORLD_SIZE) * 100))}%`,
                  top: `${Math.max(4, Math.min(96, (z.z / WORLD_SIZE) * 100))}%`,
                }}
              />
            ))}
            {/* Remote friend dots */}
            {hud.remoteDots.map((p, i) => (
              <div
                key={i}
                className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 border border-white"
                style={{
                  left: `${Math.max(4, Math.min(96, (p.x / WORLD_SIZE) * 100))}%`,
                  top: `${Math.max(4, Math.min(96, (p.z / WORLD_SIZE) * 100))}%`,
                  backgroundColor: p.color,
                }}
              />
            ))}
            {/* Player arrow */}
            <div
              className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 bg-white border border-black"
              style={{
                left: `${Math.max(4, Math.min(96, (hud.playerPos.x / WORLD_SIZE) * 100))}%`,
                top: `${Math.max(4, Math.min(96, (hud.playerPos.z / WORLD_SIZE) * 100))}%`,
                transform: `translate(-50%, -50%) rotate(${-hud.playerPos.yaw}rad)`,
              }}
            />
          </div>
          <span className="absolute bottom-1 right-1.5 text-[9px] font-mono-num text-white/80">
            {Math.round(hud.playerPos.x)},{Math.round(hud.playerPos.z)}
          </span>
        </div>
      </div>

      {/* Center Crosshair + Target Block + Mining Progress */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative flex flex-col items-center">
          <svg width="24" height="24" viewBox="0 0 24 24" className="drop-shadow">
            <line x1="12" y1="5" x2="12" y2="19" stroke="#ffffff" strokeWidth="2" opacity="0.88" />
            <line x1="5" y1="12" x2="19" y2="12" stroke="#ffffff" strokeWidth="2" opacity="0.88" />
          </svg>
          {hud.mineProgress > 0.02 && (
            <div className="mt-2 w-16 h-1.5 bg-slate-950 border border-white/40 overflow-hidden">
              <div
                className="h-full bg-amber-400"
                style={{ width: `${Math.min(100, hud.mineProgress * 100)}%` }}
              />
            </div>
          )}
          {hud.targetLabel && (
            <span className="mt-1 text-[11px] font-medium text-white/90 bg-black/55 px-2 py-0.5">
              {hud.targetLabel}
            </span>
          )}
        </div>
      </div>

      {/* Contextual interaction prompt (hidden here when TouchControls renders it on the thumb button) */}
      {hud.interactPrompt && !touchEnabled && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 voxel-panel px-4 py-1.5 text-sm font-display font-semibold text-amber-300 whitespace-nowrap">
          {hud.interactPrompt}
        </div>
      )}

      {/* Brief feedback toast */}
      {hud.toast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 voxel-panel px-4 py-1.5 text-xs md:text-sm font-medium text-slate-100 whitespace-nowrap">
          {hud.toast}
        </div>
      )}

      {/* Recent chat preview (bottom-left) */}
      {hud.chat.length > 0 && (
        <div className="hidden md:flex flex-col gap-1 absolute bottom-24 left-3 max-w-[300px]">
          {hud.chat.slice(-4).map((m) => (
            <div
              key={m.id}
              className="text-xs px-2 py-0.5 bg-black/55 text-slate-100 leading-snug"
            >
              <strong style={{ color: m.color }}>{m.sender}: </strong>
              <span>{m.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bottom-Center Classic Voxel Hotbar + Compact Action Bar */}
      <div className="absolute bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 pointer-events-auto max-w-[92vw] sm:max-w-[96vw] z-20">
        <div className="flex items-center gap-1 flex-wrap justify-center">
          <button onClick={onOpenCraft} className="voxel-btn bg-amber-600/95 text-slate-950 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap">
            {touchEnabled ? 'Craft' : 'Craft [C]'}
          </button>
          <button onClick={onOpenInv} className="voxel-btn bg-slate-800/95 text-slate-100 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap">
            {touchEnabled ? 'Tas' : 'Tas [I]'}
          </button>
          <button onClick={onOpenStorage} className="voxel-btn bg-slate-800/95 text-slate-100 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap">
            {touchEnabled ? 'Gudang' : 'Gudang [G]'}
          </button>
          <button onClick={onSummonHorse} className="voxel-btn bg-emerald-700/95 text-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap">
            {touchEnabled ? 'Kuda' : 'Kuda [R]'}
          </button>
          <button onClick={onOpenMap} className="voxel-btn bg-sky-700/95 text-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold flex items-center gap-1 whitespace-nowrap">
            <MapPin className="w-3 h-3" /> {touchEnabled ? 'Peta' : 'Peta [M]'}
          </button>
          <button onClick={onOpenChat} className="voxel-btn bg-slate-800/95 text-slate-100 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-display font-bold flex items-center gap-1 whitespace-nowrap">
            <MessageSquare className="w-3 h-3" /> {touchEnabled ? 'Chat' : 'Chat [T]'}
          </button>
        </div>

        <div className="voxel-panel p-0.5 sm:p-1 flex items-center gap-0.5 sm:gap-1 max-w-full overflow-x-auto">
          {hud.hotbar.map((slot, idx) => {
            const active = idx === hud.selectedSlot;
            const def = slot ? ITEMS[slot.item] : null;
            return (
              <button
                key={idx}
                onClick={() => onSelectSlot(idx)}
                title={def?.name ?? `Slot ${idx + 1}`}
                className={`relative w-8 h-8 sm:w-11 sm:h-11 md:w-12 md:h-12 shrink-0 flex items-center justify-center ${
                  active ? 'voxel-slot-active' : 'voxel-slot'
                }`}
              >
                <span className="hidden sm:block absolute top-0.5 left-1 text-[9px] font-mono-num text-slate-400">
                  {idx + 1}
                </span>
                {slot && <ItemIcon id={slot.item} size={touchEnabled ? 20 : 28} />}
                {slot && slot.count > 1 && (
                  <span className="absolute bottom-0 right-0.5 sm:bottom-0.5 sm:right-1 text-[9px] sm:text-[10px] font-mono-num font-bold text-white drop-shadow-[0_1px_1px_#000]">
                    {slot.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
