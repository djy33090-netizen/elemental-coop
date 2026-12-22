import * as THREE from 'three';
import { FX, FX_KINDS, type FxKind, type FxLayer } from '../content/fx';
import { CONFIG } from '../config';

/** 가운데가 밝고 가장자리가 부드럽게 사라지는 동그란 빛 (한 번만 만든다) */
function softTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5) / size * 2 - 1, dy = (y + 0.5) / size * 2 - 1, r = Math.min(1, Math.sqrt(dx * dx + dy * dy));
    const a = Math.pow(1 - r, 1.6), core = Math.max(0, 1 - r * 2.4);
    const i = (y * size + x) * 4, v = Math.round(255 * Math.min(1, 0.75 + core * 0.25));
    data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = Math.round(255 * Math.min(1, a * 1.15));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  return t;
}
/** 고리 모양 빛 (가운데는 비고 테두리가 부드럽게 빛난다) */
function ringTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (x + 0.5) / size * 2 - 1, dy = (y + 0.5) / size * 2 - 1, r = Math.sqrt(dx * dx + dy * dy);
    // 또렷한 테두리 선 + 둘레의 부드러운 번짐 + 안쪽은 옅게 차오름
    const crisp = Math.max(0, 1 - Math.abs(r - 0.86) / 0.05), halo = Math.max(0, 1 - Math.abs(r - 0.86) / 0.2) ** 2 * 0.55;
    const edge = Math.max(crisp * 0.72, halo), fill = r < 0.86 ? 0.2 * (r / 0.86) ** 2 : 0;
    const i = (y * size + x) * 4;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(255 * Math.min(1, edge ** 1.5 + fill));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  return t;
}
/** 빔·물결용: 가로로 가장자리가 흐려지고 끝이 사라지는 띠 */
function bandTexture(w = 32, h = 64) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x + 0.5) / w * 2 - 1, v = (y + 0.5) / h;
    const a = Math.pow(Math.max(0, 1 - Math.abs(u)), 1.4) * Math.min(1, v * 6) * Math.min(1, (1 - v) * 3);
    const i = (y * w + x) * 4;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(255 * a);
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  return t;
}

/** 빛기둥용: 아래가 밝고 위로 갈수록 사라진다 */
function columnTexture(w = 4, h = 64) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = (y + 0.5) / h, i = (y * w + x) * 4;
    data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(255 * Math.pow(1 - v, 1.3) * Math.min(1, v * 10 + 0.3));
  }
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
  return t;
}

/** 부채꼴: 가운데는 옅고 앞쪽 호가 밝게 빛나고 바깥으로 부드럽게 사라진다 (색 = 흰색 × 알파) */
function fanGeometry(seg = 28) {
  const rings = [[0, 0.12], [0.55, 0.35], [0.88, 1], [1, 0]];
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (const [r, a] of rings) for (let i = 0; i <= seg; i++) {
    const t = -Math.PI / 2 - 0.5 + (i / seg);
    pos.push(Math.cos(t) * r, 0, -Math.sin(t) * r);
    col.push(1, 1, 1, a);
  }
  const W = seg + 1;
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) {
    const a = k * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  return g;
}
/** 반구: 테두리(바닥 쪽)가 밝고 꼭대기는 옅게 — 보호막 경계가 또렷하게 */
function domeGeometry() {
  const g = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.getAttribute('position'), col: number[] = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); col.push(1, 1, 1, 0.25 + 0.75 * Math.pow(1 - y, 2.2)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  return g;
}

/** ✨ 모양 이펙트 하나 (풀링): 퍼지는 고리 · 번쩍 원 · 빔 · 부채꼴 물결 · 반구 · 빛기둥 */
type ShapeKind = 'ring' | 'flash' | 'beam' | 'fan' | 'dome' | 'pillar';
interface Shape { kind: ShapeKind; mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number; life: number; r0: number; r1: number; a0: number; on: boolean; len?: number; w0?: number; auto?: boolean }

/**
 * 파티클 (InstancedMesh로 한 번에 그림). 기본은 카메라를 보는 부드러운 동그란 빛(밝은 색은 더해서 빛나게,
 * 어두운 색 연기·먹물은 보통 섞기), config.softFx.soft를 끄면 예전 작은 큐브.
 * 게임 중에 객체를 새로 만들지 않도록 모든 값을 미리 잡아 둔 숫자 배열에 담는다 (오래된 것부터 재사용).
 * 입자마다: 처음 색 → 끝 색, 중력(음수면 떠오름), 공기 저항, 속도 방향으로 늘이기(줄무늬), 커지기(연기)
 */
