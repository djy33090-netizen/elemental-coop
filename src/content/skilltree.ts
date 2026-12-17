// 🌳 스킬트리: 판 안에서 레벨이 오를 때마다 캐릭터별 '이지선다'(둘 중 하나)를 고른다.
// 스킬2(Lv2)·패시브(Lv4)·궁극기(Lv5)는 저절로 배우고, 레벨 2~10마다 갈래 하나씩 고른다 — 안 고른 쪽은 이번 판에 다시 안 나온다.
// 어떤 갈래가 몇 레벨에 나올지는 판 시드 + 캐릭터 성향으로 정한다 (duelOrder). 효과는 각 스킬 코드가 p.has('up1') 같은 표시를 보고 바꾼다.
// 수치는 config.tree.
import type { CharacterId } from './characters/types';
import type { UpgradeDef } from './types';
import type { Player } from '../players/Player';
import { CONFIG } from '../config';

/** 트리에서 얻는 것 (Player.tree에 들어가는 표시) */
export type TreeFlag = 'skill2' | 'up1' | 'passive' | 'ult' | 'up2' | 'v1a' | 'v1b' | 'v2a' | 'v2b' | 'coop' | 'ult+'
  | 'ultq' | 'bond' | 'atk' | 'hp' | 'cdr' | 'spd' | 'elem' | 'area' | 'regen' | 'guard'
  /** 🛤️ 두 갈래 길: 'L3a' = 3레벨에 A 길 (content/paths) */
  | `L${number}${'a' | 'b'}`;

/** 저절로 배우는 것 */
export interface TreeStep { lv: number; kind: 'auto'; flag: TreeFlag }
export const TREE_STEPS: TreeStep[] = [
  { lv: 2, kind: 'auto', flag: 'skill2' },
  { lv: 4, kind: 'auto', flag: 'passive' },
  { lv: 5, kind: 'auto', flag: 'ult' },
];
export const MAX_LEVEL = 10;

/** ⚔️ 이지선다: 둘 중 하나만 (안 고른 쪽은 이번 판에서 사라진다) */
export type DuelCat = 'skill' | 'stat' | 'ult' | 'team';
export interface Duel { id: string; cat: DuelCat; minLv: number; a: TreeFlag; b: TreeFlag }
export const DUELS: Duel[] = [
  { id: 'sk1', cat: 'skill', minLv: 2, a: 'v1a', b: 'v1b' },
  { id: 'sk2', cat: 'skill', minLv: 3, a: 'v2a', b: 'v2b' },
  { id: 'skUp', cat: 'skill', minLv: 3, a: 'up1', b: 'up2' },
  { id: 'ult', cat: 'ult', minLv: 6, a: 'ult+', b: 'ultq' },
  { id: 'team', cat: 'team', minLv: 6, a: 'coop', b: 'bond' },
  { id: 'st1', cat: 'stat', minLv: 2, a: 'atk', b: 'hp' },
  { id: 'st2', cat: 'stat', minLv: 2, a: 'cdr', b: 'spd' },
  { id: 'st3', cat: 'stat', minLv: 2, a: 'elem', b: 'area' },
  { id: 'st4', cat: 'stat', minLv: 2, a: 'regen', b: 'guard' },
];

export interface TreeText { name: string; desc: string }
export interface CharTree {
  /** 스킬1·스킬2가 몇 번 칸인가 (Q=1, E=2). 찌릿은 낙뢰가 스킬1 */
  s1: 1 | 2;
  s2: 1 | 2;
  up1: TreeText; up2: TreeText;
  v1: [TreeText, TreeText];
  v2: [TreeText, TreeText];
  ultUp: TreeText;
  /** 이 캐릭터에게 먼저 나오기 쉬운 갈래 (성향) */
  likes: string[];
}

