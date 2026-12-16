import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { charDef, CHARACTERS, type CharacterId } from '../content/characters';
import { Slime } from '../entities/enemies';
import { Principal } from '../entities/Bosses2';
import type { Player } from '../players/Player';
import { josa } from './josa';
import { Film, V } from './Film';

/**
 * 🎬 오프닝 애니메이션 (약 30초, 5장면): 역공명이 마을을 덮고 → 이웃이 마물이 되고 →
 * 학교에 새싹반 여섯이 모이고 → 노을 교장이 둘씩 보내고 → 이번 판의 둘이 새벽길로 달려 나간다.
 * 시간은 CONFIG.opening (화면 연출 값).
 */

/** 장면 위치: 마을 · 학교 · 새벽 길 */
const VILLAGE = V(0, 0, 0), SCHOOL = V(60, 0, 0), ROAD = V(120, 0, 0);

export class Opening extends Film {
  readonly music = 'prologue' as const;
  private wins: { mat: THREE.MeshBasicMaterial; x: number }[];
  private winOff: boolean[] = [];
  private wave: THREE.Mesh;
  private villagers: Player[] = [];
  private slimes: Slime[] = [];
  private turned = false;
  private bell: THREE.Object3D;
  private kids: Player[] = [];
  private principal: Principal;
  private glow: THREE.PointLight;
  private bellRung = false;
  private pair: Player[] = [];
  private dawnSun: THREE.Mesh;

