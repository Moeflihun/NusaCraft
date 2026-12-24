import {
  BASE_CORE_POS,
  BlockId,
  WATER_LEVEL,
  WORLD_HEIGHT,
  WORLD_SIZE,
} from '../../shared/types.ts';

export interface LandmarkPoint {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
}

export const LANDMARKS: LandmarkPoint[] = [
  { id: 'markas', label: 'Markas Utama', x: 64, z: 64, color: '#38bdf8' },
  { id: 'kantor', label: 'Kantor', x: 49, z: 50, color: '#94a3b8' },
  { id: 'rs', label: 'Rumah Sakit', x: 77, z: 50, color: '#ef4444' },
  { id: 'gudang', label: 'Gudang Logistik', x: 47, z: 73, color: '#f59e0b' },
  { id: 'pertanian', label: 'Pertanian', x: 79, z: 75, color: '#84cc16' },
  { id: 'peternakan', label: 'Peternakan', x: 83, z: 92, color: '#ea580c' },
  { id: 'kolam', label: 'Kolam Ikan', x: 46, z: 92, color: '#0ea5e9' },
  { id: 'pasar', label: 'Pasar', x: 61, z: 50, color: '#eab308' },
  { id: 'tambang', label: 'Gunung Bijih', x: 64, z: 22, color: '#a855f7' },
];

// Simple deterministic pseudo-noise for terrain generation
function hash2(x: number, z: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, z: number): number {
  return (
    smoothNoise(x * 0.045, z * 0.045) * 0.6 +
    smoothNoise(x * 0.095 + 17, z * 0.095 - 11) * 0.28 +
    smoothNoise(x * 0.2 + 43, z * 0.2 + 29) * 0.12
  );
}

export class VoxelWorld {
  public readonly data: Uint8Array;
  public readonly lampPositions: Array<{ x: number; y: number; z: number }> = [];
  public readonly cropPositions: Array<{ x: number; y: number; z: number; type: BlockId }> = [];

  constructor() {
    this.data = new Uint8Array(WORLD_SIZE * WORLD_HEIGHT * WORLD_SIZE);
    this.generate();
  }

  public index(x: number, y: number, z: number): number {
    return (y * WORLD_SIZE + z) * WORLD_SIZE + x;
  }

  public inBounds(x: number, y: number, z: number): boolean {
    return x >= 0 && x < WORLD_SIZE && y >= 0 && y < WORLD_HEIGHT && z >= 0 && z < WORLD_SIZE;
  }

  public get(x: number, y: number, z: number): BlockId {
    if (!this.inBounds(x, y, z)) return BlockId.Air;
    return this.data[this.index(x, y, z)] as BlockId;
  }

  public set(x: number, y: number, z: number, id: BlockId): void {
    if (!this.inBounds(x, y, z)) return;
    this.data[this.index(x, y, z)] = id;
  }