export const TREES: Record<CharacterId, CharTree> = {
  fire: {
    s1: 1, s2: 2,
    up1: { name: '화염구 2연발', desc: '화염구가 두 발 나간다' },
    up2: { name: '오래 타는 잔불', desc: '불길 대시의 불길이 2배 오래 남는다' },
    v1: [{ name: '분열 화염구', desc: '화염구가 터지면 작은 불꽃 6개로 갈라진다' }, { name: '지옥불 구덩이', desc: '화염구가 터진 자리에 불바다가 남는다' }],
    v2: [{ name: '점화 돌진', desc: '불길 대시로 지나가는 적에게 피해 + 화상' }, { name: '불새', desc: '불길 대시가 끝나는 자리에서 불새가 터진다' }],
    ultUp: { name: '유성우', desc: '메테오가 떨어진 뒤 작은 운석이 쏟아진다' },
    likes: ['sk1', 'st1'],
  },
  ice: {
    s1: 1, s2: 2,
    up1: { name: '고드름 3갈래', desc: '고드름 창이 3갈래로 나간다' },
    up2: { name: '두꺼운 얼음벽', desc: '얼음벽이 2칸 더 길고 2배 단단하다' },
    v1: [{ name: '관통 얼음창', desc: '고드름 창이 1.6배 멀리 꿰뚫고 피해 +50%' }, { name: '얼음 감옥', desc: '고드름 창에 맞은 적이 바로 얼어붙는다' }],
    v2: [{ name: '가시 성벽', desc: '얼음벽 옆의 적에게 가시가 솟아 피해 + 냉기' }, { name: '반사벽', desc: '얼음벽에 맞은 적 투사체가 되돌아간다' }],
    ultUp: { name: '전체 빙결', desc: '블리자드가 끝날 때 안의 적이 모두 얼어붙는다' },
    likes: ['sk2', 'st3'],
  },
  warrior: {
    s1: 1, s2: 2,
    up1: { name: '돌진 2회 충전', desc: '방패 돌진을 연달아 두 번 쓸 수 있다' },
    up2: { name: '버티는 도발', desc: '도발 중 받는 피해가 더 줄어든다' },
    v1: [{ name: '연쇄 돌진', desc: '돌진으로 적을 맞히면 쿨타임이 바로 줄어든다' }, { name: '방패 밀치기', desc: '돌진 끝에 앞쪽 적을 크게 밀쳐 낸다' }],
    v2: [{ name: '함성', desc: '도발할 때 주변 적이 잠깐 기절한다' }, { name: '수호의 포효', desc: '도발할 때 동료에게 보호막' }],
    ultUp: { name: '세 갈래 가르기', desc: '대지 가르기가 세 갈래로 갈라진다' },
    likes: ['st4', 'skUp'],
  },
  nova: {
    s1: 2, s2: 1,
    up1: { name: '낙뢰 2줄기', desc: '낙뢰가 두 번 내리친다' },
    up2: { name: '전기 덫', desc: '점멸로 떠난 자리에 전기 덫이 남는다' },
    v1: [{ name: '낙뢰 비', desc: '낙뢰 주변에 작은 번개가 비처럼 떨어진다' }, { name: '천둥 기둥', desc: '낙뢰 자리에 번개 기둥이 남아 계속 감전' }],
    v2: [{ name: '번개 꼬리', desc: '점멸한 길을 따라 번개가 지나가며 피해' }, { name: '이중 점멸', desc: '점멸을 연달아 두 번 쓸 수 있다' }],
    ultUp: { name: '번개 2배', desc: '번개 폭풍에서 떨어지는 번개가 2배' },
    likes: ['st2', 'sk1'],
  },
  terra: {
    s1: 1, s2: 2,
    up1: { name: '균열 2갈래', desc: '땅 가르기가 두 갈래로 뻗는다' },
    up2: { name: '갑옷 파편', desc: '대지 갑옷이 끝날 때 주변 적에게 돌 파편' },
    v1: [{ name: '지진 고리', desc: '땅 가르기 끝에서 둥근 지진이 퍼진다' }, { name: '가시 바위', desc: '땅 가르기 돌가시가 더 크고 아프다' }],
    v2: [{ name: '바위 감옥', desc: '대지 갑옷을 쓰면 가까운 적이 바위에 갇힌다(기절)' }, { name: '함께 쓰는 갑옷', desc: '동료도 토리와 같은 크기의 갑옷을 받는다' }],
    ultUp: { name: '두 번 붕괴', desc: '대지 붕괴가 한 번 더 무너진다' },
    likes: ['st4', 'sk2'],
  },
  wind: {
    s1: 1, s2: 2,
    up1: { name: '돌풍 2연타', desc: '돌풍이 한 번 더 몰아친다' },
    up2: { name: '회오리 둘', desc: '회오리가 두 개 나간다' },
    v1: [{ name: '끌어당기는 돌풍', desc: '돌풍이 적을 밀지 않고 앞으로 끌어당긴다' }, { name: '칼바람', desc: '돌풍 피해 2배, 넓이는 조금 좁게' }],
    v2: [{ name: '회오리 길', desc: '회오리가 1.8배 멀리 나아간다' }, { name: '날개 회오리', desc: '회오리가 더 크고 더 세게 끌어당긴다' }],
    ultUp: { name: '긴 폭풍의 눈', desc: '폭풍의 눈이 2배 오래 간다' },
    likes: ['st2', 'st3'],
  },
  owl: {
    s1: 1, s2: 2,
    up1: { name: '화살 더', desc: '세 갈래 화살이 2발 더' },
    up2: { name: '깃털 더', desc: '날개 도약 깃털이 더 세게 터진다' },
    v1: [{ name: '꿰뚫는 화살', desc: '화살이 줄 위 적을 모두 꿰뚫는다' }, { name: '정조준', desc: '4발마다 치명타' }],
    v2: [{ name: '올빼미 눈', desc: '원 안 적이 더 아프게 맞는다' }, { name: '날개 도약', desc: '뒤로 뛰며 깃털을 남긴다' }],
    ultUp: { name: '긴 화살비', desc: '화살비가 더 오래 내린다' },
    likes: ['st2', 'sk1'],
  },
  octo: {
    s1: 1, s2: 2,
    up1: { name: '물대포 한 줄 더', desc: '물대포가 한 줄 더 나간다' },
    up2: { name: '진한 먹물', desc: '먹물이 더 오래 간다' },
    v1: [{ name: '물대포', desc: '꿰뚫는 굵은 물줄기' }, { name: '큰 물결', desc: '부채꼴로 밀어내는 물결' }],
    v2: [{ name: '먹물', desc: '원 안 적이 앞을 못 본다' }, { name: '거품 감옥', desc: '원 안 적을 거품에 가둔다' }],
    ultUp: { name: '큰 해일', desc: '해일이 더 넓어진다' },
    likes: ['st2', 'sk1'],
  },
  turtle: {
    s1: 1, s2: 2,
    up1: { name: '넓은 샘', desc: '치유의 샘이 더 넓어진다' },
    up2: { name: '두꺼운 방패', desc: '물 방패가 더 많이 막는다' },
    v1: [{ name: '치유의 샘', desc: '원 안 동료가 낫는다' }, { name: '등껍질 굴리기', desc: '굴러가며 적을 밀어낸다' }],
    v2: [{ name: '물 방패', desc: '나와 짝에게 보호막' }, { name: '등껍질 숨기', desc: '나에게 큰 보호막' }],
    ultUp: { name: '큰 생명의 비', desc: '생명의 비가 더 넓게 내린다' },
    likes: ['st2', 'sk1'],
  },
  raccoon: {
    s1: 1, s2: 2,
    up1: { name: '함정 하나 더', desc: '바나나 함정을 하나 더 놓는다' },
    up2: { name: '큰 상자', desc: '깜짝 상자가 더 넓게 끌어당긴다' },
    v1: [{ name: '바나나 함정', desc: '밟은 적이 미끄러져 기절' }, { name: '연막탄', desc: '원 안 적이 앞을 못 본다' }],
    v2: [{ name: '깜짝 상자', desc: '적을 끌어당기고 터진다' }, { name: '재주넘기', desc: '뒤로 넘으며 폭죽을 남긴다' }],
    ultUp: { name: '더 큰 불꽃놀이', desc: '폭죽이 더 많이 떨어진다' },
    likes: ['st2', 'sk1'],
  },
};

