import { CONFIG } from '../config';
import type { CharacterId } from '../content/characters';

/** 두 캐릭터 사이의 관계 (0~3단계). 함께 싸운 기록이 쌓이면 오른다. 기기에 저장 */
const KEY = 'ef-rel';

class Relations {
  private pts: Record<string, number> = {};
  constructor() {
    try { this.pts = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { this.pts = {}; }
  }
  private key(a: CharacterId, b: CharacterId) { return [a, b].sort().join('+'); }
  points(a: CharacterId, b: CharacterId) { return this.pts[this.key(a, b)] ?? 0; }
  level(a: CharacterId, b: CharacterId) {
    const p = this.points(a, b), L = CONFIG.story.relLevels;
    let lv = 0;
    for (let i = 1; i < L.length; i++) if (p >= L[i]) lv = i;
    return lv;
  }
  /** 점수를 더한다. 단계가 오르면 새 단계를, 아니면 0 */
  add(a: CharacterId, b: CharacterId, n: number) {
    if (a === b) return 0;
    const before = this.level(a, b);
    this.pts[this.key(a, b)] = this.points(a, b) + n;
    try { localStorage.setItem(KEY, JSON.stringify(this.pts)); } catch { /* 이번 판만 */ }
    const after = this.level(a, b);
    return after > before ? after : 0;
  }
}

export const relations = new Relations();
