import * as THREE from 'three';

/**
 * 지역별 떠다니는 입자: 불티(위로 솟음), 눈(천천히 내림), 반딧불(떠돌며 깜빡임).
 * 고정 크기 버퍼 하나를 매 프레임 갱신한다 (게임 중 new 없음).
 */
export type AmbientKind = 'embers' | 'snow' | 'fireflies' | 'rain' | 'dust' | 'sparkle' | 'spores';
export interface Area { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }

const STYLE: Record<AmbientKind, { color: THREE.Color; size: number; additive: boolean }> = {
  embers: { color: new THREE.Color(3, 1.1, 0.25), size: 0.07, additive: true },
  snow: { color: new THREE.Color(0.9, 0.95, 1.05), size: 0.06, additive: false },
  fireflies: { color: new THREE.Color(2.2, 2.6, 0.6), size: 0.08, additive: true },
  rain: { color: new THREE.Color(0.7, 0.75, 1.1), size: 0.05, additive: false },
  dust: { color: new THREE.Color(1.1, 0.9, 0.6), size: 0.05, additive: false },
  sparkle: { color: new THREE.Color(2.6, 1.2, 2.8), size: 0.07, additive: true },
  spores: { color: new THREE.Color(0.6, 1.6, 2.4), size: 0.07, additive: true },
};

export class AmbientParticles {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private life: Float32Array;
  private seed: Float32Array;
  private geo = new THREE.BufferGeometry();
  private t = 0;

  constructor(readonly kind: AmbientKind, readonly count: number, public area: Area) {
    this.pos = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.seed = new Float32Array(count);
    for (let i = 0; i < count; i++) { this.seed[i] = Math.random() * 100; this.spawn(i, true); }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const s = STYLE[kind];
    const mat = new THREE.PointsMaterial({
      color: s.color, size: s.size, sizeAttenuation: true, depthWrite: false, transparent: true, fog: false,
      blending: s.additive ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: kind === 'snow' ? 0.85 : 1,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
  }

  private spawn(i: number, initial: boolean) {
    const a = this.area;
    this.pos[i * 3] = a.x0 - 0.5 + Math.random() * (a.x1 - a.x0 + 1);
    this.pos[i * 3 + 2] = a.z0 - 0.5 + Math.random() * (a.z1 - a.z0 + 1);
    const span = a.y1 - a.y0;
    this.pos[i * 3 + 1] = this.kind === 'embers' ? a.y0 + (initial ? Math.random() * span : 0)
      : this.kind === 'snow' || this.kind === 'rain' ? (initial ? a.y0 + Math.random() * span : a.y1) : a.y0 + Math.random() * span;
    this.life[i] = 0.4 + Math.random() * 0.6;
  }

  update(dt: number) {
    this.t += dt;
    const t = this.t, p = this.pos, a = this.area;
    for (let i = 0; i < this.count; i++) {
      const s = this.seed[i], o = i * 3;
      if (this.kind === 'embers') {
        this.life[i] -= dt * 0.35;
        p[o + 1] += dt * (0.6 + (i % 5) * 0.12);
        p[o] += Math.sin(t * 1.7 + s) * dt * 0.25;
        if (this.life[i] <= 0 || p[o + 1] > a.y1) this.spawn(i, false);
      } else if (this.kind === 'rain') {
        // 비: 빠르게 비스듬히 떨어진다
        p[o + 1] -= dt * (7 + (i % 3));
        p[o] += dt * 1.2;
        if (p[o + 1] < a.y0) this.spawn(i, false);
      } else if (this.kind === 'dust') {
        // 모래 먼지: 옆으로 흘러간다
        p[o] += dt * (0.9 + (i % 4) * 0.2);
        p[o + 1] += Math.sin(t * 1.3 + s) * 0.12 * dt;
        p[o + 2] += Math.cos(t * 0.8 + s) * 0.15 * dt;
        if (p[o] > a.x1) this.spawn(i, false);
      } else if (this.kind === 'snow') {
        p[o + 1] -= dt * (0.35 + (i % 4) * 0.08);
        p[o] += (Math.sin(t * 0.7 + s) * 0.3 + 0.15) * dt;
        p[o + 2] += Math.cos(t * 0.5 + s) * 0.2 * dt;
        if (p[o + 1] < a.y0) this.spawn(i, false);
      } else {
        p[o] += Math.sin(t * 0.6 + s) * 0.4 * dt;
        p[o + 2] += Math.cos(t * 0.5 + s * 1.3) * 0.4 * dt;
        p[o + 1] += Math.sin(t * 0.9 + s * 2) * 0.15 * dt;
        this.life[i] -= dt * 0.08;
        if (this.life[i] <= 0) this.spawn(i, false);
      }
    }
    if (this.kind === 'sparkle') (this.points.material as THREE.PointsMaterial).opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * 3.1));
    if (this.kind === 'fireflies' || this.kind === 'spores') {
      // 깜빡임: 전체 밝기를 천천히 바꾼다 (개별 깜빡임은 크기 대신 위치 숨김으로 표현)
      (this.points.material as THREE.PointsMaterial).opacity = 0.65 + 0.35 * Math.sin(t * 2.3);
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}
