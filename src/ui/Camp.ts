import { regionOf } from '../dungeon/Generator';
import { pairCardHtml } from './PairCard';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { createPlayer, charDef, type CharacterId } from '../content/characters';
import { campLines, fillCamp, REL_NAME, type CampLine } from '../content/story/camp';
import { boxesGeometry, type Box } from '../core/Voxel';
import type { Player } from '../players/Player';
import { josa } from './josa';
import { sfx } from '../core/Audio';

/** 대사 사이 간격(초) — 화면 연출 값 */
const LINE_TIME = 2.6;

/**
 * 층 사이 야영: 모닥불 앞에 둘이 앉아 잠깐 쉰다.
 * 관계가 깊을수록 가까이 앉고, 단계마다 다른 대화를 나눈다. '출발'을 누르면 다음 층으로.
 * 던전과 따로 그리는 작은 장면 (자기 카메라·조명).
 */
export class Camp {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  readonly el = document.createElement('div');
  private fire = new THREE.Group();
  private light: THREE.PointLight;
  private sparks: THREE.Mesh[] = [];
  private actors: Player[] = [];
  private bubbles: HTMLElement[] = [];
  private lines: CampLine[];
  private li = -1;
  private lt = 0.6;
  private t = 0;
  done = false;
  onLeave: () => void = () => {};

  /** 출발을 누르면 먼저 지역 지도를 보여 준다 (한 번 더 누르면 출발) */
  private mapHtml = '';
  mapShown = false;
  onMap: () => void = () => {};

  constructor(parent: HTMLElement, kinds: CharacterId[], lv: number, nextFloor: number, control: boolean, touch: boolean, mapHtml = '') {
    this.mapHtml = mapHtml;
    this.scene.background = new THREE.Color(0x070a14);
    this.scene.fog = new THREE.Fog(0x070a14, 9, 22);
    this.scene.add(new THREE.HemisphereLight(0x3a4a80, 0x1a1008, 0.9));
    this.light = new THREE.PointLight(0xff8a3a, 30, 14, 1.6);
    this.light.position.set(0, 1.0, 0);
    this.scene.add(this.light);
    // 은은한 달빛 (카메라 쪽에서) — 얼굴이 너무 어둡지 않게
    const moon = new THREE.DirectionalLight(0x8aa0ff, 0.9);
    moon.position.set(2, 6, 8);
    this.scene.add(moon);
    this.build();
    // 둘이 앉는 자리: 불을 가운데 두고, 관계가 깊을수록 각도 차이가 작다
    const gap = (CONFIG.story.campSeat[lv] ?? 90) * (Math.PI / 180);
    const R = CONFIG.story.campRadius;
    kinds.forEach((k, i) => {
      // 불 건너편(카메라 반대쪽)에 앉아 카메라를 향한다
      const a = -Math.PI * 0.5 + (i ? -1 : 1) * gap / 2;
      const p = createPlayer(k, i);
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      p.group.position.set(x, 0, z);
      p.group.rotation.y = Math.atan2(-x, -z); // 불을 본다
      // 앉은 자세: 다리를 앞으로, 몸을 통나무 높이로
      p.legL.rotation.x = p.legR.rotation.x = -Math.PI / 2;
      p.body.position.y = -0.12;
      this.scene.add(p.group);
      this.actors.push(p);
      this.log(x * 1.02, z * 1.02, a);
    });
    // 화면 글자
    const [a, b] = kinds.map((k) => charDef(k));
    this.lines = campLines(kinds[0], kinds[1], lv).map(([s, t]) => [s, fillCamp(t, a.name, b.name)] as CampLine);
    const hearts = '♥'.repeat(lv) + '♡'.repeat(3 - lv);
    this.el.className = 'camp';
    this.el.innerHTML = `
      <div class="camp-top">
        <div class="camp-title">🔥 야영 — ${josa(regionOf(nextFloor).name, '을/를')} 앞두고</div>
        <div class="camp-rel">${a.name} & ${b.name} · 관계 <b>${REL_NAME[lv]}</b> <span class="hearts">${hearts}</span></div>
        <div class="camp-sub">${josa(a.name, '과/와')} ${b.name}, 모닥불 곁에서 숨을 고른다 · 체력 회복</div>
      </div>
      <div class="camp-bot">${pairCardHtml(kinds)}${control ? `<button class="camp-go">출발 ▶ <small>${touch ? '' : 'Space'}</small></button>` : '<div class="camp-wait">방장이 출발하면 함께 간다</div>'}</div>`;
    this.bubbles = kinds.map(() => { const d = document.createElement('div'); d.className = 'camp-bubble'; this.el.append(d); return d; });
    if (control) this.el.querySelector('.camp-go')!.addEventListener('click', (e) => { e.stopPropagation(); this.leave(); });
    parent.appendChild(this.el);
    this.resize();
    sfx('ignite', 0.5);
  }

