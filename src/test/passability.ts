// 🧪 자동 검사: 어떤 짝이든 던전에서 막히지 않는가.
// 모든 짝 × 시드 N개로 던전을 만들고, 그 짝의 능력만으로 시작점에서 보스방·모든 보물방까지 갈 수 있는지 BFS로 확인한다.
// 실행: npm test (tools/test.mjs) · 개발 화면 콘솔: game.debugPassTest()
import { CONFIG } from '../config';
import { CHARACTERS } from '../content/characters';
import { canPass, teamAbilities } from '../content/terrain';
import { generateDungeon, type DungeonData } from '../dungeon/Generator';
import { doorReaction, partyHitters } from '../content/gimmicks';
import { Obj, Tile } from '../dungeon/Grid';

export interface PassResult { checked: number; fails: string[] }

/** 이 짝이 액체 위를 건너뛸 수 있는 최대 칸 수 (대시·회피·점멸) */
function jumpTiles(team: string[]) {
  let n = 0;
  for (const id of team) n = Math.max(n, CONFIG.terrain.cross[id]?.tiles ?? 0);
  return n;
}

/** 던전 하나를 BFS로 검사한다. 반환: 못 가는 방 이름 목록 (빈 배열이면 통과) */
export function unreachable(d: DungeonData, team: string[]): string[] {
  const g = d.grid;
  const have = teamAbilities(team);
  const iceOk = canPass(team, 'ice');
  // 얼리기·증발·징검돌이 있으면 액체는 걸어서 건너는 것과 같다 (불의 증발은 물에서만)
  const bridgeAll = have.has('freeze') || team.includes('terra');
  const bridgeWater = bridgeAll || have.has('bridge');
  const jump = jumpTiles(team);
  // 통나무가 덮는 강 칸은 누구나 다리로 만들 수 있다
  const logCells = new Set<number>();
  for (const l of d.logs) for (const i of l.cells) logCells.add(i);
  // 지름길 문은 처음엔 잠겨 있다
  const shortcut = new Set<number>();
  for (const r of d.rooms) for (const dr of r.doors) if (dr.shortcut) for (const i of dr.tiles) shortcut.add(i);

  const liquidWalk = (i: number) => logCells.has(i) || (g.liquid[i] === 2 ? bridgeWater : bridgeAll);
  /** 걸어서 설 수 있는 칸인가 */
  const stand = (i: number) => {
    const t = g.tiles[i] as Tile;
    if (g.rail[i] || g.obj[i] === Obj.PROP) return false;
    // 🌿 반응 문·금 간 벽: 이 짝이 열 수 있는 것만 놓이므로 지나갈 수 있는 것으로 본다 (열매가 대신해 준다)
    if (g.obj[i] === Obj.GIMMICK) return true;
    if (t === Tile.FLOOR) return true;
    if (t === Tile.DOOR) return !shortcut.has(i);
    if (t === Tile.ICE) return iceOk;
    if (t === Tile.LIQUID) return g.frozen[i] > 0 || liquidWalk(i); // 🥾 행군 길 돌다리 (무너져도 다시 놓인다)
    return false;
  };
  const level = (i: number) => (g.tiles[i] === Tile.LIQUID ? 0 : g.level[i]);
  const canStep = (a: number, b: number) => level(b) - level(a) <= CONFIG.world.stepUp;

  const start = d.rooms.find((r) => r.type === 'start')!;
  const seen = new Uint8Array(g.tiles.length);
  const q: number[] = [g.idx(start.cx, start.cz)];
  seen[q[0]] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (q.length) {
    const i = q.pop()!;
    const x = i % g.w, z = Math.floor(i / g.w);
    for (const [dx, dz] of dirs) {
      const nx = x + dx, nz = z + dz;
      if (!g.inside(nx, nz)) continue;
      const ni = g.idx(nx, nz);
      if (seen[ni]) continue;
      if (stand(ni) && canStep(i, ni)) { seen[ni] = 1; q.push(ni); continue; }
      // 액체 건너뛰기: jump칸까지 액체를 넘어 맞은편 땅에 내린다
      if (jump > 0 && g.tiles[ni] === Tile.LIQUID) {
        for (let k = 1; k <= jump + 1; k++) {
          const tx = x + dx * k, tz = z + dz * k;
          if (!g.inside(tx, tz)) break;
          const ti = g.idx(tx, tz);
          if (g.tiles[ti] === Tile.LIQUID) continue;
          if (!seen[ti] && stand(ti) && canStep(i, ti)) { seen[ti] = 1; q.push(ti); }
          break;
        }
      }
    }
  }
  const miss: string[] = [];
  for (const r of d.rooms) {
    if (r.type !== 'boss' && r.type !== 'treasure') continue;
    if (!seen[g.idx(r.cx, r.cz)]) {
      // 방 가운데가 기둥 등으로 막혔을 수 있으니 방 안 아무 칸이라도 닿았는지 본다
      let any = false;
      for (let z = r.z0; z <= r.z1 && !any; z++) for (let x = r.x0; x <= r.x1; x++) if (seen[g.idx(x, z)]) { any = true; break; }
      if (!any) miss.push(`${r.type}#${r.id}`);
    }
  }
  // 상점·저주·도전 제단: 올라설 칸에 닿을 수 있어야 한다
  for (const a of d.altars) if (!seen[g.idx(Math.round(a.x), Math.round(a.z))]) miss.push(`altar#${a.room}:${a.kind}${a.slot}`);
  // 퍼즐 출구는 이 짝이 풀 수 있는 종류여야 한다
  for (const r of d.rooms) {
    if (r.type !== 'puzzle' || !r.gate) continue;
    const need = r.gate === 'icewall' ? 'ice' : r.gate === 'liquid' ? 'liquid' : r.gate === 'split' ? 'plates' : r.gate;
    if (!canPass(team, need)) miss.push(`puzzle#${r.id}(${r.gate})`);
  }
  return miss;
}

