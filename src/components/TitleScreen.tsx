import { useState } from 'react';
import { GameMode } from '../game/engine.ts';

interface Props {
  initialName?: string;
  onStart: (opts: { mode: GameMode; roomId: string; name: string }) => void;
}

export function TitleScreen({ initialName = 'Petualang', onStart }: Props) {
  const [name, setName] = useState(initialName);
  const [mode, setMode] = useState<GameMode>('offline');
  const [roomId, setRoomId] = useState('KOTA-01');

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    onStart({ mode, roomId, name });
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-between p-4 md:p-10 pointer-events-none overflow-y-auto">
      {/* Subtle scrim band for crisp legibility over live 3D voxel world */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(10,16,24,0.22) 0%, rgba(10,16,24,0.72) 100%)',
        }}
      />

      {/* Top clean wordmark lockup */}
      <div className="w-full max-w-4xl flex flex-col items-center text-center pt-1 md:pt-8">
        <svg
          width="360"
          height="96"
          viewBox="0 0 360 96"
          className="w-full max-w-[360px] drop-shadow-[0_6px_0_rgba(11,14,18,0.95)]"
          aria-label="NusaCraft: Benteng Malam"
        >
          {/* Voxel Cube + One-Eyed Zombie silhouette accent */}
          <g transform="translate(18, 18)">
            <rect x="0" y="0" width="56" height="56" fill="#4f7f38" stroke="#0b0e12" strokeWidth="4" />
            <rect x="0" y="0" width="56" height="14" fill="#6ab04c" />
            {/* Iconic Single Glowing Cyclops Eye */}
            <rect x="10" y="21" width="36" height="18" fill="#11161c" stroke="#0b0e12" strokeWidth="2" />
            <rect x="15" y="24" width="26" height="12" fill="#ef4444" />
            <rect x="24" y="25" width="8" height="10" fill="#11161c" />
            <rect x="18" y="44" width="20" height="5" fill="#1e291e" />
          </g>
          <text
            x="92"
            y="50"
            fill="#f8fafc"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="700"
            fontSize="44"
            letterSpacing="2"
          >
            NUSACRAFT
          </text>
          <text
            x="94"
            y="74"
            fill="#fbbf24"
            fontFamily="'Chakra Petch', sans-serif"
            fontWeight="600"
            fontSize="16"
            letterSpacing="5.5"
          >
            BENTENG MALAM
          </text>
        </svg>
        <p className="mt-1 md:mt-2 text-xs md:text-base text-slate-200 max-w-lg font-medium drop-shadow">
          Bangun markas blok demi blok, kelola desa & pertanian, dan bertahan bersama teman dari serangan zombie bermata satu setiap malam.
        </p>
      </div>

      {/* Center-bottom sleek start console */}
      <form
        onSubmit={handleSubmit}
        className="pointer-events-auto voxel-panel w-full max-w-md p-4 md:p-5 flex flex-col gap-3 md:gap-4 my-2"
      >
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('offline')}
            className={`voxel-btn flex-1 py-2 text-sm font-display font-bold tracking-wide whitespace-nowrap ${
              mode === 'offline' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            Offline / Solo
          </button>
          <button
            type="button"
            onClick={() => setMode('online')}
            className={`voxel-btn flex-1 py-2 text-sm font-display font-bold tracking-wide whitespace-nowrap ${
              mode === 'online' ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
          >
            Online Multiplayer
          </button>
        </div>

        <div className={`grid gap-3 ${mode === 'online' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-slate-300 font-medium">Nama Pemain</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={18}
              placeholder="Petualang"
              className="voxel-slot px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
            />
          </label>
          {mode === 'online' && (
            <label className="flex flex-col gap-1">
              <span className="text-xs text-slate-300 font-medium">Kode Ruang</span>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                maxLength={16}
                placeholder="KOTA-01"
                className="voxel-slot px-3 py-2 text-sm font-mono-num text-amber-300 outline-none focus:border-sky-400"
              />
            </label>
          )}
        </div>

        <button
          type="submit"
          className="voxel-btn w-full py-2.5 md:py-3 bg-emerald-500 text-slate-950 font-display font-bold text-base md:text-lg tracking-wider"
        >
          Pilih Karakter & Mulai
        </button>
      </form>

      {/* Single flat control hint line */}
      <div className="hidden sm:block text-xs text-slate-200/90 text-center tracking-wide drop-shadow">
        WASD Gerak · Spasi Lompat · Klik Kiri Tambang/Serang · Klik Kanan/F Pasang Blok · V Kamera · H Karakter · E Interaksi/Kuda · C Craft · Esc Jeda
      </div>
    </div>
  );
}