const D = () => CONFIG.tree.duel;
const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
/** 모든 캐릭터가 같이 쓰는 능력치 갈래 */
const STAT_TEXT = {
  get ultq() { return { name: '⚡ 빠른 궁극기', desc: `궁극기 게이지가 ${pc(D().ultq)} 빨리 찬다` }; },
  get bond() { return { name: '🤝 곁에 있는 힘', desc: `짝이 ${D().bond.range}칸 안에 있으면 주는 피해 +${pc(D().bond.damage)}` }; },
  get atk() { return { name: '🗡️ 더 세게', desc: `모든 피해 +${pc(D().atk)}` }; },
  get hp() { return { name: '❤️ 더 튼튼하게', desc: `최대 체력 +${pc(D().hp)}` }; },
  get cdr() { return { name: '⏳ 더 자주', desc: `스킬 쿨타임 -${pc(D().cdr)}` }; },
  get spd() { return { name: '👟 더 빠르게', desc: `이동 +${pc(D().speed)} · 기본 공격 속도 +${pc(D().attackSpeed)}` }; },
  get elem() { return { name: '🔥 더 진한 원소', desc: `화상 피해 +${pc(D().burn)} · 빙결 시간 +${pc(D().freeze)}` }; },
  get area() { return { name: '🌀 더 넓게', desc: `스킬 범위 +${pc(D().area)}` }; },
  get regen() { return { name: '🌱 되살아나는 몸', desc: `초당 체력 ${D().regen} 회복` }; },
  get guard() { return { name: '🛡️ 단단한 마음', desc: `받는 피해 -${pc(D().guard)}` }; },
};

