import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { Enemy, type AiDuty } from './Enemy';
import { FloorBoss } from './Bosses';
import type { World, DamageOpts, EnemySpawn } from '../core/World';
import type { Player } from '../players/Player';
import type { Element } from '../status/Status';

// 🧩 10단계 새 보스들. 모두 둘이 역할을 나누는 협동 기믹이 하나씩 있다 (1인 모드는 AI 동료가 aiDuty로 맡는다).

const BC = CONFIG.bosses;
const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const EL_COLOR: Record<Element, number> = { fire: 0xff6a20, ice: 0x7ad8ff, lightning: 0xd0a0ff, earth: 0xc8a060, wind: 0x80ffc0, water: 0x4aa8ff, none: 0xf0e8d0 };
const EL_NAME: Record<Element, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '대지', wind: '바람', water: '물', none: '강타' };
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/* ───────────── 둘을 동시에 부숴야 하는 기둥 (덩굴 둥지 · 거울) ───────────── */

interface PostOwner { postDown(p: Post, w: World): void }

/** 둥지·거울: 맞으면 부서진다. 둘을 window초 안에 모두 부숴야 보스가 드러난다 */
export class Post extends Enemy {
  readonly kind: 'nest' | 'bmirror';
  private glowM: THREE.Mesh;
  constructor(kind: 'nest' | 'bmirror', public owner: PostOwner | null, hp: number) {
    super(hp);
    this.kind = kind;
    this.prop = true;
    this.optional = true;
    this.heavy = true;
    this.speed = 0;
    this.radius = 0.6;
    if (kind === 'nest') {
      this.height = 1.4;
      this.color = 0x5a8a30;
      this.body.add(part([
        [0, 0.5, 0, 1.1, 0.9, 1.1, 0x3a5a20], [0, 1.0, 0, 0.8, 0.5, 0.8, 0x4a7a28],
        [-0.55, 0.7, 0.1, 0.2, 0.08, 0.08, 0x8a6a40], [0.5, 0.5, -0.2, 0.2, 0.08, 0.08, 0x8a6a40], [0.1, 1.2, 0.45, 0.08, 0.08, 0.2, 0x8a6a40],
      ], this.mat));
      this.glowM = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), glowMat(0xff60a0, 2));
      this.glowM.position.y = 0.8;
    } else {
      this.height = 2.4;
      this.color = 0xd8a0ff;
      this.body.add(part([[0, 0.15, 0, 0.9, 0.3, 0.5, 0x4a2a6a], [0, 1.3, 0, 0.9, 1.9, 0.14, 0x6a4a8a]], this.mat));
      this.glowM = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.7, 0.05), glowMat(0xf0c8ff, 1.3));
      this.glowM.position.set(0, 1.3, 0.09);
    }
    this.body.add(this.glowM);
  }
  onDeath(w: World) { this.owner?.postDown(this, w); }
  protected think() { /* 가만히 */ }
  protected animate() {
    if (this.kind === 'nest') this.glowM.scale.setScalar(1 + Math.sin(this.animT * 4) * 0.15);
    else this.glowM.rotation.y = Math.sin(this.animT * 1.5) * 0.3;
  }
}

/** 기둥 한 쌍의 규칙: 하나만 부수면 window초 뒤 다시 자란다. 둘 다 → exposed초 노출 → regrow초 뒤 다시 */
class PostPair {
  posts: Post[] = [];
  private openT = 0;
  exposedT = 0;
  private regrowT = 0;
  constructor(private kind: 'nest' | 'bmirror', private hp: number, private dist: number, private window: number, private exposed: number, private regrow: number) {}
  spawn(w: World, owner: FloorBoss & PostOwner) {
    const r = w.dungeon?.rooms[owner.room];
    const cx = r ? r.cx : owner.x, cz = r ? r.cz : owner.z;
    this.posts = [];
    for (const sx of [-1, 1]) {
      const s = w.findSolidNear(cx + sx * this.dist, cz + 1);
      const p = new Post(this.kind, owner, Math.round(this.hp * (1 + (w.floor - 1) * CONFIG.scaling.hpPerFloor * 0.5)));
      w.addEnemy(p, s.x, s.z, owner.room);
      p.hp = p.maxHp = this.hp;
      p.spawnT = 0.3;
      this.posts.push(p);
    }
  }
  /** 하나가 부서졌다 */
  down(w: World, owner: FloorBoss & PostOwner, label: string): boolean {
    if (this.posts.every((p) => p.dead)) {
      this.exposedT = this.exposed;
      this.openT = 0;
      w.ui.floatText(`${label} 모두 부서졌다 — 지금!`, owner.x, owner.y + owner.height + 0.9, owner.z, 'weak');
      sfx('hornBreak', 1);
      w.shake(0.6);
      return true;
    }
    if (this.openT <= 0) {
      this.openT = this.window;
      w.ui.floatText(`${this.window}초 안에 나머지 하나도!`, owner.x, owner.y + owner.height + 0.9, owner.z, 'fail');
    }
    return false;
  }
  tick(dt: number, w: World, owner: FloorBoss & PostOwner, label: string) {
    if (this.openT > 0) {
      this.openT -= dt;
      if (this.openT <= 0 && this.posts.some((p) => !p.dead)) {
        // 늦었다: 부서진 쪽이 다시 자란다
        this.regrowDead(w, owner);
        w.ui.floatText(`${label}이 다시 자랐다! 동시에!`, owner.x, owner.y + owner.height + 0.9, owner.z, 'fail');
      }
    }
    if (this.exposedT > 0) {
      this.exposedT -= dt;
      if (this.exposedT <= 0) this.regrowT = this.regrow;
    } else if (this.regrowT > 0) {
      this.regrowT -= dt;
      if (this.regrowT <= 0) { this.regrowDead(w, owner); sfx('magic', 0.6); }
    }
  }
  private regrowDead(w: World, owner: FloorBoss & PostOwner) {
    this.posts = this.posts.map((p) => {
      if (!p.dead) return p;
      const n = new Post(this.kind, owner, this.hp);
      w.addEnemy(n, p.x, p.z, owner.room);
      n.hp = n.maxHp = this.hp;
      n.spawnT = 0.4;
      w.particles.burst(p.x, 0.8, p.z, n.color, 20, 3, 0.14, 0.6, 2);
      return n;
    });
  }
  /** AI: 짝에게서 먼 쪽을 맡는다 */
  duty(me: Player, lead: Player): Post | null {
    if (this.exposedT > 0) return null;
    const alive = this.posts.filter((p) => !p.dead);
    if (!alive.length) return null;
    return alive.sort((a, b) => b.dist(lead) - a.dist(lead))[0];
  }
  killAll(w: World) { for (const p of this.posts) if (!p.dead) w.killEnemy(p); this.posts = []; }
}

