import * as THREE from 'three';
import { Grid, Tile } from './Grid';
import { blobNoise } from './TileRenderer';
import { tex, grassBlockMaterials } from '../core/Textures';

function hash(x: number, z: number, k = 0) {
  let h = (x * 374761393 + z * 668265263 + k * 1442695040) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** 위에서 비스듬히 내려다보는 카메라 기울기 (CameraRig와 맞춘다) */
const SLOPE = Math.tan(THREE.MathUtils.degToRad(55));

/**
 * 방 바깥(빈 공간)을 잔디 언덕·바위 절벽·나무로 채운다.
 * 카메라 쪽(+x,+z)에 있는 지형은 캐릭터를 가리지 않도록 높이를 제한한다.
 * 격자가 바뀌어도(문, 얼음) 바깥은 그대로라서 한 번만 만든다.
 */
export class Terrain {
  readonly group = new THREE.Group();

  constructor(private scene: THREE.Scene, grid: Grid, reach = 13) {
    const W = grid.w, Hh = grid.h, M = reach;
    const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < Hh;
    const T = (x: number, z: number) => (inside(x, z) ? grid.get(x, z) : Tile.VOID);
    const interest = (x: number, z: number) => { const t = T(x, z); return t !== Tile.VOID && t !== Tile.WALL; };

    // 방에서의 거리 (멀티소스 BFS, 체비셰프)
    const GW = W + 2 * M, GH = Hh + 2 * M;
    const gi = (x: number, z: number) => (z + M) * GW + (x + M);
    const dist = new Int16Array(GW * GH).fill(999);
    let q: number[] = [];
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
    // 카메라 쪽 거리: 이 칸이 가릴 수 있는 방 칸(-x,-z 쪽)까지
    const camDist = (x: number, z: number) => {
      let best = 99;
      for (let j = -1; j <= 10; j++) for (let i = -1; i <= 10; i++) {
        const d = Math.max(Math.abs(i), Math.abs(j));
        if (d < best && interest(x - i, z - j)) best = d;
      }
      return best;
    };
    // 지형 높이
    const height = new Float32Array(GW * GH).fill(-99);
    const allow = new Float32Array(GW * GH).fill(99);
    for (let z = -M; z < Hh + M; z++) for (let x = -M; x < W + M; x++) {
      const k = gi(x, z);
      const t = T(x, z);
      if (t === Tile.WALL) {
        const walk = (tt: Tile) => tt !== Tile.WALL && tt !== Tile.VOID && tt !== Tile.ICE && tt !== Tile.DOOR;
        height[k] = walk(T(x - 1, z)) || walk(T(x, z - 1)) || walk(T(x - 1, z - 1)) ? 0.4 : 3;
        continue;
      }
      if (t !== Tile.VOID) { height[k] = 0; continue; }
      if (dist[k] > M) continue;
      const n = blobNoise(x, z, 6, 41);
      let h = n > 0.62 ? 4 : n < 0.28 ? 2 : 3;
      const cd = camDist(x, z);
      const cap = SLOPE * (cd - 0.5);
      allow[k] = cap;
      if (h > cap) h = cap >= 1 ? Math.floor(cap) : 0.4;
      height[k] = h;
    }
    const H = (x: number, z: number) => (x < -M || z < -M || x >= W + M || z >= Hh + M ? -99 : height[gi(x, z)]);

    const boxes = { grass: [] as number[], rock: [] as number[], leaves: [] as number[], bark: [] as number[], plant: [] as number[] };
    const put = (arr: number[], x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, vary = 0.08) => {
      const c = new THREE.Color(color);
      const m = 1 - vary + hash(Math.round(x * 3), Math.round(z * 3), Math.round(y * 7)) * vary * 2;
      arr.push(x, y, z, sx, sy, sz, c.r * m, c.g * m, c.b * m);
    };
    for (let z = -M; z < Hh + M; z++) for (let x = -M; x < W + M; x++) {
      if (T(x, z) !== Tile.VOID) continue;
      const h = H(x, z);
      if (h === -99) continue;
      // 옆면이 보이는 만큼만 아래로 쌓는다
      let low = h;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) low = Math.min(low, Math.max(-3, H(x + dx, z + dz)));
      if (low < 0) low = Math.max(-3, low);
      if (h < 1) {
        put(boxes.grass, x, h / 2, z, 1, h, 1, 0xffffff, 0.05);
        for (let y = -0.5; y > low - 1 && y >= -2.5; y--) put(boxes.rock, x, y, z, 1, 1, 1, 0x7a7a82);
        continue;
      }
      put(boxes.grass, x, h - 0.5, z, 1, 1, 1, 0xffffff, 0.05);
      for (let y = h - 1.5; y > low - 1 && y >= -2.5; y--) put(boxes.rock, x, y, z, 1, 1, 1, y < 0 ? 0x6a6a74 : 0x8c8c94, 0.1);
      const k = gi(x, z);
      const room = allow[k];
      const r = hash(x, z, 7);
      // 나무 (가리지 않는 곳에만)
      if (room > 50 && dist[k] >= 1 && this.treeSpot(x, z)) {
        this.tree(boxes, x, h, z);
      } else if (room >= h + 1.2 && r > 0.82 && dist[k] >= 1) {
        // 덤불
        const s = 0.7 + hash(x, z, 9) * 0.3;
        put(boxes.leaves, x + (hash(x, z, 10) - 0.5) * 0.3, h + s / 2, z + (hash(x, z, 11) - 0.5) * 0.3, s, s, s, hash(x, z, 12) < 0.5 ? 0x4e8a34 : 0x3e7a2c, 0.1);
      } else if (dist[k] <= 6 && r > 0.45 && room >= h + 0.6) {
        // 풀 포기 / 꽃
        const n = 2 + Math.floor(hash(x, z, 13) * 3);
        for (let i = 0; i < n; i++) {
          const ox = (hash(x, z, 20 + i) - 0.5) * 0.7, oz = (hash(x, z, 30 + i) - 0.5) * 0.7, th = 0.15 + hash(x, z, 40 + i) * 0.25;
          put(boxes.plant, x + ox, h + th / 2, z + oz, 0.07, th, 0.07, i % 2 ? 0x6aa040 : 0x84b850, 0.1);
        }
        if (r > 0.9) {
          const ox = (hash(x, z, 50) - 0.5) * 0.5, oz = (hash(x, z, 51) - 0.5) * 0.5;
          put(boxes.plant, x + ox, h + 0.12, z + oz, 0.04, 0.24, 0.04, 0x4c7a34, 0);
          put(boxes.plant, x + ox, h + 0.27, z + oz, 0.13, 0.08, 0.13, [0xf2d04a, 0xf4f0e8, 0xe86a5a, 0x8ab0f0][Math.floor(hash(x, z, 52) * 4)], 0);
        }
      }
    }

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mk = (arr: number[], mat: THREE.Material | THREE.Material[], cast: boolean) => {
      const n = arr.length / 9;
      if (!n) return;
      const mesh = new THREE.InstancedMesh(geo, mat, n);
      const m = new THREE.Matrix4(), c = new THREE.Color();
      for (let j = 0; j < n; j++) {
        const o = j * 9;
        m.makeScale(arr[o + 3], arr[o + 4], arr[o + 5]);
        m.setPosition(arr[o], arr[o + 1], arr[o + 2]);
        mesh.setMatrixAt(j, m);
        mesh.setColorAt(j, c.setRGB(arr[o + 6], arr[o + 7], arr[o + 8]));
      }
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    };
    mk(boxes.grass, grassBlockMaterials(), true);
    mk(boxes.rock, new THREE.MeshLambertMaterial({ map: tex('rock') }), true);
    mk(boxes.leaves, new THREE.MeshLambertMaterial({ map: tex('leaves') }), true);
    mk(boxes.bark, new THREE.MeshLambertMaterial({ map: tex('bark') }), true);
    mk(boxes.plant, new THREE.MeshLambertMaterial(), false);
    scene.add(this.group);
  }

  /** 4x4 구역마다 한 그루 정도, 구역 안에서 위치를 흔든다 */
  private treeSpot(x: number, z: number) {
    const bx = Math.floor(x / 3), bz = Math.floor(z / 3);
    if (hash(bx, bz, 3) < 0.2) return false;
    return x === bx * 3 + Math.floor(hash(bx, bz, 4) * 3) && z === bz * 3 + Math.floor(hash(bx, bz, 5) * 3);
  }

  /** 복셀 나무: 줄기 + 층층이 쌓인 잎 덩어리 */
  private tree(b: Record<'leaves' | 'bark', number[]>, x: number, h: number, z: number) {
    const put = (arr: number[], px: number, py: number, pz: number, s: number, color: number) => {
      const c = new THREE.Color(color);
      const m = 0.9 + hash(Math.round(px * 5), Math.round(pz * 5), Math.round(py * 5)) * 0.2;
      arr.push(px, py, pz, s, s, s, c.r * m, c.g * m, c.b * m);
    };
    const dark = hash(x, z, 60) < 0.4;
    const trunkH = 2 + Math.floor(hash(x, z, 61) * 2);
    for (let i = 0; i < trunkH; i++) put(b.bark, x, h + 0.5 + i, z, 0.9, dark ? 0x5a4632 : 0x7a5a3a);
    const top = h + trunkH;
    const leaf = dark ? [0x2e6a2a, 0x3a7a30, 0x285a24] : [0x4a8a32, 0x5a9a3a, 0x3e7a2c];
    const R = 2;
    for (let dy = 0; dy < 3; dy++) {
      const rr = dy === 2 ? 1 : R;
      for (let dz = -rr; dz <= rr; dz++) for (let dx = -rr; dx <= rr; dx++) {
        const corner = Math.abs(dx) === rr && Math.abs(dz) === rr;
        if (corner && hash(x + dx, z + dz, 70 + dy) < 0.75) continue;
        if (dy === 0 && Math.abs(dx) + Math.abs(dz) > 3 && hash(x + dx, z + dz, 80) < 0.5) continue;
        put(b.leaves, x + dx, top + dy - 0.5 + 0.5, z + dz, 1, leaf[Math.floor(hash(x + dx, z + dz, 90 + dy) * 3)]);
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
  }
}