/** 갈래를 배울 때 바로 붙는 능력치 (고를 때 한 번, 이어하기는 고른 기록(upLog)을 다시 적용할 때 한 번) */
export function applyTreeStat(p: Player, flag: TreeFlag) {
  const d = D(), m = p.mods;
  switch (flag) {
    case 'atk': m.damage *= d.atk; break;
    case 'hp': { const add = Math.round(p.maxHp * (d.hp - 1)); p.maxHp += add; p.hp += add; break; }
    case 'cdr': for (const s of p.slots.slice(1)) m.cd[s.def.id] = (m.cd[s.def.id] ?? 1) * d.cdr; break;
    case 'spd': m.speed *= d.speed; m.attackSpeed *= d.attackSpeed; break;
    case 'elem': m.burnDmg *= d.burn; m.freezeTime *= d.freeze; break;
    case 'area': m.areaMul *= d.area; break;
    case 'regen': m.regen += d.regen; break;
    case 'ultq': m.ultCharge *= d.ultq; break;
  }
}

/** 판 시드로 섞는 작은 난수 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/**
 * ⚔️ 이지선다 순서 알고리즘: 레벨 2~10에 갈래 9개를 하나씩 놓는다.
 * - 아직 못 나오는 갈래(minLv)는 건너뛴다 (스킬2 갈래는 Lv3부터, 궁극기·합심 갈래는 Lv6부터)
 * - 바로 앞과 같은 종류(스킬/능력치)는 덜 나오게 → 스킬 고르기와 능력치 고르기가 번갈아
 * - 캐릭터 성향(likes)에 있는 갈래는 더 일찍 나오기 쉽게
 * - 궁극기를 배운 뒤(Lv6~)에는 궁극기·합심 갈래가 먼저 나오기 쉽게
 * 같은 판·같은 캐릭터면 언제나 같은 순서 (이어하기·친구 폰이 같다)
 */
export function duelOrder(kind: CharacterId, seed: number, index = 0): Duel[] {
  const W = D().weights, r = rng(seed ^ hashStr(kind) ^ Math.imul(index + 1, 0x9e3779b1));
  const likes = TREES[kind].likes;
  const left = DUELS.slice(), out: Duel[] = [];
  let last: DuelCat | '' = '';
  for (let lv = 2; lv <= MAX_LEVEL && left.length; lv++) {
    let cand = left.filter((d) => d.minLv <= lv);
    if (!cand.length) cand = left;
    const wt = cand.map((d) => (d.cat === 'skill' ? W.skill : 1) * (d.cat === last ? W.same : 1) * (likes.includes(d.id) ? W.like : 1) * ((d.cat === 'ult' || d.cat === 'team') && lv >= 6 ? W.late : 1));
    let x = r() * wt.reduce((a, b) => a + b, 0), k = 0;
    while (k < cand.length - 1 && (x -= wt[k]) > 0) k++;
    const d = cand[k];
    out.push(d); left.splice(left.indexOf(d), 1); last = d.cat;
  }
  return out;
}
/** 이 캐릭터가 지금 고를 갈래 (이미 고른 갈래는 건너뛴다) */
export function nextDuel(p: Player, seed: number): Duel | null {
  return duelOrder(p.kind, seed, p.index).find((d) => !p.has(d.a) && !p.has(d.b)) ?? null;
}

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
    default: return STAT_TEXT[flag as keyof typeof STAT_TEXT];
  }
}

/** 갈래 고르기를 강화 카드 모양으로 (메뉴·온라인·저장이 강화와 같은 길을 쓴다). id = tree:캐릭터:표시 */
export function treeCard(kind: CharacterId, flag: TreeFlag): UpgradeDef {
  // 이번 레벨에 고를 것이 없는 쪽 (저절로 넘어간다)
  if ((flag as string) === 'skip') return { id: `tree:${kind}:skip`, name: '✔ 이번엔 쉬어요', desc: '이번 레벨에 고를 것이 없어요', for: kind, apply: () => {} };
  const t = stepText(kind, flag, { s1: '', s2: '', ult: '', passive: '' });
  return {
    id: `tree:${kind}:${flag}`, name: /^\p{Extended_Pictographic}/u.test(t.name) ? t.name : `🌳 ${t.name}`, desc: t.desc, for: kind, once: true,
    apply: (p: Player) => { applyTreeStat(p, flag); p.tree.add(flag); },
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
