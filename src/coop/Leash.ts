import { CONFIG } from '../config';
import type { World } from '../core/World';
import { canOccupy } from '../entities/Actor';
import { HOLE_LIMIT } from '../dungeon/Grid';

/** 두 캐릭터가 최대 거리를 넘지 못하게 막는다. prev: 이번 프레임 이동 전 위치 */
export function applyLeash(w: World, prev: { x: number; z: number }[]) {
  const [a, b] = w.players;
  if (!a || !b) return;
  const max = CONFIG.coop.maxDistance * w.viewZoom;
  const d = a.dist(b);
  if (d <= max) return;
  // 이번 프레임에 더 멀어지는 쪽을 되돌린다
  for (const [p, o, pp] of [[a, b, prev[0]], [b, a, prev[1]]] as const) {
    const before = Math.hypot(pp.x - o.x, pp.z - o.z);
    const now = p.dist(o);
    if (now <= before + 1e-6 || p.falling > 0) continue;
    // 상대를 중심으로 한 원 위로 투영
    const nx = o.x + ((p.x - o.x) / now) * Math.max(before, max);
    const nz = o.z + ((p.z - o.z) / now) * Math.max(before, max);
    // 몸 전체가 들어갈 수 있는 곳일 때만 (가운데 칸만 보면 몸이 벽에 파묻힐 수 있다)
    const g = w.grid.topHeight(Math.round(p.x), Math.round(p.z));
    const ok = canOccupy(w.grid, nx, nz, p.radius, g > HOLE_LIMIT ? g : p.y, p.stepUp, false);
    if (ok) { p.x = nx; p.z = nz; } else { p.x = pp.x; p.z = pp.z; }
    p.group.position.x = p.x; p.group.position.z = p.z;
  }
}