/* ───────────── 토끼굴 마을: 가시덩굴 어미 (보름) ───────────── */

export class ThornMother extends FloorBoss implements PostOwner {
  readonly kind = 'thorn' as const;
  name = '가시덩굴 어미';
  css = 'thorn';
  private C = BC.thorn;
  private pair = new PostPair('nest', BC.thorn.nestHp, BC.thorn.nestDist, BC.thorn.window, BC.thorn.exposed, BC.thorn.regrow);
  private vines: THREE.Object3D[] = [];
  private cage: THREE.Mesh;
  private whipA = 0;
  constructor() {
    super(BC.thorn.hp);
    this.speed = this.C.speed;
    this.color = 0x7ac040;
    this.resist = { fire: 1.3, ice: 1, lightning: 1, earth: 0.8, wind: 1, water: 1, none: 1 };
    const leaf = 0x3a6a24, bark = 0x5a3a20, pink = 0xf0a0c0, white = 0xf8f0f0;
    this.body.add(part([
      [0, 0.6, 0, 1.6, 1.2, 1.4, bark], [0, 1.5, 0, 1.4, 0.8, 1.2, leaf],
      [0, 2.15, 0.1, 0.9, 0.7, 0.8, white], [-0.25, 2.75, 0.05, 0.18, 0.6, 0.12, white], [0.25, 2.75, 0.05, 0.18, 0.6, 0.12, white],
      [-0.2, 2.2, 0.51, 0.12, 0.12, 0.02, 0xff3060], [0.2, 2.2, 0.51, 0.12, 0.12, 0.02, 0xff3060],
      [0, 1.95, 0.51, 0.3, 0.1, 0.02, pink], [-0.7, 1.9, 0.3, 0.3, 0.3, 0.3, pink], [0.75, 1.7, -0.2, 0.3, 0.3, 0.3, pink],
    ], this.mat));
    for (const sx of [-1, 1]) {
      const v = pivotPart(sx * 0.85, 1.4, 0, [[sx * 0.2, 0, 0.6, 0.22, 0.22, 1.4, leaf], [sx * 0.2, 0.12, 1.2, 0.08, 0.2, 0.08, 0xd0c080]], this.mat);
      this.vines.push(v);
      this.body.add(v);
    }
    // 가시덩굴 갑옷 (둥지가 살아 있으면 감싼다)
    this.cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshBasicMaterial({ color: 0x5a8a30, wireframe: true, transparent: true, opacity: 0.7 }));
    this.cage.position.y = 1.4;
    this.body.add(this.cage);
  }
  setup(x: number, z: number, w: World, room: number) { super.setup(x, z, w, room); this.pair.spawn(w, this); }
  postDown(_p: Post, w: World) { if (this.pair.down(w, this, '덩굴 둥지')) { this.stun = 2; } }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number, o?: DamageOpts) {
    const g = super.guard(w, el, amount, reacted, fx, fz, o);
    return g <= 0 ? g : g * (this.pair.exposedT > 0 ? this.C.exposedMult : this.C.armorMult);
  }
  aiDuty(me: Player, lead: Player): AiDuty | null {
    const p = this.pair.duty(me, lead);
    return p ? this.dutyHit(me, p) : this.dutyHit(me);
  }
  onDeath(w: World) { this.pair.killAll(w); }
  protected tick(dt: number, w: World) { this.pair.tick(dt, w, this, '덩굴 둥지'); }
  protected onEnrage(w: World) {
    w.ui.banner('가시덩굴 어미 격노! — 가시가 사방에서 솟는다', 4);
    for (let i = 0; i < this.C.summon; i++) { const s = this.spotInRoom(w, 3); if (s) w.spawnEnemy(i % 2 ? 'mole' : 'slime', s.x, s.z, this.room); }
  }
  protected choose(w: World, t: Player) {
    const r = Math.random(), C = this.C;
    if (r < 0.4) {
      // 덩굴 채찍: 표적 쪽으로 곧은 줄 (격노하면 셋)
      this.whipA = Math.atan2(t.x - this.x, t.z - this.z);
      this.start('whip', C.whip.wind);
      for (const da of this.enraged ? [-0.5, 0, 0.5] : [0]) w.telegraphs.line(this.x, 0, this.z, this.whipA + da, C.whip.length, C.whip.width, C.whip.wind, 0x80d040);
      sfx('roar', 0.3);
    } else if (r < 0.7) {
      this.start('wait', 0.7);
      sfx('magic', 0.5);
      this.rain(w, C.rain + (this.enraged ? 3 : 0), C.rainRadius, C.rainDamage, 'earth', 0x90c050);
    } else {
      // 뿌리: 서 있는 자리 밑에서 뿌리가 솟는다 (계속 움직이게)
      this.start('wait', C.roots.wind + 0.4);
      for (const p of w.players) {
        if (!p.alive()) continue;
        const x = p.x, z = p.z;
        w.telegraphs.circle(x, 0, z, C.roots.radius, C.roots.wind, 0xa0e060);
        w.later(C.roots.wind, () => { if (!this.dead) this.groundHit(w, x, z, C.roots.radius, C.roots.damage, 'earth', 0x80c040); });
      }
    }
  }
  protected runAct(_dt: number, w: World) {
    if (this.act === 'whip') {
      if (this.actT <= 0) {
        const C = this.C.whip;
        for (const da of this.enraged ? [-0.5, 0, 0.5] : [0]) {
          const a = this.whipA + da;
          for (const p of w.players) {
            if (!p.alive()) continue;
            const px = p.x - this.x, pz = p.z - this.z, along = px * Math.sin(a) + pz * Math.cos(a), side = Math.abs(px * Math.cos(a) - pz * Math.sin(a));
            if (along > 0 && along < C.length && side < C.width / 2 + p.radius) w.damagePlayer(p, C.damage * this.dmgMul, this.x, this.z);
          }
          w.particles.burst(this.x + Math.sin(a) * 4, 0.5, this.z + Math.cos(a) * 4, 0x80d040, 16, 4, 0.12, 0.5, 2);
        }
        sfx('swing', 0.8);
        w.shake(0.3);
        this.finish();
      }
    } else if (this.actT <= 0) this.finish();
  }
  protected extraFlag() { return this.pair.exposedT > 0 ? 8 : 0; }
  setNetFlag(n: number) { super.setNetFlag(n); this.pair.exposedT = n & 8 ? 1 : 0; }
  protected animate() {
    this.cage.visible = this.pair.exposedT <= 0;
    this.cage.rotation.y = this.animT * 0.4;
    this.vines.forEach((v, i) => { v.rotation.y = (i ? -1 : 1) * (this.act === 'whip' ? 0.9 : Math.sin(this.animT * 2 + i) * 0.3); });
  }
}

