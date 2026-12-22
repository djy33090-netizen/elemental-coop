import { CONFIG } from '../../config';
import { Warrior, cleave, charge, taunt, groundSplit } from '../../players/Warrior';
import { whirlCleave } from '../../skills/thirdSkills';
import type { CharacterDef } from './types';

const W = CONFIG.warrior;

/** 🛡️ 곰돌 (전사): 가장 단단하다. 동료의 원소를 무기에 입히고, 강타로 상태이상을 터뜨린다 (고유 모델·동작은 Warrior 클래스) */
export const warrior: CharacterDef = {
  id: 'warrior',
  name: '곰돌',
  title: '곰 전사',
  icon: '🛡️',
  role: '근접 · 탱커',
  desc: '3연속 대검 베기 · 방패 돌진 · 도발 · 대지 가르기<br>동료의 불길·눈보라에 들어가면 대검에 원소가 붙는다. 강타로 빙결은 산산조각, 화상은 화염 분쇄',
  element: 'none',
  stats: { hp: W.hp, speed: W.speed, color: W.color, ultPerDamage: W.ultPerDamage, armor: W.armor },
  skills: [cleave, charge, taunt, whirlCleave],
  ult: groundSplit,
  create: (i) => new Warrior(i, warrior),
  ai: {
    melee: true,
    keep: 0,
    // 돌진은 멀리 있는 적에게, 도발은 적이 몰려올 때
    skill: ({ td, near, ready }) => (td > 3 && td < 6.5 && ready[0] ? [1, 1.5] : near >= 2 && ready[1] ? [2, 2] : null),
  },
  unlock: { floor: 1, text: '첫 지역 보스를 치유하면 합류' },
  abilities: ['smash', 'leap', 'windblock'],
  ui: { cursor: 0xffd070, light: 4, lightColor: 0xffc890 },
};
