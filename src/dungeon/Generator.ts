import { CONFIG } from '../config';
import { Grid, Liquid, Tile } from './Grid';
import type { ThemeId } from '../render/Themes';

export type RoomType = 'start' | 'combat' | 'puzzle' | 'treasure' | 'boss';
export type GatePuzzle = 'icewall' | 'liquid' | 'torches' | 'plates';

export interface DoorDef { tiles: number[]; toRoom: number; dir: [number, number] }

export interface Room {
  id: number;
  type: RoomType;
  order: number; // 메인 경로 순서 (보물방은 -1)
  x0: number; z0: number; x1: number; z1: number;
  cx: number; cz: number;
  mx: number; mz: number;
  doors: DoorDef[];
  exitDir?: [number, number];
  state: 'idle' | 'active' | 'cleared';
  explored: boolean;
  gate?: GatePuzzle;
  liquidKind?: Liquid;
  /** 지역 테마: 층 안에서 숲 → 얼음 동굴 → 용암 던전 순으로 깊어진다 */
  theme: ThemeId;
}

export interface Feature { x: number; z: number; room: number }
/** 바람: dir 방향으로 분다 (월드 기준 단위 벡터) */
export interface Wind { room: number; dir: [number, number] }

export interface DungeonData {
  grid: Grid;
  rooms: Room[];
  plates: Feature[]; // 동시에 밟아야 하는 압력판 (방마다 2개)
  torches: Feature[]; // 불로 붙이는 횃불 (방마다 2개)
  winds: Wind[];
  iceGates: { room: number; cells: number[] }[]; // 녹여야 하는 얼음 벽
  goals: { room: number; cells: Set<number> }[]; // 액체 건너편 (모두 도착하면 해결)
  chests: Feature[];
  corridors: { x: number; z: number }[]; // 미니맵용 복도 타일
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

/** 메인 경로 순서로 테마를 나눈다: 앞 1/3 숲, 가운데 얼음 동굴, 뒤(보스 포함) 용암 */
export function themeOf(order: number, mainLen: number): ThemeId {
  if (order >= mainLen - 1) return 'lava';
  const t = order / Math.max(1, mainLen - 1);
  return t < 0.34 ? 'forest' : t < 0.67 ? 'ice' : 'lava';
}
/** 테마에 맞는 액체: 용암 지역은 용암, 나머지는 물 */
const liquidOf = (r: Room) => (r.theme === 'lava' ? Liquid.LAVA : Liquid.WATER);

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** team: 이번 판 캐릭터 종류. 팀이 풀 수 있는 퍼즐만 낸다 */
export function generateDungeon(seed: number, team: string[] = ['fire', 'ice']): DungeonData {
  const hasFire = team.includes('fire'), hasIce = team.includes('ice');
  // 얼음 장벽: 불 또는 전사 / 액체: 얼음 필요 / 횃불: 불 + 얼음 / 압력판: 누구나
  const gates: GatePuzzle[] = ['plates'];
  if (hasFire || team.includes('warrior')) gates.push('icewall');
  if (hasIce) gates.push('liquid');
  if (hasFire && hasIce) gates.push('torches');
  const rnd = mulberry32(seed);
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];
  const C = CONFIG.dungeon;

  // 1) 매크로 배치: 메인 경로 랜덤 워크 + 보물방 가지
  const total = ri(C.minRooms, C.maxRooms);
  const mainLen = total - 1;
  let path: [number, number][] = [];
  for (let tries = 0; tries < 200; tries++) {
    path = [[0, 0]];
    const used = new Set(['0,0']);
    let ok = true;
    while (path.length < mainLen) {
      const [cx, cz] = path[path.length - 1];
      const opts = DIRS.filter(([dx, dz]) => !used.has(`${cx + dx},${cz + dz}`));
      if (!opts.length) { ok = false; break; }
      const [dx, dz] = pick(opts);
      path.push([cx + dx, cz + dz]);
      used.add(`${cx + dx},${cz + dz}`);
    }
    if (ok) break;
  }
  const usedSet = new Set(path.map(([x, z]) => `${x},${z}`));
  let treasure: { at: [number, number]; from: number } | null = null;
  for (let tries = 0; tries < 50 && !treasure; tries++) {
    const from = ri(1, Math.max(1, mainLen - 2));
    const [cx, cz] = path[from];
    const opts = DIRS.filter(([dx, dz]) => !usedSet.has(`${cx + dx},${cz + dz}`));
    if (opts.length) { const [dx, dz] = pick(opts); treasure = { at: [cx + dx, cz + dz], from }; }
  }

