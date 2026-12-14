import * as THREE from 'three';
import { CONFIG } from '../config';
import { HOLE_LIMIT, type Grid } from '../dungeon/Grid';

/** 원(반지름 r)이 (x,z)에 있을 수 있는가 */
export function canOccupy(grid: Grid, x: number, z: number, r: number, curTop: number, stepUp: number, allowHole: boolean): boolean {
  return penetration(grid, x, z, r, curTop, stepUp, allowHole) === 0;
}

/** 못 들어가는 칸(벽·높은 곳·구멍)에 몸이 얼마나 파고들었는지. 0이면 겹치지 않음 */
export function penetration(grid: Grid, x: number, z: number, r: number, curTop: number, stepUp: number, allowHole: boolean): number {
  const x0 = Math.round(x - r), x1 = Math.round(x + r);
  const z0 = Math.round(z - r), z1 = Math.round(z + r);
  let worst = 0;
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const nx = Math.max(cx - 0.5, Math.min(x, cx + 0.5));
    const nz = Math.max(cz - 0.5, Math.min(z, cz + 0.5));
    const d2 = (nx - x) ** 2 + (nz - z) ** 2;
    if (d2 >= r * r - 1e-6) continue;
    const top = grid.topHeight(cx, cz);
    if (top > curTop + stepUp + 1e-3 || (top < HOLE_LIMIT && !allowHole)) worst = Math.max(worst, r - Math.sqrt(d2));
  }
  return worst;
}

export abstract class Actor {
  x = 0; z = 0; y = 0;
  facing = 0; // 방향 = (sin, cos)
  radius = 0.35;
  hp = 10; maxHp = 10;
  group = new THREE.Group();
  body = new THREE.Group(); // 애니메이션용 (그룹 안쪽)
  mat: THREE.MeshLambertMaterial;
  flash = 0;
  kbx = 0; kbz = 0; // 넉백 속도
  stepUp = CONFIG.world.stepUp;
  dead = false;
  falling = 0;

  constructor(mat: THREE.MeshLambertMaterial) {
    this.mat = mat;
    this.group.add(this.body);
  }

  dirX() { return Math.sin(this.facing); }
  dirZ() { return Math.cos(this.facing); }
  faceTo(x: number, z: number) { if (Math.abs(x - this.x) + Math.abs(z - this.z) > 1e-4) this.facing = Math.atan2(x - this.x, z - this.z); }
  dist(o: { x: number; z: number }) { return Math.hypot(o.x - this.x, o.z - this.z); }

  groundTop(grid: Grid) { return grid.topHeight(Math.round(this.x), Math.round(this.z)); }
  /** 발 높이 기준: 가운데 칸이 구멍이거나, 발보다 훨씬 높은 칸(벽 속)이면 실제 발 높이를 쓴다 */
  footTop(grid: Grid) {
    const g = this.groundTop(grid);
    return g > HOLE_LIMIT && g <= this.y + this.stepUp + 0.01 ? g : this.y;
  }

  /** 축 분리 이동. 반환: 실제로 움직였는지 */
  move(grid: Grid, dx: number, dz: number, allowHole = false): boolean {
    const cur = this.footTop(grid);
    let moved = false;
    // 이미 벽에 조금 파고든 상태(문이 닫힘 등)라면, 덜 파고드는 쪽으로는 움직일 수 있게 → 빠져나올 수 있다
    const ok = (x: number, z: number) => {
      const p = penetration(grid, x, z, this.radius, cur, this.stepUp, allowHole);
      if (p === 0) return true;
      // 파고든 상태: 더 깊어지지만 않으면 (벽을 따라 미끄러지기 포함) 허용. 몸 가운데가 벽에 닿는 이동은 안 됨
      return p < this.radius * 0.8 && p <= penetration(grid, this.x, this.z, this.radius, cur, this.stepUp, allowHole) + 1e-4;
    };
    if (dx && ok(this.x + dx, this.z)) { this.x += dx; moved = true; }
    if (dz && ok(this.x, this.z + dz)) { this.z += dz; moved = true; }
    return moved;
  }

  knock(dx: number, dz: number, power: number) {
    const l = Math.hypot(dx, dz) || 1;
    this.kbx += (dx / l) * power;
    this.kbz += (dz / l) * power;
  }

  /** 넉백, 높이 따라가기, 번쩍임. 넉백으로 구멍에 빠질 수 있으면 allowHole */
  physics(dt: number, grid: Grid, allowHoleKnock: boolean) {
    if (Math.abs(this.kbx) + Math.abs(this.kbz) > 0.05) {
      const hitWall = !this.move(grid, this.kbx * dt, this.kbz * dt, allowHoleKnock);
      const damp = Math.exp(-10 * dt);
      this.kbx *= damp; this.kbz *= damp;
      if (hitWall) { this.kbx *= 0.3; this.kbz *= 0.3; }
    } else { this.kbx = 0; this.kbz = 0; }
    const top = this.groundTop(grid);
    if (top > HOLE_LIMIT && top < 50) {
      if (top > this.y) this.y = Math.min(top, this.y + dt * 10);
      else this.y = Math.max(top, this.y - dt * 12);
    }
    if (this.flash > 0) {
      this.flash -= dt;
      this.mat.emissive.setRGB(1, 1, 1).multiplyScalar(this.flash > 0 ? 0.9 : 0);
    }
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.facing;
  }

  /** 몸이 벽 등에 파묻혀 있으면 조금씩 밀어낸다 (원인이 무엇이든 끼임이 남지 않게). 반환: 밀어냈는지 */
  unstick(grid: Grid, dt: number): boolean {
    const cur = this.footTop(grid);
    const pen = (x: number, z: number) => penetration(grid, x, z, this.radius, cur, this.stepUp, false);
    let p = pen(this.x, this.z);
    if (p === 0) return false;
    // 몸 가운데까지 벽에 들어갔으면 가까운 곳에서 가장 덜 파묻히는 자리로 바로 옮긴다
    if (p >= this.radius - 1e-3) {
      for (let s = 0.1; s <= 0.8 + 1e-6; s += 0.1) {
        let bx = 0, bz = 0, best = p;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const q = pen(this.x + Math.cos(a) * s, this.z + Math.sin(a) * s);
          if (q < best - 1e-5) { best = q; bx = Math.cos(a) * s; bz = Math.sin(a) * s; }
        }
        if (best < this.radius * 0.8) { this.x += bx; this.z += bz; p = best; break; }
      }
    }
    let budget = CONFIG.world.unstickSpeed * dt;
    while (p > 0 && budget > 1e-4) {
      const s = Math.min(budget, p + 0.02);
      let bx = 0, bz = 0, best = p;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const q = pen(this.x + Math.cos(a) * s, this.z + Math.sin(a) * s);
        if (q < best - 1e-5) { best = q; bx = Math.cos(a) * s; bz = Math.sin(a) * s; }
      }
      if (!bx && !bz) break;
      this.x += bx; this.z += bz; p = best; budget -= s;
    }
    this.group.position.x = this.x; this.group.position.z = this.z;
    return true;
  }

  overHole(grid: Grid) { return grid.isHole(Math.round(this.x), Math.round(this.z)); }
}
