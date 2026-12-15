// 🤝 짝꿍 카드(짝마다 1장, 15장)와 👑 전설 카드(캐릭터마다 2장). 수치는 config.cards.
import { CONFIG } from '../config';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { UpgradeDef } from './types';

const D = CONFIG.cards.duo, L = CONFIG.cards.legend;
const both = (w: World, fn: (p: Player) => void) => w.players.forEach(fn);
const pct = (k: number) => `${Math.round((k - 1) * 100)}%`;

/** 짝꿍 카드: 둘 다에게 효과. once라 한 판에 한 번 */
export const DUO_CARDS: UpgradeDef[] = (<Omit<UpgradeDef, 'for'>[]>[
  { id: 'd_fire_ice', pair: ['fire', 'ice'], name: '[짝꿍] 뜨겁고 차갑게', desc: `증기 폭발 범위 +${pct(D.big)} · 둘 다 피해 +${pct(D.dmg)}`, apply: (_p, w) => { w.coop.steamRadius *= D.big; both(w, (q) => { q.mods.damage *= D.dmg; }); } },
  { id: 'd_fire_warrior', pair: ['fire', 'warrior'], name: '[짝꿍] 불꽃 방패', desc: `화상 피해 +${pct(D.big)} · 둘 다 최대 HP +${D.hp}`, apply: (_p, w) => both(w, (q) => { q.mods.burnDmg *= D.big; q.maxHp += D.hp; q.hp += D.hp; }) },
  { id: 'd_fire_nova', pair: ['fire', 'nova'], name: '[짝꿍] 번쩍이는 불씨', desc: `둘 다 공격 속도 +${pct(D.rate)} · 합체 궁극기 피해 +${pct(D.big)}`, apply: (_p, w) => { w.coop.fusionMult *= D.big; both(w, (q) => { q.mods.attackSpeed *= D.rate; }); } },
  { id: 'd_fire_terra', pair: ['fire', 'terra'], name: '[짝꿍] 용암 땅', desc: `둘 다 범위 +${pct(D.area)} · 상태이상 지속 +${pct(D.rate)}`, apply: (_p, w) => { w.coop.statusTime *= D.rate; both(w, (q) => { q.mods.areaMul *= D.area; }); } },
  { id: 'd_fire_wind', pair: ['fire', 'wind'], name: '[짝꿍] 불바람', desc: `둘 다 이동 속도 +${pct(D.speed)} · 피해 +${pct(D.dmg)}`, apply: (_p, w) => both(w, (q) => { q.mods.speed *= D.speed; q.mods.damage *= D.dmg; }) },
  { id: 'd_ice_warrior', pair: ['ice', 'warrior'], name: '[짝꿍] 얼음 망치', desc: `산산조각 피해 +${pct(D.big)} · 빙결 시간 +${pct(D.rate)}`, apply: (_p, w) => { w.coop.shatterMult *= D.big; both(w, (q) => { q.mods.freezeTime *= D.rate; }); } },
  { id: 'd_ice_nova', pair: ['ice', 'nova'], name: '[짝꿍] 얼음 전도체', desc: `파편 피해 +${pct(D.big)} · 둘 다 스킬 쿨타임 -${Math.round((1 - D.cd) * 100)}%`, apply: (_p, w) => { w.coop.shardMult *= D.big; both(w, (q) => { for (const s of q.slots.slice(1)) q.mods.cd[s.def.id] = (q.mods.cd[s.def.id] ?? 1) * D.cd; }); } },
  { id: 'd_ice_terra', pair: ['ice', 'terra'], name: '[짝꿍] 빙하 지층', desc: `둘 다 최대 HP +${D.hp} · 초당 HP ${D.regen} 회복`, apply: (_p, w) => both(w, (q) => { q.maxHp += D.hp; q.hp += D.hp; q.mods.regen += D.regen; }) },
  { id: 'd_ice_wind', pair: ['ice', 'wind'], name: '[짝꿍] 서리 바람', desc: `둘 다 범위 +${pct(D.area)} · 빙결 시간 +${pct(D.rate)}`, apply: (_p, w) => both(w, (q) => { q.mods.areaMul *= D.area; q.mods.freezeTime *= D.rate; }) },
  { id: 'd_warrior_nova', pair: ['warrior', 'nova'], name: '[짝꿍] 피뢰 방패', desc: `둘 다 피해 +${pct(D.dmg)} · 받는 피해 -${Math.round((1 - D.armor) * 100)}%`, apply: (_p, w) => both(w, (q) => { q.mods.damage *= D.dmg; q.armor *= D.armor; }) },
  { id: 'd_warrior_terra', pair: ['warrior', 'terra'], name: '[짝꿍] 바위 성벽', desc: `둘 다 최대 HP +${D.hp * 2} · 받는 피해 -${Math.round((1 - D.armor) * 100)}%`, apply: (_p, w) => both(w, (q) => { q.maxHp += D.hp * 2; q.hp += D.hp * 2; q.armor *= D.armor; }) },
  { id: 'd_warrior_wind', pair: ['warrior', 'wind'], name: '[짝꿍] 돌격 바람', desc: `둘 다 이동 속도 +${pct(D.speed)} · 공격 속도 +${pct(D.rate)}`, apply: (_p, w) => both(w, (q) => { q.mods.speed *= D.speed; q.mods.attackSpeed *= D.rate; }) },
  { id: 'd_nova_terra', pair: ['nova', 'terra'], name: '[짝꿍] 땅속 번개', desc: `협동 게이지 +${pct(D.big)} · 둘 다 피해 +${pct(D.dmg)}`, apply: (_p, w) => { w.coop.gaugeMult *= D.big; both(w, (q) => { q.mods.damage *= D.dmg; }); } },
  { id: 'd_nova_wind', pair: ['nova', 'wind'], name: '[짝꿍] 뇌우', desc: `둘 다 궁극기 충전 +${pct(D.big)} · 이동 속도 +${pct(D.speed)}`, apply: (_p, w) => both(w, (q) => { q.mods.ultCharge *= D.big; q.mods.speed *= D.speed; }) },
  { id: 'd_terra_wind', pair: ['terra', 'wind'], name: '[짝꿍] 모래 바람', desc: `둘 다 범위 +${pct(D.area)} · 반응 때 HP ${D.heal} 회복`, apply: (_p, w) => { w.coop.reactionHeal += D.heal; both(w, (q) => { q.mods.areaMul *= D.area; }); } },
]).map((u) => ({ ...u, for: 'both' as const, coop: true, once: true }));

