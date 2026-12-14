import * as THREE from 'three';

/**
 * 16x16 픽셀 텍스처를 코드로 그린다 (외부 이미지 없음).
 * 모두 밝기(회색) 텍스처라서 인스턴스 색으로 물들여 방마다 색을 바꿀 수 있다.
 */
export type TexKind = 'stone' | 'brick' | 'moss' | 'plank' | 'plain' | 'cracked' | 'dirt' | 'rock' | 'leaves' | 'bark';

const N = 16;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function make(seed: number, px: (x: number, y: number, r: () => number) => number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const r = rng(seed);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = Math.max(0, Math.min(1, px(x, y, r)));
    const b = Math.round(v * 255);
    const o = (y * N + x) * 4;
    img.data[o] = img.data[o + 1] = img.data[o + 2] = b;
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const builders: Record<TexKind, () => THREE.CanvasTexture> = {
  // 큰 돌판 2x2 + 줄눈 + 얼룩
  stone: () => make(11, (x, y, r) => {
    const grout = x % 8 === 0 || y % 8 === 0;
    if (grout) return 0.58 + r() * 0.05;
    const edge = x % 8 === 1 || y % 8 === 1;
    let v = 0.86 + r() * 0.12 + (edge ? 0.04 : 0);
    if (x % 8 === 7 || y % 8 === 7) v -= 0.08;
    if (r() < 0.05) v -= 0.14;
    return v;
  }),
  // 엇갈린 벽돌
  brick: () => make(23, (x, y, r) => {
    const row = Math.floor(y / 4);
    const off = row % 2 ? 4 : 0;
    if (y % 4 === 3 || (x + off) % 8 === 7) return 0.5 + r() * 0.05;
    let v = 0.82 + r() * 0.14;
    if (y % 4 === 0) v += 0.06;
    if (r() < 0.06) v -= 0.15;
    return v;
  }),
  // 이끼·풀 덮인 윗면: 밝고 어두운 점이 많은 잡음
  moss: () => make(37, (_x, _y, r) => {
    const k = r();
    return k < 0.12 ? 0.66 : k > 0.9 ? 1 : 0.82 + r() * 0.1;
  }),
  // 나무판자 (가로 4줄)
  plank: () => make(41, (x, y, r) => {
    if (y % 4 === 3) return 0.48;
    const seam = ((x + Math.floor(y / 4) * 5) % 16) === 0;
    if (seam) return 0.55;
    let v = 0.8 + r() * 0.08 + Math.sin(x * 0.9 + y) * 0.04;
    if ((x === 2 || x === 13) && y % 4 === 1) v = 0.45;
    return v;
  }),
  plain: () => make(53, (_x, _y, r) => 0.88 + r() * 0.12),
  // 금 간 돌: 사선 균열
  cracked: () => make(67, (x, y, r) => {
    const crack = Math.abs(x - (y * 0.7 + 3)) < 0.8 || Math.abs(x - (15 - y * 0.5)) < 0.7 || (y === 9 && x > 6 && x < 13);
    if (crack) return 0.25;
    return (x % 8 === 0 || y % 8 === 0) ? 0.6 : 0.82 + r() * 0.14;
  }),
  // 흙/자갈
  dirt: () => make(79, (_x, _y, r) => {
    const k = r();
    return k < 0.1 ? 0.62 : k > 0.93 ? 1 : 0.8 + r() * 0.12;
  }),
  // 거친 바위 (절벽)
  rock: () => make(101, (x, y, r) => {
    // 불규칙한 돌 덩어리: 어두운 얼룩과 밝은 모서리
    const blob = Math.sin(x * 1.7 + y * 0.6) * Math.cos(y * 1.1 - x * 0.8);
    let v = 0.74 + blob * 0.08 + r() * 0.12;
    if (r() < 0.07) v -= 0.18;
    if (r() < 0.05) v += 0.12;
    return v;
  }),
  // 나뭇잎: 밝은 잎 + 어두운 틈
  leaves: () => make(113, (_x, _y, r) => {
    const k = r();
    return k < 0.22 ? 0.42 + r() * 0.1 : k > 0.85 ? 1 : 0.74 + r() * 0.14;
  }),
  // 나무껍질: 세로 줄무늬
  bark: () => make(127, (x, _y, r) => (x % 4 === 0 ? 0.55 : 0.8 + r() * 0.12) - (r() < 0.08 ? 0.15 : 0)),
};

/** 색이 있는 16x16 텍스처 (잔디 블록용) */
function makeRGB(seed: number, px: (x: number, y: number, r: () => number) => [number, number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(N, N);
  const r = rng(seed);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = px(x, y, r);
    const o = (y * N + x) * 4;
    for (let k = 0; k < 3; k++) img.data[o + k] = Math.round(Math.max(0, Math.min(1, v[k])) * 255);
    img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const GRASS: [number, number, number] = [0.38, 0.6, 0.25];
const grassPx = (r: () => number): [number, number, number] => {
  const k = r();
  const m = k < 0.15 ? 0.82 : k > 0.88 ? 1.14 : 0.94 + r() * 0.1;
  return [GRASS[0] * m, GRASS[1] * m, GRASS[2] * m];
};
const dirtPx = (r: () => number): [number, number, number] => {
  const k = r();
  const m = k < 0.12 ? 0.78 : k > 0.92 ? 1.15 : 0.92 + r() * 0.12;
  return [0.55 * m, 0.4 * m, 0.27 * m];
};

let grassMats: THREE.MeshLambertMaterial[] | null = null;
/** 잔디 블록: 윗면 풀, 옆면 흙 + 위쪽 풀 가장자리 (BoxGeometry 면 순서: +x -x +y -y +z -z) */
export function grassBlockMaterials() {
  if (grassMats) return grassMats;
  const top = makeRGB(91, (_x, _y, r) => grassPx(r));
  const drip = Array.from({ length: N }, (_, i) => 2 + ((i * 7 + 3) % 5 === 0 ? 2 : (i * 5) % 3 === 0 ? 1 : 0));
  const side = makeRGB(93, (x, y, r) => (y < drip[x] ? grassPx(r) : dirtPx(r)));
  const bottom = makeRGB(95, (_x, _y, r) => dirtPx(r));
  const S = new THREE.MeshLambertMaterial({ map: side }), T = new THREE.MeshLambertMaterial({ map: top }), B = new THREE.MeshLambertMaterial({ map: bottom });
  grassMats = [S, S, T, B, S, S];
  return grassMats;
}

const cache = new Map<TexKind, THREE.CanvasTexture>();
export function tex(kind: TexKind) {
  let t = cache.get(kind);
  if (!t) { t = builders[kind](); cache.set(kind, t); }
  return t;
}
