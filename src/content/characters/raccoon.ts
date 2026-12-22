import { CONFIG } from '../../config';
import { crackerShot, smokeBomb, flipFlop, fireworks } from '../../skills/raccoonSkills';
import { spinFireworks } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const R = CONFIG.raccoon;

/** 🦝 까불 (너구리 장난꾼): 원소가 없다. 폭죽이 강타처럼 맞아 짝이 건 상태이상을 터뜨린다 */
export const raccoon: CharacterDef = {
  id: 'raccoon',
  name: '까불',
  title: '너구리 장난꾼',
  icon: '🎉',
  role: '원거리 · 장난',
  desc: '폭죽 · 바나나 함정 · 연막탄 · 깜짝 상자 · 불꽃놀이<br>폭죽이 짝이 건 화상·냉기·감전·젖음을 펑 터뜨린다! 기절하거나 앞을 못 보는 적은 더 아프게',
  element: 'none',
  stats: { hp: R.hp, speed: R.speed, color: R.color, ultPerDamage: R.ultPerDamage },
  skills: [crackerShot, smokeBomb, flipFlop, spinFireworks],
  ult: fireworks,
  look: {
    kind: 'raccoon', deco: 'raccoon', fur: 0x9a8a7a, dark: 0x3a3230, belly: 0xf0ece4, cape: 0x6a3a8a, trim: 0xffd060, glow: 0xffe060, glow2: 0xfff6c0, orb: 0xffb040, staff: 0xb04a3a,
  },
  ai: {
    melee: false,
    keep: 5,
    // 적이 몰리면 연막, 붙으면 재주넘기
    skill: ({ td, near, ready }) => (near >= 2 && td < 2.5 && ready[1] ? [2, 2] : near >= 2 && td < 8 && ready[0] ? [1, 1.4] : null),
  },
  unlock: { floor: 5, text: '다섯 번째 지역 보스를 치유하면 합류' },
  abilities: ['smash', 'glide', 'windblock'],
  ui: { cursor: 0xffe060, light: 5, lightColor: 0xfff0c0 },
};
