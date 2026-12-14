import { CONFIG } from '../../config';
import { rockThrow, rockPillar, earthArmor, collapse } from '../../skills/earthSkills';
import type { CharacterDef } from './types';

const T = CONFIG.terra;

/** 🪨 테라 (대지 마법사): 느리고 단단하다. 무거운 바위로 압박하고 기둥으로 길을 막는다 */
export const terra: CharacterDef = {
  id: 'terra',
  name: '테라',
  title: '대지 마법사',
  icon: '🪨',
  role: '원거리 · 방어',
  desc: '바위 던지기 · 바위 기둥(최대 4개) · 대지 갑옷 · 대지 붕괴<br>압박: 느려지고 받는 피해 증가. 체력이 높고 느리다',
  element: 'earth',
  stats: { hp: T.hp, speed: T.speed, color: T.color, ultPerDamage: T.ultPerDamage, armor: T.armor },
  skills: [rockThrow, rockPillar, earthArmor],
  ult: collapse,
  look: {
    robe: 0x6a8a3a, robeDark: 0x4a6428, trim: 0xc8a060, hat: 0x5a4028, hatBand: 0x8ac050,
    skin: 0xd8a880, hair: 0x5a3a20, orb: 0xd0a060, staff: 0x6a4a2a,
  },
  ai: {
    melee: false,
    keep: 4.5,
    // 적이 몰려오면 갑옷, 가까운 적 앞에 기둥
    skill: ({ td, near, ready }) => (near >= 2 && ready[1] ? [2, 2] : td < 6 && ready[0] && Math.random() < 0.05 ? [1, 2] : null),
  },
  unlock: { floor: 6, text: '6층 보스를 쓰러뜨리면 합류' },
  abilities: ['smash'],
  ui: { cursor: 0xd0a060, light: 5, lightColor: 0xe0b070 },
};
