import { CONFIG, type FloorStyle } from '../config';
import { EVENT_COUNT } from '../content/events';
import { well } from '../progression/Well';
import { REGIONS, MIDDLE_REGIONS, regionById, type RegionDef, type RegionId } from '../content/regions';
import { canPass } from '../content/terrain';
import type { GimmickKind, Touch } from '../content/gimmicks';
import type { ReactionId } from '../content/reactions';
import { placeGimmicks, type BranchGate } from './GimmickGen';
import { Bridge, Grid, Liquid, Obj, Tile } from './Grid';
import { PROPS, PROP_SETS } from '../content/props';
import { THEME_IDS, type ThemeId } from '../render/Themes';
import { templatesFor, type RoomTemplate, type Side } from '../content/rooms';

export type RoomType = 'start' | 'combat' | 'puzzle' | 'treasure' | 'boss';
export type GatePuzzle = 'icewall' | 'liquid' | 'torches' | 'plates' | 'split';

export interface DoorDef {
  tiles: number[]; toRoom: number; dir: [number, number];
  /** 순환 통로(지름길): 뒤쪽 방에 도착해야 열린다 */
  shortcut?: boolean;
  locked?: boolean;
}

export interface Room {
  id: number;
  type: RoomType;
  order: number; // 메인 경로 순서 (곁가지 방은 -1)
  /** 난이도 기준 순서 (곁가지 방은 붙어 있는 메인 방의 순서) */
  tier: number;
  main: boolean;
  /** 곁가지 방이 붙은 방 (메인 방은 -1) */
  parent: number;
  template: string;
  size: string;
  /** 이 방에서의 카메라 줌 배율 */
  zoom: number;
  x0: number; z0: number; x1: number; z1: number;
  cx: number; cz: number;
  doors: DoorDef[];
  exitDir?: [number, number];
  state: 'idle' | 'active' | 'cleared';
  explored: boolean;
  /** 비밀방: 들어가기 전에는 지도에 '?'도 안 보인다 */
  secret?: boolean;
  gate?: GatePuzzle;
  liquidKind?: Liquid;
  /** 적 소환 구역 (월드 타일 좌표, 양 끝 포함) */
  spawn?: { x0: number; z0: number; x1: number; z1: number }[];
  /** 지역 테마: 층 안에서 숲 → 얼음 동굴 → 용암 던전 순으로 깊어진다 */
  theme: ThemeId;
  /** 특별한 방 (보물방 자리에 놓인다) */
  special?: SpecialRoom;
  /** 🎲 이벤트 방 종류 (content/events.ts 번호) */
  eventId?: number;
  /** ⚔️ 레이드 방 (지역마다 하나) */
  raid?: boolean;
  /** 👑 중간보스가 함께 나오는 전투방 (층마다 하나) */
  mid?: boolean;
}

export type SpecialRoom = 'challenge' | 'curse' | 'shop' | 'event';
/** 제단: 특별한 방의 장치 (상점은 진열대 3개) */
export interface Altar extends Feature { kind: SpecialRoom; slot: number }

export interface Feature { x: number; z: number; room: number }
/** 바람: dir 방향으로 분다 (월드 기준 단위 벡터) */
export interface Wind { room: number; dir: [number, number] }

import { BUILDINGS, HOUSE_NAMES, NOTES, type Furniture, type BoxKind, type Loot } from '../content/buildings';

export interface DungeonData {
  seed: number;
  grid: Grid;
  rooms: Room[];
  plates: Feature[]; // 동시에 밟아야 하는 압력판 (방마다 2개)
  torches: Feature[]; // 불로 붙이는 횃불 (방마다 2개)
  /** 강가의 통나무 기둥: 때리면 dir 쪽으로 쓰러져 cells(액체 칸)를 덮는 다리가 된다 */
  logs: { x: number; z: number; room: number; dir: Dir; cells: number[] }[];
  /** 🥾 행군 길: 위험 종류 · 무너지는 다리(칸 목록, pit이면 낭떠러지 위 바닥) */
  trail?: 'lava' | 'water' | 'pit';
  crumbles?: { cells: number[]; pit: boolean }[];
  winds: Wind[];
  iceGates: { room: number; cells: number[] }[]; // 녹여야 하는 얼음 벽
  goals: { room: number; cells: Set<number> }[]; // 액체 건너편 (모두 도착하면 해결)
  /** 🤝 갈라진 방: 가운데 벽의 문 칸 · 발판 두 개(앞·뒤) 중 하나라도 밟으면 문이 열린다 · 출구 쪽 칸 (둘 다 오면 해결) */
  splits?: { room: number; gate: number[]; cells: Set<number> }[];
  chests: Feature[];
  altars: Altar[];
  corridors: { x: number; z: number }[]; // 미니맵용 복도 타일
  /** 순환 통로 (a: 앞쪽 방, b: 뒤쪽 방 — b에 도착하면 열린다) */
  shortcuts: { a: number; b: number }[];
  /** 소품 (막는 것은 격자에 Obj.PROP) */
  props: { x: number; z: number; kind: string; room: number }[];
  /** 부서지는 상자 칸 */
  crates: number[];
  /** 불기둥 함정 */
  vents: Feature[];
  /** 구르는 바위 길 (from → to 로 굴러간다) */
  rollers: { room: number; x0: number; z0: number; x1: number; z1: number }[];
  /** 지역 랜드마크 (3×3 가운데) */
  landmarks: { x: number; z: number; room: number; theme: ThemeId }[];
  /** 이 층 스타일 이름 */
  styleName: string;
  /** 🏠 마을 건물 */
  buildings: Building[];
  /** 🌿 원소에 반응하는 지형 (dungeon/GimmickGen.ts가 놓는다. 방장·친구가 같은 시드로 똑같이 만든다) */
  gimmicks: GimmickSpawn[];
  /** 🔑 비밀 방 (금 간 벽 뒤)과 그 안의 것 */
  secrets: { room: number; kind: string }[];
}

/** 기믹 하나가 놓인 자리. cells: 막는 칸·덩굴이 덮는 액체 칸 */
export interface GimmickSpawn {
  kind: GimmickKind; x: number; z: number; room: number;
  cells?: number[]; dir?: Dir;
  /** 반응 문: 열리는 반응 · 새긴 두 원소 */
  react?: ReactionId; icons?: [Touch, Touch];
  /** 풀: 타고 나면 드러나는 동전 무더기 */
  hidden?: boolean;
  /** 지름길 돌: 0 시작 지점 · 1 보스방 앞 */
  slot?: number;
}

export interface Building {
  id: number; room: number; name: string;
  x0: number; z0: number; x1: number; z1: number;
  door: [number, number];
  items: { x: number; z: number; kind: Furniture }[];
  boxes: { x: number; z: number; kind: BoxKind; loot: Loot }[];
  windows: { x: number; z: number; ix: number; iz: number }[];
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 이번 판의 지역 섞기 시드 (호스트가 정하고 친구 폰에 보낸다) */
let runSeed = 0;
let runOrder: RegionId[] = [];
export function setRunSeed(seed: number) {
  runSeed = seed >>> 0;
  const rest = MIDDLE_REGIONS.slice();
  if (CONFIG.dungeon.shuffleStyles) {
    const r = mulberry32(runSeed || 1);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  }
  if (well.mode === 'endless') {
    // 🕳️ 끝없는 우물: 숲·가운데 지역을 섞어 끝없이 (학교·문은 없다)
    const r = mulberry32((runSeed || 1) ^ 0x5eed);
    runOrder = [];
    while (runOrder.length < 99) {
      const bag: RegionId[] = ['rabbit', ...MIDDLE_REGIONS];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[0] === runOrder[runOrder.length - 1]) bag.push(bag.shift()!);
      runOrder.push(...bag);
    }
    return;
  }
  // 👑 보스 러시: 모든 지역의 보스를 차례로
  if (well.mode === 'rush') { runOrder = ['rabbit', ...rest, 'school', 'gate']; return; }
  // 토끼굴 마을(고정) → 가운데 지역 몇 곳 → 무너진 원소 학교 → 악마의 문
  runOrder = ['rabbit', ...rest.slice(0, CONFIG.dungeon.middleRegions), 'school', 'gate'];
}
export function getRunSeed() { return runSeed; }
/** 🗺️ 지역 순서 고르기 (진엔딩 후): 이 층에 들를 지역을 바꾼다 · 이어하기·친구 폰용으로 순서를 통째로 */
export function setRegionAt(floor: number, id: RegionId) { if (floor >= 1 && floor <= runOrder.length) runOrder[floor - 1] = id; }
export function setRunOrder(o: RegionId[]) { if (Array.isArray(o) && o.length) runOrder = o.slice(); }
/** 이 층 대신 갈 수 있는 가운데 지역 (아직 이번 판 순서에 없는 것) */
export function altRegions(): RegionId[] { return MIDDLE_REGIONS.filter((r) => !runOrder.includes(r)); }
/** 이 지역의 보스를 쓰러뜨리면 판이 끝나나 (끝없는 우물은 끝이 없다) */
export function isLastFloor(floor: number) { return well.mode !== 'endless' && floor >= runOrder.length; }
/** 이번 판에 들르는 지역 순서 */
export function runRegions(): RegionId[] { return runOrder.slice(); }
setRunSeed(0);

