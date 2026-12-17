import { CONFIG } from '../config';
import type { World } from '../core/World';

// 🎲 이벤트 방 10종: 제단 두 개 = 아이콘 두 개. 하나를 고르면 둘 다 꺼진다. 수치는 config.events
export interface EventCtx { w: World; x: number; z: number; fight: (elites: number) => void }
export interface EventOpt { icon: string; text: string; risk: boolean; apply: (c: EventCtx) => void }
export interface EventDef { id: string; icon: string; opts: [EventOpt, EventOpt] }

const E = CONFIG.events;
const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
const healAll = (w: World, r: number) => { for (const p of w.players) if (p.alive()) p.heal(Math.round(p.maxHp * r), w); };
const hurtAll = (w: World, r: number) => { for (const p of w.players) if (p.alive()) p.hp = Math.max(1, Math.round(p.hp * r)); };
const coins = (c: EventCtx, n: number) => c.w.addCoins(n, c.x, 2, c.z);
const xp = (w: World, rooms: number) => w.gainXp(CONFIG.tree.xp.room * rooms);

export const EVENTS: EventDef[] = [
  { id: 'chest', icon: '🧰', opts: [
    { icon: '💰', text: `동전 +${E.chest.coins} · 받는 피해 +${pc(E.chest.curse)}`, risk: true, apply: (c) => { coins(c, E.chest.coins); c.w.curse = Math.max(c.w.curse, E.chest.curse); } },
    { icon: '❤️', text: `체력 ${Math.round(E.chest.heal * 100)}% 회복`, risk: false, apply: (c) => healAll(c.w, E.chest.heal) }] },
  { id: 'captive', icon: '⛓️', opts: [
    { icon: '🔓', text: '구해 주기 — 마물이 몰려온다 · 경험치 크게', risk: true, apply: (c) => { c.fight(0); xp(c.w, E.captive.xp); } },
    { icon: '🍞', text: `먹을 것 나누기 — 동전 -${E.captive.coins} · 체력 회복`, risk: false, apply: (c) => { c.w.stats.coins = Math.max(0, c.w.stats.coins - E.captive.coins); healAll(c.w, E.captive.heal); } }] },
  { id: 'mirror', icon: '🪞', opts: [
    { icon: '🌟', text: `궁극기 가득 · 체력 -${pc(E.mirror.hp)}`, risk: true, apply: (c) => { for (const p of c.w.players) p.ult = CONFIG.ult.max; hurtAll(c.w, E.mirror.hp); } },
    { icon: '🤝', text: '협동 게이지 가득', risk: false, apply: (c) => c.w.addCoopGauge(999) }] },
  { id: 'spring', icon: '⛲', opts: [
    { icon: '💧', text: '체력 가득', risk: false, apply: (c) => healAll(c.w, 1) },
    { icon: '✨', text: '경험치', risk: false, apply: (c) => xp(c.w, E.spring.xp) }] },
  { id: 'gamble', icon: '🦝', opts: [
    { icon: '🎲', text: `동전 ${E.gamble.bet} 걸기 — 반반 확률로 +${E.gamble.win}`, risk: true, apply: (c) => { if (c.w.stats.coins < E.gamble.bet) return; c.w.stats.coins -= E.gamble.bet; if (Math.random() < E.gamble.chance) coins(c, E.gamble.win); } },
    { icon: '👋', text: '인사만 하고 가기', risk: false, apply: () => {} }] },
  { id: 'mushroom', icon: '🍄', opts: [
    { icon: '😋', text: `먹어 보기 — 최대 체력 +${pc(E.mushroom.hp)} 아니면 독`, risk: true, apply: (c) => { const good = Math.random() < E.mushroom.chance; for (const p of c.w.players) { if (good) { p.maxHp = Math.round(p.maxHp * E.mushroom.hp); p.hp = p.maxHp; } } if (!good) hurtAll(c.w, E.mushroom.poison); } },
    { icon: '🧺', text: `팔기 — 동전 +${E.mushroom.coins}`, risk: false, apply: (c) => coins(c, E.mushroom.coins) }] },
  { id: 'totem', icon: '🗿', opts: [
    { icon: '🔥', text: `피해 +${pc(E.totem.dmg)} · 받는 피해 +${pc(E.totem.taken)}`, risk: true, apply: (c) => { for (const p of c.w.players) { p.mods.damage *= E.totem.dmg; p.armor *= E.totem.taken; } } },
    { icon: '🛡️', text: `받는 피해 -${pc(E.totem.guard)} · 피해 -${pc(E.totem.weak)}`, risk: false, apply: (c) => { for (const p of c.w.players) { p.armor *= E.totem.guard; p.mods.damage *= E.totem.weak; } } }] },
  { id: 'sleeper', icon: '💤', opts: [
    { icon: '⚔️', text: `깨워서 싸우기 — 정예 ${E.sleeper.elites} · 동전 +${E.sleeper.coins}`, risk: true, apply: (c) => { c.fight(E.sleeper.elites); coins(c, E.sleeper.coins); } },
    { icon: '🤫', text: '살금살금 지나가기', risk: false, apply: (c) => xp(c.w, E.sleeper.xp) }] },
  { id: 'shrine', icon: '🍃', opts: [
    { icon: '🤝', text: '협동 게이지 가득', risk: false, apply: (c) => c.w.addCoopGauge(999) },
    { icon: '✨', text: '경험치', risk: false, apply: (c) => xp(c.w, E.shrine.xp) }] },
  { id: 'feather', icon: '🪶', opts: [
    { icon: '↩️', text: `되돌리기 +1 — 동전 -${E.feather.cost}`, risk: true, apply: (c) => { if (c.w.stats.coins < E.feather.cost) return; c.w.stats.coins -= E.feather.cost; c.w.undoLeft++; } },
    { icon: '💰', text: `동전 +${E.feather.coins}`, risk: false, apply: (c) => coins(c, E.feather.coins) }] },
];
export const EVENT_COUNT = EVENTS.length;
