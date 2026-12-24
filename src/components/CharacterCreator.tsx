import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BodyShape,
  CHARACTER_PRESETS,
  CharacterAppearance,
  HeadStyle,
  OutfitStyle,
} from '../../shared/types.ts';
import { createCustomizablePlayerAvatar } from '../game/entities.ts';

interface Props {
  initialName: string;
  initialAppearance: CharacterAppearance;
  submitLabel?: string;
  onConfirm: (name: string, appearance: CharacterAppearance) => void;
  onBack?: () => void;
}

const SKIN_COLORS = ['#f0c8a0', '#e8b992', '#d9a47a', '#c98e62', '#a86f46', '#7a4b2a'];
const HAIR_COLORS = ['#18181b', '#2c1e14', '#5c3a21', '#9a5d2e', '#d99e30', '#cbd5e1', '#dc2626'];
const CLOTH_COLORS = [
  '#0284c7', '#2563eb', '#312e81', '#059669', '#65a30d',
  '#ca8a04', '#ea580c', '#dc2626', '#9d174d', '#64748b',
  '#f8fafc', '#1e293b',
];

const BODY_SHAPES: Array<{ id: BodyShape; label: string }> = [
  { id: 'ramping', label: 'Ramping' },
  { id: 'standar', label: 'Standar' },
  { id: 'tegap', label: 'Tegap' },
  { id: 'pendek', label: 'Pendek' },
];

const OUTFIT_STYLES: Array<{ id: OutfitStyle; label: string }> = [
  { id: 'kaos', label: 'Kaos' },
  { id: 'jaket', label: 'Jaket' },
  { id: 'zirah', label: 'Baju Zirah' },
  { id: 'medis', label: 'Medis' },
  { id: 'kerja', label: 'Kerja' },
  { id: 'jubah', label: 'Jubah' },
];

const HEAD_STYLES: Array<{ id: HeadStyle; label: string }> = [
  { id: 'pendek', label: 'Rambut Pendek' },
  { id: 'panjang', label: 'Rambut Panjang' },
  { id: 'topi_petualang', label: 'Topi Petualang' },
  { id: 'helm_besi', label: 'Helm Besi' },
  { id: 'topi_jerami', label: 'Topi Jerami' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'botak', label: 'Polos' },
];

