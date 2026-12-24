import * as THREE from 'three';
import {
  BlockId,
  CHUNK_SIZE,
  WORLD_HEIGHT,
  WORLD_SIZE,
  isTransparentBlock,
} from '../../shared/types.ts';
import { Tile, getBlockTile } from './textures.ts';
import { VoxelWorld } from './world.ts';

interface FaceDef {
  dir: [number, number, number];
  face: 'top' | 'bottom' | 'side';
  shade: number;
  corners: Array<[number, number, number, number, number]>; // x,y,z, u,v
}

// CCW winding outward faces
const FACES: FaceDef[] = [
  // +Y top
  {
    dir: [0, 1, 0],
    face: 'top',
    shade: 1.0,
    corners: [
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0],
      [1, 1, 0, 1, 1],
      [0, 1, 0, 0, 1],
    ],
  },
  // -Y bottom
  {
    dir: [0, -1, 0],
    face: 'bottom',
    shade: 0.56,
    corners: [
      [0, 0, 0, 0, 0],
      [1, 0, 0, 1, 0],
      [1, 0, 1, 1, 1],
      [0, 0, 1, 0, 1],
    ],
  },
  // +X east
  {
    dir: [1, 0, 0],
    face: 'side',
    shade: 0.84,
    corners: [
      [1, 0, 1, 0, 0],
      [1, 0, 0, 1, 0],
      [1, 1, 0, 1, 1],
      [1, 1, 1, 0, 1],
    ],
  },
  // -X west
  {
    dir: [-1, 0, 0],
    face: 'side',
    shade: 0.78,
    corners: [
      [0, 0, 0, 0, 0],
      [0, 0, 1, 1, 0],
      [0, 1, 1, 1, 1],
      [0, 1, 0, 0, 1],
    ],
  },
  // +Z south
  {
    dir: [0, 0, 1],
    face: 'side',
    shade: 0.9,
    corners: [
      [0, 0, 1, 0, 0],
      [1, 0, 1, 1, 0],
      [1, 1, 1, 1, 1],
      [0, 1, 1, 0, 1],
    ],
  },
  // -Z north
  {
    dir: [0, 0, -1],
    face: 'side',
    shade: 0.74,
    corners: [
      [1, 0, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 1, 0, 1, 1],
      [1, 1, 0, 0, 1],
    ],
  },
];

interface MeshBuffers {
  pos: number[];
  norm: number[];
  uv: number[];
  col: number[];
  idx: number[];
}

function makeBuffers(): MeshBuffers {
  return { pos: [], norm: [], uv: [], col: [], idx: [] };
}