/* ───────────── 오아시스 대상촌: 모래 벌레 여왕 (해바라기) ───────────── */

export class SandQueen extends FloorBoss {
  readonly kind = 'sandqueen' as const;
  name = '모래 벌레 여왕';
  css = 'sand';
  private C = BC.sandqueen;
  /** 🎯 미끼: 이 사람 발밑으로 솟는다 */
  bait = 0;
  private spot = { x: 0, z: 0 };
  private phase: 'under' | 'warn' | 'up' | 'stuck' = 'under';
  private phT = 2;
  private markT = 0;
  private segs: THREE.Mesh[] = [];
  constructor() {
    super(BC.sandqueen.hp);
    this.speed = this.C.speed;
    this.color = 0xe0b060;
    this.radius = 1.0;
    this.height = 2.6;
    this.resist = { fire: 1, ice: 1.2, lightning: 0.8, earth: 0.5, wind: 1.2, water: 1, none: 1 };
    const sand = 0xd0a050, dark = 0x8a6030, pink = 0xff9070;
    this.body.add(part([
      [0, 1.2, 0, 1.3, 2.4, 1.3, sand], [0, 2.3, 0.2, 1.4, 0.9, 1.2, sand],
      [0, 2.3, 0.82, 1.0, 0.6, 0.06, pink], [-0.35, 2.7, 0.7, 0.14, 0.14, 0.04, 0x201008], [0.35, 2.7, 0.7, 0.14, 0.14, 0.04, 0x201008],
      [0, 3.0, 0, 1.6, 0.12, 0.3, 0xffd040], [0, 3.0, 0, 0.3, 0.12, 1.6, 0xffd040],
    ], this.mat));
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.42), new THREE.MeshLambertMaterial({ color: dark }));
      m.position.y = 0.5 + i * 0.55;
      this.segs.push(m);
      this.body.add(m);
    }
    this.hidden = true;
    this.group.visible = false;
    this.dmgTaken = 0;
  }
  private baitP(w: World) {
    const live = w.players.filter((p) => p.alive());
    return live.length ? (w.players[this.bait]?.alive() ? w.players[this.bait] : live[0]) : null;
  }
  protected onEnrage(w: World) {
    w.ui.banner('모래 벌레 여왕 격노! — 모래 잠복꾼이 몰려온다', 4);
    for (let i = 0; i < this.C.summon; i++) { const s = this.spotInRoom(w, 3); if (s) w.spawnEnemy('lurker', s.x, s.z, this.room); }
  }
  protected choose() { /* think가 직접 돌린다 */ }
  protected runAct() { /* think가 직접 돌린다 */ }
  protected think(dt: number, w: World) {
    const C = this.C;
    const bp = this.baitP(w);
    if (!bp) return;
    this.phT -= dt;
    this.markT -= dt;
    if (this.markT <= 0 && this.phase !== 'stuck') { this.markT = 1.1; w.ui.floatText('🎯 미끼', bp.x, bp.y + 2.2, bp.z, 'small'); }
    if (this.phase === 'under') {
      this.moveToward(bp.x, bp.z, this.speed, dt, w);
      if (Math.random() < dt * 16) w.particles.burst(this.x, 0.15, this.z, 0xd0a050, 2, 2, 0.14, 0.5, 3);
      if (this.phT <= 0) {
        this.phase = 'warn'; this.phT = C.warn;
        const s = w.findSolidNear(bp.x, bp.z);
        this.spot = { x: s.x, z: s.z };
        w.telegraphs.circle(s.x, 0, s.z, C.radius, C.warn, 0xffb040);
        sfx('quake', 0.6);
      }
    } else if (this.phase === 'warn') {
      if (Math.random() < dt * 24) w.particles.burst(this.spot.x + (Math.random() - 0.5) * 2, 0.2, this.spot.z + (Math.random() - 0.5) * 2, 0xd0a050, 2, 3, 0.15, 0.4, 4);
      if (this.phT <= 0) {
        this.x = this.spot.x; this.z = this.spot.z;
        this.y = w.grid.topHeight(Math.round(this.x), Math.round(this.z));
        this.hidden = false; this.group.visible = true; this.dmgTaken = 1;
        let caught = false;
        for (const p of w.players) if (p.alive() && this.dist(p) < C.radius + p.radius) { w.damagePlayer(p, C.damage * this.dmgMul, this.x, this.z); p.knock(p.x - this.x, p.z - this.z, 6); if (p === bp) caught = true; }
        w.particles.burst(this.x, 0.5, this.z, 0xd0a050, 60, 6, 0.2, 0.8, 6);
        w.shake(0.7);
        sfx('roar', 0.7);
        if (caught) { this.phase = 'up'; this.phT = C.hitDive; }
        else {
          // 미끼가 피했다 → 모래 밖으로 끌려 나와 버둥거린다
          this.phase = 'stuck'; this.phT = C.exposed;
          this.dmgTaken = C.exposedMult;
          w.ui.floatText('끌려 나왔다! 지금 때려라', this.x, this.y + this.height + 0.8, this.z, 'weak');
        }
      }
    } else if (this.phase === 'stuck' || this.phase === 'up') {
      const t = this.target;
      if (t) this.faceTo(t.x, t.z);
      if (this.phase === 'stuck' && this.phT < 1.0 && this.phT + dt >= 1.0) {
        // 다시 들어가기 직전 모래 침 뱉기
        const n = C.spit + (this.enraged ? 4 : 0);
        for (let i = 0; i < n; i++) w.projectiles.spawn('orb', this.x, this.z, this.facing + (i - (n - 1) / 2) * 0.25, C.spitSpeed, 12, C.spitDamage * this.dmgMul, 'enemy', { element: 'earth' });
        sfx('rock', 0.6);
      }
      if (this.phT <= 0) {
        this.phase = 'under';
        this.phT = C.huntTime * (this.enraged ? 0.7 : 1);
        this.hidden = true; this.group.visible = false; this.dmgTaken = 0;
        w.particles.burst(this.x, 0.3, this.z, 0xd0a050, 40, 4, 0.2, 0.7, 4);
        sfx('burrow', 0.8);
        // 미끼를 바꾼다 (둘이 번갈아)
        this.bait = (this.bait + 1) % Math.max(1, w.players.length);
      }
    }
  }
  aiDuty(me: Player, _lead: Player, w: World): AiDuty | null {
    const bp = this.baitP(w);
    if (this.phase === 'stuck') return this.dutyHit(me);
    if (this.phase === 'warn') {
      if (bp === me) {
        // 미끼: 원 밖으로 달아난다
        const d = me.dist(this.spot) || 1;
        return { x: this.spot.x + ((me.x - this.spot.x) / d) * (this.C.radius + 2.5), z: this.spot.z + ((me.z - this.spot.z) / d) * (this.C.radius + 2.5), near: 0.6 };
      }
      // 짝이 미끼: 솟을 자리 가까이 (원 밖)에서 기다린다
      const d = me.dist(this.spot) || 1;
      const keep = me.def.ai.melee ? this.C.radius + 0.8 : 5;
      return { x: this.spot.x + ((me.x - this.spot.x) / d) * keep, z: this.spot.z + ((me.z - this.spot.z) / d) * keep, near: 0.8 };
    }
    if (this.phase === 'under' && bp === me) {
      // 미끼가 되었다: 보스에게서 조금 떨어져 움직인다
      const d = me.dist(this) || 1;
      return { x: me.x + ((me.x - this.x) / d) * 3, z: me.z + ((me.z - this.z) / d) * 3, near: 0.5 };
    }
    return null;
  }
  protected extraFlag() { return (this.phase === 'stuck' ? 8 : 0) | ((this.bait & 1) << 4); }
  setNetFlag(n: number) { super.setNetFlag(n); this.phase = n & 8 ? 'stuck' : this.hidden ? 'under' : 'up'; this.bait = (n >> 4) & 1; }
  protected animate() {
    const st = this.phase === 'stuck';
    this.body.rotation.z = st ? Math.sin(this.animT * 10) * 0.15 : 0;
    this.segs.forEach((m, i) => { m.position.x = Math.sin(this.animT * 4 + i) * 0.08; });
  }
}

