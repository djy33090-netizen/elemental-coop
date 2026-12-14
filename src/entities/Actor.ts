import * as THREE from 'three';
import { CONFIG } from '../config';
import { HOLE_LIMIT, type Grid } from '../dungeon/Grid';

/** 원(반지름 r)이 (x,z)에 있을 수 있는가 */
export function canOccupy(grid: Grid, x: number, z: number, r: number, curTop: number, stepUp: number, allowHole: boolean): boolean {
  const x0 = Math.round(x - r), x1 = Math.round(x + r);
  const z0 = Math.round(z - r), z1 = Math.round(z + r);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    const nx = Math.max(cx - 0.5, Math.min(x, cx + 0.5));
    const nz = Math.max(cz - 0.5, Math.min(z, cz + 0.5));
    if ((nx - x) ** 2 + (nz - z) ** 2 >= r * r - 1e-6) continue;
    const top = grid.topHeight(cx, cz);
    if (top > curTop + stepUp + 1e-3) return false;
    if (top < HOLE_LIMIT && !allowHole) return false;
  }
  return true;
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

  /** 축 분리 이동. 반환: 실제로 움직였는지 */
  move(grid: Grid, dx: number, dz: number, allowHole = false): boolean {
    const g = this.groundTop(grid);
    const cur = g > HOLE_LIMIT ? g : this.y;
    let moved = false;
    if (dx && canOccupy(grid, this.x + dx, this.z, this.radius, cur, this.stepUp, allowHole)) { this.x += dx; moved = true; }
    if (dz && canOccupy(grid, this.x, this.z + dz, this.radius, cur, this.stepUp, allowHole)) { this.z += dz; moved = true; }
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

  overHole(grid: Grid) { return grid.isHole(Math.round(this.x), Math.round(this.z)); }
}
