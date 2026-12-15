// 🌳 스킬트리: 판 안에서 레벨이 오르면 정해진 순서로 스킬을 배운다 (모든 캐릭터 공통 틀).
// 판이 시작되면 기본 공격 + 스킬1만 있다. 효과는 각 스킬 코드가 p.has('up1') 같은 표시를 보고 바꾼다.
// 수치는 config.tree.
import type { CharacterId } from './characters/types';
import type { UpgradeDef } from './types';
import type { Player } from '../players/Player';

/** 트리에서 얻는 것 (Player.tree에 들어가는 표시) */
export type TreeFlag = 'skill2' | 'up1' | 'passive' | 'ult' | 'up2' | 'v1a' | 'v1b' | 'v2a' | 'v2b' | 'coop' | 'ult+';

/** 레벨마다 얻는 것. 7·8레벨은 둘 중 하나를 고른다 */
export type TreeStep = { lv: number; kind: 'auto'; flag: TreeFlag } | { lv: number; kind: 'pick'; flags: [TreeFlag, TreeFlag] };
export const TREE_STEPS: TreeStep[] = [
  { lv: 2, kind: 'auto', flag: 'skill2' },
  { lv: 3, kind: 'auto', flag: 'up1' },
  { lv: 4, kind: 'auto', flag: 'passive' },
  { lv: 5, kind: 'auto', flag: 'ult' },
  { lv: 6, kind: 'auto', flag: 'up2' },
  { lv: 7, kind: 'pick', flags: ['v1a', 'v1b'] },
  { lv: 8, kind: 'pick', flags: ['v2a', 'v2b'] },
  { lv: 9, kind: 'auto', flag: 'coop' },
  { lv: 10, kind: 'auto', flag: 'ult+' },
];
export const MAX_LEVEL = 10;

export interface TreeText { name: string; desc: string }
export interface CharTree {
  /** 스킬1·스킬2가 몇 번 칸인가 (Q=1, E=2). 찌릿은 낙뢰가 스킬1 */
  s1: 1 | 2;
  s2: 1 | 2;
  up1: TreeText; up2: TreeText;
  v1: [TreeText, TreeText];
  v2: [TreeText, TreeText];
  ultUp: TreeText;
}

export const TREES: Record<CharacterId, CharTree> = {
  fire: {
    s1: 1, s2: 2,
    up1: { name: '화염구 2연발', desc: '화염구가 두 발 나간다' },
    up2: { name: '오래 타는 잔불', desc: '불길 대시의 불길이 2배 오래 남는다' },
    v1: [{ name: '분열 화염구', desc: '화염구가 터지면 작은 불꽃 6개로 갈라진다' }, { name: '지옥불 구덩이', desc: '화염구가 터진 자리에 불바다가 남는다' }],
    v2: [{ name: '점화 돌진', desc: '불길 대시로 지나가는 적에게 피해 + 화상' }, { name: '불새', desc: '불길 대시가 끝나는 자리에서 불새가 터진다' }],
    ultUp: { name: '유성우', desc: '메테오가 떨어진 뒤 작은 운석이 쏟아진다' },
  },
  ice: {
    s1: 1, s2: 2,
    up1: { name: '고드름 3갈래', desc: '고드름 창이 3갈래로 나간다' },
    up2: { name: '두꺼운 얼음벽', desc: '얼음벽이 2칸 더 길고 2배 단단하다' },
    v1: [{ name: '관통 얼음창', desc: '고드름 창이 1.6배 멀리 꿰뚫고 피해 +50%' }, { name: '얼음 감옥', desc: '고드름 창에 맞은 적이 바로 얼어붙는다' }],
    v2: [{ name: '가시 성벽', desc: '얼음벽 옆의 적에게 가시가 솟아 피해 + 냉기' }, { name: '반사벽', desc: '얼음벽에 맞은 적 투사체가 되돌아간다' }],
    ultUp: { name: '전체 빙결', desc: '블리자드가 끝날 때 안의 적이 모두 얼어붙는다' },
  },
  warrior: {
    s1: 1, s2: 2,
    up1: { name: '돌진 2회 충전', desc: '방패 돌진을 연달아 두 번 쓸 수 있다' },
    up2: { name: '버티는 도발', desc: '도발 중 받는 피해가 더 줄어든다' },
    v1: [{ name: '연쇄 돌진', desc: '돌진으로 적을 맞히면 쿨타임이 바로 줄어든다' }, { name: '방패 밀치기', desc: '돌진 끝에 앞쪽 적을 크게 밀쳐 낸다' }],
    v2: [{ name: '함성', desc: '도발할 때 주변 적이 잠깐 기절한다' }, { name: '수호의 포효', desc: '도발할 때 동료에게 보호막' }],
    ultUp: { name: '세 갈래 가르기', desc: '대지 가르기가 세 갈래로 갈라진다' },
  },
  nova: {
    s1: 2, s2: 1,
    up1: { name: '낙뢰 2줄기', desc: '낙뢰가 두 번 내리친다' },
    up2: { name: '전기 덫', desc: '점멸로 떠난 자리에 전기 덫이 남는다' },
    v1: [{ name: '낙뢰 비', desc: '낙뢰 주변에 작은 번개가 비처럼 떨어진다' }, { name: '천둥 기둥', desc: '낙뢰 자리에 번개 기둥이 남아 계속 감전' }],
    v2: [{ name: '번개 꼬리', desc: '점멸한 길을 따라 번개가 지나가며 피해' }, { name: '이중 점멸', desc: '점멸을 연달아 두 번 쓸 수 있다' }],
    ultUp: { name: '연쇄 2배', desc: '연쇄 폭풍이 튀는 횟수가 2배' },
  },
  terra: {
    s1: 1, s2: 2,
    up1: { name: '균열 2갈래', desc: '땅 가르기가 두 갈래로 뻗는다' },
    up2: { name: '갑옷 파편', desc: '대지 갑옷이 끝날 때 주변 적에게 돌 파편' },
    v1: [{ name: '지진 고리', desc: '땅 가르기 끝에서 둥근 지진이 퍼진다' }, { name: '가시 바위', desc: '땅 가르기 돌가시가 더 크고 아프다' }],
    v2: [{ name: '바위 감옥', desc: '대지 갑옷을 쓰면 가까운 적이 바위에 갇힌다(기절)' }, { name: '함께 쓰는 갑옷', desc: '동료도 토리와 같은 크기의 갑옷을 받는다' }],
    ultUp: { name: '두 번 붕괴', desc: '대지 붕괴가 한 번 더 무너진다' },
  },
  wind: {
    s1: 1, s2: 2,
    up1: { name: '돌풍 2연타', desc: '돌풍이 한 번 더 몰아친다' },
    up2: { name: '회오리 둘', desc: '회오리가 두 개 나간다' },
    v1: [{ name: '끌어당기는 돌풍', desc: '돌풍이 적을 밀지 않고 앞으로 끌어당긴다' }, { name: '칼바람', desc: '돌풍 피해 2배, 넓이는 조금 좁게' }],
    v2: [{ name: '회오리 길', desc: '회오리가 1.8배 멀리 나아간다' }, { name: '날개 회오리', desc: '회오리가 더 크고 더 세게 끌어당긴다' }],
    ultUp: { name: '긴 폭풍의 눈', desc: '폭풍의 눈이 2배 오래 간다' },
  },
};

