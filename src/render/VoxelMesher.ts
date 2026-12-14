import * as THREE from 'three';
import { tileUV, type TileName } from './Atlas';

/** 블록 종류: 윗면/옆면/아랫면에 쓸 타일 */
export interface BlockDef { top: TileName; side: TileName; bottom: TileName }
export const block = (top: TileName, side: TileName = top, bottom: TileName = side): BlockDef => ({ top, side, bottom });

/**
 * 정수 격자의 복셀 부피. 블록 (x,y,z)는 [x-0.5,x+0.5] × [y,y+1] × [z-0.5,z+0.5]를 차지한다.
 * (게임 격자와 같은 규약: 칸 중심이 정수, 바닥 윗면이 y=0이면 그 블록은 y=-1)
 */
export class VoxelVolume {
  private map = new Map<string, BlockDef>();
  set(x: number, y: number, z: number, b: BlockDef | null) {
    const k = `${x},${y},${z}`;
    if (b) this.map.set(k, b); else this.map.delete(k);
  }
  get(x: number, y: number, z: number) { return this.map.get(`${x},${y},${z}`); }
  has(x: number, y: number, z: number) { return this.map.has(`${x},${y},${z}`); }
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: BlockDef | null) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.set(x, y, z, b);
  }
  *entries(): Generator<[number, number, number, BlockDef]> {
    for (const [k, b] of this.map) {
      const [x, y, z] = k.split(',').map(Number);
      yield [x, y, z, b];
    }
  }
}

// 면: 법선, 면 위 4 꼭짓점 (블록 기준 0..1), 꼭짓점별 AO 이웃 방향 (u축, v축)
interface Face { n: [number, number, number]; corners: [number, number, number][]; u: [number, number, number]; v: [number, number, number]; kind: 'top' | 'side' | 'bottom' }
const FACES: Face[] = [
  { n: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], u: [0, 0, -1], v: [0, 1, 0], kind: 'side' },
  { n: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], u: [0, 0, 1], v: [0, 1, 0], kind: 'side' },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], u: [1, 0, 0], v: [0, 0, -1], kind: 'top' },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], u: [1, 0, 0], v: [0, 0, 1], kind: 'bottom' },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], u: [1, 0, 0], v: [0, 1, 0], kind: 'side' },
  { n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], u: [-1, 0, 0], v: [0, 1, 0], kind: 'side' },
];
const UVS: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
const AO_LEVEL = [0.42, 0.62, 0.82, 1];

function hash3(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * 부피 전체를 하나의 지오메트리로 합친다(보이는 면만).
 * 정점 색에 앰비언트 오클루전(모서리·구석 어둡게)을 굽는다.
 * chunk 크기로 나눠 여러 지오메트리를 돌려준다 (프러스텀 컬링용).
 */
export function meshVolume(vol: VoxelVolume, chunk = 16): THREE.BufferGeometry[] {
  const buckets = new Map<string, { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[] }>();
  for (const [x, y, z, b] of vol.entries()) {
    const ck = `${Math.floor(x / chunk)},${Math.floor(z / chunk)}`;
    let o = buckets.get(ck);
    if (!o) buckets.set(ck, (o = { pos: [], nor: [], uv: [], col: [], idx: [] }));
    for (const f of FACES) {
      const [nx, ny, nz] = f.n;
      if (vol.has(x + nx, y + ny, z + nz)) continue;
      const tile = f.kind === 'top' ? b.top : f.kind === 'bottom' ? b.bottom : b.side;
      const [u0, v0, u1, v1] = tileUV(tile, hash3(x, y, z) % 7 === 0 ? 2 : hash3(x, y, z) % 3);
      const base = o.pos.length / 3;
      const ao: number[] = [];
      f.corners.forEach(([cx, cy, cz], i) => {
        // 꼭짓점 방향의 이웃 두 개 + 대각선 하나 (면 바로 바깥 층에서)
        const su = cx * 2 - 1, sv = cy * 2 - 1, sw = cz * 2 - 1;
        const du = f.u.map((a) => a * (a > 0 ? 1 : -1)) as number[];
        const dv = f.v.map((a) => a * (a > 0 ? 1 : -1)) as number[];
        const sgnU = du[0] * su + du[1] * sv + du[2] * sw;
        const sgnV = dv[0] * su + dv[1] * sv + dv[2] * sw;
        const ox = x + nx, oy = y + ny, oz = z + nz;
        const s1 = vol.has(ox + du[0] * sgnU, oy + du[1] * sgnU, oz + du[2] * sgnU) ? 1 : 0;
        const s2 = vol.has(ox + dv[0] * sgnV, oy + dv[1] * sgnV, oz + dv[2] * sgnV) ? 1 : 0;
        const c = vol.has(ox + du[0] * sgnU + dv[0] * sgnV, oy + du[1] * sgnU + dv[1] * sgnV, oz + du[2] * sgnU + dv[2] * sgnV) ? 1 : 0;
        const level = s1 && s2 ? 0 : 3 - s1 - s2 - c;
        const k = AO_LEVEL[level] * (f.kind === 'bottom' ? 0.6 : 1);
        ao.push(level);
        o.pos.push(x - 0.5 + cx, y + cy, z - 0.5 + cz);
        o.nor.push(nx, ny, nz);
        o.uv.push(UVS[i][0] ? u1 : u0, UVS[i][1] ? v1 : v0);
        o.col.push(k, k, k);
      });
      // AO가 비대칭이면 대각선을 뒤집어 줄무늬를 없앤다
      if (ao[0] + ao[2] < ao[1] + ao[3]) o.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      else o.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const out: THREE.BufferGeometry[] = [];
  for (const o of buckets.values()) {
    if (!o.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3));
    g.setIndex(o.idx);
    g.computeBoundingSphere();
    out.push(g);
  }
  return out;
}
