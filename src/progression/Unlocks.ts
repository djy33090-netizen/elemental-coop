import { CHARACTERS, type CharacterId } from '../content/characters';
import { CONFIG } from '../config';

/** 캐릭터 해금 상태 (기기에 저장). 처음부터 열린 캐릭터는 데이터의 unlock이 없는 캐릭터 */
const KEY = 'ef-unlocks';
const ALL_KEY = 'ef-unlock-all';

class Unlocks {
  private got = new Set<string>();
  /** 개발용: 전부 해금 */
  all = false;

  constructor() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) for (const id of JSON.parse(raw) as string[]) this.got.add(id);
      this.all = localStorage.getItem(ALL_KEY) === '1';
    } catch { /* 저장소를 못 써도 기본 캐릭터로 진행 */ }
  }

  has(id: CharacterId) {
    const d = CHARACTERS.find((c) => c.id === id);
    return CONFIG.unlockAll || this.all || !d?.unlock || this.got.has(id);
  }

  /** 새로 열렸으면 true */
  unlock(id: CharacterId) {
    if (this.got.has(id)) return false;
    this.got.add(id);
    try { localStorage.setItem(KEY, JSON.stringify([...this.got])); } catch { /* 이번 판만 */ }
    return !this.all;
  }

  /** 이 층의 보스를 쓰러뜨리면 열리는 캐릭터들 (새로 열린 것만) */
  onBossCleared(floor: number) {
    if (CONFIG.unlockAll) return [];
    return CHARACTERS.filter((c) => c.unlock && c.unlock.floor <= floor && this.unlock(c.id));
  }

  setAll(on: boolean) {
    this.all = on;
    try { localStorage.setItem(ALL_KEY, on ? '1' : '0'); } catch { /* 없음 */ }
  }
}

export const unlocks = new Unlocks();
