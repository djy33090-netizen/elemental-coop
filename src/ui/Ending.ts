import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { charDef, CHARACTERS, type CharacterId } from '../content/characters';
import { Slime } from '../entities/enemies';
import type { Player } from '../players/Player';
import { josa } from './josa';
import { Film, V } from './Film';

/**
 * 🎬 엔딩 애니메이션 (약 30초, 5장면): 공명의 샘이 다시 맑아지고 → 마물이 된 이웃들이 돌아오고 →
 * 콩이가 산들에게 달려가고 → 교문 위에 새 교훈이 걸리고 → 이번 판의 둘이 마을에서 손을 흔든다.
 * 시간은 CONFIG.ending (화면 연출 값).
 */

/** 장면 위치: 샘 · 마을 · 재회 · 학교 */
const SPRING = V(0, 0, 0), VILLAGE = V(40, 0, 0), MEET = V(80, 0, 0), SCHOOL = V(120, 0, 0);

export class Ending extends Film {
  readonly music = 'ending' as const;
  private water: THREE.MeshBasicMaterial;
  private jet: THREE.Mesh;
  private wins: { mat: THREE.MeshBasicMaterial; x: number }[];
  private winOn: boolean[] = [];
  private slimes: Slime[] = [];
  private villagers: Player[] = [];
  private sandeul: Player;
  private kong: Player;
  private kids: Player[] = [];
  private sign: THREE.Mesh;
  private pair: Player[] = [];
  private sparkT = 0;
  private flags: Record<string, boolean> = {};

