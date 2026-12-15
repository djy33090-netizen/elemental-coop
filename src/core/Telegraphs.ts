import { CONFIG } from '../config';
import * as THREE from 'three';
import { audio } from './Audio';

interface T {
  key: string;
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

  /** 모양(반지름·각도)마다 도형을 한 번만 만들고, 다 쓴 표시는 모아 두었다가 다시 쓴다 (게임 중 new 줄이기) */
  private geos = new Map<string, THREE.BufferGeometry>();
  private pool = new Map<string, { group: THREE.Group; inner: THREE.Mesh }[]>();
  private make(key: string, geo: () => THREE.BufferGeometry, color: number) {
    const free = this.pool.get(key)?.pop();
    if (free) {
      free.group.children.forEach((m) => ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(color));
      free.group.rotation.y = 0;
      this.scene.add(free.group);
      return free;
    }
    let g = this.geos.get(key);
    if (!g) { g = geo(); this.geos.set(key, g); }
    const group = new THREE.Group();
    const outer = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }));
    const inner = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false }));
    outer.rotation.x = inner.rotation.x = -Math.PI / 2;
    group.add(outer, inner);
    this.scene.add(group);
    return { group, inner };
  }
  private release(t: T) {
    this.scene.remove(t.group);
    let l = this.pool.get(t.key);
    if (!l) { l = []; this.pool.set(t.key, l); }
    if (l.length < 24) l.push({ group: t.group, inner: t.inner });
  }

  circle(x: number, y: number, z: number, radius: number, dur: number, color = 0xff3030, follow?: T['follow']) {
    const key = `c${radius.toFixed(2)}`;
    const { group, inner } = this.make(key, () => new THREE.CircleGeometry(radius, 32), color);
    group.position.set(x, y + 0.03, z);
    inner.scale.setScalar(0.01);
    this.list.push({ key, group, inner, time: 0, dur, follow });
    // 아주 긴 표시(아군 궁극기 범위 등)는 경고음 없이
    if (!this.mute && dur <= CONFIG.audio.warnMaxTime) audio.warn(dur, radius);
    this.relay?.([0, x, y, z, radius, dur, color]);
  }

  /** angle: 정면 방향 (sin,cos 규약), arc: 전체 각도(rad) */
  sector(x: number, y: number, z: number, radius: number, angle: number, arc: number, dur: number, color = 0xff3030, follow?: T['follow']) {
    // CircleGeometry는 XY평면에서 +X부터 반시계. x축 -90° 회전 후 로컬 +Y가 월드 -Z가 된다.
    const start = Math.PI / 2 - arc / 2;
    const key = `s${radius.toFixed(2)}/${arc.toFixed(2)}`;
    const { group, inner } = this.make(key, () => new THREE.CircleGeometry(radius, 24, start, arc), color);
    group.position.set(x, y + 0.03, z);
    // 로컬 정면(+Y → 월드 -Z)을 angle 방향으로 돌린다. 월드 -Z의 angle은 π.
    group.rotation.y = angle - Math.PI;
    inner.scale.setScalar(0.01);
    this.list.push({ key, group, inner, time: 0, dur, follow });
    if (!this.mute) audio.warn(dur, radius);
    this.relay?.([1, x, y, z, radius, dur, color, angle, arc]);
  }

  /** 친구 화면: 방장이 보낸 예고를 그대로 그린다 */
  replay(a: number[]) {
    this.mute = true;
    if (a[0] === 0) this.circle(a[1], a[2], a[3], a[4], a[5], a[6]);
    else if (a[0] === 1) this.sector(a[1], a[2], a[3], a[4], a[7], a[8], a[5], a[6]);
    else this.line(a[1], a[2], a[3], a[7], a[4], a[8], a[5], a[6]);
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
        this.release(t);
        return false;
      }
      return true;
    });
  }

  clear() { this.list.forEach((t) => this.release(t)); this.list = []; }

  /** 곧은 줄 예고 (돌진 등): 폭 width, 길이 len */
  line(x: number, y: number, z: number, angle: number, len: number, width: number, dur: number, color = 0xff3030, follow?: T['follow']) {
    const key = `l${len.toFixed(1)}/${width.toFixed(2)}`;
    const { group, inner } = this.make(key, () => new THREE.PlaneGeometry(width, len).translate(0, len / 2, 0), color);
    group.position.set(x, y + 0.03, z);
    group.rotation.y = angle - Math.PI;
    inner.scale.setScalar(0.01);
    this.list.push({ key, group, inner, time: 0, dur, follow });
    if (!this.mute) audio.warn(dur, len * 0.5);
    this.relay?.([2, x, y, z, len, dur, color, angle, width]);
  }
}
