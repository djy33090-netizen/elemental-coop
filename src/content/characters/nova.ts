import { CONFIG } from '../../config';
import { sparkOrb, blink, lightningStrike, chainStorm } from '../../skills/lightningSkills';
import type { CharacterDef } from './types';

const N = CONFIG.nova;

/** ⚡ 노바 (번개 마법사): 가장 빠르고 가장 약하다. 튕기는 번개로 감전시켜 적을 묶는다 */
export const nova: CharacterDef = {
  id: 'nova',
  name: '노바',
  title: '번개 마법사',
  icon: '⚡',
  role: '원거리 · 연쇄',
  desc: '튕기는 번개 구슬 · 번개 점멸 · 낙뢰(내리친 뒤 옆 적들로 연쇄) · 연쇄 폭풍<br>감전: 잠깐 경직, 다시 번개를 맞으면 옆 적에게 튄다. 가장 빠르고 체력이 가장 낮다',
  element: 'lightning',
  stats: { hp: N.hp, speed: N.speed, color: N.color, ultPerDamage: N.ultPerDamage },
  skills: [sparkOrb, blink, lightningStrike],
  ult: chainStorm,
  look: {
    robe: 0x5a3aa0, robeDark: 0x3a2470, trim: 0xffd84a, hat: 0x4a2a88, hatBand: 0xfff080,
    skin: 0xf2d0b0, hair: 0xf0e060, orb: 0xfff080, staff: 0x2a2a3a,
  },
  ai: {
    melee: false,
    keep: 6,
    // 둘러싸이면 점멸로 빠지고, 적이 보이면 낙뢰
    skill: ({ td, near, ready }) => (near >= 2 && ready[0] ? [1, 1.5] : td < 8 && ready[1] ? [2, 2] : null),
  },
  unlock: { floor: 5, text: '5층 보스를 쓰러뜨리면 합류' },
  abilities: [],
  ui: { cursor: 0xfff080, light: 6, lightColor: 0xffe070 },
};
