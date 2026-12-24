// Shared constants & types between multiplayer server and 3D voxel client

export const WORLD_SIZE = 128; // X and Z dimensions (0..127)
export const WORLD_HEIGHT = 36; // Y dimension (0..35)
export const CHUNK_SIZE = 16;
export const WATER_LEVEL = 5;
export const BASE_CORE_POS = { x: 64, y: 8, z: 64 }; // Center plaza pedestal

export const enum BlockId {
  Air = 0,
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Cobble = 4,
  Sand = 5,
  Water = 6,
  OakLog = 7,
  OakPlank = 8,
  Leaves = 9,
  Glass = 10,
  IronOre = 11,
  GoldOre = 12,
  DiamondOre = 13,
  Brick = 14,
  OfficeWall = 15,
  HospitalTile = 16,
  HospitalCross = 17,
  WarehouseMetal = 18,
  Crate = 19,
  Farmland = 20,
  Wheat = 21,
  Carrot = 22,
  Fence = 23,
  Torch = 24,
  Lamp = 25,
  Chest = 26,
  RoofRed = 27,
  RoofSlate = 28,
  DarkWood = 29,
  CoalOre = 30,
  Hay = 31,
  RoadStone = 32,
  AwningRed = 33,
  AwningBlue = 34,
  CoreBlock = 35,
  PineLeaves = 36,
  SnowCap = 37,
  BedRed = 38,
}

export const BLOCK_NAMES: Record<BlockId, string> = {
  [BlockId.Air]: 'Udara',
  [BlockId.Grass]: 'Rumput',
  [BlockId.Dirt]: 'Tanah',
  [BlockId.Stone]: 'Batu',
  [BlockId.Cobble]: 'Batu Bulat',
  [BlockId.Sand]: 'Pasir',
  [BlockId.Water]: 'Air',
  [BlockId.OakLog]: 'Kayu Gelondong',
  [BlockId.OakPlank]: 'Papan Kayu',
  [BlockId.Leaves]: 'Daun Oak',
  [BlockId.Glass]: 'Kaca',
  [BlockId.IronOre]: 'Bijih Besi',
  [BlockId.GoldOre]: 'Bijih Emas',
  [BlockId.DiamondOre]: 'Bijih Berlian',
  [BlockId.Brick]: 'Bata Merah',
  [BlockId.OfficeWall]: 'Beton Kantor',
  [BlockId.HospitalTile]: 'Keramik RS',
  [BlockId.HospitalCross]: 'Palang Medis',
  [BlockId.WarehouseMetal]: 'Seng Gudang',
  [BlockId.Crate]: 'Peti Kayu',
  [BlockId.Farmland]: 'Lahan Tani',
  [BlockId.Wheat]: 'Gandum',
  [BlockId.Carrot]: 'Wortel',
  [BlockId.Fence]: 'Pagar Kayu',
  [BlockId.Torch]: 'Obor',
  [BlockId.Lamp]: 'Lampu Jalan',
  [BlockId.Chest]: 'Peti Simpan',
  [BlockId.RoofRed]: 'Genteng Merah',
  [BlockId.RoofSlate]: 'Atap Abu',
  [BlockId.DarkWood]: 'Kayu Gelap',
  [BlockId.CoalOre]: 'Batu Bara',
  [BlockId.Hay]: 'Jerami',
  [BlockId.RoadStone]: 'Aspal Batu',
  [BlockId.AwningRed]: 'Tenda Merah',
  [BlockId.AwningBlue]: 'Tenda Biru',
  [BlockId.CoreBlock]: 'Inti Markas',
  [BlockId.PineLeaves]: 'Daun Pinus',
  [BlockId.SnowCap]: 'Salju',
  [BlockId.BedRed]: 'Ranjang Medis',
};