/** 이 층(내부 번호)의 지역 */
export function regionOf(floor: number): RegionDef {
  const id = runOrder[Math.min(runOrder.length, Math.max(1, floor)) - 1];
  return regionById(id) ?? REGIONS[0];
}

/** 이 층의 스타일: 지역이 정한다 */
export function floorStyle(floor: number): FloorStyle {
  const st = regionOf(floor).style;
  if (st === 'final') return CONFIG.dungeon.finalStyle;
  if (st === 'school') return CONFIG.dungeon.schoolStyle;
  return CONFIG.dungeon.floorStyles[st];
}

/** 이 층의 보스 (지역마다) */
export function floorBoss(floor: number) {
  return regionOf(floor).boss;
}

/** 메인 경로 순서로 테마를 나눈다: 앞 1/3 · 가운데 · 뒤(보스 포함)를 층 스타일의 지역으로 */
export function themeOf(order: number, mainLen: number, themes: ThemeId[] = ['forest', 'ice', 'lava']): ThemeId {
  if (order >= mainLen - 1) return themes[2];
  const t = order / Math.max(1, mainLen - 1);
  return t < 0.34 ? themes[0] : t < 0.67 ? themes[1] : themes[2];
}
/** 테마에 맞는 액체: 용암 지역은 용암, 나머지는 물 */
const liquidOf = (r: Room) => (r.theme === 'lava' ? Liquid.LAVA : Liquid.WATER);

export type Dir = [number, number];
const DIRS: Dir[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SIDE_DIR: Record<Side, Dir> = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] };

/** 템플릿 변형: 좌우 반전 후 90°×rot 회전 */
interface Variant { mirror: boolean; rot: number }
function xform(v: Variant, u: number, w: number): [number, number] {
  if (v.mirror) u = -u;
  switch (v.rot & 3) {
    case 1: return [-w, u];
    case 2: return [-u, -w];
    case 3: return [w, -u];
    default: return [u, w];
  }
}

/** 그래프의 방 하나 (배치 전) */
interface Node {
  id: number; type: RoomType; tpl: RoomTemplate; variant: Variant;
  w: number; h: number; // 월드 기준 안쪽 크기 (홀수)
  main: boolean; order: number; tier: number; parent: number;
  inDir?: Dir; // 부모에서 이 방으로 온 방향
  x0: number; z0: number; x1: number; z1: number; cx: number; cz: number;
}
/** 방과 방을 잇는 복도: 가운데 선(path) + 양쪽 문 위치 */
interface Link { a: number; b: number; dir: Dir; la: number; lb: number; path: [number, number][]; shortcut: boolean; cracked: boolean; /** ㄱ자 복도: b 쪽 문이 바라보는 방향 (없으면 dir의 반대) */ dirB?: Dir }

/** 생성기 작업판 크기 (배치는 여기서 하고 마지막에 잘라 낸다) */
const WORK = 1024, ORIGIN = 512;

/** 개발용: 이 템플릿을 같은 종류 방에 강제로 쓴다 (빈 문자열이면 끔) */
export const genDebug = { forceTemplate: '' };

