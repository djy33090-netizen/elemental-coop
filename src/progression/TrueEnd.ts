import { REGIONS } from '../content/regions';
import { worldSave } from './RunSave';

/** 🌅 진엔딩: 판을 넘어 모든 지역 주민을 구하면. 본 뒤에는 숨은 보스(보스 EX)·지역 순서 고르기가 열린다 */
const KEY = 'ef-true-end';
export const trueEnd = {
  /** 모든 주민을 구했나 */
  ready() { return REGIONS.filter((r) => r.resident).every((r) => worldSave.data.rescued.includes(r.id)); },
  /** 진엔딩을 본 적이 있나 */
  seen() { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } },
  mark() { try { localStorage.setItem(KEY, '1'); } catch { /* 무시 */ } },
};
