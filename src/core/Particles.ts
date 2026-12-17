import * as THREE from 'three';
import { FX, FX_KINDS, type FxKind, type FxLayer } from '../content/fx';

/**
 * 작은 큐브 파티클 (InstancedMesh 하나로 전부 그림).
 * 게임 중에 객체를 새로 만들지 않도록 모든 값을 미리 잡아 둔 숫자 배열에 담는다 (오래된 것부터 재사용).
 * 입자마다: 처음 색 → 끝 색, 중력(음수면 떠오름), 공기 저항, 속도 방향으로 늘이기(줄무늬), 커지기(연기)
 */
const q = (v: number) => Math.round(v * 100) / 100;
const F = 20; // 입자 하나당 숫자 칸 수
// 칸 번호
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, LIFE = 6, MAX = 7, SIZE = 8, R = 9, G = 10, B = 11, R2 = 12, G2 = 13, B2 = 14, GRAV = 15, FLOOR = 16, DRAG = 17, STR = 18, GROW = 19;

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private readonly capMax = 2000;
  /** 지금 쓸 수 있는 최대 수 (폰은 줄인다) */
  private cap = 2000;
  /** 레시피 입자 수 배율 (폰은 줄인다) */
  private mul = 1;
  private d = new Float32Array(this.capMax * F);
  private n = 0;
  private cursor = 0;
  /** 지금 떠 있는 파티클 수 (성능 표시용) */
  get count() { return this.n; }
  private m = new THREE.Matrix4();
  private qt = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private c2 = new THREE.Color();
  private e = new THREE.Euler();
  private up = new THREE.Vector3(0, 0, 1);
  private dir = new THREE.Vector3();
  /** 큰 폭발(입자 10개 이상)이 날 때 알림 → 잠깐 번쩍이는 조명 */
  onBurst: ((x: number, y: number, z: number, color: number) => void) | null = null;
  /** 방장: 친구 화면에도 같은 효과를 그리도록 넘긴다 (온라인일 때만 설정) */
  relay: ((a: number[]) => void) | null = null;
  /** 💥 궁극기 연출 중: 일반 파티클 수 배율 (궁극기 > 반응 > 일반) */
  squeeze = 1;
  /** 궁극기 연출이 직접 만드는 파티클은 줄이지 않는다 */
  prio = false;
  private sq(n: number) { return this.prio || this.squeeze >= 1 ? n : Math.max(1, Math.round(n * this.squeeze)); }

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    // 조명과 무관하게 제 색으로 보이게: 어두운 던전에서도 효과가 읽힌다
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.capMax);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** 기기 성능에 맞춰 최대 수·레시피 배율을 정한다 */
  setBudget(cap: number, mul: number) {
    this.cap = Math.max(100, Math.min(this.capMax, cap));
    this.mul = mul;
    if (this.n > this.cap) this.n = this.cap;
  }

  /** 빈 칸 하나 (꽉 차면 오래된 칸을 돌려 쓴다) */
  private slot() {
    if (this.n < this.cap) return this.n++ * F;
    this.cursor = (this.cursor + 1) % this.cap;
    return this.cursor * F;
  }

  private put(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number,
    c: THREE.Color, c2: THREE.Color, grav: number, floor: number, drag: number, str: number, grow: number) {
    const d = this.d, i = this.slot();
    d[i + X] = x; d[i + Y] = y; d[i + Z] = z; d[i + VX] = vx; d[i + VY] = vy; d[i + VZ] = vz;
    d[i + LIFE] = life; d[i + MAX] = life; d[i + SIZE] = size;
    d[i + R] = c.r; d[i + G] = c.g; d[i + B] = c.b; d[i + R2] = c2.r; d[i + G2] = c2.g; d[i + B2] = c2.b;
    d[i + GRAV] = grav; d[i + FLOOR] = floor; d[i + DRAG] = drag; d[i + STR] = str; d[i + GROW] = grow;
  }

  burst(x: number, y: number, z: number, color: number, count = 12, speed = 4, size = 0.14, life = 0.6, up = 3) {
    this.relay?.([0, q(x), q(y), q(z), color, count, q(speed), q(size), q(life), q(up)]);
    if (count >= 10) this.onBurst?.(x, y, z, color);
    count = this.sq(count);
    this.c.setHex(color);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      const k = 0.8 + Math.random() * 0.35;
      this.c2.setRGB(this.c.r * k, this.c.g * k, this.c.b * k);
      this.put(x, y, z, Math.cos(a) * sp, up * (0.5 + Math.random()), Math.sin(a) * sp,
        life * (0.6 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), this.c2, this.c2, 14, y - 3, 0, 0, 0);
    }
  }

  /** 정해진 방향으로 흐르는 입자 (바람 줄기 등) */
  stream(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life = 0.8, size = 0.08) {
    this.c.setHex(color);
    this.put(x, y, z, vx, vy, vz, life, size, this.c, this.c, 0, -10, 0, 0, 0);
  }

  /** 바닥 고리 모양 충격파 */
  ring(x: number, y: number, z: number, color: number, radius: number, count = 28) {
    this.relay?.([1, q(x), q(y), q(z), color, q(radius), count]);
    this.c.setHex(color);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.put(x + Math.cos(a) * 0.3, y + 0.1, z + Math.sin(a) * 0.3, Math.cos(a) * radius * 3, 1.5, Math.sin(a) * radius * 3,
        0.35, 0.18, this.c, this.c, 6, y - 1, 0, 0, 0);
    }
  }

  /** ✨ 레시피 이펙트 (content/fx.ts). scale = 크기(반지름) 배율 */
  fx(kind: FxKind, x: number, y: number, z: number, scale = 1) {
    const layers = FX[kind] as readonly FxLayer[];
    if (!layers) return;
    this.relay?.([3, FX_KINDS.indexOf(kind), q(x), q(y), q(z), q(scale)]);
    let total = 0;
    for (const L of layers) total += this.layer(L, x, y, z, scale);
    if (total >= 10) this.onBurst?.(x, y, z, layers[0].c);
  }

  private layer(L: FxLayer, x: number, y: number, z: number, scale: number) {
    const shape = L.shape ?? 'burst';
    // 큰 이펙트는 입자가 더 많게 (너무 많아지지 않게 제곱근)
    const cnt = this.sq(Math.max(1, Math.round(L.n * this.mul * (shape === 'ring' || shape === 'swirl' || shape === 'fall' ? Math.sqrt(Math.max(0.3, scale)) : Math.min(1.6, Math.sqrt(Math.max(0.3, scale)))))));
    this.c.setHex(L.c); this.c2.setHex(L.c2 ?? L.c);
    const rad = (L.r ?? 0) * scale, grav = L.g ?? 0, drag = L.drag ?? 0, st = L.st ?? 0, grow = L.grow ? 1 : 0;
    const up = L.up ?? 0;
    for (let i = 0; i < cnt; i++) {
      const a = shape === 'ring' ? (i / cnt) * Math.PI * 2 : Math.random() * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const sp = L.sp * (0.5 + Math.random() * 0.7);
      const life = L.life * (0.7 + Math.random() * 0.5);
      const sz = L.sz * (0.7 + Math.random() * 0.6);
      let px = x, py = y, pz = z, vx = ca * sp, vy = up * (0.5 + Math.random()), vz = sa * sp;
      if (shape === 'ring') {
        // 바닥을 따라 퍼지는 고리: 반지름만큼 퍼지는 속도
        px = x + ca * 0.3; pz = z + sa * 0.3; py = y + 0.1;
        const v = Math.max(1, rad) * 3 * L.sp;
        vx = ca * v; vz = sa * v; vy = 1.2;
      } else if (shape === 'swirl') {
        // 회오리: 둘레에서 옆(접선) 방향으로 돈다
        const rr = rad * (0.3 + Math.random() * 0.7);
        px = x + ca * rr; pz = z + sa * rr; py = y + Math.random() * 0.6;
        vx = -sa * sp + ca * sp * 0.2; vz = ca * sp + sa * sp * 0.2;
      } else if (shape === 'rise') {
        const rr = rad * Math.sqrt(Math.random());
        px = x + ca * rr; pz = z + sa * rr; py = y;
        vx = ca * sp * 0.3; vz = sa * sp * 0.3; vy = up * (0.6 + Math.random() * 0.8);
      } else if (shape === 'fall') {
        const rr = rad * Math.sqrt(Math.random());
        px = x + ca * rr; pz = z + sa * rr; py = y + 2.5 + Math.random() * 2;
        vx = (Math.random() - 0.5) * sp; vz = (Math.random() - 0.5) * sp; vy = -1 - Math.random();
      }
      this.put(px, py, pz, vx, vy, vz, life, sz, this.c, this.c2, grav, y - (shape === 'fall' ? 0.2 : 2), drag, st, grow);
    }
    return cnt;
  }

  update(dt: number) {
    const d = this.d;
    let n = this.n;
    for (let i = 0; i < n;) {
      const o = i * F;
      d[o + MAX] -= dt;
      if (d[o + MAX] <= 0) {
        // 마지막 칸을 이 자리로 옮기고 줄인다 (배열을 새로 만들지 않음)
        n--;
        if (i !== n) d.copyWithin(o, n * F, n * F + F);
        continue;
      }
      const drag = d[o + DRAG];
      if (drag > 0) { const k = Math.max(0, 1 - drag * dt); d[o + VX] *= k; d[o + VY] *= k; d[o + VZ] *= k; }
      d[o + VY] -= d[o + GRAV] * dt;
      d[o + X] += d[o + VX] * dt; d[o + Y] += d[o + VY] * dt; d[o + Z] += d[o + VZ] * dt;
      if (d[o + Y] < d[o + FLOOR]) { d[o + Y] = d[o + FLOOR]; d[o + VY] *= -0.3; d[o + VX] *= 0.6; d[o + VZ] *= 0.6; }
      i++;
    }
    this.n = n;
    if (this.cursor >= n) this.cursor = 0;
    for (let i = 0; i < n; i++) {
      const o = i * F;
      const left = d[o + MAX] / d[o + LIFE]; // 1 → 0
      const t = Math.min(1, left * 2);
      const sz = d[o + SIZE] * (d[o + GROW] ? (0.6 + (1 - left) * 0.7) * Math.min(1, left * 4) : t);
      const x = d[o + X], y = d[o + Y], z = d[o + Z];
      const str = d[o + STR];
      if (str > 0) {
        // 줄무늬: 속도 방향으로 늘인다
        const vx = d[o + VX], vy = d[o + VY], vz = d[o + VZ];
        const v = Math.sqrt(vx * vx + vy * vy + vz * vz);
        if (v > 0.01) this.qt.setFromUnitVectors(this.up, this.dir.set(vx / v, vy / v, vz / v));
        this.m.compose(this.p.set(x, y, z), this.qt, this.s.set(sz * 0.6, sz * 0.6, sz * (1 + Math.min(6, str * v * 0.12))));
      } else {
        this.e.set(x * 3, y * 2, z * 3);
        this.qt.setFromEuler(this.e);
        this.m.compose(this.p.set(x, y, z), this.qt, this.s.set(sz, sz, sz));
      }
      this.mesh.setMatrixAt(i, this.m);
      const k = 1 - left;
      this.c.setRGB(d[o + R] + (d[o + R2] - d[o + R]) * k, d[o + G] + (d[o + G2] - d[o + G]) * k, d[o + B] + (d[o + B2] - d[o + B]) * k);
      this.mesh.setColorAt(i, this.c);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** 친구 화면: 방장이 넘긴 효과를 그대로 그린다 */
  replay(a: number[]) {
    if (a[0] === 0) this.burst(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9]);
    else if (a[0] === 1) this.ring(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 3) { const k = FX_KINDS[a[1]]; if (k) this.fx(k, a[2], a[3], a[4], a[5]); }
  }

  clear() { this.n = 0; this.cursor = 0; this.mesh.count = 0; }
}
