// 🛤️ 두 갈래 길 스킬트리 (docs/skilltree.md): 레벨이 오를 때마다 자기 캐릭터의 A 길·B 길 중 하나를 고른다.
// 고른 것은 Player.tree에 'L3a'(3레벨 A) 같은 표시로 남고, refreshLoadout이 그 표시로 스킬 칸·궁극기를 바꾼다.
// 길 데이터는 캐릭터마다 파일 하나 (fire.ts …). 아직 길이 없는 캐릭터는 예전 이지선다(skilltree.ts duel)를 쓴다.
// 수치는 config.paths.
import { CONFIG } from '../../config';
import type { CharacterId } from '../characters/types';
import type { Player } from '../../players/Player';
import type { SkillDef } from '../../skills/Skill';
import type { UpgradeDef } from '../types';
import type { TreeFlag } from '../skilltree';
import { FIRE_PATH } from './fire';
import { ICE_PATH } from './ice';
import { WARRIOR_PATH } from './warrior';
import { NOVA_PATH } from './nova';
import { TERRA_PATH } from './terra';
import { WIND_PATH } from './wind';
import { OWL_PATH } from './owl';
import { OCTO_PATH } from './octo';
import { TURTLE_PATH } from './turtle';
import { RACCOON_PATH } from './raccoon';

export type Side = 'a' | 'b';
export type PathKind = 'skill' | 'upgrade' | 'passive' | 'ult' | 'basic' | 'pair' | 'resonance' | 'awaken';

/** 레벨마다 무엇을 고르는가 (모든 캐릭터가 같은 틀) */
export const LEVEL_KIND: PathKind[] = ['skill', 'skill', 'upgrade', 'passive', 'ult', 'upgrade', 'basic', 'pair', 'resonance', 'awaken'];
export const LEVEL_TITLE = ['첫 스킬', '둘째 스킬', '첫 스킬 강화', '패시브', '궁극기', '둘째 스킬 강화', '기본 공격', '짝 협동', '합심', '각성'];
export const PATH_MAX = 10;

export interface PathOpt {
  name: string;
  desc: string;
  icon: string;
  /** 1·2레벨: 스킬 칸에 들어가는 스킬 / 5레벨: 궁극기 */
  skill?: SkillDef;
}

export interface CharPath {
  /** 길 이름 [A, B]와 색 띠 아이콘 */
  names: [string, string];
  icons: [string, string];
  /** lv(1~10)의 A·B. 앞에서 고른 스킬·짝의 원소에 따라 내용이 바뀐다 */
  opt(lv: number, side: Side, p: Player, mate?: Player): PathOpt;
  /** 완전 각성 설명 [A, B] */
  full: [string, string];
  /** 동료 NPC(새싹반)가 고르는 기본 길 */
  ally: Side;
  /** 고른 것 → 스킬 코드가 보는 예전 표시 (화염구 2연발 'up1' 등) */
  derive(p: Player): TreeFlag[];
}

export const PATHS: Partial<Record<CharacterId, CharPath>> = { fire: FIRE_PATH, ice: ICE_PATH, warrior: WARRIOR_PATH, nova: NOVA_PATH, terra: TERRA_PATH, wind: WIND_PATH, owl: OWL_PATH, octo: OCTO_PATH, turtle: TURTLE_PATH, raccoon: RACCOON_PATH };
export const hasPath = (k: CharacterId) => !!PATHS[k];

/** refreshLoadout이 다시 계산하는 표시 (고른 것에서 나온다) */
const DERIVED: TreeFlag[] = ['skill2', 'ult', 'up1', 'up2', 'v1a', 'v1b', 'v2a', 'v2b', 'ult+', 'passive'];

export const flagOf = (lv: number, side: Side) => `L${lv}${side}` as TreeFlag;
export function pickOf(p: Player, lv: number): Side | null {
  return p.tree.has(flagOf(lv, 'a')) ? 'a' : p.tree.has(flagOf(lv, 'b')) ? 'b' : null;
}
/** 이 레벨에서 이 쪽을 골랐는가 (둘 다 받은 저주방 포함) */
export const picked = (p: Player, lv: number, side: Side) => p.tree.has(flagOf(lv, side));