// Hardness in seconds with bare hand
export const BLOCK_HARDNESS: Partial<Record<BlockId, number>> = {
  [BlockId.Grass]: 0.55,
  [BlockId.Dirt]: 0.5,
  [BlockId.Sand]: 0.45,
  [BlockId.Leaves]: 0.25,
  [BlockId.PineLeaves]: 0.25,
  [BlockId.Wheat]: 0.15,
  [BlockId.Carrot]: 0.15,
  [BlockId.Torch]: 0.15,
  [BlockId.Glass]: 0.35,
  [BlockId.OakLog]: 1.1,
  [BlockId.OakPlank]: 0.9,
  [BlockId.DarkWood]: 1.0,
  [BlockId.Crate]: 0.85,
  [BlockId.Fence]: 0.7,
  [BlockId.Hay]: 0.4,
  [BlockId.Stone]: 1.8,
  [BlockId.Cobble]: 1.6,
  [BlockId.Brick]: 1.7,
  [BlockId.RoadStone]: 1.6,
  [BlockId.CoalOre]: 2.0,
  [BlockId.IronOre]: 2.6,
  [BlockId.GoldOre]: 3.0,
  [BlockId.DiamondOre]: 3.8,
  [BlockId.OfficeWall]: 2.2,
  [BlockId.HospitalTile]: 1.8,
  [BlockId.WarehouseMetal]: 2.2,
  [BlockId.RoofRed]: 1.2,
  [BlockId.RoofSlate]: 1.4,
  [BlockId.Lamp]: 1.0,
  [BlockId.Chest]: 1.2,
  [BlockId.CoreBlock]: 999,
};

export function isSolidBlock(id: BlockId): boolean {
  return (
    id !== BlockId.Air &&
    id !== BlockId.Water &&
    id !== BlockId.Wheat &&
    id !== BlockId.Carrot &&
    id !== BlockId.Torch
  );
}

export function isTransparentBlock(id: BlockId): boolean {
  return (
    id === BlockId.Air ||
    id === BlockId.Water ||
    id === BlockId.Glass ||
    id === BlockId.Leaves ||
    id === BlockId.PineLeaves ||
    id === BlockId.Fence ||
    id === BlockId.Wheat ||
    id === BlockId.Carrot ||
    id === BlockId.Torch
  );
}

export type ItemCategory = 'block' | 'tool' | 'weapon' | 'food' | 'material' | 'med';

export type ItemId =
  // Blocks
  | 'dirt'
  | 'grass'
  | 'stone'
  | 'cobble'
  | 'sand'
  | 'oak_log'
  | 'oak_plank'
  | 'glass'
  | 'brick'
  | 'office_wall'
  | 'hospital_tile'
  | 'warehouse_metal'
  | 'crate'
  | 'fence'
  | 'torch'
  | 'lamp'
  | 'hay'
  | 'chest'
  | 'roof_red'
  // Materials / Ores
  | 'coal'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'diamond'
  | 'stick'
  | 'arrow'
  // Tools
  | 'wood_pick'
  | 'stone_pick'
  | 'iron_pick'
  | 'diamond_pick'
  | 'wood_axe'
  | 'iron_axe'
  | 'fishing_rod'
  // Weapons
  | 'wood_sword'
  | 'stone_sword'
  | 'iron_sword'
  | 'diamond_sword'
  | 'bow'
  // Food & Meds
  | 'wheat'
  | 'carrot'
  | 'bread'
  | 'raw_fish'
  | 'cooked_fish'
  | 'raw_meat'
  | 'steak'
  | 'egg'
  | 'milk'
  | 'medkit'
  | 'vitamin';