  // 방 종류: 시작 → (전투/퍼즐 섞기) → 보스
  const middle = mainLen - 2;
  const types: RoomType[] = [];
  const nPuzzle = Math.max(1, Math.round(middle * 0.4));
  for (let i = 0; i < middle; i++) types.push(i < nPuzzle ? 'puzzle' : 'combat');
  for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
  if (types[0] === 'puzzle' && types.includes('combat')) { const j = types.indexOf('combat'); [types[0], types[j]] = [types[j], types[0]]; }
  const macro = [...path, ...(treasure ? [treasure.at] : [])];
  const minX = Math.min(...macro.map((p) => p[0])), maxX = Math.max(...macro.map((p) => p[0]));
  const minZ = Math.min(...macro.map((p) => p[1])), maxZ = Math.max(...macro.map((p) => p[1]));
  const cell = C.cell, pad = 2;
  const grid = new Grid((maxX - minX + 1) * cell + pad * 2, (maxZ - minZ + 1) * cell + pad * 2);
  const centerOf = (mx: number, mz: number) => [(mx - minX) * cell + Math.floor(cell / 2) + pad, (mz - minZ) * cell + Math.floor(cell / 2) + pad];

  const rooms: Room[] = [];
  macro.forEach(([mx, mz], i) => {
    const isTreasure = treasure && i === macro.length - 1;
    const type: RoomType = isTreasure ? 'treasure' : i === 0 ? 'start' : i === mainLen - 1 ? 'boss' : types[i - 1];
    let w = pick([13, 15]), h = pick([11, 13]);
    if (type === 'boss') { w = 21; h = 19; }
    if (type === 'treasure' || type === 'start') { w = 11; h = 11; }
    if (type === 'puzzle') { w = 15; h = 15; }
    const [cx, cz] = centerOf(mx, mz);
    const hw = (w - 1) / 2, hh = (h - 1) / 2;
    rooms.push({
      id: i, type, order: isTreasure ? -1 : i, cx, cz, mx, mz,
      x0: cx - hw, x1: cx + hw, z0: cz - hh, z1: cz + hh, doors: [], state: 'idle', explored: false,
      theme: themeOf(isTreasure ? treasure!.from : i, mainLen),
    });
  });

  // 2) 방 깎기
  for (const r of rooms) {
    for (let z = r.z0 - 1; z <= r.z1 + 1; z++) for (let x = r.x0 - 1; x <= r.x1 + 1; x++) {
      const inner = x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
      grid.set(x, z, inner ? Tile.FLOOR : Tile.WALL);
      if (inner) grid.roomId[grid.idx(x, z)] = r.id;
    }
  }

  const data: DungeonData = { grid, rooms, plates: [], torches: [], winds: [], iceGates: [], goals: [], chests: [], corridors: [] };
  const iceTile = (x: number, z: number) => { grid.set(x, z, Tile.ICE); grid.iceHp[grid.idx(x, z)] = CONFIG.puzzle.iceTileHp; };

  // 3) 복도 + 문
  const connect = (a: Room, b: Room, crackedMiddle: boolean) => {
    const dx = Math.sign(b.mx - a.mx), dz = Math.sign(b.mz - a.mz);
    const doorA: DoorDef = { tiles: [], toRoom: b.id, dir: [dx, dz] };
    const doorB: DoorDef = { tiles: [], toRoom: a.id, dir: [-dx, -dz] };
    if (dx !== 0) {
      const z = a.cz;
      const xa = dx > 0 ? a.x1 + 1 : a.x0 - 1, xb = dx > 0 ? b.x0 - 1 : b.x1 + 1;
      const from = Math.min(xa, xb), to = Math.max(xa, xb);
      const mid = Math.round((from + to) / 2);
      for (let x = from; x <= to; x++) for (let o = -2; o <= 2; o++) {
        const zz = z + o;
        if (Math.abs(o) === 2) { if (grid.get(x, zz) === Tile.VOID) grid.set(x, zz, Tile.WALL); continue; }
        if (x === xa) { grid.set(x, zz, Tile.DOOR); doorA.tiles.push(grid.idx(x, zz)); }
        else if (x === xb) { grid.set(x, zz, Tile.DOOR); doorB.tiles.push(grid.idx(x, zz)); }
        else { if (crackedMiddle && x === mid) iceTile(x, zz); else grid.set(x, zz, Tile.FLOOR); data.corridors.push({ x, z: zz }); }
      }
    } else {
      const x = a.cx;
      const za = dz > 0 ? a.z1 + 1 : a.z0 - 1, zb = dz > 0 ? b.z0 - 1 : b.z1 + 1;
      const from = Math.min(za, zb), to = Math.max(za, zb);
      const mid = Math.round((from + to) / 2);
      for (let z = from; z <= to; z++) for (let o = -2; o <= 2; o++) {
        const xx = x + o;
        if (Math.abs(o) === 2) { if (grid.get(xx, z) === Tile.VOID) grid.set(xx, z, Tile.WALL); continue; }
        if (z === za) { grid.set(xx, z, Tile.DOOR); doorA.tiles.push(grid.idx(xx, z)); }
        else if (z === zb) { grid.set(xx, z, Tile.DOOR); doorB.tiles.push(grid.idx(xx, z)); }
        else { if (crackedMiddle && z === mid) iceTile(xx, z); else grid.set(xx, z, Tile.FLOOR); data.corridors.push({ x: xx, z }); }
      }
    }
    for (const i of [...doorA.tiles, ...doorB.tiles]) grid.open[i] = 1;
    a.doors.push(doorA);
    b.doors.push(doorB);
    return { doorA, doorB };
  };