/* ───────────── 수정 세공 골목: 수정 거울 군주 (찬란) ───────────── */

export class MirrorLord extends FloorBoss implements PostOwner {
  readonly kind = 'mirrorlord' as const;
  name = '수정 거울 군주';
  css = 'crystal';
  private C = BC.mirrorlord;
  private pair = new PostPair('bmirror', BC.mirrorlord.mirrorHp, BC.mirrorlord.mirrorDist, BC.mirrorlord.window, BC.mirrorlord.exposed, BC.mirrorlord.regrow);
  private reflectT = 0;
  private prisms: THREE.Mesh[] = [];
  private beamA: number[] = [];
  constructor() {
    super(BC.mirrorlord.hp);
    this.speed = this.C.speed;
    this.color = 0xe0b0ff;
    this.floats = true;
    const cry = 0xc8a0f0, dark = 0x4a2a6a, white = 0xf8f0ff;
    this.body.add(part([
      [0, 0.9, 0, 1.0, 1.4, 0.8, dark], [0, 1.9, 0, 0.8, 0.8, 0.7, cry],
      [-0.2, 1.95, 0.36, 0.14, 0.1, 0.02, white], [0.2, 1.95, 0.36, 0.14, 0.1, 0.02, white],
      [0, 2.5, 0, 0.3, 0.6, 0.3, cry], [-0.35, 2.4, 0, 0.2, 0.4, 0.2, cry], [0.35, 2.4, 0, 0.2, 0.4, 0.2, cry],
      [-0.7, 1.2, 0, 0.3, 1.0, 0.3, cry], [0.7, 1.2, 0, 0.3, 1.0, 0.3, cry],
    ], this.mat));
    const pm = glowMat(0xf0c8ff, 1.8);
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.25), pm); this.prisms.push(m); this.body.add(m); }
  }
  setup(x: number, z: number, w: World, room: number) { super.setup(x, z, w, room); this.pair.spawn(w, this); }
  postDown(_p: Post, w: World) { if (this.pair.down(w, this, '거울')) this.stun = 1.5; }
  /** 거울이 남아 있으면 공격을 되쏜다 */
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number, o?: DamageOpts) {
    const g = super.guard(w, el, amount, reacted, fx, fz, o);
    if (g <= 0) return g;
    if (this.pair.exposedT > 0) return g * this.C.exposedMult;
    if (this.reflectT <= 0 && Math.hypot(fx - this.x, fz - this.z) > 0.1) {
      this.reflectT = this.C.reflectCd;
      w.projectiles.spawn('orb', this.x, this.z, Math.atan2(fx - this.x, fz - this.z), 9, 13, this.C.shardDamage * this.dmgMul, 'enemy', el === 'none' ? {} : { element: el });
      sfx('reflect', 0.7);
      w.ui.floatText('반사! 거울 둘을 동시에', this.x, this.y + this.height + 0.6, this.z, 'fail');
    }
    return g * this.C.reflectMult;
  }
  aiDuty(me: Player, lead: Player): AiDuty | null {
    const p = this.pair.duty(me, lead);
    return p ? this.dutyHit(me, p) : this.dutyHit(me);
  }
  onDeath(w: World) { this.pair.killAll(w); }
  protected tick(dt: number, w: World) { this.reflectT -= dt; this.pair.tick(dt, w, this, '거울'); this.body.position.y = 0.3 + Math.sin(this.animT * 2) * 0.12; }
  protected onEnrage(w: World) {
    w.ui.banner('수정 거울 군주 격노! — 거울 사이로 빛줄기가 오간다', 4);
    for (let i = 0; i < 2; i++) { const s = this.spotInRoom(w, 3); if (s) w.spawnEnemy('mirror', s.x, s.z, this.room); }
  }
  protected choose(w: World, t: Player) {
    const C = this.C, r = Math.random();
    if (r < 0.45) {
      // 프리즘 빛줄기: 표적 쪽 부채로 여러 줄
      this.start('prism', C.prism.wind);
      const base = Math.atan2(t.x - this.x, t.z - this.z), n = C.beams + (this.enraged ? 2 : 0);
      this.beamA = [];
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.45; this.beamA.push(a); w.telegraphs.line(this.x, 0, this.z, a, C.prism.length, C.prism.width, C.prism.wind, 0xe0a0ff); }
      sfx('charge', 0.5);
    } else if (r < 0.75) {
      this.start('shards', 0.6);
      sfx('magic', 0.5);
    } else {
      // 격노: 거울에서 보스로 빛이 오간다 (거울과 보스 사이에 서 있지 말 것)
      this.start('wait', 1.2);
      const live = this.pair.posts.filter((p) => !p.dead);
      for (const p of live) {
        const a = Math.atan2(this.x - p.x, this.z - p.z), L = p.dist(this);
        w.telegraphs.line(p.x, 0, p.z, a, L, 1.2, 1.0, 0xffc0ff);
        w.later(1.0, () => {
          if (this.dead) return;
          w.bolt(p.x, 1.4, p.z, this.x, 1.4, this.z, 0xf0c8ff);
          for (const q of w.players) {
            if (!q.alive()) continue;
            const px = q.x - p.x, pz = q.z - p.z, along = px * Math.sin(a) + pz * Math.cos(a), side = Math.abs(px * Math.cos(a) - pz * Math.sin(a));
            if (along > 0 && along < L && side < 0.6 + q.radius) w.damagePlayer(q, C.prism.damage * this.dmgMul, p.x, p.z);
          }
        });
      }
      if (!live.length) this.rain(w, 5, 1.4, C.prism.damage, 'none', 0xe0a0ff);
    }
  }
  protected runAct(_dt: number, w: World) {
    if (this.actT > 0) return;
    const C = this.C;
    if (this.act === 'prism') {
      for (const a of this.beamA) {
        w.bolt(this.x, 1.4, this.z, this.x + Math.sin(a) * C.prism.length, 0.8, this.z + Math.cos(a) * C.prism.length, 0xf0c8ff);
        for (const p of w.players) {
          if (!p.alive()) continue;
          const px = p.x - this.x, pz = p.z - this.z, along = px * Math.sin(a) + pz * Math.cos(a), side = Math.abs(px * Math.cos(a) - pz * Math.sin(a));
          if (along > 0 && along < C.prism.length && side < C.prism.width / 2 + p.radius) w.damagePlayer(p, C.prism.damage * this.dmgMul, this.x, this.z);
        }
      }
      sfx('thunder', 0.4);
    } else if (this.act === 'shards') {
      const n = C.shards + (this.enraged ? 6 : 0);
      for (let i = 0; i < n; i++) { const a = this.animT + (i / n) * Math.PI * 2; w.projectiles.spawn('orb', this.x + Math.sin(a), this.z + Math.cos(a), a, 7, 12, C.shardDamage * this.dmgMul, 'enemy'); }
      sfx('shatter', 0.5);
    }
    this.finish();
  }
  protected extraFlag() { return this.pair.exposedT > 0 ? 8 : 0; }
  setNetFlag(n: number) { super.setNetFlag(n); this.pair.exposedT = n & 8 ? 1 : 0; }
  protected animate() {
    this.prisms.forEach((m, i) => { const a = this.animT * 1.5 + (i / 3) * Math.PI * 2; m.position.set(Math.sin(a) * 1.3, 2.2 + Math.sin(this.animT * 3 + i) * 0.2, Math.cos(a) * 1.3); m.rotation.y = this.animT * 3; m.visible = this.pair.exposedT <= 0; });
  }
}