export interface ItemDef {
  id: ItemId;
  name: string;
  category: ItemCategory;
  blockId?: BlockId;
  maxStack: number;
  damage?: number;
  mineSpeed?: number; // multiplier
  toolType?: 'pick' | 'axe' | 'sword' | 'bow' | 'rod';
  heal?: number;
  hunger?: number;
  stamina?: number;
  buyPrice?: number;
  sellPrice?: number;
  color: string;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  // Blocks
  dirt: { id: 'dirt', name: 'Tanah', category: 'block', blockId: BlockId.Dirt, maxStack: 99, buyPrice: 2, sellPrice: 1, color: '#7c5636' },
  grass: { id: 'grass', name: 'Rumput', category: 'block', blockId: BlockId.Grass, maxStack: 99, buyPrice: 3, sellPrice: 1, color: '#5d9941' },
  stone: { id: 'stone', name: 'Batu', category: 'block', blockId: BlockId.Stone, maxStack: 99, buyPrice: 4, sellPrice: 2, color: '#7e8388' },
  cobble: { id: 'cobble', name: 'Batu Bulat', category: 'block', blockId: BlockId.Cobble, maxStack: 99, buyPrice: 4, sellPrice: 2, color: '#6b7075' },
  sand: { id: 'sand', name: 'Pasir', category: 'block', blockId: BlockId.Sand, maxStack: 99, buyPrice: 3, sellPrice: 1, color: '#d9c589' },
  oak_log: { id: 'oak_log', name: 'Kayu Gelondong', category: 'block', blockId: BlockId.OakLog, maxStack: 99, buyPrice: 6, sellPrice: 3, color: '#6b4c2e' },
  oak_plank: { id: 'oak_plank', name: 'Papan Kayu', category: 'block', blockId: BlockId.OakPlank, maxStack: 99, buyPrice: 3, sellPrice: 1, color: '#b48752' },
  glass: { id: 'glass', name: 'Kaca', category: 'block', blockId: BlockId.Glass, maxStack: 99, buyPrice: 5, sellPrice: 2, color: '#9bd8eb' },
  brick: { id: 'brick', name: 'Bata Merah', category: 'block', blockId: BlockId.Brick, maxStack: 99, buyPrice: 6, sellPrice: 3, color: '#9e473a' },
  office_wall: { id: 'office_wall', name: 'Beton Kantor', category: 'block', blockId: BlockId.OfficeWall, maxStack: 99, buyPrice: 7, sellPrice: 3, color: '#c4cbd1' },
  hospital_tile: { id: 'hospital_tile', name: 'Keramik RS', category: 'block', blockId: BlockId.HospitalTile, maxStack: 99, buyPrice: 7, sellPrice: 3, color: '#e9eef2' },
  warehouse_metal: { id: 'warehouse_metal', name: 'Seng Gudang', category: 'block', blockId: BlockId.WarehouseMetal, maxStack: 99, buyPrice: 8, sellPrice: 4, color: '#61707f' },
  crate: { id: 'crate', name: 'Peti Kayu', category: 'block', blockId: BlockId.Crate, maxStack: 99, buyPrice: 8, sellPrice: 4, color: '#8f6336' },
  fence: { id: 'fence', name: 'Pagar Kayu', category: 'block', blockId: BlockId.Fence, maxStack: 99, buyPrice: 4, sellPrice: 2, color: '#9f7343' },
  torch: { id: 'torch', name: 'Obor', category: 'block', blockId: BlockId.Torch, maxStack: 99, buyPrice: 5, sellPrice: 2, color: '#f59e0b' },
  lamp: { id: 'lamp', name: 'Lampu Jalan', category: 'block', blockId: BlockId.Lamp, maxStack: 99, buyPrice: 12, sellPrice: 6, color: '#fde047' },
  hay: { id: 'hay', name: 'Jerami', category: 'block', blockId: BlockId.Hay, maxStack: 99, buyPrice: 4, sellPrice: 2, color: '#d4a73b' },
  chest: { id: 'chest', name: 'Peti Simpan', category: 'block', blockId: BlockId.Chest, maxStack: 20, buyPrice: 18, sellPrice: 9, color: '#7a4f23' },
  roof_red: { id: 'roof_red', name: 'Genteng Merah', category: 'block', blockId: BlockId.RoofRed, maxStack: 99, buyPrice: 5, sellPrice: 2, color: '#a83c32' },

  // Materials
  coal: { id: 'coal', name: 'Batu Bara', category: 'material', maxStack: 99, buyPrice: 8, sellPrice: 4, color: '#2b2e33' },
  iron_ingot: { id: 'iron_ingot', name: 'Besi', category: 'material', maxStack: 99, buyPrice: 18, sellPrice: 10, color: '#cfd6dc' },
  gold_ingot: { id: 'gold_ingot', name: 'Emas', category: 'material', maxStack: 99, buyPrice: 35, sellPrice: 22, color: '#f5c542' },
  diamond: { id: 'diamond', name: 'Berlian', category: 'material', maxStack: 99, buyPrice: 85, sellPrice: 55, color: '#38bdf8' },
  stick: { id: 'stick', name: 'Tongkat Kayu', category: 'material', maxStack: 99, buyPrice: 2, sellPrice: 1, color: '#8a6239' },
  arrow: { id: 'arrow', name: 'Anak Panah', category: 'material', maxStack: 99, buyPrice: 3, sellPrice: 1, color: '#b5a894' },

