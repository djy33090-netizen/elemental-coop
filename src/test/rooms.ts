import * as THREE from 'three';
import { VoxelVolume, block } from '../render/VoxelMesher';
import { part, type Box } from '../core/Voxel';
import type { ThemeId } from '../render/Themes';

/** 테스트 방 배치 데이터 (테마별). 카메라는 +x,+z 쪽에서 내려다본다. 바닥 윗면 y=0 */
export interface LightSpec {
  x: number; y: number; z: number; color: number; intensity: number; distance: number;
  /** flicker: 횃불·모닥불 노이즈 / slow: 용암처럼 느린 일렁임 / pulse: 수정·버섯의 숨쉬는 빛 */
  mode: 'flicker' | 'slow' | 'pulse';
  flame?: THREE.Object3D;
}
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface RoomLayout {
  vol: VoxelVolume; W: number; D: number;
  liquid: (Rect & { kind: 'lava' | 'water'; y: number }) | null;
  lights: LightSpec[];
  props: THREE.Object3D[];
  /** 플레이어 위치 [x, z, 바라보는 각] */
  spots: [number, number, number][];
  /** 입자가 생기는 영역 */
  particleArea: Rect & { y0: number; y1: number };
}

const W = 18, D = 16;
const rnd = (x: number, z: number) => Math.abs((Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1);
const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });

/** 안쪽 두 벽(x=0, z=0)은 높게, 카메라 쪽 두 벽은 1칸만 */
function walls(vol: VoxelVolume, wall: ReturnType<typeof block>, pillar: ReturnType<typeof block>, h = 3, low = wall) {
  for (let i = 0; i < Math.max(W, D); i++) {
    if (i < D) vol.fill(0, 0, i, 0, h, i, wall);
    if (i < W) vol.fill(i, 0, 0, i, h, 0, wall);
  }
  for (const z of [4, 9, 13]) vol.fill(1, 0, z, 1, h, z, pillar);
  for (const x of [5, 11, 15]) vol.fill(x, 0, 1, x, h, 1, pillar);
  for (let x = 0; x < W; x++) vol.set(x, 0, D - 1, low);
  for (let z = 0; z < D; z++) vol.set(W - 1, 0, z, low);
}

