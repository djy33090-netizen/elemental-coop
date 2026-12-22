import * as THREE from 'three';
import { CONFIG } from '../config';
import { Grid, Tile } from './Grid';
import type { Room } from './Generator';
import { blockAtlas } from '../render/Atlas';
import { DenseVolume, meshVolume, block, type BlockDef } from '../render/VoxelMesher';
import { THEME_IDS, type ThemeId } from '../render/Themes';
import { tex } from '../core/Textures';
import type { LightSource } from '../render/LightPool';
import { patchWorldMaterial } from '../render/WorldFx';

function hash(x: number, z: number, k = 0) {
  let h = (x * 374761393 + z * 668265263 + k * 1442695040) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 부드러운 값 잡음 (바닥 얼룩·이끼용) */
export function blobNoise(x: number, z: number, cell = 3, k = 9) {
  const gx = Math.floor(x / cell), gz = Math.floor(z / cell);
  const fx = x / cell - gx, fz = z / cell - gz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(gx, gz, k), b = hash(gx + 1, gz, k), c = hash(gx, gz + 1, k), d = hash(gx + 1, gz + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

/** 테마별 블록 팔레트 */
interface Palette {
  floor: BlockDef; floorAlt: BlockDef; floorStone: BlockDef;
  wall: BlockDef; cap: BlockDef; lowCap: BlockDef;
  cliff: BlockDef; deep: BlockDef; bed: BlockDef;
  terrainTop: BlockDef; terrainBody: BlockDef;
}
const BARK = block('bark'), LEAVES = block('leaves'), PLANK = block('plank'), PACKED = block('packedIce');
const DLEAVES = block('darkLeaves'), AMETHYST = block('amethyst');
/** 🏠 건물: 나무 기둥·판자 벽·벽돌 굴뚝 */
const HWALL = block('plank'), HFRAME = block('bark'), HFLOOR = block('slab');
const PALETTES: Record<ThemeId, Palette> = {
  forest: {
    floor: block('grassTop', 'grassSide', 'dirt'), floorAlt: block('dirt'), floorStone: block('cobble'),
    wall: block('rock'), cap: block('grassTop', 'grassSide', 'rock'), lowCap: block('grassTop', 'grassSide', 'rock'),
    cliff: block('dirt'), deep: block('rock'), bed: block('dirt'),
    terrainTop: block('grassTop', 'grassSide', 'dirt'), terrainBody: block('rock'),
  },
  ice: {
    floor: block('snowTop', 'snowSide', 'rock'), floorAlt: PACKED, floorStone: block('cobble'),
    wall: block('iceBrick'), cap: block('snowTop', 'snowSide', 'iceBrick'), lowCap: block('snowTop', 'snowSide', 'iceBrick'),
    cliff: block('rock'), deep: block('rock'), bed: block('rock'),
    terrainTop: block('snowTop', 'snowSide', 'rock'), terrainBody: block('rock'),
  },
  lava: {
    floor: block('cobble'), floorAlt: block('slab', 'cobble'), floorStone: block('basalt'),
    wall: block('brick'), cap: block('brick'), lowCap: block('brick'),
    cliff: block('basalt'), deep: block('basalt'), bed: block('basalt'),
    terrainTop: block('basalt'), terrainBody: block('basalt'),
  },
  storm: {
    floor: block('slate'), floorAlt: block('copper'), floorStone: block('cobble'),
    wall: block('stormBrick'), cap: block('slate', 'stormBrick'), lowCap: block('slate', 'stormBrick'),
    cliff: block('rock'), deep: block('deep'), bed: block('rock'),
    terrainTop: block('slate', 'rock'), terrainBody: block('rock'),
  },
  desert: {
    floor: block('sand'), floorAlt: block('sandBrick'), floorStone: block('sandstone'),
    wall: block('sandBrick'), cap: block('sand', 'sandstone'), lowCap: block('sand', 'sandstone'),
    cliff: block('sandstone'), deep: block('sandstone'), bed: block('sand'),
    terrainTop: block('sand', 'sandstone'), terrainBody: block('sandstone'),
  },
  crystal: {
    floor: block('crystalFloor'), floorAlt: block('crystalFloor'), floorStone: block('rock'),
    wall: block('amethyst'), cap: block('amethyst'), lowCap: block('amethyst'),
    cliff: block('deep'), deep: block('deep'), bed: block('deep'),
    terrainTop: block('amethyst'), terrainBody: block('deep'),
  },
  dark: {
    floor: block('darkGrassTop', 'darkGrassSide', 'darkDirt'), floorAlt: block('darkDirt'), floorStone: block('mossy'),
    wall: block('rock'), cap: block('darkGrassTop', 'darkGrassSide', 'rock'), lowCap: block('darkGrassTop', 'darkGrassSide', 'rock'),
    cliff: block('darkDirt'), deep: block('rock'), bed: block('darkDirt'),
    terrainTop: block('darkGrassTop', 'darkGrassSide', 'darkDirt'), terrainBody: block('rock'),
  },
  // 학교: 나무 마루 복도, 벽돌 교사, 무너진 돌길
  school: {
    floor: block('plank'), floorAlt: block('slab', 'cobble'), floorStone: block('cobble'),
    wall: block('brick'), cap: block('slab', 'brick'), lowCap: block('slab', 'brick'),
    cliff: block('cobble'), deep: block('rock'), bed: block('cobble'),
    terrainTop: block('slab', 'cobble'), terrainBody: block('cobble'),
  },
};

/** 위에서 비스듬히 내려다보는 카메라 기울기 (CameraRig와 맞춘다) */
const SLOPE = Math.tan(THREE.MathUtils.degToRad(55));
const Y_MIN = -6, Y_MAX = 11;

/**
 * 던전의 정적 블록(바닥·벽·절벽·바깥 지형·나무)을 아틀라스 텍스처 + 정점 AO로 한 번에 굽는다.
 * 게임 중 바뀌는 것(두꺼운 얼음벽, 문 창살)은 작은 인스턴스 메시로 따로 그린다.
 */
export class WorldMesh {
  readonly group = new THREE.Group();
  /** 칸별 테마 번호 (바깥 여백 M 포함) */
  private theme: Int8Array;
  private M: number;
  private GW: number;
  /** 빛나는 장식 (조명 후보) */
  readonly glows: LightSource[] = [];
  private dyn: THREE.InstancedMesh[] = [];
  private dynCells: number[] = [];
  private builtVersion = -1;
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private iceMat = new THREE.MeshLambertMaterial({ map: tex('cracked'), emissive: 0x10283a });
  private barMat = new THREE.MeshLambertMaterial({ color: 0x44444e });

  constructor(private scene: THREE.Scene, private grid: Grid, private rooms: Room[], reach = 13) {
    const W = grid.w, Hh = grid.h, M = reach;
    this.M = M;
    this.GW = W + 2 * M;
    const GW = this.GW, GH = Hh + 2 * M;
    const gi = (x: number, z: number) => (z + M) * GW + (x + M);
    const T = (x: number, z: number) => (grid.inside(x, z) ? grid.get(x, z) : Tile.VOID);

    // 1) 테마 지도: 가장 가까운 방의 테마 (BFS)
    this.theme = new Int8Array(GW * GH).fill(-1);
    let q: number[] = [];
    for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
      const rid = grid.room(x, z);
      if (rid >= 0) { this.theme[gi(x, z)] = THEME_IDS.indexOf(rooms[rid].theme); q.push(x, z); }
    }
    while (q.length) {
      const nq: number[] = [];
      for (let i = 0; i < q.length; i += 2) {
        const x = q[i], z = q[i + 1], t = this.theme[gi(x, z)];
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          if (nx < -M || nz < -M || nx >= W + M || nz >= Hh + M || this.theme[gi(nx, nz)] >= 0) continue;
          this.theme[gi(nx, nz)] = t;
          nq.push(nx, nz);
        }
      }
      q = nq;
    }
    const P = (x: number, z: number) => PALETTES[this.themeAt(x, z)];

    // 2) 방에서의 거리 (체비셰프) — 바깥 지형을 어디까지 깔지
    const dist = new Int16Array(GW * GH).fill(999);
    q = [];
    for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) if (T(x, z) !== Tile.VOID) { dist[gi(x, z)] = 0; q.push(x, z); }
    for (let d = 1; d <= M && q.length; d++) {
      const nq: number[] = [];
      for (let i = 0; i < q.length; i += 2) {
        const x = q[i], z = q[i + 1];
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, nz = z + dz;
          if (nx < -M || nz < -M || nx >= W + M || nz >= Hh + M) continue;
          const k = gi(nx, nz);
          if (dist[k] > d) { dist[k] = d; nq.push(nx, nz); }
        }
      }
      q = nq;
    }
    const interest = (x: number, z: number) => { const t = T(x, z); return t !== Tile.VOID && t !== Tile.WALL; };
    // 카메라 쪽(+x,+z) 지형이 가릴 수 있는 방 칸까지의 거리 → 높이 제한
    const camDist = (x: number, z: number) => {
      let best = 99;
      for (let j = -1; j <= 10; j++) for (let i = -1; i <= 10; i++) {
        const d = Math.max(Math.abs(i), Math.abs(j));
        if (d < best && interest(x - i, z - j)) best = d;
      }
      return best;
    };
    const walk = (t: Tile) => t !== Tile.WALL && t !== Tile.VOID && t !== Tile.ICE && t !== Tile.DOOR;
    const lowWall = (x: number, z: number) => walk(T(x - 1, z)) || walk(T(x, z - 1)) || walk(T(x - 1, z - 1));
    const L = (x: number, z: number) => grid.levelAt(x, z);
    /** 벽 둘레 바닥 중 가장 높은 단 (벽을 그만큼 올린다) */
    const nearLevel = (x: number, z: number) => {
      let m = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (walk(T(x + dx, z + dz))) m = Math.max(m, L(x + dx, z + dz));
      return m;
    };
    const STAIR = block('slab', 'cobble');

    const vol = new DenseVolume(-M, Y_MIN, -M, W + M - 1, Y_MAX, Hh + M - 1);
    const details: number[] = []; // x,y,z,sx,sy,sz,r,g,b
    const plants: number[] = [];
    const glowBoxes: number[] = [];
    const put = (arr: number[], x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, vary = 0.08) => {
      const c = new THREE.Color(color);
      const m = 1 - vary + hash(Math.round(x * 3), Math.round(z * 3), Math.round(y * 7)) * vary * 2;
      arr.push(x, y, z, sx, sy, sz, c.r * m, c.g * m, c.b * m);
    };
    const column = (x: number, z: number, top: number, p: Palette) => {
      // top 아래로 절벽(2칸) → 깊은 돌
      for (let y = Y_MIN; y <= top; y++) vol.set(x, y, z, y >= top - 1 ? p.cliff : p.deep);
    };

    // 3) 던전 칸
    for (let z = 0; z < Hh; z++) for (let x = 0; x < W; x++) {
      const t = T(x, z);
      if (t === Tile.VOID || t === Tile.PIT || t === Tile.ABYSS) continue;
      const p = P(x, z);
      const rid = grid.room(x, z);
      const boss = rid >= 0 && rooms[rid].type === 'boss';
      if (t === Tile.LIQUID) { column(x, z, -4, p); vol.set(x, -3, z, p.bed); continue; }
      const lv = L(x, z);
      const hv = grid.house[grid.idx(x, z)];
      if (t === Tile.WALL && hv) {
        // 🏠 뒷벽은 높게(2칸 + 기둥 머리), 앞벽은 낮게 (안이 보이게)
        column(x, z, -2, p);
        const corner = (grid.house[grid.idx(x - 1, z)] !== 3 && grid.house[grid.idx(x + 1, z)] !== 3) || (grid.house[grid.idx(x, z - 1)] !== 3 && grid.house[grid.idx(x, z + 1)] !== 3);
        if (hv === 1) { vol.fill(x, -1, z, x, 1, z, corner ? HFRAME : HWALL); vol.set(x, 2, z, HFRAME); }
        else { vol.set(x, -1, z, HFRAME); vol.set(x, 0, z, corner ? HFRAME : HWALL); }
        continue;
      }
      if (t === Tile.WALL) {
        column(x, z, -2, p);
        const up = nearLevel(x, z);
        if (lowWall(x, z)) { if (up > 0) vol.fill(x, -1, z, x, up - 1, z, p.wall); vol.set(x, -1 + up, z, p.wall); vol.set(x, up, z, p.lowCap); continue; }
        vol.fill(x, -1, z, x, 1 + up, z, p.wall);
        vol.set(x, 2 + up, z, p.cap);
        const wt = this.themeAt(x, z);
        if ((wt === 'forest' || wt === 'dark') && blobNoise(x, z, 4, 21) > 0.35 && hash(x, z, 4) < 0.3) vol.set(x, 3 + up, z, wt === 'dark' ? DLEAVES : LEAVES);
        continue;
      }
      column(x, z, lv - 2, p);
      if (t === Tile.DOOR) { vol.set(x, lv - 1, z, PLANK); continue; }
      if (grid.stair[grid.idx(x, z)]) { vol.set(x, lv - 1, z, STAIR); continue; }
      // 🌉 물 위 나무 다리: 판자 + 물가 쪽 낮은 말뚝
      if (grid.deck[grid.idx(x, z)]) {
        vol.set(x, lv - 1, z, PLANK);
        if (hash(x, z, 9) < 0.35) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (grid.isLiquid(x + dx, z + dz)) { put(details, x + dx * 0.42, lv + 0.12, z + dz * 0.42, 0.14, 0.4, 0.14, 0x6a4a30, 0.1); break; }
        continue;
      }
      if (lv !== 0) vol.set(x, lv - 2, z, p.cliff);
      // 바닥: 얼룩 잡음으로 주 재질 / 보조 / 돌
      const LK = CONFIG.look, n = blobNoise(x, z, LK.floorCell) * (1 - LK.floorDetail) + blobNoise(x, z, 2.5, 13) * LK.floorDetail;
      const f = hv === 3 ? HFLOOR : boss ? (blobNoise(x, z, 4, 31) < 0.3 ? p.floorAlt : p.floor) : n > LK.floorMain ? p.floor : n > LK.floorAlt ? p.floorAlt : p.floorStone;
      vol.set(x, lv - 1, z, f);
      // 난간: 기둥 + 가로대 (걸어서는 못 넘고 투사체는 지나간다)
      if (grid.rail[grid.idx(x, z)]) {
        put(details, x, lv + 0.45, z, 0.18, 0.9, 0.18, 0x6a5a48, 0.1);
        const rx = grid.rail[grid.idx(x + 1, z)] ? 1 : 0, rz = grid.rail[grid.idx(x, z + 1)] ? 1 : 0;
        if (rx) put(details, x + 0.5, lv + 0.75, z, 1, 0.12, 0.12, 0x7a6a54, 0.1);
        if (rz) put(details, x, lv + 0.75, z + 0.5, 0.12, 0.12, 1, 0x7a6a54, 0.1);
        if (!rx && !rz) put(details, x, lv + 0.75, z, 0.5, 0.12, 0.5, 0x7a6a54, 0.1);
        continue;
      }
      // 바닥 장식: 돌 부스러기, 뼈
      if (rid >= 0 && t === Tile.FLOOR && lv === 0) {
        const hv = hash(x, z, 77);
        const ox = (hash(x, z, 5) - 0.5) * 0.6, oz = (hash(x, z, 6) - 0.5) * 0.6;
        if (hv < 0.05) { put(details, x + ox, 0.04, z + oz, 0.18, 0.08, 0.18, 0x6a6e80, 0.2); put(details, x + ox + 0.15, 0.03, z + oz - 0.1, 0.12, 0.06, 0.12, 0x7a7e90, 0.2); }
        else if (hv < 0.075 && rooms[rid].type !== 'start' && this.themeAt(x, z) !== 'forest') {
          for (let i = 0; i < 3; i++) put(details, x + ox + i * 0.12, 0.03, z + oz + (i === 1 ? 0.04 : 0), 0.1, 0.06, 0.1, 0xd8d0b8, 0.05);
        }
      }
    }

    // 4) 바깥 지형: 언덕·절벽·나무 (카메라 쪽은 낮게)
    for (let z = -M; z < Hh + M; z++) for (let x = -M; x < W + M; x++) {
      if (T(x, z) !== Tile.VOID) continue;
      const k = gi(x, z);
      if (dist[k] > M) continue;
      const th = this.themeAt(x, z), p = PALETTES[th];
      const nv = blobNoise(x, z, 6, 41);
      let h = nv > 0.62 ? 4 : nv < 0.28 ? 2 : 3;
      const room = SLOPE * (camDist(x, z) - 0.5);
      if (h > room) h = room >= 1 ? Math.floor(room) : 0;
      for (let y = Y_MIN; y < h - 1; y++) vol.set(x, y, z, y < -2 ? p.deep : p.terrainBody);
      vol.set(x, h - 1, z, p.terrainTop);
      const r = hash(x, z, 7);
      if (th === 'forest' || th === 'dark') {
        const lv = th === 'dark' ? DLEAVES : LEAVES;
        if (room > 50 && dist[k] >= 1 && treeSpot(x, z)) this.tree(vol, x, h, z, lv);
        else if (room >= h + 1.2 && r > 0.82 && dist[k] >= 1) vol.set(x, h, z, lv);
        else if (th === 'dark') { if (room >= h + 1 && r < 0.04 && dist[k] >= 1 && dist[k] <= 6) this.crystal(glowBoxes, x, h, z, 0x40a0ff); }
        else if (dist[k] <= 6 && r > 0.45 && room >= h + 0.6) {
          const n = 2 + Math.floor(hash(x, z, 13) * 3);
          for (let i = 0; i < n; i++) {
            const ox = (hash(x, z, 20 + i) - 0.5) * 0.7, oz = (hash(x, z, 30 + i) - 0.5) * 0.7, tt = 0.15 + hash(x, z, 40 + i) * 0.25;
            put(plants, x + ox, h + tt / 2, z + oz, 0.07, tt, 0.07, i % 2 ? 0x5a8a36 : 0x6e9a44, 0.1);
          }
          if (r > 0.9) put(plants, x, h + 0.27, z, 0.13, 0.08, 0.13, [0xf2d04a, 0xf4f0e8, 0xe86a5a, 0x8ab0f0][Math.floor(hash(x, z, 52) * 4)], 0);
        }
      } else if (th === 'ice') {
        // 얼음 기둥과 빛나는 수정
        if (room >= h + 2.2 && r > 0.88 && dist[k] >= 1) vol.fill(x, h, z, x, h + (r > 0.95 ? 1 : 0), z, PACKED);
        else if (room >= h + 1 && r < 0.05 && dist[k] >= 1 && dist[k] <= 6) this.crystal(glowBoxes, x, h, z, 0x60d8ff);
      } else if (th === 'crystal') {
        // 자수정 기둥과 분홍·청록 수정
        if (room >= h + 2.2 && r > 0.88 && dist[k] >= 1) vol.fill(x, h, z, x, h + (r > 0.95 ? 1 : 0), z, AMETHYST);
        else if (room >= h + 1 && r < 0.08 && dist[k] >= 1 && dist[k] <= 7) this.crystal(glowBoxes, x, h, z, r < 0.04 ? 0xff70e0 : 0x60f0ff);
      } else if (th === 'desert') {
        // 선인장과 무너진 기둥
        if (room >= h + 2.2 && r > 0.93 && dist[k] >= 1) vol.fill(x, h, z, x, h + 1, z, p.wall);
        else if (dist[k] <= 6 && r < 0.06 && room >= h + 1.2) {
          put(plants, x, h + 0.45, z, 0.26, 0.9, 0.26, 0x4a8a3a, 0.1);
          put(plants, x + 0.2, h + 0.6, z, 0.16, 0.3, 0.12, 0x4a8a3a, 0.1);
        }
      } else if (th === 'storm') {
        // 부서진 탑 기둥과 구리 피뢰침
        if (room >= h + 2.2 && r > 0.9 && dist[k] >= 1) vol.fill(x, h, z, x, h + (r > 0.96 ? 2 : 1), z, p.wall);
        else if (room >= h + 1.5 && r < 0.03 && dist[k] >= 1 && dist[k] <= 6) this.crystal(glowBoxes, x, h, z, 0xb0a0ff);
      } else if (room >= h + 1.5 && r > 0.9 && dist[k] >= 1) {
        vol.set(x, h, z, p.terrainBody); // 현무암 덩어리
      }
    }

    // 5) 굽기
    const mat = patchWorldMaterial(new THREE.MeshLambertMaterial({ map: blockAtlas(), vertexColors: true }));
    for (const g of meshVolume(vol, 16, true)) {
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    this.instanced(details, patchWorldMaterial(new THREE.MeshLambertMaterial()), true);
    this.instanced(plants, patchWorldMaterial(new THREE.MeshLambertMaterial()), false);
    this.instanced(glowBoxes, new THREE.MeshBasicMaterial(), false);
    // 맵 아래 깊은 공허 (높이 안개로 거의 검게 보인다)
    const pg = new THREE.PlaneGeometry(W + 2 * M + 40, Hh + 2 * M + 40).rotateX(-Math.PI / 2);
    const abyss = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: 0x06080c }));
    abyss.position.set(W / 2, Y_MIN, Hh / 2);
    this.group.add(abyss);
    // 바뀌는 칸 (얼음벽·문)
    for (let i = 0; i < grid.tiles.length; i++) if (grid.tiles[i] === Tile.ICE || grid.tiles[i] === Tile.DOOR) this.dynCells.push(i);
    scene.add(this.group);
  }

  themeAt(x: number, z: number): ThemeId {
    const xi = Math.round(x), zi = Math.round(z), M = this.M;
    if (xi < -M || zi < -M || xi >= this.grid.w + M || zi >= this.grid.h + M) return 'forest';
    const t = this.theme[(zi + M) * this.GW + (xi + M)];
    return THEME_IDS[t < 0 ? 0 : t];
  }

  private crystal(arr: number[], x: number, y: number, z: number, color: number) {
    const c = new THREE.Color(color).multiplyScalar(2.4);
    const h = 0.5 + hash(x, z, 90) * 0.5;
    arr.push(x, y + h / 2, z, 0.2, h, 0.2, c.r, c.g, c.b);
    arr.push(x + 0.18, y + h * 0.3, z - 0.08, 0.14, h * 0.6, 0.14, c.r * 0.6, c.g * 0.6, c.b * 0.6);
    this.glows.push({ x, y: y + 1, z, color, intensity: 4, distance: 5, mode: 'pulse' });
  }

  private tree(vol: DenseVolume, x: number, h: number, z: number, leaves: BlockDef = LEAVES) {
    const trunkH = 2 + Math.floor(hash(x, z, 61) * 2);
    vol.fill(x, h, z, x, h + trunkH - 1, z, BARK);
    const top = h + trunkH;
    for (let dy = 0; dy < 3; dy++) {
      const rr = dy === 2 ? 1 : 2;
      for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) {
        const corner = Math.abs(dx) === rr && Math.abs(dz) === rr;
        if (corner && hash(x + dx, z + dz, 70 + dy) < 0.75) continue;
        if (dy === 0 && Math.abs(dx) + Math.abs(dz) > 3 && hash(x + dx, z + dz, 80) < 0.5) continue;
        if (!vol.has(x + dx, top - 1 + dy, z + dz)) vol.set(x + dx, top - 1 + dy, z + dz, leaves);
      }
    }
  }

  private instanced(arr: number[], mat: THREE.Material, cast: boolean) {
    const n = arr.length / 9;
    if (!n) return;
    const mesh = new THREE.InstancedMesh(this.boxGeo, mat, n);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let j = 0; j < n; j++) {
      const o = j * 9;
      m.makeScale(arr[o + 3], arr[o + 4], arr[o + 5]).setPosition(arr[o], arr[o + 1], arr[o + 2]);
      mesh.setMatrixAt(j, m);
      mesh.setColorAt(j, c.setRGB(arr[o + 6], arr[o + 7], arr[o + 8]));
    }
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  /** 얼음벽이 녹거나 문이 열리면 바뀌는 칸만 다시 그린다 */
  update() {
    if (this.grid.version === this.builtVersion) return;
    this.builtVersion = this.grid.version;
    for (const m of this.dyn) { this.group.remove(m); m.dispose(); }
    this.dyn = [];
    const g = this.grid;
    const ice: number[] = [], bars: number[] = [];
    for (const i of this.dynCells) {
      const x = i % g.w, z = Math.floor(i / g.w);
      const t = g.tiles[i] as Tile;
      if (t === Tile.ICE) {
        const c = new THREE.Color(hash(x, z, 7) > 0.5 ? 0xc8f0ff : 0xa8e0f8);
        ice.push(x, 0.75 + g.levelAt(x, z), z, 0.96, 1.5, 0.96, c.r, c.g, c.b);
      } else if (t === Tile.DOOR && !g.open[i]) {
        const walk = (tt: Tile) => tt !== Tile.WALL && tt !== Tile.VOID && tt !== Tile.ICE && tt !== Tile.DOOR;
        const low = walk(g.get(x - 1, z)) || walk(g.get(x, z - 1)) || walk(g.get(x - 1, z - 1));
        bars.push(x, low ? 0.4 : 1, z, 0.8, low ? 0.8 : 2, 0.8, 1, 1, 1);
      }
    }
    for (const [arr, mat] of [[ice, this.iceMat], [bars, this.barMat]] as const) {
      const n = arr.length / 9;
      if (!n) continue;
      const mesh = new THREE.InstancedMesh(this.boxGeo, mat, n);
      const m = new THREE.Matrix4(), c = new THREE.Color();
      for (let j = 0; j < n; j++) {
        const o = j * 9;
        m.makeScale(arr[o + 3], arr[o + 4], arr[o + 5]).setPosition(arr[o], arr[o + 1], arr[o + 2]);
        mesh.setMatrixAt(j, m);
        mesh.setColorAt(j, c.setRGB(arr[o + 6], arr[o + 7], arr[o + 8]));
      }
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.dyn.push(mesh);
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      else if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}

/** 3x3 구역마다 한 그루 정도, 구역 안에서 위치를 흔든다 */
function treeSpot(x: number, z: number) {
  const bx = Math.floor(x / 3), bz = Math.floor(z / 3);
  if (hash(bx, bz, 3) < 0.2) return false;
  return x === bx * 3 + Math.floor(hash(bx, bz, 4) * 3) && z === bz * 3 + Math.floor(hash(bx, bz, 5) * 3);
}
