// 콘텐츠 데이터의 모양. 새 지팡이·유물·세트·강화는 이 모양대로 content/ 파일에 항목만 추가하면 된다.
import type { Player, PlayerKind } from '../players/Player';
import type { World } from '../core/World';
import type { SkillDef } from '../skills/Skill';

export type Rarity = 'common' | 'rare' | 'legend';

/** 메뉴 카드로 보여 줄 수 있는 선택지 (강화·유물 공통) */
export interface Choice {
  id: string;
  name: string;
  desc: string;
  icon?: string;
  coop?: boolean;
  rarity?: Rarity;
}

/** 지팡이 = 기본 발사를 바꾸는 스킬 */
export interface StaffDef extends SkillDef {
  for: Extract<PlayerKind, 'fire' | 'ice'>;
  /** 지팡이 이름 (캐릭터 선택 화면) */
  title: string;
  desc: string;
}

/**
 * 유물 효과 키. 게임 코드는 이 이름으로만 유물을 확인한다.
 * 새 키를 만들면 그 효과를 쓰는 곳 한 군데에 코드가 필요하고, 기존 키를 쓰는 유물은 데이터만 추가하면 된다.
 */
export type EffectKey =
  | 'fireballSplit' // 화염구 추가 개수
  | 'burnBonus' // 화상 시간 +초
  | 'freezeBonus' // 빙결 시간 +초
  | 'chillExtra' // 냉기를 걸 때 추가 1스택 확률
  | 'freezeSpread' // 빙결될 때 주변 적에게 냉기 (반지름)
  | 'burnExplode' // 화상 입은 적이 죽으면 폭발 (피해)
  | 'lifeOnHit' // 근접 공격 적중 시 회복
  | 'berserk' // HP 50% 이하일 때 공격 속도 +비율
  | 'dodgeEmpower' // 회피 후 다음 기본 공격 피해 배율 (+비율)
  | 'dodgeCd' // 회피 쿨타임 감소 비율
  | 'selfRevive' // 층마다 한 번, 쓰러지면 스스로 일어남 (HP 비율)
  | 'steamChain' // 증기 폭발이 옆 적에게 연쇄 (횟수)
  | 'together' // 동료와 가까이 있으면 공격력 +비율
  | 'reviveShield' // 부활한 동료 무적 시간 (초)
  | 'fusionReset' // 합체 궁극기 후 둘 다 쿨타임 초기화
  | 'obsidian'; // 흑요석 반응 해금 (세트 효과)

export type Effects = Partial<Record<EffectKey, number>>;

export interface RelicDef extends Choice {
  icon: string;
  rarity: Rarity;
  /** 누가 얻을 수 있나. coop 유물은 한 사람이 골라도 둘 다에게 적용 */
  for: PlayerKind | 'any';
  coop?: boolean;
  effects?: Effects;
  /** 얻는 순간 한 번 적용하는 능력치 변화 */
  apply?(p: Player, w: World): void;
}

/** 세트: needs의 유물을 (둘이 합쳐서) 모두 모으면 effects가 켜진다 */
export interface RelicSetDef {
  id: string;
  name: string;
  icon: string;
  desc: string;
  needs: string[];
  effects: Effects;
}

export interface UpgradeDef extends Choice {
  for: PlayerKind | 'both';
  coop?: boolean;
  once?: boolean;
  /** 이 지팡이를 들고 있을 때만 나온다 */
  staff?: string;
  /** 강화 세트 (같은 세트 3개를 모으면 보너스) */
  set?: UpgradeSet;
  /** 짝꿍 카드: 이 두 캐릭터가 함께일 때만 나온다 */
  pair?: [PlayerKind, PlayerKind];
  /** 전설 카드: 이 세트 카드를 legendNeed장 이상 모았을 때만 나온다 (늘 전설 등급) */
  legendOf?: UpgradeSet;
  apply(p: Player, w: World): void;
}

export type UpgradeSet = 'power' | 'guard' | 'swift' | 'elem' | 'coop';