// ── 소품 ──
function torch(x: number, y: number, z: number, nx: number, nz: number) {
  const g = new THREE.Group();
  const stick: Box[] = [
    [0, -0.18, 0, 0.1, 0.42, 0.1, 0x5a3a1e],
    [0, 0.02, 0, 0.16, 0.06, 0.16, 0x3a3a40],
    [-nx * 0.14, -0.3, -nz * 0.14, 0.08 + Math.abs(nz) * 0.2, 0.08, 0.08 + Math.abs(nx) * 0.2, 0x2a2a30],
  ];
  g.add(part(stick, lambert()));
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), glow(4, 1.9, 0.5));
  flame.position.y = 0.14;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), glow(6, 5, 2.2));
  core.position.y = 0.12;
  g.add(flame, core);
  g.position.set(x, y, z);
  g.rotation.z = nx * 0.35; g.rotation.x = -nz * 0.35;
  const light: LightSpec = { x: x + nx * 0.45, y: y + 0.3, z: z + nz * 0.45, color: 0xff8a3a, intensity: 26, distance: 14, mode: 'flicker', flame };
  return { g, light };
}
function chain(x: number, top: number, z: number, len: number) {
  const boxes: Box[] = [];
  for (let i = 0; i < len; i++) {
    const y = top - i * 0.16;
    boxes.push(i % 2 ? [0, y, 0, 0.04, 0.14, 0.1, 0x4a4a52] : [0, y, 0, 0.1, 0.14, 0.04, 0x5a5a64]);
  }
  boxes.push([0, top - len * 0.16, 0, 0.16, 0.06, 0.16, 0x3a3a42]);
  const m = part(boxes, lambert());
  m.position.set(x, 0, z);
  return m;
}
function crate(x: number, y: number, z: number, s = 0.8) {
  const h = s / 2, t = 0.08, wood = 0x8a5a2e, dark = 0x4a2e16, plank = 0x9a6a38;
  const boxes: Box[] = [[0, h, 0, s - 0.04, s - 0.04, s - 0.04, plank]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxes.push([sx * (h - t / 2), h, sz * (h - t / 2), t, s, t, dark]);
  for (const sy of [0, 1]) for (const sx of [-1, 1]) boxes.push([sx * (h - t / 2), sy * (s - t) + t / 2, 0, t, t, s, wood], [0, sy * (s - t) + t / 2, sx * (h - t / 2), s, t, t, wood]);
  boxes.push([0, h, h + 0.005, s * 0.9, t, 0.02, dark], [h + 0.005, h, 0, 0.02, t, s * 0.9, dark]);
  const m = part(boxes, lambert());
  m.position.set(x, y, z);
  m.rotation.y = ((x * 7 + z) % 3) * 0.15;
  return m;
}
/** 빛나는 수정 무리 (하늘색) */
function crystals(x: number, y: number, z: number, seed: number) {
  const g = new THREE.Group();
  const mat = glow(0.5, 1.9, 2.8), dim = glow(0.25, 0.9, 1.5);
  const n = 3 + (seed % 3);
  for (let i = 0; i < n; i++) {
    const h = 0.35 + ((seed * 7 + i * 13) % 10) / 14;
    const w = 0.12 + (i % 2) * 0.06;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), i === 0 ? mat : dim);
    const a = (i / n) * Math.PI * 2 + seed;
    m.position.set(Math.cos(a) * 0.16 * (i ? 1 : 0), h / 2, Math.sin(a) * 0.16 * (i ? 1 : 0));
    m.rotation.set(Math.cos(a) * 0.35 * (i ? 1 : 0), a, Math.sin(a) * 0.35 * (i ? 1 : 0));
    g.add(m);
  }
  g.add(part([[0, 0.04, 0, 0.5, 0.08, 0.5, 0x4a5a70]], lambert()));
  g.position.set(x, y, z);
  const light: LightSpec = { x, y: y + 1.1, z, color: 0x5ad0ff, intensity: 5, distance: 7, mode: 'pulse' };
  return { g, light };
}
/** 모닥불: 통나무 + 돌 테두리 + 불꽃 */
function campfire(x: number, z: number) {
  const g = new THREE.Group();
  const boxes: Box[] = [
    [0, 0.08, 0, 0.9, 0.12, 0.16, 0x5e4228], [0, 0.08, 0, 0.16, 0.12, 0.9, 0x6a4a2c],
    [0, 0.18, 0, 0.6, 0.1, 0.14, 0x4e3420],
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    boxes.push([Math.cos(a) * 0.55, 0.07, Math.sin(a) * 0.55, 0.2, 0.14, 0.2, i % 2 ? 0x707078 : 0x5a5a62]);
  }
  g.add(part(boxes, lambert()));
  const flame = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.36, 0.34), glow(3.5, 1.2, 0.25));
  f1.position.y = 0.38;
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), glow(5, 3.2, 1));
  f2.position.y = 0.5;
  flame.add(f1, f2);
  g.add(flame);
  g.position.set(x, 0, z);
  const light: LightSpec = { x, y: 0.9, z, color: 0xff8a3a, intensity: 22, distance: 12, mode: 'flicker', flame };
  return { g, light };
}
/** 빛나는 버섯 */
function mushroom(x: number, y: number, z: number, s = 1) {
  const g = new THREE.Group();
  g.add(part([[0, 0.12 * s, 0, 0.08 * s, 0.24 * s, 0.08 * s, 0xd8d0c0]], lambert()));
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.1 * s, 0.3 * s), glow(0.4, 1.6, 2.4));
  cap.position.y = 0.28 * s;
  g.add(cap);
  g.position.set(x, y, z);
  return g;
}
function plants(x: number, z: number, seed: number) {
  const boxes: Box[] = [];
  const col = [0x4e8a2e, 0x5a9a36, 0x447a28][seed % 3];
  for (let i = 0; i < 3; i++) {
    const a = seed + i * 2.1;
    boxes.push([Math.cos(a) * 0.18, 0.12, Math.sin(a) * 0.18, 0.05, 0.24 + (i % 2) * 0.1, 0.05, col]);
  }
  if (seed % 4 === 0) boxes.push([0, 0.3, 0, 0.1, 0.1, 0.1, seed % 8 ? 0xf0d040 : 0xe05050]);
  const m = part(boxes, lambert());
  m.position.set(x, 0, z);
  return m;
}

