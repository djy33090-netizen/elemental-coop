import type { Stats } from '../core/World';

/** 이 기기에 남는 최고 기록 (localStorage, 실패해도 게임은 동작) */
export interface Records {
  bestFloor: number;
  mostKills: number;
  maxStreak: number;
  maxChain: number;
  mostCoins: number;
  /** 한 층을 시작해서 보스를 쓰러뜨리기까지 가장 빠른 시간(초), 0이면 기록 없음 */
  fastestFloor: number;
  /** 원소의 왕을 쓰러뜨린 횟수 / 가장 빠른 클리어 시간(초) */
  clears: number;
  fastestClear: number;
  runs: number;
}

const KEY = 'ef-records';
const empty = (): Records => ({ bestFloor: 0, mostKills: 0, maxStreak: 0, maxChain: 0, mostCoins: 0, fastestFloor: 0, clears: 0, fastestClear: 0, runs: 0 });

function load(): Records {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...empty(), ...JSON.parse(raw) };
  } catch { /* 저장소를 못 쓰면 빈 기록 */ }
  return empty();
}
function save(r: Records) {
  try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* 무시 */ }
}

export type RecordKey = keyof Omit<Records, 'runs' | 'clears'>;

export const records = {
  get(): Records { return load(); },

  /** 한 판이 끝났을 때: 새로 세운 기록 이름들을 돌려준다 */
  submit(s: Stats): Set<RecordKey> {
    const r = load();
    const got = new Set<RecordKey>();
    const more = (k: RecordKey, v: number) => { if (v > 0 && v > r[k]) { r[k] = v; got.add(k); } };
    more('bestFloor', s.floor);
    more('mostKills', s.kills);
    more('maxStreak', s.maxStreak ?? 0);
    more('maxChain', s.maxChain ?? 0);
    more('mostCoins', s.coinsEarned ?? 0);
    const ft = s.bestFloorTime ?? 0;
    if (ft > 0 && (r.fastestFloor <= 0 || ft < r.fastestFloor)) { r.fastestFloor = ft; got.add('fastestFloor'); }
    if (s.cleared) {
      r.clears++;
      if (r.fastestClear <= 0 || s.time < r.fastestClear) { r.fastestClear = s.time; got.add('fastestClear'); }
    }
    r.runs++;
    save(r);
    return got;
  },
};

export const fmtTime = (sec: number) => { const t = Math.round(sec); return `${Math.floor(t / 60)}분 ${t % 60}초`; };
