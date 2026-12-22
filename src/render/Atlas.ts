import * as THREE from 'three';
import { CONFIG } from '../config';

/**
 * 블록 텍스처 아틀라스: 16x16 픽셀아트를 코드로 그려 한 장에 모은다.
 * 종류마다 변형 3장을 만들어 반복이 티 나지 않게 한다.
 * 각 칸은 32px (가장자리 8px는 타일을 감싸 복제 → 밉맵 번짐 방지).
 */
export type TileName =
  | 'cobble' | 'brick' | 'dirt' | 'grassTop' | 'grassSide' | 'snowTop' | 'snowSide' | 'rock' | 'basalt'
  | 'iceBrick' | 'packedIce' | 'plank' | 'leaves' | 'bark' | 'mossy' | 'deep' | 'slab'
  | 'slate' | 'copper' | 'stormBrick' | 'sand' | 'sandstone' | 'sandBrick' | 'amethyst' | 'crystalFloor'
  | 'darkGrassTop' | 'darkGrassSide' | 'darkLeaves' | 'darkDirt';

const TILES: TileName[] = ['cobble', 'brick', 'dirt', 'grassTop', 'grassSide', 'snowTop', 'snowSide', 'rock', 'basalt', 'iceBrick', 'packedIce', 'plank', 'leaves', 'bark', 'mossy', 'deep', 'slab',
  'slate', 'copper', 'stormBrick', 'sand', 'sandstone', 'sandBrick', 'amethyst', 'crystalFloor', 'darkGrassTop', 'darkGrassSide', 'darkLeaves', 'darkDirt'];
export const VARIANTS = 3;
const N = 16, CELL = 32, COLS = 16, SIZE = 512;

type RGB = [number, number, number];
type Px = (x: number, y: number, r: () => number, v: number) => RGB;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** 반복 가능한(감싸는) 보로노이 돌 무늬: [가장 가까운 점 번호, 경계까지 거리] */
function cells(seed: number, n: number) {
  const r = rng(seed);
  const pts = Array.from({ length: n }, () => [r() * N, r() * N]);
  return (x: number, y: number) => {
    let d1 = 1e9, d2 = 1e9, id = 0;
    pts.forEach(([px, py], i) => {
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const d = Math.hypot(x + 0.5 - px - ox, y + 0.5 - py - oy);
        if (d < d1) { d2 = d1; d1 = d; id = i; } else if (d < d2) d2 = d;
      }
    });
    return [id, d2 - d1];
  };
}

const GRASS = [hex(0x5a8a34), hex(0x6a9a3c), hex(0x4e7c2e), hex(0x78a846)];
const DIRT = [hex(0x7a5634), hex(0x6a4a2c), hex(0x8a6440), hex(0x5c3e26)];
const SNOW = [hex(0xe8f0f8), hex(0xd8e4f0), hex(0xf4f8ff), hex(0xc8d8ea)];
const SAND = [hex(0xe0c48a), hex(0xd4b67a), hex(0xe8ce98), hex(0xc8a86c)];
const DGRASS = [hex(0x2a4a3e), hex(0x30564a), hex(0x243e36), hex(0x386050)];
const DDIRT = [hex(0x3a2e28), hex(0x30261f), hex(0x44362e), hex(0x2a211b)];

