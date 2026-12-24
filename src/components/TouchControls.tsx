import { useRef, useState } from 'react';
import { ArrowUp, Box, Hand, Pickaxe, RotateCw } from 'lucide-react';

interface TouchControlsProps {
  interactPrompt: string | null;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onMineHold: (held: boolean) => void;
  onPlace: () => void;
  onJump: () => void;
  onInteract: () => void;
}

export function TouchControls({
  interactPrompt,
  onMove,
  onLook,
  onMineHold,
  onPlace,
  onJump,
  onInteract,
}: TouchControlsProps) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLook = useRef({ x: 0, y: 0 });
  const radius = 44;

  return (
    <div className="absolute inset-0 z-10 pointer-events-none select-none" style={{ touchAction: 'none' }}>
      {/* Right-half invisible drag-look pad */}
      <div
        className="absolute top-14 right-0 bottom-0 left-[42%] pointer-events-auto"
        style={{ touchAction: 'none' }}
        onTouchStart={(e) => {
          if (lookTouchId.current !== null) return;
          const t = e.changedTouches[0];
          lookTouchId.current = t.identifier;
          lastLook.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          if (lookTouchId.current === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === lookTouchId.current) {
              const dx = t.clientX - lastLook.current.x;
              const dy = t.clientY - lastLook.current.y;
              lastLook.current = { x: t.clientX, y: t.clientY };
              onLook(dx, dy);
              break;
            }
          }
        }}
        onTouchEnd={(e) => {
          for (let i = 0; i < e.changedTouches.length; i++) {
            if (e.changedTouches[i].identifier === lookTouchId.current) {
              lookTouchId.current = null;
            }
          }
        }}
        onTouchCancel={() => {
          lookTouchId.current = null;
        }}
      />

      {/* Left Virtual Analog Joystick */}
      <div
        className="absolute bottom-20 left-5 w-28 h-28 rounded-full border-2 border-white/30 bg-slate-950/45 flex items-center justify-center pointer-events-auto"
        style={{ touchAction: 'none' }}
        onTouchStart={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const t = e.changedTouches[0];
          joyTouchId.current = t.identifier;
          joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          const dx = t.clientX - joyCenter.current.x;
          const dy = t.clientY - joyCenter.current.y;
          const dist = Math.hypot(dx, dy);
          const clamped = Math.min(radius, dist);
          const nx = dist > 0 ? (dx / dist) * (clamped / radius) : 0;
          const ny = dist > 0 ? (dy / dist) * (clamped / radius) : 0;
          setKnob({ x: nx * radius, y: ny * radius });
          onMove(nx, -ny);
        }}
        onTouchMove={(e) => {
          if (joyTouchId.current === null) return;
          for (let i = 0; i < e.changedTouches.length; i++) {
            const t = e.changedTouches[i];
            if (t.identifier === joyTouchId.current) {
              const dx = t.clientX - joyCenter.current.x;
              const dy = t.clientY - joyCenter.current.y;
              const dist = Math.hypot(dx, dy);
              const clamped = Math.min(radius, dist);
              const nx = dist > 0 ? (dx / dist) * (clamped / radius) : 0;
              const ny = dist > 0 ? (dy / dist) * (clamped / radius) : 0;
              setKnob({ x: nx * radius, y: ny * radius });
              onMove(nx, -ny);
              break;
            }
          }
        }}
        onTouchEnd={() => {
          joyTouchId.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
        onTouchCancel={() => {
          joyTouchId.current = null;
          setKnob({ x: 0, y: 0 });
          onMove(0, 0);
        }}
      >
        <div
          className="w-12 h-12 rounded-full bg-white/75 border-2 border-slate-900 shadow-md"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right Thumb-Arc Action Buttons */}
      <div className="absolute bottom-20 right-4 flex items-end gap-2.5 pointer-events-auto">
        {interactPrompt && (
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              onInteract();
            }}
            onClick={onInteract}
            className="w-14 h-14 rounded-full bg-amber-400/95 text-slate-950 border-2 border-black flex flex-col items-center justify-center shadow-lg active:scale-95"
            aria-label="Interaksi"
          >
            <Hand className="w-5 h-5" />
            <span className="text-[9px] font-display font-bold leading-none mt-0.5">AKSI</span>
          </button>
        )}

        <div className="flex flex-col gap-2.5 items-center">
          <button
            onTouchStart={(e) => {
              e.preventDefault();
              onPlace();
            }}
            onClick={onPlace}
            className="w-13 h-13 rounded-full bg-sky-500/90 text-slate-950 border-2 border-black flex flex-col items-center justify-center shadow-lg active:scale-95"
            aria-label="Pasang Blok"
          >
            <Box className="w-5 h-5" />
            <span className="text-[8px] font-display font-bold leading-none mt-0.5">BLOK</span>
          </button>

          <button
            onTouchStart={(e) => {
              e.preventDefault();
              onMineHold(true);
            }}
            onTouchEnd={() => onMineHold(false)}
            onTouchCancel={() => onMineHold(false)}
            onMouseDown={() => onMineHold(true)}
            onMouseUp={() => onMineHold(false)}
            onMouseLeave={() => onMineHold(false)}
            className="w-16 h-16 rounded-full bg-rose-500/90 text-white border-2 border-black flex flex-col items-center justify-center shadow-lg active:scale-95"
            aria-label="Serang atau Tambang"
          >
            <Pickaxe className="w-6 h-6" />
            <span className="text-[9px] font-display font-bold leading-none mt-0.5">HIT</span>
          </button>
        </div>

        <button
          onTouchStart={(e) => {
            e.preventDefault();
            onJump();
          }}
          onClick={onJump}
          className="w-14 h-14 rounded-full bg-emerald-500/90 text-slate-950 border-2 border-black flex flex-col items-center justify-center shadow-lg active:scale-95 mb-1"
          aria-label="Lompat"
        >
          <ArrowUp className="w-6 h-6" />
          <span className="text-[8px] font-display font-bold leading-none">LOMPAT</span>
        </button>
      </div>
    </div>
  );
}

export function RotateToLandscapePrompt({
  onRequestLandscape,
  onDismiss,
}: {
  onRequestLandscape: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 bg-[#0b1117]/96 text-center gap-4">
      <div className="voxel-panel p-6 max-w-xs flex flex-col items-center gap-4">
        <RotateCw className="w-12 h-12 text-amber-400" />
        <h2 className="font-display font-bold text-xl text-white">Putar ke Mode Landscape</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Untuk pengalaman bermain terbaik di HP, putar layar Anda ke posisi mendatar (landscape).
        </p>
        <button
          onClick={onRequestLandscape}
          className="voxel-btn w-full py-2.5 bg-amber-500 text-slate-950 font-display font-bold text-sm"
        >
          Aktifkan Layar Penuh Landscape
        </button>
        <button
          onClick={onDismiss}
          className="text-xs text-slate-400 underline py-1"
        >
          Lanjutkan tetap di sini
        </button>
      </div>
    </div>
  );
}