  // Tools
  wood_pick: { id: 'wood_pick', name: 'Beliung Kayu', category: 'tool', toolType: 'pick', maxStack: 1, damage: 5, mineSpeed: 1.8, buyPrice: 15, sellPrice: 7, color: '#a87d4a' },
  stone_pick: { id: 'stone_pick', name: 'Beliung Batu', category: 'tool', toolType: 'pick', maxStack: 1, damage: 7, mineSpeed: 2.8, buyPrice: 30, sellPrice: 15, color: '#8b9199' },
  iron_pick: { id: 'iron_pick', name: 'Beliung Besi', category: 'tool', toolType: 'pick', maxStack: 1, damage: 10, mineSpeed: 4.2, buyPrice: 65, sellPrice: 35, color: '#d5dde5' },
  diamond_pick: { id: 'diamond_pick', name: 'Beliung Berlian', category: 'tool', toolType: 'pick', maxStack: 1, damage: 13, mineSpeed: 6.2, buyPrice: 160, sellPrice: 90, color: '#38bdf8' },
  wood_axe: { id: 'wood_axe', name: 'Kapak Kayu', category: 'tool', toolType: 'axe', maxStack: 1, damage: 7, mineSpeed: 2.2, buyPrice: 16, sellPrice: 8, color: '#9c6e3b' },
  iron_axe: { id: 'iron_axe', name: 'Kapak Besi', category: 'tool', toolType: 'axe', maxStack: 1, damage: 13, mineSpeed: 4.5, buyPrice: 60, sellPrice: 32, color: '#cbd5e1' },
  fishing_rod: { id: 'fishing_rod', name: 'Alat Pancing', category: 'tool', toolType: 'rod', maxStack: 1, damage: 3, mineSpeed: 1, buyPrice: 28, sellPrice: 14, color: '#c49b63' },

  // Weapons
  wood_sword: { id: 'wood_sword', name: 'Pedang Kayu', category: 'weapon', toolType: 'sword', maxStack: 1, damage: 14, mineSpeed: 1.1, buyPrice: 18, sellPrice: 9, color: '#b48752' },
  stone_sword: { id: 'stone_sword', name: 'Pedang Batu', category: 'weapon', toolType: 'sword', maxStack: 1, damage: 22, mineSpeed: 1.1, buyPrice: 36, sellPrice: 18, color: '#8f969e' },
  iron_sword: { id: 'iron_sword', name: 'Pedang Besi', category: 'weapon', toolType: 'sword', maxStack: 1, damage: 34, mineSpeed: 1.2, buyPrice: 78, sellPrice: 40, color: '#e2e8f0' },
  diamond_sword: { id: 'diamond_sword', name: 'Pedang Berlian', category: 'weapon', toolType: 'sword', maxStack: 1, damage: 52, mineSpeed: 1.3, buyPrice: 190, sellPrice: 100, color: '#22d3ee' },
  bow: { id: 'bow', name: 'Busur Panah', category: 'weapon', toolType: 'bow', maxStack: 1, damage: 36, mineSpeed: 1, buyPrice: 65, sellPrice: 32, color: '#8d5f32' },

  // Food & Meds
  wheat: { id: 'wheat', name: 'Gandum', category: 'food', maxStack: 99, hunger: 8, buyPrice: 6, sellPrice: 4, color: '#eab308' },
  carrot: { id: 'carrot', name: 'Wortel', category: 'food', maxStack: 99, hunger: 16, heal: 4, buyPrice: 8, sellPrice: 5, color: '#f97316' },
  bread: { id: 'bread', name: 'Roti Hangat', category: 'food', maxStack: 99, hunger: 32, heal: 10, buyPrice: 15, sellPrice: 9, color: '#d9913b' },
  raw_fish: { id: 'raw_fish', name: 'Ikan Segar', category: 'food', maxStack: 99, hunger: 15, buyPrice: 10, sellPrice: 7, color: '#38bdf8' },
  cooked_fish: { id: 'cooked_fish', name: 'Ikan Bakar', category: 'food', maxStack: 99, hunger: 36, heal: 12, buyPrice: 20, sellPrice: 13, color: '#c97a3a' },
  raw_meat: { id: 'raw_meat', name: 'Daging Mentah', category: 'food', maxStack: 99, hunger: 14, buyPrice: 11, sellPrice: 7, color: '#dc4f4f' },
  steak: { id: 'steak', name: 'Steak Panggang', category: 'food', maxStack: 99, hunger: 45, heal: 18, buyPrice: 24, sellPrice: 15, color: '#7f3c26' },
  egg: { id: 'egg', name: 'Telur', category: 'food', maxStack: 99, hunger: 12, buyPrice: 7, sellPrice: 5, color: '#f6edd5' },
  milk: { id: 'milk', name: 'Susu Segar', category: 'food', maxStack: 99, hunger: 20, heal: 14, stamina: 40, buyPrice: 16, sellPrice: 10, color: '#f8fafc' },
  medkit: { id: 'medkit', name: 'Kotak Medis', category: 'med', maxStack: 20, heal: 55, buyPrice: 28, sellPrice: 12, color: '#ef4444' },
  vitamin: { id: 'vitamin', name: 'Vitamin Stamina', category: 'med', maxStack: 20, heal: 15, stamina: 100, buyPrice: 20, sellPrice: 9, color: '#22c55e' },
};

