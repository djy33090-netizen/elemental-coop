import { CONFIG } from '../../config';
import { windBlade, gale, tornado, stormEye } from '../../skills/windSkills';
import type { CharacterDef } from './types';

const W = CONFIG.wind;

/** 🌀 실피 (바람 마법사): 빠르고 가볍다. 꿰뚫는 칼날로 휩쓸고, 동료의 원소를 주변에 퍼뜨린다 */
export const sylph: CharacterDef = {
  id: 'wind',
  name: '실피',
  title: '바람 마법사',
  icon: '🌀',
  role: '원거리 · 확산',
  desc: '꿰뚫는 바람 칼날 · 돌풍(밀쳐 내고 적 투사체를 날림) · 회오리(끌어당김) · 폭풍의 눈<br>휩쓸림: 동료의 불·얼음·번개·바위를 맞으면 그 원소가 주변 적 모두에게 퍼진다',
  element: 'wind',
  stats: { hp: W.hp, speed: W.speed, color: W.color, ultPerDamage: W.ultPerDamage },
  skills: [windBlade, gale, tornado],
  ult: stormEye,
  look: {
    robe: 0x2f8a68, robeDark: 0x1e5e48, trim: 0xd8fff0, hat: 0x2a7a5c, hatBand: 0xa8ffd0,
    skin: 0xf0d4b4, hair: 0xb8f0d8, orb: 0xa8ffd0, staff: 0xd8c8a0,
  },
  ai: {
    melee: false,
    keep: 5,
    // 붙으면 돌풍으로 밀어내고, 적이 보이면 회오리
    skill: ({ td, near, ready }) => (near >= 2 && ready[0] ? [1, 1.2] : td < 8 && ready[1] ? [2, 2] : null),
  },
  unlock: { floor: 6, text: '6층 보스를 쓰러뜨리면 합류' },
  abilities: [],
  ui: { cursor: 0xa8ffd0, light: 6, lightColor: 0x9ef0c0 },
};