/** Lv1~9에서 고른 A·B 수 */
export function pathCount(p: Player): [number, number] {
  let a = 0, b = 0;
  for (let lv = 1; lv < PATH_MAX; lv++) { if (picked(p, lv, 'a')) a++; if (picked(p, lv, 'b')) b++; }
  return [a, b];
}
/** 이 길로 완주할 수 있는가 (Lv1~9 같은 길 fullNeed번 이상) */
export function canFull(p: Player, side: Side) { return pathCount(p)[side === 'a' ? 0 : 1] >= CONFIG.paths.fullNeed; }
/** 완전 각성: 길 완주 + 10레벨도 같은 길 */
export function isFull(p: Player, side: Side) { return picked(p, PATH_MAX, side) && canFull(p, side); }

/** 아직 고르지 않은 가장 낮은 레벨 (팀 레벨까지). 없으면 0 */
/** ↩️ 되돌릴 수 있는 마지막 갈래 레벨 (가장 높은 고른 레벨. 둘 다 받았으면 0) */
export function lastPathLv(p: Player): number {
  if (!PATHS[p.kind]) return 0;
  for (let lv = PATH_MAX; lv >= 1; lv--) {
    const a = picked(p, lv, 'a'), b = picked(p, lv, 'b');
    if (a && b) return 0;
    if (a || b) return lv;
  }
  return 0;
}
export const pathName = (p: Player, side: Side) => PATHS[p.kind]?.names[side === 'a' ? 0 : 1] ?? side;

export function nextPathLv(p: Player, level: number): number {
  if (!PATHS[p.kind]) return 0;
  for (let lv = 1; lv <= Math.min(level, PATH_MAX); lv++) if (!pickOf(p, lv)) return lv;
  return 0;
}

/** 고른 것에 맞춰 스킬 칸·궁극기·예전 표시를 다시 맞춘다 (고를 때·이어하기·친구 화면) */
export function refreshLoadout(p: Player) {
  const P = PATHS[p.kind];
  if (!P) return;
  for (const f of DERIVED) p.tree.delete(f);
  const s1 = p.treeSlot('s1'), s2 = p.treeSlot('s2');
  const set = (i: number, lv: number) => {
    const side = pickOf(p, lv);
    const def = side ? P.opt(lv, side, p).skill : undefined;
    const want = def ?? p.def.skills[i];
    if (p.slots[i].def !== want) p.slots[i] = { def: want, cd: 0 };
  };
  set(s1, 1);
  set(s2, 2);
  const u = pickOf(p, 5);
  p.ultDef = (u ? P.opt(5, u, p).skill : undefined) ?? p.def.ult;
  if (pickOf(p, 2)) p.tree.add('skill2');
  if (u) p.tree.add('ult');
  for (const f of P.derive(p)) p.tree.add(f);
  p.loadoutVer++;
}

/** 칸이 아직 잠겨 있는가 (길 캐릭터: 1레벨 전 스킬1, 2레벨 전 스킬2) */
export function pathLocked(p: Player, i: number) {
  if (i === 0) return false;
  if (i === 3) return !pickOf(p, CONFIG.skill3.unlockLv); // 🆕 세 번째 스킬: Lv3에 열린다
  return !pickOf(p, i === p.treeSlot('s1') ? 1 : 2);
}

// ── 고르기 카드 ──
/** 카드 설명을 만들 때 쓸 플레이어들 (온라인 친구 폰도 같은 글을 만든다) */
let roster: Player[] = [];
export function setPathRoster(ps: Player[]) { roster = ps; }

const keyOf = (p: Player, lv: number) => (lv === 1 ? p.treeSlot('s1') === 1 ? 'Q' : 'E' : lv === 2 ? p.treeSlot('s2') === 1 ? 'Q' : 'E' : lv === 5 ? 'R' : lv === 7 ? '공격' : '');

