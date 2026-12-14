// 📖 반응 도감: 한 번이라도 일으킨 원소 반응을 기억한다 (localStorage, 실패해도 게임은 동작)
import { REACTION_IDS, type ReactionId } from '../content/reactions';

const KEY = 'ef-codex-reactions';

class Codex {
  private seen = new Set<ReactionId>();

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(raw)) for (const id of raw) if (REACTION_IDS.includes(id)) this.seen.add(id);
    } catch { /* 저장소를 못 써도 진행 */ }
  }

  has(id: ReactionId) { return this.seen.has(id); }
  get count() { return this.seen.size; }

  /** 반응을 봤다고 기록. 처음 본 것이면 true */
  see(id: ReactionId) {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* 저장 실패는 무시 */ }
    return true;
  }
}

export const codex = new Codex();
