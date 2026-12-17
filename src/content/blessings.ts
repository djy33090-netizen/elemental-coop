import { CONFIG } from '../config';
import type { Player } from '../players/Player';
import type { World } from '../core/World';

// 🍃 바람의 축복: 판 시작 때 3장 중 1장 (판 전체). 아이콘 중심 + 설명 한 줄. 수치는 config.bless.v
export type BlessId = keyof typeof CONFIG.bless.v;
export interface Blessing { id: BlessId; icon: string; name: string; desc: string; p?: (p: Player) => void; w?: (w: World) => void }

const V = CONFIG.bless.v;
const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
const hp = (p: Player, m: number) => { p.maxHp = Math.round(p.maxHp * m); p.hp = Math.min(p.hp, p.maxHp); if (m > 1) p.hp = p.maxHp; };

export const BLESSINGS: Blessing[] = [
  { id: 'burst', icon: '💥', name: '터지는 바람', desc: `범위 +${pc(V.burst.area)} · 체력 -${pc(V.burst.hp)}`, p: (p) => { p.mods.areaMul *= V.burst.area; hp(p, V.burst.hp); } },
  { id: 'gust', icon: '🌪️', name: '마지막 숨결', desc: '적을 쓰러뜨리면 그 자리에 작은 회오리' },
  { id: 'rush', icon: '🌟', name: '서두르는 별', desc: `궁극기 게이지 ×${V.rush.ult} · 회피 없음`, p: (p) => { p.mods.ultCharge *= V.rush.ult; p.noDodge = true; } },
  { id: 'close', icon: '🫂', name: '붙어 있자', desc: `둘이 가까우면 공격 +${pc(V.close.up)}, 멀면 -${pc(V.close.down)}` },
  { id: 'glass', icon: '🔪', name: '유리 칼날', desc: `피해 +${pc(V.glass.dmg)} · 받는 피해 +${pc(V.glass.taken)}`, p: (p) => { p.mods.damage *= V.glass.dmg; p.armor *= V.glass.taken; } },
  { id: 'iron', icon: '🛡️', name: '무쇠 바람', desc: `받는 피해 -${pc(V.iron.taken)} · 피해 -${pc(V.iron.dmg)}`, p: (p) => { p.armor *= V.iron.taken; p.mods.damage *= V.iron.dmg; } },
  { id: 'swift', icon: '👟', name: '날랜 발', desc: `이동 속도 +${pc(V.swift.speed)}`, p: (p) => { p.mods.speed *= V.swift.speed; } },
  { id: 'quick', icon: '⏱️', name: '바쁜 손', desc: `쿨타임 -${pc(V.quick.cd)} · 체력 -${pc(V.quick.hp)}`, p: (p) => { p.mods.cdAll *= V.quick.cd; hp(p, V.quick.hp); } },
  { id: 'big', icon: '🐻', name: '든든한 몸', desc: `체력 +${pc(V.big.hp)} · 이동 -${pc(V.big.speed)}`, p: (p) => { hp(p, V.big.hp); p.mods.speed *= V.big.speed; } },
  { id: 'spring', icon: '💧', name: '샘물', desc: `초당 체력 ${V.spring.regen} 회복`, p: (p) => { p.mods.regen += V.spring.regen; } },
  { id: 'gauge', icon: '🤝', name: '한마음', desc: `협동 게이지 +${pc(V.gauge.gauge)}`, w: (w) => { w.coop.gaugeMult *= V.gauge.gauge; } },
  { id: 'linger', icon: '⏳', name: '오래 남는 원소', desc: `상태이상 시간 +${pc(V.linger.status)}`, w: (w) => { w.coop.statusTime *= V.linger.status; } },
  { id: 'shatter', icon: '🧊', name: '깨지는 소리', desc: `산산조각 피해 +${pc(V.shatter.mult)}`, w: (w) => { w.coop.shatterMult *= V.shatter.mult; } },
  { id: 'mend', icon: '💚', name: '반응의 숨', desc: `원소 반응 때 둘 다 체력 ${V.mend.heal} 회복`, w: (w) => { w.coop.reactionHeal += V.mend.heal; } },
  { id: 'lift', icon: '🙌', name: '일으키는 손', desc: `부활 ×${V.lift.revive} 빠르게`, w: (w) => { w.coop.reviveSpeed *= V.lift.revive; } },
  { id: 'fusion', icon: '🌈', name: '합체의 바람', desc: `합체 궁극기 피해 +${pc(V.fusion.mult)}`, w: (w) => { w.coop.fusionMult *= V.fusion.mult; } },
  { id: 'steam', icon: '♨️', name: '부푼 증기', desc: `증기 폭발 범위 +${pc(V.steam.radius)}`, w: (w) => { w.coop.steamRadius *= V.steam.radius; } },
  { id: 'flurry', icon: '🌀', name: '휘몰이', desc: `공격 속도 +${pc(V.flurry.atk)} · 피해 -${pc(V.flurry.dmg)}`, p: (p) => { p.mods.attackSpeed *= V.flurry.atk; p.mods.damage *= V.flurry.dmg; } },
  { id: 'charge', icon: '⚡', name: '충전 바람', desc: `궁극기 충전 +${pc(V.charge.ult)}`, p: (p) => { p.mods.ultCharge *= V.charge.ult; } },
  { id: 'multi', icon: '✳️', name: '갈라지는 바람', desc: `기본 공격 +${V.multi.shot}갈래 · 피해 -${pc(V.multi.dmg)}`, p: (p) => { p.mods.multiShot += V.multi.shot; p.mods.damage *= V.multi.dmg; } },
];
export const blessById = (id: string) => BLESSINGS.find((b) => b.id === id);

/** 판마다 다른 3장 (시드가 같으면 같은 3장) */
export function rollBlessings(seed: number, n = CONFIG.bless.pick): BlessId[] {
  let s = (seed % 2147483647) || 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ids = BLESSINGS.map((b) => b.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, n);
}
