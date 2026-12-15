import { CONFIG } from '../config';
import type { Stats } from '../core/World';

/**
 * 판이 끝나도 남는 성장 (localStorage, 실패해도 게임은 동작).
 * 판이 끝날 때 별조각을 받고, 제목 화면의 '영구 강화'에서 쓴다.
 */
export type MetaId = keyof typeof CONFIG.meta.items;
interface MetaSave { stars: number; lv: Partial<Record<MetaId, number>>; hard: boolean }

const KEY = 'ef-meta';
function load(): MetaSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const d = JSON.parse(raw); return { stars: d.stars ?? 0, lv: d.lv ?? {}, hard: !!d.hard }; }
  } catch { /* 저장소를 못 쓰면 처음 상태 */ }
  return { stars: 0, lv: {}, hard: false };
}
function save(d: MetaSave) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* 이번 실행에서만 */ }
}

export const meta = {
  get stars() { return load().stars; },
  level(id: MetaId) { return load().lv[id] ?? 0; },
  /** 다음 단계 값 (없으면 다 찬 것) */
  nextCost(id: MetaId) {
    const it = CONFIG.meta.items[id];
    const lv = this.level(id);
    return lv < it.costs.length ? it.costs[lv] : null;
  },
  buy(id: MetaId) {
    const d = load();
    const lv = d.lv[id] ?? 0;
    const cost = CONFIG.meta.items[id].costs[lv];
    if (cost === undefined || d.stars < cost) return false;
    d.stars -= cost;
    d.lv[id] = lv + 1;
    save(d);
    return true;
  },
  /** 조각을 그냥 더하기 (디버그·보상) */
  add(n: number) { const d = load(); d.stars += n; save(d); },
  /** 한 판의 별조각: 도달 층·처치·동전·클리어 (어려움 모드는 더 많이) */
  earn(s: Stats, hard: boolean) {
    const E = CONFIG.meta.earn;
    let n = s.floor * E.perFloor + Math.floor(s.kills / E.killsPer) + Math.floor((s.coinsEarned ?? 0) / E.coinsPer) + (s.cleared ? E.clear : 0);
    if (hard) n = Math.round(n * CONFIG.hard.starMul);
    const d = load();
    d.stars += n;
    save(d);
    return n;
  },
  /** 마을 가게에서 쓰기 (모자라면 false) */
  spend(n: number) {
    const d = load();
    if (d.stars < n) return false;
    d.stars -= n;
    save(d);
    return true;
  },
  get hard() { return load().hard; },
  setHard(on: boolean) { const d = load(); d.hard = on; save(d); },
  /** 이번 판에 적용할 값 */
  bonus() {
    const I = CONFIG.meta.items;
    return {
      hp: 1 + this.level('hp') * I.hp.per,
      damage: 1 + this.level('damage') * I.damage.per,
      coins: this.level('coins') * I.coins.per,
      card: this.level('card') > 0,
      heart: 1 + this.level('heart') * I.heart.per,
    };
  },
};