/** team: 이번 판 캐릭터 종류. 팀이 풀 수 있는 퍼즐만 낸다 */
export function generateDungeon(seed: number, team: string[] = ['fire', 'ice'], floor = 1): DungeonData {
  const style = floorStyle(floor);
  // 지형 호환표(content/terrain.ts)와 캐릭터 능력으로 '이 짝이 넘을 수 있는가'를 판단한다
  const canIce = canPass(team, 'ice'), canLiquid = canPass(team, 'liquid');
  const gates: GatePuzzle[] = ['plates'];
  if (CONFIG.coopMech.on && CONFIG.coopMech.split.on) gates.push('split');
  if (canIce) gates.push('icewall');
  if (canLiquid) gates.push('liquid');
  if (canPass(team, 'torches')) gates.push('torches');
  const rnd = mulberry32(seed);
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const shuffle = <T,>(arr: T[]) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  const odd = (a: number, b: number) => { const n = ri(a, b); return n % 2 ? n : n + (n + 1 <= b ? 1 : -1); };
  const C = CONFIG.dungeon;
  const LAY = style.layout ?? 'rooms';
  const cw = ((style.corridorWidth ?? C.corridorWidth) - 1) / 2; // 복도 반폭

  const pickTemplate = (type: RoomType) => {
    const forced = genDebug.forceTemplate && templatesFor(type).find((t) => t.id === genDebug.forceTemplate);
    if (forced) return forced;
    const list = templatesFor(type);
    // 층 스타일이 방 모양별 등장 배율을 바꾼다
    const wt = (t: RoomTemplate) => (t.only && !(t.id in style.weights) ? 0 : (t.weight ?? 1) * (style.weights[t.id] ?? 1));
    const total = list.reduce((a, t) => a + wt(t), 0);
    let x = rnd() * total;
    for (const t of list) { x -= wt(t); if (x <= 0) return t; }
    return list[0];
  };

  const occ = new Int16Array(WORK * WORK); // 0 빈칸 · 방 id+1 · -1 복도
  const at = (x: number, z: number) => (x + ORIGIN) + (z + ORIGIN) * WORK;
  const inWork = (x: number, z: number) => x + ORIGIN >= 2 && z + ORIGIN >= 2 && x + ORIGIN < WORK - 2 && z + ORIGIN < WORK - 2;

  let nodes: Node[] = [], links: Link[] = [], mainLen = 0;

  const makeNode = (type: RoomType, main: boolean, order: number, tier: number, parent: number): Node => {
    const tpl = pickTemplate(type);
    const variant: Variant = { mirror: !!tpl.variants?.mirror && rnd() < 0.5, rot: tpl.variants?.rotate ? ri(0, 3) : 0 };
    let tw: number, th: number;
    if (tpl.fixed) [tw, th] = tpl.fixed;
    else { const [a, b] = C.sizes[tpl.size]; tw = odd(a, b); th = rnd() < 0.5 || tpl.square ? tw : odd(a, b); }
    const [w, h] = variant.rot & 1 ? [th, tw] : [tw, th];
    return { id: nodes.length, type, tpl, variant, w, h, main, order, tier, parent, x0: 0, z0: 0, x1: 0, z1: 0, cx: 0, cz: 0 };
  };

  /** 이 방의 이 벽(월드 방향)에 문을 낼 수 있나 */
  const sideOk = (n: Node, d: Dir) => {
    const sides = n.tpl.entrances;
    if (!sides) return true;
    return sides.some((s) => { const [x, z] = xform(n.variant, ...SIDE_DIR[s]); return x === d[0] && z === d[1]; });
  };
  /** 벽 위에서 문 가운데가 놓일 수 있는 범위 (모서리 피함) */
  const doorRange = (n: Node, d: Dir): [number, number] => {
    const [lo, hi, c] = d[0] !== 0 ? [n.z0, n.z1, n.cz] : [n.x0, n.x1, n.cx];
    return n.tpl.centerDoors ? [c, c] : [lo + cw + 1, hi - cw - 1];
  };

  const roomFree = (n: Node) => {
    const m = 3; // 벽 1칸 + 여유 2칸
    for (let z = n.z0 - m; z <= n.z1 + m; z++) for (let x = n.x0 - m; x <= n.x1 + m; x++) {
      if (!inWork(x, z) || occ[at(x, z)] !== 0) return false;
    }
    return true;
  };
  const markRoom = (n: Node, v: number) => {
    for (let z = n.z0 - 1; z <= n.z1 + 1; z++) for (let x = n.x0 - 1; x <= n.x1 + 1; x++) occ[at(x, z)] = v;
  };

  /** a의 d쪽 벽(문 la)에서 b의 반대쪽 벽(문 lb)까지 가운데 선을 만든다. 꺾이는 곳은 0~2번 */
  const buildPath = (a: Node, b: Node, d: Dir, la: number, lb: number): [number, number][] | null => {
    const horiz = d[0] !== 0;
    const s = horiz ? d[0] : d[1];
    const ringA = horiz ? (s > 0 ? a.x1 + 1 : a.x0 - 1) : (s > 0 ? a.z1 + 1 : a.z0 - 1);
    const ringB = horiz ? (s > 0 ? b.x0 - 1 : b.x1 + 1) : (s > 0 ? b.z0 - 1 : b.z1 + 1);
    const gap = (ringB - ringA) * s - 1;
    if (gap < 1) return null;
    const pts: [number, number][] = [];
    const P = (al: number, lat: number): [number, number] => (horiz ? [al, lat] : [lat, al]);
    if (la === lb) {
      for (let t = ringA + s; t !== ringB; t += s) pts.push(P(t, la));
      return pts;
    }
    if (gap < 3) return null;
    // 가운데쯤에서 옆으로 비켜 간다 (꺾임 2번)
    const lo = ringA + 2 * s, hi = ringB - 2 * s;
    const n = (hi - lo) * s;
    const m = lo + s * ri(0, Math.max(0, n));
    for (let t = ringA + s; t !== m; t += s) pts.push(P(t, la));
    const ls = Math.sign(lb - la);
    for (let l = la; l !== lb; l += ls) pts.push(P(m, l));
    for (let t = m; t !== ringB; t += s) pts.push(P(t, lb));
    return pts;
  };
  const pathFree = (pts: [number, number][], a: number, b: number) => {
    const r = cw + 1;
    for (const [x, z] of pts) for (let oz = -r; oz <= r; oz++) for (let ox = -r; ox <= r; ox++) {
      if (!inWork(x + ox, z + oz)) return false;
      const v = occ[at(x + ox, z + oz)];
      if (v !== 0 && v !== a + 1 && v !== b + 1) return false;
    }
    return true;
  };
  const markPath = (pts: [number, number][]) => {
    const r = cw + 1;
    for (const [x, z] of pts) for (let oz = -r; oz <= r; oz++) for (let ox = -r; ox <= r; ox++) {
      const i = at(x + ox, z + oz);
      if (occ[i] === 0) occ[i] = -1;
    }
  };

  /** n을 부모 p 옆에 놓고 복도로 잇는다 */
  const place = (n: Node, p: Node, forbid?: Dir): boolean => {
    for (let tries = 0; tries < 24; tries++) {
      // 🥾 행군 길: 큰길은 거의 앞(+x)으로만, 가끔 옆으로 꺾고 뒤로는 가지 않는다
      const d: Dir = LAY === 'march' && n.main ? (rnd() < C.march.forward ? [1, 0] : pick([[0, 1], [0, -1]] as Dir[])) : pick(DIRS);
      if (forbid && d[0] === forbid[0] && d[1] === forbid[1]) continue;
      if (!sideOk(p, d) || !sideOk(n, [-d[0], -d[1]])) continue;
      const horiz = d[0] !== 0;
      const gap = ri(style.gap[0], style.gap[1]);
      const [a0, a1] = doorRange(p, d);
      const la = ri(a0, a1);
      // 반은 곧은 복도, 반은 옆으로 비켜 가는 복도
      const lb = rnd() >= style.bend || gap < 3 ? la : la + ri(-6, 6);
      const hw = (n.w - 1) / 2, hh = (n.h - 1) / 2;
      const hl = horiz ? hh : hw; // 옆 방향 반폭
      const k = n.tpl.centerDoors ? 0 : ri(-(hl - cw - 1), hl - cw - 1);
      const c = lb - k; // 새 방의 옆 방향 중심
      let cx: number, cz: number;
      if (horiz) { cz = c; cx = d[0] > 0 ? p.x1 + 1 + gap + 1 + hw + 1 : p.x0 - 1 - gap - 1 - hw - 1; }
      else { cx = c; cz = d[1] > 0 ? p.z1 + 1 + gap + 1 + hh + 1 : p.z0 - 1 - gap - 1 - hh - 1; }
      Object.assign(n, { cx, cz, x0: cx - hw, x1: cx + hw, z0: cz - hh, z1: cz + hh });
      if (!roomFree(n)) continue;
      markRoom(n, n.id + 1);
      const pts = buildPath(p, n, d, la, lb);
      if (!pts || !pathFree(pts, p.id, n.id)) { markRoom(n, 0); continue; }
      markPath(pts);
      n.inDir = d;
      links.push({ a: p.id, b: n.id, dir: d, la, lb, path: pts, shortcut: false, cracked: false });
      return true;
    }
    return false;
  };

  /** 이미 놓인 두 메인 방 사이에 지름길을 낼 수 있으면 낸다 */
  const tryLoop = (a: Node, b: Node, maxGap = 14, maxOff = 16): boolean => {
    for (const d of DIRS) {
      const horiz = d[0] !== 0, s = horiz ? d[0] : d[1];
      // b가 a의 d쪽에 있어야 한다
      const gap = horiz ? (s > 0 ? b.x0 - a.x1 - 3 : a.x0 - b.x1 - 3) : (s > 0 ? b.z0 - a.z1 - 3 : a.z0 - b.z1 - 3);
      if (gap < 1 || gap > maxGap) continue;
      if (!sideOk(a, d) || !sideOk(b, [-d[0], -d[1]])) continue;
      const [a0, a1] = doorRange(a, d), [b0, b1] = doorRange(b, [-d[0], -d[1]]);
      const lo = Math.max(a0, b0), hi = Math.min(a1, b1);
      let la: number, lb: number;
      if (lo <= hi) { la = lb = ri(lo, hi); }
      else { la = ri(a0, a1); lb = ri(b0, b1); if (Math.abs(la - lb) > maxOff) continue; }
      const pts = buildPath(a, b, d, la, lb);
      if (!pts || !pathFree(pts, a.id, b.id)) continue;
      markPath(pts);
      links.push({ a: a.id, b: b.id, dir: d, la, lb, path: pts, shortcut: true, cracked: false });
      return true;
    }
    return false;
  };

  /** ㄱ자 복도로 a와 b를 잇는 지름길 (a에서 d1으로 나가 꺾은 뒤 b로 들어간다) */
  const tryL = (a: Node, b: Node, reach: number): boolean => {
    for (const d1 of shuffle([...DIRS])) {
      if (!sideOk(a, d1)) continue;
      for (const s2 of [1, -1]) {
        const d2: Dir = d1[0] !== 0 ? [0, s2] : [s2, 0];
        const inB: Dir = [-d2[0], -d2[1]];
        if (!sideOk(b, inB)) continue;
        const [a0, a1] = doorRange(a, d1), [b0, b1] = doorRange(b, inB);
        const h1 = d1[0] !== 0, s1 = h1 ? d1[0] : d1[1];
        const ringA = h1 ? (s1 > 0 ? a.x1 + 1 : a.x0 - 1) : (s1 > 0 ? a.z1 + 1 : a.z0 - 1);
        const ringB = h1 ? (s2 > 0 ? b.z0 - 1 : b.z1 + 1) : (s2 > 0 ? b.x0 - 1 : b.x1 + 1);
        for (let k = 0; k < 4; k++) {
          const la = ri(a0, a1), lb = ri(b0, b1);
          const run1 = (lb - ringA) * s1, run2 = (ringB - la) * s2;
          if (run1 < cw + 2 || run2 < cw + 2 || run1 + run2 > reach * 2) continue;
          const P = (al: number, lat: number): [number, number] => (h1 ? [al, lat] : [lat, al]);
          const pts: [number, number][] = [];
          for (let t = ringA + s1; t !== lb + s1; t += s1) pts.push(P(t, la));
          for (let l = la + s2; l !== ringB; l += s2) pts.push(P(lb, l));
          if (!pathFree(pts, a.id, b.id)) continue;
          markPath(pts);
          links.push({ a: a.id, b: b.id, dir: d1, la, lb, path: pts, shortcut: true, cracked: false, dirB: inB });
          return true;
        }
      }
    }
    return false;
  };

  /** 곁가지 끝방(보물·이벤트 방)에서 메인 방으로 나가는 지름길: 되돌아가지 않아도 된다 (앞쪽 방 먼저) */
  const makeExit = (t: Node): boolean => {
    const host = nodes.find((n) => n.id === t.parent);
    const from = host ? host.order : 0;
    const fwd = nodes.filter((n) => n.main && n.type !== 'boss' && n.tpl.allowBranch && n.order > from).sort((a, b) => a.order - b.order);
    const back = nodes.filter((n) => n.main && n.type !== 'boss' && n.tpl.allowBranch && n.order < from && n !== host).sort((a, b) => b.order - a.order);
    const cand = [...fwd, ...back];
    for (const [g, o] of [[14, 16], [C.exitReach, C.exitReach]]) for (const m of cand) for (let k = 0; k < 3; k++) if (tryLoop(m, t, g, o)) return true;
    for (const m of cand) if (tryL(m, t, C.exitReach)) return true;
    return false;
  };

  // 1) 그래프 + 배치: 메인 경로 → 곁가지 → 순환. 실패하면 처음부터 다시 (같은 시드면 같은 결과)
  let ok = false;
  for (let attempt = 0; attempt < C.attempts && !ok; attempt++) {
    occ.fill(0);
    nodes = []; links = [];
    const mr = well.mode === 'rush' ? CONFIG.well.rushRooms : style.mainRooms;
    mainLen = ri(mr[0], mr[1]);
    // 방 종류: 시작 → (전투/퍼즐 섞기) → 보스. 첫 방 다음은 전투
    const middle = mainLen - 2;
    const types: RoomType[] = [];
    const nPuzzle = well.mode === 'rush' ? 0 : Math.max(1, Math.round(middle * style.puzzle));
    for (let i = 0; i < middle; i++) types.push(i < nPuzzle ? 'puzzle' : 'combat');
    shuffle(types);
    if (types[0] === 'puzzle' && types.includes('combat')) { const j = types.indexOf('combat'); [types[0], types[j]] = [types[j], types[0]]; }
    // 퍼즐방 둘이 붙어 있지 않게
    for (let i = 1; i < types.length; i++) if (types[i] === 'puzzle' && types[i - 1] === 'puzzle') {
      const j = types.findIndex((t, q) => t === 'combat' && types[q - 1] !== 'puzzle' && types[q + 1] !== 'puzzle' && q !== i - 1);
      if (j >= 0) [types[i], types[j]] = [types[j], types[i]];
    }

    const start = makeNode('start', true, 0, 0, -1);
    nodes.push(start);
    { const hw = (start.w - 1) / 2, hh = (start.h - 1) / 2; Object.assign(start, { x0: -hw, x1: hw, z0: -hh, z1: hh }); }
    markRoom(start, start.id + 1);
    let fail = false;
    for (let i = 1; i < mainLen && !fail; i++) {
      const type: RoomType = i === mainLen - 1 ? 'boss' : types[i - 1];
      const n = makeNode(type, true, i, i, -1);
      nodes.push(n);
      const prev = nodes[i - 1];
      // 퍼즐방은 들어온 벽과 나가는 벽이 달라야 한다
      const forbid: Dir | undefined = prev.tpl.centerDoors && prev.inDir ? [-prev.inDir[0], -prev.inDir[1]] : undefined;
      if (!place(n, prev, forbid)) fail = true;
    }
    if (fail) continue;

    // 곁가지: 보물방 (가끔 전투방 하나를 거쳐서)
    const nBranch = ri(C.branches[0], C.branches[1]);
    const hosts = nodes.filter((n) => n.tpl.allowBranch && n.type !== 'boss');
    let placed = 0;
    for (let b = 0; b < nBranch; b++) {
      const deep = rnd() < C.deepBranch;
      let done = false;
      for (const host of shuffle([...hosts])) for (let rep = 0; rep <= C.exitRetries && !done; rep++) {
        const save = { nodes: nodes.length, links: links.length };
        const chain: RoomType[] = deep ? ['combat', 'treasure'] : ['treasure'];
        let parent = host, good = true;
        for (const t of chain) {
          const n = makeNode(t, false, -1, host.order, host.id);
          nodes.push(n);
          if (!place(n, parent)) { good = false; break; }
          parent = n;
        }
        if (good) {
          // 보물방 앞 복도는 얼음으로 막혀 있다 (이 짝이 얼음을 넘을 수 있을 때만)
          if (canIce) links[links.length - 1].cracked = true;
          // 나가는 길을 못 내면 다른 자리에 다시 놓아 본다 (마지막 시도는 그대로 둔다)
          if (makeExit(parent) || rep === C.exitRetries) { placed++; done = true; break; }
        }
        // 실패한 곁가지는 되돌린다
        for (const n of nodes.slice(save.nodes)) if (occ[at(n.cx, n.cz)] === n.id + 1) markRoom(n, 0);
        for (const l of links.slice(save.links)) { /* 복도 표시는 남아도 무해하지만 지운다 */
          const r = cw + 1;
          for (const [x, z] of l.path) for (let oz = -r; oz <= r; oz++) for (let ox = -r; ox <= r; ox++) if (occ[at(x + ox, z + oz)] === -1) occ[at(x + ox, z + oz)] = 0;
        }
        nodes.length = save.nodes; links.length = save.links;
      }
    }
    // 시도가 반을 넘기면 조건을 풀어 준다 (곁가지·지름길을 붙일 방이 적은 경우)
    const relax = attempt > C.attempts / 2;
    if (placed < C.branches[0] && !relax) continue;

    // 순환 통로 (메인 방끼리, 두 칸 이상 떨어진 방)
    const nLoop = ri(style.loops[0], style.loops[1]);
    const pairs: [Node, Node][] = [];
    for (let i = 0; i < mainLen; i++) for (let j = i + 2; j < mainLen - 1; j++) {
      const a = nodes[i], b = nodes[j];
      if (a.tpl.allowBranch && b.tpl.allowBranch) pairs.push([a, b]);
    }
    let loops = 0;
    for (const [a, b] of shuffle(pairs)) { if (loops >= nLoop) break; if (tryLoop(a, b)) loops++; }
    if (loops < style.loops[0] && !relax) continue;
    ok = true;
  }
  if (!ok) throw new Error(`던전 배치 실패 (seed ${seed})`);

  // 2) 작업판에서 잘라 내 실제 격자를 만든다
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  const grow = (x0: number, z0: number, x1: number, z1: number) => { minX = Math.min(minX, x0); minZ = Math.min(minZ, z0); maxX = Math.max(maxX, x1); maxZ = Math.max(maxZ, z1); };
  for (const n of nodes) grow(n.x0 - 1, n.z0 - 1, n.x1 + 1, n.z1 + 1);
  for (const l of links) for (const [x, z] of l.path) grow(x - cw - 1, z - cw - 1, x + cw + 1, z + cw + 1);
  const pad = 2;
  const ox = pad - minX, oz = pad - minZ;
  const grid = new Grid(maxX - minX + 1 + pad * 2, maxZ - minZ + 1 + pad * 2);

  const rooms: Room[] = nodes.map((n) => ({
    id: n.id, type: n.type, order: n.main ? n.order : -1, tier: n.tier, main: n.main, parent: n.parent,
    template: n.tpl.id, size: n.tpl.size, zoom: n.tpl.zoom ?? CONFIG.camera.roomZoom[n.tpl.size] ?? 1,
    x0: n.x0 + ox, x1: n.x1 + ox, z0: n.z0 + oz, z1: n.z1 + oz, cx: n.cx + ox, cz: n.cz + oz,
    doors: [], state: 'idle', explored: false, theme: themeOf(n.tier, mainLen, style.themes),
  }));

  // 특별한 방: 보물방 몇 개를 도전방·저주방·상점방으로 (층마다 종류별 최대 1개)
  {
    const S = CONFIG.specialRooms;
    const kinds = shuffle([...S.kinds] as SpecialRoom[]);
    for (const r of rooms) {
      if (r.type !== 'treasure' || !kinds.length) continue;
      if (rnd() < S.chance) { r.special = kinds.shift(); if (r.special === 'event') r.eventId = Math.floor(rnd() * EVENT_COUNT); }
    }
  }

  // ⚔️ 레이드 방: 큰길 가운데쯤(35~85%)의 전투방 중 가장 넓은 방 하나 (보스 러시 제외)
  if (well.mode !== 'rush') {
    const cand = rooms.filter((r) => r.type === 'combat' && r.main && r.order >= mainLen * 0.35 && r.order <= mainLen * 0.85);
    let best: Room | null = null, ba = -1;
    for (const r of cand) { const a = (r.x1 - r.x0 + 1) * (r.z1 - r.z0 + 1); if (a > ba) { ba = a; best = r; } }
    if (best) best.raid = true;
    // 👑 중간보스 방: 레이드가 아닌 큰길 앞쪽 전투방 하나
    const M = CONFIG.mid;
    let mc = rooms.filter((r) => r.type === 'combat' && r.main && !r.raid && r.order >= mainLen * M.from && r.order <= mainLen * M.to);
    if (!mc.length) mc = rooms.filter((r) => r.type === 'combat' && !r.raid && r.order > 0); // 범위에 없으면 아무 전투방이나
    if (mc.length) mc[Math.floor(rnd() * mc.length)].mid = true;
  }

  // 3) 방 깎기
  for (const r of rooms) {
    for (let z = r.z0 - 1; z <= r.z1 + 1; z++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) {
      const inner = x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
      grid.set(x, z, inner ? Tile.FLOOR : Tile.WALL);
      if (inner) grid.roomId[grid.idx(x, z)] = r.id;
    }
  }

  const data: DungeonData = {
    seed, grid, rooms, plates: [], torches: [], winds: [], iceGates: [], goals: [], chests: [], altars: [], corridors: [], shortcuts: [], logs: [],
    props: [], crates: [], vents: [], rollers: [], landmarks: [], styleName: style.name, buildings: [], gimmicks: [], secrets: [],
  };
  /** 곁길(보물방) 입구: 얼음·반응 문·금 간 벽 중 무엇으로 막을지는 다 놓은 뒤 정한다 */
  const branchGates: BranchGate[] = [];
  const iceTile = (x: number, z: number) => { grid.set(x, z, Tile.ICE); grid.iceHp[grid.idx(x, z)] = CONFIG.puzzle.iceTileHp; };

  // 4) 복도 + 문
  const corridorSeen = new Set<number>();
  const own = new Int32Array(grid.w * grid.h).fill(-1); // 복도 칸(바닥·벽)이 어느 길 것인지
  for (const [li, l] of links.entries()) {
    const a = rooms[l.a], b = rooms[l.b];
    const pts = l.path.map(([x, z]) => [x + ox, z + oz] as [number, number]);
    // 벽 먼저 (빈칸에만), 그다음 바닥
    for (const [x, z] of pts) for (let dz = -cw - 1; dz <= cw + 1; dz++) for (let dx = -cw - 1; dx <= cw + 1; dx++) {
      if (grid.get(x + dx, z + dz) === Tile.VOID) { grid.set(x + dx, z + dz, Tile.WALL); own[grid.idx(x + dx, z + dz)] = li; }
    }
    for (const [x, z] of pts) for (let dz = -cw; dz <= cw; dz++) for (let dx = -cw; dx <= cw; dx++) {
      const i = grid.idx(x + dx, z + dz);
      if (grid.roomId[i] >= 0) continue;
      grid.set(x + dx, z + dz, Tile.FLOOR);
      own[i] = own[i] >= 0 && own[i] !== li ? -2 : own[i] === -2 ? -2 : li; // -2: 두 길이 겹친 칸
      if (!corridorSeen.has(i)) { corridorSeen.add(i); data.corridors.push({ x: x + dx, z: z + dz }); }
    }
    // 문: 두 방의 벽 위 (복도 바닥이 벽을 뚫은 자리)
    const [dx, dz] = l.dir;
    const horiz = dx !== 0;
    const doorA: DoorDef = { tiles: [], toRoom: b.id, dir: [dx, dz], shortcut: l.shortcut, locked: l.shortcut };
    const doorB: DoorDef = { tiles: [], toRoom: a.id, dir: [-dx, -dz], shortcut: l.shortcut, locked: l.shortcut };
    const dB: Dir = l.dirB ?? [-dx, -dz];
    if (l.dirB) doorB.dir = dB;
    const horizB = dB[0] !== 0;
    const ringA = horiz ? (dx > 0 ? a.x1 + 1 : a.x0 - 1) : (dz > 0 ? a.z1 + 1 : a.z0 - 1);
    const ringB = horizB ? (dB[0] > 0 ? b.x1 + 1 : b.x0 - 1) : (dB[1] > 0 ? b.z1 + 1 : b.z0 - 1);
    const la = l.la + (horiz ? oz : ox), lb = l.lb + (horizB ? oz : ox);
    for (let o = -cw; o <= cw; o++) {
      const [xa, za] = horiz ? [ringA, la + o] : [la + o, ringA];
      const [xb, zb] = horizB ? [ringB, lb + o] : [lb + o, ringB];
      grid.set(xa, za, Tile.DOOR); doorA.tiles.push(grid.idx(xa, za));
      grid.set(xb, zb, Tile.DOOR); doorB.tiles.push(grid.idx(xb, zb));
    }
    for (const i of [...doorA.tiles, ...doorB.tiles]) grid.open[i] = l.shortcut ? 0 : 1;
    if (!l.shortcut && !b.main && b.type === 'treasure') {
      // 곁길(보물방) 복도 가운데를 가로지르는 칸: 얼음·반응 문·금 간 벽 자리 (정하기는 나중에)
      // 곧은 구간(앞뒤 칸이 일직선)에서 가운데에 가장 가까운 칸
      let m = Math.floor(pts.length / 2);
      const straight = (q: number) => q > 0 && q < pts.length - 1 && pts[q + 1][0] - pts[q][0] === pts[q][0] - pts[q - 1][0] && pts[q + 1][1] - pts[q][1] === pts[q][1] - pts[q - 1][1];
      for (let o = 0; o < pts.length; o++) { if (straight(m + o)) { m += o; break; } if (straight(m - o)) { m -= o; break; } }
      const [x, z] = pts[m], [x2, z2] = pts[Math.min(pts.length - 1, m + 1)];
      const px = -(z2 - z), pz = x2 - x;
      const cells: number[] = [];
      for (let o = -cw; o <= cw; o++) cells.push(grid.idx(x + px * o, z + pz * o));
      const back = pts[Math.max(0, m - 2)];
      branchGates.push({ room: b.id, host: a.id, cells, ice: l.cracked, x, z, fx: back[0], fz: back[1] });
    }
    a.doors.push(doorA);
    b.doors.push(doorB);
    if (l.shortcut) data.shortcuts.push({ a: a.id, b: b.id });
    if (a.main && b.main && b.id === a.id + 1 && !l.shortcut) a.exitDir = [dx, dz];
  }

  // 4-1) 🌳 들판·🥾 행군 길: 지역마다 걷는 느낌을 바꾼다
  if (LAY === 'field') shapeField(); else if (LAY === 'march') shapeMarch();
  function shapeField() {
    const F = C.field;
    // 오솔길이 군데군데 넓어진다 (다른 길·방과는 섞이지 않게: 빈칸이나 이 길의 벽만 판다)
    for (const [li, l] of links.entries()) {
      const pts = l.path.map(([x, z]) => [x + ox, z + oz] as [number, number]);
      for (let k = F.blobEvery; k < pts.length - F.blobEvery; k += F.blobEvery) {
        if (rnd() >= F.blobChance) continue;
        const [cx, cz] = pts[k], R = cw + ri(F.blobR[0], F.blobR[1]);
        const ok = (x: number, z: number) => {
          if (x < 1 || z < 1 || x > grid.w - 2 || z > grid.h - 2) return false;
          const i = grid.idx(x, z), t = grid.get(x, z);
          if (grid.roomId[i] >= 0 || !(t === Tile.VOID || (t === Tile.WALL && own[i] === li))) return false;
          for (let oz2 = -1; oz2 <= 1; oz2++) for (let ox2 = -1; ox2 <= 1; ox2++) {
            const j = grid.idx(x + ox2, z + oz2), tj = grid.tiles[j] as Tile;
            if (grid.roomId[j] >= 0 || tj === Tile.DOOR) return false;
            if ((tj === Tile.FLOOR || tj === Tile.ICE) && own[j] !== li) return false;
          }
          return true;
        };
        const cut: [number, number][] = [];
        for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) if (Math.hypot(x - cx, z - cz) <= R + 0.3 && ok(x, z)) cut.push([x, z]);
        for (const [x, z] of cut) { const i = grid.idx(x, z); grid.set(x, z, Tile.FLOOR); own[i] = li; if (!corridorSeen.has(i)) { corridorSeen.add(i); data.corridors.push({ x, z }); } }
        for (const [x, z] of cut) for (let oz2 = -1; oz2 <= 1; oz2++) for (let ox2 = -1; ox2 <= 1; ox2++) if (grid.get(x + ox2, z + oz2) === Tile.VOID) { grid.set(x + ox2, z + oz2, Tile.WALL); own[grid.idx(x + ox2, z + oz2)] = li; }
      }
    }
  }
  function shapeMarch() {
    const M = C.march, kind = style.trail;
    if (!kind || cw < 2) return;
    data.trail = kind;
    data.crumbles = [];
    let seg: number[] = [];
    // 다리 칸: 액체 위 돌다리(얼음 판처럼 시간이 다 되면 사라진다 → 무너지는 다리) / 낭떠러지 위 바닥
    const hazard = (x: number, z: number, deck: boolean) => {
      if (kind === 'pit') { if (!deck) grid.set(x, z, Tile.PIT); else seg.push(grid.idx(x, z)); return; }
      grid.setLiquid(x, z, kind === 'lava' ? Liquid.LAVA : Liquid.WATER);
      if (deck) { grid.freeze(x, z, CONFIG.hazards.trail.bridgeT, Bridge.STONE); seg.push(grid.idx(x, z)); }
    };
    for (const [li, l] of links.entries()) {
      const a = rooms[l.a], b = rooms[l.b];
      if (l.shortcut || !a.main || !b.main) continue;
      const pts = l.path.map(([x, z]) => [x + ox, z + oz] as [number, number]);
      const straight = (k: number) => k > 0 && k < pts.length - 1 && pts[k + 1][0] - pts[k][0] === pts[k][0] - pts[k - 1][0] && pts[k + 1][1] - pts[k][1] === pts[k][1] - pts[k - 1][1];
      for (let k = M.safe; k < pts.length - M.safe;) {
        const len = ri(M.segment[0], M.segment[1]), roll = rnd();
        const mode = roll < M.lane ? 'lane' : roll < M.lane + M.bridge ? 'bridge' : 'none';
        for (let j = k; j < Math.min(k + len, pts.length - M.safe); j++) {
          if (mode === 'none' || !straight(j)) continue;
          const [x, z] = pts[j], [x2, z2] = pts[j + 1];
          const px = -(z2 - z), pz = x2 - x;
          for (let o = -cw; o <= cw; o++) {
            const cx = x + px * o, cz = z + pz * o, i = grid.idx(cx, cz);
            if (grid.get(cx, cz) !== Tile.FLOOR || own[i] !== li || grid.roomId[i] >= 0) continue;
            const side = Math.abs(o) === cw;
            if (mode === 'lane' && side) hazard(cx, cz, false);
            else if (mode === 'bridge') hazard(cx, cz, !side);
          }
        }
        if (seg.length) { data.crumbles.push({ cells: seg, pit: kind === 'pit' }); seg = []; }
        k += len + ri(1, 3);
      }
    }
  }

  // 5) 방 내용물: 템플릿이 그린다 (반전·회전 적용)
  for (const r of rooms) {
    const n = nodes[r.id];
    const v = n.variant;
    const [tw, th] = v.rot & 1 ? [n.h, n.w] : [n.w, n.h];
    const W = (u: number, q: number): [number, number] => { const [a, b] = xform(v, u, q); return [r.cx + a, r.cz + b]; };
    const inside = (x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
    const inBand = (x: number, z: number) => x >= r.x0 + 2 && x <= r.x1 - 2 && z >= r.z0 + 2 && z <= r.z1 - 2;
    // 채우기 규칙용: 이 방에 들어간 것의 종류
    const has = { terrain: false, device: false, prop: false, breakable: false };
    const free = (x: number, z: number) => inside(x, z) && grid.get(x, z) === Tile.FLOOR && !grid.obj[grid.idx(x, z)] && !grid.rail[grid.idx(x, z)] && !grid.stair[grid.idx(x, z)];
    // 문 앞 3칸은 비워 둔다
    const nearDoor = (x: number, z: number) => r.doors.some((d) => d.tiles.some((i) => Math.abs((i % grid.w) - x) + Math.abs(Math.floor(i / grid.w) - z) <= 3));
    const propSet = pick(PROP_SETS[r.theme]);
    const putProp = (x: number, z: number, kind: string) => {
      if (!free(x, z) || nearDoor(x, z) || !PROPS[kind]) return false;
      data.props.push({ x, z, kind, room: r.id });
      if (PROPS[kind].solid) grid.obj[grid.idx(x, z)] = Obj.PROP;
      has.prop = true;
      return true;
    };
    const putCrate = (x: number, z: number) => {
      if (!free(x, z) || nearDoor(x, z)) return false;
      grid.obj[grid.idx(x, z)] = Obj.CRATE;
      data.crates.push(grid.idx(x, z));
      has.breakable = true;
      return true;
    };
    /** 벽 바로 안쪽(벽가) 칸 하나를 무작위로 */
    const edgeCell = (): [number, number] => {
      const side = ri(0, 3);
      if (side === 0) return [ri(r.x0, r.x1), r.z0];
      if (side === 1) return [ri(r.x0, r.x1), r.z1];
      if (side === 2) return [r.x0, ri(r.z0, r.z1)];
      return [r.x1, ri(r.z0, r.z1)];
    };
    const scatterProps = (n: number) => { for (let k = 0, t = 0; k < n && t < n * 12; t++) { const [x, z] = edgeCell(); if (putProp(x, z, pick(propSet))) k++; } };
    const scatterCrates = (n: number) => {
      for (let k = 0, t = 0; k < n && t < n * 12; t++) {
        const [x, z] = edgeCell();
        if (!putCrate(x, z)) continue;
        k++;
        // 무더기: 옆에 한두 개 더
        for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (rnd() < 0.35) putCrate(x + dx, z + dz);
      }
    };
    const putVent = (x: number, z: number) => {
      if (!free(x, z) || nearDoor(x, z) || grid.levelAt(x, z) !== 0) return false;
      data.vents.push({ x, z, room: r.id });
      has.device = true;
      return true;
    };
    n.tpl.build?.({
      hu: (tw - 1) / 2, hv: (th - 1) / 2, rnd, ri, pick,
      wall: (u, q) => { const [x, z] = W(u, q); if (inside(x, z)) { grid.set(x, z, Tile.WALL); has.terrain = true; } },
      pit: (u, q) => { const [x, z] = W(u, q); if (inside(x, z)) { grid.set(x, z, Tile.PIT); has.terrain = true; } },
      carve: (u, q) => { const [x, z] = W(u, q); if (inside(x, z) && grid.get(x, z) === Tile.WALL) grid.set(x, z, Tile.FLOOR); },
      liquid: (u, q, kind) => { const [x, z] = W(u, q); if (inside(x, z) && grid.get(x, z) === Tile.FLOOR && grid.levelAt(x, z) === 0) { grid.setLiquid(x, z, kind ?? liquidOf(r)); has.terrain = true; } },
      deck: (u, q) => { const [x, z] = W(u, q); if (inside(x, z) && grid.get(x, z) === Tile.LIQUID) { const i = grid.idx(x, z); grid.set(x, z, Tile.FLOOR); grid.liquid[i] = 0; grid.deck[i] = 1; } },
      chest: (u, q) => {
        const [x, z] = W(u, q);
        if (!r.special) { data.chests.push({ x, z, room: r.id }); return; }
        if (r.special === 'event') { const g = CONFIG.specialRooms.eventGap / 2; for (const k of [0, 1]) { const [sx, sz] = W(u + (k ? g : -g), q); data.altars.push({ x: sx, z: sz, room: r.id, kind: 'event', slot: k }); } return; }
        if (r.special !== 'shop') { data.altars.push({ x, z, room: r.id, kind: r.special, slot: 0 }); return; }
        // 상점: 가운데 줄에 진열대 (물건 수만큼)
        const ns = CONFIG.specialRooms.shop.length;
        for (let k = 0; k < ns; k++) { const [sx, sz] = W(u + (k - (ns - 1) / 2) * CONFIG.specialRooms.shopGap, q); data.altars.push({ x: sx, z: sz, room: r.id, kind: 'shop', slot: k }); }
      },
      height: (u, q, lv) => { const [x, z] = W(u, q); if (inBand(x, z)) { grid.level[grid.idx(x, z)] = Math.max(-2, Math.min(2, lv)); has.terrain = true; } },
      stair: (u, q, lv) => { const [x, z] = W(u, q); if (inBand(x, z)) { grid.level[grid.idx(x, z)] = lv; grid.stair[grid.idx(x, z)] = 1; } },
      rail: (u, q) => { const [x, z] = W(u, q); if (inside(x, z) && grid.get(x, z) === Tile.FLOOR) grid.rail[grid.idx(x, z)] = 1; },
      levelOf: (u, q) => { const [x, z] = W(u, q); return grid.levelAt(x, z); },
      prop: (u, q, kind) => { putProp(...W(u, q), kind); },
      scatterProps,
      crate: (u, q) => { putCrate(...W(u, q)); },
      scatterCrates,
      vent: (u, q) => { putVent(...W(u, q)); },
      roller: (q, dir) => {
        const [ax, az] = W(-dir * tw, q), [bx, bz] = W(dir * tw, q);
        const cl = (x: number, z: number): [number, number] => [Math.max(r.x0, Math.min(r.x1, x)), Math.max(r.z0, Math.min(r.z1, z))];
        const [x0, z0] = cl(ax, az), [x1, z1] = cl(bx, bz);
        data.rollers.push({ room: r.id, x0, z0, x1, z1 });
        has.device = true;
      },
    });
    // 채우기 규칙: 넓은 방은 지형·장치·소품·부서지는 것 중 3가지 이상
    if (n.tpl.size === 'large' && (r.type === 'combat' || r.type === 'start')) {
      const want = CONFIG.dungeon.fillKinds;
      const count = () => +has.terrain + +has.device + +has.prop + +has.breakable;
      if (count() < want && !has.prop) scatterProps(ri(4, 7));
      if (count() < want && !has.breakable) scatterCrates(ri(2, 4));
      for (let t = 0; t < 20 && count() < want && !has.device; t++) putVent(ri(r.x0 + 3, r.x1 - 3), ri(r.z0 + 3, r.z1 - 3));
    } else if (r.type === 'combat' && rnd() < 0.5) scatterProps(ri(1, 3));
    if (n.tpl.spawnZones) {
      const hu = (tw - 1) / 2, hv = (th - 1) / 2;
      r.spawn = n.tpl.spawnZones.map((zn) => {
        const [ax, az] = W(Math.round(zn.u[0] * hu), Math.round(zn.v[0] * hv));
        const [bx, bz] = W(Math.round(zn.u[1] * hu), Math.round(zn.v[1] * hv));
        return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
      });
    }
  }

  // 5-1) 🌳 들판: 빈터 가장자리를 울퉁불퉁하게 (방 안 지형을 다 그린 뒤, 길이 막히면 그 방은 되돌린다)
  if (LAY === 'field') roughRooms();
  function roughRooms() {
    const F = C.field;
    const taken = new Set<number>();
    for (const q of [...data.props, ...data.chests, ...data.altars, ...data.vents]) taken.add(grid.idx(q.x, q.z));
    const walk = (i: number) => { const t = grid.tiles[i] as Tile; return (t === Tile.FLOOR || t === Tile.DOOR || t === Tile.ICE) && !grid.rail[i] && grid.obj[i] !== Obj.PROP; };
    /** 방 안(+문) 칸 중 첫 문에서 걸어서 닿는 칸 */
    const reach = (r: Room) => {
      const seen = new Set<number>(), st = [r.doors[0].tiles[0]];
      seen.add(st[0]);
      while (st.length) {
        const i = st.pop()!, x = i % grid.w, z = Math.floor(i / grid.w);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz, j = grid.idx(nx, nz);
          if (seen.has(j) || nx < r.x0 - 1 || nx > r.x1 + 1 || nz < r.z0 - 1 || nz > r.z1 + 1 || !walk(j)) continue;
          if (Math.abs(grid.levelAt(nx, nz) - grid.levelAt(x, z)) > CONFIG.world.stepUp && !grid.stair[i] && !grid.stair[j]) continue;
          seen.add(j); st.push(j);
        }
      }
      return seen;
    };
    for (const r of rooms) {
      if ((r.type !== 'combat' && r.type !== 'start') || r.size === 'small' || !r.doors.length) continue;
      const before = reach(r);
      const D = r.size === 'large' ? F.roughDepth : F.roughDepth - 1;
      const nearDoor = (x: number, z: number) => r.doors.some((d) => d.tiles.some((i) => Math.abs((i % grid.w) - x) + Math.abs(Math.floor(i / grid.w) - z) <= 4));
      const edges: [number, number, number, number, number, number][] = [
        [r.x0, r.z0, 1, 0, 0, 1], [r.x0, r.z1, 1, 0, 0, -1], [r.x0, r.z0, 0, 1, 1, 0], [r.x1, r.z0, 0, 1, -1, 0],
      ];
      const made: number[] = [];
      for (const [sx, sz, ax, az, nx, nz] of edges) {
        const len = ax ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
        let dep = ri(0, D);
        for (let k = 0; k < len; k++) {
          dep = Math.max(0, Math.min(D, dep + ri(-1, 1)));
          for (let q = 0; q < dep; q++) {
            const x = sx + ax * k + nx * q, z = sz + az * k + nz * q, i = grid.idx(x, z);
            if (grid.get(x, z) !== Tile.FLOOR || grid.obj[i] || grid.rail[i] || grid.stair[i] || grid.deck[i] || taken.has(i) || nearDoor(x, z)) continue;
            grid.set(x, z, Tile.WALL); made.push(i);
          }
        }
      }
      // 검사: 전에 닿던 칸(새 벽 제외)과 모든 문이 아직 닿는가
      const after = reach(r), madeSet = new Set(made);
      let bad = r.doors.some((d) => d.tiles.some((i) => !after.has(i) && grid.open[i]));
      if (!bad) for (const i of before) if (!madeSet.has(i) && !after.has(i)) { bad = true; break; }
      if (bad) for (const i of made) grid.tiles[i] = Tile.FLOOR;
    }
  }

  // 6) 퍼즐방 출구 장치 (출구 방향 기준)
  for (const r of rooms) {
    if (r.type !== 'puzzle' || !r.exitDir) continue;
    const [dx, dz] = r.exitDir;
    const along = dx !== 0 ? r.x1 - r.x0 + 1 : r.z1 - r.z0 + 1;
    const half = dx !== 0 ? (r.z1 - r.z0) / 2 : (r.x1 - r.x0) / 2;
    // u: 출구 벽에서 안쪽으로의 거리(1=벽 바로 앞), v: 옆 방향 오프셋
    const L = (u: number, v: number): [number, number] => {
      if (dx > 0) return [r.x1 + 1 - u, r.cz + v];
      if (dx < 0) return [r.x0 - 1 + u, r.cz + v];
      if (dz > 0) return [r.cx + v, r.z1 + 1 - u];
      return [r.cx + v, r.z0 - 1 + u];
    };
    // 옆 방향(v+)의 월드 벡터
    const side: [number, number] = dx !== 0 ? [0, 1] : [1, 0];
    r.gate = pick(gates);
    const exitDoor = r.doors.find((d) => d.toRoom === r.id + 1)!;
    for (const i of exitDoor.tiles) grid.open[i] = 0;
    const river = (u0: number, u1: number) => {
      r.liquidKind = liquidOf(r);
      for (let u = u0; u <= u1; u++) for (let v = -half; v <= half; v++) grid.setLiquid(...L(u, v), r.liquidKind);
      // 최후의 안전장치: 강가(들어오는 쪽)에 누구나 쓰러뜨릴 수 있는 통나무 기둥 → 쓰러지면 강을 가로지르는 다리
      const vl = pick([-1, 1]) * Math.max(1, Math.floor(half) - 1);
      const [lx, lz] = L(u1 + 1, vl);
      const cells: number[] = [];
      for (let u = u1; u >= u0; u--) cells.push(grid.idx(...L(u, vl)));
      grid.obj[grid.idx(lx, lz)] = Obj.CRATE;
      data.logs.push({ x: lx, z: lz, room: r.id, dir: [dx, dz] as Dir, cells });
    };
    if (r.gate === 'icewall') {
      const cells: number[] = [];
      for (let u = 1; u <= 2; u++) for (let v = -1; v <= 1; v++) { const [x, z] = L(u, v); iceTile(x, z); cells.push(grid.idx(x, z)); }
      data.iceGates.push({ room: r.id, cells });
      if (rnd() < 0.6 && canLiquid) river(4, 5);
    } else if (r.gate === 'liquid') {
      river(4, 6);
      const cells = new Set<number>();
      for (let u = 1; u <= 3; u++) for (let v = -half; v <= half; v++) { const [x, z] = L(u, v); cells.add(grid.idx(x, z)); }
      data.goals.push({ room: r.id, cells });
    } else if (r.gate === 'torches') {
      const s = pick([-1, 1]);
      const vt = s * (half - 2);
      // 횃불 세 개: 얼음벽 하나(폭 3)로 겨우 다 가릴 수 있게 나란히
      for (const u of [5, 6, 7]) { const [x, z] = L(u, vt); data.torches.push({ x, z, room: r.id }); }
      // 바람은 반대편 벽에서 횃불 쪽으로 분다
      data.winds.push({ room: r.id, dir: [side[0] * s, side[1] * s] });
    } else if (r.gate === 'split') {
      // 출구 쪽을 가로막는 벽 + 가운데 문(창살). 들어오는 쪽 발판·출구 쪽 발판 중 하나라도 밟으면 열린다
      const uw = CONFIG.coopMech.split.wall;
      const gate: number[] = [];
      for (let v = -Math.floor(half); v <= Math.ceil(half); v++) {
        const [x, z] = L(uw, v), i = grid.idx(x, z);
        grid.obj[i] = 0; grid.level[i] = 0;
        if (Math.abs(v) <= 1) { grid.set(x, z, Tile.DOOR); grid.open[i] = 0; gate.push(i); }
        else grid.set(x, z, Tile.WALL);
      }
      const cells = new Set<number>();
      for (let u = 1; u < uw; u++) for (let v = -half; v <= half; v++) { const [x, z] = L(u, v); cells.add(grid.idx(x, z)); }
      const s = pick([-1, 1]);
      const [ax, az] = L(uw + 3, s * (Math.floor(half) - 1));
      const [bx, bz] = L(Math.max(1, uw - 2), -s * (Math.floor(half) - 1));
      for (const [x, z] of [[ax, az], [bx, bz]]) { const i = grid.idx(x, z); grid.obj[i] = 0; grid.level[i] = 0; }
      data.plates.push({ x: ax, z: az, room: r.id }, { x: bx, z: bz, room: r.id });
      (data.splits ??= []).push({ room: r.id, gate, cells });
    } else {
      const u = Math.min(along - 3, 9);
      const [ax, az] = L(u, -(half - 1));
      const [bx, bz] = L(u, half - 1);
      data.plates.push({ x: ax, z: az, room: r.id }, { x: bx, z: bz, room: r.id });
    }
  }
  // 7) 지역 랜드마크: 테마 지역마다 1~2개, 넓은 방 가운데 근처의 빈 3×3 자리
  for (const th of THEME_IDS) {
    const hosts = shuffle(rooms.filter((r) => r.theme === th && r.main && (r.type === 'combat' || r.type === 'start') && r.size !== 'small'));
    const want = Math.min(hosts.length, hosts.length >= 4 ? 2 : 1);
    let placed = 0;
    for (const r of hosts) {
      if (placed >= want) break;
      const spots: [number, number][] = [];
      for (let z = r.z0 + 3; z <= r.z1 - 3; z++) for (let x = r.x0 + 3; x <= r.x1 - 3; x++) spots.push([x, z]);
      spots.sort((a, b) => Math.hypot(a[0] - r.cx, a[1] - r.cz) - Math.hypot(b[0] - r.cx, b[1] - r.cz));
      for (const [x, z] of spots.slice(0, 80)) {
        if (Math.abs(x - r.cx) <= 1 && Math.abs(z - r.cz) <= 1) continue; // 한가운데는 비운다
        let ok = true;
        for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2; dx++) {
          const i = grid.idx(x + dx, z + dz);
          if (grid.tiles[i] !== Tile.FLOOR || grid.obj[i] || grid.level[i] !== 0 || grid.stair[i] || grid.rail[i]) { ok = false; break; }
        }
        if (!ok) continue;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) grid.obj[grid.idx(x + dx, z + dz)] = Obj.PROP;
        data.landmarks.push({ x, z, room: r.id, theme: th });
        placed++;
        break;
      }
    }
  }
  placeBuildings(data, floor, rnd);
  // 🌿 기믹: 곁길 입구(얼음·반응 문·금 간 벽) · 풀숲 · 덩굴 다리 · 열매 · 지름길 돌 자리
  placeGimmicks(data, { team, floor, region: regionOf(floor).id, rnd, gates: branchGates, iceTile: (i) => iceTile(i % grid.w, Math.floor(i / grid.w)) });
  return data;
}

