// 🧭 지형 호환표: 장애물마다 '넘으려면 무엇이 필요한가'를 데이터로 적는다.
// 생성기는 이 표와 캐릭터의 abilities로 '이 짝이 넘을 수 있는가'를 판단한다.
// 새 장애물 = NEEDS에 한 줄. 새 캐릭터 = abilities만 적으면 된다.
import type { Ability } from './characters/types';
import { characterById } from './characters';

/** 장애물 종류 */
export type Obstacle = 'ice' | 'liquid' | 'torches' | 'plates';

/** 바깥 배열의 모든 묶음을 만족해야 하고, 묶음 안에서는 하나만 있으면 된다 */
export const NEEDS: Record<Obstacle, Ability[][]> = {
  ice: [['melt', 'shatter', 'smash', 'crack', 'erode']],
  liquid: [['freeze', 'bridge', 'blink', 'glide', 'leap']],
  torches: [['ignite'], ['windblock']],
  plates: [],
};

/** 팀이 가진 능력 모음 */
export function teamAbilities(team: string[]) {
  const set = new Set<Ability>();
  for (const id of team) for (const a of characterById(id)?.abilities ?? []) set.add(a);
  return set;
}

export function canPass(team: string[], o: Obstacle) {
  const have = teamAbilities(team);
  return NEEDS[o].every((group) => group.some((a) => have.has(a)));
}

/** 장애물마다 캐릭터별 방법 (안내 문구) */
export const HOW: Record<Obstacle, Partial<Record<string, string>>> = {
  ice: { fire: '녹이기(빠름)', ice: '얼음 공명(느림)', warrior: '강타로 부수기', nova: '낙뢰로 균열', terra: '바위로 부수기', wind: '바람 칼날로 깎기(느림)', owl: '화살로 쪼기(느림)', octo: '물줄기로 깎기(느림)', turtle: '방울로 깎기(느림)', raccoon: '폭죽으로 깨기' },
  liquid: { fire: '물 증발·대시로 건너기', ice: '얼려서 다리', warrior: '돌진으로 도약', nova: '점멸', terra: '징검돌', wind: '회피로 활공', owl: '날갯짓으로 건너기', octo: '헤엄치듯 미끄러져 건너기', turtle: '헤엄쳐 건너기', raccoon: '재빠른 구르기로 건너기' },
  torches: { fire: '점화', ice: '얼음벽으로 바람 막기', warrior: '앞에 서서 방패로 바람 막기', nova: '번개로 점화', terra: '바위 기둥으로 바람 막기', wind: '돌풍으로 불씨 옮기기', owl: '날개를 펴 바람 막기', octo: '다리 여덟 개를 펴 바람 막기', turtle: '등껍질로 바람 막기', raccoon: '복슬 꼬리로 바람 막기' },
  plates: {},
};
