import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, type Box } from '../core/Voxel';
import { createPlayer, charDef, CHARACTERS, type CharacterId } from '../content/characters';
import { Slime } from '../entities/enemies';
import { Principal } from '../entities/Bosses2';
import type { Player } from '../players/Player';
import { josa } from './josa';

/**
 * 🎬 오프닝 애니메이션 (약 30초, 5장면): 역공명이 마을을 덮고 → 이웃이 마물이 되고 →
 * 학교에 새싹반 여섯이 모이고 → 노을 교장이 둘씩 보내고 → 이번 판의 둘이 새벽길로 달려 나간다.
 * 게임 복셀 모델을 그대로 써서 작은 장면 하나에 다 만들어 두고, 카메라만 옮겨 다닌다.
 * 시간·문구는 CONFIG.opening (화면 연출 값). 누르면 건너뛴다.
 */

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** 장면 위치: 마을 · 학교 · 새벽 길 */
const VILLAGE = V(0, 0, 0), SCHOOL = V(60, 0, 0), ROAD = V(120, 0, 0);

interface Shot { t: number; cap: string; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; sky: number; fog: number }

const ease = (k: number) => k * k * (3 - 2 * k);

export class Opening {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  readonly el = document.createElement('div');
  done = false;
  onEnd: () => void = () => {};
  private t = 0;
  private shot = -1;
  private shots: Shot[];
  private cap: HTMLElement;
  private titleEl: HTMLElement;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private sky = new THREE.Color();
  // 1~2장면
  private windows: THREE.MeshBasicMaterial[] = [];
  private winX: number[] = [];
  private winOff: boolean[] = [];
  private look = new THREE.Vector3();
  private skyTo = new THREE.Color();
  private wave: THREE.Mesh;
  private villagers: Player[] = [];
  private slimes: Slime[] = [];
  private turned = false;
  private sparks: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = [];
  // 3~4장면
  private bell: THREE.Object3D;
  private kids: Player[] = [];
  private principal: Principal;
  private bellRung = false;
  // 5장면
  private pair: Player[] = [];
  private dawnSun: THREE.Mesh;
  private glow: THREE.PointLight;

  constructor(parent: HTMLElement, pair: CharacterId[], private touch: boolean) {
    const O = CONFIG.opening;
    const [a, b] = pair.map((k) => charDef(k).name);
    let at = 0;
    const S = (dur: number, cap: string, from: Shot['from'], to: Shot['to'], sky: number, fog: number): Shot => { const s = { t: at, cap, from, to, sky, fog }; at += dur; return s; };
    this.shots = [
      S(O.shots[0], '어느 밤, 원소들이 거꾸로 울리기 시작했다 — <b>역공명</b>.', [V(-6, 9, 16), V(0, 1, 0)], [V(6, 7, 13), V(0, 1, 0)], 0x0a1030, 0x0a1030),
      S(O.shots[1], '역공명에 물든 이웃들은 하나둘 <b>마물</b>이 되었다.', [V(0, 4, 10), V(0, 0.8, 0)], [V(0, 3.2, 8), V(0, 0.8, 0)], 0x1a0a2a, 0x1a0a2a),
      S(O.shots[2], '언덕 위 원소 학교에 남은 건 <b>새싹반 여섯</b>뿐.', [V(60, 6, 18), V(60, 2.5, 0)], [V(60, 4, 12), V(60, 2, 0)], 0x101838, 0x101838),
      S(O.shots[3], '“둘이서라면, 역공명도 너희를 물들이지 못한다.”<small>— 노을 교장</small>', [V(60, 1.2, 9), V(60, 3, 2)], [V(60, 1.6, 7.5), V(60, 3.4, 2)], 0x2a1830, 0x2a1830),
      S(O.shots[4], `${josa(a, '과/와')} ${b}, 둘이서 길을 나선다.`, [V(121.5, 1.6, 9), V(120, 1.2, 0)], [V(120.5, 4, 15), V(120, 1.5, 2)], 0x40284a, 0x60384a),
    ];
    this.total = at + O.titleHold;

    this.scene.background = this.sky.setHex(this.shots[0].sky);
    this.scene.fog = new THREE.Fog(this.shots[0].fog, 14, 40);
    this.hemi = new THREE.HemisphereLight(0x5a6aa0, 0x1a1420, 1.1);
    this.sun = new THREE.DirectionalLight(0xa0b0ff, 1.0);
    this.sun.position.set(-4, 10, 8);
    this.scene.add(this.hemi, this.sun);

    this.buildVillage();
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), new THREE.MeshBasicMaterial({ color: 0xb050ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    this.wave.rotation.x = -Math.PI / 2;
    this.wave.position.set(-12, 0.08, -2);
    this.wave.scale.setScalar(0.01);
    this.scene.add(this.wave);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshBasicMaterial({ color: 0xc070ff }));
      m.visible = false;
      this.scene.add(m);
      this.sparks.push({ m, v: new THREE.Vector3(), life: 0 });
    }

