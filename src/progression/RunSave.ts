import type { Kind } from '../ui/Menus';
import type { Stats } from '../core/World';
import type { Rarity } from '../content/types';

/**
 * 이번 판 저장 (localStorage 'ef-run').
 * 지역(층)에 들어설 때 저장하고, 이어하면 그 지역 입구부터 다시 시작한다.
 * 능력치는 저장하지 않는다 — 고른 강화 카드를 순서대로 다시 적용해서 되살린다.
 * 형식이 바뀌면 VERSION을 올린다 (옛 저장은 버린다).
 */
export const RUN_VERSION = 2;
const KEY = 'ef-run';

export interface RunSave {
  v: number;
  /** 저장한 때 (Date.now) */
  at: number;
  mode: 'solo' | 'duo' | 'online';
  /** 🍃 바람의 축복 */
  bless?: string;
  /** 🗺️ 고른 지역 순서 */
  order?: string[];
  kinds: Kind[];
  staffs: string[];
  /** 이번 판 지역 순서를 정하는 시드 */
  runSeed: number;
  /** 지금 지역(층) 번호와 그 던전 시드 */
  floor: number;
  seed: number;
  /** 타이틀에 보여 줄 지역 이름 */
  label: string;
  hard: boolean;
  stats: Stats;
  coopGauge: number;
  hp: number[];
  ult: number[];
  /** 고른 강화 [캐릭터 번호, 강화 id, 등급] — 고른 순서대로 */
  ups: [number, string, Rarity][];
  /** 아직 고르지 않은 강화 (보상 대기열) */
  pending: number;
  rewards: Rarity[];
  progress: number;
  /** 저주 (지역에 들어서면 풀리므로 보통 1) */
  curse: number;
  /** 뒤 단계(레벨·스킬트리·구한 주민·단서·유물)가 채운다 */
  lv: { level: number; xp: number; tree: string[] }[];
  /** 아직 고르지 않은 레벨업 갈래 (레벨 번호. 예전 저장은 'v1'·'v2') */
  treeQ?: (number | 'v1' | 'v2')[];
  /** 남은 갈래 되돌리기, 저주로 다음 갈래 둘 다 */
  undo?: number;
  curseBoth?: boolean;
  /** 카드 다시 뽑기·빼기 쓴 횟수, 뺀 카드 */
  cardUse?: { reroll: number; ban: number };
  bans?: string[];
  rescued: string[];
  clues: string[];
  relics: string[];
  /** 🕳️ 깊은 우물 판이면 모드·위협 단계 */
  well?: { mode: string; threat: number };
}

export function loadRun(): RunSave | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as RunSave;
    // 깨졌거나 옛 형식이면 무시
    if (!s || s.v !== RUN_VERSION || !Array.isArray(s.kinds) || s.kinds.length !== 2 || !Array.isArray(s.ups) || typeof s.seed !== 'number' || !s.stats) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveRun(s: RunSave) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장 공간이 없어도 게임은 계속 */ }
}

export function clearRun() {
  try { localStorage.removeItem(KEY); } catch { /* 무시 */ }
}

/** 판을 넘어 남는 기록 (localStorage 'ef-world'): 구한 주민, 모은 단서 */
const WKEY = 'ef-world';
export const WORLD_VERSION = 1;
interface WorldSave { v: number; rescued: string[]; clues: string[]; scenes: string[]; res: string[]; notes: string[]; foes: string[]; merges: string[] }

function loadWorld(): WorldSave {
  try {
    const s = JSON.parse(localStorage.getItem(WKEY) ?? 'null') as WorldSave | null;
    if (s && s.v === WORLD_VERSION && Array.isArray(s.rescued) && Array.isArray(s.clues)) return { ...s, scenes: Array.isArray(s.scenes) ? s.scenes : [], res: Array.isArray(s.res) ? s.res : [], notes: Array.isArray(s.notes) ? s.notes : [], foes: Array.isArray(s.foes) ? s.foes : [], merges: Array.isArray(s.merges) ? s.merges : [] };
  } catch { /* 깨진 기록은 새로 */ }
  return { v: WORLD_VERSION, rescued: [], clues: [], scenes: [], res: [], notes: [], foes: [], merges: [] };
}

export const worldSave = {
  data: loadWorld(),
  add(kind: 'rescued' | 'clues' | 'scenes' | 'res' | 'notes' | 'foes' | 'merges', id: string) {
    const list = this.data[kind];
    if (list.includes(id)) return false;
    list.push(id);
    try { localStorage.setItem(WKEY, JSON.stringify(this.data)); } catch { /* 무시 */ }
    return true;
  },
  has(kind: 'rescued' | 'clues' | 'scenes' | 'res' | 'notes' | 'foes' | 'merges', id: string) { return this.data[kind].includes(id); },
};
