/** 🏫 학교 마을 기록 (localStorage 'ef-town'): 꽁꽁 빙수 보관 수, 읽은 편지 */
const KEY = 'ef-town';
interface TownData { v: 1; ice: number; read: string[] }

function load(): TownData {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as TownData | null;
    if (s && s.v === 1) return { v: 1, ice: Math.max(0, s.ice | 0), read: Array.isArray(s.read) ? s.read : [] };
  } catch { /* 깨진 기록은 새로 */ }
  return { v: 1, ice: 0, read: [] };
}

export const townSave = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 저장 실패해도 계속 */ } },
};
