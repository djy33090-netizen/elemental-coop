import type { Player } from '../players/Player';
import type { World } from '../core/World';
import { CONFIG } from '../config';
import { UPGRADES } from '../content/upgrades';
import { treeCardById } from '../content/skilltree';
import { pathCardById } from '../content/paths';
import { masteryCardById } from '../content/mastery';
import { DUO_CARDS, LEGEND_CARDS } from '../content/cards2';

/** id로 카드 찾기 (보통·짝꿍·전설·스킬트리 갈래) */
export function findCard(id: string): Upgrade | null {
  return UPGRADES.find((x) => x.id === id) ?? DUO_CARDS.find((x) => x.id === id) ?? LEGEND_CARDS.find((x) => x.id === id) ?? treeCardById(id) ?? pathCardById(id) ?? masteryCardById(id);
}
import type { Rarity, UpgradeDef, UpgradeSet } from '../content/types';

export type Upgrade = UpgradeDef;
export { UPGRADES };

/** 화면에 내놓은 강화 카드 한 장: 등급과, 고르는 사람이 그 세트를 몇 개 모았는지 */
export interface RolledUpgrade extends Upgrade {
  rarity: Rarity;
  /** 이미 모은 같은 세트 수 */
  have: number;
}

export const RARITY_INFO: Record<Rarity, { name: string; css: string }> = {
  common: { name: '', css: '' },
  rare: { name: '희귀', css: 'rare' },
  legend: { name: '전설', css: 'legend' },
};

/** 세트 효과: 같은 세트 강화를 setNeed개 모으면 켜진다 */
export const SET_INFO: Record<UpgradeSet, { name: string; bonus: string; apply(p: Player, w: World): void }> = {
  power: { name: '화력', bonus: '피해 +15%', apply: (p) => { p.mods.damage *= 1.15; } },
  guard: { name: '수호', bonus: '최대 HP +25 · 초당 HP 1 회복', apply: (p) => { p.maxHp += 25; p.hp += 25; p.mods.regen += 1; } },
  swift: {
    name: '질풍', bonus: '이동 속도 +10% · 스킬 쿨타임 -10%',
    apply: (p) => {
      p.mods.speed *= 1.1;
      for (const s of p.slots.slice(1)) p.mods.cd[s.def.id] = (p.mods.cd[s.def.id] ?? 1) * 0.9;
    },
  },
  elem: { name: '원소', bonus: '범위 +15% · 화상 피해 +20%', apply: (p) => { p.mods.areaMul *= 1.15; p.mods.burnDmg *= 1.2; } },
  coop: { name: '협동', bonus: '협동 게이지 +25% · 반응 때 HP 2 회복', apply: (_p, w) => { w.coop.gaugeMult *= 1.25; w.coop.reactionHeal += 2; } },
};

const taken = new Set<string>();
/** 이번 판에서 동전으로 뺀 카드 */
const banned = new Set<string>();
export function banCard(id: string) { banned.add(id); }
export const bannedCards = () => [...banned];
/** 캐릭터별 모은 세트 수 */
let sets = new WeakMap<Player, Partial<Record<UpgradeSet, number>>>();
export function resetUpgrades() { taken.clear(); banned.clear(); sets = new WeakMap(); }

export function setCount(p: Player, s: UpgradeSet | undefined) { return s ? sets.get(p)?.[s] ?? 0 : 0; }

function rollRarity(u: Upgrade, floor: number): Rarity {
  if (u.once) return 'common'; // 한 번만 얻는 강화는 효과를 겹칠 수 없다
  const R = CONFIG.upgradeRarity;
  const r = Math.random(), f = Math.max(0, floor - 1);
  const legend = R.legend + f * R.legendPerFloor;
  if (r < legend) return 'legend';
  if (r < legend + R.rare + f * R.rarePerFloor) return 'rare';
  return 'common';
}