// ── 테마별 방 ──
function lavaRoom(): RoomLayout {
  const vol = new VoxelVolume();
  const cobble = block('cobble'), basalt = block('basalt'), brick = block('brick'), slab = block('slab', 'cobble'), mossy = block('mossy', 'cobble');
  const pit = { x0: 4, x1: 12, z0: 5, z1: 10 };
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    if (inRect(pit, x, z)) { vol.set(x, -5, z, basalt); continue; }
    vol.fill(x, -5, z, x, -2, z, basalt);
    vol.set(x, -1, z, rnd(x, z) < 0.12 || (x < 3 && z < 3) ? mossy : cobble);
  }
  for (let x = pit.x0; x <= pit.x1; x++) { vol.set(x, -1, 7, slab); vol.set(x, -1, 8, slab); }
  vol.fill(8, -4, 7, 8, -2, 8, brick);
  walls(vol, brick, block('deep'));
  vol.fill(1, 0, 1, 4, 0, 3, cobble);
  vol.fill(1, 1, 1, 2, 1, 2, cobble);
  vol.fill(2, 0, 2, 3, 0, 3, mossy);
  const t1 = torch(0.62, 2.1, 6.5, 1, 0), t2 = torch(8.5, 2.1, 0.62, 0, 1);
  return {
    vol, W, D,
    liquid: { kind: 'lava', ...pit, y: -2.35 },
    lights: [
      { x: 6, y: -1.2, z: 7.5, color: 0xff5a14, intensity: 22, distance: 12, mode: 'slow' },
      { x: 10.5, y: -1.2, z: 7.5, color: 0xff5a14, intensity: 22, distance: 12, mode: 'slow' },
      t1.light, t2.light,
    ],
    props: [t1.g, t2.g, chain(0.62, 3.8, 3, 9), chain(0.62, 3.8, 10.5, 6), chain(13.5, 3.8, 0.62, 8),
      crate(14.5, 0, 2.5), crate(15.4, 0, 2.6, 0.7), crate(14.8, 0.8, 2.5, 0.6), crate(2.2, 1, 1.2, 0.7)],
    spots: [[6.6, 7.6, 0.9], [13.2, 11.5, -2.3]],
    particleArea: { ...pit, y0: -2.3, y1: 3.5 },
  };
}

/** 얼음 동굴: 바닥이 보이지 않는 깊은 틈 + 얼음 다리 + 빛나는 수정 */
function iceRoom(): RoomLayout {
  const vol = new VoxelVolume();
  const snow = block('snowTop', 'snowSide', 'rock'), packed = block('packedIce'), iceBrick = block('iceBrick'), rock = block('rock'), deep = block('deep');
  const gap = { x0: 3, x1: 14, z0: 6, z1: 9 };
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    if (inRect(gap, x, z)) continue;
    vol.fill(x, -9, z, x, -2, z, rock);
    vol.set(x, -1, z, rnd(x, z) < 0.3 ? packed : snow);
  }
  // 얼음 다리 (z 7..8을 세로로 건너는 2칸 다리, x=9)
  for (let z = gap.z0; z <= gap.z1; z++) { vol.set(9, -1, z, packed); vol.set(10, -1, z, packed); }
  walls(vol, iceBrick, deep);
  // 단 + 얼음 기둥
  vol.fill(1, 0, 1, 4, 0, 3, snow);
  vol.fill(1, 1, 1, 2, 1, 2, packed);
  vol.fill(14, 0, 11, 14, 2, 11, packed);
  vol.fill(4, 0, 12, 4, 1, 12, packed);
  const c = [crystals(2.5, 2, 1.5, 1), crystals(15, 0, 3, 2), crystals(3, 0, 11, 4), crystals(12.5, 0, 13, 5)];
  return {
    vol, W, D,
    liquid: null,
    lights: c.map((k) => k.light).concat([{ x: 8.5, y: -3, z: 7.5, color: 0x2a6aff, intensity: 10, distance: 9, mode: 'pulse' }]),
    props: [...c.map((k) => k.g), chain(0.62, 3.8, 6, 7), crate(15.3, 0, 13.4, 0.7)],
    spots: [[9.5, 7.2, 0.8], [13, 11.5, -2.3]],
    particleArea: { x0: 0, x1: W, z0: 0, z1: D, y0: -1, y1: 7 },
  };
}

