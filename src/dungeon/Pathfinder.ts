import { CONFIG } from '../config';
import { BLOCKED, HOLE_LIMIT, type Grid } from './Grid';

/**
 * 격자 A* 길찾기. 높이를 따진다: 한 칸 오를 때 stepUp(1단)까지만, 내려가는 건 얼마든지.
 * 2단 이상은 계단(중간 높이 칸)을 거쳐야 한다. 난간·벽·닫힌 문은 못 지나간다.
 * 한 프레임에 찾는 칸 수에 예산을 둬서 여러 적이 한꺼번에 찾아도 프레임이 튀지 않게 한다.
 */
export class Pathfinder {
  private g: Float32Array;
  private from: Int32Array;
  private stamp: Uint32Array;
  private closed: Uint32Array;
  private gen = 1;
  private heap: number[] = [];
  private f: Float32Array;
  /** 이번 프레임에 남은 예산 (탐색 칸 수) */
  private budget = 0;
  /** 디버그 표시용: 이번 프레임 탐색 횟수 */
  searches = 0;

  constructor(private grid: Grid) {
    const n = grid.w * grid.h;
    this.g = new Float32Array(n);
    this.f = new Float32Array(n);
    this.from = new Int32Array(n);
    this.stamp = new Uint32Array(n);
    this.closed = new Uint32Array(n);
  }

  beginFrame() { this.budget = CONFIG.path.nodesPerFrame; this.searches = 0; }

  /** 이 칸에 설 수 있나 (구멍은 floats만) */
  private standable(i: number, floats: boolean) {
    const gr = this.grid;
    const x = i % gr.w, z = (i / gr.w) | 0;
    const top = gr.topHeight(x, z);
    if (top >= BLOCKED || gr.rail[i]) return false;
    if (top < HOLE_LIMIT && !floats) return false;
    return true;
  }
  private top(i: number) {
    const gr = this.grid;
    const t = gr.topHeight(i % gr.w, (i / gr.w) | 0);
    return t < HOLE_LIMIT ? 0 : t;
  }
  /** a → b 한 걸음이 가능한가 */
  private stepOk(a: number, b: number, stepUp: number, floats: boolean) {
    if (!this.standable(b, floats)) return false;
    return this.top(b) <= this.top(a) + stepUp + 1e-3;
  }

  /** 두 점 사이를 곧장 걸어갈 수 있나 (길찾기 없이 바로 쫓아도 되는지) */
  straight(x0: number, z0: number, x1: number, z1: number, stepUp: number, floats: boolean) {
    const gr = this.grid;
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.ceil(d / 0.5);
    let prev = gr.idx(Math.round(x0), Math.round(z0));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const cx = Math.round(x0 + (x1 - x0) * t), cz = Math.round(z0 + (z1 - z0) * t);
      if (!gr.inside(cx, cz)) return false;
      const i = gr.idx(cx, cz);
      if (i === prev) continue;
      if (!this.stepOk(prev, i, stepUp, floats)) return false;
      prev = i;
    }
    return true;
  }

  /**
   * 길 찾기. 반환: 지나갈 칸 번호 목록(출발 칸 제외), 길이 없으면 [], 이번 프레임 예산이 없으면 null
   */
  find(x0: number, z0: number, x1: number, z1: number, stepUp: number, floats: boolean): number[] | null {
    if (this.budget <= 0) return null;
    this.searches++;
    const gr = this.grid, W = gr.w;
    const sx = Math.round(x0), sz = Math.round(z0), tx = Math.round(x1), tz = Math.round(z1);
    if (!gr.inside(sx, sz) || !gr.inside(tx, tz)) return [];
    const start = gr.idx(sx, sz), goal = gr.idx(tx, tz);
    const gen = ++this.gen;
    const h = (i: number) => {
      const dx = Math.abs((i % W) - tx), dz = Math.abs(((i / W) | 0) - tz);
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
    };
    const heap = this.heap;
    heap.length = 0;
    this.stamp[start] = gen; this.g[start] = 0; this.f[start] = h(start); this.from[start] = -1;
    this.push(start);
    let best = start, bestH = h(start);
    let used = 0;
    const cap = CONFIG.path.maxNodes;
    while (heap.length) {
      const c = this.pop();
      if (this.closed[c] === gen) continue;
      this.closed[c] = gen;
      if (c === goal) { best = c; break; }
      const hc = this.f[c] - this.g[c];
      if (hc < bestH) { bestH = hc; best = c; }
      if (++used >= cap) break;
      const cx = c % W, cz = (c / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= gr.h) continue;
        const n = nz * W + nx;
        if (this.closed[n] === gen) continue;
        if (!this.stepOk(c, n, stepUp, floats)) continue;
        // 대각선은 양옆 칸도 지나갈 수 있어야 한다 (모서리 끼임 방지)
        if (dx && dz && (!this.stepOk(c, cz * W + nx, stepUp, floats) || !this.stepOk(c, nz * W + cx, stepUp, floats))) continue;
        const ng = this.g[c] + (dx && dz ? 1.414 : 1);
        if (this.stamp[n] === gen && ng >= this.g[n]) continue;
        this.stamp[n] = gen; this.g[n] = ng; this.f[n] = ng + h(n); this.from[n] = c;
        this.push(n);
      }
    }
    this.budget -= used + 1;
    // 목표에 못 닿으면 가장 가까이 간 곳까지
    const path: number[] = [];
    for (let i = best; i !== start && i >= 0; i = this.from[i]) path.push(i);
    path.reverse();
    return path;
  }

  private push(i: number) {
    const heap = this.heap, f = this.f;
    heap.push(i);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (f[heap[p]] <= f[i]) break;
      heap[k] = heap[p]; k = p;
    }
    heap[k] = i;
  }
  private pop() {
    const heap = this.heap, f = this.f;
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        const fm = () => (m === k ? f[last] : f[heap[m]]);
        if (l < heap.length && f[heap[l]] < fm()) m = l;
        if (r < heap.length && f[heap[r]] < fm()) m = r;
        if (m === k) break;
        heap[k] = heap[m]; k = m;
      }
      heap[k] = last;
    }
    return top;
  }
}
