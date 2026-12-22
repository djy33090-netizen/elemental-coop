import { CONFIG } from '../../config';
import { fireBolt, fireball, flameDash, meteor } from '../../skills/fireSkills';
import { flamePillar } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const F = CONFIG.fire;

/** 🔥 불멍 (불 마법사): 피해량 담당. 빠르고 약하다 */
export const luca: CharacterDef = {
  id: 'fire',
  name: '불멍',
  title: '불꽃 강아지',
  icon: '🔥',
  role: '원거리 · 높은 피해',
  desc: '불꽃탄 연사 · 화염구 · 불길 대시 · 메테오<br>화상을 건다. 체력이 낮다',
  element: 'fire',
  stats: { hp: F.hp, speed: F.speed, color: F.color, ultPerDamage: F.ultPerDamage },
  skills: [fireBolt, fireball, flameDash, flamePillar],
  ult: meteor,
  look: {
    kind: 'dog', deco: 'fire', fur: 0xe08a3c, dark: 0xb8662a, belly: 0xfff0dc, cape: 0xc0392b, trim: 0xf2a03a, glow: 0xff6a1a, glow2: 0xffd040, orb: 0xff7a2a, staff: 0xd8c8a0,
  },
  ai: {
    melee: false,
    keep: 5,
    skill: ({ td, near, ready }) => (td > 3 && td < 9 && ready[0] ? [1, 1.5] : near >= 2 && ready[1] ? [2, 1.5] : null),
  },
  abilities: ['melt', 'bridge', 'leap', 'ignite'],
  ui: { cursor: 0xffa050, light: 7, lightColor: 0xff7a30 },
};
