import { CONFIG } from '../../config';
import { waterShot, waterJet, inkCloud, tidalWave } from '../../skills/octoSkills';
import { whirlpool } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const O = CONFIG.octo;

/** 🐙 말랑 (문어 물 마법사): 💧 물 원소. 적을 적시고, 짝의 원소가 닿으면 물 반응이 터진다 */
export const octo: CharacterDef = {
  id: 'octo',
  name: '말랑',
  title: '문어 물 마법사',
  icon: '🐙',
  role: '원거리 · 물 반응',
  desc: '물방울 · 물대포 · 먹물 · 해일<br>젖음: 맞은 적이 젖는다. 젖은 적에게 불이면 끓는 안개, 얼음이면 순간 빙결, 번개면 물결 감전!',
  element: 'water',
  stats: { hp: O.hp, speed: O.speed, color: O.color, ultPerDamage: O.ultPerDamage },
  skills: [waterShot, waterJet, inkCloud, whirlpool],
  ult: tidalWave,
  look: {
    kind: 'octopus', deco: 'water', fur: 0xd07ab8, dark: 0x9a4a88, belly: 0xf8c8e0, cape: 0x2a6aa8, trim: 0x8ad8ff, glow: 0x6ac8ff, glow2: 0xe0f8ff, orb: 0x8ad8ff, staff: 0x3a8a9a,
  },
  ai: {
    melee: false,
    keep: 5,
    // 적이 앞에 줄지어 있으면 물대포, 몰려 있으면 먹물
    skill: ({ td, near, ready }) => (near >= 3 && ready[1] ? [2, 2] : td < 9 && ready[0] ? [1, 1.4] : null),
  },
  unlock: { floor: 4, text: '네 번째 지역 보스를 치유하면 합류' },
  abilities: ['erode', 'glide', 'windblock'],
  ui: { cursor: 0x6ac8ff, light: 5, lightColor: 0xb0e0ff },
};