/**
 * 8) 🏠 마을 구역: 출발 방과 앞쪽 방들에 문 달린 건물 3~6채.
 * 둘레 1칸은 꼭 바닥으로 남겨서 (돌아갈 길) 방을 막지 않는다. 앞쪽(카메라 쪽) 벽은 낮게 → 안이 보인다.
 */
function placeBuildings(data: DungeonData, floor: number, rnd: () => number) {
  const region = regionOf(floor).id;
  const named = BUILDINGS[region] ?? [];
  if (region === 'gate') return;
  const { grid, rooms } = data;
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const want = Math.max(named.length, ri(3, 6));
  const hosts = rooms.filter((r) => r.main && (r.type === 'start' || r.type === 'combat') && r.size !== 'small').sort((a, b) => a.order - b.order).slice(0, 6);
  // 자리가 모자라면 뒤쪽 전투방·곁방(보물·상점 제외한 전투방)까지
  hosts.push(...rooms.filter((r) => !hosts.includes(r) && r.type === 'combat'));
  // 막으면 안 되는 칸: 장치·상자·제단·통나무·랜드마크 둘레
  const busy = new Set<number>();
  const mark = (x: number, z: number, r = 1) => { for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) busy.add(grid.idx(x + dx, z + dz)); };
  for (const f of [...data.plates, ...data.torches, ...data.chests, ...data.vents]) mark(f.x, f.z, 2);
  for (const a of data.altars) mark(a.x, a.z, 2);
  for (const l of data.landmarks) mark(l.x, l.z, 3);
  for (const l of data.logs) { mark(l.x, l.z, 2); for (const c of l.cells) busy.add(c); }
  const notes = NOTES.filter((n) => n.region === 'any').map((n) => n.id);
  let made = 0, ni = 0;
  for (let pass = 0; pass < 3 && made < want; pass++) for (const r of hosts) {
    if (made >= want) break;
    for (let tries = 0; tries < 90; tries++) {
      const bw = ri(5, 6), bh = ri(5, 6);
      const x0 = ri(r.x0 + 2, r.x1 - 2 - bw + 1), z0 = ri(r.z0 + 2, r.z1 - 2 - bh + 1);
      const x1 = x0 + bw - 1, z1 = z0 + bh - 1;
      if (x1 > r.x1 - 2 || z1 > r.z1 - 2) continue;
      // 방 한가운데(보스·웨이브·출발 자리)는 비운다
      if (r.cx >= x0 - 1 && r.cx <= x1 + 1 && r.cz >= z0 - 1 && r.cz <= z1 + 1) continue;
      let ok = true;
      const lv = grid.level[grid.idx(x0, z0)];
      for (let z = z0 - 1; z <= z1 + 1 && ok; z++) for (let x = x0 - 1; x <= x1 + 1; x++) {
        const i = grid.idx(x, z);
        if (grid.tiles[i] !== Tile.FLOOR || grid.obj[i] || grid.level[i] !== lv || grid.stair[i] || grid.rail[i] || grid.house[i] || grid.roomId[i] !== r.id || busy.has(i)) { ok = false; break; }
      }
      if (!ok) continue;
      // 문은 방 가운데를 보는 쪽
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      const dx = r.cx - mx, dz = r.cz - mz;
      const door: [number, number] = Math.abs(dx) > Math.abs(dz)
        ? [dx > 0 ? x1 : x0, Math.round(mz)]
        : [Math.round(mx), dz > 0 ? z1 : z0];
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const i = grid.idx(x, z);
        const edge = x === x0 || x === x1 || z === z0 || z === z1;
        if (edge && !(x === door[0] && z === door[1])) {
          grid.tiles[i] = Tile.WALL;
          grid.house[i] = x === x1 || z === z1 ? 2 : 1;
        } else grid.house[i] = 3;
      }
      grid.version++;
      const plan = named[made];
      const b: Building = { id: data.buildings.length, room: r.id, name: plan?.name ?? HOUSE_NAMES[ri(0, HOUSE_NAMES.length - 1)], x0, z0, x1, z1, door, items: [], boxes: [], windows: [] };
      // 벽에 붙은 실내 칸 (문 앞 줄은 비운다)
      const spots: [number, number][] = [];
      for (let z = z0 + 1; z <= z1 - 1; z++) for (let x = x0 + 1; x <= x1 - 1; x++) {
        if (!(x === x0 + 1 || z === z0 + 1 || x === x1 - 1 || z === z1 - 1)) continue;
        if (Math.abs(x - door[0]) + Math.abs(z - door[1]) <= 2) continue;
        spots.push([x, z]);
      }
      for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
      const items: Furniture[] = plan ? [...plan.items] : [(['bed', 'table', 'shelf', 'hearth', 'barrel'] as Furniture[])[ri(0, 4)]];
      // 가구는 모서리 쪽부터, 서랍·상자·책장은 나머지 (조사할 것 1~2개)
      const nBox = plan ? 2 : ri(1, 2);
      const used: [number, number][] = [];
      const free = (x: number, z: number) => !used.some(([ux, uz]) => Math.abs(ux - x) + Math.abs(uz - z) < 1) ;
      for (const k of items) { const s = spots.find(([x, z]) => free(x, z)); if (!s) break; used.push(s); b.items.push({ x: s[0], z: s[1], kind: k }); }
      for (let i = 0; i < nBox; i++) {
        const s = spots.find(([x, z]) => free(x, z)); if (!s) break; used.push(s);
        const loot: Loot = i === 0 && plan?.note ? `note:${plan.note}` : rnd() < 0.35 ? `note:${notes[ni++ % notes.length]}` : rnd() < 0.5 ? 'potion' : 'coins';
        b.boxes.push({ x: s[0], z: s[1], kind: (['drawer', 'chest', 'bookshelf'] as BoxKind[])[ri(0, 2)], loot });
      }
      for (const [x, z] of used) grid.obj[grid.idx(x, z)] = Obj.PROP;
      // 창문: 뒷벽 가운데 하나 (마물이 깨고 들어온다)
      const wx = Math.round(mx), wz = z0;
      if (wx !== door[0] || wz !== door[1]) b.windows.push({ x: wx, z: wz, ix: wx, iz: wz + 1 });
      const wz2 = Math.round(mz);
      if (x0 !== door[0] || wz2 !== door[1]) b.windows.push({ x: x0, z: wz2, ix: x0 + 1, iz: wz2 });
      // 실내 창문 앞 칸이 가구로 막혀 있으면 그 창문은 뺀다
      b.windows = b.windows.filter((w) => !grid.obj[grid.idx(w.ix, w.iz)]);
      data.buildings.push(b);
      made++;
      break;
    }
  }
}
