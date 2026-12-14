import { CONFIG } from '../../config';
import { fireBolt, fireball, flameDash, meteor } from '../../skills/fireSkills';
import type { CharacterDef } from './types';

const F = CONFIG.fire;

/** 🔥 루카 (불 마법사): 피해량 담당. 빠르고 약하다 */
export const luca: CharacterDef = {
  id: 'fire',
  name: '루카',
  title: '불 마법사',
  icon: '🔥',
  role: '원거리 · 높은 피해',
  desc: '불꽃탄 연사 · 화염구 · 불길 대시 · 메테오<br>화상을 건다. 체력이 낮다',
  element: 'fire',
  stats: { hp: F.hp, speed: F.speed, color: F.color, ultPerDamage: F.ultPerDamage },
  skills: [fireBolt, fireball, flameDash],
  ult: meteor,
  look: {
    robe: 0xc0392b, robeDark: 0x8e2420, trim: 0xf2a03a, hat: 0x9a2a1a, hatBand: 0xffb040,
    skin: 0xf0c8a0, hair: 0xe8582a, orb: 0xff7a20, staff: 0x5a3a24,
  },
  ai: {
    melee: false,
    keep: 5,
    skill: ({ td, near, ready }) => (td > 3 && td < 9 && ready[0] ? [1, 1.5] : near >= 2 && ready[1] ? [2, 1.5] : null),
  },
  abilities: ['burn'],
  ui: { cursor: 0xffa050, light: 7, lightColor: 0xff7a30 },
};