export interface Recipe {
  id: string;
  out: ItemId;
  count: number;
  category: 'alat' | 'bangunan' | 'makanan' | 'perlengkapan';
  ingredients: Array<{ item: ItemId; count: number }>;
}

export const RECIPES: Recipe[] = [
  // Bangunan & Dasar
  { id: 'r_plank', out: 'oak_plank', count: 4, category: 'bangunan', ingredients: [{ item: 'oak_log', count: 1 }] },
  { id: 'r_stick', out: 'stick', count: 4, category: 'perlengkapan', ingredients: [{ item: 'oak_plank', count: 2 }] },
  { id: 'r_fence', out: 'fence', count: 4, category: 'bangunan', ingredients: [{ item: 'oak_plank', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_crate', out: 'crate', count: 2, category: 'bangunan', ingredients: [{ item: 'oak_plank', count: 4 }] },
  { id: 'r_chest', out: 'chest', count: 1, category: 'bangunan', ingredients: [{ item: 'oak_plank', count: 6 }, { item: 'iron_ingot', count: 1 }] },
  { id: 'r_glass', out: 'glass', count: 4, category: 'bangunan', ingredients: [{ item: 'sand', count: 2 }, { item: 'coal', count: 1 }] },
  { id: 'r_brick', out: 'brick', count: 4, category: 'bangunan', ingredients: [{ item: 'dirt', count: 2 }, { item: 'cobble', count: 2 }] },
  { id: 'r_office', out: 'office_wall', count: 4, category: 'bangunan', ingredients: [{ item: 'stone', count: 3 }, { item: 'iron_ingot', count: 1 }] },
  { id: 'r_metal', out: 'warehouse_metal', count: 4, category: 'bangunan', ingredients: [{ item: 'iron_ingot', count: 2 }, { item: 'cobble', count: 2 }] },
  { id: 'r_torch', out: 'torch', count: 4, category: 'perlengkapan', ingredients: [{ item: 'stick', count: 2 }, { item: 'coal', count: 1 }] },
  { id: 'r_lamp', out: 'lamp', count: 2, category: 'perlengkapan', ingredients: [{ item: 'torch', count: 2 }, { item: 'iron_ingot', count: 1 }, { item: 'glass', count: 1 }] },

  // Alat & Senjata
  { id: 'r_wpick', out: 'wood_pick', count: 1, category: 'alat', ingredients: [{ item: 'oak_plank', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_spick', out: 'stone_pick', count: 1, category: 'alat', ingredients: [{ item: 'cobble', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_ipick', out: 'iron_pick', count: 1, category: 'alat', ingredients: [{ item: 'iron_ingot', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_dpick', out: 'diamond_pick', count: 1, category: 'alat', ingredients: [{ item: 'diamond', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_waxe', out: 'wood_axe', count: 1, category: 'alat', ingredients: [{ item: 'oak_plank', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_iaxe', out: 'iron_axe', count: 1, category: 'alat', ingredients: [{ item: 'iron_ingot', count: 3 }, { item: 'stick', count: 2 }] },
  { id: 'r_rod', out: 'fishing_rod', count: 1, category: 'alat', ingredients: [{ item: 'stick', count: 3 }, { item: 'oak_plank', count: 1 }] },

  { id: 'r_wsword', out: 'wood_sword', count: 1, category: 'alat', ingredients: [{ item: 'oak_plank', count: 2 }, { item: 'stick', count: 1 }] },
  { id: 'r_ssword', out: 'stone_sword', count: 1, category: 'alat', ingredients: [{ item: 'cobble', count: 2 }, { item: 'stick', count: 1 }] },
  { id: 'r_isword', out: 'iron_sword', count: 1, category: 'alat', ingredients: [{ item: 'iron_ingot', count: 2 }, { item: 'stick', count: 1 }] },
  { id: 'r_dsword', out: 'diamond_sword', count: 1, category: 'alat', ingredients: [{ item: 'diamond', count: 2 }, { item: 'stick', count: 1 }] },
  { id: 'r_bow', out: 'bow', count: 1, category: 'alat', ingredients: [{ item: 'stick', count: 4 }, { item: 'oak_plank', count: 2 }] },
  { id: 'r_arrow', out: 'arrow', count: 8, category: 'perlengkapan', ingredients: [{ item: 'stick', count: 2 }, { item: 'cobble', count: 1 }] },

  // Makanan & Medis
  { id: 'r_bread', out: 'bread', count: 2, category: 'makanan', ingredients: [{ item: 'wheat', count: 3 }] },
  { id: 'r_cfish', out: 'cooked_fish', count: 1, category: 'makanan', ingredients: [{ item: 'raw_fish', count: 1 }, { item: 'coal', count: 1 }] },
  { id: 'r_steak', out: 'steak', count: 1, category: 'makanan', ingredients: [{ item: 'raw_meat', count: 1 }, { item: 'coal', count: 1 }] },
  { id: 'r_medkit', out: 'medkit', count: 1, category: 'makanan', ingredients: [{ item: 'carrot', count: 2 }, { item: 'milk', count: 1 }] },
];

export type WeatherType = 'cerah' | 'berawan' | 'hujan' | 'badai';

export type NpcRole =
  | 'walikota'
  | 'dokter'
  | 'gudang'
  | 'petani'
  | 'peternak'
  | 'pandai_besi'
  | 'nelayan';

export interface NpcDef {
  id: string;
  name: string;
  role: NpcRole;
  roleLabel: string;
  building: string;
  greeting: string;
  x: number;
  z: number;
  coatColor: string;
  accentColor: string;
  hatColor?: string;
  sells: ItemId[];
  buys: ItemId[];
}

export const NPCS: NpcDef[] = [
  {
    id: 'npc_budi',
    name: 'Pak Budi',
    role: 'walikota',
    roleLabel: 'Walikota (Kantor)',
    building: 'Kantor',
    greeting: 'Selamat datang di NusaCraft! Perkuat markas sebelum malam, zombie bermata satu datang tiap malam.',
    x: 50,
    z: 52,
    coatColor: '#1e3a5f',
    accentColor: '#eab308',
    sells: ['lamp', 'office_wall', 'glass', 'brick'],
    buys: ['gold_ingot', 'diamond', 'iron_ingot', 'coal'],
  },
  {
    id: 'npc_sari',
    name: 'dr. Sari',
    role: 'dokter',
    roleLabel: 'Dokter (Rumah Sakit)',
    building: 'Rumah Sakit',
    greeting: 'Jangan sampai kehabisan tenaga saat menjaga kota. Aku bisa menyembuhkan lukamu atau menyediakan obat.',
    x: 78,
    z: 51,
    coatColor: '#f8fafc',
    accentColor: '#ef4444',
    hatColor: '#f8fafc',
    sells: ['medkit', 'vitamin', 'hospital_tile', 'milk'],
    buys: ['carrot', 'milk', 'egg'],
  },
  {
    id: 'npc_joko',
    name: 'Mas Joko',
    role: 'gudang',
    roleLabel: 'Kepala Gudang',
    building: 'Gudang Logistik',
    greeting: 'Semua blok bangunan dan persediaan logistik disimpan rapi di gudang. Buka penyimpanan kapan saja!',
    x: 47,
    z: 74,
    coatColor: '#475569',
    accentColor: '#f59e0b',
    hatColor: '#f59e0b',
    sells: ['cobble', 'oak_plank', 'warehouse_metal', 'crate', 'fence', 'chest', 'torch'],
    buys: ['oak_log', 'stone', 'cobble', 'dirt', 'sand'],
  },
  {
    id: 'npc_ani',
    name: 'Bu Ani',
    role: 'petani',
    roleLabel: 'Petani',
    building: 'Pertanian',
    greeting: 'Panen gandum dan wortel di kebun ini! Uang hasil jual panen bisa dipakai membeli senjata.',
    x: 79,
    z: 68,
    coatColor: '#4d7c0f',
    accentColor: '#a16207',
    hatColor: '#d4a73b',
    sells: ['bread', 'carrot', 'wheat', 'hay'],
    buys: ['wheat', 'carrot', 'hay'],
  },
  {
    id: 'npc_darto',
    name: 'Pak Darto',
    role: 'peternak',
    roleLabel: 'Peternak Modern',
    building: 'Peternakan',
    greeting: 'Sapi, ayam, dan domba terawat di kandang modern. Butuh kuda atau banteng cepat untuk eksplorasi?',
    x: 84,
    z: 92,
    coatColor: '#9a3412',
    accentColor: '#fde047',
    hatColor: '#78350f',
    sells: ['steak', 'milk', 'egg', 'hay'],
    buys: ['raw_meat', 'egg', 'milk'],
  },
  {
    id: 'npc_raka',
    name: 'Bang Raka',
    role: 'pandai_besi',
    roleLabel: 'Pandai Besi (Pasar)',
    building: 'Pasar Warga',
    greeting: 'Tambang bijih besi dan berlian di gunung utara, atau beli pedang dan busur panah langsung di sini.',
    x: 61,
    z: 51,
    coatColor: '#27272a',
    accentColor: '#f97316',
    sells: ['stone_sword', 'iron_sword', 'diamond_sword', 'iron_pick', 'diamond_pick', 'bow', 'arrow'],
    buys: ['coal', 'iron_ingot', 'gold_ingot', 'diamond'],
  },
  {
    id: 'npc_udin',
    name: 'Mang Udin',
    role: 'nelayan',
    roleLabel: 'Nelayan',
    building: 'Kolam Ikan',
    greeting: 'Kolam ini penuh ikan segar! Bawa alat pancing ke dermaga kayu dan tekan [E] untuk memancing.',
    x: 46,
    z: 90,
    coatColor: '#0369a1',
    accentColor: '#38bdf8',
    hatColor: '#0c4a6e',
    sells: ['fishing_rod', 'cooked_fish', 'raw_fish'],
    buys: ['raw_fish', 'cooked_fish'],
  },
];

export interface InventorySlot {
  item: ItemId;
  count: number;
}

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  color: string;
  ts: number;
  system?: boolean;
}

export type BodyShape = 'ramping' | 'standar' | 'tegap' | 'pendek';
export type OutfitStyle = 'kaos' | 'jaket' | 'zirah' | 'medis' | 'kerja' | 'jubah';
export type HeadStyle = 'pendek' | 'panjang' | 'topi_petualang' | 'helm_besi' | 'topi_jerami' | 'bandana' | 'botak';

export interface CharacterAppearance {
  presetId: string;
  bodyShape: BodyShape;
  heightScale: number; // 0.88 .. 1.14
  skinColor: string;
  hairColor: string;
  headStyle: HeadStyle;
  outfitStyle: OutfitStyle;
  shirtColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
}

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  presetId: 'petualang',
  bodyShape: 'standar',
  heightScale: 1.0,
  skinColor: '#d9a47a',
  hairColor: '#2c1e14',
  headStyle: 'topi_petualang',
  outfitStyle: 'jaket',
  shirtColor: '#0284c7',
  accentColor: '#fbbf24',
  pantsColor: '#1e3a5f',
  shoeColor: '#3f2e21',
};

export const CHARACTER_PRESETS: Array<{ id: string; name: string; desc: string; appearance: CharacterAppearance }> = [
  {
    id: 'petualang',
    name: 'Petualang',
    desc: 'Jaket eksplorasi & topi lapangan',
    appearance: DEFAULT_APPEARANCE,
  },
  {
    id: 'ksatria',
    name: 'Ksatria',
    desc: 'Baju zirah & helm besi kokoh',
    appearance: {
      presetId: 'ksatria',
      bodyShape: 'tegap',
      heightScale: 1.06,
      skinColor: '#c98e62',
      hairColor: '#1c1917',
      headStyle: 'helm_besi',
      outfitStyle: 'zirah',
      shirtColor: '#64748b',
      accentColor: '#ef4444',
      pantsColor: '#334155',
      shoeColor: '#1f2937',
    },
  },
  {
    id: 'dokter',
    name: 'Dokter Kota',
    desc: 'Jas medis putih bersih',
    appearance: {
      presetId: 'dokter',
      bodyShape: 'ramping',
      heightScale: 1.0,
      skinColor: '#e8b992',
      hairColor: '#3b2416',
      headStyle: 'panjang',
      outfitStyle: 'medis',
      shirtColor: '#f8fafc',
      accentColor: '#ef4444',
      pantsColor: '#334155',
      shoeColor: '#475569',
    },
  },
  {
    id: 'petani',
    name: 'Petani',
    desc: 'Topi jerami & rompi kerja',
    appearance: {
      presetId: 'petani',
      bodyShape: 'standar',
      heightScale: 0.98,
      skinColor: '#b97f55',
      hairColor: '#271a12',
      headStyle: 'topi_jerami',
      outfitStyle: 'kerja',
      shirtColor: '#65a30d',
      accentColor: '#d4a73b',
      pantsColor: '#3f6212',
      shoeColor: '#57361d',
    },
  },
  {
    id: 'penjaga',
    name: 'Penjaga Malam',
    desc: 'Jubah gelap & bandana merah',
    appearance: {
      presetId: 'penjaga',
      bodyShape: 'ramping',
      heightScale: 1.04,
      skinColor: '#d1996e',
      hairColor: '#18181b',
      headStyle: 'bandana',
      outfitStyle: 'jubah',
      shirtColor: '#312e81',
      accentColor: '#f43f5e',
      pantsColor: '#1e1b4b',
      shoeColor: '#0f172a',
    },
  },
];

export interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  appearance?: CharacterAppearance;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  heldItem: ItemId | null;
  swing: number;
  riding: boolean;
}

export interface BlockDelta {
  x: number;
  y: number;
  z: number;
  id: BlockId;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'join'; roomId: string; name: string; color: string; appearance?: CharacterAppearance }
  | { type: 'move'; x: number; y: number; z: number; yaw: number; pitch: number; heldItem: ItemId | null; swing: number; riding: boolean }
  | { type: 'block'; x: number; y: number; z: number; id: BlockId }
  | { type: 'chat'; text: string }
  | { type: 'storage_update'; storage: InventorySlot[] }
  | { type: 'core_damage'; amount: number }
  | { type: 'core_upgrade'; amount: number }
  | { type: 'zombie_kill' }
  | { type: 'skip_to_night' };

// Server -> Client WebSocket messages
export type ServerMessage =
  | {
      type: 'init';
      playerId: string;
      roomId: string;
      players: RemotePlayerState[];
      deltas: BlockDelta[];
      storage: InventorySlot[];
      day: number;
      timeOfDay: number; // 0..1
      weather: WeatherType;
      coreHp: number;
      coreMaxHp: number;
      kills: number;
      chat: ChatMessage[];
    }
  | { type: 'player_joined'; player: RemotePlayerState }
  | { type: 'player_left'; playerId: string }
  | { type: 'player_moved'; player: RemotePlayerState }
  | { type: 'block_updated'; x: number; y: number; z: number; id: BlockId; by: string }
  | { type: 'chat'; message: ChatMessage }
  | { type: 'storage_updated'; storage: InventorySlot[] }
  | { type: 'world_tick'; day: number; timeOfDay: number; weather: WeatherType; coreHp: number; coreMaxHp: number; kills: number };

export function blockKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function blockToDropItem(id: BlockId): ItemId | null {
  switch (id) {
    case BlockId.Grass:
    case BlockId.Dirt:
    case BlockId.Farmland:
      return 'dirt';
    case BlockId.Stone:
    case BlockId.Cobble:
    case BlockId.RoadStone:
      return 'cobble';
    case BlockId.Sand:
      return 'sand';
    case BlockId.OakLog:
    case BlockId.DarkWood:
      return 'oak_log';
    case BlockId.OakPlank:
      return 'oak_plank';
    case BlockId.Glass:
      return 'glass';
    case BlockId.CoalOre:
      return 'coal';
    case BlockId.IronOre:
      return 'iron_ingot';
    case BlockId.GoldOre:
      return 'gold_ingot';
    case BlockId.DiamondOre:
      return 'diamond';
    case BlockId.Brick:
      return 'brick';
    case BlockId.OfficeWall:
      return 'office_wall';
    case BlockId.HospitalTile:
    case BlockId.HospitalCross:
      return 'hospital_tile';
    case BlockId.WarehouseMetal:
      return 'warehouse_metal';
    case BlockId.Crate:
      return 'crate';
    case BlockId.Wheat:
      return 'wheat';
    case BlockId.Carrot:
      return 'carrot';
    case BlockId.Fence:
      return 'fence';
    case BlockId.Torch:
      return 'torch';
    case BlockId.Lamp:
      return 'lamp';
    case BlockId.Chest:
      return 'chest';
    case BlockId.RoofRed:
      return 'roof_red';
    case BlockId.Hay:
      return 'hay';
    case BlockId.Leaves:
    case BlockId.PineLeaves:
      return Math.random() < 0.25 ? 'stick' : null;
    default:
      return null;
  }
}

export const DAY_DURATION_SEC = 600; // 10 real minutes full cycle: 5 menit siang + 5 menit malam
export const NIGHT_START = 0.75; // 18:00 — zombie malam keluar selama 5 menit (0.75 -> 0.25)
export const NIGHT_END = 0.25; // 06:00 — pagi/siang selama 5 menit (0.25 -> 0.75)
export function isNightTime(timeOfDay: number): boolean {
  return timeOfDay >= NIGHT_START || timeOfDay < NIGHT_END;
}