    const school = this.buildSchool();
    this.bell = school;
    this.glow = new THREE.PointLight(0xff9a60, 0, 9, 1.4);
    this.glow.position.set(SCHOOL.x, 3.2, SCHOOL.z + 4.5);
    this.scene.add(this.glow);
    this.principal = new Principal();
    this.principal.group.position.set(SCHOOL.x, 0, SCHOOL.z + 1.2);
    this.principal.group.scale.setScalar(0.85);
    this.scene.add(this.principal.group);
    CHARACTERS.forEach((c, i) => {
      const p = createPlayer(c.id, i % 2);
      p.group.position.set(SCHOOL.x - 5 + i * 2, 0, SCHOOL.z + 6);
      p.group.rotation.y = Math.PI; // 학교 쪽(뒤)을 본다
      this.scene.add(p.group);
      this.kids.push(p);
    });

    this.buildRoad();
    pair.forEach((k, i) => {
      const p = createPlayer(k, i);
      p.group.position.set(ROAD.x + (i ? 0.9 : -0.9), 0, ROAD.z - 2);
      this.scene.add(p.group);
      this.pair.push(p);
    });
    this.dawnSun = new THREE.Mesh(new THREE.CircleGeometry(3, 32), new THREE.MeshBasicMaterial({ color: 0xffc080, fog: false }));
    this.dawnSun.position.set(ROAD.x, -2, ROAD.z - 30);
    this.scene.add(this.dawnSun);