/** lv에서 side를 고르는 카드. id = path:캐릭터:레벨:쪽:플레이어 */
export function pathCard(p: Player, lv: number, side: Side): UpgradeDef {
  const P = PATHS[p.kind]!;
  const mate = roster.find((q) => q !== p && q.index !== p.index);
  const o = P.opt(lv, side, p, mate);
  const [na, nb] = pathCount(p);
  const k = side === 'a' ? 0 : 1;
  const full = lv === PATH_MAX && canFull(p, side);
  const key = keyOf(p, lv);
  const band = `<div class="pband ${side}">${P.icons[k]} ${P.names[k]}<span>${LEVEL_TITLE[lv - 1]}${key ? ` · <kbd>${key}</kbd>` : ''}</span></div>`;
  // 🆕 Lv3: 고르는 것과 함께 세 번째 스킬(C)이 열린다
  const s3 = lv === CONFIG.skill3.unlockLv ? p.def.skills[3] : null;
  const s3Txt = s3 ? `<div class="pfull">🆕 새 스킬 열림: ${s3.icon} ${s3.name} <kbd>C</kbd></div>` : '';
  const fullTxt = full ? `<div class="pfull">✨ 완전 각성! ${P.full[k]}</div>` : '';
  const count = `<div class="pcount">${P.names[0]} ${na} · ${P.names[1]} ${nb}</div>`;
  return {
    id: `path:${p.kind}:${lv}:${side}:${p.index}`,
    name: `${o.icon} ${o.name}`,
    desc: `${band}${o.desc}${s3Txt}${fullTxt}${count}`,
    for: p.kind, once: true,
    apply: (q: Player) => { q.tree.add(flagOf(lv, side)); refreshLoadout(q); },
  };
}
export function pathCardById(id: string): UpgradeDef | null {
  const [tag, kind, lv, side, idx] = id.split(':');
  if (tag !== 'path' || !PATHS[kind as CharacterId]) return null;
  const p = roster.find((q) => q.index === Number(idx) && q.kind === kind);
  if (!p) return null;
  return pathCard(p, Number(lv), side as Side);
}

/** 1인 모드 AI 짝 / 동료 NPC가 고를 쪽: 플레이어가 많이 고른 길의 반대쪽 (config.paths.aiOpposite) */
export function aiSide(me: Player, lead: Player | undefined, lv: number): Side {
  const P = PATHS[me.kind]!;
  if (!lead || !PATHS[lead.kind]) return P.ally;
  const [a, b] = pathCount(lead);
  const lean: Side = a === b ? (pickOf(lead, lv) ?? P.ally) : a > b ? 'a' : 'b';
  // 정해진 판·레벨마다 같은 답 (이어하기·친구 폰이 같다)
  const r = ((lv * 2654435761 + me.index * 97) >>> 0) % 1000 / 1000;
  const opposite: Side = lean === 'a' ? 'b' : 'a';
  return r < CONFIG.paths.aiOpposite ? opposite : lean;
}

/** 동료 NPC: 팀 레벨까지 기본 길로 (궁극기 제외) */
export function allyPathFlags(kind: CharacterId, level: number): TreeFlag[] {
  const P = PATHS[kind];
  if (!P) return [];
  const out: TreeFlag[] = [];
  for (let lv = 1; lv <= Math.min(level, PATH_MAX); lv++) if (lv !== 5 && lv !== PATH_MAX) out.push(flagOf(lv, P.ally));
  return out;
}

/** 스킬트리 화면용: 레벨마다 [A, B] 글 */
export function pathRows(p: Player, mate?: Player) {
  const P = PATHS[p.kind]!;
  return Array.from({ length: PATH_MAX }, (_, i) => {
    const lv = i + 1;
    return { lv, a: P.opt(lv, 'a', p, mate), b: P.opt(lv, 'b', p, mate), pick: pickOf(p, lv) };
  });
}
