import * as THREE from 'three';

/** 빛을 내는 장치 하나 (횃불, 용암, 수정 …) */
export interface LightSource {
  x: number; y: number; z: number; color: number; intensity: number; distance: number;
  /** flicker: 횃불 노이즈 / slow: 용암의 느린 일렁임 / pulse: 수정·버섯의 숨쉬는 빛 */
  mode: 'flicker' | 'slow' | 'pulse';
}

const flick = (t: number, s: number) => 0.78 + 0.12 * Math.sin(t * 9.1 + s) + 0.07 * Math.sin(t * 23.7 + s * 2.3) + 0.05 * Math.sin(t * 41.3 + s * 5.1);
export function lightLevel(mode: LightSource['mode'], t: number, seed: number) {
  if (mode === 'flicker') return flick(t, seed);
  if (mode === 'slow') return 0.85 + 0.15 * Math.sin(t * 0.9 + seed);
  return 0.8 + 0.2 * Math.sin(t * 1.6 + seed);
}

/**
 * 고정 개수의 PointLight를 돌려쓴다. 광원 수가 바뀌면 셰이더가 다시 컴파일되어 끊기므로
 * 처음에 만든 개수를 끝까지 유지하고, 위치·색·세기만 바꾼다. 그림자는 만들지 않는다.
 * - 정적 광원: 화면 초점에서 가까운 것부터 nStatic개
 * - 번쩍임: 스킬·폭발이 잠깐 내는 빛 nFlash개 (가장 오래된 것부터 재사용)
 */
export class LightPool {
  private statics: THREE.PointLight[] = [];
  private flashes: { l: THREE.PointLight; t: number; life: number; peak: number }[] = [];
  private next = 0;
  private time = 0;
  private bestI: number[] = [];
  private bestD: number[] = [];

  constructor(scene: THREE.Scene, nStatic: number, nFlash: number) {
    for (let i = 0; i < nStatic; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 8, 1.4);
      this.statics.push(l);
      scene.add(l);
    }
    for (let i = 0; i < nFlash; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 7, 1.6);
      this.flashes.push({ l, t: 0, life: 1, peak: 0 });
      scene.add(l);
    }
  }

  update(dt: number, focus: THREE.Vector3, sources: LightSource[], range = 22) {
    this.time += dt;
    const r2 = range * range;
    // 가까운 nStatic개만 고른다 (매 프레임 새 객체를 만들지 않게 번호·거리 배열에 끼워 넣기)
    const n = this.statics.length, bi = this.bestI, bd = this.bestD;
    let k = 0;
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      const d0 = (s.x - focus.x) ** 2 + (s.z - focus.z) ** 2;
      if (d0 >= r2) continue;
      const d = d0 / Math.max(0.5, s.intensity);
      if (k === n && d >= bd[n - 1]) continue;
      if (k < n) k++;
      let j = k - 1;
      while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bi[j] = bi[j - 1]; j--; }
      bd[j] = d; bi[j] = i;
    }
    for (let i = 0; i < n; i++) {
      const l = this.statics[i];
      if (i >= k) { l.intensity = 0; continue; }
      const s = sources[bi[i]];
      l.position.set(s.x, s.y, s.z);
      l.color.setHex(s.color);
      l.distance = s.distance;
      l.intensity = s.intensity * lightLevel(s.mode, this.time, bi[i] * 7.31 + s.x * 1.7 + s.z);
    }
    for (const f of this.flashes) {
      if (f.t <= 0) { f.l.intensity = 0; continue; }
      f.t = Math.max(0, f.t - dt);
      const k = f.t / f.life;
      f.l.intensity = f.peak * k * k;
    }
  }

  /** 잠깐 번쩍이는 빛 */
  flash(x: number, y: number, z: number, color: number, intensity = 10, life = 0.3, distance = 7) {
    if (!this.flashes.length) return;
    const f = this.flashes[this.next];
    this.next = (this.next + 1) % this.flashes.length;
    f.l.position.set(x, y, z);
    f.l.color.setHex(color);
    f.l.distance = distance;
    f.t = f.life = life;
    f.peak = intensity;
  }

  reset() { for (const f of this.flashes) f.t = 0; }
}
