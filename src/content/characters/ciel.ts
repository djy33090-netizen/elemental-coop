import { CONFIG } from '../../config';
import { frostStream, iceSpear, iceWall, blizzard } from '../../skills/iceSkills';
import type { CharacterDef } from './types';

const I = CONFIG.ice;

/** ❄️ 시엘 (얼음 마법사): 제어 담당. 느리고 단단하다 */
export const ciel: CharacterDef = {
  id: 'ice',
  name: '시엘',
  title: '얼음 마법사',
  icon: '❄️',
  role: '원거리 · 제어',
  desc: '냉기 줄기 · 고드름 창 · 얼음벽 · 블리자드<br>냉기가 가득 차면 빙결 → 불로 깨면 산산조각. 체력이 높다',
  element: 'ice',
  stats: { hp: I.hp, speed: I.speed, color: I.color, ultPerDamage: I.ultPerDamage },
  skills: [frostStream, iceSpear, iceWall],
  ult: blizzard,
  look: {
    robe: 0x2e6fd0, robeDark: 0x1f4f9a, trim: 0xe8f4ff, hat: 0x1f4a8a, hatBand: 0x8ae8ff,
    skin: 0xe8c8a8, hair: 0xe8eef4, beard: 0xf4f8fc, orb: 0x8ae8ff, staff: 0xc8d8e8,
  },
  ai: {
    melee: false,
    keep: 4,
    skill: ({ td, near, ready }) => (near >= 1 && ready[0] ? [1, 1.2] : td < 5 && Math.random() < 0.02 && ready[1] ? [2, 2] : null),
  },
  abilities: ['freeze'],
  ui: { cursor: 0x8ae8ff, light: 7, lightColor: 0x6ad8ff },
};
