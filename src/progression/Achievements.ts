import { ACHIEVEMENTS, type AchCtx, type AchDef } from '../content/achievements';
import { records } from './Records';
import { worldSave } from './RunSave';
import { relations } from './Relations';
import { armory } from './Armory';
import { cosmetics } from './Cosmetics';
import { wellSave } from './Well';
import { CHARACTERS } from '../content/characters';

/** 업적 + 모든 판을 합친 숫자 (하이파이브·처치·반응·부활). localStorage 'ef-ach' */
interface AchSave { v: 1; got: string[]; claimed: string[]; n: { kills: number; reactions: number; triples: number; highFives: number; revives: number; wellRuns: number }; pairs: string[] }
const KEY = 'ef-ach';
function load(): AchSave {
  const base: AchSave = { v: 1, got: [], claimed: [], n: { kills: 0, reactions: 0, triples: 0, highFives: 0, revives: 0, wellRuns: 0 }, pairs: [] };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && d.v === 1) return { ...base, ...d, n: { ...base.n, ...d.n } };
  } catch { /* 새로 */ }
  return base;
}

export const achievements = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 무시 */ } },
  /** 새로 얻은 업적이 생기면 알려 준다 (HUD 배너·마을 알림) */
  onGet: (_a: AchDef) => {},
  count(k: keyof AchSave['n'], n = 1) { this.data.n[k] += n; this.save(); },
  pairTried(key: string) { if (!this.data.pairs.includes(key)) { this.data.pairs.push(key); this.save(); } },
  ctx(): AchCtx {
    const r = records.get(), ids = CHARACTERS.map((c) => c.id);
    let relMax = 0, rel2 = 0;
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const lv = relations.level(ids[i], ids[j]);
      relMax = Math.max(relMax, lv);
      if (lv >= 2) rel2++;
    }
    const own = armory.owned();
    const ws = wellSave.data;
    return {
      runs: r.runs, clears: r.clears, fastestClear: r.fastestClear, maxStreak: r.maxStreak, maxChain: r.maxChain, mostCoins: r.mostCoins,
      rescued: worldSave.data.rescued.length, ...this.data.n, relMax, rel2Pairs: rel2, pairsTried: this.data.pairs.length,
      arts: own.length, artMax: Math.max(0, ...own.map((id) => armory.level(id))), skins: cosmetics.data.skins.length, pets: cosmetics.data.pets.length,
      wellBest: Math.max(0, ...Object.values(ws.open).map((o) => o - 1)), deep: ws.deep, rushDone: ws.rushBest > 0, dailyDone: ws.daily.best > 0,
    };
  },
  /** 조건을 다시 보고 새로 얻은 것을 돌려준다 */
  check(): AchDef[] {
    const c = this.ctx(), out: AchDef[] = [];
    for (const a of ACHIEVEMENTS) if (!this.data.got.includes(a.id) && a.ok(c)) { this.data.got.push(a.id); out.push(a); }
    if (out.length) { this.save(); out.forEach((a) => this.onGet(a)); }
    return out;
  },
  /** 아직 보상을 받지 않은 편지 */
  unclaimed() { return ACHIEVEMENTS.filter((a) => this.data.got.includes(a.id) && !this.data.claimed.includes(a.id)); },
  claim(id: string) {
    if (!this.data.got.includes(id) || this.data.claimed.includes(id)) return 0;
    this.data.claimed.push(id);
    this.save();
    return ACHIEVEMENTS.find((a) => a.id === id)?.reward ?? 0;
  },
};
