import { CONFIG } from '../config';
import * as THREE from 'three';
import { audio } from './Audio';

interface T {
  group: THREE.Group;
  inner: THREE.Mesh;
  time: number;
  dur: number;
  follow?: () => { x: number; z: number; angle?: number };
}

/** 바닥 공격 예고 표시 (원/부채꼴). 안쪽 원이 차오르면 공격이 떨어진다. */
export class Telegraphs {
  private list: T[] = [];
  /** 온라인 방장: 예고를 친구 화면에도 보낸다 */
  relay: ((a: number[]) => void) | null = null;
  /** 친구 화면에서 받은 예고는 경고음을 다시 내지 않는다 (소리는 따로 옴) */
  mute = false;
  constructor(private scene: THREE.Scene) {}

  private make(geoOuter: THREE.BufferGeometry, geoInner: THREE.BufferGeometry, color: number) {
    const group = new THREE.Group();
    const outer = new THREE.Mesh(geoOuter, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
    const inner = new THREE.Mesh(geoInner, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
    outer.rotation.x = inner.rotation.x = -Math.PI / 2;
    group.add(outer, inner);
    this.scene.add(group);
    return { group, inner };
  }

  circle(x: number, y: number, z: number, radius: number, dur: number, color = 0xff3030, follow?: T['follow']) {
    const { group, inner } = this.make(new THREE.CircleGeometry(radius, 32), new THREE.CircleGeometry(radius, 32), color);
    group.position.set(x, y + 0.03, z);
    inner.scale.setScalar(0.01);
    this.list.push({ group, inner, time: 0, dur, follow });
    // 아주 긴 표시(아군 궁극기 범위 등)는 경고음 없이
    if (!this.mute && dur <= CONFIG.audio.warnMaxTime) audio.warn(dur, radius);
    this.relay?.([0, x, y, z, radius, dur, color]);
  }

  /** angle: 정면 방향 (sin,cos 규약), arc: 전체 각도(rad) */
  sector(x: number, y: number, z: number, radius: number, angle: number, arc: number, dur: number, color = 0xff3030, follow?: T['follow']) {
    // CircleGeometry는 XY평면에서 +X부터 반시계. x축 -90° 회전 후 로컬 +Y가 월드 -Z가 된다.
    const start = Math.PI / 2 - arc / 2;
    const geo = () => new THREE.CircleGeometry(radius, 24, start, arc);
    const { group, inner } = this.make(geo(), geo(), color);
    group.position.set(x, y + 0.03, z);
    // 로컬 정면(+Y → 월드 -Z)을 angle 방향으로 돌린다. 월드 -Z의 angle은 π.
    group.rotation.y = angle - Math.PI;
    inner.scale.setScalar(0.01);
    this.list.push({ group, inner, time: 0, dur, follow });
    if (!this.mute) audio.warn(dur, radius);
    this.relay?.([1, x, y, z, radius, dur, color, angle, arc]);
  }

  /** 친구 화면: 방장이 보낸 예고를 그대로 그린다 */
  replay(a: number[]) {
    this.mute = true;
    if (a[0] === 0) this.circle(a[1], a[2], a[3], a[4], a[5], a[6]);
    else this.sector(a[1], a[2], a[3], a[4], a[7], a[8], a[5], a[6]);
    this.mute = false;
  }

  update(dt: number) {
    this.list = this.list.filter((t) => {
      t.time += dt;
      const k = Math.min(1, t.time / t.dur);
      t.inner.scale.setScalar(Math.max(0.01, k));
      if (t.follow) {
        const f = t.follow();
        t.group.position.x = f.x; t.group.position.z = f.z;
        if (f.angle !== undefined) t.group.rotation.y = f.angle - Math.PI;
      }
      if (t.time >= t.dur) {
        this.scene.remove(t.group);
        t.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
        return false;
      }
      return true;
    });
  }

  clear() { this.list.forEach((t) => this.scene.remove(t.group)); this.list = []; }
}