/** 전설 카드: 같은 세트 카드를 모아야 나온다. 늘 전설 등급(효과 ×3)이 아니라 한 번에 크게 */
export const LEGEND_CARDS: UpgradeDef[] = (<UpgradeDef[]>[
  { id: 'l_fire1', for: 'fire', legendOf: 'power', name: '👑 불사조의 심장', desc: `피해 +${pct(L.dmg)} · 화상 피해 2배`, apply: (p) => { p.mods.damage *= L.dmg; p.mods.burnDmg *= 2; } },
  { id: 'l_fire2', for: 'fire', legendOf: 'elem', name: '👑 태양의 핵', desc: `범위 +${pct(L.area)} · 궁극기 충전 +${pct(L.ult)}`, apply: (p) => { p.mods.areaMul *= L.area; p.mods.ultCharge *= L.ult; } },
  { id: 'l_ice1', for: 'ice', legendOf: 'elem', name: '👑 영원한 겨울', desc: `빙결 시간 2배 · 블리자드 지속 +${pct(L.ult)}`, apply: (p) => { p.mods.freezeTime *= 2; p.mods.ultTime *= L.ult; } },
  { id: 'l_ice2', for: 'ice', legendOf: 'guard', name: '👑 빙하의 갑주', desc: `최대 HP +${L.hp} · 받는 피해 -${Math.round((1 - L.armor) * 100)}%`, apply: (p) => { p.maxHp += L.hp; p.hp += L.hp; p.armor *= L.armor; } },
  { id: 'l_warrior1', for: 'warrior', legendOf: 'guard', name: '👑 산을 지는 곰', desc: `최대 HP +${L.hp * 1.5} · 초당 HP 2 회복`, apply: (p) => { p.maxHp += L.hp * 1.5; p.hp += L.hp * 1.5; p.mods.regen += 2; } },
  { id: 'l_warrior2', for: 'warrior', legendOf: 'power', name: '👑 대지를 가르는 검', desc: `피해 +${pct(L.dmg)} · 대지 가르기 길이 +${pct(L.ult)}`, apply: (p) => { p.mods.damage *= L.dmg; p.mods.ultTime *= L.ult; } },
  { id: 'l_nova1', for: 'nova', legendOf: 'swift', name: '👑 번개의 발', desc: `이동 속도 +${pct(L.speed)} · 스킬 쿨타임 -${Math.round((1 - L.cd) * 100)}%`, apply: (p) => { p.mods.speed *= L.speed; for (const s of p.slots.slice(1)) p.mods.cd[s.def.id] = (p.mods.cd[s.def.id] ?? 1) * L.cd; } },
  { id: 'l_nova2', for: 'nova', legendOf: 'power', name: '👑 하늘의 분노', desc: `피해 +${pct(L.dmg)} · 공격 속도 +${pct(L.ult)}`, apply: (p) => { p.mods.damage *= L.dmg; p.mods.attackSpeed *= L.ult; } },
  { id: 'l_terra1', for: 'terra', legendOf: 'guard', name: '👑 살아 있는 산', desc: `최대 HP +${L.hp} · 받는 피해 -${Math.round((1 - L.armor) * 100)}%`, apply: (p) => { p.maxHp += L.hp; p.hp += L.hp; p.armor *= L.armor; } },
  { id: 'l_terra2', for: 'terra', legendOf: 'elem', name: '👑 대지의 맥박', desc: `범위 +${pct(L.area)} · 피해 +${pct(L.dmg - 0.2)}`, apply: (p) => { p.mods.areaMul *= L.area; p.mods.damage *= L.dmg - 0.2; } },
  { id: 'l_wind1', for: 'wind', legendOf: 'swift', name: '👑 하늘 길잡이', desc: `이동 속도 +${pct(L.speed)} · 궁극기 충전 +${pct(L.ult)}`, apply: (p) => { p.mods.speed *= L.speed; p.mods.ultCharge *= L.ult; } },
  { id: 'l_wind2', for: 'wind', legendOf: 'elem', name: '👑 태풍의 씨앗', desc: `범위 +${pct(L.area)} · 폭풍의 눈 지속 +${pct(L.ult)}`, apply: (p) => { p.mods.areaMul *= L.area; p.mods.ultTime *= L.ult; } },
]).map((u) => ({ ...u, once: true }));