export function CharacterCreator({
  initialName,
  initialAppearance,
  submitLabel = 'Masuk ke Dunia',
  onConfirm,
  onBack,
}: Props) {
  const [name, setName] = useState(initialName || 'Petualang');
  const [appearance, setAppearance] = useState<CharacterAppearance>(initialAppearance);
  const [tab, setTab] = useState<'preset' | 'tubuh' | 'pakaian' | 'kepala'>('preset');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarHolderRef = useRef<THREE.Group | null>(null);
  const spinYawRef = useRef(0.35);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  // Initialize isolated 3D live preview viewport
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSwGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    const renderer = new THREE.WebGLRenderer({ antialias: !isSwGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSwGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0, 1.45, 4.35);
    camera.lookAt(0, 1.0, 0);

    const hemi = new THREE.HemisphereLight('#bfe2ff', '#403830', 0.9);
    const key = new THREE.DirectionalLight('#fff2d4', 1.6);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight('#7dd3fc', 0.75);
    rim.position.set(-3, 3, -3);
    scene.add(hemi, key, rim);

    // Stone pedestal
    const ped = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.24, 1.5),
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85, metalness: 0.1 }),
    );
    ped.position.y = -0.12;
    const pedTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.06, 1.36),
      new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 }),
    );
    pedTop.position.y = 0.01;
    scene.add(ped, pedTop);

    const holder = new THREE.Group();
    scene.add(holder);
    avatarHolderRef.current = holder;

    let frameId = 0;
    let disposed = false;
    let last = performance.now();

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!draggingRef.current) spinYawRef.current += dt * 0.45;
      holder.rotation.y = spinYawRef.current;
      renderer.render(scene, camera);
      if (isSwGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(tick, 90);
          }
        };
        frameId = window.setTimeout(poll, 8);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    const onResize = () => {
      const nw = Math.max(1, el.clientWidth);
      const nh = Math.max(1, el.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement);
      avatarHolderRef.current = null;
    };
  }, []);

  // Rebuild live 3D character mesh whenever appearance changes
  useEffect(() => {
    const holder = avatarHolderRef.current;
    if (!holder) return;
    while (holder.children.length > 0) holder.remove(holder.children[0]);
    const rig = createCustomizablePlayerAvatar(appearance, name || 'Petualang', false);
    rig.group.position.y = 0.04;
    holder.add(rig.group);
  }, [appearance, name]);

  const update = (patch: Partial<CharacterAppearance>) => {
    setAppearance((prev) => ({ ...prev, presetId: 'custom', ...patch }));
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center p-2 sm:p-4 bg-[#0d141b]/90">
      <div className="voxel-panel w-full max-w-5xl h-[94vh] max-h-[640px] flex flex-col md:flex-row overflow-hidden">
        {/* Left: Live 3D Character Pedestal Preview */}
        <div className="relative md:w-[40%] min-h-[210px] h-[38%] md:h-full bg-gradient-to-b from-[#1a2c3d] via-[#13202d] to-[#0e161f] border-b md:border-b-0 md:border-r border-white/15 flex flex-col">
          <div className="px-3 pt-2.5 flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-amber-300 leading-tight">
                Pilih & Edit Karakter
              </h2>
              <p className="text-[11px] text-slate-300">Geser karakter untuk memutar 360°</p>
            </div>
          </div>

          <div
            ref={mountRef}
            className="flex-1 w-full cursor-grab active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => {
              draggingRef.current = true;
              lastXRef.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              const dx = e.clientX - lastXRef.current;
              lastXRef.current = e.clientX;
              spinYawRef.current += dx * 0.015;
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            onPointerLeave={() => {
              draggingRef.current = false;
            }}
          />

          <div className="px-3 pb-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-300 font-medium">Nama Karakter</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={18}
                placeholder="Petualang"
                className="voxel-slot px-2.5 py-1.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </label>
          </div>
        </div>

        {/* Right: Customization Controls */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Category Tabs */}
          <div className="px-3 py-2 border-b border-white/15 bg-slate-900/70 flex gap-1.5 overflow-x-auto">
            {(
              [
                ['preset', 'Karakter'],
                ['tubuh', 'Tubuh & Kulit'],
                ['pakaian', 'Pakaian'],
                ['kepala', 'Kepala & Topi'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`voxel-btn px-3 py-1.5 text-xs font-display font-bold whitespace-nowrap shrink-0 ${
                  tab === key ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Tab Content */}
          <div className="flex-1 overflow-y-auto voxel-scroll p-3 flex flex-col gap-3">
            {tab === 'preset' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CHARACTER_PRESETS.map((p) => {
                  const active = appearance.presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => setAppearance({ ...p.appearance })}
                      className={`p-2.5 text-left flex flex-col gap-1 ${
                        active ? 'voxel-slot-active' : 'voxel-slot hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-4 h-4 border border-black shrink-0"
                          style={{ backgroundColor: p.appearance.shirtColor }}
                        />
                        <span className="font-display font-bold text-xs sm:text-sm text-white truncate">
                          {p.name}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-300 leading-tight">{p.desc}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === 'tubuh' && (
              <div className="flex flex-col gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block mb-1.5">Bentuk Tubuh</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {BODY_SHAPES.map((bs) => (
                      <button
                        key={bs.id}
                        onClick={() => update({ bodyShape: bs.id })}
                        className={`voxel-btn py-2 text-xs font-display font-bold ${
                          appearance.bodyShape === bs.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {bs.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-200">Tinggi Badan</span>
                    <span className="font-mono-num text-amber-300">
                      {Math.round(appearance.heightScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.88}
                    max={1.14}
                    step={0.02}
                    value={appearance.heightScale}
                    onChange={(e) => update({ heightScale: parseFloat(e.target.value) })}
                    className="w-full accent-amber-400"
                  />
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-200 block mb-1.5">Warna Kulit</span>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_COLORS.map((c) => (
                      <button
                        key={c}
                        onClick={() => update({ skinColor: c })}
                        aria-label={`Warna kulit ${c}`}
                        className={`w-8 h-8 border-2 ${
                          appearance.skinColor === c ? 'border-amber-400 scale-110' : 'border-black'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'pakaian' && (
              <div className="flex flex-col gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block mb-1.5">Model Pakaian</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {OUTFIT_STYLES.map((os) => (
                      <button
                        key={os.id}
                        onClick={() => update({ outfitStyle: os.id })}
                        className={`voxel-btn py-2 text-xs font-display font-bold ${
                          appearance.outfitStyle === os.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {os.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SwatchRow
                  label="Warna Baju / Atasan"
                  value={appearance.shirtColor}
                  colors={CLOTH_COLORS}
                  onPick={(c) => update({ shirtColor: c })}
                />
                <SwatchRow
                  label="Warna Aksen / Jubah"
                  value={appearance.accentColor}
                  colors={CLOTH_COLORS}
                  onPick={(c) => update({ accentColor: c })}
                />
                <SwatchRow
                  label="Warna Celana"
                  value={appearance.pantsColor}
                  colors={CLOTH_COLORS}
                  onPick={(c) => update({ pantsColor: c })}
                />
                <SwatchRow
                  label="Warna Sepatu"
                  value={appearance.shoeColor}
                  colors={CLOTH_COLORS}
                  onPick={(c) => update({ shoeColor: c })}
                />
              </div>
            )}

            {tab === 'kepala' && (
              <div className="flex flex-col gap-3">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block mb-1.5">Rambut & Topi</span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {HEAD_STYLES.map((hs) => (
                      <button
                        key={hs.id}
                        onClick={() => update({ headStyle: hs.id })}
                        className={`voxel-btn py-2 text-xs font-display font-bold ${
                          appearance.headStyle === hs.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-200'
                        }`}
                      >
                        {hs.label}
                      </button>
                    ))}
                  </div>
                </div>

                <SwatchRow
                  label="Warna Rambut / Topi"
                  value={appearance.hairColor}
                  colors={HAIR_COLORS.concat(['#0284c7', '#ef4444', '#65a30d', '#f59e0b'])}
                  onPick={(c) => update({ hairColor: c })}
                />
              </div>
            )}
          </div>

          {/* Footer Action Bar */}
          <div className="px-3 py-2.5 border-t border-white/15 bg-slate-900/75 flex items-center justify-between gap-2">
            {onBack ? (
              <button
                onClick={onBack}
                className="voxel-btn px-4 py-2 bg-slate-700 text-white text-xs sm:text-sm font-display font-semibold"
              >
                Kembali
              </button>
            ) : (
              <span />
            )}
            <button
              onClick={() => onConfirm(name.trim() || 'Petualang', appearance)}
              className="voxel-btn flex-1 sm:flex-none sm:px-8 py-2.5 bg-emerald-500 text-slate-950 font-display font-bold text-sm sm:text-base tracking-wide"
            >
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SwatchRow({
  label,
  value,
  colors,
  onPick,
}: {
  label: string;
  value: string;
  colors: string[];
  onPick: (c: string) => void;
}) {
  return (
    <div>
      <span className="text-xs font-semibold text-slate-200 block mb-1.5">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((c) => (
          <button
            key={c}
            onClick={() => onPick(c)}
            aria-label={`${label} ${c}`}
            className={`w-7 h-7 border-2 ${
              value === c ? 'border-amber-400 scale-110' : 'border-black'
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
      </div>
    </div>
  );
}