  constructor(parent: HTMLElement, pair: CharacterId[], touch: boolean) {
    super(parent, touch, '<span class="tf">불</span>과 <span class="ti">얼음</span><small>둘이서라면, 무엇이든</small>');
    const O = CONFIG.opening;
    const [a, b] = pair.map((k) => charDef(k).name);
    this.setShots([
      [O.shots[0], '어느 밤, 원소들이 거꾸로 울리기 시작했다 — <b>역공명</b>.', [V(-6, 9, 16), V(0, 1, 0)], [V(6, 7, 13), V(0, 1, 0)], 0x0a1030],
      [O.shots[1], '역공명에 물든 이웃들은 하나둘 <b>마물</b>이 되었다.', [V(0, 4, 10), V(0, 0.8, 0)], [V(0, 3.2, 8), V(0, 0.8, 0)], 0x1a0a2a],
      [O.shots[2], '언덕 위 원소 학교에 남은 건 <b>새싹반 여섯</b>뿐.', [V(60, 6, 18), V(60, 2.5, 0)], [V(60, 4, 12), V(60, 2, 0)], 0x101838],
      [O.shots[3], '“둘이서라면, 역공명도 너희를 물들이지 못한다.”<small>— 노을 교장</small>', [V(60, 1.2, 9), V(60, 3, 2)], [V(60, 1.6, 7.5), V(60, 3.4, 2)], 0x2a1830],
      [O.shots[4], `${josa(a, '과/와')} ${b}, 둘이서 길을 나선다.`, [V(121.5, 1.6, 9), V(120, 1.2, 0)], [V(120.5, 4, 15), V(120, 1.5, 2)], 0x40284a],
    ], O.titleHold);

    // 1~2장면: 마을 · 보라 파동 · 이웃들
    this.wins = this.houses(VILLAGE, true);
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xb050ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    this.wave.rotation.x = -Math.PI / 2;
    this.wave.position.set(-12, 0.08, -2);
    this.wave.scale.setScalar(0.01);
    this.scene.add(this.wave);
    (['wind', 'terra', 'warrior'] as CharacterId[]).forEach((k, i) => {
      const p = this.actor(k, i, -2 + i * 2, 1.2, 0.8);
      p.group.rotation.y = 0.3 - i * 0.3;
      this.villagers.push(p);
      const s = new Slime();
      s.group.position.copy(p.group.position);
      s.group.scale.setScalar(0.01);
      s.mat.emissive.setHex(0x5a1a8a);
      this.scene.add(s.group);
      this.slimes.push(s);
    });

    // 3~4장면: 학교 · 여섯 · 교장
    this.bell = this.school(SCHOOL);
    this.glow = new THREE.PointLight(0xff9a60, 0, 9, 1.4);
    this.glow.position.set(SCHOOL.x, 3.2, SCHOOL.z + 4.5);
    this.scene.add(this.glow);
    this.principal = new Principal();
    this.principal.group.position.set(SCHOOL.x, 0, SCHOOL.z + 1.2);
    this.principal.group.scale.setScalar(0.85);
    this.scene.add(this.principal.group);
    CHARACTERS.forEach((c, i) => {
      const p = this.actor(c.id, i, SCHOOL.x - 5 + i * 2, SCHOOL.z + 12);
      p.group.rotation.y = Math.PI; // 학교 쪽(뒤)을 본다
      this.kids.push(p);
    });

    // 5장면: 새벽 길 · 이번 판의 둘
    const g: [number, number, number, number, number, number, number][] = [[0, -0.25, 8, 30, 0.5, 40, 0x3a5a32]];
    for (let z = -4; z < 28; z += 1.6) g.push([0, 0.01, z, 2.6, 0.04, 1.4, 0x7a6a50]);
    this.box(g, ROAD);
    this.box([[-2.4, 1.6, -1, 0.5, 3.2, 0.5, 0x8a8478], [2.4, 1.6, -1, 0.5, 3.2, 0.5, 0x8a8478], [0, 3.3, -1, 5.4, 0.5, 0.5, 0x3a5a8a]], ROAD);
    for (const [x, z] of [[-6, 4], [6, 8], [-7, 14], [7, 18], [-5, 22]]) this.trees(ROAD.x + x, ROAD.z + z);
    pair.forEach((k, i) => this.pair.push(this.actor(k, i, ROAD.x + (i ? 0.9 : -0.9), ROAD.z - 2)));
    this.dawnSun = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: 0xffc080, fog: false }));
    this.dawnSun.position.set(ROAD.x, -2, ROAD.z - 30);
    this.scene.add(this.dawnSun);
  }

  protected animate(t: number, dt: number) {
    const O = CONFIG.opening;
    const s1 = this.at(1), s2 = this.at(2), s3 = this.at(3), s4 = this.at(4);
    // 1장면: 보라 파동이 퍼지며 창문 불이 꺼진다
    if (t < s1 + 2) {
      const r = Math.max(0.01, (t - 1) * 6.5);
      this.wave.scale.setScalar(r);
      (this.wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - r / 60);
      this.wins.forEach((w, j) => {
        if (r > Math.abs(w.x - this.wave.position.x) + 0.5 && !this.winOff[j]) { this.winOff[j] = true; w.mat.color.setHex(0x1a1424); sfx('blade', 0.15); }
      });
    }
    // 1~2장면: 이웃들이 걷다가 → 떨다가 → 보라 연기 속에 마물로
    const turnAt = s1 + O.turnAt;
    this.villagers.forEach((p, j) => {
      if (t < turnAt) {
        if (t < s1) this.walk(p, dt, 8, 0.5); else this.idle(p, dt, t > s1 + 0.8 ? 'hurt' : 'normal');
        p.body.rotation.z = t > s1 + 0.8 ? Math.sin(t * 30 + j) * 0.06 : 0;
      }
      const s = this.slimes[j];
      if (t >= turnAt + j * 0.25) {
        if (p.group.visible) { p.group.visible = false; this.burst(p.group.position, 12, 0xb050ff); sfx('magic', 0.4); }
        s.group.scale.setScalar(Math.max(0.01, Math.min(1, (t - turnAt - j * 0.25) * 3) * 1.1));
        s.body.position.y = Math.abs(Math.sin(t * 4 + j)) * 0.15;
        s.mat.emissive.setRGB(0.35 + Math.sin(t * 6) * 0.1, 0.1, 0.55);
      }
    });
    if (!this.turned && t >= turnAt) { this.turned = true; sfx('roar', 0.3); }

    // 3장면: 종이 울리고 여섯이 모인다
    this.bell.rotation.z = t > s2 && t < s3 + 1 ? Math.sin((t - s2) * 5) * 0.5 * Math.max(0, 1 - (t - s2) / 6) : 0;
    if (!this.bellRung && t > s2 + 0.2) { this.bellRung = true; sfx('bell', 0.6); }
    this.kids.forEach((p, j) => {
      const arrive = s2 + 0.4 + j * 0.35, z0 = SCHOOL.z + 12, z1 = SCHOOL.z + 4.5;
      if (t < arrive) p.group.position.z = z0;
      else if (t < arrive + 1.6) { p.group.position.z = z0 + (z1 - z0) * ((t - arrive) / 1.6); this.walk(p, dt, 12); }
      else this.idle(p, dt, t > s3 + 2 ? 'happy' : 'normal');
    });
    // 4장면: 노을빛 속 교장
    this.principal.group.position.y = t > s3 ? Math.sin(t * 2) * 0.05 : 0;
    this.principal.group.rotation.y = Math.sin(t * 0.7) * 0.08;
    this.principal.body.rotation.x = t > s3 ? -0.08 : 0;
    this.glow.intensity = t > s3 - 0.5 && t < s4 ? Math.min(1, (t - s3 + 0.5) * 1.5) * O.glow : 0;

    // 5장면: 둘이 새벽길을 달린다, 해가 떠오른다
    if (t >= s4) {
      this.pair.forEach((p, j) => {
        p.group.position.z = ROAD.z - 2 + (t - s4) * O.runSpeed;
        p.group.position.x = ROAD.x + (j ? 0.9 : -0.9) + Math.sin(t * 2 + j) * 0.1;
        this.walk(p, dt, 13, 0.9);
        p.face?.update(dt, 'happy');
      });
      this.dawnSun.position.y = -2 + Math.min(1, (t - s4) / O.shots[4]) * 8;
      this.hemi.color.setHex(0xffb890);
      this.sun.color.setHex(0xffc8a0);
    }
  }
}