function toGeometry(b: MeshBuffers): THREE.BufferGeometry | null {
  if (b.pos.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

export class ChunkMesher {
  private world: VoxelWorld;
  private getUV: (tile: Tile) => { u0: number; v0: number; u1: number; v1: number };
  private opaqueMat: THREE.MeshLambertMaterial;
  private waterMat: THREE.MeshLambertMaterial;
  private cutoutMat: THREE.MeshLambertMaterial;
  private chunks = new Map<string, THREE.Group>();
  public readonly group = new THREE.Group();

  constructor(
    world: VoxelWorld,
    atlas: THREE.CanvasTexture,
    getUV: (tile: Tile) => { u0: number; v0: number; u1: number; v1: number },
  ) {
    this.world = world;
    this.getUV = getUV;

    this.opaqueMat = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
    });

    this.cutoutMat = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });

    this.waterMat = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
  }

  public chunkKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  public buildAll() {
    const count = Math.ceil(WORLD_SIZE / CHUNK_SIZE);
    for (let cz = 0; cz < count; cz++) {
      for (let cx = 0; cx < count; cx++) {
        this.rebuildChunk(cx, cz);
      }
    }
  }

  public rebuildAtBlock(x: number, z: number) {
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    this.rebuildChunk(cx, cz);
    const lx = x - cx * CHUNK_SIZE;
    const lz = z - cz * CHUNK_SIZE;
    if (lx === 0 && cx > 0) this.rebuildChunk(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1 && (cx + 1) * CHUNK_SIZE < WORLD_SIZE) this.rebuildChunk(cx + 1, cz);
    if (lz === 0 && cz > 0) this.rebuildChunk(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1 && (cz + 1) * CHUNK_SIZE < WORLD_SIZE) this.rebuildChunk(cx, cz + 1);
  }

  private vertexAO(wx: number, wy: number, wz: number, nx: number, ny: number, nz: number, dx: number, dy: number, dz: number): number {
    // Simple 3-neighbor ambient occlusion check in the plane of the face
    let s1 = 0;
    let s2 = 0;
    let c = 0;
    const sx = dx === 0 ? -1 : 1;
    const sy = dy === 0 ? -1 : 1;
    const sz = dz === 0 ? -1 : 1;
    const occludes = (id: BlockId) => !isTransparentBlock(id) && id !== BlockId.Air;

    if (ny !== 0) {
      s1 = occludes(this.world.get(wx + sx, wy + ny, wz)) ? 1 : 0;
      s2 = occludes(this.world.get(wx, wy + ny, wz + sz)) ? 1 : 0;
      c = occludes(this.world.get(wx + sx, wy + ny, wz + sz)) ? 1 : 0;
    } else if (nx !== 0) {
      s1 = occludes(this.world.get(wx + nx, wy + sy, wz)) ? 1 : 0;
      s2 = occludes(this.world.get(wx + nx, wy, wz + sz)) ? 1 : 0;
      c = occludes(this.world.get(wx + nx, wy + sy, wz + sz)) ? 1 : 0;
    } else {
      s1 = occludes(this.world.get(wx + sx, wy, wz + nz)) ? 1 : 0;
      s2 = occludes(this.world.get(wx, wy + sy, wz + nz)) ? 1 : 0;
      c = occludes(this.world.get(wx + sx, wy + sy, wz + nz)) ? 1 : 0;
    }
    if (s1 && s2) return 0.62;
    return 1.0 - (s1 + s2 + c) * 0.11;
  }

  public rebuildChunk(cx: number, cz: number) {
    const key = this.chunkKey(cx, cz);
    const existing = this.chunks.get(key);
    if (existing) {
      existing.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          (o as THREE.Mesh).geometry.dispose();
        }
      });
      this.group.remove(existing);
    }

    const opaque = makeBuffers();
    const cutout = makeBuffers();
    const water = makeBuffers();

    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    const pushCross = (buf: MeshBuffers, x: number, y: number, z: number, tile: Tile, h = 0.9) => {
      const { u0, v0, u1, v1 } = this.getUV(tile);
      const base = buf.pos.length / 3;
      const quads = [
        [
          [x + 0.15, y, z + 0.15, u0, v0],
          [x + 0.85, y, z + 0.85, u1, v0],
          [x + 0.85, y + h, z + 0.85, u1, v1],
          [x + 0.15, y + h, z + 0.15, u0, v1],
        ],
        [
          [x + 0.85, y, z + 0.15, u0, v0],
          [x + 0.15, y, z + 0.85, u1, v0],
          [x + 0.15, y + h, z + 0.85, u1, v1],
          [x + 0.85, y + h, z + 0.15, u0, v1],
        ],
      ];
      quads.forEach((q, qi) => {
        const b = base + qi * 4;
        for (const [px, py, pz, u, v] of q) {
          buf.pos.push(px, py, pz);
          buf.norm.push(0, 1, 0);
          buf.uv.push(u, v);
          buf.col.push(0.95, 0.95, 0.95);
        }
        buf.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      });
    };

    const pushMiniBox = (buf: MeshBuffers, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, tile: Tile) => {
      const { u0, v0, u1, v1 } = this.getUV(tile);
      for (const f of FACES) {
        const base = buf.pos.length / 3;
        for (const [dx, dy, dz, u, v] of f.corners) {
          buf.pos.push(dx ? x1 : x0, dy ? y1 : y0, dz ? z1 : z0);
          buf.norm.push(f.dir[0], f.dir[1], f.dir[2]);
          buf.uv.push(u ? u1 : u0, v ? v1 : v0);
          buf.col.push(f.shade, f.shade, f.shade);
        }
        buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    };

    for (let y = 0; y < WORLD_HEIGHT; y++) {
      for (let z = startZ; z < startZ + CHUNK_SIZE && z < WORLD_SIZE; z++) {
        for (let x = startX; x < startX + CHUNK_SIZE && x < WORLD_SIZE; x++) {
          const id = this.world.get(x, y, z);
          if (id === BlockId.Air) continue;

          if (id === BlockId.Wheat || id === BlockId.Carrot) {
            pushCross(cutout, x, y, z, getBlockTile(id, 'side'), id === BlockId.Wheat ? 0.88 : 0.65);
            continue;
          }
          if (id === BlockId.Torch) {
            pushMiniBox(opaque, x + 0.43, y, z + 0.43, x + 0.57, y + 0.68, z + 0.57, Tile.Torch);
            continue;
          }
          if (id === BlockId.Fence) {
            // Post + rails
            pushMiniBox(opaque, x + 0.37, y, z + 0.37, x + 0.63, y + 1.0, z + 0.63, Tile.Fence);
            if (this.world.get(x + 1, y, z) === BlockId.Fence) {
              pushMiniBox(opaque, x + 0.63, y + 0.68, z + 0.44, x + 1.0, y + 0.82, z + 0.56, Tile.Fence);
              pushMiniBox(opaque, x + 0.63, y + 0.28, z + 0.44, x + 1.0, y + 0.42, z + 0.56, Tile.Fence);
            }
            if (this.world.get(x - 1, y, z) === BlockId.Fence) {
              pushMiniBox(opaque, x, y + 0.68, z + 0.44, x + 0.37, y + 0.82, z + 0.56, Tile.Fence);
              pushMiniBox(opaque, x, y + 0.28, z + 0.44, x + 0.37, y + 0.42, z + 0.56, Tile.Fence);
            }
            if (this.world.get(x, y, z + 1) === BlockId.Fence) {
              pushMiniBox(opaque, x + 0.44, y + 0.68, z + 0.63, x + 0.56, y + 0.82, z + 1.0, Tile.Fence);
              pushMiniBox(opaque, x + 0.44, y + 0.28, z + 0.63, x + 0.56, y + 0.42, z + 1.0, Tile.Fence);
            }
            if (this.world.get(x, y, z - 1) === BlockId.Fence) {
              pushMiniBox(opaque, x + 0.44, y + 0.68, z, x + 0.56, y + 0.82, z + 0.37, Tile.Fence);
              pushMiniBox(opaque, x + 0.44, y + 0.28, z, x + 0.56, y + 0.42, z + 0.37, Tile.Fence);
            }
            continue;
          }

          const isWater = id === BlockId.Water;
          const isCutout = id === BlockId.Leaves || id === BlockId.PineLeaves || id === BlockId.Glass;
          const target = isWater ? water : isCutout ? cutout : opaque;

          for (const f of FACES) {
            const nx = x + f.dir[0];
            const ny = y + f.dir[1];
            const nz = z + f.dir[2];
            const nb = this.world.get(nx, ny, nz);

            if (isWater) {
              if (nb === BlockId.Water || !isTransparentBlock(nb)) continue;
            } else if (id === BlockId.Glass) {
              if (nb === BlockId.Glass || !isTransparentBlock(nb)) continue;
            } else if (id === BlockId.Leaves || id === BlockId.PineLeaves) {
              if (nb === id) continue;
            } else {
              if (!isTransparentBlock(nb)) continue;
            }

            const tile = getBlockTile(id, f.face);
            const { u0, v0, u1, v1 } = this.getUV(tile);
            const base = target.pos.length / 3;
            const topDrop = isWater && f.dir[1] === 1 ? 0.86 : 1.0;

            const aos: number[] = [];
            for (const [dx, dy, dz, u, v] of f.corners) {
              target.pos.push(x + dx, y + (dy === 1 ? topDrop : dy), z + dz);
              target.norm.push(f.dir[0], f.dir[1], f.dir[2]);
              target.uv.push(u ? u1 : u0, v ? v1 : v0);
              const ao = isWater || isCutout || id === BlockId.Lamp || id === BlockId.CoreBlock
                ? 1.0
                : this.vertexAO(x, y, z, f.dir[0], f.dir[1], f.dir[2], dx, dy, dz);
              const brightness = f.shade * ao;
              aos.push(ao);
              target.col.push(brightness, brightness, brightness);
            }
            // Flip quad diagonal based on AO to prevent interpolation artifacts
            if (aos[0] + aos[2] > aos[1] + aos[3]) {
              target.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            } else {
              target.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
            }
          }
        }
      }
    }

    const chunkGroup = new THREE.Group();
    const og = toGeometry(opaque);
    if (og) {
      const m = new THREE.Mesh(og, this.opaqueMat);
      m.receiveShadow = true;
      m.castShadow = true;
      chunkGroup.add(m);
    }
    const cg = toGeometry(cutout);
    if (cg) {
      const m = new THREE.Mesh(cg, this.cutoutMat);
      m.receiveShadow = true;
      chunkGroup.add(m);
    }
    const wg = toGeometry(water);
    if (wg) {
      const m = new THREE.Mesh(wg, this.waterMat);
      m.renderOrder = 2;
      chunkGroup.add(m);
    }

    this.chunks.set(key, chunkGroup);
    this.group.add(chunkGroup);
  }

  public dispose() {
    for (const cg of this.chunks.values()) {
      cg.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
      });
    }
    this.chunks.clear();
    this.opaqueMat.dispose();
    this.cutoutMat.dispose();
    this.waterMat.dispose();
  }
}
