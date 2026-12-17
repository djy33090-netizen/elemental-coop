import { CONFIG } from '../config';

// 🕳️ 깊은 우물: 엔딩 뒤에 열리는 도전. 이번 판의 설정(모드·위협 단계)과 최고 기록.

export type WellMode = 'endless' | 'rush' | 'daily';
export const WELL_NAME: Record<WellMode, string> = { endless: '끝없는 우물', rush: '보스 러시', daily: '오늘의 우물' };
export const WELL_ICON: Record<WellMode, string> = { endless: '🕳️', rush: '👑', daily: '📅' };

/** 이번 판 (빈 문자열 = 보통 판) */
export const well = { mode: '' as WellMode | '', threat: 0, m: null as unknown as WellMods };

export interface WellMods { hp: number; dmg: number; elite: number; heart: number; speed: number; bossHp: number; maxHp: number; cd: number }
/** 이번 판의 위협 배율 (앞 단계 조건을 모두 곱한다) */
export function wellMods(threat = well.mode ? well.threat : 0): WellMods {
  const m: WellMods = { hp: 1, dmg: 1, elite: 0, heart: 1, speed: 1, bossHp: 1, maxHp: 1, cd: 1 };
  for (const t of CONFIG.well.threats.slice(0, threat)) {
    if (t.hp) m.hp *= t.hp;
    if (t.dmg) m.dmg *= t.dmg;
    if (t.elite) m.elite += t.elite;
    if (t.heart) m.heart *= t.heart;
    if (t.speed) m.speed *= t.speed;
    if (t.bossHp) m.bossHp *= t.bossHp;
    if (t.maxHp) m.maxHp *= t.maxHp;
    if (t.cd) m.cd *= t.cd;
  }
  return m;
}
/** 판을 시작할 때: 모드·단계를 정하고 배율을 계산해 둔다 */
export function setWell(mode: WellMode | '', threat = 0) { well.mode = mode; well.threat = mode ? threat : 0; well.m = wellMods(well.threat); }
setWell('');
export const wellReward = (threat = well.threat) => 1 + threat * CONFIG.well.rewardPer;

/** 오늘 날짜로 정한 시드 (모두 같은 던전) */
export function dailySeed(d = new Date()) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }

interface WellSave { v: 1; open: Record<WellMode, number>; deep: number; rushBest: number; daily: { day: number; best: number } }
const KEY = 'ef-well';
function load(): WellSave {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && d.v === 1) return d;
  } catch { /* 새로 */ }
  return { v: 1, open: { endless: 1, rush: 1, daily: 1 }, deep: 0, rushBest: 0, daily: { day: 0, best: 0 } };
}
export const wellSave = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 무시 */ } },
  /** 이 모드에서 고를 수 있는 가장 높은 위협 단계 */
  maxThreat(m: WellMode) { return Math.min(CONFIG.well.threats.length, this.data.open[m] ?? 1); },
  /** 단계를 깼다 → 다음 단계 열림 */
  cleared(m: WellMode, threat: number) {
    if (threat >= this.data.open[m]) { this.data.open[m] = Math.min(CONFIG.well.threats.length, threat + 1); this.save(); return true; }
    return false;
  },
};

/** 📅 오늘의 도전 비교: 접속할 때 두 폰이 서로의 오늘 기록을 주고받아 기억해 둔다 (서버 없이) */
const FKEY = 'ef-friend-daily';
export const friendDaily = {
  get(): { day: number; best: number; name: string } | null {
    try { const d = JSON.parse(localStorage.getItem(FKEY) ?? 'null'); return d && typeof d.day === 'number' ? d : null; } catch { return null; }
  },
  set(day: number, best: number, name: string) {
    const cur = this.get();
    if (cur && cur.day === day && cur.best && (!best || cur.best <= best) && cur.name === name) return;
    try { localStorage.setItem(FKEY, JSON.stringify({ day, best, name })); } catch { /* 무시 */ }
  },
};
