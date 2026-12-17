import type { RoomTemplate } from './types';

const RING = [
  { u: [-0.9, 0.9], v: [-0.9, -0.6] }, { u: [-0.9, 0.9], v: [0.6, 0.9] },
  { u: [-0.9, -0.6], v: [-0.9, 0.9] }, { u: [0.6, 0.9], v: [-0.9, 0.9] },
] as RoomTemplate['spawnZones'];

/** 넓은 방 모양들 (맵 확장 5단계) */
export const SHAPE_ROOMS_2: RoomTemplate[] = [
  {
    // 섬: 가운데는 물(용암 지역은 용암) 호수, 섬 여러 개. 벽가 고리 길로 돌아가거나 빙냥이 얼려서 건넌다
    id: 'islands', type: 'combat', size: 'large', weight: 1, allowBranch: true,
    variants: { mirror: true, rotate: true },
    spawnZones: [...RING!, { u: [-0.15, 0.15], v: [-0.15, 0.15] }],
    build(b) {
      const iu = b.hu - 3, iv = b.hv - 3;
      const isl: [number, number, number][] = [[0, 0, 3]];
      for (let k = 0, t = 0; k < b.ri(3, 5) && t < 40; t++) {
        const cu = b.ri(-iu + 3, iu - 3), cv = b.ri(-iv + 3, iv - 3), rr = b.ri(1, 2);
        if (isl.some(([u, v, r]) => Math.hypot(u - cu, v - cv) < r + rr + 2)) continue;
        isl.push([cu, cv, rr]); k++;
      }
      for (let v = -iv; v <= iv; v++) for (let u = -iu; u <= iu; u++) {
        if (isl.some(([cu, cv, r]) => (u - cu) ** 2 + (v - cv) ** 2 <= r * r + 1)) continue;
        b.liquid(u, v);
      }
      // 🌉 나무 다리 (2칸 폭): 가운데 섬 ↔ 다른 섬마다, 그리고 가운데 섬 ↔ 양쪽 물가(벽가 길)
      const bridge = (u0: number, v0: number, u1: number, v1: number) => {
        const su = Math.sign(u1 - u0) || 1, sv = Math.sign(v1 - v0) || 1;
        for (let u = u0; u !== u1 + su; u += su) for (const o of [0, 1]) b.deck(u, v0 + o);
        for (let v = v0; v !== v1 + sv; v += sv) for (const o of [0, 1]) b.deck(u1 + o, v);
      };
      for (const [cu, cv] of isl.slice(1)) bridge(0, 0, cu, cv);
      for (const s of [-1, 1]) bridge(0, 0, s * (iu + 1), 0);
      // 섬 위 소품
      for (const [cu, cv] of isl.slice(1)) if (b.rnd() < 0.5) b.prop(cu, cv, 'crystal');
    },
  },
  {
    // 미로 복도: 안쪽은 2칸 폭 미로 (벽가 고리는 열려 있다)
    id: 'maze', type: 'combat', size: 'medium', weight: 1, allowBranch: true,
    variants: { mirror: true, rotate: true },
    build(b) {
      const u0 = -b.hu + 2, v0 = -b.hv + 2;
      const nu = Math.floor((b.hu * 2 - 4) / 3), nv = Math.floor((b.hv * 2 - 4) / 3);
      if (nu < 2 || nv < 2) return;
      // 벽 격자: 3칸마다 한 줄
      for (let i = 0; i <= nu; i++) for (let v = v0; v <= v0 + nv * 3; v++) b.wall(u0 + i * 3, v);
      for (let j = 0; j <= nv; j++) for (let u = u0; u <= u0 + nu * 3; u++) b.wall(u, v0 + j * 3);
      // 칸 사이 벽 뚫기: 무작위 깊이 우선 + 가끔 고리
      const open = (i: number, j: number, di: number, dj: number) => {
        if (di) { const u = u0 + (i + (di > 0 ? 1 : 0)) * 3; for (let k = 1; k <= 2; k++) b.carve(u, v0 + j * 3 + k); }
        else { const v = v0 + (j + (dj > 0 ? 1 : 0)) * 3; for (let k = 1; k <= 2; k++) b.carve(u0 + i * 3 + k, v); }
      };
      const seen = new Set<string>(), stack: [number, number][] = [[0, 0]];
      seen.add('0,0');
      while (stack.length) {
        const [i, j] = stack[stack.length - 1];
        const nb = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).filter(([di, dj]) => i + di >= 0 && j + dj >= 0 && i + di < nu && j + dj < nv && !seen.has(`${i + di},${j + dj}`));
        if (!nb.length) { stack.pop(); continue; }
        const [di, dj] = b.pick(nb);
        open(i, j, di, dj);
        seen.add(`${i + di},${j + dj}`);
        stack.push([i + di, j + dj]);
      }
      for (let k = 0; k < Math.max(2, (nu * nv) / 5); k++) open(b.ri(0, nu - 2), b.ri(0, nv - 2), b.rnd() < 0.5 ? 1 : 0, 0) ;
      // 바깥 고리로 나가는 출입구 (사방에 둘씩)
      for (let k = 0; k < 2; k++) { open(-1, b.ri(0, nv - 1), 1, 0); open(nu - 1, b.ri(0, nv - 1), 1, 0); open(b.ri(0, nu - 1), -1, 0, 1); open(b.ri(0, nu - 1), nv - 1, 0, 1); }
    },
  },
  {
    // L자 홀: 한쪽 귀퉁이가 통째로 바위
    id: 'hall_L', type: 'combat', size: 'large', weight: 1, allowBranch: true, entrances: ['w', 's'],
    variants: { mirror: true, rotate: true },
    spawnZones: [{ u: [-0.9, 0.9], v: [0.3, 0.9] }, { u: [-0.9, -0.3], v: [-0.9, 0.9] }],
    build(b) {
      const cu = Math.round(b.hu * 0.1), cv = -Math.round(b.hv * 0.1);
      for (let v = -b.hv; v <= cv; v++) for (let u = cu; u <= b.hu; u++) b.wall(u, v);
      b.scatterProps(b.ri(3, 5));
    },
  },
  {
    // U자 홀: 가운데 안쪽이 막혀 양 팔로 돌아 들어간다
    id: 'hall_U', type: 'combat', size: 'large', weight: 1, allowBranch: true, entrances: ['e', 'w', 's'],
    variants: { mirror: true, rotate: true },
    spawnZones: [{ u: [-0.9, -0.5], v: [-0.9, 0.2] }, { u: [0.5, 0.9], v: [-0.9, 0.2] }, { u: [-0.9, 0.9], v: [0.5, 0.9] }],
    build(b) {
      const au = Math.round(b.hu * 0.38), av = Math.round(b.hv * 0.15);
      for (let v = -b.hv; v <= av; v++) for (let u = -au; u <= au; u++) b.wall(u, v);
      b.scatterCrates(b.ri(2, 3));
    },
  },
  {
    // 2층 회랑: 양옆에 높은 회랑(+2, 난간) — 끝의 계단으로 오른다. 궁수가 위에서 쏜다
    id: 'gallery', type: 'combat', size: 'large', weight: 1, allowBranch: true,
    variants: { rotate: true },
    spawnZones: [{ u: [-0.7, 0.7], v: [-0.86, -0.79] }, { u: [-0.7, 0.7], v: [0.79, 0.86] }, { u: [-0.5, 0.5], v: [-0.4, 0.4] }],
    build(b) {
      for (const s of [-1, 1]) {
        const vIn = s * (b.hv - 4), vOut = s * (b.hv - 2);
        for (let v = Math.min(vIn, vOut); v <= Math.max(vIn, vOut); v++) for (let u = -b.hu + 4; u <= b.hu - 4; u++) b.height(u, v, 2);
        // 양 끝 계단 (1단)
        for (const e of [-1, 1]) for (let v = Math.min(vIn, vOut); v <= Math.max(vIn, vOut); v++) b.stair(e * (b.hu - 3), v, 1);
        // 안쪽 가장자리 난간 (가운데 군데군데 틈)
        const edge = vIn;
        for (let u = -b.hu + 5; u <= b.hu - 5; u++) if (Math.abs(u) > 1 && (u + 40) % 7 !== 0) b.rail(u, edge);
      }
      // 아래층 기둥 (회랑을 받치는 느낌)
      for (let u = -b.hu + 6; u <= b.hu - 6; u += 5) for (const s of [-1, 1]) b.wall(u, s * (b.hv - 6));
    },
  },
  {
    // 협곡: 길쭉한 골짜기. 양옆 바위 턱(+1) 사이로 바위가 굴러 내려온다
    id: 'canyon', type: 'combat', size: 'large', weight: 1, allowBranch: true, fixed: [39, 23],
    variants: { rotate: true },
    spawnZones: [{ u: [-0.9, 0.9], v: [-0.85, -0.6] }, { u: [-0.9, 0.9], v: [0.6, 0.85] }],
    build(b) {
      // 양옆 턱
      for (const s of [-1, 1]) for (let u = -b.hu + 2; u <= b.hu - 2; u++) {
        const depth = 3 + Math.round(Math.sin(u * 0.4 + s) * 1.2);
        for (let k = 0; k < depth; k++) b.height(u, s * (b.hv - 2 - k), 1);
      }
      // 바위 덩어리 (턱 가장자리)
      for (let k = 0; k < 8; k++) b.wall(b.ri(-b.hu + 3, b.hu - 3), b.pick([-1, 1]) * (b.hv - 2 - b.ri(0, 1)));
      // 굴러오는 바위 길 2~3줄
      const lanes = b.ri(2, 3);
      for (let k = 0; k < lanes; k++) b.roller(Math.round((k - (lanes - 1) / 2) * 3), b.pick([-1, 1]));
      b.scatterProps(b.ri(2, 4));
    },
  },
  {
    // 무너진 방: 돌무더기·쓰러진 기둥·바닥 구멍
    id: 'collapsed', type: 'combat', size: 'medium', weight: 1, allowBranch: true,
    variants: { mirror: true, rotate: true },
    spawnZones: RING,
    build(b) {
      // 구멍 (무너진 바닥)
      for (let k = 0; k < b.ri(2, 3); k++) {
        const cu = b.ri(-b.hu + 4, b.hu - 4), cv = b.ri(-b.hv + 4, b.hv - 4), r = b.ri(1, 2);
        if (Math.abs(cu) <= 2 && Math.abs(cv) <= 2) continue;
        for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r + (b.rnd() < 0.5 ? 1 : 0)) b.pit(cu + u, cv + v);
      }
      // 쓰러진 기둥 (한 줄)
      for (let k = 0; k < b.ri(1, 2); k++) {
        const u0 = b.ri(-b.hu + 3, b.hu - 6), v0 = b.ri(-b.hv + 3, b.hv - 3), len = b.ri(3, 4);
        for (let i = 0; i < len; i++) b.wall(u0 + i, v0);
      }
      // 돌무더기
      for (let k = 0; k < b.ri(3, 5); k++) { const u = b.ri(-b.hu + 2, b.hu - 2), v = b.ri(-b.hv + 2, b.hv - 2); b.wall(u, v); if (b.rnd() < 0.5) b.prop(u + 1, v, 'rubble'); }
      for (let k = 0; k < 6; k++) b.prop(b.ri(-b.hu + 1, b.hu - 1), b.ri(-b.hv + 1, b.hv - 1), 'rubble');
      b.scatterCrates(b.ri(1, 3));
    },
  },
];
