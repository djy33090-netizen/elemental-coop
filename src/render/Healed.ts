// 💚 치유 연출: 마물을 쓰러뜨리면 뿔이 깨지고, 원래 모습의 작은 동물이 웅크렸다가 도망친다.
// 보스는 원래 주민으로 돌아와 잠깐 서 있다가 빛 속으로 사라진다. 미리 만든 동물을 돌려 쓴다 (게임 중 new 없음).
import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Particles } from '../core/Particles';

const SOFT = new THREE.Color(0xfff6ea);

interface Critter { g: THREE.Group; mat: THREE.MeshLambertMaterial; t: number; life: number; vx: number; vz: number; big: boolean; y0: number }

const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
};

export class Healed {
  private list: Critter[] = [];
  private next = 0;

  constructor(private scene: THREE.Scene, private particles: Particles) {
    const C = CONFIG.healed;
    for (let i = 0; i < C.pool; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true });
      const g = new THREE.Group();
      // 몸 · 머리 · 귀 두 개 · 꼬리 (어떤 동물인지는 색으로만)
      g.add(box(0.34, 0.24, 0.46, mat, 0, 0.17, 0), box(0.26, 0.24, 0.24, mat, 0, 0.36, 0.22), box(0.07, 0.16, 0.05, mat, -0.08, 0.54, 0.2), box(0.07, 0.16, 0.05, mat, 0.08, 0.54, 0.2), box(0.1, 0.1, 0.1, mat, 0, 0.22, -0.26));
      const eye = new THREE.MeshBasicMaterial({ color: 0x1a1420 });
      g.add(box(0.04, 0.05, 0.02, eye, -0.06, 0.4, 0.345), box(0.04, 0.05, 0.02, eye, 0.06, 0.4, 0.345));
      g.visible = false;
      scene.add(g);
      this.list.push({ g, mat, t: 0, life: 0, vx: 0, vz: 0, big: false, y0: 0 });
    }
  }

  /** 쓰러진 자리에서 치유: color = 원래 동물 색, big = 보스(주민으로 돌아옴) */
  spawn(x: number, y: number, z: number, color: number, big = false, angle?: number) {
    const C = CONFIG.healed;
    const c = this.list[this.next++ % this.list.length];
    if (!c.g.parent) this.scene.add(c.g);
    // 원래 색을 밝고 부드럽게 (마물의 검은 기운이 빠진 모습)
    c.mat.color.set(color).lerp(SOFT, 0.45);
    c.mat.opacity = 1;
    c.t = 0; c.big = big; c.y0 = y;
    c.life = big ? C.bossTime : C.crouch + C.run;
    const a = angle ?? Math.random() * Math.PI * 2;
    c.vx = Math.sin(a) * C.speed; c.vz = Math.cos(a) * C.speed;
    c.g.position.set(x, y, z);
    c.g.rotation.set(0, a, 0);
    c.g.scale.setScalar(big ? C.bossScale : 1);
    c.g.visible = true;
    // 뿔이 깨지는 조각 + 맑은 빛
    this.particles.burst(x, y + (big ? 2.2 : 0.9), z, 0x3a2050, big ? 30 : 8, big ? 5 : 3, 0.12, 0.5, 6);
    this.particles.burst(x, y + 0.5, z, 0xc8ffd8, big ? 40 : 10, big ? 3 : 1.6, 0.1, big ? 1.2 : 0.6, -1.5);
  }

  update(dt: number) {
    const C = CONFIG.healed;
    for (const c of this.list) {
      if (!c.g.visible) continue;
      c.t += dt;
      if (c.t >= c.life) { c.g.visible = false; continue; }
      if (c.big) {
        // 주민: 천천히 숨 쉬다가 마지막에 빛으로 흐려진다
        c.g.scale.y = C.bossScale * (1 + Math.sin(c.t * 2) * 0.03);
        c.mat.opacity = Math.min(1, (c.life - c.t) / 1.2);
        if (Math.random() < dt * 8) this.particles.burst(c.g.position.x, c.y0 + 1.5, c.g.position.z, 0xfff2b0, 1, 1.5, 0.08, 0.8, -1.2);
        continue;
      }
      if (c.t < C.crouch) {
        // 웅크림: 납작하게 떨기
        c.g.scale.set(1.08, 0.72 + Math.sin(c.t * 40) * 0.03, 1.08);
        continue;
      }
      // 도망: 깡충깡충 뛰며 멀어지고 흐려진다
      const k = c.t - C.crouch;
      c.g.scale.set(1, 1, 1);
      c.g.position.x += c.vx * dt; c.g.position.z += c.vz * dt;
      c.g.position.y = c.y0 + Math.abs(Math.sin(k * 14)) * 0.25;
      c.mat.opacity = Math.max(0, 1 - k / C.run);
    }
  }

  clear() { for (const c of this.list) c.g.visible = false; }
}
