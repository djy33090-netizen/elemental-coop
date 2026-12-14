import { CONFIG } from '../../config';
import { Warrior, cleave, charge, slam, whirlwind } from '../../players/Warrior';
import type { CharacterDef } from './types';

const W = CONFIG.warrior;

/** ⚔️ 전사: 단단하고 느리다. 한 번 한 번이 무겁다 (고유 모델·연속 베기는 Warrior 클래스) */
export const warrior: CharacterDef = {
  id: 'warrior',
  name: '전사',
  title: '전사',
  icon: '⚔️',
  role: '근접 · 묵직한 한 방',
  desc: '3연속 대검 베기 · 돌진 · 대지 강타 · 회전 베기<br>빙결 적을 치면 산산조각, 화상 적을 치면 화염 분쇄',
  element: 'none',
  stats: { hp: W.hp, speed: W.speed, color: W.color, ultPerDamage: W.ultPerDamage, armor: W.armor },
  skills: [cleave, charge, slam],
  ult: whirlwind,
  create: (i) => new Warrior(i, warrior),
  ai: {
    melee: true,
    keep: 0,
    skill: ({ td, near, ready }) => (td > 3 && td < 6.5 && ready[0] ? [1, 1.5] : near >= 2 && ready[1] ? [2, 1.5] : null),
  },
  ui: { cursor: 0xffd070, light: 4 },
};
