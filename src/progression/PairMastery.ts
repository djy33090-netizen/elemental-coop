import { CONFIG } from '../config';
import { PAIR_SKINS } from '../content/cosmetics';
import { pairKey } from '../content/pairs';
import type { CharacterId } from '../content/characters';
import { cosmetics } from './Cosmetics';

/** 💞 짝 숙련도: 15쌍마다 함께 깬 지역 수 (localStorage 'ef-pair-mastery') */
const KEY = 'ef-pair-mastery';
function load(): Record<string, number> {
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (d && typeof d === 'object') return d; } catch { /* 새로 */ }
  return {};
}
export const pairMastery = {
  data: load(),
  count(a: CharacterId, b: CharacterId) { return this.data[pairKey(a, b)] ?? 0; },
  /** 0~3: 넘은 단계 수 */
  tier(a: CharacterId, b: CharacterId) { const n = this.count(a, b); return CONFIG.pairMastery.tiers.filter((t) => n >= t).length; },
  /** 지역 하나를 함께 깼을 때. 돌려주는 값: 새로 넘은 단계 (없으면 0) */
  add(a: CharacterId, b: CharacterId) {
    const k = pairKey(a, b), before = this.tier(a, b);
    this.data[k] = (this.data[k] ?? 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 무시 */ }
    const after = this.tier(a, b);
    if (after >= 3 && before < 3) {
      for (const c of [a, b]) { const id = PAIR_SKINS[c].id; if (!cosmetics.data.skins.includes(id)) cosmetics.data.skins.push(id); }
      cosmetics.save();
    }
    return after > before ? after : 0;
  },
};
