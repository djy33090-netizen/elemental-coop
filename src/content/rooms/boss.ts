import { Liquid } from '../../dungeon/Grid';
import type { RoomTemplate } from './types';

/** 보스방: 넓은 결투장 + 물·용암 웅덩이 한 쌍 (얼음 수호자 / 불 수호자 유도용) */
export const BOSS_ROOMS: RoomTemplate[] = [
  {
    id: 'boss_twin', type: 'boss', size: 'boss', allowBranch: false,
    variants: { mirror: true },
    build(b) {
      const du = Math.round(b.hu * 0.45), dv = Math.round(b.hv * 0.3);
      for (const [su, sv] of [[-1, -1], [1, 1]]) {
        const kind = su < 0 ? Liquid.WATER : Liquid.LAVA;
        for (let o = 0; o < 4; o++) for (let q = 0; q < 3; q++) b.liquid(su * (du + q), sv * (dv + o), kind);
      }
    },
  },
];
