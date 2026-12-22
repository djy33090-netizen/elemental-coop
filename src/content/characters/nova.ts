import { CONFIG } from '../../config';
import { sparkOrb, blink, lightningStrike, chainStorm } from '../../skills/lightningSkills';
import { thunderCloud } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const N = CONFIG.nova;

/** ⚡ 찌릿 (번개 마법사): 가장 빠르고 가장 약하다. 튕기는 번개로 감전시켜 적을 묶는다 */
export const nova: CharacterDef = {
  id: 'nova',
  name: '찌릿',
  title: '번개 여우',
  icon: '⚡',
  role: '원거리 · 연쇄',
  desc: '튕기는 번개 구슬 · 번개 점멸 · 낙뢰(내리친 뒤 옆 적들로 연쇄) · 번개 폭풍(둘레에 번개가 무작위로 쏟아짐)<br>감전: 잠깐 경직, 다시 번개를 맞으면 옆 적에게 튄다. 가장 빠르고 체력이 가장 낮다',
  element: 'lightning',
  stats: { hp: N.hp, speed: N.speed, color: N.color, ultPerDamage: N.ultPerDamage },
  skills: [sparkOrb, blink, lightningStrike, thunderCloud],
  ult: chainStorm,
  look: {
    kind: 'fox', deco: 'lightning', fur: 0xe8b44a, dark: 0x4a3020, belly: 0xfff6ea, cape: 0x5a3aa0, trim: 0xffd84a, glow: 0xffe23a, glow2: 0xc8a0ff, orb: 0xfff080, staff: 0xd8c8a0,
  },
  ai: {
    melee: false,
    keep: 6,
    // 둘러싸이면 점멸로 빠지고, 적이 보이면 낙뢰
    skill: ({ td, near, ready }) => (near >= 2 && ready[0] ? [1, 1.5] : td < 8 && ready[1] ? [2, 2] : null),
  },
  unlock: { floor: 5, text: '다섯 번째 지역 보스를 치유하면 합류' },
  abilities: ['crack', 'blink', 'ignite'],
  ui: { cursor: 0xfff080, light: 6, lightColor: 0xffe070 },
};
