import { CONFIG } from '../../config';
import { rockThrow, fissure, earthArmor, collapse } from '../../skills/earthSkills';
import { rockRoar } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const T = CONFIG.terra;

/** 🪨 토리 (대지 마법사): 느리고 단단하다. 무거운 바위로 압박하고 기둥으로 길을 막는다 */
export const terra: CharacterDef = {
  id: 'terra',
  name: '토리',
  title: '대지 다람쥐',
  icon: '🪨',
  role: '원거리 · 방어',
  desc: '바위 던지기 · 땅 가르기(돌가시 줄) · 대지 갑옷(가까운 동료도 보호) · 대지 붕괴<br>압박: 느려지고 받는 피해 증가. 체력이 높고 느리다',
  element: 'earth',
  stats: { hp: T.hp, speed: T.speed, color: T.color, ultPerDamage: T.ultPerDamage, armor: T.armor },
  skills: [rockThrow, fissure, earthArmor, rockRoar],
  ult: collapse,
  look: {
    kind: 'squirrel', deco: 'earth', fur: 0xb8743a, dark: 0x7e4a22, belly: 0xf6e2c4, cape: 0x6a8a3a, trim: 0xc8a060, glow: 0x8ad040, glow2: 0xd8b060, orb: 0x8ac050, staff: 0x8a6a40,
  },
  ai: {
    melee: false,
    keep: 4.5,
    // 적이 몰려오면 갑옷, 적이 가까우면 땅 가르기
    skill: ({ td, near, ready }) => (near >= 2 && ready[1] ? [2, 2] : td < 7 && ready[0] ? [1, 1.5] : null),
  },
  unlock: { floor: 6, text: '여섯 번째 지역 보스를 치유하면 합류' },
  abilities: ['smash', 'bridge', 'windblock'],
  ui: { cursor: 0xd0a060, light: 5, lightColor: 0xe0b070 },
};
