// 부술 수 있는 것들: 잔해(구조) · 역공명 기둥(시간 제한). 적처럼 맞지만 움직이거나 공격하지 않는다
import * as THREE from 'three';
import { CONFIG } from '../config';
import { Enemy } from '../entities/Enemy';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

export class Rubble extends Enemy {
  readonly kind = 'rubble' as const;
  constructor() {
    super(CONFIG.war.rubbleHp);
    this.prop = true;
    this.heavy = true;
    this.speed = 0;
    this.radius = 0.5;
    this.height = 0.9;
    this.color = 0x8a7a6a;
    this.mat.color.set(0x8a7a6a);
    const m = this.mat;
    for (const [x, y, z, s] of [[0, 0.25, 0, 0.6], [0.25, 0.55, 0.1, 0.4], [-0.2, 0.5, -0.15, 0.35], [0.05, 0.8, -0.05, 0.25]] as const) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m);
      b.position.set(x, y, z); b.rotation.set(x * 2, z * 3, y);
      b.castShadow = true;
      this.body.add(b);
    }
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.16), new THREE.MeshLambertMaterial({ color: 0x7a5030 }));
    plank.position.set(0, 0.6, 0.2); plank.rotation.z = 0.4;
    this.body.add(plank);
  }
  protected think(_dt: number, _w: World, _t: Player) {}
  protected animate() {}
}

/** 역공명 기둥: charge가 1이 되면 터진다 (War가 시간을 센다) */
export class Pillar extends Enemy {
  readonly kind = 'pillar' as const;
  charge = 0;
  private core: THREE.Mesh;
  constructor() {
    super(CONFIG.war.pillarHp);
    this.prop = true;
    this.heavy = true;
    this.speed = 0;
    this.radius = 0.55;
    this.height = 2.6;
    this.color = 0x8a40c0;
    this.mat.color.set(0x40304a);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.9), this.mat);
    base.position.y = 0.2;
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 0.5), this.mat);
    col.position.y = 1.4;
    this.core = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), new THREE.MeshBasicMaterial({ color: 0xc060ff }));
    this.core.position.y = 0.45;
    this.body.add(base, col, this.core);
  }
  netFlag() { return super.netFlag() | (Math.round(this.charge * 15) & 15); }
  setNetFlag(n: number) { super.setNetFlag(n); this.charge = (n & 15) / 15; }
  protected think(_dt: number, _w: World, _t: Player) {}
  protected animate() {
    // 차오르는 검보라 빛
    const k = Math.max(0.05, this.charge);
    this.core.scale.y = k * 20;
    this.core.position.y = 0.4 + k * 1.0;
    (this.core.material as THREE.MeshBasicMaterial).color.setHSL(0.78, 0.9, 0.4 + Math.sin(this.animT * (4 + k * 10)) * 0.15 + k * 0.2);
  }
}
