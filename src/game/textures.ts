import * as THREE from 'three';
import { BlockId } from '../../shared/types.ts';

// 8x8 atlas of 16x16 crisp Minecraft-style procedural voxel tiles
export const ATLAS_GRID = 8;
export const TILE_PX = 16;

export const enum Tile {
  GrassTop = 0,
  GrassSide = 1,
  Dirt = 2,
  Stone = 3,
  Cobble = 4,
  Sand = 5,
  Water = 6,
  OakLogSide = 7,
  OakLogTop = 8,
  OakPlank = 9,
  Leaves = 10,
  Glass = 11,
  IronOre = 12,
  GoldOre = 13,
  DiamondOre = 14,
  Brick = 15,
  OfficeWall = 16,
  HospitalTile = 17,
  HospitalCross = 18,
  WarehouseMetal = 19,
  Crate = 20,
  Farmland = 21,
  Wheat = 22,
  Carrot = 23,
  Fence = 24,
  Torch = 25,
  Lamp = 26,
  ChestFront = 27,
  ChestTop = 28,
  RoofRed = 29,
  RoofSlate = 30,
  DarkWood = 31,
  CoalOre = 32,
  HayTop = 33,
  HaySide = 34,
  RoadStone = 35,
  AwningRed = 36,
  AwningBlue = 37,
  CoreBlock = 38,
  PineLeaves = 39,
  SnowCap = 40,
  BedRed = 41,
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function shadeHex(hex: string, factor: number): string {
  const c = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

export function createVoxelAtlas(maxAnisotropy: number): {
  texture: THREE.CanvasTexture;
  getUV: (tile: Tile) => { u0: number; v0: number; u1: number; v1: number };
} {
  const size = ATLAS_GRID * TILE_PX;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const paintTile = (tile: Tile, fn: (x: number, y: number, px: (col: string) => void) => void) => {
    const tx = (tile % ATLAS_GRID) * TILE_PX;
    const ty = Math.floor(tile / ATLAS_GRID) * TILE_PX;
    ctx.clearRect(tx, ty, TILE_PX, TILE_PX);
    for (let y = 0; y < TILE_PX; y++) {
      for (let x = 0; x < TILE_PX; x++) {
        fn(x, y, (col) => {
          ctx.fillStyle = col;
          ctx.fillRect(tx + x, ty + y, 1, 1);
        });
      }
    }
  };

  const noisy = (base: string, seed: number, amt = 0.14) => (x: number, y: number, px: (c: string) => void) => {
    const h = hash2(x, y, seed);
    px(shadeHex(base, 1 + (h - 0.5) * 2 * amt));
  };

  // Grass top
  paintTile(Tile.GrassTop, (x, y, px) => {
    const h = hash2(x, y, 11);
    const cols = ['#56943c', '#5f9e42', '#4c8634', '#6aa94a'];
    px(cols[Math.floor(h * cols.length)]);
  });

  // Grass side
  paintTile(Tile.GrassSide, (x, y, px) => {
    const h = hash2(x, y, 12);
    const overhang = 3 + Math.floor(hash2(x, 0, 13) * 2.5);
    if (y < overhang) {
      px(shadeHex(y === overhang - 1 ? '#477b2f' : '#5e9c41', 0.9 + h * 0.2));
    } else {
      px(shadeHex('#7b5537', 0.85 + h * 0.3));
    }
  });

  // Dirt
  paintTile(Tile.Dirt, noisy('#7c5636', 21, 0.18));

  // Stone
  paintTile(Tile.Stone, (x, y, px) => {
    const h = hash2(x, y, 31);
    const strata = (y % 4 === 0 && h > 0.55) ? 0.88 : 1;
    px(shadeHex('#80868b', (0.88 + h * 0.22) * strata));
  });

  // Cobblestone
  paintTile(Tile.Cobble, (x, y, px) => {
    const bx = Math.floor((x + (Math.floor(y / 4) % 2) * 2) / 5);
    const by = Math.floor(y / 4);
    const edge = y % 4 === 0 || (x + (by % 2) * 2) % 5 === 0;
    const h = hash2(x, y, 41);
    const stoneTone = 0.88 + hash2(bx, by, 42) * 0.26;
    px(shadeHex(edge ? '#4f5459' : '#777c82', stoneTone * (0.93 + h * 0.14)));
  });

  // Sand
  paintTile(Tile.Sand, noisy('#d9c589', 51, 0.11));

  // Water
  paintTile(Tile.Water, (x, y, px) => {
    const wave = Math.sin((x * 0.65) + (y * 0.45)) * 0.08;
    const h = hash2(x, y, 61);
    px(shadeHex('#2b8fd6', 0.94 + wave + h * 0.1));
  });

  // Oak log side
  paintTile(Tile.OakLogSide, (x, y, px) => {
    const h = hash2(x, y, 71);
    const groove = x % 4 === 0 || (x % 4 === 2 && y % 5 === 0);
    px(shadeHex(groove ? '#4b331d' : '#6c4b2c', 0.9 + h * 0.18));
  });

  // Oak log top (rings)
  paintTile(Tile.OakLogTop, (x, y, px) => {
    const dx = Math.abs(x - 7.5);
    const dy = Math.abs(y - 7.5);
    const d = Math.max(dx, dy);
    if (d > 6.5) px('#593d24');
    else if (d > 5.0 || d < 2.2) px('#b68c57');
    else px('#9e7442');
  });

  // Oak planks
  paintTile(Tile.OakPlank, (x, y, px) => {
    const h = hash2(x, y, 91);
    const seam = y % 4 === 0 || (x === 0 && (y % 8 < 4)) || (x === 8 && (y % 8 >= 4));
    px(shadeHex(seam ? '#6c4a2a' : '#b78952', 0.93 + h * 0.14));
  });

  // Leaves (alpha cutout feel)
  paintTile(Tile.Leaves, (x, y, px) => {
    const h = hash2(x, y, 101);
    if (h < 0.16) return; // cutout holes
    const cols = ['#2f6e27', '#3f8733', '#275b20', '#509e3c'];
    px(cols[Math.floor(h * cols.length)]);
  });

  // Pine leaves
  paintTile(Tile.PineLeaves, (x, y, px) => {
    const h = hash2(x, y, 105);
    if (h < 0.12) return;
    const cols = ['#1f4a32', '#285e3f', '#183c28', '#33704d'];
    px(cols[Math.floor(h * cols.length)]);
  });

  // Glass
  paintTile(Tile.Glass, (x, y, px) => {
    const border = x === 0 || y === 0 || x === 15 || y === 15;
    const glint = (x === 3 && y >= 2 && y <= 5) || (x === 4 && y === 2) || (x === 11 && y >= 10 && y <= 13);
    if (border) px('#88bfd0');
    else if (glint) px('rgba(255,255,255,0.85)');
    else px('rgba(162,224,245,0.34)');
  });

  // Ores helper
  const paintOre = (tile: Tile, oreColor: string, seed: number) => {
    paintTile(tile, (x, y, px) => {
      const h = hash2(x, y, seed);
      const isCluster =
        (x >= 3 && x <= 5 && y >= 4 && y <= 6 && h > 0.25) ||
        (x >= 10 && x <= 12 && y >= 3 && y <= 5 && h > 0.3) ||
        (x >= 5 && x <= 8 && y >= 10 && y <= 12 && h > 0.3) ||
        (x >= 11 && x <= 13 && y >= 10 && y <= 12 && h > 0.35);
      if (isCluster) px(shadeHex(oreColor, 0.9 + h * 0.25));
      else px(shadeHex('#7b8186', 0.88 + h * 0.22));
    });
  };
  paintOre(Tile.CoalOre, '#1f2428', 111);
  paintOre(Tile.IronOre, '#d8b69b', 112);
  paintOre(Tile.GoldOre, '#f5c542', 113);
  paintOre(Tile.DiamondOre, '#38bdf8', 114);

  // Brick
  paintTile(Tile.Brick, (x, y, px) => {
    const row = Math.floor(y / 4);
    const offset = (row % 2) * 4;
    const mortar = y % 4 === 0 || (x + offset) % 8 === 0;
    const h = hash2(x, y, 151);
    px(shadeHex(mortar ? '#c9c4bc' : '#9c4336', 0.9 + h * 0.2));
  });

  // Office concrete wall (clean modern panels)
  paintTile(Tile.OfficeWall, (x, y, px) => {
    const h = hash2(x, y, 161);
    const seam = x === 0 || y === 0 || y === 8;
    px(shadeHex(seam ? '#96a0a9' : '#cfd6dc', 0.96 + h * 0.08));
  });

  // Hospital clean tile
  paintTile(Tile.HospitalTile, (x, y, px) => {
    const h = hash2(x, y, 171);
    const seam = x % 8 === 0 || y % 8 === 0;
    px(shadeHex(seam ? '#cbd5e1' : '#eef2f6', 0.97 + h * 0.05));
  });

  // Hospital red cross emblem block
  paintTile(Tile.HospitalCross, (x, y, px) => {
    const inVert = x >= 6 && x <= 9 && y >= 2 && y <= 13;
    const inHorz = y >= 6 && y <= 9 && x >= 2 && x <= 13;
    if (inVert || inHorz) px('#dc2626');
    else px('#f1f5f9');
  });

  // Warehouse corrugated steel
  paintTile(Tile.WarehouseMetal, (x, y, px) => {
    const h = hash2(x, y, 191);
    const rib = x % 4 === 0 ? 0.8 : x % 4 === 1 ? 1.08 : 0.95;
    const rivet = (y === 1 || y === 14) && x % 4 === 2;
    px(shadeHex(rivet ? '#94a3b8' : '#58697a', rib * (0.95 + h * 0.1)));
  });

  // Crate
  paintTile(Tile.Crate, (x, y, px) => {
    const border = x <= 1 || y <= 1 || x >= 14 || y >= 14;
    const diag = Math.abs(x - y) <= 1;
    const h = hash2(x, y, 201);
    px(shadeHex(border ? '#5c3c1e' : diag ? '#7b522c' : '#a17340', 0.92 + h * 0.15));
  });

  // Farmland tilled dark moist soil
  paintTile(Tile.Farmland, (x, y, px) => {
    const ridge = y % 4 < 2;
    const h = hash2(x, y, 211);
    px(shadeHex(ridge ? '#54351d' : '#3d2514', 0.9 + h * 0.2));
  });

  // Wheat cross sprite
  paintTile(Tile.Wheat, (x, y, px) => {
    const stalk = (x === 3 || x === 6 || x === 9 || x === 12) && y >= 3;
    const head = (x >= 2 && x <= 4 && y >= 2 && y <= 6) || (x >= 5 && x <= 7 && y >= 1 && y <= 5) ||
      (x >= 8 && x <= 10 && y >= 2 && y <= 6) || (x >= 11 && x <= 13 && y >= 1 && y <= 5);
    if (head && hash2(x, y, 221) > 0.2) px(y < 4 ? '#facc15' : '#ca8a04');
    else if (stalk) px('#84a932');
  });

  // Carrot cross sprite
  paintTile(Tile.Carrot, (x, y, px) => {
    const leaf = y >= 4 && y <= 10 && ((x >= 3 && x <= 6) || (x >= 9 && x <= 12)) && hash2(x, y, 231) > 0.35;
    const root = y >= 11 && ((x >= 4 && x <= 5) || (x >= 10 && x <= 11));
    if (root) px('#f97316');
    else if (leaf) px('#22a03f');
  });

  // Fence
  paintTile(Tile.Fence, (x, y, px) => {
    const h = hash2(x, y, 241);
    px(shadeHex('#9e7242', 0.92 + h * 0.16));
  });

  // Torch
  paintTile(Tile.Torch, (x, y, px) => {
    if (x >= 7 && x <= 8 && y >= 6 && y <= 15) px('#7a532e');
    if (x >= 6 && x <= 9 && y >= 2 && y <= 6) px(y <= 3 ? '#fef08a' : '#f97316');
  });

  // Street lamp lantern
  paintTile(Tile.Lamp, (x, y, px) => {
    const frame = x <= 1 || y <= 1 || x >= 14 || y >= 14 || (x === 7 && y === 7);
    if (frame) px('#272e35');
    else px(y >= 4 && y <= 11 && x >= 4 && x <= 11 ? '#fef9c3' : '#facc15');
  });

  // Chest front
  paintTile(Tile.ChestFront, (x, y, px) => {
    const border = x <= 1 || y <= 1 || x >= 14 || y >= 14 || y === 6;
    const latch = x >= 7 && x <= 8 && y >= 5 && y <= 8;
    const h = hash2(x, y, 271);
    if (latch) px('#e2e8f0');
    else if (border) px('#3b2410');
    else px(shadeHex('#9d6832', 0.92 + h * 0.15));
  });

  paintTile(Tile.ChestTop, (x, y, px) => {
    const border = x <= 1 || y <= 1 || x >= 14 || y >= 14;
    const h = hash2(x, y, 281);
    px(shadeHex(border ? '#3b2410' : '#96612d', 0.93 + h * 0.14));
  });

  // Roof red tile
  paintTile(Tile.RoofRed, (x, y, px) => {
    const h = hash2(x, y, 291);
    const tileEdge = y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 2) % 4 === 0;
    px(shadeHex(tileEdge ? '#782620' : '#b23b32', 0.92 + h * 0.16));
  });

  // Roof slate
  paintTile(Tile.RoofSlate, (x, y, px) => {
    const h = hash2(x, y, 301);
    const tileEdge = y % 4 === 0 || (x + (Math.floor(y / 4) % 2) * 2) % 4 === 0;
    px(shadeHex(tileEdge ? '#283038' : '#414c58', 0.93 + h * 0.14));
  });

  // Dark wood
  paintTile(Tile.DarkWood, (x, y, px) => {
    const h = hash2(x, y, 311);
    const seam = y % 4 === 0;
    px(shadeHex(seam ? '#2d1c10' : '#4a311e', 0.92 + h * 0.15));
  });

  // Hay
  paintTile(Tile.HayTop, (x, y, px) => {
    const h = hash2(x, y, 331);
    px(shadeHex('#d9ad3c', 0.85 + h * 0.3));
  });
  paintTile(Tile.HaySide, (x, y, px) => {
    const strap = y === 4 || y === 11;
    const h = hash2(x, y, 341);
    if (strap) px('#b91c1c');
    else px(shadeHex('#d4a73b', 0.85 + h * 0.28));
  });

  // Road stone
  paintTile(Tile.RoadStone, (x, y, px) => {
    const h = hash2(x, y, 351);
    const dash = y >= 7 && y <= 8 && x >= 3 && x <= 12;
    px(shadeHex(dash ? '#d1d5db' : '#474c52', 0.92 + h * 0.14));
  });

  // Striped awnings
  paintTile(Tile.AwningRed, (x, _y, px) => {
    px((Math.floor(x / 4) % 2 === 0) ? '#dc2626' : '#f8fafc');
  });
  paintTile(Tile.AwningBlue, (x, _y, px) => {
    px((Math.floor(x / 4) % 2 === 0) ? '#0284c7' : '#f8fafc');
  });

  // Base core block
  paintTile(Tile.CoreBlock, (x, y, px) => {
    const border = x <= 1 || y <= 1 || x >= 14 || y >= 14;
    const center = x >= 4 && x <= 11 && y >= 4 && y <= 11;
    if (border) px('#1e293b');
    else if (center) px('#38bdf8');
    else px('#0284c7');
  });

  // Snow cap
  paintTile(Tile.SnowCap, noisy('#eef4f8', 401, 0.06));

  // Bed red
  paintTile(Tile.BedRed, (x, y, px) => {
    if (y <= 4) px('#f8fafc');
    else px('#dc2626');
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = Math.min(4, maxAnisotropy);
  texture.needsUpdate = true;

  // Small inset epsilon prevents bleeding between neighboring tiles
  const eps = 0.002;
  const step = 1 / ATLAS_GRID;
  const getUV = (tile: Tile) => {
    const col = tile % ATLAS_GRID;
    const row = Math.floor(tile / ATLAS_GRID);
    const u0 = col * step + eps;
    const u1 = (col + 1) * step - eps;
    // Canvas Y=0 is top, WebGL UV V=1 is top
    const v1 = 1 - row * step - eps;
    const v0 = 1 - (row + 1) * step + eps;
    return { u0, v0, u1, v1 };
  };

  return { texture, getUV };
}

export function getBlockTile(id: BlockId, face: 'top' | 'bottom' | 'side'): Tile {
  switch (id) {
    case BlockId.Grass:
      return face === 'top' ? Tile.GrassTop : face === 'bottom' ? Tile.Dirt : Tile.GrassSide;
    case BlockId.Dirt:
      return Tile.Dirt;
    case BlockId.Stone:
      return Tile.Stone;
    case BlockId.Cobble:
      return Tile.Cobble;
    case BlockId.Sand:
      return Tile.Sand;
    case BlockId.Water:
      return Tile.Water;
    case BlockId.OakLog:
      return face === 'top' || face === 'bottom' ? Tile.OakLogTop : Tile.OakLogSide;
    case BlockId.OakPlank:
      return Tile.OakPlank;
    case BlockId.Leaves:
      return Tile.Leaves;
    case BlockId.PineLeaves:
      return Tile.PineLeaves;
    case BlockId.Glass:
      return Tile.Glass;
    case BlockId.CoalOre:
      return Tile.CoalOre;
    case BlockId.IronOre:
      return Tile.IronOre;
    case BlockId.GoldOre:
      return Tile.GoldOre;
    case BlockId.DiamondOre:
      return Tile.DiamondOre;
    case BlockId.Brick:
      return Tile.Brick;
    case BlockId.OfficeWall:
      return Tile.OfficeWall;
    case BlockId.HospitalTile:
      return Tile.HospitalTile;
    case BlockId.HospitalCross:
      return face === 'side' ? Tile.HospitalCross : Tile.HospitalTile;
    case BlockId.WarehouseMetal:
      return Tile.WarehouseMetal;
    case BlockId.Crate:
      return Tile.Crate;
    case BlockId.Farmland:
      return face === 'top' ? Tile.Farmland : Tile.Dirt;
    case BlockId.Wheat:
      return Tile.Wheat;
    case BlockId.Carrot:
      return Tile.Carrot;
    case BlockId.Fence:
      return Tile.Fence;
    case BlockId.Torch:
      return Tile.Torch;
    case BlockId.Lamp:
      return Tile.Lamp;
    case BlockId.Chest:
      return face === 'side' ? Tile.ChestFront : Tile.ChestTop;
    case BlockId.RoofRed:
      return Tile.RoofRed;
    case BlockId.RoofSlate:
      return Tile.RoofSlate;
    case BlockId.DarkWood:
      return Tile.DarkWood;
    case BlockId.Hay:
      return face === 'top' || face === 'bottom' ? Tile.HayTop : Tile.HaySide;
    case BlockId.RoadStone:
      return Tile.RoadStone;
    case BlockId.AwningRed:
      return Tile.AwningRed;
    case BlockId.AwningBlue:
      return Tile.AwningBlue;
    case BlockId.CoreBlock:
      return Tile.CoreBlock;
    case BlockId.SnowCap:
      return Tile.SnowCap;
    case BlockId.BedRed:
      return Tile.BedRed;
    default:
      return Tile.Stone;
  }
}