  for (let i = 0; i < mainLen - 1; i++) {
    const a = rooms[i], b = rooms[i + 1];
    a.exitDir = [Math.sign(b.mx - a.mx), Math.sign(b.mz - a.mz)];
    connect(a, b, false);
  }
  if (treasure) connect(rooms[treasure.from], rooms[rooms.length - 1], true);

  // 4) 방 내용물
  const pool = (r: Room, w0: number, h0: number) => {
    // 작은 웅덩이 (밀쳐낸 적이 빠진다 · 얼려서 건널 수 있다)
    rnd(); // 예전 배치와 같은 난수 순서를 유지
    const kind = liquidOf(r);
    const px = ri(r.x0 + 2, r.x1 - 2 - w0), pz = ri(r.z0 + 2, r.z1 - 2 - h0);
    for (let z = pz; z < pz + h0; z++) for (let x = px; x < px + w0; x++) {
      if (Math.abs(x - r.cx) <= 1 || Math.abs(z - r.cz) <= 1) continue;
      if (grid.get(x, z) === Tile.FLOOR) grid.setLiquid(x, z, kind);
    }
  };
  for (const r of rooms) {
    if (r.type === 'combat') {
      const kx = ri(2, 4), kz = ri(2, 3);
      const big = rnd() < 0.4;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const px = r.cx + sx * kx, pz = r.cz + sz * kz;
        grid.set(px, pz, Tile.WALL);
        if (big) grid.set(px + sx, pz, Tile.WALL);
      }
      if (rnd() < 0.6) pool(r, ri(2, 3), ri(2, 3));
      else if (rnd() < 0.5) {
        const px = r.cx + pick([-1, 1]) * kx, pz = r.cz;
        for (let o = -1; o <= 1; o++) grid.set(px, pz + o, Tile.PIT);
      }
    }
    if (r.type === 'boss') {
      for (const [sx, sz] of [[-1, -1], [1, 1]]) {
        const kind = sx < 0 ? Liquid.WATER : Liquid.LAVA;
        for (let o = 0; o < 3; o++) for (let q = 0; q < 2; q++) grid.setLiquid(r.cx + sx * (6 + q), r.cz + sz * (4 + o), kind);
      }
    }
    if (r.type === 'treasure') data.chests.push({ x: r.cx, z: r.cz, room: r.id });
    if (r.type === 'puzzle' && r.exitDir) {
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
        rnd();
        r.liquidKind = liquidOf(r);
        for (let u = u0; u <= u1; u++) for (let v = -half; v <= half; v++) grid.setLiquid(...L(u, v), r.liquidKind);
      };
      if (r.gate === 'icewall') {
        const cells: number[] = [];
        for (let u = 1; u <= 2; u++) for (let v = -1; v <= 1; v++) { const [x, z] = L(u, v); iceTile(x, z); cells.push(grid.idx(x, z)); }
        data.iceGates.push({ room: r.id, cells });
        if (rnd() < 0.6 && hasIce) river(4, 5);
      } else if (r.gate === 'liquid') {
        river(4, 6);
        const cells = new Set<number>();
        for (let u = 1; u <= 3; u++) for (let v = -half; v <= half; v++) { const [x, z] = L(u, v); cells.add(grid.idx(x, z)); }
        data.goals.push({ room: r.id, cells });
      } else if (r.gate === 'torches') {
        const s = pick([-1, 1]);
        const vt = s * (half - 2);
        for (const u of [6, 7]) { const [x, z] = L(u, vt); data.torches.push({ x, z, room: r.id }); }
        // 바람은 반대편 벽에서 횃불 쪽으로 분다
        data.winds.push({ room: r.id, dir: [side[0] * s, side[1] * s] });
      } else {
        const u = Math.min(along - 3, 9);
        const [ax, az] = L(u, -(half - 1));
        const [bx, bz] = L(u, half - 1);
        data.plates.push({ x: ax, z: az, room: r.id }, { x: bx, z: bz, room: r.id });
      }
    }
  }
  return data;
}
