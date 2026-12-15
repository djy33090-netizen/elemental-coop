import type { CharacterId } from '../content/characters';
import { PATH_SKINS, type SkinDef } from '../content/cosmetics';
import { cosmetics } from './Cosmetics';

/** 🛤️ 걸어 본 길 기록 (판을 넘어 남는다). localStorage 'ef-paths'
 *  took: 캐릭터별 Lv10까지 간 길 횟수 [A, B] · full: 완전 각성한 길 ('fire:a') */
interface PathSave { v: 1; took: Partial<Record<CharacterId, [number, number]>>; full: string[] }
const KEY = 'ef-paths';
function load(): PathSave {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && d.v === 1) return { v: 1, took: d.took ?? {}, full: d.full ?? [] };
  } catch { /* 새로 */ }
  return { v: 1, took: {}, full: [] };
}
export const pathLog = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 무시 */ } },
  /** Lv10 갈래를 골랐다. 완전 각성이 처음이면 그 길의 꾸미기를 준다 (돌려준다) */
  note(kind: CharacterId, side: 'a' | 'b', full: boolean): SkinDef | null {
    const t = this.data.took[kind] ?? [0, 0];
    t[side === 'a' ? 0 : 1]++;
    this.data.took[kind] = t;
    let got: SkinDef | null = null;
    const key = `${kind}:${side}`;
    if (full && !this.data.full.includes(key)) {
      this.data.full.push(key);
      const sk = PATH_SKINS[kind]?.[side === 'a' ? 0 : 1];
      if (sk && !cosmetics.data.skins.includes(sk.id)) { cosmetics.data.skins.push(sk.id); cosmetics.save(); got = sk; }
    }
    this.save();
    return got;
  },
  isFull(kind: CharacterId, side: 'a' | 'b') { return this.data.full.includes(`${kind}:${side}`); },
};
