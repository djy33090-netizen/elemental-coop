// ⭐ 숙련 레벨: 스킬트리(Lv10)를 다 채운 뒤에도 레벨이 계속 오르고, 오를 때마다 강화 둘 중 하나를 고른다.
// 공격력·평타·스킬 충전·쿨타임·체력·궁극기·범위. 스킬 충전만 한 번, 나머지는 계속 겹친다. 수치는 config.mastery.
// 카드 id = mast:캐릭터:종류 (강화 메뉴·온라인·이어하기가 강화 카드와 같은 길을 쓴다)
import { CONFIG } from '../config';
import type { CharacterId } from './characters/types';
import type { UpgradeDef } from './types';
import type { Player } from '../players/Player';

export type MasteryId = 'power' | 'basic' | 'charge' | 'cdr' | 'hp' | 'ultq' | 'area' | 'count';
export const MASTERY_IDS: MasteryId[] = ['power', 'basic', 'charge', 'cdr', 'hp', 'ultq', 'area', 'count'];

const M = () => CONFIG.mastery;
const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;

const TEXT: Record<MasteryId, () => { name: string; desc: string }> = {
  power: () => ({ name: '💥 공격력 강화', desc: `모든 피해 +${pc(M().power)}` }),
  basic: () => ({ name: '🗡️ 평타 강화', desc: `기본 공격 피해 +${pc(M().basicDmg)} · 공격 속도 +${pc(M().basicRate)}` }),
  charge: () => ({ name: '🔋 스킬 충전 +1', desc: '두 스킬을 연달아 두 번씩 쓸 수 있다 (한 번만)' }),
  cdr: () => ({ name: '⏱️ 쿨타임 감소', desc: `모든 스킬 쿨타임 -${Math.round(M().cdr * 100)}%` }),
  hp: () => ({ name: '❤️ 체력 강화', desc: `최대 체력 +${pc(M().hp)} (바로 회복)` }),
  ultq: () => ({ name: '🌟 궁극기 충전', desc: `궁극기 게이지가 ${pc(M().ultq)} 빨리 찬다` }),
  area: () => ({ name: '🌀 범위 강화', desc: `스킬 범위 +${pc(M().area)}` }),
  count: () => ({ name: '✳️ 발사 개수 +1', desc: '기본 공격이 한 갈래 더 나간다' }),
};

/** 숙련 효과를 바로 적용 (레벨업 자동 성장도 이것을 쓴다). 돌려주는 값: 화면에 띄울 이름 */
export function applyMastery(p: Player, id: MasteryId): string { apply(p, id); return TEXT[id]().name; }

function apply(p: Player, id: MasteryId) {
  const C = M(), m = p.mods;
  switch (id) {
    case 'power': m.damage *= C.power; break;
    case 'basic': m.basic *= C.basicDmg; m.attackSpeed *= C.basicRate; break;
    case 'charge': m.charges = 1; break;
    case 'cdr': m.cdAll = Math.max(C.cdFloor, m.cdAll * (1 - C.cdr)); break;
    case 'hp': { const add = Math.round(p.maxHp * (C.hp - 1)); p.maxHp += add; p.hp = p.maxHp; break; }
    case 'ultq': m.ultCharge *= C.ultq; break;
    case 'area': m.areaMul *= C.area; break;
    case 'count': m.multiShot += C.count; break;
  }
}

/** 이 강화를 더 받을 수 있는가 (충전은 한 번, 쿨타임은 바닥까지) */
function open(p: Player, id: MasteryId) {
  if (id === 'charge') return p.mods.charges <= 0;
  if (id === 'cdr') return p.mods.cdAll > M().cdFloor + 0.001;
  if (id === 'count') return false; // 고르는 카드로는 안 나온다 (자동 성장 전용)
  return true;
}

export function masteryCard(kind: CharacterId, id: MasteryId): UpgradeDef {
  const t = TEXT[id]();
  return { id: `mast:${kind}:${id}`, name: t.name, desc: `<div class="pband mast">⭐ 숙련</div>${t.desc}`, for: kind, apply: (p) => apply(p, id) };
}
export function masteryCardById(s: string): UpgradeDef | null {
  const [tag, kind, id] = s.split(':');
  if (tag !== 'mast' || !MASTERY_IDS.includes(id as MasteryId)) return null;
  return masteryCard(kind as CharacterId, id as MasteryId);
}

/** 판 시드로 섞는 작은 난수 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** 이 레벨에 내놓을 강화 둘 (판 시드·레벨·플레이어 번호로 정해져 이어하기·친구 폰이 같다) */
export function masteryChoices(p: Player, lv: number, seed: number): MasteryId[] {
  const W = M().weights, r = rng(seed ^ Math.imul(lv, 0x9e3779b1) ^ Math.imul(p.index + 7, 0x85ebca6b));
  const left = MASTERY_IDS.filter((id) => open(p, id));
  const out: MasteryId[] = [];
  while (out.length < 2 && left.length) {
    const wt = left.map((id) => W[id]);
    let x = r() * wt.reduce((a, b) => a + b, 0), k = 0;
    while (k < left.length - 1 && (x -= wt[k]) > 0) k++;
    out.push(left.splice(k, 1)[0]);
  }
  return out;
}
