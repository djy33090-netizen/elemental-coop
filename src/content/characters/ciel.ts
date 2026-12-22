import { CONFIG } from '../../config';
import { frostStream, iceSpear, iceWall, blizzard } from '../../skills/iceSkills';
import { frostNova } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const I = CONFIG.ice;

/** ❄️ 빙냥 (얼음 마법사): 제어 담당. 느리고 단단하다 */
export const ciel: CharacterDef = {
  id: 'ice',
  name: '빙냥',
  title: '얼음 고양이',
  icon: '❄️',
  role: '원거리 · 제어',
  desc: '냉기 줄기 · 고드름 창 · 얼음벽 · 블리자드<br>냉기가 가득 차면 빙결 → 불로 깨면 산산조각. 체력이 높다',
  element: 'ice',
  stats: { hp: I.hp, speed: I.speed, color: I.color, ultPerDamage: I.ultPerDamage },
  skills: [frostStream, iceSpear, iceWall, frostNova],
  ult: blizzard,
  look: {
    kind: 'cat', deco: 'ice', fur: 0xf4f6fa, dark: 0xb8c4d8, belly: 0xffffff, cape: 0x2e6fd0, trim: 0xe8f4ff, glow: 0x6ad8ff, glow2: 0xe0faff, orb: 0x8ae8ff, staff: 0xd8c8a0,
  },
  ai: {
    melee: false,
    keep: 4,
    skill: ({ td, near, ready }) => (near >= 1 && ready[0] ? [1, 1.2] : td < 5 && Math.random() < 0.02 && ready[1] ? [2, 2] : null),
  },
  abilities: ['shatter', 'freeze', 'windblock'],
  ui: { cursor: 0x8ae8ff, light: 7, lightColor: 0x6ad8ff },
};
