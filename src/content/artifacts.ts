import { CONFIG } from '../config';

// 🎒 아티팩트 정의: 이름·아이콘·등급·설명. 실제 효과는 coop/Artifacts.ts, 수치는 CONFIG.artifacts에만.

export type Rarity = 'common' | 'rare' | 'epic' | 'mid';
export type ArtifactId =
  | 'feather' | 'spring' | 'magnet' | 'bomb' | 'quake' | 'vine'
  | 'fireTotem' | 'iceTotem' | 'rod' | 'guard' | 'wind' | 'frostRing'
  | 'spirit' | 'hourglass' | 'bell' | 'bond'
  // 👑 중간보스 전용 (상자·정예에서는 안 나온다)
  | 'vineHeart' | 'wolfFang' | 'magmaShell';

export interface ArtifactDef { id: ArtifactId; name: string; icon: string; rarity: Rarity; desc: (pow: number) => string }

const A = () => CONFIG.artifacts;
const n = (v: number) => Math.round(v);

export const ARTIFACTS: Record<ArtifactId, ArtifactDef> = {
  feather: { id: 'feather', name: '바람 깃털', icon: '🪶', rarity: 'common', desc: () => `보는 방향으로 ${A().feather.dist}칸 날아가며 주변 적을 밀친다 (잠깐 무적)` },
  spring: { id: 'spring', name: '회복 샘', icon: '⛲', rarity: 'common', desc: (p) => `${A().spring.time}초 동안 샘 안의 둘 다 초당 ${n(A().spring.heal * p)} 회복` },
  magnet: { id: 'magnet', name: '자석 부적', icon: '🧲', rarity: 'common', desc: () => `주변 적을 내 앞으로 끌어모은다 — 짝의 범위 공격과 함께!` },
  bomb: { id: 'bomb', name: '화염 폭탄', icon: '💣', rarity: 'common', desc: (p) => `앞쪽에 폭탄을 던져 ${n(A().bomb.damage * p)} 불 피해 + 화상` },
  quake: { id: 'quake', name: '대지 울림', icon: '🪨', rarity: 'common', desc: (p) => `내 주변에 ${n(A().quake.damage * p)} 대지 피해 + 기절` },
  vine: { id: 'vine', name: '덩굴 덫', icon: '🌿', rarity: 'common', desc: (p) => `앞쪽 땅에서 덩굴이 솟아 ${(A().vine.stun * p).toFixed(1)}초 묶는다` },
  fireTotem: { id: 'fireTotem', name: '불 토템', icon: '🔥', rarity: 'rare', desc: (p) => `${A().fireTotem.time}초 동안 주변 적을 태운다 (0.5초마다 ${n(A().fireTotem.damage * p)})` },
  iceTotem: { id: 'iceTotem', name: '얼음 토템', icon: '❄️', rarity: 'rare', desc: () => `${A().iceTotem.time}초 동안 주변 적을 얼린다 — 짝의 불·강타와 반응!` },
  rod: { id: 'rod', name: '피뢰침', icon: '⚡', rarity: 'rare', desc: (p) => `${A().rod.time}초 동안 가까운 적에게 번개 (${n(A().rod.damage * p)})` },
  guard: { id: 'guard', name: '수호 부적', icon: '🛡️', rarity: 'rare', desc: (p) => `둘 다 ${A().guard.time}초 동안 보호막 ${n(A().guard.shield * p)}` },
  wind: { id: 'wind', name: '바람 항아리', icon: '🌀', rarity: 'rare', desc: () => `주변 적을 멀리 날려 보낸다 (휩쓸림)` },
  frostRing: { id: 'frostRing', name: '서리 고리', icon: '🧊', rarity: 'rare', desc: () => `내 주변 적을 한 번에 얼린다` },
  spirit: { id: 'spirit', name: '소환 정령', icon: '👻', rarity: 'epic', desc: (p) => `${A().spirit.time}초 동안 정령이 따라다니며 내 원소로 공격 (${n(A().spirit.damage * p)})` },
  hourglass: { id: 'hourglass', name: '시간 모래시계', icon: '⏳', rarity: 'epic', desc: (p) => `둘 다 스킬 쿨타임 -${(A().hourglass.cut * p).toFixed(1)}초 · 궁극기 +${n(A().hourglass.ult * p)}` },
  bell: { id: 'bell', name: '공명 종', icon: '🔔', rarity: 'epic', desc: () => `주변 적에게 나와 짝의 원소를 함께 입힌다 → 바로 원소 반응!` },
  bond: { id: 'bond', name: '짝꿍 끈', icon: '💞', rarity: 'epic', desc: (p) => `짝 곁으로 순간이동하고 둘 다 ${n(A().bond.heal * p)} 회복` },
  vineHeart: { id: 'vineHeart', name: '덩굴 심장', icon: '🌱', rarity: 'mid', desc: (p) => `주변 적을 모두 덩굴로 ${(A().vineHeart.stun * p).toFixed(1)}초 묶고 가시 피해 ${n(A().vineHeart.damage * p)} · 묶은 적 하나마다 둘 다 ${n(A().vineHeart.heal * p)} 회복 (덩굴 사냥꾼)` },
  wolfFang: { id: 'wolfFang', name: '서리 송곳니', icon: '🦷', rarity: 'mid', desc: (p) => `보는 방향으로 ${A().wolfFang.dist}칸 질주 — 길 위의 적에게 얼음 피해 ${n(A().wolfFang.damage * p)} + 지나간 길이 얼어붙는다 (서리 늑대 우두머리)` },
  magmaShell: { id: 'magmaShell', name: '용암 등껍질', icon: '🐚', rarity: 'mid', desc: (p) => `둘 다 보호막 ${n(A().magmaShell.shield * p)} + ${A().magmaShell.time}초 동안 내 주변 적을 태운다 (용암 거북)` },
};

export const ARTIFACT_IDS = Object.keys(ARTIFACTS) as ArtifactId[];
export const RARITY_NAME: Record<Rarity, string> = { common: '보통', rare: '희귀', epic: '영웅', mid: '중간보스' };
/** 무작위로 나오는 것 (중간보스 전용은 뺀다) */
export const DROP_IDS = ARTIFACT_IDS.filter((id) => ARTIFACTS[id].rarity !== 'mid');

/** 등급·레벨에 따른 위력 배율 */
export function artPower(id: ArtifactId, lv: number) {
  const C = CONFIG.artifacts;
  return C.rarityMul[ARTIFACTS[id].rarity] * (1 + (Math.min(C.lvMax, lv) - 1) * C.perLv);
}
export const artCd = (id: ArtifactId) => (CONFIG.artifacts as unknown as Record<ArtifactId, { cd: number }>)[id].cd;
