import type { CharacterId } from '../characters/types';

/**
 * 야영(층 사이 모닥불) 대화: 관계 단계(0~3)마다 다르다.
 * 줄마다 [말하는 쪽 0|1, 대사]. 0 = 첫 번째 캐릭터, 1 = 두 번째. {a}/{b} = 두 이름.
 * 불멍·빙냥은 전용 대화, 다른 조합은 공통 대화.
 */
export type CampLine = [0 | 1, string];

export const CAMP_PAIR: Partial<Record<string, CampLine[][]>> = {
  'fire+ice': [
    [[0, '...불 좀 더 키울까?'], [1, '이미 충분히 뜨거워.']],
    [[0, '오늘 산산조각 몇 번 했는지 세어 봤어?'], [1, '네가 놓친 횟수라면 셌어.'], [0, '그건 세지 마!']],
    [[1, '...불 옆이 생각보다 따뜻하네.'], [0, '그치? 내 불이 원래 좋은 불이야.'], [1, '그 말은 안 했어.']],
    [[0, '빙냥, 탑 꼭대기까지 가면 뭐 할 거야?'], [1, '...너랑 같이 내려오기.'], [0, '헤헤. 약속이다.']],
  ],
};

/** 다른 조합의 공통 야영 대화 (단계별) */
export const CAMP_ANY: CampLine[][] = [
  [[0, '...'], [1, '...']],
  [[0, '다음 마을도 이렇게만 하자.'], [1, '그래. 등은 맡길게.']],
  [[1, '{a}, 아까 고마웠어.'], [0, '서로 그런 거지.']],
  [[0, '{b}랑이면 어디든 갈 수 있을 것 같아.'], [1, '나도.']],
];

/** 단계 이름 */
export const REL_NAME = ['서먹함', '믿음', '호흡', '단짝'];

export const campLines = (a: CharacterId, b: CharacterId, lv: number): CampLine[] => {
  const key = [a, b].sort().join('+');
  const pair = CAMP_PAIR[key];
  const lines = (pair ?? CAMP_ANY)[Math.max(0, Math.min(3, lv))];
  // 전용 대화는 정렬된 순서(첫 이름 = 0)로 쓰였으니, 실제 순서와 다르면 뒤집는다
  if (pair && [a, b].sort()[0] !== a) return lines.map(([s, t]) => [(1 - s) as 0 | 1, t]);
  return lines;
};
