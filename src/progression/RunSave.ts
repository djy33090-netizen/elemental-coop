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
/** 2: 🪨 지름길 돌(scFound: 돌이 나타난 지역 · scOn: 켠 지역) 추가. 1은 그대로 옮겨 온다 */
export const WORLD_VERSION = 2;
type WorldList = 'rescued' | 'clues' | 'scenes' | 'res' | 'notes' | 'foes' | 'merges' | 'scFound' | 'scOn';
type WorldSave = { v: number } & Record<WorldList, string[]>;
const LISTS: WorldList[] = ['rescued', 'clues', 'scenes', 'res', 'notes', 'foes', 'merges', 'scFound', 'scOn'];

/** 옛 기록(v1 이상)을 지금 형식으로: 없는 목록은 빈 목록으로 채운다 */
export function migrateWorld(s: unknown): WorldSave | null {
  const o = s as Partial<WorldSave> | null;
  if (!o || typeof o.v !== 'number' || o.v < 1 || o.v > WORLD_VERSION || !Array.isArray(o.rescued) || !Array.isArray(o.clues)) return null;
  const out = { v: WORLD_VERSION } as WorldSave;
  for (const k of LISTS) out[k] = Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is string => typeof x === 'string') : [];
  return out;
}

function loadWorld(): WorldSave {
  try {
    const s = migrateWorld(JSON.parse(localStorage.getItem(WKEY) ?? 'null'));
    if (s) return s;
  } catch { /* 깨진 기록은 새로 */ }
  const out = { v: WORLD_VERSION } as WorldSave;
  for (const k of LISTS) out[k] = [];
  return out;
}

export const worldSave = {
  data: loadWorld(),
  add(kind: WorldList, id: string) {
    const list = this.data[kind];
    if (list.includes(id)) return false;
    list.push(id);
    try { localStorage.setItem(WKEY, JSON.stringify(this.data)); } catch { /* 무시 */ }
    return true;
  },
  has(kind: WorldList, id: string) { return this.data[kind].includes(id); },
  /** 🛠️ 디버그: 한 목록 비우기 */
  clear(kind: WorldList) { this.data[kind] = []; try { localStorage.setItem(WKEY, JSON.stringify(this.data)); } catch { /* 무시 */ } },
};
