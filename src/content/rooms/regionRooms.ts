import type { RoomTemplate, RoomBuilder } from './types';

/**
 * 🗺️ 지역 전용 방 모양: only = 층 스타일의 weights에 이름이 있을 때만 나온다.
 * (모든 지역이 같은 방 모양을 돌려 쓰던 반복감을 줄인다)
 */
const blob = (b: RoomBuilder, cu: number, cv: number, r: number, fn: (u: number, v: number) => void) => {
  for (let v = Math.ceil(cv - r); v <= cv + r; v++) for (let u = Math.ceil(cu - r); u <= cu + r; u++) {
    const d = Math.hypot(u - cu, v - cv) + (b.rnd() - 0.5) * 0.8;
    if (d <= r && Math.abs(u) <= b.hu && Math.abs(v) <= b.hv) fn(u, v);
  }
};
const EDGE = [
  { u: [-0.9, 0.9], v: [-0.9, -0.55] }, { u: [-0.9, 0.9], v: [0.55, 0.9] },
] as RoomTemplate['spawnZones'];

export const REGION_ROOMS: RoomTemplate[] = [
  {
    // 🌳 들판 풀밭: 거의 텅 빈 넓은 풀밭 + 나무 덤불 몇 무더기 + 작은 연못
    id: 'meadow', type: 'combat', size: 'large', only: true, allowBranch: true,
    variants: { mirror: true, rotate: true },
    build(b) {
      const n = b.ri(3, 5);
      for (let i = 0; i < n; i++) blob(b, b.ri(-b.hu + 5, b.hu - 5), b.ri(-b.hv + 5, b.hv - 5), b.ri(1, 2), (u, v) => b.wall(u, v));
      if (b.rnd() < 0.7) blob(b, b.ri(-4, 4), b.ri(-4, 4), b.ri(2, 3), (u, v) => b.liquid(u, v));
      for (let i = 0; i < 6; i++) b.prop(b.ri(-b.hu + 3, b.hu - 3), b.ri(-b.hv + 3, b.hv - 3), b.pick(['stump', 'mushroom', 'deadtree']));
    },
  },
  {
    // 🏛️ 신전 열주 회랑: 기둥 두 줄(군데군데 무너짐) + 끝에 계단 달린 제단 + 돌무더기
    id: 'colonnade', type: 'combat', size: 'large', only: true, allowBranch: true, entrances: ['e', 'w'],
    variants: { mirror: true },
    spawnZones: EDGE,
    build(b) {
      const row = Math.round(b.hv * 0.45);
      for (let u = -b.hu + 3; u <= b.hu - 6; u += 3) for (const s of [-1, 1]) {
        if (b.rnd() < 0.22) { b.prop(u, s * row, 'rubble'); b.crate(u + 1, s * row + s); continue; }
        b.wall(u, s * row);
      }
      // 제단: 동쪽 끝 2단 + 가운데 계단
      for (let v = -3; v <= 3; v++) for (let u = b.hu - 4; u <= b.hu - 2; u++) b.height(u, v, 2);
      for (let v = -1; v <= 1; v++) b.stair(b.hu - 5, v, 1);
      b.prop(b.hu - 3, 0, 'obelisk');
    },
  },
  {
    // 🏜️ 오아시스: 가운데 물웅덩이(나무 다리 두 개) + 둘레 모래 언덕(1단) + 부러진 기둥
    id: 'oasis', type: 'combat', size: 'large', only: true, allowBranch: true, square: true,
    variants: { rotate: true },
    build(b) {
      const R = Math.round(Math.min(b.hu, b.hv) * 0.32);
      blob(b, 0, 0, R, (u, v) => b.liquid(u, v));
      for (let k = -R - 1; k <= R + 1; k++) { b.deck(k, 0); b.deck(0, k); }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.7, d = R + 5;
        blob(b, Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), b.ri(2, 3), (u, v) => b.height(u, v, 1));
      }
      for (let i = 0; i < 5; i++) b.prop(b.ri(-b.hu + 3, b.hu - 3), b.ri(-b.hv + 3, b.hv - 3), b.pick(['cactus', 'pot', 'obelisk']));
    },
  },
  {
    // 💎 수정 골짜기: 가운데 갈라진 낭떠러지(다리 세 곳) + 비스듬한 수정 무더기
    id: 'crystal_rift', type: 'combat', size: 'large', only: true, allowBranch: true,
    variants: { mirror: true, rotate: true },
    spawnZones: EDGE,
    build(b) {
      let off = 0;
      const bridges = [-Math.round(b.hu * 0.6), 0, Math.round(b.hu * 0.6)];
      for (let u = -b.hu + 3; u <= b.hu - 3; u++) {
        off = Math.max(-2, Math.min(2, off + b.ri(-1, 1)));
        if (bridges.some((x) => Math.abs(x - u) <= 1)) continue;
        for (let v = off - 1; v <= off + 1; v++) b.pit(u, v);
      }
      for (let i = 0; i < 6; i++) {
        const u0 = b.ri(-b.hu + 3, b.hu - 3), v0 = b.pick([-1, 1]) * b.ri(5, b.hv - 3);
        const dv = b.pick([-1, 0, 1]);
        for (let k = 0; k < 3; k++) b.wall(u0 + k, v0 + k * dv);
        b.prop(u0 + 1, v0 + (v0 > 0 ? -1 : 1), b.pick(['crystal', 'geode', 'shard']));
      }
    },
  },
  {
    // 🏫 무너진 교실 마당: 책상 줄(난간) + 가운데 분수 + 금 간 바닥 구멍
    id: 'courtyard', type: 'combat', size: 'large', only: true, allowBranch: true,
    variants: { rotate: true },
    build(b) {
      blob(b, 0, 0, 2.2, (u, v) => b.liquid(u, v));
      b.wall(0, 0);
      for (let v = -b.hv + 4; v <= b.hv - 4; v += 4) {
        if (Math.abs(v) <= 4) continue;
        for (let u = -b.hu + 4; u <= b.hu - 4; u++) if (Math.floor((u + 99) / 4) % 2 === 0) b.rail(u, v);
      }
      for (let i = 0; i < 3; i++) blob(b, b.ri(-b.hu + 6, b.hu - 6), b.pick([-1, 1]) * b.ri(5, b.hv - 4), 1.3, (u, v) => b.pit(u, v));
      for (let i = 0; i < 4; i++) b.prop(b.ri(-b.hu + 3, b.hu - 3), b.ri(-b.hv + 3, b.hv - 3), b.pick(['desk', 'books', 'chalkboard']));
    },
  },
];