/* ───────────── 까마귀 우체국 숲: 그림자 사냥꾼 (까옥) ───────────── */

export class ShadowHunter extends FloorBoss {
  readonly kind = 'shade' as const;
  name = '그림자 사냥꾼';
  css = 'shade';
  private C = BC.shade;
  shown = false;
  private lock = 0;
  private hitSet = new Set<Player>();
  private lights: THREE.Mesh[] = [];
  private eyes: THREE.Mesh;
  constructor() {
    super(BC.shade.hp);
    this.speed = this.C.speed;
    this.color = 0x8060c0;
    const feather = 0x1a1a2a, dark = 0x0a0a14, beak = 0x40404a;
    this.body.add(part([
      [-0.25, 0.4, 0, 0.2, 0.8, 0.25, dark], [0.25, 0.4, 0, 0.2, 0.8, 0.25, dark],
      [0, 1.3, 0, 1.0, 1.1, 0.8, feather], [0, 2.1, 0.05, 0.7, 0.6, 0.6, feather], [0, 2.0, 0.45, 0.2, 0.18, 0.4, beak],
      [-0.95, 1.4, -0.1, 0.7, 1.2, 0.12, feather], [0.95, 1.4, -0.1, 0.7, 1.2, 0.12, feather], [0, 1.1, -0.5, 0.8, 0.9, 0.2, dark],
    ], this.mat));
    this.eyes = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.04), glowMat(0xa070ff, 2.6));
    this.eyes.position.set(0, 2.18, 0.36);
    this.body.add(this.eyes);
    // 빛 고리 (빛을 든 사람 발밑) — 그룹 안에 두고 세상 좌표로 맞춘다
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(this.C.light - 0.15, this.C.light, 40), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.lights.push(m);
      this.group.add(m);
    }
    this.ghostLook(true, this.C.opacity);
  }
  /** 빛을 드는 사람: 불·번개를 가진 쪽. 둘 다 없으면 쫓기지 않는 쪽이 등불을 든다 */
  bearers(w: World): Player[] {
    const live = w.players.filter((p) => p.alive());
    const lit = live.filter((p) => p.element === 'fire' || p.element === 'lightning');
    if (lit.length) return lit;
    const other = live.find((p) => p !== this.target) ?? live[1] ?? live[0];
    return other ? [other] : [];
  }
  private updateShown(w: World) {
    const was = this.shown;
    this.shown = this.status.burn > 0 || this.status.shock > 0 || this.bearers(w).some((p) => this.dist(p) < this.C.light);
    if (was !== this.shown) {
      this.ghostLook(!this.shown, this.C.opacity);
      if (this.shown) sfx('reflect', 0.3);
    }
  }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number, o?: DamageOpts) {
    const g = super.guard(w, el, amount, reacted, fx, fz, o);
    return g <= 0 ? g : g * (this.shown ? this.C.shownMult : this.C.hiddenMult);
  }
  aiDuty(me: Player, _lead: Player, w: World): AiDuty | null {
    // 내가 빛을 들었으면 사냥꾼 곁으로 비추러 간다
    if (this.bearers(w).includes(me)) return { x: this.x, z: this.z, near: this.C.light - 1.2, aim: this };
    return this.shown ? this.dutyHit(me) : null;
  }
  protected tick(_dt: number, w: World) { this.updateShown(w); this.drawLights(w); }
  puppet(dt: number, w?: World) {
    super.puppet(dt, w);
    if (w) { const was = this.shown; this.shown = (this.netBits & 8) !== 0; if (was !== this.shown) this.ghostLook(!this.shown, this.C.opacity); this.drawLights(w); }
  }
  private netBits = 0;
  private tmp = new THREE.Vector3();
  private drawLights(w: World) {
    const bs = this.bearers(w);
    this.group.updateMatrixWorld();
    this.lights.forEach((m, i) => {
      const p = bs[i];
      m.visible = !!p;
      if (!p) return;
      this.tmp.set(p.x, p.y + 0.06, p.z);
      this.group.worldToLocal(this.tmp);
      m.position.copy(this.tmp);
    });
  }
  protected onEnrage(w: World) {
    w.ui.banner('그림자 사냥꾼 격노! — 그림자 추적자가 숲에서 나온다', 4);
    for (let i = 0; i < this.C.summon; i++) { const s = this.spotInRoom(w, 3); if (s) w.spawnEnemy('stalker', s.x, s.z, this.room); }
  }
  protected choose(w: World, t: Player) {
    const C = this.C;
    if (this.dist(t) > 3 && Math.random() < 0.55) {
      this.lock = Math.atan2(t.x - this.x, t.z - this.z);
      this.facing = this.lock;
      this.start('dashWind', C.dash.wind);
      w.telegraphs.line(this.x, 0, this.z, this.lock, C.dash.speed * C.dash.time + 1, 1.6, C.dash.wind, 0x9060ff);
      sfx('roar', 0.3);
    } else {
      this.start('claw', C.claw.wind);
      w.telegraphs.sector(this.x, 0, this.z, C.claw.radius, this.facing, 2.2, C.claw.wind, 0x9060ff, () => ({ x: this.x, z: this.z, angle: this.facing }));
    }
  }
  protected runAct(dt: number, w: World) {
    const C = this.C;
    if (this.act === 'dashWind') {
      this.facing = this.lock;
      if (this.actT <= 0) { this.act = 'dash'; this.actT = C.dash.time; this.hitSet.clear(); sfx('dash', 0.8); }
    } else if (this.act === 'dash') {
      for (let k = 0; k < 3; k++) if (!this.straightStep(this.lock, (C.dash.speed * dt) / 3, w)) { this.actT = 0; break; }
      if (Math.random() < dt * 30) w.particles.burst(this.x, 1, this.z, 0x30204a, 2, 1.5, 0.15, 0.5, 0);
      for (const p of w.players) if (p.alive() && !this.hitSet.has(p) && this.dist(p) < this.radius + p.radius + 0.3) { this.hitSet.add(p); w.damagePlayer(p, C.dash.damage * this.dmgMul, this.x, this.z); }
      if (this.actT <= 0) this.finish(this.enraged ? -0.6 : 0);
    } else if (this.act === 'claw') {
      if (this.actT <= 0) {
        for (const p of w.players) {
          if (!p.alive() || this.dist(p) > C.claw.radius + p.radius) continue;
          if (Math.abs(angDiff(Math.atan2(p.x - this.x, p.z - this.z), this.facing)) > 1.15) continue;
          w.damagePlayer(p, C.claw.damage * this.dmgMul, this.x, this.z);
        }
        sfx('swing', 0.8);
        this.finish();
      }
    } else if (this.actT <= 0) this.finish();
  }
  protected extraFlag() { return this.shown ? 8 : 0; }
  setNetFlag(n: number) { super.setNetFlag(n); this.netBits = n; }
  protected animate() { this.eyes.scale.x = this.shown ? 1 : 0.6 + Math.sin(this.animT * 3) * 0.2; }
}

