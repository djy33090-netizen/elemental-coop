import type { Player } from '../players/Player';
import type { World } from '../core/World';
import { UPGRADES } from '../content/upgrades';
import type { UpgradeDef } from '../content/types';

export type Upgrade = UpgradeDef;
export { UPGRADES };

const taken = new Set<string>();
export function resetUpgrades() { taken.clear(); }

/** 캐릭터 하나에게 보여줄 선택지 3개 (협동 강화는 최대 1개) */
export function rollChoices(p: Player, exclude: Upgrade[] = []): Upgrade[] {
  const pool = UPGRADES.filter((u) => (u.for === p.kind || u.for === 'both') && !(u.once && taken.has(u.id)) && !exclude.includes(u) && (!u.staff || u.staff === p.staffId));
  const own = pool.filter((u) => !u.coop).sort(() => Math.random() - 0.5);
  const coop = pool.filter((u) => u.coop).sort(() => Math.random() - 0.5);
  const out = own.slice(0, 2);
  if (coop.length && Math.random() < 0.75) out.push(coop[0]); else if (own[2]) out.push(own[2]);
  while (out.length < 3) {
    const next = [...own, ...coop].find((u) => !out.includes(u));
    if (!next) break;
    out.push(next);
  }
  return out.sort(() => Math.random() - 0.5);
}

export function applyUpgrade(u: Upgrade, p: Player, w: World) {
  if (u.once) taken.add(u.id);
  u.apply(p, w);
}