/** 캐릭터 하나에게 보여줄 선택지 3개 (협동 강화는 최대 1개) */
export function rollChoices(p: Player, floor: number, exclude: Upgrade[] = [], minRarity: Rarity = 'common', mate?: Player): RolledUpgrade[] {
  const ex = new Set(exclude.map((u) => u.id));
  const pool = UPGRADES.filter((u) => (u.for === p.kind || u.for === 'both') && !(u.once && taken.has(u.id)) && !ex.has(u.id) && !banned.has(u.id) && !(u.once && minRarity !== 'common') && (!u.staff || u.staff === p.staffId));
  const own = pool.filter((u) => !u.coop).sort(() => Math.random() - 0.5);
  const coop = pool.filter((u) => u.coop).sort(() => Math.random() - 0.5);
  const out = own.slice(0, 2);
  if (coop.length && Math.random() < 0.75) out.push(coop[0]); else if (own[2]) out.push(own[2]);
  while (out.length < 3) {
    const next = [...own, ...coop].find((u) => !out.includes(u));
    if (!next) break;
    out.push(next);
  }
  const order: Rarity[] = ['common', 'rare', 'legend'];
  const atLeast = (r: Rarity, u: Upgrade): Rarity => (u.once ? 'common' : order[Math.max(order.indexOf(r), order.indexOf(minRarity))]);
  const C = CONFIG.cards;
  // 🤝 짝꿍 카드: 이 짝일 때만, 협동 카드 자리에
  const duo = mate && DUO_CARDS.find((u) => u.pair!.includes(p.kind) && u.pair!.includes(mate.kind) && !taken.has(u.id) && !banned.has(u.id) && !ex.has(u.id));
  if (duo && Math.random() < C.duoChance) {
    const k = out.findIndex((u) => u.coop);
    out[k >= 0 ? k : out.length - 1] = duo;
  }
  const rolled = out.map((u): RolledUpgrade => ({ ...u, rarity: atLeast(rollRarity(u, floor), u), have: setCount(p, u.set) }));
  // 👑 전설 카드: 같은 세트를 모았을 때만
  const legends = LEGEND_CARDS.filter((u) => u.for === p.kind && setCount(p, u.legendOf) >= C.legendNeed && !taken.has(u.id) && !banned.has(u.id));
  if (legends.length && Math.random() < C.legendChance) {
    const L = legends[Math.floor(Math.random() * legends.length)];
    const k = rolled.findIndex((u) => !u.coop);
    rolled[k >= 0 ? k : 0] = { ...L, rarity: 'legend', have: 0 };
  }
  return rolled.sort(() => Math.random() - 0.5);
}

/** 강화 적용: 등급만큼 효과를 겹친다. 세트가 완성되면 보너스 이름을 돌려준다 */
export function applyUpgrade(u: Upgrade & { rarity?: Rarity }, p: Player, w: World): string | null {
  if (u.once) taken.add(u.id);
  const times = u.legendOf ? 1 : CONFIG.upgradeRarity.times[u.rarity ?? 'common'] ?? 1;
  for (let i = 0; i < times; i++) u.apply(p, w);
  if (!u.set) return null;
  const m = sets.get(p) ?? {};
  sets.set(p, m);
  m[u.set] = (m[u.set] ?? 0) + 1;
  if (m[u.set] !== CONFIG.upgradeRarity.setNeed) return null;
  const S = SET_INFO[u.set];
  S.apply(p, w);
  return `${S.name} 세트 완성! ${S.bonus}`;
}

/** 온라인으로 보낼 때: "id|등급|모은 수" */
export const packChoice = (u: RolledUpgrade) => `${u.id}|${u.rarity}|${u.have}`;
export function unpackChoice(s: string): RolledUpgrade | null {
  const [id, rarity, have] = s.split('|');
  const u = findCard(id);
  return u ? { ...u, rarity: (rarity as Rarity) || 'common', have: Number(have) || 0 } : null;
}
