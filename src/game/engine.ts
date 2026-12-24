import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BASE_CORE_POS,
  BLOCK_HARDNESS,
  BLOCK_NAMES,
  BlockDelta,
  BlockId,
  CharacterAppearance,
  ChatMessage,
  DAY_DURATION_SEC,
  DEFAULT_APPEARANCE,
  ITEMS,
  InventorySlot,
  ItemId,
  NPCS,
  NpcDef,
  RECIPES,
  RemotePlayerState,
  WATER_LEVEL,
  WORLD_HEIGHT,
  WORLD_SIZE,
  WeatherType,
  blockKey,
  blockToDropItem,
  isNightTime,
  isSolidBlock,
} from '../../shared/types.ts';
import { sound } from './audio.ts';
import {
  AnimalRig,
  NpcRig,
  RemoteAvatarRig,
  ZombieRig,
  ZombieVariant,
  buildViewmodelForItem,
  createAnimalModel,
  createBaseCoreCrystal,
  createCustomizablePlayerAvatar,
  createCyclopsZombie,
  createNpcModel,
  createRemotePlayerAvatar,
} from './entities.ts';
import { ChunkMesher } from './mesher.ts';
import { GameNetworkClient } from './network.ts';
import { createVoxelAtlas } from './textures.ts';
import { LANDMARKS, VoxelWorld } from './world.ts';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';
export type GameMode = 'offline' | 'online';

export type CameraMode = 'third' | 'wide' | 'first';

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  roomId: string;
  playerName: string;
  connected: boolean;
  playersOnline: number;
  cameraMode: CameraMode;
  showCharacter: boolean;
  hp: number;
  maxHp: number;
  hunger: number;
  stamina: number;
  coins: number;
  day: number;
  timeOfDay: number;
  isNight: boolean;
  weather: WeatherType;
  coreHp: number;
  coreMaxHp: number;
  kills: number;
  zombiesAlive: number;
  hotbar: Array<InventorySlot | null>;
  selectedSlot: number;
  inventory: InventorySlot[];
  storage: InventorySlot[];
  pointerLocked: boolean;
  riding: string | null;
  targetLabel: string | null;
  interactPrompt: string | null;
  mineProgress: number;
  toast: string | null;
  playerPos: { x: number; y: number; z: number; yaw: number };
  chat: ChatMessage[];
  remoteDots: Array<{ x: number; z: number; name: string; color: string }>;
  zombieDots: Array<{ x: number; z: number }>;
  muted: boolean;
  damageFlash: number;
  lightningFlash: number;
}

interface ZombieEntity {
  id: number;
  variant: ZombieVariant;
  rig: ZombieRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  windup: number;
  hitFlash: number;
  walkPhase: number;
  groanTimer: number;
}

interface AnimalEntity {
  rig: AnimalRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  wanderTimer: number;
  walkPhase: number;
  mounted: boolean;
  productCooldown: number;
  homeMinX: number;
  homeMaxX: number;
  homeMinZ: number;
  homeMaxZ: number;
}

interface ArrowEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface RemotePlayerVisual {
  rig: RemoteAvatarRig;
  target: RemotePlayerState;
  curX: number;
  curY: number;
  curZ: number;
  curYaw: number;
  walkPhase: number;
}

// Reusable scratch math objects (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _col1 = new THREE.Color();
const _col2 = new THREE.Color();
const _col3 = new THREE.Color();

const SAVE_KEY = 'nusacraft_offline_save_v1';

export class NusaCraftEngine {
  private container: HTMLElement;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onInteractNpc: (npc: NpcDef) => void;
  private onOpenStorage: () => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudEmitTimer = 0;

  private world: VoxelWorld;
  private mesher: ChunkMesher;
  private atlasTex: THREE.CanvasTexture;

  // Lighting & Sky
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private playerTorchLight: THREE.PointLight;
  private coreLight: THREE.PointLight;
  private lampLights: THREE.PointLight[] = [];
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private stars: THREE.Points;
  private cloudGroup = new THREE.Group();
  private rainLines: THREE.LineSegments;
  private rainGeo: THREE.BufferGeometry;

  // Entities
  private coreObj: { group: THREE.Group; crystal: THREE.Mesh; ring: THREE.Mesh };
  private npcs: NpcRig[] = [];
  private zombies: ZombieEntity[] = [];
  private animals: AnimalEntity[] = [];
  private arrows: ArrowEntity[] = [];
  private particles: Particle[] = [];
  private particleGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private remotePlayers = new Map<string, RemotePlayerVisual>();
  private nextZombieId = 1;

  // Target block highlight & Viewmodel
  private highlightBox: THREE.LineSegments;
  private viewmodelPivot = new THREE.Group();
  private currentViewmodelItem: ItemId | null = null;
  private swingTimer = 0;
  private walkBob = 0;

  // Player state & Full-body Avatar
  private phase: GamePhase = 'title';
  private mode: GameMode = 'offline';
  private cameraMode: CameraMode = 'third';
  private showCharacter = true;
  private roomId = 'KOTA-01';
  private playerName = 'Petualang';
  private playerColor = '#38bdf8';
  private appearance: CharacterAppearance = DEFAULT_APPEARANCE;
  private localAvatar: RemoteAvatarRig | null = null;
  private px = 64.5;
  private py = 9.0;
  private pz = 71.5;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = 0;
  private pitch = -0.18;
  private onGround = false;
  private coyoteTimer = 0;
  private ridingAnimal: AnimalEntity | null = null;
  private hoofTimer = 0;
  // Mobile touch virtual joystick input
  private touchMoveX = 0;
  private touchMoveY = 0;

  // Survival & Progression
  private hp = 100;
  private maxHp = 100;
  private hunger = 100;
  private stamina = 100;
  private coins = 120;
  private day = 1;
  private timeOfDay = 0.26; // crisp morning (start of 5-minute daytime)
  private weather: WeatherType = 'cerah';
  private weatherTimer = 85;
  private lightningCooldown = 9;
  private lightningFlash = 0;
  private coreHp = 500;
  private coreMaxHp = 500;
  private kills = 0;
  private waveSpawnTimer = 2;
  private wasNight = false;

  // Feel: hitstop, shake, flashes
  private hitstopTimer = 0;
  private shakeAmp = 0;
  private damageFlash = 0;
  private toastMsg: string | null = null;
  private toastTimer = 0;

  // Inventory & Storage
  private hotbar: Array<InventorySlot | null> = new Array(9).fill(null);
  private selectedSlot = 0;
  private inventory: InventorySlot[] = [];
  private storage: InventorySlot[] = [];
  private blockDeltas = new Map<string, BlockDelta>();

  // Raycast & Mining
  private targetBlock: { x: number; y: number; z: number; nx: number; ny: number; nz: number; id: BlockId } | null = null;
  private mineProgress = 0;
  private attackCooldown = 0;
  private interactAction: { prompt: string; run: () => void } | null = null;

  // Input
  private keys = new Set<string>();
  private pointerLocked = false;
  private mouseLeftHeld = false;
  private mouseRightQueued = false;
  private jumpQueued = false;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private modalOpen = false;
  private titleOrbitAngle = 0.7;

