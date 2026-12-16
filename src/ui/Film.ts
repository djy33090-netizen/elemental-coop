import * as THREE from 'three';
import { part, type Box } from '../core/Voxel';
import { createPlayer, type CharacterId } from '../content/characters';
import type { Player } from '../players/Player';
import type { Track } from '../core/Audio';

/**
 * 🎬 짧은 애니메이션(오프닝·엔딩)의 공통 틀.
 * 장면(Shot)마다 자막과 카메라 시작·끝 위치가 있고, 카메라가 그 사이를 부드럽게 옮겨 간다.
 * 무대는 한 장면(scene)에 다 만들어 두고 자리만 나눈다. 마지막엔 제목을 띄우고 끝난다.
 * 화면 아무 데나 누르면 건너뛴다 (키보드·패드는 Game이 skip()을 부른다).
 */

export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export interface Shot { t: number; dur: number; cap: string; from: [THREE.Vector3, THREE.Vector3]; to: [THREE.Vector3, THREE.Vector3]; sky: number }
/** [길이, 자막, 카메라 시작 [위치, 보는 곳], 끝 [위치, 보는 곳], 하늘색] */
export type ShotDef = [number, string, [THREE.Vector3, THREE.Vector3], [THREE.Vector3, THREE.Vector3], number];

const ease = (k: number) => k * k * (3 - 2 * k);