  public getGroundHeight(x: number, z: number): number {
    const ix = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(x)));
    const iz = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(z)));
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      const b = this.get(ix, y, iz);
      if (b !== BlockId.Air && b !== BlockId.Leaves && b !== BlockId.PineLeaves && b !== BlockId.Torch && b !== BlockId.Wheat && b !== BlockId.Carrot) {
        return y;
      }
    }
    return 6;
  }

  /**
   * Finds the standing Y position (floor block top + 1) inside a roofed building
   * with 2 blocks of vertical headroom, avoiding snapping entities onto roofs.
   */
  public getInteriorStandY(x: number, z: number, floorHintY = 8): number {
    const ix = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(x)));
    const iz = Math.max(0, Math.min(WORLD_SIZE - 1, Math.floor(z)));
    const isPassable = (b: BlockId) =>
      b === BlockId.Air ||
      b === BlockId.Leaves ||
      b === BlockId.PineLeaves ||
      b === BlockId.Torch ||
      b === BlockId.Wheat ||
      b === BlockId.Carrot;

    for (let dy = 0; dy <= 5; dy++) {
      const signs = dy === 0 ? [0] : [1, -1];
      for (const sign of signs) {
        const y = floorHintY + dy * sign;
        if (y < 1 || y >= WORLD_HEIGHT - 2) continue;
        const below = this.get(ix, y - 1, iz);
        const feet = this.get(ix, y, iz);
        const head = this.get(ix, y + 1, iz);
        if (!isPassable(below) && below !== BlockId.Water && isPassable(feet) && isPassable(head)) {
          return y;
        }
      }
    }
    return this.getGroundHeight(ix, iz) + 1;
  }

  private fillBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: BlockId) {
    for (let y = y0; y <= y1; y++) {
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          this.set(x, y, z, id);
        }
      }
    }
  }

  private placeLamp(x: number, y: number, z: number) {
    this.set(x, y, z, BlockId.Fence);
    this.set(x, y + 1, z, BlockId.Fence);
    this.set(x, y + 2, z, BlockId.Lamp);
    this.lampPositions.push({ x: x + 0.5, y: y + 2.5, z: z + 0.5 });
  }

  private placeOakTree(x: number, y: number, z: number, tall = false) {
    const h = tall ? 6 : 4 + (hash2(x, z) > 0.5 ? 1 : 0);
    for (let i = 0; i < h; i++) {
      this.set(x, y + i, z, BlockId.OakLog);
    }
    for (let dy = -1; dy <= 2; dy++) {
      const rad = dy === 2 ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (Math.abs(dx) === rad && Math.abs(dz) === rad && dy >= 1) continue;
          if (dx === 0 && dz === 0 && dy < 1) continue;
          if (this.get(x + dx, y + h + dy - 1, z + dz) === BlockId.Air) {
            this.set(x + dx, y + h + dy - 1, z + dz, BlockId.Leaves);
          }
        }
      }
    }
  }

  private placePineTree(x: number, y: number, z: number) {
    const h = 6 + (hash2(x + 7, z) > 0.5 ? 2 : 0);
    for (let i = 0; i < h; i++) this.set(x, y + i, z, BlockId.DarkWood);
    for (let dy = 0; dy < 5; dy++) {
      const rad = dy === 4 ? 0 : dy >= 2 ? 1 : 2;
      for (let dz = -rad; dz <= rad; dz++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          if (this.get(x + dx, y + h - 3 + dy, z + dz) === BlockId.Air) {
            this.set(x + dx, y + h - 3 + dy, z + dz, BlockId.PineLeaves);
          }
        }
      }
    }
  }

  private generate() {
    const townY = 7;

    // 1. Base terrain with natural coastline perimeter & northern ore mountain
    for (let z = 0; z < WORLD_SIZE; z++) {
      for (let x = 0; x < WORLD_SIZE; x++) {
        const dx = x - 64;
        const dz = z - 70;
        const distTown = Math.hypot(dx, dz);
        const edgeDist = Math.min(x, z, WORLD_SIZE - 1 - x, WORLD_SIZE - 1 - z);

        let h = Math.round(5 + fbm(x, z) * 7);

        // Flatten settlement basin smoothly
        if (x >= 34 && x <= 96 && z >= 40 && z <= 104) {
          h = townY;
        } else if (distTown < 44) {
          const blend = Math.max(0, Math.min(1, (distTown - 30) / 14));
          h = Math.round(townY * (1 - blend) + h * blend);
        }

        // Northern Ore Mountain (Quarry biome)
        const mDist = Math.hypot((x - 64) * 0.72, z - 20);
        if (mDist < 24) {
          const peak = Math.pow(1 - mDist / 24, 1.35) * 18;
          h = Math.max(h, Math.round(townY + peak));
        }

        // Natural coastal slope at outer boundary
        if (edgeDist < 10) {
          const t = edgeDist / 10;
          h = Math.round(2 + (h - 2) * t);
        }

        const isDesert = x > 98 && z > 36 && z < 102;
        const isMountain = h >= 14;
        const isSnow = h >= 21;

        for (let y = 0; y <= h && y < WORLD_HEIGHT; y++) {
          let b = BlockId.Stone;
          if (y === h) {
            if (y <= WATER_LEVEL) b = BlockId.Sand;
            else if (isSnow) b = BlockId.SnowCap;
            else if (isMountain) b = BlockId.Stone;
            else if (isDesert) b = BlockId.Sand;
            else b = BlockId.Grass;
          } else if (y >= h - 2) {
            b = isDesert || y <= WATER_LEVEL + 1 ? BlockId.Sand : isMountain ? BlockId.Stone : BlockId.Dirt;
          } else {
            // Embed veins of Coal, Iron, Gold, Diamond
            const r = hash2(x * 3 + y, z * 5 - y);
            if (y <= 5 && r > 0.965) b = BlockId.DiamondOre;
            else if (y <= 11 && r > 0.945) b = BlockId.GoldOre;
            else if (r > 0.91) b = BlockId.IronOre;
            else if (r > 0.86) b = BlockId.CoalOre;
            else b = BlockId.Stone;
          }
          this.set(x, y, z, b);
        }

        // Exposed quarry cliffside ore veins on the northern mountain
        if (mDist < 18 && mDist > 6 && h > townY + 3) {
          const or = hash2(x + 19, z + 37);
          if (or > 0.82) this.set(x, h, z, BlockId.IronOre);
          else if (or > 0.72) this.set(x, h, z, BlockId.CoalOre);
          else if (or > 0.68 && h >= 12) this.set(x, h, z, BlockId.GoldOre);
          else if (or > 0.66 && h >= 15) this.set(x, h, z, BlockId.DiamondOre);
        }

        // Fill water up to WATER_LEVEL
        for (let y = h + 1; y <= WATER_LEVEL; y++) {
          this.set(x, y, z, BlockId.Water);
        }
      }
    }

    // 2. Town roads & cobblestone plaza
    this.fillBox(58, townY, 58, 70, townY, 70, BlockId.Cobble);
    // North-south boulevard
    this.fillBox(62, townY, 44, 66, townY, 96, BlockId.RoadStone);
    // East-west main avenues
    this.fillBox(42, townY, 56, 86, townY, 59, BlockId.RoadStone);
    this.fillBox(42, townY, 80, 86, townY, 83, BlockId.RoadStone);

    // 3. Base Core Plaza (Markas Utama) at center (64, 64)
    this.fillBox(61, townY, 61, 67, townY, 67, BlockId.Cobble);
    this.fillBox(63, townY + 1, 63, 65, townY + 1, 65, BlockId.Stone);
    this.set(BASE_CORE_POS.x, BASE_CORE_POS.y, BASE_CORE_POS.z, BlockId.CoreBlock);
    // Corner starter low parapet walls around base core (leaving 4 entrance gaps)
    const corners = [
      [58, 58], [59, 58], [58, 59],
      [70, 58], [69, 58], [70, 59],
      [58, 70], [59, 70], [58, 69],
      [70, 70], [69, 70], [70, 69],
    ];
    for (const [cx, cz] of corners) {
      this.set(cx, townY + 1, cz, BlockId.Cobble);
      this.set(cx, townY + 2, cz, BlockId.Cobble);
    }
    this.placeLamp(58, townY + 1, 58);
    this.placeLamp(70, townY + 1, 58);
    this.placeLamp(58, townY + 1, 70);
    this.placeLamp(70, townY + 1, 70);

    // 4. KANTOR (Modern 2-Story Office Building) at x=44..54, z=44..54
    this.buildOffice(44, townY, 44);

    // 5. RUMAH SAKIT (Hospital) at x=73..84, z=44..54
    this.buildHospital(73, townY, 44);

    // 6. GUDANG LOGISTIK (Logistics Warehouse) at x=41..53, z=66..77
    this.buildWarehouse(41, townY, 66);

    // 7. PERTANIAN (Farm) at x=72..86, z=67..79
    this.buildFarm(72, townY, 67);

    // 8. PETERNAKAN MODERN (Modern Ranch) at x=72..92, z=86..99
    this.buildRanch(72, townY, 86);

    // 9. KOLAM IKAN (Fish Pond) at x=39..55, z=85..99
    this.buildFishPond(39, townY, 85);

    // 10. PASAR WARGA & RUMAH PENDUDUK (Market stalls & Villager homes)
    this.buildMarketAndHouses(townY);

    // Street lanterns along main avenues
    this.placeLamp(61, townY + 1, 55);
    this.placeLamp(67, townY + 1, 55);
    this.placeLamp(61, townY + 1, 79);
    this.placeLamp(67, townY + 1, 79);
    this.placeLamp(48, townY + 1, 55);
    this.placeLamp(80, townY + 1, 55);
    this.placeLamp(55, townY + 1, 84);
    this.placeLamp(72, townY + 1, 84);

    // 11. Scatter Forest trees outside the town
    for (let z = 12; z < WORLD_SIZE - 12; z += 4) {
      for (let x = 12; x < WORLD_SIZE - 12; x += 4) {
        if (x > 33 && x < 97 && z > 39 && z < 104) continue; // keep town clear
        if (Math.hypot(x - 64, z - 20) < 18) continue; // keep quarry mountain clear
        if (x > 98 && z > 36 && z < 102) continue; // desert
        const r = hash2(x * 7, z * 11);
        if (r > 0.72) {
          const tx = x + Math.floor(hash2(x, z) * 2);
          const tz = z + Math.floor(hash2(z, x) * 2);
          const gy = this.getGroundHeight(tx, tz);
          if (this.get(tx, gy, tz) === BlockId.Grass && gy > WATER_LEVEL) {
            if (z < 46) this.placePineTree(tx, gy + 1, tz);
            else this.placeOakTree(tx, gy + 1, tz, r > 0.88);
          }
        }
      }
    }

    // Small welcoming oak trees around park edges
    this.placeOakTree(57, townY + 1, 45);
    this.placeOakTree(71, townY + 1, 42);
    this.placeOakTree(36, townY + 1, 63);
    this.placeOakTree(90, townY + 1, 63);
  }

  private buildOffice(x0: number, y0: number, z0: number) {
    const x1 = x0 + 10;
    const z1 = z0 + 10;
    // Foundation
    this.fillBox(x0, y0, z0, x1, y0, z1, BlockId.Cobble);
    // Floor 1 & 2 hollow walls
    this.fillBox(x0, y0 + 1, z0, x1, y0 + 8, z1, BlockId.OfficeWall);
    this.fillBox(x0 + 1, y0 + 1, z0 + 1, x1 - 1, y0 + 3, z1 - 1, BlockId.Air);
    this.fillBox(x0 + 1, y0 + 5, z0 + 1, x1 - 1, y0 + 7, z1 - 1, BlockId.Air);
    // Glass curtain windows
    for (let x = x0 + 2; x <= x1 - 2; x++) {
      if (x === x0 + 5) continue;
      this.set(x, y0 + 2, z1, BlockId.Glass);
      this.set(x, y0 + 3, z1, BlockId.Glass);
      this.set(x, y0 + 6, z1, BlockId.Glass);
      this.set(x, y0 + 7, z1, BlockId.Glass);
      this.set(x, y0 + 2, z0, BlockId.Glass);
      this.set(x, y0 + 6, z0, BlockId.Glass);
    }
    for (let z = z0 + 2; z <= z1 - 2; z++) {
      this.set(x0, y0 + 2, z, BlockId.Glass);
      this.set(x1, y0 + 2, z, BlockId.Glass);
      this.set(x0, y0 + 6, z, BlockId.Glass);
      this.set(x1, y0 + 6, z, BlockId.Glass);
    }
    // Roof trim
    this.fillBox(x0, y0 + 8, z0, x1, y0 + 8, z1, BlockId.RoofSlate);
    this.set(x0 + 5, y0 + 9, z0 + 5, BlockId.Lamp);
    // Doorway facing south
    this.fillBox(x0 + 4, y0 + 1, z1, x0 + 6, y0 + 3, z1, BlockId.Air);
    // Interior desks & ceiling lamp
    this.fillBox(x0 + 2, y0 + 1, z0 + 2, x0 + 4, y0 + 1, z0 + 2, BlockId.OakPlank);
    this.fillBox(x1 - 4, y0 + 1, z0 + 2, x1 - 2, y0 + 1, z0 + 2, BlockId.OakPlank);
    this.set(x0 + 5, y0 + 3, z0 + 5, BlockId.Lamp);
    this.lampPositions.push({ x: x0 + 5.5, y: y0 + 3.5, z: z0 + 5.5 });
    // Sign canopy above entrance
    this.fillBox(x0 + 3, y0 + 4, z1 + 1, x0 + 7, y0 + 4, z1 + 1, BlockId.RoofSlate);
  }

  private buildHospital(x0: number, y0: number, z0: number) {
    const x1 = x0 + 11;
    const z1 = z0 + 10;
    this.fillBox(x0, y0, z0, x1, y0, z1, BlockId.HospitalTile);
    this.fillBox(x0, y0 + 1, z0, x1, y0 + 5, z1, BlockId.HospitalTile);
    this.fillBox(x0 + 1, y0 + 1, z0 + 1, x1 - 1, y0 + 4, z1 - 1, BlockId.Air);
    // Doorway south
    this.fillBox(x0 + 4, y0 + 1, z1, x0 + 6, y0 + 3, z1, BlockId.Air);
    // Red cross emblem block on facade & roof
    this.set(x0 + 5, y0 + 4, z1, BlockId.HospitalCross);
    this.set(x0 + 6, y0 + 4, z1, BlockId.HospitalCross);
    // Roof cross
    this.fillBox(x0 + 5, y0 + 5, z0 + 2, x0 + 6, y0 + 5, z0 + 8, BlockId.HospitalCross);
    this.fillBox(x0 + 2, y0 + 5, z0 + 4, x0 + 9, y0 + 5, z0 + 6, BlockId.HospitalCross);
    // Windows
    this.fillBox(x0 + 2, y0 + 2, z1, x0 + 3, y0 + 3, z1, BlockId.Glass);
    this.fillBox(x0 + 8, y0 + 2, z1, x0 + 9, y0 + 3, z1, BlockId.Glass);
    // Interior medical beds
    this.fillBox(x0 + 2, y0 + 1, z0 + 2, x0 + 2, y0 + 1, z0 + 3, BlockId.BedRed);
    this.fillBox(x0 + 5, y0 + 1, z0 + 2, x0 + 5, y0 + 1, z0 + 3, BlockId.BedRed);
    this.fillBox(x0 + 8, y0 + 1, z0 + 2, x0 + 8, y0 + 1, z0 + 3, BlockId.BedRed);
    // Interior light
    this.set(x0 + 5, y0 + 4, z0 + 5, BlockId.Lamp);
    this.lampPositions.push({ x: x0 + 5.5, y: y0 + 4.5, z: z0 + 5.5 });
  }

  private buildWarehouse(x0: number, y0: number, z0: number) {
    const x1 = x0 + 12;
    const z1 = z0 + 10;
    this.fillBox(x0, y0, z0, x1, y0, z1, BlockId.Cobble);
    this.fillBox(x0, y0 + 1, z0, x1, y0 + 5, z1, BlockId.WarehouseMetal);
    this.fillBox(x0 + 1, y0 + 1, z0 + 1, x1 - 1, y0 + 4, z1 - 1, BlockId.Air);
    // Large east-facing loading bay door
    this.fillBox(x1, y0 + 1, z0 + 3, x1, y0 + 3, z0 + 7, BlockId.Air);
    // Industrial crates & interactive chests inside
    this.fillBox(x0 + 2, y0 + 1, z0 + 2, x0 + 3, y0 + 2, z0 + 3, BlockId.Crate);
    this.set(x0 + 2, y0 + 3, z0 + 2, BlockId.Crate);
    this.fillBox(x0 + 2, y0 + 1, z1 - 3, x0 + 4, y0 + 1, z1 - 2, BlockId.Crate);
    this.set(x0 + 6, y0 + 1, z0 + 2, BlockId.Chest);
    this.set(x0 + 7, y0 + 1, z0 + 2, BlockId.Chest);
    this.set(x0 + 8, y0 + 1, z0 + 2, BlockId.Chest);
    // Skylight roof stripe & lamp
    this.fillBox(x0 + 4, y0 + 5, z0 + 4, x0 + 8, y0 + 5, z0 + 6, BlockId.Glass);
    this.set(x0 + 6, y0 + 4, z0 + 5, BlockId.Lamp);
    this.lampPositions.push({ x: x0 + 6.5, y: y0 + 4.5, z: z0 + 5.5 });
  }

  private buildFarm(x0: number, y0: number, z0: number) {
    const x1 = x0 + 14;
    const z1 = z0 + 12;
    // Outer fence perimeter
    for (let x = x0; x <= x1; x++) {
      this.set(x, y0 + 1, z0, BlockId.Fence);
      this.set(x, y0 + 1, z1, BlockId.Fence);
    }
    for (let z = z0; z <= z1; z++) {
      this.set(x0, y0 + 1, z, BlockId.Fence);
      this.set(x1, y0 + 1, z, BlockId.Fence);
    }
    // Gate facing west
    this.fillBox(x0, y0 + 1, z0 + 5, x0, y0 + 1, z0 + 7, BlockId.Air);
    // Irrigated farmland plots & crops
    for (let z = z0 + 2; z <= z1 - 2; z++) {
      for (let x = x0 + 2; x <= x1 - 2; x++) {
        if (x === x0 + 7) {
          this.set(x, y0, z, BlockId.Water);
          continue;
        }
        this.set(x, y0, z, BlockId.Farmland);
        const crop = x < x0 + 7 ? BlockId.Wheat : BlockId.Carrot;
        this.set(x, y0 + 1, z, crop);
        this.cropPositions.push({ x, y: y0 + 1, z, type: crop });
      }
    }
    // Hay bale stack
    this.fillBox(x1 - 2, y0 + 1, z0 + 1, x1 - 1, y0 + 1, z0 + 1, BlockId.Hay);
    this.placeLamp(x0 + 7, y0 + 1, z0 + 1);
  }

  private buildRanch(x0: number, y0: number, z0: number) {
    const x1 = x0 + 18;
    const z1 = z0 + 12;
    // Clean fenced pasture
    for (let x = x0; x <= x1; x++) {
      this.set(x, y0 + 1, z0, BlockId.Fence);
      this.set(x, y0 + 1, z1, BlockId.Fence);
    }
    for (let z = z0; z <= z1; z++) {
      this.set(x0, y0 + 1, z, BlockId.Fence);
      this.set(x1, y0 + 1, z, BlockId.Fence);
    }
    // Gate facing north
    this.fillBox(x0 + 8, y0 + 1, z0, x0 + 10, y0 + 1, z0, BlockId.Air);
    // Modern red-roof barn shelter on east side
    const bx0 = x1 - 7;
    const bx1 = x1 - 1;
    const bz0 = z0 + 2;
    const bz1 = z0 + 8;
    this.fillBox(bx0, y0, bz0, bx1, y0, bz1, BlockId.OakPlank);
    this.fillBox(bx0, y0 + 1, bz0, bx1, y0 + 3, bz0, BlockId.Brick);
    this.fillBox(bx0, y0 + 1, bz1, bx1, y0 + 3, bz1, BlockId.Brick);
    this.fillBox(bx1, y0 + 1, bz0, bx1, y0 + 3, bz1, BlockId.Brick);
    this.fillBox(bx0 - 1, y0 + 4, bz0 - 1, bx1 + 1, y0 + 4, bz1 + 1, BlockId.RoofRed);
    this.fillBox(bx0 + 1, y0 + 5, bz0, bx1 - 1, y0 + 5, bz1, BlockId.RoofRed);
    // Water trough & hay bales
    this.fillBox(x0 + 2, y0, z0 + 2, x0 + 4, y0, z0 + 3, BlockId.Water);
    this.fillBox(x0 + 2, y0 + 1, z1 - 2, x0 + 3, y0 + 2, z1 - 2, BlockId.Hay);
    this.placeLamp(x0 + 1, y0 + 1, z0 + 1);
  }

  private buildFishPond(x0: number, y0: number, z0: number) {
    const x1 = x0 + 15;
    const z1 = z0 + 13;
    // Excavate 3 blocks deep basin
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        const edge = x === x0 || x === x1 || z === z0 || z === z1;
        if (edge) {
          this.set(x, y0, z, BlockId.Cobble);
        } else {
          this.set(x, y0 - 2, z, BlockId.Sand);
          this.set(x, y0 - 1, z, BlockId.Water);
          this.set(x, y0, z, BlockId.Water);
        }
      }
    }
    // Wooden pier extending into pond from north edge
    this.fillBox(x0 + 6, y0 + 1, z0, x0 + 8, y0 + 1, z0 + 6, BlockId.OakPlank);
    this.set(x0 + 6, y0, z0 + 6, BlockId.OakLog);
    this.set(x0 + 8, y0, z0 + 6, BlockId.OakLog);
    this.set(x0 + 6, y0 + 2, z0 + 6, BlockId.Fence);
    this.set(x0 + 8, y0 + 2, z0 + 6, BlockId.Fence);
    this.placeLamp(x0 + 6, y0 + 1, z0 + 1);
    this.placeLamp(x0 + 8, y0 + 1, z0 + 1);
  }

  private buildMarketAndHouses(townY: number) {
    // Market stall 1 (Pandai Besi Bang Raka)
    const sx = 59;
    const sz = 48;
    this.fillBox(sx, townY + 1, sz, sx + 4, townY + 1, sz, BlockId.OakPlank);
    this.fillBox(sx, townY + 1, sz + 2, sx, townY + 3, sz + 2, BlockId.Fence);
    this.fillBox(sx + 4, townY + 1, sz + 2, sx + 4, townY + 3, sz + 2, BlockId.Fence);
    this.fillBox(sx, townY + 3, sz, sx + 4, townY + 3, sz + 2, BlockId.AwningRed);

    // Market stall 2 (Blue awning)
    const s2x = 65;
    const s2z = 48;
    this.fillBox(s2x, townY + 1, s2z, s2x + 4, townY + 1, s2z, BlockId.OakPlank);
    this.fillBox(s2x, townY + 1, s2z + 2, s2x, townY + 3, s2z + 2, BlockId.Fence);
    this.fillBox(s2x + 4, townY + 1, s2z + 2, s2x + 4, townY + 3, s2z + 2, BlockId.Fence);
    this.fillBox(s2x, townY + 3, s2z, s2x + 4, townY + 3, s2z + 2, BlockId.AwningBlue);

    // Cozy villager cottage 1 (west)
    this.buildCottage(34, townY, 48);
    // Cozy villager cottage 2 (east)
    this.buildCottage(88, townY, 48);
  }

  private buildCottage(x0: number, y0: number, z0: number) {
    const x1 = x0 + 6;
    const z1 = z0 + 6;
    this.fillBox(x0, y0, z0, x1, y0, z1, BlockId.Cobble);
    this.fillBox(x0, y0 + 1, z0, x1, y0 + 3, z1, BlockId.OakPlank);
    this.fillBox(x0 + 1, y0 + 1, z0 + 1, x1 - 1, y0 + 3, z1 - 1, BlockId.Air);
    this.fillBox(x0 + 3, y0 + 1, z1, x0 + 3, y0 + 2, z1, BlockId.Air);
    this.set(x0 + 1, y0 + 2, z1, BlockId.Glass);
    this.set(x1 - 1, y0 + 2, z1, BlockId.Glass);
    this.fillBox(x0 - 1, y0 + 4, z0 - 1, x1 + 1, y0 + 4, z1 + 1, BlockId.RoofRed);
    this.fillBox(x0 + 1, y0 + 5, z0 + 1, x1 - 1, y0 + 5, z1 - 1, BlockId.RoofRed);
    this.set(x0 + 3, y0 + 3, z0 + 3, BlockId.Lamp);
  }
}
