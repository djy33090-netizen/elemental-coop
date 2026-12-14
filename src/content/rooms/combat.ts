import type { RoomTemplate } from './types';

/** 전투방: 네 기둥 + (웅덩이 또는 구덩이) — 예전 전투방을 템플릿으로 옮긴 것 */
export const COMBAT_ROOMS: RoomTemplate[] = [
  {
    id: 'combat_pillars', type: 'combat', size: 'medium', weight: 3, allowBranch: true,
    variants: { mirror: true, rotate: true },
    // 가운데는 비워 두고 바깥쪽 고리에서 나온다
    spawnZones: [
      { u: [-0.9, 0.9], v: [-0.9, -0.45] }, { u: [-0.9, 0.9], v: [0.45, 0.9] },
      { u: [-0.9, -0.45], v: [-0.9, 0.9] }, { u: [0.45, 0.9], v: [-0.9, 0.9] },
    ],
    build(b) {
      // 기둥 거리는 방 크기에 비례
      const ku = b.ri(2, 4) + Math.floor((b.hu - 6) / 2), kv = b.ri(2, 3) + Math.floor((b.hv - 5) / 2);
      const big = b.rnd() < 0.4;
      for (const su of [-1, 1]) for (const sv of [-1, 1]) {
        b.wall(su * ku, sv * kv);
        if (big) b.wall(su * (ku + 1), sv * kv);
      }
      if (b.rnd() < 0.6) {
        // 작은 웅덩이 (밀쳐낸 적이 빠진다 · 얼려서 건널 수 있다)
        const w0 = b.ri(2, 3), h0 = b.ri(2, 3);
        const pu = b.ri(-b.hu + 2, b.hu - 2 - w0), pv = b.ri(-b.hv + 2, b.hv - 2 - h0);
        for (let v = pv; v < pv + h0; v++) for (let u = pu; u < pu + w0; u++) {
          if (Math.abs(u) <= 1 || Math.abs(v) <= 1) continue;
          b.liquid(u, v);
        }
      } else if (b.rnd() < 0.5) {
        const pu = b.pick([-1, 1]) * ku;
        for (let o = -1; o <= 1; o++) b.pit(pu, o);
      }
    },
  },
];