    this.el.className = 'opening';
    this.el.innerHTML = `<div class="op-bar top"></div><div class="op-bar bot"></div>
      <div class="op-cap"></div>
      <div class="op-title"><span class="tf">불</span>과 <span class="ti">얼음</span><small>둘이서라면, 무엇이든</small></div>
      <button class="op-skip">${touch ? '건너뛰기' : '건너뛰기 (Space)'} ▶▶</button>`;
    this.cap = this.el.querySelector('.op-cap')!;
    this.titleEl = this.el.querySelector('.op-title')!;
    this.el.querySelector('.op-skip')!.addEventListener('click', (e) => { e.stopPropagation(); this.finish(); });
    parent.appendChild(this.el);
    this.resize();
  }
  private total: number;

  // ───────────── 무대 만들기 ─────────────
  private box(boxes: Box[], at: THREE.Vector3) {
    const m = part(boxes, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.copy(at);
    this.scene.add(m);
    return m;
  }

  private buildVillage() {
    const ground: Box[] = [[0, -0.25, 0, 34, 0.5, 22, 0x2a4a2a]];
    for (let i = -16; i <= 16; i += 2) ground.push([i, 0.01, 1.5, 1.6, 0.04, 1.6, 0x5a4a38]); // 흙길
    this.box(ground, VILLAGE);
    const xs = [-9, -4.5, 4.5, 9, 13];
    xs.forEach((x, i) => {
      const z = i % 2 ? -4.5 : -3.5, wall = i % 2 ? 0xc8a878 : 0xb89060, roof = i % 2 ? 0x8a3a2a : 0x5a4a8a;
      this.box([
        [0, 1, 0, 3, 2, 2.6, wall], [0, 2.3, 0, 3.4, 0.6, 3, roof], [0, 2.8, 0, 2.4, 0.5, 2.2, roof], [0, 3.15, 0, 1.2, 0.3, 1.4, roof],
        [0.9, 0.6, 1.31, 0.6, 1.2, 0.04, 0x4a3020],
      ], V(x, 0, z));
      // 창문 불빛 (역공명이 지나가면 꺼진다)
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd070 });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.05), mat);
      win.position.set(x - 0.6, 1.25, z + 1.32);
      this.scene.add(win);
      this.windows.push(mat); this.winX.push(x);
    });
    // 나무 몇 그루
    for (const [x, z] of [[-14, -6], [16, -7], [-12, 5], [11, 6]]) this.box([[0, 0.8, 0, 0.5, 1.6, 0.5, 0x5a3a20], [0, 2.1, 0, 2, 1.4, 2, 0x2a6a2a], [0, 3, 0, 1.2, 0.8, 1.2, 0x3a7a3a]], V(x, 0, z));
    // 이웃들: 주민 동물 셋 (토끼·다람쥐·곰 모습을 빌린다)
    (['wind', 'terra', 'warrior'] as CharacterId[]).forEach((k, i) => {
      const p = createPlayer(k, i % 2);
      p.group.position.set(-2 + i * 2, 0, 1.2);
      p.group.scale.setScalar(0.8);
      p.group.rotation.y = 0.3 - i * 0.3;
      this.scene.add(p.group);
      this.villagers.push(p);
      const s = new Slime();
      s.group.position.copy(p.group.position);
      s.group.scale.setScalar(0.01);
      s.mat.emissive.setHex(0x5a1a8a);
      this.scene.add(s.group);
      this.slimes.push(s);
    });
  }

  private buildSchool() {
    const S = SCHOOL;
    const g: Box[] = [[0, -0.25, 2, 30, 0.5, 22, 0x2a3a2a], [0, 0.02, 5, 3, 0.04, 8, 0x8a8478]];
    this.box(g, S);
    this.box([
      [0, 2, -2, 12, 4, 4, 0xd8ccb0], [0, 4.3, -2, 12.6, 0.6, 4.6, 0x3a5a8a], // 본관
      [0, 5.5, -2, 2.4, 2.4, 2.4, 0xd8ccb0], [0, 7, -2, 2.8, 0.6, 2.8, 0x3a5a8a], [0, 7.6, -2, 1.6, 0.6, 1.6, 0x3a5a8a], // 종탑
      [0, 1.2, 0.02, 1.8, 2.4, 0.1, 0x5a3a20], // 문
      [-4, 2.4, 0.02, 1.2, 1, 0.1, 0x2a3048], [4, 2.4, 0.02, 1.2, 1, 0.1, 0x2a3048], [-2, 2.4, 0.02, 1, 1, 0.1, 0x2a3048], [2, 2.4, 0.02, 1, 1, 0.1, 0x2a3048],
    ], S);
    // 종 (흔들린다)
    const bell = new THREE.Group();
    bell.position.set(S.x, 6.4, S.z - 0.75);
    const b = part([[0, -0.4, 0, 0.7, 0.6, 0.7, 0xe0b040], [0, -0.75, 0, 0.9, 0.2, 0.9, 0xc89830], [0, -0.95, 0, 0.16, 0.2, 0.16, 0x6a5020]], new THREE.MeshLambertMaterial({ vertexColors: true }));
    bell.add(b);
    this.scene.add(bell);
    return bell;
  }

  private buildRoad() {
    const R = ROAD;
    const g: Box[] = [[0, -0.25, 8, 30, 0.5, 40, 0x3a5a32]];
    for (let z = -4; z < 28; z += 1.6) g.push([0, 0.01, z, 2.6, 0.04, 1.4, 0x7a6a50]);
    this.box(g, R);
    // 학교 정문
    this.box([[-2.4, 1.6, -1, 0.5, 3.2, 0.5, 0x8a8478], [2.4, 1.6, -1, 0.5, 3.2, 0.5, 0x8a8478], [0, 3.3, -1, 5.4, 0.5, 0.5, 0x3a5a8a]], R);
    for (const [x, z] of [[-6, 4], [6, 8], [-7, 14], [7, 18], [-5, 22]]) this.box([[0, 0.8, 0, 0.5, 1.6, 0.5, 0x5a3a20], [0, 2.1, 0, 2, 1.4, 2, 0x3a6a3a]], V(R.x + x, 0, R.z + z));
  }

  // ───────────── 재생 ─────────────
  resize() {
    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    // 세로가 짧은 폰 가로 화면에서도 장면이 잘리지 않게
    this.camera.fov = this.camera.aspect < 1.2 ? 55 : 40;
    this.camera.updateProjectionMatrix();
  }

  private walk(p: Player, dt: number, speed: number, k = 0.7) {
    p.animT += dt;
    const t = p.animT * speed;
    p.legL.rotation.x = Math.sin(t) * k; p.legR.rotation.x = -Math.sin(t) * k;
    p.armL.rotation.x = -Math.sin(t) * k * 0.5; p.armR.rotation.x = Math.sin(t) * k * 0.5;
    p.body.position.y = Math.abs(Math.sin(t)) * 0.06 * k;
  }
  private idle(p: Player, dt: number, expr: 'normal' | 'happy' | 'hurt' | 'ult' = 'normal') {
    p.animT += dt;
    p.legL.rotation.x = p.legR.rotation.x = 0;
    p.body.position.y = Math.sin(p.animT * 3) * 0.02;
    p.face?.update(dt, expr);
  }

  private burst(at: THREE.Vector3, n: number, color: number) {
    let k = 0;
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      (s.m.material as THREE.MeshBasicMaterial).color.setHex(color);
      s.m.position.set(at.x, at.y + 0.6, at.z); s.m.visible = true;
      s.v.set((Math.random() - 0.5) * 4, 1 + Math.random() * 3, (Math.random() - 0.5) * 4);
      s.life = 0.8 + Math.random() * 0.4;
      if (++k >= n) break;
    }
  }

  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    const t = this.t;
    let i = this.shots.length - 1;
    while (i > 0 && this.shots[i].t > t) i--;
    const sh = this.shots[i], end = this.shots[i + 1]?.t ?? this.total - CONFIG.opening.titleHold;
    const k = ease(Math.min(1, (t - sh.t) / Math.max(0.01, end - sh.t)));
    if (i !== this.shot) {
      this.shot = i;
      this.cap.classList.remove('show'); void this.cap.offsetWidth;
      this.cap.innerHTML = sh.cap;
      this.cap.classList.add('show');
    }
    // 카메라
    const [p0, l0] = sh.from, [p1, l1] = sh.to;
    this.camera.position.lerpVectors(p0, p1, k);
    this.camera.lookAt(this.look.lerpVectors(l0, l1, k));
    // 하늘색: 장면 사이를 부드럽게
    const next = this.shots[i + 1];
    this.sky.setHex(sh.sky).lerp(this.skyTo.setHex(next ? next.sky : sh.sky), Math.max(0, t - (end - 1)));
    (this.scene.fog as THREE.Fog).color.copy(this.sky);

    // 1장면: 보라 파동이 퍼지며 창문 불이 꺼진다
    const s0 = this.shots[0].t, s1 = this.shots[1].t;
    if (t < s1 + 2) {
      const r = Math.max(0.01, (t - s0 - 1) * 6.5);
      this.wave.scale.setScalar(r);
      (this.wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - r / 60);
      this.windows.forEach((m, j) => {
        const d = Math.abs(this.winX[j] - this.wave.position.x);
        if (r > d + 0.5 && !this.winOff[j]) { this.winOff[j] = true; m.color.setHex(0x1a1424); sfx('blade', 0.15); }
      });
    }
    // 1~2장면: 이웃들 걷다가 → 보라 연기 → 마물
    const turnAt = s1 + CONFIG.opening.turnAt;
    this.villagers.forEach((p, j) => {
      if (t < turnAt) { if (t < s1) this.walk(p, dt, 8, 0.5); else this.idle(p, dt, t > s1 + 0.8 ? 'hurt' : 'normal'); p.body.rotation.z = t > s1 + 0.8 ? Math.sin(t * 30 + j) * 0.06 : 0; }
      const s = this.slimes[j];
      if (t >= turnAt + j * 0.25) {
        if (p.group.visible) { p.group.visible = false; this.burst(p.group.position, 12, 0xb050ff); sfx('magic', 0.4); }
        const g = Math.min(1, (t - turnAt - j * 0.25) * 3);
        s.group.scale.setScalar(Math.max(0.01, g * 1.1));
        s.body.position.y = Math.abs(Math.sin(t * 4 + j)) * 0.15;
        s.mat.emissive.setRGB(0.35 + Math.sin(t * 6) * 0.1, 0.1, 0.55);
      }
    });
    if (!this.turned && t >= turnAt) { this.turned = true; sfx('roar', 0.3); }
    // 불꽃 입자
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.v.y -= 4 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.scale.setScalar(Math.max(0.01, s.life));
      if (s.life <= 0) s.m.visible = false;
    }

    // 3장면: 종이 울리고 여섯이 모인다
    const s2 = this.shots[2].t, s3 = this.shots[3].t, s4 = this.shots[4].t;
    this.bell.rotation.z = t > s2 && t < s3 + 1 ? Math.sin((t - s2) * 5) * 0.5 * Math.max(0, 1 - (t - s2) / 6) : 0;
    if (!this.bellRung && t > s2 + 0.2) { this.bellRung = true; sfx('bell', 0.6); }
    this.kids.forEach((p, j) => {
      const arrive = s2 + 0.4 + j * 0.35;
      const z0 = SCHOOL.z + 12, z1 = SCHOOL.z + 4.5;
      if (t < arrive) p.group.position.z = z0;
      else if (t < arrive + 1.6) { p.group.position.z = z0 + (z1 - z0) * ((t - arrive) / 1.6); this.walk(p, dt, 12); }
      else this.idle(p, dt, t > s3 + 2 ? 'happy' : 'normal');
    });
    // 4장면: 교장이 날개를 펴고 내려다본다
    this.principal.group.position.y = t > s3 ? Math.sin(t * 2) * 0.05 : 0;
    this.principal.group.rotation.y = Math.sin(t * 0.7) * 0.08;
    this.principal.body.rotation.x = t > s3 ? -0.08 : 0;
    this.glow.intensity = t > s3 - 0.5 && t < s4 ? Math.min(1, (t - s3 + 0.5) * 1.5) * CONFIG.opening.glow : 0;

    // 5장면: 둘이 새벽길을 달린다, 해가 떠오른다
    if (t >= s4) {
      const k5 = (t - s4) / CONFIG.opening.shots[4];
      this.pair.forEach((p, j) => {
        p.group.position.z = ROAD.z - 2 + (t - s4) * CONFIG.opening.runSpeed;
        p.group.position.x = ROAD.x + (j ? 0.9 : -0.9) + Math.sin(t * 2 + j) * 0.1;
        this.walk(p, dt, 13, 0.9);
        p.face?.update(dt, 'happy');
      });
      this.dawnSun.position.y = -2 + Math.min(1, k5) * 8;
      this.hemi.color.setHex(0xffb890);
      this.sun.color.setHex(0xffc8a0);
    }
    // 마지막: 제목
    const tEnd = this.total - CONFIG.opening.titleHold;
    this.titleEl.classList.toggle('show', t > tEnd - 1.2);
    if (t > tEnd - 0.2) this.cap.classList.remove('show');
    if (t >= this.total) this.finish();
  }

  /** Space·Enter·패드 A로 건너뛰기 (Game이 부른다) */
  skip() { this.finish(); }

  private finish() {
    if (this.done) return;
    this.done = true;
    this.el.classList.add('out');
    setTimeout(() => this.el.remove(), 350);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.onEnd();
  }
}
