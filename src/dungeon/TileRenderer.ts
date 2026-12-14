import * as THREE from 'three';
import { Grid, Tile } from './Grid';
import type { Room } from './Generator';
import { tex, grassBlockMaterials, type TexKind } from '../core/Textures';

const COLORS = {
  floorA: 0x8f8f8a,
  wall: 0x7c7e8c, wallTop: 0x5f8f3e, wallTopLow: 0x6a9a48,
  cracked: 0xa07e64, crackedDark: 0x7a5a44,
  platform: 0xc4ae80, platformTop: 0xd8c490,
  door: 0xa07a48, doorBar: 0x44444e,
  bridge: 0xb08858,
  depth: 0x4a4c5c,
  grass: 0x6a9448,
  warn: 0xd04030,
};

const ROOM_TINT: Record<string, number> = {
  start: 0x9c9c94, combat: 0x9a9088, puzzle: 0x8c9aa2, treasure: 0xb4a47c, shop: 0x8ea48c, boss: 0x8a7e84,
};

function hash(x: number, z: number, k = 0) {
  let h = (x * 374761393 + z * 668265263 + k * 1442695040) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 부드러운 값 잡음 (풀밭 얼룩용) */
export function blobNoise(x: number, z: number, cell = 3, k = 9) {
  const gx = Math.floor(x / cell), gz = Math.floor(z / cell);
  const fx = x / cell - gx, fz = z / cell - gz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(gx, gz, k), b = hash(gx + 1, gz, k), c = hash(gx, gz + 1, k), d = hash(gx + 1, gz + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

type Kind = TexKind | 'grass';
const KINDS: Kind[] = ['stone', 'brick', 'moss', 'plank', 'plain', 'cracked', 'dirt', 'rock', 'grass', 'leaves'];

/** 바닥/벽/단을 텍스처 종류별 InstancedMesh로 그린다. 격자가 바뀌면 다시 만든다. */
export class TileRenderer {
  meshes: THREE.InstancedMesh[] = [];
  private builtVersion = -1;
  private geo = new THREE.BoxGeometry(1, 1, 1);
  private mats = new Map<Kind, THREE.Material | THREE.Material[]>();
  private abyss: THREE.Mesh;

  constructor(private scene: THREE.Scene, private grid: Grid, private rooms: Room[]) {
    for (const k of KINDS) this.mats.set(k, k === 'grass' ? grassBlockMaterials() : new THREE.MeshLambertMaterial({ map: tex(k) }));
    // 맵 아래 깊은 공허: 구멍·맵 바깥으로 보이는 바닥
    const pg = new THREE.PlaneGeometry(grid.w + 80, grid.h + 80);
    pg.rotateX(-Math.PI / 2);
    this.abyss = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x0a1418 }));
    this.abyss.position.set(grid.w / 2, -5, grid.h / 2);
    scene.add(this.abyss);
  }

  private lowWall(x: number, z: number) {
    // 카메라(+x,+z 쪽)를 향한 벽은 낮게 그려서 캐릭터를 가리지 않게 한다.
    const g = this.grid;
    const walk = (t: Tile) => t !== Tile.WALL && t !== Tile.VOID && t !== Tile.ICE && t !== Tile.DOOR;
    return walk(g.get(x - 1, z)) || walk(g.get(x, z - 1)) || walk(g.get(x - 1, z - 1));
  }

  update() {
    if (this.grid.version === this.builtVersion) return;
    this.builtVersion = this.grid.version;
    const g = this.grid;
    const buf = new Map<Kind, { m: number[]; c: number[] }>();
    for (const k of KINDS) buf.set(k, { m: [], c: [] });
    let kind: Kind = 'stone';
    const add = (x: number, y: number, z: number, sy: number, color: number, vary = 0.08, sxz = 1) => {
      const b = buf.get(kind)!;
      b.m.push(x, y, z, sxz, sy, sxz);
      const c = new THREE.Color(color);
      const k = 1 - vary + hash(x, z, Math.round(y * 10)) * vary * 2;
      b.c.push(c.r * k, c.g * k, c.b * k);
    };
    for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
      const i = g.idx(x, z);
      const t = g.tiles[i] as Tile;
      if (t === Tile.VOID) continue;
      const rid = g.roomId[i];
      const tint = rid >= 0 ? ROOM_TINT[this.rooms[rid].type] : COLORS.floorA;
      const floorCol = tint;
      kind = 'stone';
      const nearHole = () => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
        const tt = g.get(x + dx, z + dz);
        return tt === Tile.PIT || tt === Tile.ABYSS || tt === Tile.LIQUID;
      });
      switch (t) {
        case Tile.FLOOR:
          {
            // 벽 옆 바닥은 어둡게 (가짜 앰비언트 오클루전)
            const wallish = (tt: Tile) => tt === Tile.WALL || tt === Tile.ICE;
            let ao = 0;
            for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wallish(g.get(x + dx, z + dz))) ao += 0.16;
            for (const [dx, dz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (wallish(g.get(x + dx, z + dz))) ao += 0.06;
            // 야외 던전 느낌: 대부분 잔디, 흙길, 군데군데 돌바닥
            const bossRoom = rid >= 0 && this.rooms[rid].type === 'boss';
            const n = blobNoise(x, z) + ao * 0.6;
            const grassy = rid >= 0 && !bossRoom && n > 0.48;
            const dirt = !grassy && !bossRoom && n > 0.22;
            const base = new THREE.Color(grassy ? 0xffffff : dirt ? 0xb08a64 : floorCol).multiplyScalar(1 - Math.min(0.32, ao));
            kind = grassy ? 'grass' : dirt ? 'dirt' : bossRoom && hash(x, z, 31) < 0.22 ? 'cracked' : 'stone';
            add(x, -0.5, z, 1, base.getHex(), grassy ? 0.05 : 0.07);
            kind = 'plain';
          }
          // 바닥 장식: 돌 부스러기, 뼈, 이끼
          if (rid >= 0 && x > 0) {
            const hv = hash(x, z, 77);
            const ox = (hash(x, z, 5) - 0.5) * 0.6, oz = (hash(x, z, 6) - 0.5) * 0.6;
            if (hv < 0.05) { add(x + ox, 0.04, z + oz, 0.08, 0x6a6e80, 0.2, 0.18); add(x + ox + 0.15, 0.03, z + oz - 0.1, 0.06, 0x7a7e90, 0.2, 0.12); }
            else if (hv < 0.075 && this.rooms[rid].type !== 'start') { add(x + ox, 0.03, z + oz, 0.06, 0xd8d0b8, 0.05, 0.1); add(x + ox + 0.12, 0.03, z + oz + 0.04, 0.06, 0xd8d0b8, 0.05, 0.1); add(x + ox + 0.24, 0.03, z + oz, 0.06, 0xd8d0b8, 0.05, 0.1); }
            else if (hv < 0.11) add(x + ox, 0.02, z + oz, 0.04, 0x4f7a48, 0.2, 0.3);
          }
          if (nearHole()) {
            // 구멍 옆 절벽: 아래로 갈수록 어두워지는 흙/돌 기둥
            kind = 'dirt';
            add(x, -1.5, z, 1, 0x6a5a4a, 0.1); add(x, -2.5, z, 1, 0x3e3a40, 0.1); add(x, -3.5, z, 1, 0x22232e, 0.05);
          }
          break;
        case Tile.LIQUID:
          // 웅덩이 바닥 (수면은 LiquidRenderer가 그린다)
          kind = 'dirt';
          add(x, -1.6, z, 1, g.liquid[i] === 1 ? 0x5a2a1a : 0x2a3a4a, 0.1);
          break;
        case Tile.WALL: {
          const mossy = blobNoise(x, z, 4, 21) > 0.35;
          if (this.lowWall(x, z)) {
            // 카메라 쪽: 낮은 잔디 턱 (캐릭터를 가리지 않게)
            kind = 'rock'; add(x, -0.5, z, 1, 0x8a8a90);
            kind = 'grass'; add(x, 0.2, z, 0.4, 0xffffff, 0.06);
          } else {
            // 안쪽: 3칸 높이 바위 절벽 + 잔디 블록
            kind = 'rock';
            for (let y = -0.5; y < 2; y++) add(x, y, z, 1, mossy && y > 1 ? 0x8a9478 : 0x8c8c94, 0.1);
            kind = mossy || hash(x, z, 3) < 0.7 ? 'grass' : 'rock'; add(x, 2.5, z, 1, kind === 'grass' ? 0xffffff : 0x9a9aa2, 0.06);
            // 절벽 위 덤불
            if (mossy && hash(x, z, 4) < 0.3) { kind = 'leaves'; const sz = 0.7 + hash(x, z, 5) * 0.3; add(x, 3 + sz / 2, z, sz, hash(x, z, 6) < 0.5 ? 0x4e8a34 : 0x3e7a2c, 0.1, sz); }
          }
          break;
        }
        case Tile.ICE: {
          // 두꺼운 얼음 벽 (불로 녹인다)
          kind = 'stone';
          add(x, -0.5, z, 1, 0x9a9a94, 0.05);
          kind = 'cracked';
          add(x, 0.75, z, 1.5, hash(x, z, 7) > 0.5 ? 0xc8f0ff : 0xa8e0f8, 0.06, 0.96);
          break;
        }
        case Tile.DOOR:
          kind = 'plank';
          add(x, -0.5, z, 1, COLORS.door, 0.05);
          kind = 'plain';
          if (!g.open[i]) {
            const low = this.lowWall(x, z);
            add(x, low ? 0.4 : 1, z, low ? 0.8 : 2, COLORS.doorBar, 0.05, 0.8);
          }
          break;
      }
    }
    this.clearMeshes();
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (const k of KINDS) {
      const { m: mats, c: cols } = buf.get(k)!;
      const n = mats.length / 6;
      if (!n) continue;
      const mesh = new THREE.InstancedMesh(this.geo, this.mats.get(k)!, n);
      for (let j = 0; j < n; j++) {
        const o = j * 6;
        m.makeScale(mats[o + 3], mats[o + 4], mats[o + 5]);
        m.setPosition(mats[o], mats[o + 1], mats[o + 2]);
        mesh.setMatrixAt(j, m);
        c.setRGB(cols[j * 3], cols[j * 3 + 1], cols[j * 3 + 2]);
        mesh.setColorAt(j, c);
      }
      mesh.receiveShadow = true;
      mesh.castShadow = k !== 'plain';
      this.scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  private clearMeshes() {
    for (const mesh of this.meshes) { this.scene.remove(mesh); mesh.dispose(); }
    this.meshes = [];
  }

  dispose() {
    this.clearMeshes();
    this.scene.remove(this.abyss);
    this.abyss.geometry.dispose();
  }
}
