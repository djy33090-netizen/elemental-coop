import type { CharacterId } from '../characters/types';

/** 말하는 사람: 캐릭터 또는 해설·원소의 왕 */
export type Speaker = CharacterId | 'narrator' | 'king';
export type Emotion = 'normal' | 'happy' | 'angry' | 'sad' | 'surprised' | 'smug' | 'tired';

/** 대사 조건을 판단할 때 쓰는 상황 */
export interface StoryCtx {
  /** 이번 판의 두 캐릭터 */
  pair: CharacterId[];
  /** 두 캐릭터의 관계 단계 0~3 */
  rel: number;
  floor: number;
}

export interface Line {
  speaker: Speaker;
  text: string;
  emotion?: Emotion;
  /** 이 조건일 때만 나오는 대사 (관계 단계 등) */
  condition?: (c: StoryCtx) => boolean;
}

export type StoryTrigger = 'floorStart' | 'bossIntro' | 'bossClear';

export interface Scene {
  id: string;
  trigger: StoryTrigger;
  floor: number;
  /** 이 둘이 함께일 때만 대화 장면. 아니면 summary 한 줄로 대신한다 */
  cast: CharacterId[];
  lines: Line[];
  /** 다른 조합으로 플레이할 때 보여 줄 요약 (해설) */
  summary: string;
  /** 장면 음악 (음악 파일 이름). 없으면 상황에 맞는 기본 곡 */
  music?: string;
}

/** 전투 중 말풍선이 나오는 상황 */
export type BarkEvent = 'reaction' | 'shatter' | 'partnerDown' | 'revived' | 'lowHp' | 'roomClear' | 'bossAppear' | 'puzzle';

/** 말풍선 한 줄. {p}=동료 이름, {p:이/가} 같은 꼴은 조사까지 붙인다. rel 이상일 때만 */
export type Bark = string | { text: string; rel: number };