/* ───────────── 무너진 원소 학교: 노을 교장 ───────────── */

const PR_ELS: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'none'];

/**
 * 노을 교장 — 거대한 회색 부엉이. 아이들에게서 돌려받은 원소핵으로 공격한다.
 * 혼자서는 공명할 수 없어 한 번에 한 원소만 쓴다. 날개의 사슬 여섯은 아이들의 원소 반응으로만 끊긴다.
 */
export class Principal extends FloorBoss {
  readonly kind = 'principal' as const;
  name = '노을 교장';
  css = 'principal';
  private C = BC.principal;
  chains: number = BC.principal.chains;
  phase2 = false;
  private chainCd = 0;
  private elI = 0;
  private elT: number = BC.principal.elTime;
  private links: THREE.Mesh[] = [];
  private eyeMat: THREE.MeshBasicMaterial;
  private wingL: THREE.Object3D;
  private wingR: THREE.Object3D;
  private chargeA = 0;
  private hitSet = new Set<Player>();
  constructor() {
    super(BC.principal.hp);
    this.speed = this.C.speed;
    this.radius = 1.1;
    this.height = 3.2;
    this.color = 0xb0a8a0;
    const grey = 0x8a8680, light = 0xc8c4bc, dark = 0x4a4640, brand = 0x6a1020;
    this.body.add(part([
      [-0.35, 0.3, 0.1, 0.3, 0.6, 0.4, 0xd0a040], [0.35, 0.3, 0.1, 0.3, 0.6, 0.4, 0xd0a040],
      [0, 1.4, 0, 1.6, 1.8, 1.3, grey], [0, 1.3, 0.66, 1.1, 1.3, 0.04, light], [0, 1.5, 0.69, 0.4, 0.4, 0.02, brand],
      [0, 2.7, 0.05, 1.3, 1.0, 1.1, grey], [-0.5, 3.3, 0, 0.24, 0.4, 0.24, dark], [0.5, 3.3, 0, 0.24, 0.4, 0.24, dark],
      [0, 2.5, 0.6, 0.2, 0.3, 0.14, 0x5a4a30],
    ], this.mat));
    this.eyeMat = glowMat(0xff8040, 2.4);
    for (const sx of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.04), this.eyeMat);
      e.position.set(sx * 0.3, 2.8, 0.62);
      this.body.add(e);
    }
    const wing = (sx: number) => pivotPart(sx * 0.85, 2.0, 0, [[sx * 0.6, -0.5, -0.1, 1.2, 1.6, 0.16, grey], [sx * 0.9, -1.1, -0.1, 0.6, 0.6, 0.14, light]], this.mat);
    this.wingL = wing(-1); this.wingR = wing(1);
    this.body.add(this.wingL, this.wingR);
    // 날개의 여섯 원소 사슬
    PR_ELS.forEach((el, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), glowMat(EL_COLOR[el], 1.8));
      const wingG = i < 3 ? this.wingL : this.wingR, sx = i < 3 ? -1 : 1;
      m.position.set(sx * (0.3 + (i % 3) * 0.4), -0.2 - (i % 3) * 0.35, 0.05);
      this.links.push(m);
      wingG.add(m);
    });
    this.setEl(0, null);
  }
  get element(): Element { return PR_ELS[this.elI]; }
  private setEl(i: number, w: World | null) {
    this.elI = i % PR_ELS.length;
    const el = this.element;
    this.resist = { fire: 1, ice: 1, lightning: 1, earth: 1, wind: 1, water: 1, none: 1 };
    if (el !== 'none') { this.resist[el] = 0.3; this.statusImmune = el; } else this.statusImmune = null;
    this.eyeMat.color.setHex(EL_COLOR[el]).multiplyScalar(2.4);
    if (w) { w.ui.floatText(`${EL_NAME[el]}의 핵 — ${EL_NAME[el]}은 잘 안 통한다`, this.x, this.y + this.height + 0.9, this.z, 'small'); sfx('charge', 0.6); }
  }
  /** 사슬은 원소 반응으로만 끊긴다 */
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number, o?: DamageOpts) {
    const g = super.guard(w, el, amount, reacted, fx, fz, o);
    if (g <= 0) return g;
    if (reacted && this.chains > 0 && this.chainCd <= 0) {
      this.chains--;
      this.chainCd = this.C.chainCd;
      w.ui.floatText(`사슬 끊김! (${this.C.chains - this.chains}/${this.C.chains})`, this.x, this.y + this.height + 1, this.z, 'weak');
      w.particles.burst(this.x, 2.4, this.z, EL_COLOR[PR_ELS[this.chains]], 30, 5, 0.16, 0.7, 3);
      sfx('wardBreak', 1);
      this.stun = Math.max(this.stun, 0.8);
      if (!this.phase2 && this.chains <= this.C.phase2At) this.goPhase2(w);
      if (this.chains === 0) w.ui.banner('사슬이 모두 끊겼다 — 교장의 날개가 풀렸다!', 3);
    }
    return g * (this.chains > 0 ? this.C.chainedMult : this.C.freeMult);
  }
  private goPhase2(w: World) {
    this.phase2 = true;
    w.ui.banner('강당이 무너진다 — 학교 마당으로! 공격이 거칠어진다', 4);
    w.shake(1);
    sfx('crumble', 1);
    for (let i = 0; i < 14; i++) { const s = this.spotInRoom(w, 2); if (s) w.particles.burst(s.x, 3, s.z, 0x9a948a, 10, 3, 0.2, 0.8, 6); }
  }
  aiDuty(me: Player): AiDuty | null { return this.dutyHit(me); }
  protected tick(dt: number, w: World) {
    this.chainCd -= dt;
    this.elT -= dt;
    if (this.elT <= 0 && !this.act) { this.elT = this.phase2 ? this.C.phase2ElTime : this.C.elTime; this.setEl(this.elI + 1, w); }
  }
  protected onEnrage(w: World) { w.ui.banner('노을 교장 — "돌려받은 원소는 내 것이다!"', 4); }
  protected choose(w: World, t: Player) {
    const C = this.C, el = this.element, col = EL_COLOR[el], rough = this.phase2 ? 1 : 0;
    if (el === 'fire') { this.start('wait', 0.8); sfx('magic', 0.6); this.rain(w, C.rain + rough * 4, C.rainRadius, C.rainDamage, 'fire', col, 8); }
    else if (el === 'ice') {
      this.start('wait', 1.0);
      const a = Math.atan2(t.x - this.x, t.z - this.z);
      for (const da of rough ? [-0.35, 0, 0.35] : [0]) for (let i = 1; i <= 8; i++) {
        const x = this.x + Math.sin(a + da) * i * 1.2, z = this.z + Math.cos(a + da) * i * 1.2, tt = 0.55 + i * 0.07;
        w.telegraphs.circle(x, 0, z, 0.9, tt, col);
        w.later(tt, () => { if (!this.dead) this.groundHit(w, x, z, 0.9, C.spikeDamage, 'ice', 0xbff0ff); });
      }
    } else if (el === 'lightning') {
      this.start('wait', 1.2);
      const live = w.players.filter((p) => p.alive());
      for (let i = 0; i < live.length + 2 + rough * 3; i++) {
        const p = live[i % live.length];
        const x = p.x + (i < live.length ? 0 : (Math.random() - 0.5) * 7), z = p.z + (i < live.length ? 0 : (Math.random() - 0.5) * 7), tt = 1.0 + i * 0.12;
        w.telegraphs.circle(x, 0, z, C.rainRadius, tt, col);
        w.later(tt, () => { if (this.dead) return; w.bolt(x, 9, z, x, 0.2, z, 0xe0c0ff); this.groundHit(w, x, z, C.rainRadius, C.rainDamage, 'lightning', col); });
      }
    } else if (el === 'earth') {
      this.start('wait', 1.6);
      [2.4, 4.4, 6.4].forEach((r, i) => {
        const tt = 0.8 + i * 0.35, x = this.x, z = this.z;
        w.telegraphs.circle(x, 0, z, r, tt, col);
        w.later(tt, () => {
          if (this.dead) return;
          w.particles.ring(x, 0.1, z, col, r, 30); sfx('quake', 0.5); w.shake(0.3);
          for (const p of w.players) { const d = Math.hypot(p.x - x, p.z - z); if (p.alive() && d < r + p.radius && d > r - 2.0) w.damagePlayer(p, C.quakeDamage * this.dmgMul, x, z); }
        });
      });
    } else if (el === 'wind') {
      // 날갯짓: 끌어당긴 뒤 바람 탄막
      this.start('gust', 1.1);
      sfx('gust', 0.8);
      w.telegraphs.circle(this.x, 0, this.z, 2.6, 1.1, col, () => ({ x: this.x, z: this.z }));
    } else {
      // 강타: 곧장 돌진
      this.chargeA = Math.atan2(t.x - this.x, t.z - this.z);
      this.facing = this.chargeA;
      this.start('chargeWind', 0.9);
      w.telegraphs.line(this.x, 0, this.z, this.chargeA, 12, 2, 0.9, col);
      sfx('roar', 0.5);
    }
  }
  protected runAct(dt: number, w: World) {
    const C = this.C;
    if (this.act === 'gust') {
      // 끌어당기기
      for (const p of w.players) { if (!p.alive()) continue; const d = this.dist(p); if (d > 1.5 && d < 12) p.knock(this.x - p.x, this.z - p.z, C.pull * dt * 6); }
      if (this.actT <= 0) {
        this.groundHit(w, this.x, this.z, 2.6, C.gustDamage, 'wind', EL_COLOR.wind);
        const n = 12 + (this.phase2 ? 6 : 0);
        for (let i = 0; i < n; i++) { const a = this.animT + (i / n) * Math.PI * 2; w.projectiles.spawn('orb', this.x + Math.sin(a), this.z + Math.cos(a), a, 7.5, 12, C.gustDamage * this.dmgMul, 'enemy', { element: 'wind' }); }
        this.finish();
      }
    } else if (this.act === 'chargeWind') {
      this.facing = this.chargeA;
      if (this.actT <= 0) { this.act = 'charge'; this.actT = 1.0; this.hitSet.clear(); sfx('dash', 0.9); }
    } else if (this.act === 'charge') {
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) ok = this.straightStep(this.chargeA, (C.chargeSpeed * dt) / 3, w);
      for (const p of w.players) if (p.alive() && !this.hitSet.has(p) && this.dist(p) < this.radius + p.radius + 0.3) { this.hitSet.add(p); w.damagePlayer(p, C.chargeDamage * this.dmgMul, this.x, this.z); }
      if (!ok) { this.stun = 1.6; w.shake(0.7); sfx('heavyHit'); w.ui.floatText('쾅!', this.x, this.y + this.height, this.z, 'weak'); this.finish(); }
      else if (this.actT <= 0) this.finish();
    } else if (this.actT <= 0) this.finish(this.phase2 ? -0.5 : 0);
  }
  protected extraFlag() { return (this.elI << 8) | (this.chains << 12) | (this.phase2 ? 8 : 0); }
  setNetFlag(n: number) {
    super.setNetFlag(n);
    const e = (n >> 8) & 7;
    if (e !== this.elI) this.setEl(e, null);
    this.chains = (n >> 12) & 7;
    this.phase2 = (n & 8) !== 0;
  }
  protected animate() {
    const flap = this.act === 'gust' ? Math.sin(this.animT * 14) * 0.7 : Math.sin(this.animT * 2) * 0.15;
    this.wingL.rotation.z = flap; this.wingR.rotation.z = -flap;
    this.links.forEach((m, i) => { m.visible = i < this.chains; m.rotation.y = this.animT * 2 + i; });
  }
}

export type NewBossKind = 'thorn' | 'sandqueen' | 'mirrorlord' | 'shade' | 'principal';
export function makeNewBoss(kind: NewBossKind): FloorBoss {
  switch (kind) {
    case 'thorn': return new ThornMother();
    case 'sandqueen': return new SandQueen();
    case 'mirrorlord': return new MirrorLord();
    case 'shade': return new ShadowHunter();
    default: return new Principal();
  }
}
export type { EnemySpawn };