export abstract class Film {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 90);
  readonly el = document.createElement('div');
  /** 재생 중 배경음 */
  abstract readonly music: Track;
  done = false;
  onEnd: () => void = () => {};
  protected t = 0;
  protected shots: Shot[] = [];
  protected total = 0;
  protected titleHold = 2.5;
  protected hemi: THREE.HemisphereLight;
  protected sun: THREE.DirectionalLight;
  private shot = -1;
  private cap: HTMLElement;
  private titleEl: HTMLElement;
  private sky = new THREE.Color();
  private skyTo = new THREE.Color();
  private look = new THREE.Vector3();
  private sparks: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; v: THREE.Vector3; life: number; g: number }[] = [];

  constructor(parent: HTMLElement, touch: boolean, titleHtml: string) {
    this.scene.background = this.sky;
    this.scene.fog = new THREE.Fog(0x000000, 14, 44);
    this.hemi = new THREE.HemisphereLight(0x5a6aa0, 0x1a1420, 1.1);
    this.sun = new THREE.DirectionalLight(0xa0b0ff, 1.0);
    this.sun.position.set(-4, 10, 8);
    this.scene.add(this.hemi, this.sun);
    // 반짝이 조각 (미리 만들어 두고 돌려쓴다)
    const geo = new THREE.BoxGeometry(0.09, 0.09, 0.09);
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.scene.add(m);
      this.sparks.push({ m, mat, v: new THREE.Vector3(), life: 0, g: 4 });
    }
    this.el.className = 'opening';
    this.el.innerHTML = `<div class="op-bar top"></div><div class="op-bar bot"></div>
      <div class="op-cap"></div>
      <div class="op-title">${titleHtml}</div>
      <button class="op-skip">${touch ? '건너뛰기' : '건너뛰기 (Space)'} ▶▶</button>`;
    this.cap = this.el.querySelector('.op-cap')!;
    this.titleEl = this.el.querySelector('.op-title')!;
    // 건너뛰기 버튼, 또는 화면 아무 데나 누르기
    this.el.addEventListener('click', () => this.finish());
    parent.appendChild(this.el);
    this.resize();
  }

  /** 장면 목록 정하기 (자식 생성자에서) */
  protected setShots(defs: ShotDef[], titleHold: number) {
    let at = 0;
    this.shots = defs.map(([dur, cap, from, to, sky]) => { const s = { t: at, dur, cap, from, to, sky }; at += dur; return s; });
    this.titleHold = titleHold;
    this.total = at + titleHold;
    this.sky.setHex(this.shots[0].sky);
  }
  /** i번째 장면이 시작하는 시각 */
  protected at(i: number) { return this.shots[i]?.t ?? this.total; }

  // ───────────── 무대 도구 ─────────────
  protected box(boxes: Box[], at: THREE.Vector3) {
    const m = part(boxes, new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.copy(at);
    this.scene.add(m);
    return m;
  }
  protected actor(k: CharacterId, i: number, x: number, z: number, scale = 1) {
    const p = createPlayer(k, i % 2);
    p.group.position.set(x, 0, z);
    p.group.scale.setScalar(scale);
    this.scene.add(p.group);
    return p;
  }
  /** 마을 집 다섯 채 (창문 재질을 돌려준다 — 불 켜기·끄기용) */
  protected houses(at: THREE.Vector3, lit: boolean) {
    this.box([[0, -0.25, 0, 34, 0.5, 22, 0x2a4a2a], ...Array.from({ length: 17 }, (_, i): Box => [-16 + i * 2, 0.01, 1.5, 1.6, 0.04, 1.6, 0x5a4a38])], at);
    const wins: { mat: THREE.MeshBasicMaterial; x: number }[] = [];
    [-9, -4.5, 4.5, 9, 13].forEach((x, i) => {
      const z = i % 2 ? -4.5 : -3.5, wall = i % 2 ? 0xc8a878 : 0xb89060, roof = i % 2 ? 0x8a3a2a : 0x5a4a8a;
      this.box([
        [0, 1, 0, 3, 2, 2.6, wall], [0, 2.3, 0, 3.4, 0.6, 3, roof], [0, 2.8, 0, 2.4, 0.5, 2.2, roof], [0, 3.15, 0, 1.2, 0.3, 1.4, roof],
        [0.9, 0.6, 1.31, 0.6, 1.2, 0.04, 0x4a3020],
      ], V(at.x + x, at.y, at.z + z));
      const mat = new THREE.MeshBasicMaterial({ color: lit ? 0xffd070 : 0x1a1424 });
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.05), mat);
      win.position.set(at.x + x - 0.6, 1.25, at.z + z + 1.32);
      this.scene.add(win);
      wins.push({ mat, x: at.x + x });
    });
    for (const [x, z] of [[-14, -6], [16, -7], [-12, 5], [11, 6]]) this.trees(at.x + x, at.z + z);
    return wins;
  }
  protected trees(x: number, z: number) {
    this.box([[0, 0.8, 0, 0.5, 1.6, 0.5, 0x5a3a20], [0, 2.1, 0, 2, 1.4, 2, 0x2a6a2a], [0, 3, 0, 1.2, 0.8, 1.2, 0x3a7a3a]], V(x, 0, z));
  }
  /** 원소 학교 (종을 돌려준다) */
  protected school(at: THREE.Vector3) {
    this.box([[0, -0.25, 2, 30, 0.5, 22, 0x2a3a2a], [0, 0.02, 5, 3, 0.04, 8, 0x8a8478]], at);
    this.box([
      [0, 2, -2, 12, 4, 4, 0xd8ccb0], [0, 4.3, -2, 12.6, 0.6, 4.6, 0x3a5a8a],
      [0, 5.5, -2, 2.4, 2.4, 2.4, 0xd8ccb0], [0, 7, -2, 2.8, 0.6, 2.8, 0x3a5a8a], [0, 7.6, -2, 1.6, 0.6, 1.6, 0x3a5a8a],
      [0, 1.2, 0.02, 1.8, 2.4, 0.1, 0x5a3a20],
      [-4, 2.4, 0.02, 1.2, 1, 0.1, 0x2a3048], [4, 2.4, 0.02, 1.2, 1, 0.1, 0x2a3048], [-2, 2.4, 0.02, 1, 1, 0.1, 0x2a3048], [2, 2.4, 0.02, 1, 1, 0.1, 0x2a3048],
    ], at);
    const bell = new THREE.Group();
    bell.position.set(at.x, 6.4, at.z - 0.75);
    bell.add(part([[0, -0.4, 0, 0.7, 0.6, 0.7, 0xe0b040], [0, -0.75, 0, 0.9, 0.2, 0.9, 0xc89830], [0, -0.95, 0, 0.16, 0.2, 0.16, 0x6a5020]], new THREE.MeshLambertMaterial({ vertexColors: true })));
    this.scene.add(bell);
    return bell;
  }

  // ───────────── 움직임 도구 ─────────────
  protected walk(p: Player, dt: number, speed: number, k = 0.7) {
    p.animT += dt;
    const t = p.animT * speed;
    p.legL.rotation.x = Math.sin(t) * k; p.legR.rotation.x = -Math.sin(t) * k;
    p.armL.rotation.x = -Math.sin(t) * k * 0.5; p.armR.rotation.x = Math.sin(t) * k * 0.5;
    p.body.position.y = Math.abs(Math.sin(t)) * 0.06 * k;
  }
  protected idle(p: Player, dt: number, expr: 'normal' | 'happy' | 'hurt' | 'ult' = 'normal') {
    p.animT += dt;
    p.legL.rotation.x = p.legR.rotation.x = 0;
    p.body.position.y = Math.sin(p.animT * 3) * 0.02;
    p.face?.update(dt, expr);
  }
  /** 반짝이 터뜨리기. g: 중력 (음수면 위로 떠오른다) */
  protected burst(at: THREE.Vector3, n: number, color: number, g = 4, up = 1) {
    let k = 0;
    for (const s of this.sparks) {
      if (s.life > 0) continue;
      s.mat.color.setHex(color);
      s.m.position.set(at.x, at.y + 0.6, at.z); s.m.visible = true;
      s.v.set((Math.random() - 0.5) * 4, (1 + Math.random() * 3) * up, (Math.random() - 0.5) * 4);
      s.life = 0.8 + Math.random() * 0.5; s.g = g;
      if (++k >= n) break;
    }
  }

  resize() {
    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    // 세로가 짧은 폰 가로 화면에서도 장면이 잘리지 않게
    this.camera.fov = this.camera.aspect < 1.2 ? 55 : 40;
    this.camera.updateProjectionMatrix();
  }

  /** 장면별 움직임 (t: 처음부터 지난 시간) */
  protected abstract animate(t: number, dt: number): void;

  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    const t = this.t;
    let i = this.shots.length - 1;
    while (i > 0 && this.shots[i].t > t) i--;
    const sh = this.shots[i], end = sh.t + sh.dur;
    const k = ease(Math.min(1, (t - sh.t) / Math.max(0.01, sh.dur)));
    if (i !== this.shot) {
      this.shot = i;
      this.cap.classList.remove('show'); void this.cap.offsetWidth;
      this.cap.innerHTML = sh.cap;
      this.cap.classList.add('show');
    }
    const [p0, l0] = sh.from, [p1, l1] = sh.to;
    this.camera.position.lerpVectors(p0, p1, k);
    this.camera.lookAt(this.look.lerpVectors(l0, l1, k));
    // 하늘색: 다음 장면 색으로 마지막 1초 동안 넘어간다
    const next = this.shots[i + 1];
    this.sky.setHex(sh.sky).lerp(this.skyTo.setHex(next ? next.sky : sh.sky), Math.max(0, t - (end - 1)));
    (this.scene.fog as THREE.Fog).color.copy(this.sky);
    this.animate(t, dt);
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.v.y -= s.g * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.scale.setScalar(Math.max(0.01, s.life));
      if (s.life <= 0) s.m.visible = false;
    }
    const tEnd = this.total - this.titleHold;
    this.titleEl.classList.toggle('show', t > tEnd - 1.2);
    if (t > tEnd - 0.2) this.cap.classList.remove('show');
    if (t >= this.total) this.finish();
  }

  skip() { this.finish(); }

  private finish() {
    if (this.done) return;
    this.done = true;
    this.el.classList.add('out');
    setTimeout(() => this.el.remove(), 350);
    this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
    this.onEnd();
  }
}