const PAINT: Record<TileName, (v: number) => Px> = {
  // 회색 4~5톤 자갈
  cobble: (v) => {
    const vo = cells(100 + v, 7);
    const tones = [0x7a7a80, 0x8c8c92, 0x6a6a72, 0x9a9aa0, 0x5e5e66].map(hex);
    return (x, y, r) => {
      const [id, edge] = vo(x, y);
      if (edge < 0.9) return mul(hex(0x3a3a40), 0.9 + r() * 0.2);
      const c = tones[(id * 3 + v) % tones.length];
      return mul(c, (edge < 1.6 ? 0.9 : 1.04) * (0.94 + r() * 0.1));
    };
  },
  // 어두운 회갈색 벽돌
  brick: (v) => {
    const base = [0x5a4e48, 0x4e4440, 0x645650, 0x544a46].map(hex);
    return (x, y, r) => {
      const row = Math.floor(y / 4), off = row % 2 ? 4 : 0;
      if (y % 4 === 3 || (x + off + v * 2) % 8 === 7) return mul(hex(0x241e1c), 0.9 + r() * 0.2);
      const id = Math.floor((x + off + v * 2) / 8) + row * 3 + v;
      const c = base[id % base.length];
      let k = 0.92 + r() * 0.12;
      if (y % 4 === 0) k += 0.08;
      return mul(c, k);
    };
  },
  dirt: () => (_x, _y, r) => mul(DIRT[Math.floor(r() * 4)], 0.92 + r() * 0.12),
  grassTop: () => (_x, _y, r) => mul(GRASS[Math.floor(r() * 4)], 0.92 + r() * 0.14),
  grassSide: (v) => {
    const drip = Array.from({ length: N }, (_, i) => 3 + ((i * 7 + v * 3) % 5 === 0 ? 2 : (i * 5 + v) % 3 === 0 ? 1 : 0));
    return (x, y, r) => (y < drip[x] ? mul(GRASS[Math.floor(r() * 4)], 0.88 + r() * 0.12) : mul(DIRT[Math.floor(r() * 4)], 0.88 + r() * 0.12));
  },
  snowTop: () => (_x, _y, r) => mul(SNOW[Math.floor(r() * 4)], 0.95 + r() * 0.06),
  snowSide: (v) => {
    const drip = Array.from({ length: N }, (_, i) => 3 + ((i * 3 + v) % 4 === 0 ? 2 : 0));
    return (x, y, r) => (y < drip[x] ? mul(SNOW[Math.floor(r() * 4)], 0.92 + r() * 0.08) : mul(hex(0x6a7486), 0.85 + r() * 0.2));
  },
  rock: (v) => {
    const vo = cells(200 + v, 5);
    return (x, y, r) => {
      const [id, edge] = vo(x, y);
      const c = mix(hex(0x7c7c84), hex(0x6a6a72), (id % 3) / 3);
      return mul(c, (edge < 0.7 ? 0.72 : 1) * (0.9 + r() * 0.14));
    };
  },
  // 현무암: 아주 어둡고 세로 결, 드문 붉은 점
  basalt: (v) => (x, _y, r) => {
    if (r() < 0.025) return hex(0x8a2a14);
    const k = (x + v) % 5 === 0 ? 0.7 : 0.95 + r() * 0.12;
    return mul(hex(0x34303a), k);
  },
  iceBrick: (v) => (x, y, r) => {
    const row = Math.floor(y / 8), off = row % 2 ? 8 : 0;
    if (y % 8 === 7 || (x + off + v * 3) % 16 === 15) return mul(hex(0x3a4a60), 0.9 + r() * 0.15);
    return mul(mix(hex(0x7a92b0), hex(0x90a8c4), r()), y % 8 === 0 ? 1.08 : 0.95 + r() * 0.08);
  },
  packedIce: (v) => (x, y, r) => {
    const streak = (x * 2 + y + v * 5) % 11 < 2;
    return mul(streak ? hex(0xd8f4ff) : mix(hex(0x8ad0f0), hex(0xa8e0f8), r()), 0.95 + r() * 0.08);
  },
  plank: (v) => (x, y, r) => {
    if (y % 4 === 3) return hex(0x3a2614);
    const seam = ((x + Math.floor(y / 4) * 5 + v * 3) % 16) === 0;
    if (seam) return hex(0x4a3018);
    return mul(mix(hex(0x9a6a3a), hex(0x8a5c30), (Math.floor(y / 4) + v) % 2), 0.92 + r() * 0.1 + Math.sin(x * 0.9 + y) * 0.03);
  },
  leaves: () => (_x, _y, r) => {
    const k = r();
    if (k < 0.2) return mul(hex(0x1e3a18), 0.9 + r() * 0.2);
    return mul(mix(hex(0x3e7a2c), hex(0x5a9a3a), r()), k > 0.88 ? 1.2 : 0.95);
  },
  bark: (v) => (x, _y, r) => mul(hex(0x5e4228), ((x + v) % 4 === 0 ? 0.68 : 0.95 + r() * 0.12) - (r() < 0.06 ? 0.15 : 0)),
  mossy: (v) => {
    const vo = cells(300 + v, 7);
    return (x, y, r) => {
      const [id, edge] = vo(x, y);
      if (edge < 0.9) return r() < 0.5 ? mul(GRASS[2], 0.8) : mul(hex(0x3a3a40), 0.95);
      if ((id + v) % 3 === 0 || r() < 0.15) return mul(GRASS[Math.floor(r() * 4)], 0.9 + r() * 0.1);
      return mul(hex(0x84848a), 0.92 + r() * 0.1);
    };
  },
  deep: () => (_x, _y, r) => mul(hex(0x2a2830), 0.85 + r() * 0.3),
  // 폭풍 탑: 짙은 청회색 판석
  slate: (v) => (x, y, r) => {
    const big = ((x >> 3) + (y >> 3) + v) % 2;
    if (x % 8 === 7 || y % 8 === 7) return mul(hex(0x1c1c2a), 0.9 + r() * 0.2);
    return mul(big ? hex(0x4a4c66) : hex(0x42445c), (x % 8 === 0 || y % 8 === 0 ? 1.1 : 0.95) + r() * 0.08);
  },
  // 녹슨 구리판 (청록 녹 + 리벳)
  copper: (v) => (x, y, r) => {
    if ((x === 2 || x === 13) && (y === 2 || y === 13)) return hex(0xc8a070);
    if (x === 0 || y === 0) return mul(hex(0x2a4a44), 0.9);
    const rust = r() < 0.12 + ((x * 3 + y * 5 + v) % 7) * 0.02;
    return mul(rust ? hex(0x5a9a88) : mix(hex(0x4a6a70), hex(0x52747a), r()), 0.9 + r() * 0.1);
  },
  stormBrick: (v) => (x, y, r) => {
    const row = Math.floor(y / 4), off = row % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off + v * 2) % 8 === 7) return mul(hex(0x14141e), 0.9 + r() * 0.2);
    const k = (Math.floor((x + off) / 8) + row + v) % 3;
    return mul([hex(0x3a3c56), hex(0x34344c), hex(0x40425e)][k], (y % 4 === 0 ? 1.1 : 0.95) + r() * 0.08);
  },
  sand: () => (_x, _y, r) => mul(SAND[Math.floor(r() * 4)], 0.94 + r() * 0.1),
  // 사암: 가로 줄무늬 지층
  sandstone: (v) => (_x, y, r) => {
    const band = (y + v) % 5;
    return mul(band === 0 ? hex(0xb08a58) : band < 3 ? hex(0xd2b07a) : hex(0xc8a470), 0.93 + r() * 0.1);
  },
  sandBrick: (v) => (x, y, r) => {
    const row = Math.floor(y / 8), off = row % 2 ? 8 : 0;
    if (y % 8 === 7 || (x + off + v * 4) % 16 === 15) return mul(hex(0x8a6a40), 0.9 + r() * 0.1);
    return mul(mix(hex(0xd8b880), hex(0xe4c890), r()), y % 8 === 0 ? 1.06 : 0.95 + r() * 0.06);
  },
  // 자수정 바위: 보랏빛 돌에 반짝이는 수정 조각
  amethyst: (v) => {
    const vo = cells(400 + v, 6);
    return (x, y, r) => {
      const [id, edge] = vo(x, y);
      if (edge < 0.8) return mul(hex(0x1e1428), 0.9 + r() * 0.2);
      if ((id + v) % 5 === 0 && edge > 1.4) return mul(mix(hex(0xa060e0), hex(0xd080e0), r()), 1.0 + r() * 0.1);
      return mul(mix(hex(0x5a4478), hex(0x684e88), (id % 3) / 3), 0.92 + r() * 0.1);
    };
  },
  crystalFloor: (v) => {
    const vo = cells(500 + v, 8);
    return (x, y, r) => {
      const [id, edge] = vo(x, y);
      if (edge < 0.7) return r() < 0.06 ? hex(0x80e0f0) : mul(hex(0x2e2444), 0.95);
      return mul(mix(hex(0x56467a), hex(0x625286), (id % 4) / 4), 0.94 + r() * 0.08);
    };
  },
  darkGrassTop: () => (_x, _y, r) => mul(DGRASS[Math.floor(r() * 4)], 0.9 + r() * 0.14),
  darkGrassSide: (v) => {
    const drip = Array.from({ length: N }, (_, i) => 3 + ((i * 7 + v * 3) % 5 === 0 ? 2 : (i * 5 + v) % 3 === 0 ? 1 : 0));
    return (x, y, r) => (y < drip[x] ? mul(DGRASS[Math.floor(r() * 4)], 0.88 + r() * 0.12) : mul(DDIRT[Math.floor(r() * 4)], 0.88 + r() * 0.12));
  },
  darkLeaves: () => (_x, _y, r) => {
    const k = r();
    if (k < 0.22) return mul(hex(0x0c1a16), 0.9 + r() * 0.2);
    if (k > 0.97) return hex(0x60c8ff);
    return mul(mix(hex(0x1e3a34), hex(0x2a4a40), r()), 0.95);
  },
  darkDirt: () => (_x, _y, r) => mul(DDIRT[Math.floor(r() * 4)], 0.92 + r() * 0.12),
  slab: (v) => (x, y, r) => {
    const edge = x === 0 || y === 0 || x === 15 || y === 15 || (v === 1 && x === 8);
    return mul(hex(0x8a8a90), edge ? 0.72 : 0.97 + r() * 0.06);
  },
};