/** 이 레벨에 얻는 것의 이름 (레벨업 알림·트리 화면) */
export function stepText(kind: CharacterId, flag: TreeFlag, skillNames: { s1: string; s2: string; ult: string; passive: string }): TreeText {
  const t = TREES[kind];
  switch (flag) {
    case 'skill2': return { name: skillNames.s2, desc: '두 번째 스킬을 배운다' };
    case 'up1': return t.up1;
    case 'passive': return { name: skillNames.passive, desc: '고유 패시브가 깨어난다' };
    case 'ult': return { name: skillNames.ult, desc: '궁극기를 배운다 (둘 다 배우면 합체 궁극기도)' };
    case 'up2': return t.up2;
    case 'v1a': return t.v1[0];
    case 'v1b': return t.v1[1];
    case 'v2a': return t.v2[0];
    case 'v2b': return t.v2[1];
    case 'coop': return { name: '합심 숙련', desc: '합체 궁극기와 합심기의 위력·범위가 오른다' };
    case 'ult+': return t.ultUp;
  }
}

/** 7·8레벨 갈래 고르기를 강화 카드 모양으로 (메뉴·온라인·저장이 강화와 같은 길을 쓴다). id = tree:캐릭터:표시 */
export function treeCard(kind: CharacterId, flag: TreeFlag): UpgradeDef {
  const t = stepText(kind, flag, { s1: '', s2: '', ult: '', passive: '' });
  return {
    id: `tree:${kind}:${flag}`, name: `🌳 ${t.name}`, desc: t.desc, for: kind, once: true,
    apply: (p: Player) => { p.tree.add(flag); },
  };
}
export function treeCardById(id: string): UpgradeDef | null {
  const [tag, kind, flag] = id.split(':');
  if (tag !== 'tree' || !(kind in TREES)) return null;
  return treeCard(kind as CharacterId, flag as TreeFlag);
}
/** 이 레벨에 무엇을 얻는가 */
export const stepAt = (lv: number) => TREE_STEPS.find((s) => s.lv === lv) ?? null;
/** 레벨까지 저절로 얻는 표시 (이어하기·친구 화면) */
export function autoFlags(level: number): TreeFlag[] {
  return TREE_STEPS.filter((s) => s.lv <= level && s.kind === 'auto').map((s) => (s as { flag: TreeFlag }).flag);
}