const q = (v: number) => Math.round(v * 100) / 100;
const F = 20; // 입자 하나당 숫자 칸 수
// 칸 번호
const X = 0, Y = 1, Z = 2, VX = 3, VY = 4, VZ = 5, LIFE = 6, MAX = 7, SIZE = 8, R = 9, G = 10, B = 11, R2 = 12, G2 = 13, B2 = 14, GRAV = 15, FLOOR = 16, DRAG = 17, STR = 18, GROW = 19;

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  /** 어두운 색(연기·먹물) 입자: 더하면 안 보여서 보통 섞기로 그린다 */
  private dark: THREE.InstancedMesh;
  private soft = CONFIG.softFx.soft;
  /** 빛을 카메라 쪽으로 돌리기 위한 카메라 (Game이 넣어 준다) */
  camera: THREE.Camera | null = null;
  private scene: THREE.Scene;
  private shapes: Shape[] = [];
  private tex = { soft: null as THREE.Texture | null, ring: null as THREE.Texture | null, band: null as THREE.Texture | null, col: null as THREE.Texture | null };
  private geo: Partial<Record<ShapeKind, THREE.BufferGeometry>> = {};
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
    this.scene = scene;
    const mk = (additive: boolean) => {
      // 조명과 무관하게 제 색으로 보이게: 어두운 던전에서도 효과가 읽힌다
      const geo = this.soft ? new THREE.PlaneGeometry(1, 1) : new THREE.BoxGeometry(1, 1, 1);
      const mat = this.soft
        ? new THREE.MeshBasicMaterial({ color: 0xffffff, map: (this.tex.soft ??= softTexture()), transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending })
        : new THREE.MeshBasicMaterial({ color: 0xffffff });
      const m = new THREE.InstancedMesh(geo, mat, this.capMax);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color());
      m.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.frustumCulled = false;
      m.renderOrder = 5;
      scene.add(m);
      return m;
    };
    this.mesh = mk(true);
    this.dark = this.soft ? mk(false) : this.mesh;
  }

  // ───────── ✨ 모양 이펙트 (부드러운 고리·빔·부채꼴·반구·빛기둥) ─────────
  private shapeGeo(kind: ShapeKind) {
    const g = this.geo[kind];
    if (g) return g;
    let geo: THREE.BufferGeometry;
    switch (kind) {
      case 'ring': case 'flash': geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); break;
      case 'beam': geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5); break;
      case 'fan': geo = fanGeometry(); break;
      case 'dome': geo = domeGeometry(); break;
      default: geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
    }
    return (this.geo[kind] = geo);
  }
  private take(kind: ShapeKind): Shape {
    const S = CONFIG.softFx;
    let free = this.shapes.find((s) => !s.on && s.kind === kind);
    if (!free) {
      const same = this.shapes.filter((s) => s.kind === kind);
      if (same.length >= S.poolPerKind) free = same.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
      else {
        const map = kind === 'ring' ? (this.tex.ring ??= ringTexture()) : kind === 'beam' ? (this.tex.band ??= bandTexture()) : kind === 'pillar' ? (this.tex.col ??= columnTexture()) : (this.tex.soft ??= softTexture());
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
        if (kind === 'fan' || kind === 'dome') { mat.map = null; mat.vertexColors = true; }
        const mesh = new THREE.Mesh(this.shapeGeo(kind), mat);
        mesh.frustumCulled = false; mesh.renderOrder = 4;
        free = { kind, mesh, mat, t: 0, life: 1, r0: 0, r1: 1, a0: 1, on: false };
        this.shapes.push(free);
      }
    }
    free.on = true; free.t = 0; free.auto = this.nextAuto; this.nextAuto = false;
    if (!free.mesh.parent) this.scene.add(free.mesh);
    free.mesh.visible = true;
    return free;
  }
  private start(s: Shape, x: number, y: number, z: number, color: number, life: number, r0: number, r1: number, a0: number) {
    s.mesh.position.set(x, y, z); s.mesh.rotation.set(0, 0, 0);
    s.mat.color.setHex(color); s.life = life; s.r0 = r0; s.r1 = r1; s.a0 = a0;
    s.mat.opacity = a0;
    return s;
  }
  /** 바닥을 따라 부드럽게 퍼지는 충격파 고리 */
  shock(x: number, y: number, z: number, color: number, radius: number, life = CONFIG.softFx.ringLife) {
    if (!this.soft || radius <= 0) return;
    this.relay?.([4, q(x), q(y), q(z), color, q(radius), q(life)]);
    this.start(this.take('ring'), x, y + 0.08, z, color, life, radius * 0.25, radius, 0.95);
  }
  /** 바닥에 잠깐 번쩍이는 둥근 빛 */
  flash(x: number, y: number, z: number, color: number, radius: number, life = 0.3) {
    if (!this.soft || radius <= 0) return;
    this.relay?.([5, q(x), q(y), q(z), color, q(radius), q(life)]);
    this.start(this.take('flash'), x, y + 0.06, z, color, life, radius * 0.7, radius, 0.95);
  }
  /** 바닥을 따라 뻗는 빛줄기 (물대포·관통 화살·해일 등). angle: 게임 조준 각도 */
  beam(x: number, y: number, z: number, angle: number, length: number, width: number, color: number, life = 0.35) {
    if (!this.soft || length <= 0) return;
    this.relay?.([6, q(x), q(y), q(z), q(angle), q(length), q(width), color, q(life)]);
    const s = this.start(this.take('beam'), x, y + 0.1, z, color, life, width, width * 0.3, 0.9);
    s.mesh.rotation.y = angle; s.len = length; s.w0 = width;
    s.mesh.scale.set(width, 1, length);
  }
  /** 앞쪽 부채꼴 물결 (큰 물결·세 갈래·입김 등). arc = 반각 */
  fan(x: number, y: number, z: number, angle: number, arc: number, range: number, color: number, life = 0.4) {
    if (!this.soft || range <= 0) return;
    this.relay?.([7, q(x), q(y), q(z), q(angle), q(arc), q(range), color, q(life)]);
    const s = this.start(this.take('fan'), x, y + 0.12, z, color, life, range * 0.35, range, 0.75);
    // 부채꼴 모양을 각도에 맞게 다시 만들지 않고, 기본 1라디안 부채꼴을 가로로 늘인다
    s.mesh.rotation.y = angle; s.w0 = Math.max(0.2, (arc * 2) / 1);
  }
  /** 반투명 반구 (보호막·요새·거품 감옥) */
  dome(x: number, y: number, z: number, radius: number, color: number, life = 0.7) {
    if (!this.soft || radius <= 0) return;
    this.relay?.([8, q(x), q(y), q(z), q(radius), color, q(life)]);
    this.start(this.take('dome'), x, y, z, color, life, radius * 0.6, radius, 0.55);
  }
  /** 화면 전체가 원소 색으로 번쩍 (궁극기). 실제 그리기는 HUD가 한다 */
  onScreen: ((color: number, strength: number, life: number) => void) | null = null;
  screen(color: number, strength: number, life: number) {
    this.relay?.([10, color, q(strength), q(life)]);
    this.onScreen?.(color, strength, life);
  }
  /** 스킬이 떨어진 자리에 잠깐 남는 옅은 자국 (그을음·서리·물자국) */
  mark(x: number, y: number, z: number, color: number, radius: number, alpha: number, life: number) {
    if (!this.soft || radius <= 0) return;
    this.relay?.([11, q(x), q(y), q(z), color, q(radius), q(alpha), q(life)]);
    this.start(this.take('flash'), x, y + 0.03, z, color, life, radius, radius * 1.05, alpha);
  }
  /** 위로 솟는 빛기둥 (회복·부활·낙뢰) */
  pillar(x: number, y: number, z: number, radius: number, height: number, color: number, life = 0.6) {
    if (!this.soft || radius <= 0) return;
    this.relay?.([9, q(x), q(y), q(z), q(radius), q(height), color, q(life)]);
    const s = this.start(this.take('pillar'), x, y, z, color, life, radius, radius * 0.4, 0.9);
    s.len = height;
  }
  private updateShapes(dt: number) {
    for (const s of this.shapes) {
      if (!s.on) continue;
      s.t += dt;
      const k = Math.min(1, s.t / s.life);
      if (k >= 1) { s.on = false; s.mesh.visible = false; continue; }
      const ease = 1 - (1 - k) * (1 - k); // 처음에 빨리 퍼지고 천천히 멈춘다
      const r = s.r0 + (s.r1 - s.r0) * ease;
      // 앞 절반은 밝게 버티다가 뒤에서 사라진다 (잘 보이게)
      // 처음엔 짧게 스며들고(툭 튀지 않게), 앞 절반은 밝게 버티다가 뒤에서 사라진다
      const fade = s.a0 * Math.min(1, s.t / Math.max(0.001, s.life * CONFIG.softFx.fadeIn)) * (1 - k * k) * (1 - k * 0.35);
      s.mat.opacity = fade;
      switch (s.kind) {
        case 'ring': case 'flash': s.mesh.scale.set(r, 1, r); break;
        case 'beam': s.mesh.scale.set(r, 1, s.len! * (0.85 + ease * 0.15)); break;
        case 'fan': s.mesh.scale.set(r * s.w0!, 1, r); break;
        case 'dome': s.mesh.scale.set(r, r * 0.9, r); s.mat.opacity = s.a0 * Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.9; break;
        case 'pillar': s.mesh.scale.set(r, s.len! * (0.4 + ease * 0.6), r); break;
      }
    }
  }

  /** 타격·폭발에 저절로 붙는 고리·번쩍임은 동시에 이만큼까지만 (스킬 모양은 따로) */
  private autoCap = CONFIG.softFx.autoMax;
  private autoRoom() {
    let n = 0;
    for (const s of this.shapes) if (s.on && s.auto && ++n >= this.autoCap) return false;
    this.nextAuto = true;
    return true;
  }
  private nextAuto = false;

  /** 🚀 처음 쓸 때 멈칫하지 않게: 모양 이펙트를 종류마다 하나씩 미리 만들어 두고, 한 번 그릴 수 있게 돌려준다 */
  warmTargets(): THREE.Object3D[] {
    if (!this.soft) return [];
    const out: THREE.Object3D[] = [];
    for (const k of ['ring', 'flash', 'beam', 'fan', 'dome', 'pillar'] as ShapeKind[]) {
      const s = this.take(k);
      s.on = false; s.mesh.visible = false;
      out.push(s.mesh);
    }
    return out;
  }

  /** 기기 성능에 맞춰 최대 수·레시피 배율을 정한다 */
  setBudget(cap: number, mul: number) {
    this.cap = Math.max(100, Math.min(this.capMax, cap));
    this.mul = mul;
    this.autoCap = Math.max(2, Math.round(CONFIG.softFx.autoMax * Math.min(1, mul)));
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
    if (this.soft && count >= CONFIG.softFx.flashMin && this.autoRoom()) { const r = this.relay; this.relay = null; this.flash(x, y - 0.4, z, color, Math.min(2.5, 0.4 + speed * 0.22)); this.relay = r; }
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
    // 부드러운 고리가 모양을 보여 주니 입자는 조금만
    if (this.soft) {
      if (this.autoRoom()) {
        const r = this.relay; this.relay = null;
        this.shock(x, y, z, color, radius);
        this.relay = r;
      }
      count = Math.max(6, Math.round(count * CONFIG.softFx.ringDots));
    }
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
    this.updateShapes(dt);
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
    const cam = this.soft ? this.camera : null, SS = CONFIG.softFx.size;
    let nb = 0, nd = 0;
    for (let i = 0; i < n; i++) {
      const o = i * F;
      const left = d[o + MAX] / d[o + LIFE]; // 1 → 0
      const t = Math.min(1, left * 2);
      let sz = d[o + SIZE] * (d[o + GROW] ? (0.6 + (1 - left) * 0.7) * Math.min(1, left * 4) : t);
      const x = d[o + X], y = d[o + Y], z = d[o + Z];
      const str = d[o + STR];
      const k = 1 - left;
      this.c.setRGB(d[o + R] + (d[o + R2] - d[o + R]) * k, d[o + G] + (d[o + G2] - d[o + G]) * k, d[o + B] + (d[o + B2] - d[o + B]) * k);
      const darkOne = this.soft && this.c.r * 0.3 + this.c.g * 0.55 + this.c.b * 0.15 < CONFIG.softFx.darkLum;
      const target = darkOne ? this.dark : this.mesh, at = darkOne ? nd++ : nb++;
      if (cam) {
        // 부드러운 빛: 늘 카메라를 본다. 줄무늬는 속도 방향으로 길게 늘인다
        sz *= SS;
        const vx = d[o + VX], vy = d[o + VY], vz = d[o + VZ];
        const v = str > 0 ? Math.sqrt(vx * vx + vy * vy + vz * vz) : 0;
        this.m.compose(this.p.set(x, y, z), cam.quaternion, this.s.set(sz, sz * (1 + (v > 0.01 ? Math.min(5, str * v * 0.1) : 0)), sz));
        target.setMatrixAt(at, this.m);
        target.setColorAt(at, this.c);
        continue;
      }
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
      target.setMatrixAt(at, this.m);
      target.setColorAt(at, this.c);
    }
    this.mesh.count = nb;
    if (this.dark !== this.mesh) this.dark.count = nd;
    for (const m of this.dark === this.mesh ? [this.mesh] : [this.mesh, this.dark]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  /** 친구 화면: 방장이 넘긴 효과를 그대로 그린다 */
  replay(a: number[]) {
    if (a[0] === 0) this.burst(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8], a[9]);
    else if (a[0] === 1) this.ring(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 3) { const k = FX_KINDS[a[1]]; if (k) this.fx(k, a[2], a[3], a[4], a[5]); }
    else if (a[0] === 4) this.shock(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 5) this.flash(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 6) this.beam(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]);
    else if (a[0] === 7) this.fan(a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]);
    else if (a[0] === 8) this.dome(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 9) this.pillar(a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
    else if (a[0] === 10) this.screen(a[1], a[2], a[3]);
    else if (a[0] === 11) this.mark(a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
  }

  clear() {
    this.n = 0; this.cursor = 0; this.mesh.count = 0; this.dark.count = 0;
    for (const s of this.shapes) { s.on = false; s.mesh.visible = false; }
  }
}
