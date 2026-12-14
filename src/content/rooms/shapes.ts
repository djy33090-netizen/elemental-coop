import type { RoomTemplate, RoomBuilder } from './types';

/** 바깥 고리에서 나오는 기본 소환 구역 */
const RING = [
  { u: [-0.9, 0.9], v: [-0.9, -0.5] }, { u: [-0.9, 0.9], v: [0.5, 0.9] },
  { u: [-0.9, -0.5], v: [-0.9, 0.9] }, { u: [0.5, 0.9], v: [-0.9, 0.9] },
] as RoomTemplate['spawnZones'];

/** 원 밖은 바위로 채운다 */
function circle(b: RoomBuilder, r: number) {
  for (let v = -b.hv; v <= b.hv; v++) for (let u = -b.hu; u <= b.hu; u++) if (u * u + v * v > (r + 0.5) ** 2) b.wall(u, v);
}

/** 넓은 방 모양들 (맵 확장 2단계) */
export const SHAPE_ROOMS: RoomTemplate[] = [
  {
    // 원형 광장: 둥근 바닥 + 기둥 고리 + 가운데 단
    id: 'plaza_circle', type: 'combat', size: 'large', weight: 1, centerDoors: true, allowBranch: true, square: true,
    variants: { rotate: true },
    spawnZones: RING,
    build(b) {
      const R = Math.min(b.hu, b.hv);
      circle(b, R);
      const n = b.pick([6, 8, 10]), rr = Math.round(R * 0.58);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n;
        const u = Math.round(Math.cos(a) * rr), v = Math.round(Math.sin(a) * rr);
        b.wall(u, v);
        if (b.rnd() < 0.4) b.wall(u + 1, v);
      }
      // 가운데 낮은 단 (1단: 걸어서 오른다)
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (u * u + v * v <= 5) b.height(u, v, 1);
    },
  },
  {
    // 계단식 3단: 뒤쪽 높은 대(+2) · 가운데(0) · 앞쪽 움푹한 곳(-2). 2단 차이는 계단으로만 오른다
    id: 'terraced', type: 'combat', size: 'large', weight: 1, allowBranch: true,
    variants: { mirror: true, rotate: true },
    spawnZones: [{ u: [-0.8, 0.8], v: [-0.8, -0.45] }, { u: [-0.8, 0.8], v: [0.5, 0.8] }],
    build(b) {
      const top = -Math.round(b.hv * 0.3), bottom = Math.round(b.hv * 0.35);
      for (let v = -b.hv; v <= b.hv; v++) for (let u = -b.hu; u <= b.hu; u++) {
        if (v < top) b.height(u, v, 2);
        else if (v > bottom) b.height(u, v, -2);
      }
      // 계단: 각 경계마다 두 군데 (폭 2~3)
      const stairs = (row: number, lv: number) => {
        const used: number[] = [];
        for (let k = 0; k < 2; k++) {
          let u0 = 0;
          for (let t = 0; t < 10; t++) { u0 = b.ri(-b.hu + 3, b.hu - 5); if (used.every((o) => Math.abs(o - u0) > 5)) break; }
          used.push(u0);
          const w = b.ri(2, 3);
          for (let u = u0; u < u0 + w; u++) b.stair(u, row, lv);
        }
        return used;
      };
      stairs(top, 1);
      stairs(bottom + 1, -1);
      // 높은 대 가장자리 난간 (군데군데)
      for (let u = -b.hu + 2; u <= b.hu - 2; u++) {
        if (b.levelOf(u, top - 1) !== 2 || b.levelOf(u, top) === 1) continue;
        if (b.levelOf(u - 1, top) === 1 || b.levelOf(u + 1, top) === 1) continue;
        if (Math.floor((u + 40) / 4) % 3 !== 0) b.rail(u, top - 1);
      }
      // 높은 대 위 엄폐 바위
      for (let i = 0; i < 3; i++) b.wall(b.ri(-b.hu + 4, b.hu - 4), top - 3 - b.ri(0, 1));
    },
  },
  {
    // 구덩이 다리: 바닥이 대부분 구덩이. 십자 다리 + 가운데 섬 + 작은 섬들. 밀치면 떨어진다
    id: 'pit_bridges', type: 'combat', size: 'large', weight: 1, centerDoors: true, allowBranch: false,
    variants: { rotate: true },
    spawnZones: [{ u: [-0.25, 0.25], v: [-0.25, 0.25] }],
    build(b) {
      const keep = new Set<string>();
      const K = (u: number, v: number) => keep.add(u + ',' + v);
      for (let u = -b.hu; u <= b.hu; u++) for (let o = -1; o <= 1; o++) K(u, o);
      for (let v = -b.hv; v <= b.hv; v++) for (let o = -1; o <= 1; o++) K(o, v);
      const R = Math.round(Math.min(b.hu, b.hv) * 0.3);
      for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) if (u * u + v * v <= R * R + 1) K(u, v);
      // 대각선 쪽 작은 섬 + 좁은 다리
      for (const [su, sv] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (b.rnd() < 0.35) continue;
        const cu = su * Math.round(b.hu * 0.6), cv = sv * Math.round(b.hv * 0.6);
        for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) K(cu + u, cv + v);
        for (let u = Math.min(0, cu); u <= Math.max(0, cu); u++) K(u, cv);
      }
      // 문 앞 착지 (벽 바로 앞 한 줄)
      for (let u = -b.hu; u <= b.hu; u++) for (let v = -b.hv; v <= b.hv; v++) {
        if (keep.has(u + ',' + v)) continue;
        b.pit(u, v);
      }
    },
  },
  {
    // 기둥 숲: 촘촘한 기둥 사이로 숨바꼭질
    id: 'pillar_forest', type: 'combat', size: 'medium', weight: 2, allowBranch: true,
    variants: { mirror: true, rotate: true },
    spawnZones: RING,
    build(b) {
      const sp = b.pick([3, 4]);
      const ou = b.ri(0, sp - 1), ov = b.ri(0, sp - 1);
      for (let v = -b.hv + 2; v <= b.hv - 2; v++) for (let u = -b.hu + 2; u <= b.hu - 2; u++) {
        if ((u + 40 + ou) % sp || (v + 40 + ov) % sp) continue;
        if (Math.abs(u) <= 1 && Math.abs(v) <= 1) continue;
        if (b.rnd() < 0.2) continue;
        b.wall(u, v);
        if (b.rnd() < 0.25) { b.wall(u + 1, v); b.wall(u, v + 1); b.wall(u + 1, v + 1); }
      }
    },
  },
];