  /** 바닥·돌 둘레·장작·불꽃 */
  private build() {
    const ground: Box[] = [];
    for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) {
      if (x * x + z * z > 34) continue;
      const k = ((x * 7 + z * 13) & 3) / 30;
      const near = x * x + z * z < 3;
      ground.push([x, -0.25, z, 1, 0.5, 1, near ? 0x4a3a2a : new THREE.Color(0.2 + k, 0.32 + k, 0.16).getHex()]);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      ground.push([Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55, 0.22, 0.16, 0.22, i % 2 ? 0x6a6a72 : 0x55555e]);
    }
    ground.push([0, 0.08, 0, 0.7, 0.1, 0.14, 0x5a3a1e], [0, 0.12, 0, 0.14, 0.1, 0.7, 0x4a3018]);
    const m = new THREE.Mesh(boxesGeometry(ground), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.scene.add(m);
    const flame: Box[] = [
      [0, 0.3, 0, 0.36, 0.3, 0.36, 0xff6a20], [0, 0.55, 0, 0.24, 0.26, 0.24, 0xffa030], [0, 0.76, 0, 0.12, 0.2, 0.12, 0xffe080],
    ];
    this.fire.add(new THREE.Mesh(boxesGeometry(flame), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) })));
    this.scene.add(this.fire);
    const sm = new THREE.MeshBasicMaterial({ color: 0xffb040 });
    const sg = new THREE.BoxGeometry(0.06, 0.06, 0.06);
    for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(sg, sm); s.position.y = Math.random() * 2; this.sparks.push(s); this.scene.add(s); }
  }

  /** 앉을 통나무 */
  private log(x: number, z: number, a: number) {
    const g = new THREE.Mesh(boxesGeometry([[0, 0.12, 0, 0.9, 0.24, 0.3, 0x6a4424]]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    g.position.set(x, 0, z);
    g.rotation.y = -a;
    this.scene.add(g);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    // 세로가 짧은 화면(가로 폰)은 조금 멀리서, 위쪽 글자와 겹치지 않게 장면을 아래로
    const wide = this.camera.aspect > 1.9;
    this.camera.fov = 38;
    this.camera.position.set(0, wide ? 3.0 : 3.2, wide ? 7.6 : 6.2);
    this.camera.lookAt(0, wide ? 1.45 : 0.7, -0.6);
    this.camera.updateProjectionMatrix();
  }

  next() { this.lt = 0; }

  /** 지역 지도 펼치기 (친구 화면은 방장이 펼칠 때 같이) */
  showMap() {
    if (this.mapShown || !this.mapHtml) return;
    this.mapShown = true;
    const box = document.createElement('div');
    box.className = 'camp-map';
    box.innerHTML = `<div class="cm-title">🗺️ 지역 지도</div>${this.mapHtml}`;
    this.el.querySelector('.camp-bot')?.before(box);
    this.el.classList.add('map-on');
    const go = this.el.querySelector('.camp-go');
    if (go) go.innerHTML = go.innerHTML.replace('출발', '들어가기');
    sfx('ui');
    this.onMap();
  }

  /** ↩️ 되돌리기 단추 (마지막에 고른 갈래를 반대쪽으로). 누르면 cb, 단추는 사라진다 */
  addUndo(label: string, cb: () => string | null) {
    const b = document.createElement('button');
    b.className = 'camp-undo';
    b.innerHTML = label;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      const msg = cb();
      this.el.querySelectorAll('.camp-undo').forEach((x) => x.remove());
      if (msg) this.note(msg);
    });
    this.el.querySelector('.camp-bot')?.prepend(b);
  }
  /** 🔄 캐릭터 바꾸기 단추: 누르면 고를 수 있는 캐릭터가 펼쳐진다 */
  addSwap<K extends string = CharacterId>(label: string, opts: { id: K; icon: string; name: string }[], cb: (k: K) => void) {
    const wrap = document.createElement('div');
    wrap.className = 'camp-swap';
    wrap.innerHTML = `<button class="camp-undo swap-open">${label}</button><div class="swap-list">${opts.map((o) => `<button class="swap-pick" data-k="${o.id}">${o.icon} ${o.name}</button>`).join('')}</div>`;
    wrap.querySelector('.swap-open')!.addEventListener('click', (e) => { e.stopPropagation(); wrap.classList.toggle('open'); sfx('ui'); });
    wrap.querySelectorAll<HTMLElement>('.swap-pick').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); cb(b.dataset.k as K); }));
    this.el.querySelector('.camp-bot')?.prepend(wrap);
  }
  /** 아래 줄에 버튼 하나 (🌠 미니게임 등) */
  addButton(label: string, cb: () => void) {
    const b = document.createElement('button');
    b.className = 'camp-undo camp-extra';
    b.innerHTML = label;
    b.addEventListener('click', (e) => { e.stopPropagation(); cb(); });
    this.el.querySelector('.camp-bot')?.prepend(b);
    return b;
  }
  clearUndo() { this.el.querySelectorAll('.camp-undo').forEach((x) => x.remove()); }

  /** 잠깐 띄우는 안내 줄 */
  note(text: string) {
    const d = document.createElement('div');
    d.className = 'camp-note';
    d.textContent = text;
    this.el.querySelector('.camp-top')?.append(d);
    sfx('learn');
  }

  leave() {
    if (this.done) return;
    if (this.mapHtml && !this.mapShown) { this.showMap(); return; }
    this.done = true;
    sfx('portal', 0.6);
    this.el.classList.add('out');
    setTimeout(() => this.el.remove(), 300);
    this.onLeave();
  }

  /** 다른 곳에서 닫을 때 (처음으로 등) */
  dispose() {
    this.done = true;
    this.el.remove();
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }

  update(dt: number) {
    this.t += dt;
    // 불꽃 일렁임·불티
    const f = 1 + Math.sin(this.t * 13) * 0.06 + Math.sin(this.t * 7.3) * 0.05;
    this.fire.scale.set(f, 1 + Math.sin(this.t * 9) * 0.1, f);
    this.light.intensity = 26 + Math.sin(this.t * 11) * 3 + Math.sin(this.t * 4.1) * 3;
    for (const [i, s] of this.sparks.entries()) {
      s.position.y += dt * (0.8 + (i % 3) * 0.3);
      s.position.x = Math.sin(this.t * 2 + i) * 0.2;
      s.position.z = Math.cos(this.t * 1.7 + i * 2) * 0.2;
      if (s.position.y > 2.6) s.position.y = 0.4;
    }
    // 숨 쉬듯 살짝
    this.actors.forEach((p, i) => { p.body.position.y = -0.12 + Math.sin(this.t * 2 + i) * 0.01; });
    // 대화
    this.lt -= dt;
    if (this.lt <= 0 && this.li < this.lines.length) {
      this.li++;
      this.lt = LINE_TIME;
      this.bubbles.forEach((b) => b.classList.remove('on'));
      const l = this.lines[this.li];
      if (l) { const b = this.bubbles[l[0]]; b.textContent = l[1]; b.classList.add('on'); }
    }
    // 말풍선 위치: 머리 위
    const v = new THREE.Vector3();
    this.actors.forEach((p, i) => {
      v.set(p.group.position.x, 1.6, p.group.position.z).project(this.camera);
      this.bubbles[i].style.transform = `translate(-50%, -100%) translate(${(v.x * 0.5 + 0.5) * window.innerWidth}px, ${(-v.y * 0.5 + 0.5) * window.innerHeight}px)`;
    });
  }
}