/** 모든 짝 × 시드 seeds개. 층은 시드마다 돌아가며 1~8층 */
export function runPassabilityTest(seeds = 200): PassResult {
  const ids = CHARACTERS.map((c) => c.id);
  const fails: string[] = [];
  let checked = 0;
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const team = [ids[a], ids[b]];
    for (let s = 1; s <= seeds; s++) {
      const floor = 1 + (s % 8);
      const d = generateDungeon(s * 7919 + a * 131 + b, team, floor);
      const miss = unreachable(d, team);
      miss.push(...gimmickIssues(d, team));
      checked++;
      if (miss.length) fails.push(`${team.join('+')} seed=${s * 7919 + a * 131 + b} floor=${floor}: ${miss.join(', ')}`);
    }
  }
  return { checked, fails };
}

/** 🌿 기믹 규칙: 반응 문은 이 짝이 만들 수 있는 반응만 · 곁길에만 · 금 간 벽은 강한 공격이나 폭탄 열매가 있어야 */
export function gimmickIssues(d: DungeonData, team: string[]): string[] {
  const out: string[] = [];
  const want = doorReaction(team), hit = partyHitters(team);
  const strong = team.some((id) => id === 'warrior' || id === 'terra');
  for (const g of d.gimmicks) {
    const room = d.rooms[g.room];
    if (g.kind === 'rdoor') {
      if (!want || g.react !== want.id) out.push(`반응 문 ${g.react}: 이 짝은 ${want?.id ?? '없음'}`);
      if (!g.icons?.every((t) => hit.includes(t))) out.push(`반응 문 표시 ${g.icons}: 이 짝은 ${hit}`);
      if (room?.main) out.push('반응 문이 큰길에');
    }
    if (g.kind === 'crack') {
      if (room?.main) out.push('금 간 벽이 큰길에');
      if (!strong && !d.gimmicks.some((f) => f.kind === 'fruitB')) out.push('금 간 벽을 부술 수단이 없다');
    }
  }
  return out;
}
