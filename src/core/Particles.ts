import * as THREE from 'three';

interface P {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number; size: number;
  r: number; g: number; b: number;
  gravity: number; floorY: number;
}

/** 작은 큐브 파티클 (InstancedMesh 하나로 전부 그림) */
const q = (v: number) => Math.round(v * 100) / 100;

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private list: P[] = [];
  private readonly cap = 2000;
  /** 지금 떠 있는 파티클 수 (성능 표시용) */
  get count() { return this.list.length; }
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();
  private c = new THREE.Color();
  private e = new THREE.Euler();
  /** 큰 폭발(입자 10개 이상)이 날 때 알림 → 잠깐 번쩍이는 조명 */
  onBurst: ((x: number, y: number, z: number, color: number) => void) | null = null;
  /** 방장: 친구 화면에도 같은 효과를 그리도록 넘긴다 (온라인일 때만 설정) */
  relay: ((a: number[]) => void) | null = null;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    // 조명과 무관하게 제 색으로 보이게: 어두운 던전에서도 효과가 읽힌다
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  burst(x: number, y: number, z: number, color: number, count = 12, speed = 4, size = 0.14, life = 0.6, up = 3) {
    this.relay?.([0, q(x), q(y), q(z), color, count, q(speed), q(size), q(life), q(up)]);
    this.c.setHex(color);
    if (count >= 10) this.onBurst?.(x, y, z, color);
    for (let i = 0; i < count; i++) {
      if (this.list.length >= this.cap) this.list.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      const k = 0.8 + Math.random() * 0.35;
      this.list.push({
        x, y, z,
        vx: Math.cos(a) * sp, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * sp,
        life, max: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8),
        r: this.c.r * k, g: this.c.g * k, b: this.c.b * k,
        gravity: 14, floorY: y - 3,
      });
    }
  }

  /** 정해진 방향으로 흐르는 입자 (바람 줄기 등) */
  stream(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, life = 0.8, size = 0.08) {
    if (this.list.length >= this.cap) this.list.shift();
    this.c.setHex(color);
    this.list.push({ x, y, z, vx, vy, vz, life, max: life, size, r: this.c.r, g: this.c.g, b: this.c.b, gravity: 0, floorY: -10 });
  }

  /** 바닥 고리 모양 충격파 */
  ring(x: number, y: number, z: number, color: number, radius: number, count = 28) {
    this.relay?.([1, q(x), q(y), q(z), color, q(radius), count]);
    this.c.setHex(color);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      this.list.push({
        x: x + Math.cos(a) * 0.3, y: y + 0.1, z: z + Math.sin(a) * 0.3,
        vx: Math.cos(a) * radius * 3, vy: 1.5, vz: Math.sin(a) * radius * 3,
        life: 0.35, max: 0.35, size: 0.18,
        r: this.c.r, g: this.c.g, b: this.c.b, gravity: 6, floorY: y - 1,
      });
    }
  }

  update(dt: number) {
    let n = 0;
    const out: P[] = [];
    for (const p of this.list) {
      p.max -= dt;
      if (p.max <= 0) continue;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.floorY) { p.y = p.floorY; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      out.push(p);
      const t = Math.min(1, p.max / (p.life * 0.5));
      const sz = p.size * t;
      this.e.set(p.x * 3, p.y * 2, p.z * 3);
      this.q.setFromEuler(this.e);
      this.m.compose(this.p.set(p.x, p.y, p.z), this.q, this.s.set(sz, sz, sz));
      this.mesh.setMatrixAt(n, this.m);
      this.c.setRGB(p.r, p.g, p.b);
      this.mesh.setColorAt(n, this.c);
      n++;
    }
    this.list = out;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  /** 친구 화면: 방장이 넘긴 효과를 그대로 그린다 */
  replay(a: number[]) {
    if (a[0] === 0) this.burst(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9]);
    else if (a[0] === 1) this.ring(a[1], a[2], a[3], a[4], a[5], a[6]);
  }

  clear() { this.list = []; this.mesh.count = 0; }
}
