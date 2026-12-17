import type { CharacterId } from '../characters/types';
import type { RegionId } from '../regions';

/**
 * 말하는 사람
 * - 캐릭터 id: 그 캐릭터 (짝이 아니면 '동료'로 등장해 같은 줄을 말한다)
 * - 'A' / 'B': 이번 판의 짝 (A = 1P)
 * - 'rage' / 'calm': 짝 중 화가 더 잘 나는 쪽 / 다른 쪽 (검은 불 장면 등)
 * - 'principal' 노을 교장 · 'demon' 녹타르 · 'resident' 주민·의용대 (name·icon을 줄마다) · 'narrator' 해설
 */
export type Speaker = CharacterId | 'A' | 'B' | 'rage' | 'calm' | 'narrator' | 'principal' | 'demon' | 'resident';
export type Emotion = 'normal' | 'happy' | 'angry' | 'sad' | 'surprised' | 'smug' | 'tired';

/** 대사 조건을 판단할 때 쓰는 상황 */
export interface StoryCtx {
  /** 이번 판의 두 캐릭터 (0 = 1P) */
  pair: CharacterId[];
  /** 두 캐릭터의 관계 단계 0~3 */
  rel: number;
  floor: number;
  /** 지금 지역 */
  region: RegionId;
  /** 이번 판에 모은 단서 수 */
  clues: number;
  /** 이번 판에 구한 지역 (치유한 주민) */
  rescued: RegionId[];
}

export interface Line {
  speaker: Speaker;
  text: string;
  emotion?: Emotion;
  /** resident: 이름과 초상화 아이콘 */
  name?: string;
  icon?: string;
  /** 말하는 캐릭터마다 다른 말투 (부록 C). 없으면 text */
  v?: Partial<Record<CharacterId, string>>;
  /** 이 줄부터 바뀌는 장면 음악 */
  music?: string;
  /** 이 조건일 때만 나오는 대사 (단서 수·짝 등) */
  condition?: (c: StoryCtx) => boolean;
}

export type StoryTrigger =
  | 'prologue' | 'progress' | 'regionEnter' | 'regionBossIntro' | 'regionBossClear' | 'afterSixth'
  | 'schoolEnter' | 'principalIntro' | 'principalPhase2' | 'principalDefeat'
  | 'gateEnter' | 'demonIntro' | 'demonPhase2' | 'demonPhase3' | 'demonFinal' | 'demonDefeat' | 'ending' | 'postCredits';

export interface Scene {
  id: string;
  trigger: StoryTrigger;
  /** 지역 장면이면 그 지역 */
  region?: RegionId;
  /** progress: 이번 판 몇 번째 지역 입장 때 */
  n?: number;
  lines: Line[];
  /** 장면 음악 (음악 파일 이름). 없으면 상황에 맞는 기본 곡 */
  music?: string;
}

/** 전투 중 말풍선이 나오는 상황 */
export type BarkEvent = 'reaction' | 'shatter' | 'partnerDown' | 'revived' | 'lowHp' | 'roomClear' | 'bossAppear' | 'puzzle'
  | 'allyJoin' | 'defense' | 'rescue' | 'heal' | 'triple' | 'rage' | 'ult';

/** 말풍선 한 줄. {p}=동료 이름, {p:이/가} 같은 꼴은 조사까지 붙인다. rel 이상일 때만 */
export type Bark = string | { text: string; rel: number };
