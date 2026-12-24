import { useEffect, useRef, useState } from 'react';
import { CharacterAppearance, DEFAULT_APPEARANCE } from '../shared/types.ts';
import { CharacterCreator } from './components/CharacterCreator.tsx';
import { GameHUD } from './components/GameHUD.tsx';
import { ActiveModal, GameModals } from './components/Modals.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { RotateToLandscapePrompt, TouchControls } from './components/TouchControls.tsx';
import { GameMode, HudSnapshot, NusaCraftEngine } from './game/engine.ts';

const CHAR_STORAGE_KEY = 'nusacraft_char_v1';
const SHOW_CHAR_STORAGE_KEY = 'nusacraft_show_char_v1';

function loadShowCharacter(): boolean {
  try {
    const raw = localStorage.getItem(SHOW_CHAR_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // Ignore storage errors
  }
  return true;
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

function loadSavedCharacter(): { name: string; appearance: CharacterAppearance } {
  try {
    const raw = localStorage.getItem(CHAR_STORAGE_KEY);
    if (!raw) return { name: 'Petualang', appearance: DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw);
    if (parsed && parsed.appearance) {
      return {
        name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : 'Petualang',
        appearance: { ...DEFAULT_APPEARANCE, ...parsed.appearance },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { name: 'Petualang', appearance: DEFAULT_APPEARANCE };
}

function saveCharacter(name: string, appearance: CharacterAppearance) {
  try {
    localStorage.setItem(CHAR_STORAGE_KEY, JSON.stringify({ name, appearance }));
  } catch {
    // Ignore storage errors
  }
}

async function tryEnterLandscape() {
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) {
        await el.requestFullscreen().catch(() => {});
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen().catch(() => {});
      }
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orient?.lock) {
      await orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Browsers like iOS Safari ignore orientation lock
  }
}

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NusaCraftEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const modalRef = useRef<ActiveModal>(null);
  modalRef.current = modal;

  const initialChar = useRef(loadSavedCharacter()).current;
  const [playerName, setPlayerName] = useState<string>(initialChar.name);
  const [appearance, setAppearance] = useState<CharacterAppearance>(initialChar.appearance);
  const [creatorOpen, setCreatorOpen] = useState<'none' | 'start' | 'edit'>('none');
  const [pendingStart, setPendingStart] = useState<{ mode: GameMode; roomId: string; name: string } | null>(null);

  const [isTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => detectTouchDevice());
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(false);
  const [dismissRotate, setDismissRotate] = useState<boolean>(false);

  // Track mobile portrait orientation for auto-landscape prompt
  useEffect(() => {
    const updateOrientation = () => {
      const mobileViewport = Math.min(window.innerWidth, window.innerHeight) <= 900;
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortraitMobile(isTouchDevice && mobileViewport && portrait);
      if (!portrait) setDismissRotate(false);
    };
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, [isTouchDevice]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new NusaCraftEngine(host, {
      onHudUpdate: (snap) => setHud(snap),
      onInteractNpc: (npc) => setModal({ kind: 'npc', npc }),
      onOpenStorage: () => setModal({ kind: 'storage' }),
    });
    engine.setShowCharacter(loadShowCharacter());
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const openModal = (m: ActiveModal) => {
    setModal(m);
    engineRef.current?.setModalOpen(Boolean(m));
    if (!m && hud?.phase === 'playing' && !touchEnabled) {
      engineRef.current?.requestPointerLock();
    }
  };

  // Global keyboard shortcuts for modals & pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (creatorOpen !== 'none') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.code === 'Escape') openModal(null);
        return;
      }
      const eng = engineRef.current;
      if (!eng || !hud || hud.phase === 'title') return;

      if (e.code === 'Escape') {
        if (modalRef.current) {
          openModal(null);
        } else {
          eng.setPaused(hud.phase === 'playing');
        }
        return;
      }
      if (hud.phase !== 'playing') return;

      if (e.code === 'KeyC') openModal(modalRef.current?.kind === 'craft' ? null : { kind: 'craft' });
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        openModal(modalRef.current?.kind === 'inv' ? null : { kind: 'inv' });
      }
      if (e.code === 'KeyG') openModal(modalRef.current?.kind === 'storage' ? null : { kind: 'storage' });
      if (e.code === 'KeyM') openModal(modalRef.current?.kind === 'map' ? null : { kind: 'map' });
      if (e.code === 'KeyT') {
        e.preventDefault();
        openModal({ kind: 'chat' });
      }
      if (e.code === 'KeyH') {
        const next = eng.toggleShowCharacter();
        try {
          localStorage.setItem(SHOW_CHAR_STORAGE_KEY, String(next));
        } catch {
          // Ignore storage errors
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud?.phase, creatorOpen, touchEnabled]);

  const handleStartFromTitle = (opts: { mode: GameMode; roomId: string; name: string }) => {
    const cleanName = opts.name.trim() || playerName || 'Petualang';
    setPlayerName(cleanName);
    setPendingStart({ ...opts, name: cleanName });
    setCreatorOpen('start');
    if (isTouchDevice) {
      void tryEnterLandscape();
    }
  };

  const handleConfirmCharacter = (name: string, nextAppearance: CharacterAppearance) => {
    const cleanName = name.trim() || 'Petualang';
    setPlayerName(cleanName);
    setAppearance(nextAppearance);
    saveCharacter(cleanName, nextAppearance);

    if (creatorOpen === 'start' && pendingStart) {
      setCreatorOpen('none');
      if (isTouchDevice) {
        void tryEnterLandscape();
      }
      engineRef.current?.startGame({
        ...pendingStart,
        name: cleanName,
        appearance: nextAppearance,
      });
      setPendingStart(null);
    } else if (creatorOpen === 'edit') {
      setCreatorOpen('none');
      engineRef.current?.setAppearance(cleanName, nextAppearance);
      engineRef.current?.setPaused(false);
    }
  };

  const handleToggleShowCharacter = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const next = eng.toggleShowCharacter();
    try {
      localStorage.setItem(SHOW_CHAR_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0e1419]">
      {/* Isolated WebGL canvas mount — never re-rendered by HUD updates */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen over live orbiting 3D voxel world */}
      {hud?.phase === 'title' && creatorOpen === 'none' && (
        <TitleScreen initialName={playerName} onStart={handleStartFromTitle} />
      )}

      {/* Character Selection & Editor Screen */}
      {creatorOpen !== 'none' && (
        <CharacterCreator
          initialName={playerName}
          initialAppearance={appearance}
          submitLabel={creatorOpen === 'start' ? 'Masuk ke Dunia' : 'Simpan Karakter'}
          onConfirm={handleConfirmCharacter}
          onBack={() => setCreatorOpen('none')}
        />
      )}

      {/* Active Gameplay HUD */}
      {hud && hud.phase === 'playing' && creatorOpen === 'none' && (
        <GameHUD
          hud={hud}
          onSelectSlot={(idx) => engineRef.current?.selectSlot(idx)}
          onOpenCraft={() => openModal({ kind: 'craft' })}
          onOpenInv={() => openModal({ kind: 'inv' })}
          onOpenStorage={() => openModal({ kind: 'storage' })}
          onOpenMap={() => openModal({ kind: 'map' })}
          onOpenChat={() => openModal({ kind: 'chat' })}
          onSummonHorse={() => engineRef.current?.summonHorse()}
          onSkipNight={() => engineRef.current?.skipToNight()}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onToggleShowCharacter={handleToggleShowCharacter}
          touchEnabled={touchEnabled}
          onToggleTouch={() => setTouchEnabled((prev) => !prev)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPaused(true)}
        />
      )}

      {/* Mobile Touchscreen Controls */}
      {hud && hud.phase === 'playing' && !modal && creatorOpen === 'none' && touchEnabled && (
        <TouchControls
          interactPrompt={hud.interactPrompt}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onLook={(dx, dy) => engineRef.current?.touchLook(dx, dy)}
          onMineHold={(held) => engineRef.current?.setTouchMine(held)}
          onPlace={() => engineRef.current?.touchPlace()}
          onJump={() => engineRef.current?.touchJump()}
          onInteract={() => engineRef.current?.touchInteract()}
        />
      )}

      {/* Interactive Modals (Crafting, Inventory, Storage, NPC Trade, Map, Chat) */}
      {hud && hud.phase === 'playing' && creatorOpen === 'none' && (
        <GameModals
          hud={hud}
          modal={modal}
          onClose={() => openModal(null)}
          countItem={(id) => engineRef.current?.countItem(id) ?? 0}
          onCraft={(rid) => engineRef.current?.craftRecipe(rid)}
          onUseItem={(id) => engineRef.current?.useItemFromInventory(id)}
          onBuy={(id) => engineRef.current?.buyItem(id)}
          onSell={(id) => engineRef.current?.sellItem(id)}
          onHeal={() => engineRef.current?.healAtHospital()}
          onUpgradeCore={() => engineRef.current?.upgradeBaseCore()}
          onOpenStorage={() => openModal({ kind: 'storage' })}
          onDeposit={(id, c) => engineRef.current?.depositToStorage(id, c)}
          onWithdraw={(id, c) => engineRef.current?.withdrawFromStorage(id, c)}
          onTeleport={(lm) => engineRef.current?.teleportToLandmark(lm)}
          onSendChat={(txt) => engineRef.current?.sendChat(txt)}
        />
      )}

      {/* Pause Modal */}
      {hud?.phase === 'paused' && creatorOpen === 'none' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="voxel-panel w-full max-w-sm p-5 sm:p-6 flex flex-col gap-2.5 text-center">
            <h2 className="font-display font-bold text-2xl text-amber-300">Permainan Dijeda</h2>
            <p className="text-xs text-slate-300">
              Hari {hud.day} · {hud.kills} Zombie Bermata 1 dikalahkan · {hud.coins} Koin
            </p>
            <button
              onClick={() => engineRef.current?.setPaused(false)}
              className="voxel-btn w-full py-2.5 bg-emerald-500 text-slate-950 font-display font-bold"
            >
              Lanjutkan
            </button>
            <button
              onClick={() => setCreatorOpen('edit')}
              className="voxel-btn w-full py-2 bg-amber-500 text-slate-950 font-display font-bold text-sm"
            >
              Ubah Karakter & Pakaian
            </button>
            <button
              onClick={handleToggleShowCharacter}
              className="voxel-btn w-full py-2 bg-sky-600 text-slate-950 font-display font-bold text-sm"
            >
              Tampilkan Karakter: {hud.showCharacter ? 'Aktif' : 'Nonaktif'}
            </button>
            <button
              onClick={() => {
                setModal(null);
                engineRef.current?.restartGame();
              }}
              className="voxel-btn w-full py-2 bg-slate-700 text-white font-display font-semibold text-sm"
            >
              Pulihkan Markas
            </button>
            <button
              onClick={() => window.location.reload()}
              className="voxel-btn w-full py-2 bg-slate-800 text-slate-200 font-display font-semibold text-sm"
            >
              Kembali ke Menu Utama
            </button>
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {hud?.phase === 'gameover' && creatorOpen === 'none' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="voxel-panel w-full max-w-sm p-6 flex flex-col gap-4 text-center">
            <h2 className="font-display font-bold text-3xl text-rose-400">Markas Tumbang</h2>
            <p className="text-sm text-slate-200">
              Zombie bermata satu berhasil menembus pertahanan. Bertahan hingga{' '}
              <strong className="text-amber-300">Hari {hud.day}</strong> dengan{' '}
              <strong className="text-emerald-300">{hud.kills}</strong> zombie dikalahkan.
            </p>
            <button
              onClick={() => {
                setModal(null);
                engineRef.current?.restartGame();
              }}
              className="voxel-btn w-full py-3 bg-amber-500 text-slate-950 font-display font-bold text-lg"
            >
              Bangkit & Bertahan Lagi
            </button>
          </div>
        </div>
      )}

      {/* Auto-Landscape Prompt on Mobile Portrait */}
      {isPortraitMobile && !dismissRotate && (
        <RotateToLandscapePrompt
          onRequestLandscape={() => {
            void tryEnterLandscape();
          }}
          onDismiss={() => setDismissRotate(true)}
        />
      )}
    </div>
  );
}