/** 모서리가 둥글어 보이게 하는 테두리 음영을 넣지 않을 타일 (이어져야 자연스러운 것) */
const BEVEL: Partial<Record<TileName, boolean>> = { leaves: false, darkLeaves: false, grassSide: false, darkGrassSide: false, snowSide: false, sand: false };

/**
 * 블록 테두리 음영: 위·왼쪽 가장자리는 살짝 밝게, 아래·오른쪽은 어둡게 (안쪽으로 부드럽게 옅어짐).
 * 픽셀은 그대로 두면서 블록 모서리가 둥글고 도톰해 보인다.
 */
function bevel(tile: RGB[]) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.min(x, y, N - 1 - x, N - 1 - y);
    if (d > 1) continue;
    const k = d === 0 ? 1 : 0.45;
    const light = (x <= 1 || y <= 1) && !(x >= N - 2 || y >= N - 2);
    const dark = x >= N - 2 || y >= N - 2;
    const m = light ? 1 + 0.12 * k : dark ? 1 - 0.2 * k : 1;
    const c = tile[y * N + x];
    tile[y * N + x] = [c[0] * m, c[1] * m, c[2] * m];
  }
}

let atlas: THREE.CanvasTexture | null = null;
const index = new Map<TileName, number>();

export function blockAtlas() {
  if (atlas) return atlas;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  TILES.forEach((name, t) => {
    index.set(name, t);
    for (let v = 0; v < VARIANTS; v++) {
      const k = t * VARIANTS + v;
      const cx = (k % COLS) * CELL, cy = Math.floor(k / COLS) * CELL;
      const px = PAINT[name](v);
      const r = rng(t * 977 + v * 131 + 7);
      const tile: RGB[] = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) tile.push(px(x, y, r, v));
      // 무늬 대비 줄이기: 타일 평균 색 쪽으로 당겨서 바닥이 덜 자글자글하게
      const kc = CONFIG.look.texContrast, avg: RGB = [0, 0, 0];
      for (const q of tile) { avg[0] += q[0] / tile.length; avg[1] += q[1] / tile.length; avg[2] += q[2] / tile.length; }
      for (let i = 0; i < tile.length; i++) { const q = tile[i]; tile[i] = [avg[0] + (q[0] - avg[0]) * kc, avg[1] + (q[1] - avg[1]) * kc, avg[2] + (q[2] - avg[2]) * kc]; }
      if (BEVEL[name] !== false) bevel(tile);
      for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
        const sx = (x - 8 + N * 2) % N, sy = (y - 8 + N * 2) % N;
        const col = tile[sy * N + sx];
        const o = ((cy + y) * SIZE + cx + x) * 4;
        img.data[o] = Math.round(Math.min(1, col[0]) * 255);
        img.data[o + 1] = Math.round(Math.min(1, col[1]) * 255);
        img.data[o + 2] = Math.round(Math.min(1, col[2]) * 255);
        img.data[o + 3] = 255;
      }
    }
  });
  ctx.putImageData(img, 0, 0);
  atlas = new THREE.CanvasTexture(c);
  atlas.magFilter = THREE.NearestFilter;
  // 가까이는 또렷한 픽셀, 멀리는 부드럽게 (반짝이는 모아레 줄이기)
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return atlas;
}

/** 타일 변형의 UV 사각형 [u0, v0, u1, v1] (v는 아래가 0) */
export function tileUV(name: TileName, variant: number): [number, number, number, number] {
  if (!atlas) blockAtlas();
  const k = index.get(name)! * VARIANTS + (variant % VARIANTS);
  const cx = (k % COLS) * CELL + 8, cy = Math.floor(k / COLS) * CELL + 8;
  return [cx / SIZE, 1 - (cy + N) / SIZE, (cx + N) / SIZE, 1 - cy / SIZE];
}
