// 캐릭터 데이터의 모양. 새 캐릭터는 이 모양대로 content/characters/에 파일 하나를 추가하고 index.ts 목록에 넣는다.
import type { Player } from '../../players/Player';
import type { SkillDef } from '../../skills/Skill';
import type { Element } from '../../status/Status';
import type { AnimalLook } from '../../players/models';

/** 캐릭터 id. 온라인 메시지·저장 데이터·지팡이·강화의 `for`에 그대로 쓰인다 */
export type CharacterId = 'fire' | 'ice' | 'warrior' | 'nova' | 'terra' | 'wind' | 'owl' | 'octo' | 'turtle' | 'raccoon';

/**
 * 지형·퍼즐을 넘는 능력. 모든 캐릭터가 모든 장애물을 넘을 수 있고, 원소마다 방법과 속도만 다르다.
 * 얼음: melt 녹임 · shatter 얼음끼리 공명 · smash 부숨 · crack 낙뢰 균열 · erode 바람 칼날로 깎음
 * 강: freeze 얼려서 다리 · bridge 증발/징검돌 · blink 점멸 · glide 활공 · leap 대시·돌진으로 도약
 * 횃불: ignite 불 붙이기 · windblock 바람 막기
 */
export type Ability = 'melt' | 'shatter' | 'smash' | 'crack' | 'erode' | 'freeze' | 'bridge' | 'blink' | 'glide' | 'leap' | 'ignite' | 'windblock';

/** AI 동료가 스킬을 쓸 때 보는 정보 */
export interface AiView {
  /** 가장 가까운 목표까지 거리 */
  td: number;
  /** 3칸 안에 있는 적 수 */
  near: number;
  /** 스킬 1·2·3 쿨타임이 끝났는가 */
  ready: [boolean, boolean, boolean?];
}

export interface CharacterAi {
  /** 근접 캐릭터면 적에게 붙고, 아니면 keep 거리를 유지한다 */
  melee: boolean;
  keep: number;
  /** 쓸 스킬(1·2)과 다음 스킬까지 쉬는 시간. 안 쓰면 null */
  skill(v: AiView): [1 | 2, number] | null;
}

export interface CharacterDef {
  id: CharacterId;
  /** 캐릭터 이름 (스토리·선택 화면) */
  name: string;
  /** 게임 안에서 부르는 이름 (HUD·안내 문구) */
  title: string;
  icon: string;
  role: string;
  desc: string;
  element: Element;
  /** 능력치는 config에서 가져온다 */
  stats: { hp: number; speed: number; color: number; ultPerDamage: number; armor?: number };
  /** [기본 공격, 스킬1, 스킬2, 스킬3] + 궁극기 (롤의 Q·E·C + R) */
  skills: [SkillDef, SkillDef, SkillDef, SkillDef];
  ult: SkillDef;
  /** 동물 모양 (기본 모델). 고유 모델·동작이 있는 캐릭터는 create로 직접 만든다 */
  look?: AnimalLook;
  create?(index: number): Player;
  ai: CharacterAi;
  /** 던전 퍼즐: 생성기는 '이 짝이 넘을 수 있는가'를 이 목록으로 판단한다 (content/terrain.ts) */
  abilities: Ability[];
  /** 화면 표시: 조준 커서 색, 캐릭터가 들고 다니는 빛의 색·세기 */
  ui: { cursor: number; light: number; lightColor: number };
  /** 해금 조건: 이 층의 보스를 쓰러뜨리면 열린다. 없으면 처음부터 열림 */
  unlock?: { floor: number; text: string };
}