  private duru: Player | null = null;
  private trueEnd: boolean;
  constructor(parent: HTMLElement, pair: CharacterId[], touch: boolean, trueEnd = false) {
    super(parent, touch, trueEnd ? '<span class="tf">불</span>과 <span class="ti">얼음</span><small>진짜 끝 — 우물 밑에서 무언가가 깨어났다</small>' : '<span class="tf">불</span>과 <span class="ti">얼음</span><small>끝 — 함께해 줘서 고마워</small>');
    this.trueEnd = trueEnd;
    const E = CONFIG.ending;
    const [a, b] = pair.map((k) => charDef(k).name);
    this.setShots([
      [E.shots[0], '문이 닫히고, <b>공명의 샘</b>이 다시 맑게 흐르기 시작했다.', [V(-5, 5, 9), V(0, 1, 0)], [V(3, 3.5, 7), V(0, 1.4, 0)], 0x2a1a40],
      [E.shots[1], '마물이 되었던 이웃들이 하나둘 <b>원래 모습</b>으로 돌아왔다.', [V(40, 4, 11), V(40, 0.8, 0)], [V(40, 3, 8.5), V(40, 0.8, 0)], 0x4a5a90],
      [E.shots[2], '“…언니?”<br>그날 마을에 처음으로 불이 하나 더 켜졌다.', [V(80.4, 1.9, 7), V(79.6, 0.8, 0.5)], [V(80.5, 1.3, 4.4), V(80.5, 0.7, 0.5)], 0x7a9ad0],
      [E.shots[3], '교문 위에 새 교훈이 걸렸다. <b>“혼자 쥐지 말 것.”</b>', [V(120, 2, 14), V(120, 2, 0)], [V(120, 3.2, 9), V(120, 3.4, 0)], 0x8ac0f0],
      [E.shots[4], `${josa(a, '과/와')} ${b}. 둘이서 시작한 길이, 모두의 길이 되었다.`, [V(40, 1.6, 9), V(40, 1, 3)], [V(40, 7, 17), V(40, 1.5, 0)], 0xf0a070],
      ...(trueEnd ? [[E.trueShot, '모두가 돌아온 날, 기상탑의 <b>두루 할아버지</b>가 눈을 떴다.', [V(160, 2, 8), V(160, 0.6, 0)], [V(160, 1.6, 5), V(160, 1, 0)], 0xffe0b0] as Parameters<Film['setShots']>[0][number]] : []),
    ], E.titleHold);
    // 🌅 진엔딩 6장면: 누워 있던 두루(회색 두루미 대신 회색 토끼 모양)가 일어난다
    if (trueEnd) {
      const D = V(160, 0, 0);
      this.box([[0, -0.25, 0, 14, 0.5, 10, 0x6a7a8a], [0, 0.2, 0, 2.4, 0.4, 1.2, 0x8a6a4a]], D);
      const d = this.actor('wind', 0, D.x, D.z, 1);
      d.body.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (m?.color) m.color.lerp(new THREE.Color(0xb0b0b8), 0.7); });
      d.group.position.y = 0.45;
      d.body.rotation.z = Math.PI / 2;
      this.duru = d;
    }

    // 1장면: 공명의 샘 (탁한 보라 → 맑은 하늘색)
    this.box([[0, -0.25, 0, 24, 0.5, 20, 0x3a4a3a], [0, 0.3, 0, 5, 0.6, 5, 0x8a8478], [0, 0.9, 0, 1.2, 1.2, 1.2, 0x9a948a], [0, 1.6, 0, 2, 0.3, 2, 0x8a8478]], SPRING);
    for (const [x, z] of [[-7, -4], [7, -5], [-8, 4], [8, 3]]) this.trees(SPRING.x + x, SPRING.z + z);
    this.water = new THREE.MeshBasicMaterial({ color: 0x4a1a6a });
    const pool = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 4.2), this.water);
    pool.position.set(SPRING.x, 0.62, SPRING.z);
    this.jet = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1, 0.35), this.water);
    this.jet.position.set(SPRING.x, 2, SPRING.z);
    this.jet.scale.y = 0.01;
    this.scene.add(pool, this.jet);

    // 2장면 · 5장면: 마을 (창문이 꺼진 채로 시작해서 하나씩 켜진다)
    this.wins = this.houses(VILLAGE, false);
    (['terra', 'warrior', 'nova'] as CharacterId[]).forEach((k, i) => {
      const x = VILLAGE.x - 3 + i * 3;
      const s = new Slime();
      s.group.position.set(x, 0, VILLAGE.z + 1.5);
      s.mat.emissive.setHex(0x5a1a8a);
      this.scene.add(s.group);
      this.slimes.push(s);
      const p = this.actor(k, i, x, VILLAGE.z + 1.5, 0.8);
      p.group.visible = false;
      this.villagers.push(p);
    });

    // 3장면: 산들 & 콩이 (작은 하얀 토끼)
    this.box([[0, -0.25, 0, 20, 0.5, 14, 0x3a6a3a], [0, 0.01, 0, 2, 0.04, 10, 0x8a7a60]], MEET);
    this.trees(MEET.x - 4, MEET.z - 3); this.trees(MEET.x + 4.5, MEET.z - 4);
    this.sandeul = this.actor('wind', 0, MEET.x + 1, MEET.z + 0.5);
    this.sandeul.group.rotation.y = -Math.PI / 2;
    this.kong = this.actor('wind', 1, MEET.x - 4, MEET.z + 0.5, 0.55);
    this.kong.group.rotation.y = Math.PI / 2;
    this.kong.body.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined; if (m?.color) m.color.lerp(new THREE.Color(0xffffff), 0.6); });

    // 4장면: 낮의 학교 · 새 교훈 · 회색 깃털 · 여섯
    this.school(SCHOOL);
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 96;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#5a3a20'; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#f4e4c0'; g.fillRect(8, 8, 496, 80);
    g.fillStyle = '#4a2a10'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('혼자 쥐지 말 것', 256, 50);
    const tex = new THREE.CanvasTexture(cv);
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: tex }));
    this.sign.position.set(SCHOOL.x, 3.5, SCHOOL.z + 0.12);
    this.sign.scale.setScalar(0.01);
    this.scene.add(this.sign);
    // 교장실 창턱의 회색 깃털 + 벤치
    this.box([[0, 0, 0, 0.12, 0.05, 0.5, 0x9a9a9a], [0, 0.04, -0.12, 0.08, 0.05, 0.25, 0xc0c0c0]], V(SCHOOL.x - 4, 1.88, SCHOOL.z + 0.2));
    this.box([[0, 0.45, 0, 2.4, 0.15, 0.6, 0x8a5a30], [-1, 0.2, 0, 0.15, 0.4, 0.5, 0x5a3a20], [1, 0.2, 0, 0.15, 0.4, 0.5, 0x5a3a20]], V(SCHOOL.x + 4, 0, SCHOOL.z + 2));
    CHARACTERS.forEach((c, i) => this.kids.push(this.actor(c.id, i, SCHOOL.x - 5 + i * 2, SCHOOL.z + 4.5)));

    // 5장면: 이번 판의 둘 (마을 앞)
    pair.forEach((k, i) => { const p = this.actor(k, i, VILLAGE.x + (i ? 0.9 : -0.9), VILLAGE.z + 4); p.group.visible = false; this.pair.push(p); });
  }

  /** 한 번만 일어나는 일 */
  private once(key: string) { if (this.flags[key]) return false; return (this.flags[key] = true); }

  protected animate(t: number, dt: number) {
    const s1 = this.at(1), s2 = this.at(2), s3 = this.at(3), s4 = this.at(4);
    // 장면마다 빛이 밝아진다 (밤 → 아침 → 낮 → 노을)
    const light = t < s1 ? 0.8 + (t / s1) * 0.4 : t < s4 ? 1.5 : 1.3;
    this.hemi.intensity = light;
    this.hemi.color.setHex(t < s1 ? 0x7a7ab0 : t < s4 ? 0xd8e4ff : 0xffc8a0);
    this.sun.color.setHex(t < s1 ? 0xb0c0ff : t < s4 ? 0xfff4e0 : 0xffb080);

    // 1장면: 샘물이 맑아지고 물줄기가 솟고, 하늘색 반짝이가 떠오른다
    if (t < s1 + 0.5) {
      const k = Math.min(1, Math.max(0, (t - 1) / 2.5));
      this.water.color.setHex(0x4a1a6a).lerp(new THREE.Color(0x60e0ff), k);
      this.jet.scale.y = Math.max(0.01, k * 1.6 + Math.sin(t * 9) * 0.05 * k);
      this.jet.position.y = 1.75 + this.jet.scale.y / 2;
      if (k > 0 && this.once('clear')) sfx('frostLeap', 0.4);
      this.sparkT -= dt;
      if (k > 0.3 && this.sparkT <= 0) { this.sparkT = 0.12; this.burst(V(SPRING.x, 1.6, SPRING.z), 3, 0x90f0ff, -1.5, 0.4); }
    }

    // 2장면: 마물이 금빛 속에서 이웃으로 돌아오고, 창문 불이 하나씩 켜진다
    this.slimes.forEach((s, j) => {
      const back = s1 + 1.2 + j * 0.7;
      const p = this.villagers[j];
      if (t < back) { s.body.position.y = Math.abs(Math.sin(t * 4 + j)) * 0.15; return; }
      if (s.group.visible) { s.group.visible = false; p.group.visible = true; this.burst(p.group.position, 14, 0xffd060); sfx('levelUp', 0.35); }
      if (t < s2) this.idle(p, dt, 'happy');
    });
    this.wins.forEach((w, j) => {
      if (!this.winOn[j] && t > s1 + 1.5 + j * 0.5) { this.winOn[j] = true; w.mat.color.setHex(0xffd070); sfx('ui', 0.15); }
    });

    // 3장면: 콩이가 달려와 산들에게 안긴다
    if (t >= s2 && t < s3 + 0.5) {
      const run = Math.min(1, (t - s2 - 0.6) / 1.6);
      if (run < 1) {
        this.kong.group.position.x = MEET.x - 4 + Math.max(0, run) * 4.25;
        if (run > 0) this.walk(this.kong, dt, 16, 0.9);
        this.idle(this.sandeul, dt, t > s2 + 0.4 ? 'happy' : 'normal');
      } else {
        if (this.once('hug')) sfx('magic', 0.3);
        const b = Math.abs(Math.sin((t - s2) * 5)) * 0.08;
        this.kong.group.position.y = b;
        this.sandeul.armL.rotation.x = this.sandeul.armR.rotation.x = -1.1;
        this.idle(this.kong, dt, 'happy');
        this.idle(this.sandeul, dt, 'happy');
        this.sparkT -= dt;
        if (this.sparkT <= 0) { this.sparkT = 0.25; this.burst(V(MEET.x + 0.5, 1.2, MEET.z + 0.5), 2, 0xff80b0, -1, 0.3); }
      }
      this.kong.face?.update(dt, 'happy');
    }

    // 4장면: 교훈 판이 걸리고, 여섯이 깡충깡충
    if (t >= s3) {
      const k = Math.min(1, (t - s3 - 0.8) * 2);
      this.sign.scale.setScalar(Math.max(0.01, k < 1 ? k * (1.15 - 0.15 * k) : 1));
      if (k > 0 && this.once('sign')) { sfx('bell', 0.5); this.burst(this.sign.position, 12, 0xffe080, 3); }
      if (t < s4) this.kids.forEach((p, j) => {
        p.group.position.y = Math.max(0, Math.sin(t * 6 + j * 1.1)) * 0.3;
        this.idle(p, dt, 'happy');
      });
    }

    // 5장면: 노을 아래에서 둘이 손을 흔든다
    if (t >= s4) {
      this.pair.forEach((p, j) => {
        p.group.visible = true;
        this.idle(p, dt, 'happy');
        p.armR.rotation.x = -2.6;
        p.armR.rotation.z = Math.sin(t * 8 + j) * 0.4;
        p.group.rotation.y = (j ? -1 : 1) * 0.15;
      });
      this.villagers.forEach((p) => this.idle(p, dt, 'happy'));
      if (this.once('wave')) sfx('levelUp', 0.3);
    }

    // 6장면 (진엔딩): 두루가 천천히 일어나 날개(팔)를 편다
    if (this.trueEnd && this.duru) {
      const s5 = this.at(5);
      if (t >= s5) {
        const k = Math.min(1, Math.max(0, (t - s5 - 1) / 1.5));
        this.duru.body.rotation.z = (1 - k) * Math.PI / 2;
        this.duru.group.position.y = 0.45 * (1 - k) + 0.4 * k;
        if (k >= 1) { this.duru.armL.rotation.z = -1.2; this.duru.armR.rotation.z = 1.2; this.idle(this.duru, dt, 'happy'); }
        if (k > 0 && this.once('duru')) sfx('revive', 0.6);
        if (k >= 1 && this.once('duru2')) { this.burst(V(160, 1.5, 0), 20, 0xfff0c0, 3); sfx('bell', 0.6); }
      }
    }
  }
}