  // Networking & Chat
  private network: GameNetworkClient;
  private chat: ChatMessage[] = [];
  private connected = false;
  private saveTimer = 0;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHudUpdate: (snap: HudSnapshot) => void;
      onInteractNpc: (npc: NpcDef) => void;
      onOpenStorage: () => void;
    },
  ) {
    this.container = container;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onInteractNpc = callbacks.onInteractNpc;
    this.onOpenStorage = callbacks.onOpenStorage;

    // Software WebGL guard (read from GPU renderer string only)
    this.isSoftwareGl = (() => {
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

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7dbbe8');
    this.scene.fog = new THREE.Fog('#93c5e8', 42, 130);

    // Zero-dependency studio environment reflections for metal/crystal PBR materials
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(72, w / h, 0.1, 280);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // Viewmodel attached to camera
    this.viewmodelPivot.position.set(0.46, -0.38, -0.62);
    this.camera.add(this.viewmodelPivot);

    // Build procedural voxel atlas & world
    const atlas = createVoxelAtlas(this.renderer.capabilities.getMaxAnisotropy());
    this.atlasTex = atlas.texture;
    this.world = new VoxelWorld();
    this.mesher = new ChunkMesher(this.world, atlas.texture, atlas.getUV);
    this.mesher.buildAll();
    this.scene.add(this.mesher.group);

    // Distant ocean plane beyond island edges for seamless natural horizon
    const oceanGeo = new THREE.PlaneGeometry(520, 520);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshLambertMaterial({ color: '#247bb8', transparent: true, opacity: 0.85 });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(WORLD_SIZE / 2, WATER_LEVEL + 0.82, WORLD_SIZE / 2);
    this.scene.add(ocean);

    // Lighting rig (warm key sun/moon + cool hemisphere fill)
    this.hemiLight = new THREE.HemisphereLight('#a8d8f8', '#52493d', 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d4', 1.45);
    this.sunLight.position.set(45, 70, 35);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    const d = 44;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 180;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunLight.target.position.set(64, 7, 64);
    this.scene.add(this.sunLight, this.sunLight.target);

    // Player torch dynamic light (brightens at night when holding torch/lamp)
    this.playerTorchLight = new THREE.PointLight('#ffbb55', 0, 14, 1.6);
    this.scene.add(this.playerTorchLight);

    // Base Core crystal monument
    this.coreObj = createBaseCoreCrystal();
    this.coreObj.group.position.set(BASE_CORE_POS.x + 0.5, BASE_CORE_POS.y + 0.5, BASE_CORE_POS.z + 0.5);
    this.scene.add(this.coreObj.group);
    this.coreLight = new THREE.PointLight('#38bdf8', 2.0, 16, 1.5);
    this.coreLight.position.set(BASE_CORE_POS.x + 0.5, BASE_CORE_POS.y + 2.4, BASE_CORE_POS.z + 0.5);
    this.scene.add(this.coreLight);

    // Street lamp point lights (active dusk/night)
    this.world.lampPositions.slice(0, 8).forEach((lp) => {
      const pl = new THREE.PointLight('#ffd27a', 0, 14, 1.6);
      pl.position.set(lp.x, lp.y + 0.2, lp.z);
      this.scene.add(pl);
      this.lampLights.push(pl);
    });

    // Voxel Sun & Moon + Stars + Clouds
    this.sunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#fef08a' }),
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7, 7, 7),
      new THREE.MeshBasicMaterial({ color: '#e2e8f0' }),
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    // Stars
    const starPos = new Float32Array(360 * 3);
    for (let i = 0; i < 360; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 165;
      starPos[i * 3] = 64 + Math.cos(theta) * Math.cos(phi) * r;
      starPos[i * 3 + 1] = Math.sin(phi) * r + 20;
      starPos[i * 3 + 2] = 64 + Math.sin(theta) * Math.cos(phi) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, sizeAttenuation: true }));
    this.scene.add(this.stars);

    // Drifting voxel clouds
    const cloudMat = new THREE.MeshLambertMaterial({ color: '#f8fafc', transparent: true, opacity: 0.82 });
    for (let i = 0; i < 18; i++) {
      const wC = 8 + Math.random() * 14;
      const dC = 6 + Math.random() * 10;
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(wC, 2.2, dC), cloudMat);
      cMesh.position.set(Math.random() * 170 - 20, 34 + Math.random() * 6, Math.random() * 170 - 20);
      this.cloudGroup.add(cMesh);
    }
    this.scene.add(this.cloudGroup);

    // Rain particle lines
    const rainCount = 420;
    const rainArr = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 44;
      const ry = Math.random() * 24;
      const rz = (Math.random() - 0.5) * 44;
      rainArr[i * 6] = rx;
      rainArr[i * 6 + 1] = ry;
      rainArr[i * 6 + 2] = rz;
      rainArr[i * 6 + 3] = rx - 0.1;
      rainArr[i * 6 + 4] = ry - 1.3;
      rainArr[i * 6 + 5] = rz;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
    this.rainLines = new THREE.LineSegments(
      this.rainGeo,
      new THREE.LineBasicMaterial({ color: '#93c5fd', transparent: true, opacity: 0.58 }),
    );
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // Block highlight wireframe
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01));
    this.highlightBox = new THREE.LineSegments(
      boxEdges,
      new THREE.LineBasicMaterial({ color: '#fef08a', linewidth: 2 }),
    );
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    // Spawn NPCs, Farm Animals, Fish, and Mountable Vehicles
    this.spawnNpcsAndAnimals();

    // Give starter survival loadout
    this.resetLoadout();

    // Network client
    this.network = new GameNetworkClient({
      onInit: (d) => {
        this.roomId = d.roomId;
        this.day = d.day;
        this.timeOfDay = d.timeOfDay;
        this.weather = d.weather;
        this.coreHp = d.coreHp;
        this.coreMaxHp = d.coreMaxHp;
        this.kills = d.kills;
        this.storage = d.storage;
        this.chat = d.chat;
        // Apply server block deltas
        for (const delta of d.deltas) {
          this.applyBlockSilent(delta.x, delta.y, delta.z, delta.id);
        }
        // Spawn existing friends
        for (const p of d.players) this.upsertRemotePlayer(p);
        this.emitHud();
      },
      onPlayerJoined: (p) => {
        this.upsertRemotePlayer(p);
        this.emitHud();
      },
      onPlayerLeft: (id) => {
        const rp = this.remotePlayers.get(id);
        if (rp) {
          this.scene.remove(rp.rig.group);
          this.remotePlayers.delete(id);
        }
        this.emitHud();
      },
      onPlayerMoved: (p) => this.upsertRemotePlayer(p),
      onBlockUpdated: (x, y, z, id, by) => {
        if (by !== this.network.playerId) {
          this.applyBlockSilent(x, y, z, id);
        }
      },
      onChat: (msg) => {
        if (!this.chat.some((c) => c.id === msg.id)) {
          this.chat.push(msg);
          if (this.chat.length > 60) this.chat.shift();
          this.emitHud();
        }
      },
      onStorageUpdated: (st) => {
        this.storage = st;
        this.emitHud();
      },
      onWorldTick: (d) => {
        this.day = d.day;
        this.timeOfDay = d.timeOfDay;
        this.weather = d.weather;
        this.coreHp = d.coreHp;
        this.coreMaxHp = d.coreMaxHp;
        this.kills = d.kills;
      },
      onConnectionChange: (c) => {
        this.connected = c;
        this.emitHud();
      },
    });

    this.bindEvents();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.emitHud();
    this.lastTime = performance.now();
    this.tick();
  }

  private resetLoadout() {
    this.hotbar = [
      { item: 'wood_sword', count: 1 },
      { item: 'wood_pick', count: 1 },
      { item: 'wood_axe', count: 1 },
      { item: 'cobble', count: 32 },
      { item: 'oak_plank', count: 32 },
      { item: 'torch', count: 12 },
      { item: 'bread', count: 5 },
      { item: 'fishing_rod', count: 1 },
      { item: 'bow', count: 1 },
    ];
    this.selectedSlot = 0;
    this.inventory = [
      { item: 'arrow', count: 20 },
      { item: 'oak_log', count: 10 },
      { item: 'iron_ingot', count: 4 },
      { item: 'coal', count: 6 },
      { item: 'medkit', count: 1 },
    ];
    this.storage = [
      { item: 'oak_plank', count: 32 },
      { item: 'cobble', count: 32 },
      { item: 'torch', count: 16 },
      { item: 'bread', count: 8 },
      { item: 'arrow', count: 24 },
    ];
    this.refreshViewmodel();
  }

  private spawnNpcsAndAnimals() {
    // 7 Named NPCs with distinct roles — place strictly inside buildings/pier, never on roofs
    for (const def of NPCS) {
      const rig = createNpcModel(def);
      const standY = this.world.getInteriorStandY(def.x, def.z, 8);
      rig.group.position.set(def.x + 0.5, standY, def.z + 0.5);
      this.scene.add(rig.group);
      this.npcs.push(rig);
    }

    // Modern Ranch Animals (Sapi, Domba, Ayam)
    const addAnimal = (kind: AnimalRig['kind'], x: number, z: number, minX: number, maxX: number, minZ: number, maxZ: number) => {
      const rig = createAnimalModel(kind);
      const y = kind === 'ikan' ? WATER_LEVEL + 1.35 : this.world.getInteriorStandY(x, z, 8);
      rig.group.position.set(x, y, z);
      this.scene.add(rig.group);
      this.animals.push({
        rig,
        x,
        y,
        z,
        yaw: Math.random() * Math.PI * 2,
        targetX: x,
        targetZ: z,
        wanderTimer: Math.random() * 3,
        walkPhase: Math.random() * Math.PI * 2,
        mounted: false,
        productCooldown: 0,
        homeMinX: minX,
        homeMaxX: maxX,
        homeMinZ: minZ,
        homeMaxZ: maxZ,
      });
    };

    // Ranch bounds (74..83, 88..97)
    addAnimal('sapi', 76, 91, 74, 83, 88, 97);
    addAnimal('sapi', 79, 94, 74, 83, 88, 97);
    addAnimal('sapi', 81, 90, 74, 83, 88, 97);
    addAnimal('domba', 75, 95, 74, 83, 88, 97);
    addAnimal('domba', 80, 96, 74, 83, 88, 97);
    addAnimal('ayam', 77, 92, 74, 83, 88, 97);
    addAnimal('ayam', 82, 93, 74, 83, 88, 97);
    addAnimal('ayam', 78, 89, 74, 83, 88, 97);

    // Swimming Fish inside Kolam Ikan (41..52, 87..96)
    for (let i = 0; i < 8; i++) {
      addAnimal('ikan', 42 + Math.random() * 10, 88 + Math.random() * 8, 41, 52, 87, 96);
    }

    // Mountable Vehicle Animals (Kuda & Banteng) near plaza & ranch
    addAnimal('kuda', 69, 73, 56, 76, 62, 84);
    addAnimal('kuda', 56, 61, 48, 70, 56, 72);
    addAnimal('banteng', 74, 84, 62, 86, 80, 96);
  }

  private upsertRemotePlayer(p: RemotePlayerState) {
    let rp = this.remotePlayers.get(p.id);
    if (!rp) {
      const rig = createRemotePlayerAvatar(p.name, p.color, p.appearance);
      rig.group.position.set(p.x, p.y, p.z);
      this.scene.add(rig.group);
      rp = { rig, target: p, curX: p.x, curY: p.y, curZ: p.z, curYaw: p.yaw, walkPhase: 0 };
      this.remotePlayers.set(p.id, rp);
    } else {
      rp.target = p;
    }
  }

  private rebuildLocalAvatar() {
    if (this.localAvatar) {
      this.scene.remove(this.localAvatar.group);
      this.localAvatar = null;
    }
    this.localAvatar = createCustomizablePlayerAvatar(this.appearance, this.playerName, false);
    this.localAvatar.group.position.set(this.px, this.py, this.pz);
    this.scene.add(this.localAvatar.group);
    this.refreshHandSocket();
  }

  private refreshHandSocket() {
    if (!this.localAvatar) return;
    const sock = this.localAvatar.handSocket;
    while (sock.children.length > 0) sock.remove(sock.children[0]);
    const item = this.hotbar[this.selectedSlot]?.item ?? null;
    if (item) {
      const m = buildViewmodelForItem(item);
      m.scale.setScalar(0.88);
      sock.add(m);
    }
  }

  public setAppearance(name: string, appearance: CharacterAppearance) {
    this.playerName = name.trim().slice(0, 18) || 'Petualang';
    this.appearance = { ...appearance };
    this.playerColor = appearance.shirtColor;
    this.rebuildLocalAvatar();
    this.emitHud();
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'third' ? 'wide' : this.cameraMode === 'wide' ? 'first' : 'third';
    this.showToast(
      this.cameraMode === 'third'
        ? 'Kamera: Orang Ketiga (Tubuh Utuh)'
        : this.cameraMode === 'wide'
        ? 'Kamera: Belakang Jauh'
        : 'Kamera: Orang Pertama (FPS)',
    );
    this.emitHud();
    return this.cameraMode;
  }

  public setShowCharacter(show: boolean) {
    this.showCharacter = show;
    if (this.localAvatar) {
      this.localAvatar.group.visible = this.phase === 'playing' && this.showCharacter && this.cameraMode !== 'first';
    }
    this.emitHud();
  }

  public toggleShowCharacter(): boolean {
    this.showCharacter = !this.showCharacter;
    if (this.localAvatar) {
      this.localAvatar.group.visible = this.phase === 'playing' && this.showCharacter && this.cameraMode !== 'first';
    }
    this.showToast(this.showCharacter ? 'Karakter ditampilkan' : 'Karakter disembunyikan');
    this.emitHud();
    return this.showCharacter;
  }

  // Mobile Touch virtual input handlers
  public setTouchMove(x: number, y: number) {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public touchLook(dx: number, dy: number) {
    if (this.phase !== 'playing' || this.modalOpen) return;
    const sens = 0.0055;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.25, 1.1);
  }

  public setTouchMine(held: boolean) {
    sound.unlock();
    this.mouseLeftHeld = held;
  }

  public touchPlace() {
    sound.unlock();
    this.mouseRightQueued = true;
  }

  public touchJump() {
    sound.unlock();
    this.jumpQueued = true;
  }

  public touchInteract() {
    sound.unlock();
    if (this.interactAction && !this.modalOpen) {
      this.interactAction.run();
    }
  }

  private applyBlockSilent(x: number, y: number, z: number, id: BlockId) {
    this.world.set(x, y, z, id);
    this.blockDeltas.set(blockKey(x, y, z), { x, y, z, id });
    this.mesher.rebuildAtBlock(x, z);
  }

  // Public Controls called from React UI
  public startGame(opts: { mode: GameMode; roomId: string; name: string; appearance?: CharacterAppearance }) {
    sound.unlock();
    this.mode = opts.mode;
    this.roomId = (opts.roomId || 'KOTA-01').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'KOTA-01';
    this.playerName = opts.name.trim().slice(0, 18) || 'Petualang';
    if (opts.appearance) {
      this.appearance = { ...opts.appearance };
      this.playerColor = opts.appearance.shirtColor;
    } else {
      const colors = ['#38bdf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa'];
      this.playerColor = colors[Math.floor(Math.random() * colors.length)];
    }

    this.hp = this.maxHp;
    this.hunger = 100;
    this.stamina = 100;
    this.px = 64.5;
    this.py = 9.0;
    this.pz = 72.5;
    this.yaw = 0;
    this.pitch = -0.18;
    this.cameraMode = 'third'; // Full-body third-person view by default
    this.phase = 'playing';
    this.rebuildLocalAvatar();

    if (this.mode === 'online') {
      this.network.connect(this.roomId, this.playerName, this.playerColor, this.appearance);
      this.showToast(`Terhubung ke ruang ${this.roomId}`);
    } else {
      this.loadOfflineSave();
      this.chat = [
        {
          id: 'off_1',
          sender: 'Sistem',
          text: 'Mode Offline aktif. Kemajuan otomatis tersimpan di perangkat ini.',
          color: '#fbbf24',
          ts: Date.now(),
          system: true,
        },
      ];
      this.showToast('Selamat datang di NusaCraft! Tekan [V] ganti kamera.');
    }
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (!isTouch) this.requestPointerLock();
    this.emitHud();
  }

  public restartGame() {
    sound.unlock();
    this.zombies.forEach((z) => this.scene.remove(z.rig.group));
    this.zombies = [];
    this.hp = this.maxHp;
    this.hunger = 100;
    this.stamina = 100;
    this.coreHp = this.coreMaxHp;
    this.px = 64.5;
    this.py = 9.0;
    this.pz = 72.5;
    this.yaw = 0;
    this.pitch = 0;
    this.phase = 'playing';
    if (this.mode === 'offline') {
      this.timeOfDay = 0.26;
    }
    this.showToast('Markas dipulihkan! Bersiaplah.');
    this.requestPointerLock();
    this.emitHud();
  }

  public setModalOpen(open: boolean) {
    this.modalOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseLeftHeld = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    }
  }

  public setPaused(paused: boolean) {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.keys.clear();
      this.mouseLeftHeld = false;
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      this.requestPointerLock();
    }
    this.emitHud();
  }

  public requestPointerLock() {
    if (this.modalOpen || this.phase !== 'playing') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag-look works in sandboxed iframes
    }
  }

  public selectSlot(index: number) {
    this.selectedSlot = Math.max(0, Math.min(8, index));
    this.refreshViewmodel();
    this.emitHud();
  }

  public toggleMute(): boolean {
    const m = sound.toggleMute();
    this.emitHud();
    return m;
  }

  public sendChat(text: string) {
    const clean = text.trim();
    if (!clean) return;
    if (this.mode === 'online') {
      this.network.sendChat(clean);
    } else {
      this.chat.push({
        id: `loc_${Date.now()}`,
        sender: this.playerName,
        text: clean,
        color: this.playerColor,
        ts: Date.now(),
      });
      if (this.chat.length > 60) this.chat.shift();
      this.emitHud();
    }
  }

  public skipToNight() {
    if (this.mode === 'online') {
      this.network.sendSkipToNight();
    } else {
      this.timeOfDay = 0.75;
    }
    this.showToast('Malam 5 menit dimulai! Zombie bermata 1 keluar...');
    this.emitHud();
  }

  public teleportToLandmark(id: string) {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    this.px = lm.x + 0.5;
    this.pz = lm.z + 2.5;
    this.py =
      id === 'tambang'
        ? this.world.getGroundHeight(this.px, this.pz) + 1.5
        : this.world.getInteriorStandY(this.px, this.pz, 8) + 0.1;
    this.pvx = this.pvy = this.pvz = 0;
    this.showToast(`Menuju ${lm.label}`);
    this.emitHud();
  }

  public summonHorse() {
    const horse = this.animals.find((a) => a.rig.kind === 'kuda');
    if (!horse) return;
    horse.x = this.px + Math.sin(this.yaw) * -2.2;
    horse.z = this.pz + Math.cos(this.yaw) * -2.2;
    horse.y = this.world.getGroundHeight(horse.x, horse.z) + 1;
    horse.rig.group.position.set(horse.x, horse.y, horse.z);
    sound.playHoof();
    this.showToast('Kuda dipanggil ke dekatmu! Tekan [E] untuk naik.');
  }

  public craftRecipe(recipeId: string): boolean {
    const recipe = RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    for (const ing of recipe.ingredients) {
      if (this.countItem(ing.item) < ing.count) {
        this.showToast(`Bahan kurang: ${ITEMS[ing.item].name}`);
        return false;
      }
    }
    for (const ing of recipe.ingredients) {
      this.removeItem(ing.item, ing.count);
    }
    this.addItem(recipe.out, recipe.count);
    sound.playCraft();
    this.showToast(`Berhasil membuat ${ITEMS[recipe.out].name} ×${recipe.count}`);
    this.saveOfflineIfNeeded(true);
    this.emitHud();
    return true;
  }

  public buyItem(itemId: ItemId): boolean {
    const def = ITEMS[itemId];
    if (!def.buyPrice || this.coins < def.buyPrice) {
      this.showToast('Koin tidak cukup!');
      return false;
    }
    this.coins -= def.buyPrice;
    this.addItem(itemId, 1);
    sound.playCoin();
    this.showToast(`Membeli ${def.name}`);
    this.saveOfflineIfNeeded(true);
    this.emitHud();
    return true;
  }

  public sellItem(itemId: ItemId): boolean {
    const def = ITEMS[itemId];
    if (!def.sellPrice || this.countItem(itemId) <= 0) return false;
    this.removeItem(itemId, 1);
    this.coins += def.sellPrice;
    sound.playCoin();
    this.showToast(`Menjual ${def.name} (+${def.sellPrice} koin)`);
    this.saveOfflineIfNeeded(true);
    this.emitHud();
    return true;
  }

  public healAtHospital(): boolean {
    if (this.hp >= this.maxHp) {
      this.showToast('Kesehatan sudah penuh.');
      return false;
    }
    const cost = 15;
    if (this.coins < cost) {
      this.showToast('Butuh 15 koin untuk perawatan.');
      return false;
    }
    this.coins -= cost;
    this.hp = this.maxHp;
    this.hunger = Math.min(100, this.hunger + 30);
    sound.playHeal();
    this.showToast('dr. Sari menyembuhkan lukamu!');
    this.emitHud();
    return true;
  }

  public upgradeBaseCore(): boolean {
    const cost = 80;
    if (this.coins < cost) {
      this.showToast('Butuh 80 koin untuk memperkuat Markas.');
      return false;
    }
    this.coins -= cost;
    this.coreMaxHp += 250;
    this.coreHp = Math.min(this.coreMaxHp, this.coreHp + 250);
    if (this.mode === 'online') this.network.sendCoreUpgrade(250);
    sound.playHeal();
    this.showToast('Inti Markas diperkuat (+250 HP)!');
    this.emitHud();
    return true;
  }

  public useItemFromInventory(itemId: ItemId) {
    const def = ITEMS[itemId];
    if (def.category === 'food' || def.category === 'med') {
      if (this.removeItem(itemId, 1)) {
        if (def.heal) this.hp = Math.min(this.maxHp, this.hp + def.heal);
        if (def.hunger) this.hunger = Math.min(100, this.hunger + def.hunger);
        if (def.stamina) this.stamina = Math.min(100, this.stamina + def.stamina);
        if (def.category === 'med') sound.playHeal();
        else sound.playEat();
        this.showToast(`Menggunakan ${def.name}`);
        this.emitHud();
      }
      return;
    }
    // Equip into active hotbar slot by swapping
    const existingHot = this.hotbar.findIndex((s) => s?.item === itemId);
    if (existingHot >= 0) {
      this.selectedSlot = existingHot;
      this.refreshViewmodel();
      this.emitHud();
      return;
    }
    const invIdx = this.inventory.findIndex((s) => s.item === itemId);
    if (invIdx >= 0) {
      const invItem = this.inventory[invIdx];
      const prev = this.hotbar[this.selectedSlot];
      this.hotbar[this.selectedSlot] = invItem;
      this.inventory.splice(invIdx, 1);
      if (prev) this.inventory.push(prev);
      this.refreshViewmodel();
      this.emitHud();
    }
  }

  public depositToStorage(itemId: ItemId, count = 1) {
    const have = this.countItem(itemId);
    const take = Math.min(have, count);
    if (take <= 0) return;
    this.removeItem(itemId, take);
    const s = this.storage.find((x) => x.item === itemId);
    if (s) s.count += take;
    else this.storage.push({ item: itemId, count: take });
    if (this.mode === 'online') this.network.sendStorage(this.storage);
    sound.playPlace();
    this.saveOfflineIfNeeded(true);
    this.emitHud();
  }

  public withdrawFromStorage(itemId: ItemId, count = 1) {
    const idx = this.storage.findIndex((x) => x.item === itemId);
    if (idx < 0) return;
    const take = Math.min(this.storage[idx].count, count);
    this.storage[idx].count -= take;
    if (this.storage[idx].count <= 0) this.storage.splice(idx, 1);
    this.addItem(itemId, take);
    if (this.mode === 'online') this.network.sendStorage(this.storage);
    sound.playPlace();
    this.saveOfflineIfNeeded(true);
    this.emitHud();
  }

  public countItem(id: ItemId): number {
    let total = 0;
    for (const s of this.hotbar) if (s?.item === id) total += s.count;
    for (const s of this.inventory) if (s.item === id) total += s.count;
    return total;
  }

  private addItem(id: ItemId, count: number) {
    const def = ITEMS[id];
    let left = count;
    // Try stacking in hotbar
    for (const s of this.hotbar) {
      if (s && s.item === id && s.count < def.maxStack && left > 0) {
        const add = Math.min(left, def.maxStack - s.count);
        s.count += add;
        left -= add;
      }
    }
    // Try stacking in inventory
    for (const s of this.inventory) {
      if (s.item === id && s.count < def.maxStack && left > 0) {
        const add = Math.min(left, def.maxStack - s.count);
        s.count += add;
        left -= add;
      }
    }
    // Empty hotbar slot
    if (left > 0) {
      const emptyIdx = this.hotbar.findIndex((s) => s === null);
      if (emptyIdx >= 0) {
        const add = Math.min(left, def.maxStack);
        this.hotbar[emptyIdx] = { item: id, count: add };
        left -= add;
      }
    }
    // Push to inventory
    while (left > 0) {
      const add = Math.min(left, def.maxStack);
      this.inventory.push({ item: id, count: add });
      left -= add;
    }
    this.refreshViewmodel();
  }

  private removeItem(id: ItemId, count: number): boolean {
    if (this.countItem(id) < count) return false;
    let left = count;
    // Prefer removing from inventory first, then hotbar
    for (let i = this.inventory.length - 1; i >= 0 && left > 0; i--) {
      if (this.inventory[i].item === id) {
        const take = Math.min(left, this.inventory[i].count);
        this.inventory[i].count -= take;
        left -= take;
        if (this.inventory[i].count <= 0) this.inventory.splice(i, 1);
      }
    }
    for (let i = 0; i < this.hotbar.length && left > 0; i++) {
      const s = this.hotbar[i];
      if (s && s.item === id) {
        const take = Math.min(left, s.count);
        s.count -= take;
        left -= take;
        if (s.count <= 0) this.hotbar[i] = null;
      }
    }
    this.refreshViewmodel();
    return true;
  }

  private refreshViewmodel() {
    const item = this.hotbar[this.selectedSlot]?.item ?? null;
    if (item === this.currentViewmodelItem && this.viewmodelPivot.children.length > 0) return;
    this.currentViewmodelItem = item;
    while (this.viewmodelPivot.children.length > 0) {
      const c = this.viewmodelPivot.children[0];
      this.viewmodelPivot.remove(c);
    }
    this.viewmodelPivot.add(buildViewmodelForItem(item));
    this.refreshHandSocket();
  }

  private showToast(msg: string) {
    this.toastMsg = msg;
    this.toastTimer = 2.8;
    this.emitHud();
  }

  private saveOfflineIfNeeded(force = false) {
    if (this.mode !== 'offline') return;
    if (!force && this.saveTimer < 8) return;
    this.saveTimer = 0;
    try {
      const data = {
        coins: this.coins,
        day: this.day,
        kills: this.kills,
        coreHp: this.coreHp,
        coreMaxHp: this.coreMaxHp,
        hotbar: this.hotbar,
        inventory: this.inventory,
        storage: this.storage,
        deltas: Array.from(this.blockDeltas.values()),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore quota errors
    }
  }

  private loadOfflineSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (typeof d.coins === 'number') this.coins = d.coins;
      if (typeof d.day === 'number') this.day = d.day;
      if (typeof d.kills === 'number') this.kills = d.kills;
      if (typeof d.coreMaxHp === 'number') this.coreMaxHp = d.coreMaxHp;
      if (typeof d.coreHp === 'number') this.coreHp = Math.max(200, d.coreHp);
      if (Array.isArray(d.hotbar) && d.hotbar.length === 9) this.hotbar = d.hotbar;
      if (Array.isArray(d.inventory)) this.inventory = d.inventory;
      if (Array.isArray(d.storage)) this.storage = d.storage;
      if (Array.isArray(d.deltas)) {
        for (const dl of d.deltas) {
          this.applyBlockSilent(dl.x, dl.y, dl.z, dl.id);
        }
      }
      this.refreshViewmodel();
    } catch {
      // ignore corrupt save
    }
  }

  private spawnParticles(x: number, y: number, z: number, color: string | number, count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, z + (Math.random() - 0.5) * 0.5);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 1.5 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 5.2,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  // Exact fast DDA voxel raycast from camera
  private updateTargetBlock() {
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    this.camera.getWorldDirection(_v1);
    const dx = _v1.x;
    const dy = _v1.y;
    const dz = _v1.z;

    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);

    const stepX = dx > 0 ? 1 : -1;
    const stepY = dy > 0 ? 1 : -1;
    const stepZ = dz > 0 ? 1 : -1;

    const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : 1e9;
    const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : 1e9;
    const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : 1e9;

    let tMaxX = dx > 0 ? (x + 1 - ox) * tDeltaX : (ox - x) * tDeltaX;
    let tMaxY = dy > 0 ? (y + 1 - oy) * tDeltaY : (oy - y) * tDeltaY;
    let tMaxZ = dz > 0 ? (z + 1 - oz) * tDeltaZ : (oz - z) * tDeltaZ;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let t = 0;
    const maxDist = 6.2;

    while (t < maxDist) {
      const id = this.world.get(x, y, z);
      if (id !== BlockId.Air && id !== BlockId.Water) {
        this.targetBlock = { x, y, z, nx, ny, nz, id };
        this.highlightBox.position.set(x + 0.5, y + 0.5, z + 0.5);
        this.highlightBox.visible = true;
        return;
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY < tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
    this.targetBlock = null;
    this.highlightBox.visible = false;
  }

  private tryMeleeOrShoot(heldItem: ItemId | null): boolean {
    if (this.attackCooldown > 0) return false;
    const def = heldItem ? ITEMS[heldItem] : null;
    this.swingTimer = 0.25;

    // Shoot bow projectile
    if (def?.toolType === 'bow') {
      if (this.countItem('arrow') <= 0) {
        this.showToast('Anak panah habis! Beli di Bang Raka atau craft.');
        this.attackCooldown = 0.4;
        return true;
      }
      this.removeItem('arrow', 1);
      this.attackCooldown = 0.42;
      sound.playBow();
      this.camera.getWorldDirection(_v1);
      const arrowMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.06, 0.72),
        new THREE.MeshBasicMaterial({ color: '#fde047' }),
      );
      arrowMesh.position.set(this.camera.position.x + _v1.x * 0.8, this.camera.position.y - 0.1, this.camera.position.z + _v1.z * 0.8);
      arrowMesh.lookAt(arrowMesh.position.x + _v1.x, arrowMesh.position.y + _v1.y, arrowMesh.position.z + _v1.z);
      this.scene.add(arrowMesh);
      this.arrows.push({
        mesh: arrowMesh,
        x: arrowMesh.position.x,
        y: arrowMesh.position.y,
        z: arrowMesh.position.z,
        vx: _v1.x * 34,
        vy: _v1.y * 34 + 1.5,
        vz: _v1.z * 34,
        life: 3.0,
      });
      return true;
    }

    // Check melee hit against Cyclops Zombies
    this.camera.getWorldDirection(_v1);
    let bestZ: ZombieEntity | null = null;
    let bestDist = 4.2;
    for (const z of this.zombies) {
      _v2.set(z.x - this.camera.position.x, z.y + 1.0 - this.camera.position.y, z.z - this.camera.position.z);
      const dist = _v2.length();
      if (dist < bestDist) {
        _v2.divideScalar(dist);
        if (_v1.dot(_v2) > 0.68) {
          bestDist = dist;
          bestZ = z;
        }
      }
    }

    if (bestZ) {
      const dmg = def?.damage ?? 8;
      this.damageZombie(bestZ, dmg, _v1.x * 6, _v1.z * 6, def?.toolType === 'sword');
      this.attackCooldown = def?.toolType === 'sword' ? 0.34 : 0.42;
      return true;
    }
    return false;
  }

  private damageZombie(z: ZombieEntity, dmg: number, knockX: number, knockZ: number, heavy = false) {
    z.hp -= dmg;
    z.hitFlash = 0.16;
    z.vx += knockX;
    z.vz += knockZ;
    this.hitstopTimer = heavy ? 0.045 : 0.025;
    this.shakeAmp = Math.max(this.shakeAmp, heavy ? 0.16 : 0.08);
    sound.playHit(heavy);
    this.spawnParticles(z.x, z.y + 1.2, z.z, '#ef4444', heavy ? 10 : 6);

    if (z.hp <= 0) {
      this.scene.remove(z.rig.group);
      this.zombies = this.zombies.filter((item) => item.id !== z.id);
      const reward = z.variant === 'brute' ? 35 : z.variant === 'cepat' ? 20 : 14;
      this.coins += reward;
      this.kills += 1;
      if (this.mode === 'online') this.network.sendZombieKill();
      sound.playCoin();
      this.spawnParticles(z.x, z.y + 1.0, z.z, '#4d7c3f', 14);
      this.showToast(`Zombie Bermata 1 kalah! +${reward} koin`);
      this.emitHud();
    }
  }

  private placeBlockAtTarget() {
    const held = this.hotbar[this.selectedSlot];
    if (!held) return;
    const def = ITEMS[held.item];

    // If holding food/med, right-click eats/uses it!
    if (def.category === 'food' || def.category === 'med') {
      this.useItemFromInventory(held.item);
      return;
    }

    if (!def.blockId || !this.targetBlock) return;
    const tx = this.targetBlock.x + this.targetBlock.nx;
    const ty = this.targetBlock.y + this.targetBlock.ny;
    const tz = this.targetBlock.z + this.targetBlock.nz;
    if (!this.world.inBounds(tx, ty, tz)) return;

    // Prevent placing inside player's own body collider
    if (
      Math.abs(tx + 0.5 - this.px) < 0.78 &&
      Math.abs(tz + 0.5 - this.pz) < 0.78 &&
      ty >= Math.floor(this.py) &&
      ty <= Math.floor(this.py + 1.7)
    ) {
      return;
    }

    if (this.world.get(tx, ty, tz) !== BlockId.Air && this.world.get(tx, ty, tz) !== BlockId.Water) return;

    this.applyBlockSilent(tx, ty, tz, def.blockId);
    if (this.mode === 'online') this.network.sendBlock(tx, ty, tz, def.blockId);
    this.removeItem(held.item, 1);
    this.swingTimer = 0.18;
    sound.playPlace();
    this.spawnParticles(tx + 0.5, ty + 0.5, tz + 0.5, def.color, 5);
    this.saveOfflineIfNeeded();
  }

  private updateContextInteraction() {
    this.interactAction = null;

    // 1. Check nearby NPCs
    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.group.position.x - this.px, npc.group.position.z - this.pz);
      if (dist < 3.6) {
        this.interactAction = {
          prompt: `[E] Bicara dengan ${npc.def.name} (${npc.def.roleLabel})`,
          run: () => {
            this.setModalOpen(true);
            this.onInteractNpc(npc.def);
          },
        };
        return;
      }
    }

    // 2. Check riding dismount
    if (this.ridingAnimal) {
      this.interactAction = {
        prompt: `[E] Turun dari ${this.ridingAnimal.rig.kind === 'kuda' ? 'Kuda' : 'Banteng'}`,
        run: () => {
          this.ridingAnimal!.mounted = false;
          this.ridingAnimal = null;
          this.emitHud();
        },
      };
      return;
    }

    // 3. Check nearby Mountable Vehicle Animal (Kuda / Banteng)
    for (const a of this.animals) {
      if (a.rig.kind !== 'kuda' && a.rig.kind !== 'banteng') continue;
      if (Math.hypot(a.x - this.px, a.z - this.pz) < 3.2) {
        const label = a.rig.kind === 'kuda' ? 'Kuda' : 'Banteng';
        this.interactAction = {
          prompt: `[E] Tunggangi ${label}`,
          run: () => {
            a.mounted = true;
            this.ridingAnimal = a;
            sound.playHoof();
            this.showToast(`Menunggangi ${label}! Tekan [E] untuk turun.`);
            this.emitHud();
          },
        };
        return;
      }
    }

    // 4. Check Warehouse Chest target
    if (this.targetBlock?.id === BlockId.Chest) {
      this.interactAction = {
        prompt: '[E] Buka Gudang Logistik',
        run: () => {
          this.setModalOpen(true);
          this.onOpenStorage();
        },
      };
      return;
    }

    // 5. Check Farm Animal product gather (milk / egg)
    for (const a of this.animals) {
      if (a.rig.kind !== 'sapi' && a.rig.kind !== 'ayam') continue;
      if (Math.hypot(a.x - this.px, a.z - this.pz) < 2.8 && a.productCooldown <= 0) {
        const isCow = a.rig.kind === 'sapi';
        this.interactAction = {
          prompt: isCow ? '[E] Perah Susu Segar' : '[E] Ambil Telur Ayam',
          run: () => {
            a.productCooldown = 35;
            this.addItem(isCow ? 'milk' : 'egg', 1);
            sound.playCoin();
            this.showToast(isCow ? 'Mendapat Susu Segar!' : 'Mendapat Telur Ayam!');
            this.emitHud();
          },
        };
        return;
      }
    }

    // 6. Check Kolam Ikan Fishing Pier
    if (this.px >= 40 && this.px <= 54 && this.pz >= 85 && this.pz <= 98) {
      this.interactAction = {
        prompt: '[E] Pancing Ikan di Kolam',
        run: () => {
          const hasRod = this.countItem('fishing_rod') > 0;
          const chance = hasRod ? 0.92 : 0.55;
          sound.playSplash();
          this.swingTimer = 0.35;
          if (Math.random() < chance) {
            this.addItem('raw_fish', 1);
            this.coins += 3;
            this.showToast('Strike! Mendapat Ikan Segar (+3 koin)');
          } else {
            this.showToast('Ikan lepas... coba lagi! (Gunakan Alat Pancing)');
          }
          this.emitHud();
        },
      };
      return;
    }

    // 7. Check Ripe Crop quick harvest + auto replant
    if (this.targetBlock && (this.targetBlock.id === BlockId.Wheat || this.targetBlock.id === BlockId.Carrot)) {
      const tb = this.targetBlock;
      this.interactAction = {
        prompt: `[E] Panen ${tb.id === BlockId.Wheat ? 'Gandum' : 'Wortel'}`,
        run: () => {
          this.addItem(tb.id === BlockId.Wheat ? 'wheat' : 'carrot', 2);
          sound.playBreak('dirt');
          this.spawnParticles(tb.x + 0.5, tb.y + 0.5, tb.z + 0.5, tb.id === BlockId.Wheat ? '#eab308' : '#f97316', 6);
          this.showToast(`Memanen ${tb.id === BlockId.Wheat ? 'Gandum' : 'Wortel'} ×2`);
          this.emitHud();
        },
      };
    }
  }

  private spawnCyclopsWaveZombie() {
    const angle = Math.random() * Math.PI * 2;
    const dist = 26 + Math.random() * 14;
    const sx = Math.max(8, Math.min(WORLD_SIZE - 8, BASE_CORE_POS.x + Math.cos(angle) * dist));
    const sz = Math.max(8, Math.min(WORLD_SIZE - 8, BASE_CORE_POS.z + Math.sin(angle) * dist));
    const sy = this.world.getGroundHeight(sx, sz) + 1;

    const r = Math.random();
    const variant: ZombieVariant =
      this.day >= 2 && r > 0.78 ? 'brute' : r > 0.45 ? 'cepat' : 'biasa';

    const rig = createCyclopsZombie(variant);
    rig.group.position.set(sx, sy, sz);
    this.scene.add(rig.group);

    const maxHp = variant === 'brute' ? 115 + this.day * 22 : variant === 'cepat' ? 48 + this.day * 10 : 68 + this.day * 14;
    const speed = variant === 'brute' ? 2.1 : variant === 'cepat' ? 4.0 : 2.8;
    const damage = variant === 'brute' ? 18 : variant === 'cepat' ? 9 : 12;

    this.zombies.push({
      id: this.nextZombieId++,
      variant,
      rig,
      x: sx,
      y: sy,
      z: sz,
      vx: 0,
      vz: 0,
      hp: maxHp,
      maxHp,
      speed,
      damage,
      attackCooldown: 0,
      windup: 0,
      hitFlash: 0,
      walkPhase: Math.random() * 6,
      groanTimer: 2 + Math.random() * 6,
    });
  }

  private collideAndMovePlayer(dt: number) {
    const speedBase = this.ridingAnimal ? 11.5 : this.keys.has('ShiftLeft') && this.stamina > 4 ? 7.8 : 5.2;
    if (!this.ridingAnimal && this.keys.has('ShiftLeft') && (this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD'))) {
      this.stamina = Math.max(0, this.stamina - 14 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 18 * dt);
    }

    let moveF = this.touchMoveY;
    let moveR = this.touchMoveX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;

    const len = Math.hypot(moveF, moveR);
    if (len > 1) {
      moveF /= len;
      moveR /= len;
    }

    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const targetVx = (-sinY * moveF + cosY * moveR) * speedBase;
    const targetVz = (-cosY * moveF - sinY * moveR) * speedBase;

    const accel = this.onGround ? 14 : 6;
    this.pvx += (targetVx - this.pvx) * Math.min(1, accel * dt);
    this.pvz += (targetVz - this.pvz) * Math.min(1, accel * dt);

    // Coyote time + jump buffering
    if (this.onGround) this.coyoteTimer = 0.12;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpQueued && this.coyoteTimer > 0) {
      this.pvy = this.ridingAnimal ? 8.6 : 7.4;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpQueued = false;
      sound.playJump();
    } else if (this.jumpQueued && !this.onGround) {
      // keep briefly for buffer
      this.jumpQueued = false;
    }

    // Gravity
    this.pvy -= 21 * dt;
    this.pvy = Math.max(-24, this.pvy);

    const canOccupy = (nx: number, ny: number, nz: number) => {
      const r = 0.28;
      const minX = Math.floor(nx - r);
      const maxX = Math.floor(nx + r);
      const minZ = Math.floor(nz - r);
      const maxZ = Math.floor(nz + r);
      const minY = Math.floor(ny);
      const maxY = Math.floor(ny + 1.65);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            if (isSolidBlock(this.world.get(bx, by, bz))) return false;
          }
        }
      }
      return true;
    };

    // Move X (with smooth 1-block auto step when walking/riding!)
    const nextX = Math.max(2, Math.min(WORLD_SIZE - 2, this.px + this.pvx * dt));
    if (canOccupy(nextX, this.py + 0.05, this.pz)) {
      this.px = nextX;
    } else if (this.onGround && canOccupy(nextX, this.py + 1.05, this.pz)) {
      this.px = nextX;
      this.py += 1.0;
    } else {
      this.pvx = 0;
    }

    // Move Z
    const nextZ = Math.max(2, Math.min(WORLD_SIZE - 2, this.pz + this.pvz * dt));
    if (canOccupy(this.px, this.py + 0.05, nextZ)) {
      this.pz = nextZ;
    } else if (this.onGround && canOccupy(this.px, this.py + 1.05, nextZ)) {
      this.pz = nextZ;
      this.py += 1.0;
    } else {
      this.pvz = 0;
    }

    // Move Y
    const nextY = this.py + this.pvy * dt;
    if (this.pvy < 0 && !canOccupy(this.px, nextY, this.pz)) {
      this.py = Math.floor(this.py);
      // snap cleanly to top of ground
      while (!canOccupy(this.px, this.py, this.pz) && this.py < WORLD_HEIGHT) {
        this.py += 1;
      }
      this.pvy = 0;
      this.onGround = true;
    } else if (this.pvy > 0 && !canOccupy(this.px, nextY, this.pz)) {
      this.pvy = 0;
    } else {
      this.py = Math.max(1, nextY);
      this.onGround = false;
    }

    // Walk bob & hoofbeats
    const horizSpd = Math.hypot(this.pvx, this.pvz);
    if (this.onGround && horizSpd > 0.6) {
      this.walkBob += dt * (this.ridingAnimal ? 13 : 9.5);
      if (this.ridingAnimal) {
        this.hoofTimer -= dt;
        if (this.hoofTimer <= 0) {
          this.hoofTimer = 0.28;
          sound.playHoof();
        }
      }
    }

    // Update mounted animal position to follow player
    if (this.ridingAnimal) {
      const m = this.ridingAnimal;
      m.x = this.px;
      m.y = this.py;
      m.z = this.pz;
      m.yaw = this.yaw + Math.PI;
      m.rig.group.position.set(m.x, m.y, m.z);
      m.rig.group.rotation.y = m.yaw;
      const swing = Math.sin(this.walkBob) * Math.min(0.65, horizSpd * 0.08);
      m.rig.legs.forEach((leg, i) => {
        leg.rotation.x = i % 2 === 0 ? swing : -swing;
      });
    }

    // Update local full-body avatar transform & animations
    if (this.localAvatar) {
      const av = this.localAvatar;
      av.group.visible = this.showCharacter && this.cameraMode !== 'first';
      const seatLift = this.ridingAnimal ? 0.92 : 0;
      av.group.position.set(this.px, this.py + seatLift, this.pz);
      av.group.rotation.y = this.yaw + Math.PI;

      if (this.ridingAnimal) {
        av.leftLeg.rotation.x = -0.9;
        av.rightLeg.rotation.x = -0.9;
        av.leftLeg.rotation.z = -0.25;
        av.rightLeg.rotation.z = 0.25;
      } else {
        const legSwing = this.onGround ? Math.sin(this.walkBob) * Math.min(0.68, horizSpd * 0.13) : 0.3;
        av.leftLeg.rotation.x = legSwing;
        av.rightLeg.rotation.x = -legSwing;
        av.leftLeg.rotation.z = 0;
        av.rightLeg.rotation.z = 0;
      }

      const armSwing = this.onGround ? Math.sin(this.walkBob) * Math.min(0.55, horizSpd * 0.1) : 0;
      av.leftArm.rotation.x = -armSwing;
      if (this.swingTimer > 0) {
        const s = Math.sin((this.swingTimer / 0.25) * Math.PI);
        av.rightArm.rotation.x = -0.4 - s * 1.45;
      } else {
        av.rightArm.rotation.x = armSwing;
      }
      av.headGroup.rotation.x = THREE.MathUtils.clamp(-this.pitch * 0.45, -0.45, 0.45);
    }

    // Smooth FOV widening when riding or sprinting
    const targetFov = this.ridingAnimal ? 80 : horizSpd > 6.5 ? 76 : 72;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();

    // Update camera transform (Third-person full body default + wall collision step-back)
    const eyeH = this.ridingAnimal ? 2.45 : 1.66;
    const bobOffset = this.onGround ? Math.sin(this.walkBob * 2) * (horizSpd > 0.8 ? 0.035 : 0) : 0;
    const shakeX = this.shakeAmp > 0.002 ? (Math.random() - 0.5) * this.shakeAmp : 0;
    const shakeY = this.shakeAmp > 0.002 ? (Math.random() - 0.5) * this.shakeAmp : 0;

    if (this.cameraMode === 'first') {
      this.camera.position.set(this.px + shakeX, this.py + eyeH + bobOffset + shakeY, this.pz);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    } else {
      const targetDist = this.cameraMode === 'wide' ? 7.2 : 4.2;
      const pivotY = this.py + (this.ridingAnimal ? 2.3 : 1.62);
      const backX = Math.sin(this.yaw) * Math.cos(this.pitch);
      const backY = -Math.sin(this.pitch);
      const backZ = Math.cos(this.yaw) * Math.cos(this.pitch);

      // Step backwards to prevent clipping inside voxel walls
      let safeDist = targetDist;
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const d = (targetDist * i) / steps;
        const cx = this.px + backX * d;
        const cy = pivotY + backY * d + 0.35;
        const cz = this.pz + backZ * d;
        if (isSolidBlock(this.world.get(Math.floor(cx), Math.floor(cy), Math.floor(cz)))) {
          safeDist = Math.max(0.8, d - 0.4);
          break;
        }
      }
      const camX = this.px + backX * safeDist + shakeX;
      const camY = Math.max(this.py + 0.8, pivotY + backY * safeDist + 0.35 + shakeY);
      const camZ = this.pz + backZ * safeDist;
      this.camera.position.set(camX, camY, camZ);
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }
  }

  private updateAtmosphere(dt: number, elapsed: number) {
    // Advance clock offline (online comes from server world_tick)
    if (this.mode === 'offline' && this.phase === 'playing') {
      const prev = this.timeOfDay;
      this.timeOfDay = (this.timeOfDay + dt / DAY_DURATION_SEC) % 1;
      if (this.timeOfDay < prev) {
        this.day += 1;
        this.coins += 40;
        sound.playDawn();
        this.showToast(`Fajar Hari ke-${this.day}! Bertahan berhasil (+40 koin)`);
        this.saveOfflineIfNeeded(true);
      }
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        const list: WeatherType[] = ['cerah', 'cerah', 'berawan', 'hujan', 'badai'];
        this.weather = list[Math.floor(Math.random() * list.length)];
        this.weatherTimer = 55 + Math.random() * 45;
        this.showToast(`Cuaca berubah: ${this.weather.toUpperCase()}`);
      }
    }

    const night = isNightTime(this.timeOfDay);
    if (this.wasNight && !night && this.phase === 'playing') {
      // Clear lingering zombies slightly in sunlight
      for (const z of this.zombies) this.scene.remove(z.rig.group);
      this.zombies = [];
      sound.playDawn();
      this.showToast('Matahari terbit! Zombie bermata 1 mundur.');
    }
    this.wasNight = night;

    // Sun angle around sky dome
    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sunElev = Math.sin(angle);
    const sx = 64 + Math.cos(angle) * 95;
    const sy = sunElev * 95 + 10;
    const sz = 64 + Math.sin(angle * 0.35) * 35;

    this.sunMesh.position.set(sx, sy, sz);
    this.moonMesh.position.set(128 - sx, -sunElev * 90 + 10, 128 - sz);
    this.sunLight.position.set(64 + Math.cos(angle) * 55, Math.max(12, Math.abs(sunElev) * 65), 64 + 28);

    // Day/Sunset/Night sky colors
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.5, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev) / 0.28, 0, 1);
    const overcast = this.weather === 'cerah' ? 0 : this.weather === 'berawan' ? 0.35 : this.weather === 'hujan' ? 0.65 : 0.85;

    _col1.set('#0e1726'); // night
    _col2.set('#6cb3e8'); // noon
    _col3.set('#e07b42'); // sunset
    _col1.lerp(_col2, dayFactor);
    _col1.lerp(_col3, sunsetFactor * 0.55 * (1 - overcast * 0.7));
    if (overcast > 0) _col1.lerp(new THREE.Color('#3b4856'), overcast * 0.65);

    // Lightning flash in storm
    if (this.weather === 'badai' && this.phase === 'playing') {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 8 + Math.random() * 14;
        this.lightningFlash = 1.0;
        this.shakeAmp = Math.max(this.shakeAmp, 0.14);
        sound.playThunder();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
    if (this.lightningFlash > 0.05) {
      _col1.lerp(new THREE.Color('#e2e8f0'), this.lightningFlash * 0.75);
    }

    (this.scene.background as THREE.Color).copy(_col1);
    if (this.scene.fog) (this.scene.fog as THREE.Fog).color.copy(_col1);

    this.sunLight.intensity = (0.28 + dayFactor * 1.25) * (1 - overcast * 0.5) + this.lightningFlash * 1.8;
    this.sunLight.color.set(sunElev > 0.18 ? '#fff4d6' : sunElev > -0.1 ? '#ff9d5c' : '#8da9d4');
    this.hemiLight.intensity = (0.26 + dayFactor * 0.58) * (1 - overcast * 0.35);

    this.stars.visible = dayFactor < 0.4 && overcast < 0.5;
    (this.stars.material as THREE.PointsMaterial).opacity = THREE.MathUtils.clamp(1 - dayFactor * 2.5, 0, 1);

    // Lamp & Torch lights turn on at dusk/night
    const lampOn = (1 - dayFactor) * 2.6;
    for (const pl of this.lampLights) pl.intensity = lampOn;
    const held = this.hotbar[this.selectedSlot]?.item;
    this.playerTorchLight.position.set(this.px, this.py + 1.8, this.pz);
    this.playerTorchLight.intensity = held === 'torch' || held === 'lamp' ? 2.4 : night ? 0.45 : 0;

    // Cloud drift
    this.cloudGroup.children.forEach((c, idx) => {
      c.position.x += dt * (this.weather === 'badai' ? 3.2 : 1.0 + (idx % 3) * 0.25);
      if (c.position.x > 160) c.position.x = -30;
    });

    // Rain particle update
    const raining = this.weather === 'hujan' || this.weather === 'badai';
    this.rainLines.visible = raining;
    sound.setRainVolume(this.weather === 'badai' ? 0.13 : this.weather === 'hujan' ? 0.075 : 0);
    if (raining) {
      this.rainLines.position.set(this.px, this.py, this.pz);
      const pos = this.rainGeo.attributes.position as THREE.BufferAttribute;
      const spd = this.weather === 'badai' ? 30 : 21;
      for (let i = 0; i < pos.count; i += 2) {
        let y0 = pos.getY(i) - spd * dt;
        if (y0 < -4) y0 = 20;
        pos.setY(i, y0);
        pos.setY(i + 1, y0 - 1.3);
      }
      pos.needsUpdate = true;
    }

    // Rotate Base Core crystal
    this.coreObj.crystal.rotation.y = elapsed * 1.1;
    this.coreObj.crystal.position.y = 1.6 + Math.sin(elapsed * 2.2) * 0.16;
    this.coreObj.ring.rotation.z = elapsed * 0.7;
    this.coreLight.intensity = 1.6 + Math.sin(elapsed * 3) * 0.4;
  }

  private updateEntities(dt: number, elapsed: number) {
    const night = isNightTime(this.timeOfDay);

    // Spawn Cyclops Zombies at night
    if (this.phase === 'playing' && night) {
      const cap = Math.min(18, 5 + this.day * 2);
      if (this.zombies.length < cap) {
        this.waveSpawnTimer -= dt;
        if (this.waveSpawnTimer <= 0) {
          this.spawnCyclopsWaveZombie();
          this.waveSpawnTimer = Math.max(2.2, 5.2 - this.day * 0.35);
        }
      }
    }

    // Update Cyclops Zombies AI
    for (const z of this.zombies) {
      z.attackCooldown = Math.max(0, z.attackCooldown - dt);
      z.hitFlash = Math.max(0, z.hitFlash - dt);
      z.groanTimer -= dt;
      if (z.groanTimer <= 0) {
        z.groanTimer = 6 + Math.random() * 7;
        if (Math.hypot(z.x - this.px, z.z - this.pz) < 18) sound.playZombieGroan();
      }

      // Target player if close, else Base Core
      const distPlayer = Math.hypot(this.px - z.x, this.pz - z.z);
      const tx = distPlayer < 16 ? this.px : BASE_CORE_POS.x + 0.5;
      const tz = distPlayer < 16 ? this.pz : BASE_CORE_POS.z + 0.5;
      const dx = tx - z.x;
      const dz = tz - z.z;
      const dist = Math.hypot(dx, dz) || 1;

      const nx = dx / dist;
      const nz = dz / dist;

      // Apply knockback damping
      z.vx *= Math.pow(0.04, dt);
      z.vz *= Math.pow(0.04, dt);

      const stepX = z.x + (nx * z.speed + z.vx) * dt;
      const stepZ = z.z + (nz * z.speed + z.vz) * dt;

      // Check solid wall blocking — jump 1 block or chip through player-built blocks!
      const blocked = isSolidBlock(this.world.get(Math.floor(stepX), Math.floor(z.y + 0.2), Math.floor(stepZ)));
      const headClear = !isSolidBlock(this.world.get(Math.floor(stepX), Math.floor(z.y + 1.2), Math.floor(stepZ)));
      if (!blocked || headClear) {
        z.x = stepX;
        z.z = stepZ;
      } else if (z.attackCooldown <= 0) {
        // Zombies chip away defensive blocks if fully walled off
        const bx = Math.floor(stepX);
        const by = Math.floor(z.y + 0.5);
        const bz = Math.floor(stepZ);
        const bid = this.world.get(bx, by, bz);
        if (bid !== BlockId.CoreBlock && bid !== BlockId.Air) {
          this.spawnParticles(bx + 0.5, by + 0.5, bz + 0.5, '#94a3b8', 3);
          if (Math.random() < 0.25) {
            this.applyBlockSilent(bx, by, bz, BlockId.Air);
            if (this.mode === 'online') this.network.sendBlock(bx, by, bz, BlockId.Air);
          }
          z.attackCooldown = 1.4;
        }
      }

      const gy = this.world.getGroundHeight(z.x, z.z);
      z.y = THREE.MathUtils.damp(z.y, gy + 1, 12, dt);

      z.rig.group.position.set(z.x, z.y, z.z);
      z.rig.group.rotation.y = Math.atan2(dx, dz);

      // Animate walk & arms
      z.walkPhase += dt * z.speed * 2.8;
      z.rig.leftLeg.rotation.x = Math.sin(z.walkPhase) * 0.65;
      z.rig.rightLeg.rotation.x = -Math.sin(z.walkPhase) * 0.65;
      const windupBoost = z.windup > 0 ? -0.6 : 0;
      z.rig.leftArm.rotation.x = -Math.PI * 0.45 + Math.sin(z.walkPhase * 0.5) * 0.14 + windupBoost;
      z.rig.rightArm.rotation.x = -Math.PI * 0.45 - Math.sin(z.walkPhase * 0.5) * 0.14 + windupBoost;

      // Hit flash tint
      for (const m of z.rig.bodyMeshes) {
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(z.hitFlash > 0 ? 0xffffff : 0x000000);
        mat.emissiveIntensity = z.hitFlash > 0 ? 0.65 : 0;
      }

      // HP bar width
      const frac = Math.max(0.05, z.hp / z.maxHp);
      z.rig.hpBarFill.scale.x = frac;
      z.rig.hpBarFill.lookAt(this.camera.position);

      // Attack windup & damage
      if (distPlayer < 2.2 && z.attackCooldown <= 0 && this.phase === 'playing') {
        this.hp = Math.max(0, this.hp - z.damage);
        this.damageFlash = 0.45;
        this.shakeAmp = Math.max(this.shakeAmp, 0.25);
        sound.playHurt();
        z.attackCooldown = 1.25;
        z.windup = 0.25;
        if (this.hp <= 0) {
          this.phase = 'gameover';
          if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
          this.emitHud();
        }
      } else if (
        Math.hypot(z.x - (BASE_CORE_POS.x + 0.5), z.z - (BASE_CORE_POS.z + 0.5)) < 2.4 &&
        z.attackCooldown <= 0 &&
        this.phase === 'playing'
      ) {
        this.coreHp = Math.max(0, this.coreHp - z.damage);
        if (this.mode === 'online') this.network.sendCoreDamage(z.damage);
        z.attackCooldown = 1.5;
        this.spawnParticles(BASE_CORE_POS.x + 0.5, BASE_CORE_POS.y + 1.5, BASE_CORE_POS.z + 0.5, '#38bdf8', 5);
        if (this.coreHp <= 0) {
          this.phase = 'gameover';
          if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
          this.emitHud();
        }
      }
      z.windup = Math.max(0, z.windup - dt);
    }

    // Update NPC head look-at when player is close
    for (const npc of this.npcs) {
      const dist = Math.hypot(npc.group.position.x - this.px, npc.group.position.z - this.pz);
      if (dist < 10) {
        const targetYaw = Math.atan2(this.px - npc.group.position.x, this.pz - npc.group.position.z);
        npc.group.rotation.y = THREE.MathUtils.damp(npc.group.rotation.y, targetYaw, 5, dt);
      }
      npc.head.position.y = 1.38 + Math.sin(elapsed * 1.8 + npc.def.x) * 0.025;
    }

    // Update Farm Animals, Fish & Idle Mounts
    for (const a of this.animals) {
      a.productCooldown = Math.max(0, a.productCooldown - dt);
      if (a.mounted) continue;
      a.wanderTimer -= dt;
      if (a.wanderTimer <= 0) {
        a.wanderTimer = 2.5 + Math.random() * 3.5;
        a.targetX = a.homeMinX + Math.random() * (a.homeMaxX - a.homeMinX);
        a.targetZ = a.homeMinZ + Math.random() * (a.homeMaxZ - a.homeMinZ);
      }
      const dx = a.targetX - a.x;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);
      const moveSpd = a.rig.kind === 'ikan' ? 1.8 : 1.3;
      if (dist > 0.4) {
        a.x += (dx / dist) * moveSpd * dt;
        a.z += (dz / dist) * moveSpd * dt;
        a.yaw = Math.atan2(dx, dz);
        a.walkPhase += dt * (a.rig.kind === 'ikan' ? 9 : 6);
        a.rig.legs.forEach((l, i) => {
          if (a.rig.kind === 'ikan') l.rotation.y = Math.sin(a.walkPhase) * 0.55;
          else l.rotation.x = Math.sin(a.walkPhase + i * Math.PI) * 0.35;
        });
      }
      if (a.rig.kind === 'ikan') {
        a.y = WATER_LEVEL + 1.32 + Math.sin(elapsed * 2 + a.x) * 0.08;
      } else {
        a.y = this.world.getGroundHeight(a.x, a.z) + 1;
      }
      a.rig.group.position.set(a.x, a.y, a.z);
      a.rig.group.rotation.y = a.yaw;
    }

    // Update Arrows
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.life -= dt;
      ar.vy -= 14 * dt;
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;
      ar.z += ar.vz * dt;
      ar.mesh.position.set(ar.x, ar.y, ar.z);
      ar.mesh.lookAt(ar.x + ar.vx, ar.y + ar.vy, ar.z + ar.vz);

      let hit = false;
      for (const z of this.zombies) {
        if (Math.hypot(ar.x - z.x, ar.z - z.z) < 0.85 && Math.abs(ar.y - (z.y + 1.1)) < 1.2) {
          this.damageZombie(z, 38, ar.vx * 0.12, ar.vz * 0.12, true);
          hit = true;
          break;
        }
      }
      if (hit || ar.life <= 0 || isSolidBlock(this.world.get(Math.floor(ar.x), Math.floor(ar.y), Math.floor(ar.z)))) {
        this.scene.remove(ar.mesh);
        ar.mesh.geometry.dispose();
        this.arrows.splice(i, 1);
      }
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    // Smooth remote player interpolation
    for (const rp of this.remotePlayers.values()) {
      const distMove = Math.hypot(rp.target.x - rp.curX, rp.target.z - rp.curZ);
      rp.curX = THREE.MathUtils.damp(rp.curX, rp.target.x, 12, dt);
      rp.curY = THREE.MathUtils.damp(rp.curY, rp.target.y, 12, dt);
      rp.curZ = THREE.MathUtils.damp(rp.curZ, rp.target.z, 12, dt);
      rp.curYaw = THREE.MathUtils.damp(rp.curYaw, rp.target.yaw, 12, dt);
      rp.rig.group.position.set(rp.curX, rp.curY, rp.curZ);
      rp.rig.group.rotation.y = rp.curYaw + Math.PI;
      if (distMove > 0.02) {
        rp.walkPhase += dt * 10;
        rp.rig.leftLeg.rotation.x = Math.sin(rp.walkPhase) * 0.55;
        rp.rig.rightLeg.rotation.x = -Math.sin(rp.walkPhase) * 0.55;
      }
      rp.rig.rightArm.rotation.x = rp.target.swing > 0 ? -1.1 : 0;
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    const elapsed = now * 0.001;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      this.scheduleNext();
      return;
    }

    // Title Screen live orbiting camera pan over the bustling voxel settlement!
    if (this.phase === 'title') {
      this.titleOrbitAngle += dt * 0.09;
      const r = 34;
      this.camera.position.set(
        64 + Math.cos(this.titleOrbitAngle) * r,
        22 + Math.sin(elapsed * 0.4) * 1.5,
        68 + Math.sin(this.titleOrbitAngle) * r,
      );
      this.camera.lookAt(64, 9, 64);
      this.viewmodelPivot.visible = false;
      if (this.localAvatar) this.localAvatar.group.visible = false;
      this.highlightBox.visible = false;
      this.updateAtmosphere(dt, elapsed);
      this.updateEntities(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNext();
      return;
    }

    this.viewmodelPivot.visible = this.cameraMode === 'first';

    if (this.phase === 'playing' && !this.modalOpen) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      this.shakeAmp = Math.max(0, this.shakeAmp - dt * 1.2);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) this.toastMsg = null;
      }

      // Gentle hunger drain
      this.hunger = Math.max(0, this.hunger - dt * 0.14);
      if (this.hunger <= 0) {
        this.hp = Math.max(0, this.hp - dt * 1.8);
        if (this.hp <= 0) {
          this.phase = 'gameover';
          this.emitHud();
        }
      } else if (this.hunger > 75 && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + dt * 0.8);
      }

      this.collideAndMovePlayer(dt);
      this.updateTargetBlock();
      this.updateContextInteraction();

      // Viewmodel swing animation
      if (this.swingTimer > 0) {
        this.swingTimer -= dt;
        const s = Math.sin((this.swingTimer / 0.25) * Math.PI);
        this.viewmodelPivot.rotation.x = -s * 1.15;
        this.viewmodelPivot.rotation.z = s * 0.35;
      } else {
        this.viewmodelPivot.rotation.x = Math.sin(this.walkBob) * 0.04;
        this.viewmodelPivot.rotation.z = 0;
      }

      // Left-click held: fight zombie OR mine targeted voxel block
      if (this.mouseLeftHeld) {
        const heldItem = this.hotbar[this.selectedSlot]?.item ?? null;
        const didCombat = this.tryMeleeOrShoot(heldItem);
        if (!didCombat && this.targetBlock) {
          const def = heldItem ? ITEMS[heldItem] : null;
          const baseHard = BLOCK_HARDNESS[this.targetBlock.id] ?? 1.5;
          if (baseHard < 900) {
            const speedMult = def?.mineSpeed ?? 1;
            this.mineProgress += (dt * speedMult) / baseHard;
            if (this.swingTimer <= 0) this.swingTimer = 0.22;
            if (this.mineProgress >= 1) {
              const { x, y, z, id } = this.targetBlock;
              this.mineProgress = 0;
              const drop = blockToDropItem(id);
              const col = drop ? ITEMS[drop].color : '#94a3b8';
              this.spawnParticles(x + 0.5, y + 0.5, z + 0.5, col, 9);
              sound.playBreak(
                id === BlockId.Glass ? 'glass' :
                id === BlockId.OakLog || id === BlockId.OakPlank || id === BlockId.Crate ? 'wood' :
                id === BlockId.Grass || id === BlockId.Dirt || id === BlockId.Sand ? 'dirt' : 'stone'
              );
              this.applyBlockSilent(x, y, z, BlockId.Air);
              if (this.mode === 'online') this.network.sendBlock(x, y, z, BlockId.Air);
              if (drop) this.addItem(drop, 1);
              this.saveOfflineIfNeeded();
              this.emitHud();
            }
          }
        } else {
          this.mineProgress = 0;
        }
      } else {
        this.mineProgress = 0;
      }

      // Right-click queued: place block / use food
      if (this.mouseRightQueued) {
        this.mouseRightQueued = false;
        this.placeBlockAtTarget();
      }

      // Send online position sync
      if (this.mode === 'online' && this.connected) {
        this.network.sendMove(
          this.px,
          this.py,
          this.pz,
          this.yaw,
          this.pitch,
          this.hotbar[this.selectedSlot]?.item ?? null,
          this.swingTimer > 0 ? 1 : 0,
          Boolean(this.ridingAnimal),
        );
      }

      // Periodic offline save
      if (this.mode === 'offline') {
        this.saveTimer += dt;
        if (this.saveTimer >= 12) this.saveOfflineIfNeeded(true);
      }
    }

    this.updateAtmosphere(dt, elapsed);
    this.updateEntities(dt, elapsed);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.14) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNext();
  };

  private scheduleNext() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private emitHud() {
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      roomId: this.roomId,
      playerName: this.playerName,
      connected: this.connected,
      playersOnline: this.mode === 'online' ? 1 + this.remotePlayers.size : 1,
      cameraMode: this.cameraMode,
      showCharacter: this.showCharacter,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      hunger: Math.round(this.hunger),
      stamina: Math.round(this.stamina),
      coins: Math.round(this.coins),
      day: this.day,
      timeOfDay: this.timeOfDay,
      isNight: isNightTime(this.timeOfDay),
      weather: this.weather,
      coreHp: Math.round(this.coreHp),
      coreMaxHp: this.coreMaxHp,
      kills: this.kills,
      zombiesAlive: this.zombies.length,
      hotbar: this.hotbar.map((s) => (s ? { ...s } : null)),
      selectedSlot: this.selectedSlot,
      inventory: this.inventory.map((s) => ({ ...s })),
      storage: this.storage.map((s) => ({ ...s })),
      pointerLocked: this.pointerLocked,
      riding: this.ridingAnimal ? (this.ridingAnimal.rig.kind === 'kuda' ? 'Kuda' : 'Banteng') : null,
      targetLabel: this.targetBlock ? BLOCK_NAMES[this.targetBlock.id] : null,
      interactPrompt: this.interactAction?.prompt ?? null,
      mineProgress: this.mineProgress,
      toast: this.toastMsg,
      playerPos: { x: this.px, y: this.py, z: this.pz, yaw: this.yaw },
      chat: this.chat.slice(-24),
      remoteDots: Array.from(this.remotePlayers.values()).map((r) => ({
        x: r.curX,
        z: r.curZ,
        name: r.target.name,
        color: r.target.color,
      })),
      zombieDots: this.zombies.map((z) => ({ x: z.x, z: z.z })),
      muted: sound.isMuted(),
      damageFlash: this.damageFlash,
      lightningFlash: this.lightningFlash,
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (this.phase !== 'playing') return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    this.keys.add(e.code);
    if (e.code === 'Space') this.jumpQueued = true;

    if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.slice(5), 10) - 1;
      if (idx >= 0 && idx < 9) this.selectSlot(idx);
    }
    if (e.code === 'KeyE' && this.interactAction && !this.modalOpen) {
      this.interactAction.run();
    }
    if (e.code === 'KeyF' && !this.modalOpen) {
      this.mouseRightQueued = true;
    }
    if (e.code === 'KeyR' && !this.modalOpen) {
      this.summonHorse();
    }
    if (e.code === 'KeyV' && !this.modalOpen) {
      this.toggleCameraMode();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    const sens = 0.0024;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.42, 1.42);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.4, -1.42, 1.42);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    sound.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLock();
      this.isDraggingLook = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
    if (e.button === 0) this.mouseLeftHeld = true;
    if (e.button === 2) this.mouseRightQueued = true;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseLeftHeld = false;
    this.isDraggingLook = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing' || this.modalOpen) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    this.selectSlot((this.selectedSlot + dir + 9) % 9);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onBlur = () => {
    this.keys.clear();
    this.mouseLeftHeld = false;
    this.isDraggingLook = false;
  };

  private onResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('resize', this.onResize);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.network.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('resize', this.onResize);
    this.mesher.dispose();
    this.atlasTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