/** 숲: 따뜻한 햇빛, 연못 + 나무 다리, 모닥불, 나무, 빛나는 버섯 */
function forestRoom(): RoomLayout {
  const vol = new VoxelVolume();
  const grass = block('grassTop', 'grassSide', 'dirt'), dirt = block('dirt'), rock = block('rock'), mossy = block('mossy', 'rock'), plank = block('plank');
  const pond = { x0: 5, x1: 11, z0: 6, z1: 10 };
  const path = (x: number, z: number) => Math.abs(x - z * 0.9 - 1) < 1.2 && !inRect(pond, x, z);
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    if (inRect(pond, x, z)) { vol.fill(x, -4, z, x, -3, z, dirt); continue; }
    vol.fill(x, -4, z, x, -2, z, dirt);
    vol.set(x, -1, z, path(x, z) ? dirt : grass);
  }
  // 나무 다리 (z 8, 연못 가로지름)
  for (let x = pond.x0 - 1; x <= pond.x1 + 1; x++) vol.set(x, -1, 8, plank);
  // 벽: 풀 덮인 절벽
  walls(vol, rock, mossy, 3, grass);
  for (let i = 0; i < W; i++) vol.set(i, 3, 0, grass);
  for (let i = 0; i < D; i++) vol.set(0, 3, i, grass);
  // 나무 2그루 (블록)
  const tree = (tx: number, tz: number, h: number) => {
    vol.fill(tx, 0, tz, tx, h - 1, tz, block('bark'));
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = 0; dy < 3; dy++) {
      const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
      if (corner || (dy === 2 && (Math.abs(dx) === 2 || Math.abs(dz) === 2))) continue;
      if (dx === 0 && dz === 0 && dy < 1) continue;
      const outer = Math.abs(dx) === 2 || Math.abs(dz) === 2 || dy === 2;
      if (outer && rnd(tx + dx * 3 + dy * 7, tz + dz * 5) < 0.35) continue;
      vol.set(tx + dx, h - 1 + dy, tz + dz, block('leaves'));
    }
  };
  tree(3, 3, 4);
  tree(14, 4, 3);
  // 계단 단
  vol.fill(13, 0, 11, 15, 0, 13, grass);
  vol.fill(14, 1, 12, 15, 1, 13, grass);
  const fire = campfire(4, 12);
  const props: THREE.Object3D[] = [fire.g, crate(15.3, 0, 8.5, 0.7), crate(15.4, 0, 9.4, 0.6)];
  for (const [mx, my, mz, s] of [[1.6, 0, 6.2, 1], [1.4, 0, 6.8, 0.7], [12.2, 0, 10.4, 0.9], [2.2, 0, 3.8, 0.8], [6.5, 0, 13.6, 1]]) props.push(mushroom(mx, my, mz, s));
  for (let x = 1; x < W - 1; x++) for (let z = 1; z < D - 1; z++) {
    if (vol.has(x, 0, z) || inRect(pond, x, z) || path(x, z) || rnd(x + 3, z) > 0.18 || z === 8) continue;
    props.push(plants(x + (rnd(x, z + 1) - 0.5) * 0.5, z + (rnd(x + 1, z) - 0.5) * 0.5, x * 3 + z));
  }
  return {
    vol, W, D,
    liquid: { kind: 'water', ...pond, y: -0.25 },
    lights: [fire.light,
      { x: 1.6, y: 0.7, z: 6.5, color: 0x5ad0ff, intensity: 4, distance: 4, mode: 'pulse' },
      { x: 12.2, y: 0.7, z: 10.4, color: 0x5ad0ff, intensity: 4, distance: 4, mode: 'pulse' }],
    props,
    spots: [[7.5, 8.2, 0.9], [11.5, 12.5, -2.6]],
    particleArea: { x0: 1, x1: W - 1, z0: 1, z1: D - 1, y0: 0.3, y1: 3 },
  };
}

export function buildTestRoom(id: ThemeId): RoomLayout {
  return id === 'ice' ? iceRoom() : id === 'forest' ? forestRoom() : lavaRoom();
}
