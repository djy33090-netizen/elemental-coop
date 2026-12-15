import type { CharacterId } from '../content/characters';
import type { PetId } from '../content/cosmetics';

/** 꾸미기·펫 보관함 (판을 넘어 남는다). localStorage 'ef-cos' */
interface CosSave { v: 1; skins: string[]; eq: Partial<Record<CharacterId, string>>; pets: PetId[]; pet: PetId | '' }
const KEY = 'ef-cos';
function load(): CosSave {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (d && d.v === 1) return { v: 1, skins: d.skins ?? [], eq: d.eq ?? {}, pets: d.pets ?? [], pet: d.pet ?? '' };
  } catch { /* 새로 */ }
  return { v: 1, skins: [], eq: {}, pets: [], pet: '' };
}
export const cosmetics = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 무시 */ } },
  skinFor(k: CharacterId) { return this.data.eq[k] ?? ''; },
};
