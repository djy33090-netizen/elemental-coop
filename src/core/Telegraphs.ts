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
    audio.warn(dur, radius);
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
    audio.warn(dur, radius);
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
