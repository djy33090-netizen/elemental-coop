// 🌿 기믹 자리 정하기 (던전 생성 마지막 단계). 같은 시드면 방장·친구가 똑같이 만든다.
// 지키는 것: 메인 길은 절대 막지 않는다 — 반응 문·금 간 벽은 곁길(보물방) 입구에만, 풀숲은 지나갈 수 있고, 덩굴은 원래 건너는 방법에 더해질 뿐이다.
import { CONFIG } from '../config';
import { doorReaction, partyHitters, type GimmickKind } from '../content/gimmicks';
import { characterById } from '../content/characters';
import { Liquid, Obj, Tile } from './Grid';
import type { Dir, DungeonData, GimmickSpawn } from './Generator';

/** 곁길(보물방) 입구 후보: 막을 칸들 · 바깥쪽 앞자리(열매 자리) */
export interface BranchGate { room: number; host: number; cells: number[]; ice: boolean; x: number; z: number; fx: number; fz: number }

interface Ctx { team: string[]; floor: number; region: string; rnd: () => number; gates: BranchGate[]; iceTile: (i: number) => void }

const DIRS: Dir[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function placeGimmicks(data: DungeonData, c: Ctx) {
  const P = CONFIG.props, g = data.grid, rnd = c.rnd;
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const out = data.gimmicks;
  // 이미 무언가 있는 칸 (상자·제단·발판·횃불·통나무·문 등)은 피한다
  const busy = new Set<number>();
  for (const f of [...data.chests, ...data.altars, ...data.plates, ...data.torches, ...data.vents]) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) busy.add(g.idx(f.x + dx, f.z + dz));
  for (const l of data.logs) { busy.add(g.idx(l.x, l.z)); for (const i of l.cells) busy.add(i); }
  for (const r of data.rooms) for (const d of r.doors) for (const i of d.tiles) { busy.add(i); }
  const free = (x: number, z: number) => {
    if (!g.inside(x, z)) return false;
    const i = g.idx(x, z);
    return g.tiles[i] === Tile.FLOOR && !g.obj[i] && !g.rail[i] && !g.house[i] && !g.stair[i] && !busy.has(i);
  };
  const add = (s: GimmickSpawn) => { out.push(s); busy.add(g.idx(s.x, s.z)); for (const i of s.cells ?? []) busy.add(i); return s; };
  const roomOf = (x: number, z: number) => g.room(x, z);
  const hasEl = (el: string) => c.team.some((id) => characterById(id)?.element === el);
  const strong = c.team.some((id) => id === 'warrior' || id === 'terra');

  /** 막힌 곁방 안에 무엇이 있나 (표에서 가중치로): 상자는 그대로 · 샘·일기는 상자 자리에 · 미믹은 상자가 미믹 */
  const reward = (roomId: number, T: [string, number][]) => {
    const room = data.rooms[roomId], sum = T.reduce((a, [, w]) => a + w, 0);
    let k = rnd() * sum, kind = T[0][0];
    for (const [n, w] of T) { k -= w; if (k <= 0) { kind = n; break; } }
    const ch = data.chests.findIndex((f) => f.room === roomId);
    if (kind === 'mimic' && ch < 0) kind = 'spring';
    data.secrets.push({ room: roomId, kind });
    if (kind === 'spring' || kind === 'note') {
      const at = ch >= 0 ? data.chests.splice(ch, 1)[0] : { x: room.cx, z: room.cz };
      add({ kind: kind as GimmickKind, x: at.x, z: at.z, room: roomId });
    }
  };

  // 1) 곁길 입구: 비밀 방(금 간 벽) 하나(확률) → 나머지는 반응 문 / 얼음 / 그대로
  const door = doorReaction(c.team);
  const plain = c.gates.filter((gt) => !data.rooms[gt.room].special);
  const secretGate = plain.length && rnd() < P.crack.secretChance ? plain[Math.floor(rnd() * plain.length)] : null;
  for (const gt of c.gates) {
    const fine = gt.cells.every((i) => g.tiles[i] === Tile.FLOOR || g.tiles[i] === Tile.DOOR);
    if (!fine) { if (gt.ice) gt.cells.forEach(c.iceTile); continue; }
    // 강한 공격이 없는 짝은 바깥에 폭탄 열매를 둘 자리가 있어야 비밀 방을 만든다
    if (gt === secretGate && (strong || free(gt.fx, gt.fz))) {
      for (const i of gt.cells) g.obj[i] = Obj.GIMMICK;
      add({ kind: 'crack', x: gt.x, z: gt.z, room: gt.room, cells: gt.cells });
      const room = data.rooms[gt.room];
      room.secret = true;
      reward(room.id, P.secret.table);
      // 강한 공격이 없는 짝: 바깥쪽에 폭탄 열매
      if (!strong) add({ kind: 'fruitB', x: gt.fx, z: gt.fz, room: roomOf(gt.fx, gt.fz) });
      continue;
    }
    if (door && rnd() < P.rdoor.chance) {
      for (const i of gt.cells) g.obj[i] = Obj.GIMMICK;
      add({ kind: 'rdoor', x: gt.x, z: gt.z, room: gt.room, cells: gt.cells, react: door.id, icons: door.icons });
      if (!data.rooms[gt.room].special) reward(gt.room, P.rdoor.table);
      continue;
    }
    if (gt.ice) gt.cells.forEach(c.iceTile);
  }

  // 2) 🔥 풀숲: 숲 지역의 메인 전투방 1~2곳에 덤불 한 무더기씩 (지나갈 수 있고 가리기만)
  if (P.grass.regions.includes(c.region)) {
    const rooms = data.rooms.filter((r) => r.main && r.type === 'combat');
    for (let n = ri(P.grass.rooms[0], P.grass.rooms[1]); n > 0 && rooms.length; n--) {
      const r = rooms.splice(Math.floor(rnd() * rooms.length), 1)[0];
      let seed: [number, number] | null = null;
      for (let t = 0; t < 30 && !seed; t++) { const x = ri(r.x0 + 1, r.x1 - 1), z = ri(r.z0 + 1, r.z1 - 1); if (free(x, z) && roomOf(x, z) === r.id) seed = [x, z]; }
      if (!seed) continue;
      const want = ri(P.grass.cells[0], P.grass.cells[1]);
      const got: [number, number][] = [], seen = new Set<number>([g.idx(seed[0], seed[1])]), q = [seed];
      while (q.length && got.length < want) {
        const [x, z] = q.splice(Math.floor(rnd() * q.length), 1)[0];
        got.push([x, z]);
        for (const [dx, dz] of DIRS) {
          const nx = x + dx, nz = z + dz, i = g.idx(nx, nz);
          if (seen.has(i) || !free(nx, nz) || roomOf(nx, nz) !== r.id) continue;
          seen.add(i); q.push([nx, nz]);
        }
      }
      const hid = new Set<number>();
      for (let h = 0; h < P.grass.hidden && got.length > 4; h++) hid.add(Math.floor(rnd() * got.length));
      got.forEach(([x, z], k) => add({ kind: 'grass', x, z, room: r.id, hidden: hid.has(k) }));
    }
  }

  // 3) 🌱 덩굴 싹: 물가에서 건너편 바닥까지 2~6칸 물이 곧게 이어진 곳
  {
    const spots: { x: number; z: number; d: Dir; cells: number[] }[] = [];
    for (let z = 1; z < g.h - 1; z++) for (let x = 1; x < g.w - 1; x++) {
      if (!free(x, z)) continue;
      for (const d of DIRS) {
        const cells: number[] = [];
        let k = 1;
        for (; k <= P.vine.len[1] + 1; k++) {
          const cx = x + d[0] * k, cz = z + d[1] * k;
          if (!g.inside(cx, cz)) break;
          const i = g.idx(cx, cz);
          if (g.tiles[i] === Tile.LIQUID && g.liquid[i] === Liquid.WATER && !busy.has(i) && !g.deck[i]) { cells.push(i); continue; }
          break;
        }
        const ex = x + d[0] * k, ez = z + d[1] * k;
        if (cells.length < P.vine.len[0] || cells.length > P.vine.len[1]) continue;
        if (!g.inside(ex, ez) || g.tiles[g.idx(ex, ez)] !== Tile.FLOOR || Math.abs(g.levelAt(ex, ez) - g.levelAt(x, z)) > 1) continue;
        spots.push({ x, z, d, cells });
      }
    }
    // 섞어서 간격을 두고 몇 개만
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    const placed: GimmickSpawn[] = [];
    for (const s of spots) {
      if (placed.length >= P.vine.max) break;
      if (placed.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < P.vine.spacing)) continue;
      if (s.cells.some((i) => busy.has(i)) || !free(s.x, s.z)) continue;
      placed.push(add({ kind: 'vine', x: s.x, z: s.z, room: roomOf(s.x, s.z), dir: s.d, cells: s.cells }));
      // 물 캐릭터가 없으면 싹 옆에 물방울 열매
      if (!hasEl('water')) {
        const side: Dir = [s.d[1], s.d[0]];
        for (const o of [1, -1]) {
          const fx = s.x + side[0] * o - s.d[0], fz = s.z + side[1] * o - s.d[1];
          if (free(fx, fz)) { add({ kind: 'fruitW', x: fx, z: fz, room: roomOf(fx, fz) }); break; }
        }
      }
    }
  }

  // 4) 🪨 지름길 돌 자리 (켤지는 방장의 저장으로 정한다: 처음엔 숨김)
  {
    const start = data.rooms.find((r) => r.type === 'start');
    const boss = data.rooms.find((r) => r.type === 'boss');
    const pre = boss ? data.rooms.find((r) => r.main && r.order === boss.order - 1 && r.type !== 'start') : undefined;
    const spot = (r: typeof start, ox: number, oz: number) => {
      if (!r) return null;
      for (let rad = 0; rad < 5; rad++) for (let dz = -rad; dz <= rad; dz++) for (let dx = -rad; dx <= rad; dx++) {
        const x = r.cx + ox + dx, z = r.cz + oz + dz;
        if (free(x, z) && roomOf(x, z) === r.id) return { x, z };
      }
      return null;
    };
    const a = spot(start, 0, -2), b = spot(pre, 0, 0);
    if (a && b && pre) {
      add({ kind: 'stone', x: a.x, z: a.z, room: start!.id, slot: 0 });
      add({ kind: 'stone', x: b.x, z: b.z, room: pre.id, slot: 1 });
    }
  }
  void partyHitters;
}
