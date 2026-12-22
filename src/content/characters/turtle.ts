import { CONFIG } from '../../config';
import { healShot, healingSpring, waterGuard, lifeRain } from '../../skills/turtleSkills';
import { shellBlessing } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const T = CONFIG.turtle;

/** 🐢 토닥 (거북이 치유사): 💧 물 원소. 느리지만 단단하고, 짝을 낫게 하고 지켜 준다 */
export const turtle: CharacterDef = {
  id: 'turtle',
  name: '토닥',
  title: '거북이 치유사',
  icon: '🐢',
  role: '치유 · 보호',
  desc: '치유 방울 · 치유의 샘 · 물 방패 · 생명의 비<br>방울이 짝을 스치면 회복! 적은 젖게 해서 짝의 원소와 물 반응을 터뜨린다',
  element: 'water',
  stats: { hp: T.hp, speed: T.speed, color: T.color, ultPerDamage: T.ultPerDamage },
  skills: [healShot, healingSpring, waterGuard, shellBlessing],
  ult: lifeRain,
  look: {
    kind: 'turtle', deco: 'water', fur: 0x7ac88a, dark: 0x4a8a5a, belly: 0xf0e8b0, cape: 0x3a7a9a, trim: 0xa8e8ff, glow: 0x8af0d0, glow2: 0xe0fff4, orb: 0x9af0c0, staff: 0x8a6a40,
  },
  ai: {
    melee: false,
    keep: 4,
    // 짝이 다쳤거나 적이 몰려 있으면 샘, 적이 붙으면 물 방패
    skill: ({ td, near, ready }) => (near >= 2 && td < 2.5 && ready[1] ? [2, 2] : td < 8 && ready[0] ? [1, 1.4] : null),
  },
  unlock: { floor: 2, text: '두 번째 지역 보스를 치유하면 합류' },
  abilities: ['erode', 'glide', 'windblock'],
  ui: { cursor: 0x8af0c0, light: 5, lightColor: 0xc0ffe0 },
};
