import { CONFIG } from '../../config';
import { featherArrow, tripleVolley, wingLeap, arrowRain } from '../../skills/owlSkills';
import { pierceSnipe } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const O = CONFIG.owl;

/** 🦉 콕콕 (부엉이 궁수): 원소가 없다. 화살이 짝 곁을 스쳐 지나가면 짝의 원소를 싣고 날아가 반응을 터뜨린다 */
export const owl: CharacterDef = {
  id: 'owl',
  name: '콕콕',
  title: '부엉이 궁수',
  icon: '🏹',
  role: '원거리 · 저격',
  desc: '멀리 나는 깃털 화살 · 세 갈래 화살 · 날개 도약 · 화살비<br>원소 싣기: 화살이 짝 곁을 스쳐 가면 짝의 불·얼음·번개·바위·바람을 싣고 날아가 반응을 터뜨린다',
  element: 'none',
  stats: { hp: O.hp, speed: O.speed, color: O.color, ultPerDamage: O.ultPerDamage },
  skills: [featherArrow, tripleVolley, wingLeap, pierceSnipe],
  ult: arrowRain,
  look: {
    kind: 'owl', deco: 'owl', fur: 0xb88a5a, dark: 0x7a5636, belly: 0xf4e4c4, cape: 0x3a5a7a, trim: 0xf0d890, glow: 0xffe080, glow2: 0xfff6d0, orb: 0xfff0b0, staff: 0x8a5a30,
  },
  ai: {
    melee: false,
    keep: 6,
    // 적이 몰리면 세 갈래 화살, 붙으면 날개 도약으로 물러난다
    skill: ({ td, near, ready }) => (near >= 2 && td < 2.5 && ready[1] ? [2, 2] : td < 9 && ready[0] ? [1, 1.4] : null),
  },
  unlock: { floor: 3, text: '세 번째 지역 보스를 치유하면 합류' },
  abilities: ['smash', 'glide', 'windblock'],
  ui: { cursor: 0xffe080, light: 5, lightColor: 0xffe8b0 },
};
