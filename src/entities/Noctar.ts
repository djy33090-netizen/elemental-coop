import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { FloorBoss } from './Bosses';
import { REACTION_DEFS } from '../content/reactions';
import { TRIPLES, RES_EL_COLOR } from '../content/resonance';
import type { AiDuty } from './Enemy';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { Element } from '../status/Status';

// 😈 공허의 악마 녹타르 — 여섯 원소를 모두 쓰고 조합까지 한다.
// 1페이즈 '여섯 원소' → 2페이즈 '거꾸로 된 공명'(두 원소 반응 15종) → 3페이즈 '역공명'(세 원소 + 원소를 뒤집는 파동)

const NC = () => CONFIG.bosses.noctar;
const TMPC = new THREE.Color();
const BK = () => CONFIG.bosses.king;
const ELS: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'none'];
const OPP: Record<Element, Element> = { fire: 'ice', ice: 'fire', lightning: 'earth', earth: 'lightning', wind: 'none', water: 'fire', none: 'wind' };
const COLOR: Record<Element, number> = { fire: 0xff6a20, ice: 0x7ad8ff, lightning: 0xd0a0ff, earth: 0xc8a060, wind: 0x80ffc0, water: 0x4aa8ff, none: 0xffe0a0 };
const NAME: Record<Element, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '대지', wind: '바람', water: '물', none: '강타' };
const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
/** 반응표(합체 궁극기 제외) → 녹타르 버전 공격 */
const MIXES = REACTION_DEFS.filter((d) => d.kind !== 'fusion');
type Shape = 'burst' | 'pool' | 'beam' | 'pull';
const SHAPES: Shape[] = ['burst', 'pool', 'beam', 'pull'];

export class Noctar extends FloorBoss {
  readonly kind = 'king' as const;
  name = '공허의 악마 녹타르';
  css = 'king';
  /** 1·2·3 페이즈 */
  stage = 1;
  elI = 0;
  private elT = NC().elTime;
  private invertT = NC().invert.every;
  private cores: THREE.Mesh[] = [];
  private eyeMat: THREE.MeshBasicMaterial;
  private wingL: THREE.Object3D;
  private wingR: THREE.Object3D;
  private summoned = false;

  constructor() {
    super(CONFIG.bosses.king.hp);
    this.speed = BK().speed;
    this.radius = 1.1;
    this.height = 3.2;
    const black = 0x16101e, dark = 0x2a1e38, grey = 0x8a8680, horn = 0x3a2a40;
    this.body.add(part([
      [-0.35, 0.45, 0, 0.4, 0.9, 0.5, black], [0.35, 0.45, 0, 0.4, 0.9, 0.5, black],
      [0, 1.6, 0, 1.5, 1.5, 1.0, dark], [0, 1.6, 0.51, 1.0, 1.0, 0.04, black],
      [0, 2.7, 0.05, 0.9, 0.8, 0.8, dark],
      // 두 갈래로 뒤틀린 뿔
      [-0.45, 3.2, 0, 0.18, 0.5, 0.18, horn], [-0.6, 3.55, -0.1, 0.14, 0.35, 0.14, horn], [-0.4, 3.75, -0.2, 0.1, 0.25, 0.1, horn],
      [0.45, 3.2, 0, 0.18, 0.5, 0.18, horn], [0.6, 3.55, -0.1, 0.14, 0.35, 0.14, horn], [0.4, 3.75, -0.2, 0.1, 0.25, 0.1, horn],
      [-0.85, 1.9, 0, 0.4, 0.6, 0.6, dark], [0.85, 1.9, 0, 0.4, 0.6, 0.6, dark],
    ], this.mat));
    this.eyeMat = glowMat(0xff6a20, 2.6);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.04), this.eyeMat); e.position.set(sx * 0.22, 2.8, 0.46); this.body.add(e); }
    // 찢어진 검은 날개 (교장의 회색 깃털이 섞임)
    const wing = (sx: number) => pivotPart(sx * 0.8, 2.3, -0.4, [
      [sx * 0.8, -0.3, -0.1, 1.6, 1.4, 0.1, black], [sx * 1.4, -1.1, -0.1, 0.4, 0.8, 0.08, black], [sx * 0.6, -1.0, -0.1, 0.3, 0.5, 0.08, grey], [sx * 1.1, 0.3, -0.12, 0.3, 0.3, 0.08, grey],
    ], this.mat);
    this.wingL = wing(-1); this.wingR = wing(1);
    this.body.add(this.wingL, this.wingR);
    // 가슴의 원소핵 여섯 = 체력 단계
    ELS.forEach((el, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.08), glowMat(COLOR[el], 2.2));
      m.position.set(((i % 3) - 1) * 0.3, 1.85 - Math.floor(i / 3) * 0.35, 0.55);
      this.cores.push(m);
      this.body.add(m);
    });
    this.setEl(0, null);
  }

  get element(): Element { return ELS[this.elI]; }
  private setEl(i: number, w: World | null) {
    this.elI = ((i % 6) + 6) % 6;
    const el = this.element, B = BK();
    this.resist = { fire: 1, ice: 1, lightning: 1, earth: 1, wind: 1, water: 1, none: 1 };
    this.resist[el] = B.resistSame;
    this.resist[OPP[el]] = B.weakOpp;
    this.statusImmune = el === 'none' ? null : el;
    this.color = COLOR[el];
    if (!w) return;
    sfx('charge', 0.7);
    w.particles.burst(this.x, 3, this.z, this.color, 40, 4, 0.2, 0.8, 3);
    w.ui.floatText(`${NAME[el]}의 눈 — ${NAME[OPP[el]]}이 약점!`, this.x, this.y + this.height + 0.9, this.z, 'weak');
  }

  aiDuty(me: Player): AiDuty | null { return this.dutyHit(me); }

  protected tick(dt: number, w: World) {
    const N = NC();
    const k = this.hp / this.maxHp;
    const st = k < N.phase3At ? 3 : k < N.phase2At ? 2 : 1;
    if (st !== this.stage) {
      this.stage = st;
      w.ui.banner(st === 2 ? '거꾸로 된 공명 — 녹타르가 두 원소를 섞는다!' : '역공명 — 원소를 뒤집는 파동! 짝이 반응을 일으켜 풀어 주자', 4);
      w.shake(1);
      sfx('roar');
    }
    this.elT -= dt;
    if (this.elT <= 0 && !this.act) { this.elT = this.enraged ? N.elTime * 0.7 : N.elTime; this.setEl(this.elI + 1, w); }
    // 3페이즈: 원소를 뒤집는 파동
    if (this.stage === 3) {
      this.invertT -= dt;
      if (this.invertT <= 0 && !this.act) { this.invertT = N.invert.every; this.invertWave(w); }
    }
    for (const p of w.players) if (p.invertT > 0) {
      p.invertT -= dt;
      if (Math.random() < dt * 10) w.particles.burst(p.x, p.y + 0.9, p.z, 0x30104a, 1, 1, 0.12, 0.5, -1);
    }
  }

  onDeath(w: World) { for (const p of w.players) p.invertT = 0; }

  protected onEnrage(w: World) {
    w.ui.banner('녹타르 — 여섯 핵이 함께 울린다', 4);
    if (this.summoned) return;
    this.summoned = true;
    for (let i = 0; i < BK().summon; i++) { const s = this.spotInRoom(w, 3); if (s) w.spawnEnemy(i % 2 ? 'voidrod' : 'golem', s.x, s.z, this.room); }
  }

  /** 💀 원소를 뒤집는 파동: 맞으면 몇 초간 공격이 통하지 않는다. 곰돌은 뒤집히지 않고, 곁의 짝을 방패로 지킨다 */
  private invertWave(w: World) {
    const I = NC().invert, x0 = this.x, z0 = this.z;
    this.start('wait', I.wind + 0.3);
    w.telegraphs.circle(x0, 0, z0, I.radius, I.wind, 0x30104a);
    sfx('magic', 0.9);
    w.later(I.wind, () => {
      if (this.dead) return;
      w.particles.ring(x0, 0.3, z0, 0x40206a, I.radius, 48);
      sfx('boom', 1);
      w.shake(0.6);
      const guards = w.players.filter((p) => p.alive() && p.element === 'none');
      for (const p of w.players) {
        if (!p.alive() || Math.hypot(p.x - x0, p.z - z0) > I.radius + p.radius) continue;
        if (p.element === 'none') { w.ui.floatText('강타는 뒤집히지 않는다', p.x, p.y + 2, p.z, 'small'); continue; }
        if (guards.some((g) => g !== p && g.dist(p) < I.guard)) { w.ui.floatText('🛡️ 곰돌이 막았다!', p.x, p.y + 2, p.z, 'hint'); continue; }
        p.invertT = I.time;
        w.ui.floatText('원소가 뒤집혔다! 짝이 반응을 일으키면 풀린다', p.x, p.y + 2.2, p.z, 'fail');
      }
    });
  }

  protected choose(w: World, t: Player) {
    if (this.stage === 1) return this.single(w, t, this.element);
    if (this.stage === 2) return this.mix(w, t, MIXES[Math.floor(Math.random() * MIXES.length)].id, 1);
    // 3페이즈: 세 원소 조합 (두 공격을 겹쳐서)
    const tr = TRIPLES[Math.floor(Math.random() * TRIPLES.length)];
    w.ui.floatText(`역공명 · ${tr.name}`, this.x, this.y + this.height + 1.2, this.z, 'fail');
    this.mix(w, t, MIXES[Math.floor(Math.random() * MIXES.length)].id, 0, RES_EL_COLOR[tr.els[0]]);
    this.shape(w, t, SHAPES[Math.floor(Math.random() * SHAPES.length)], RES_EL_COLOR[tr.els[2]], 'none', 0.8);
    this.start('wait', 1.6);
  }

  /** 1페이즈: 원소마다 대표 공격 */
  private single(w: World, t: Player, el: Element) {
    const B = BK(), col = COLOR[el];
    if (el === 'fire') { this.start('wait', 0.8); this.rain(w, B.rain + (this.enraged ? 4 : 0), B.rainRadius, B.rainDamage, 'fire', col, 8); sfx('magic', 0.6); }
    else if (el === 'ice') {
      // 얼음 감옥: 각자 둘레에 얼음 고리 → 고리 위가 얼어붙는다 (안쪽이 안전)
      this.start('wait', 1.3);
      for (const p of w.players) {
        if (!p.alive()) continue;
        const cx = p.x, cz = p.z;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2, x = cx + Math.sin(a) * 2.6, z = cz + Math.cos(a) * 2.6;
          w.telegraphs.circle(x, 0, z, 0.8, 1.1, col);
          w.later(1.1, () => { if (!this.dead) this.groundHit(w, x, z, 0.8, B.spikeDamage, 'ice', 0xbff0ff); });
        }
      }
    } else if (el === 'lightning') {
      this.start('wait', 1.2);
      const live = w.players.filter((p) => p.alive());
      for (let i = 0; i < live.length + (this.enraged ? 4 : 2); i++) {
        const p = live[i % live.length];
        const x = p.x + (i < live.length ? 0 : (Math.random() - 0.5) * 7), z = p.z + (i < live.length ? 0 : (Math.random() - 0.5) * 7), tt = 1.0 + i * 0.12;
        w.telegraphs.circle(x, 0, z, B.rainRadius, tt, col);
        w.later(tt, () => { if (this.dead) return; w.bolt(x, 9, z, x, 0.2, z, 0xe0c0ff); this.groundHit(w, x, z, B.rainRadius, B.rainDamage, 'lightning', col); });
      }
    } else if (el === 'earth') {
      // 대지 융기: 퍼지는 고리 셋
      this.start('wait', 1.6);
      [2.4, 4.4, 6.4].forEach((r, i) => {
        const tt = 0.8 + i * 0.35, x = this.x, z = this.z;
        w.telegraphs.circle(x, 0, z, r, tt, col);
        w.later(tt, () => {
          if (this.dead) return;
          w.particles.ring(x, 0.1, z, col, r, 30); sfx('quake', 0.5); w.shake(0.3);
          for (const p of w.players) { const d = Math.hypot(p.x - x, p.z - z); if (p.alive() && d < r + p.radius && d > r - 2.0) w.damagePlayer(p, B.quakeDamage * this.dmgMul, x, z); }
        });
      });
    } else if (el === 'wind') this.shape(w, t, 'pull', col, 'wind', 1);
    else {
      // 강타 충격파: 보스 앞 부채
      this.start('wait', 1.0);
      const a = Math.atan2(t.x - this.x, t.z - this.z), x = this.x, z = this.z;
      w.telegraphs.sector(x, 0, z, 7, a, 1.6, 0.9, col);
      w.later(0.9, () => {
        if (this.dead) return;
        sfx('bossSlam'); w.shake(0.6);
        for (const p of w.players) {
          if (!p.alive() || Math.hypot(p.x - x, p.z - z) > 7 + p.radius) continue;
          let d = Math.atan2(p.x - x, p.z - z) - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
          if (Math.abs(d) < 0.85) { w.damagePlayer(p, B.novaDamage * this.dmgMul, x, z); p.knock(p.x - x, p.z - z, 7); }
        }
      });
    }
  }

  /** 2페이즈: 반응 하나를 녹타르 버전으로 (예고가 두 원소 색으로 겹친다) */
  private mix(w: World, t: Player, id: string, wait: number, tint?: number) {
    const def = MIXES.find((d) => d.id === id) ?? MIXES[0];
    const idx = MIXES.indexOf(def);
    w.ui.floatText(`거꾸로 된 ${def.kr}!`, this.x, this.y + this.height + 0.8, this.z, 'fail');
    this.shape(w, t, SHAPES[idx % SHAPES.length], tint ?? def.color, this.element, 1, COLOR[this.element]);
    if (wait) this.start('wait', 1.4);
  }

  /** 공격 모양 넷: 큰 폭발 · 장판 비 · 빛줄기 · 끌어당긴 뒤 폭발 */
  private shape(w: World, t: Player, s: Shape, col: number, el: Element, mul: number, col2?: number) {
    const N = NC(), dm = this.dmgMul * mul;
    const tele = (x: number, z: number, r: number, tt: number) => { w.telegraphs.circle(x, 0, z, r, tt, col); if (col2 !== undefined) w.telegraphs.circle(x, 0, z, r * 0.55, tt, col2); };
    if (s === 'burst') {
      for (const p of w.players) {
        if (!p.alive()) continue;
        const x = p.x, z = p.z;
        tele(x, z, N.burst.radius, 1.1);
        w.later(1.1, () => { if (!this.dead) { w.particles.burst(x, 0.6, z, col, 40, 6, 0.2, 0.7, 4); sfx('explode', 0.8); for (const q of w.players) if (q.alive() && Math.hypot(q.x - x, q.z - z) < N.burst.radius + q.radius) w.damagePlayer(q, N.burst.damage * dm, x, z); } });
      }
    } else if (s === 'pool') {
      for (let i = 0; i < N.pool.n; i++) {
        const p = w.players[i % w.players.length];
        const x = p.x + (i < 2 ? 0 : (Math.random() - 0.5) * 8), z = p.z + (i < 2 ? 0 : (Math.random() - 0.5) * 8), tt = 0.9 + i * 0.1;
        tele(x, z, N.pool.radius, tt);
        w.later(tt, () => { if (!this.dead) this.groundHit(w, x, z, N.pool.radius, N.pool.damage * mul, el, col); });
      }
    } else if (s === 'beam') {
      const base = Math.atan2(t.x - this.x, t.z - this.z), x0 = this.x, z0 = this.z, B = N.beam;
      for (const da of [-0.6, 0, 0.6]) {
        const a = base + da;
        w.telegraphs.line(x0, 0, z0, a, B.length, B.width, 1.0, col);
        w.later(1.0, () => {
          if (this.dead) return;
          w.bolt(x0, 1.4, z0, x0 + Math.sin(a) * B.length, 0.6, z0 + Math.cos(a) * B.length, col);
          for (const p of w.players) {
            if (!p.alive()) continue;
            const px = p.x - x0, pz = p.z - z0, along = px * Math.sin(a) + pz * Math.cos(a), side = Math.abs(px * Math.cos(a) - pz * Math.sin(a));
            if (along > 0 && along < B.length && side < B.width / 2 + p.radius) w.damagePlayer(p, B.damage * dm, x0, z0);
          }
        });
      }
      sfx('charge', 0.6);
    } else {
      // 끌어당긴 뒤 둘레 폭발
      const x0 = this.x, z0 = this.z;
      tele(x0, z0, 3, 1.2);
      for (let k = 0; k < 6; k++) w.later(k * 0.18, () => { if (this.dead) return; for (const p of w.players) if (p.alive() && Math.hypot(p.x - x0, p.z - z0) > 1.5) p.knock(x0 - p.x, z0 - p.z, N.pull); });
      w.later(1.2, () => { if (!this.dead) { this.groundHit(w, x0, z0, 3, N.burst.damage * mul, el, col); sfx('gust', 0.8); } });
    }
  }

  protected runAct() { if (this.actT <= 0) this.finish(this.stage === 3 ? -0.4 : 0); }

  protected extraFlag() { return (this.elI << 8) | (this.stage << 11); }
  setNetFlag(n: number) {
    super.setNetFlag(n);
    const e = (n >> 8) & 7;
    if (e !== this.elI) this.setEl(e, null);
    this.stage = (n >> 11) & 3 || 1;
  }

  protected animate() {
    const flap = Math.sin(this.animT * (this.stage === 3 ? 5 : 2)) * 0.25;
    this.wingL.rotation.z = flap; this.wingR.rotation.z = -flap;
    // 여섯 원소 색이 돌아가는 눈
    this.eyeMat.color.setHex(COLOR[ELS[Math.floor(this.animT * 2) % 6]]).lerp(TMPC.setHex(this.color), 0.5).multiplyScalar(2.4);
    const alive = Math.ceil((this.hp / this.maxHp) * 6);
    this.cores.forEach((m, i) => { m.visible = i < alive; m.scale.setScalar(1 + Math.sin(this.animT * 4 + i) * 0.1); });
    if (this.flash <= 0 && this.status.burn <= 0 && this.status.chill <= 0) this.mat.emissive.setHex(this.color).multiplyScalar((this.enraged ? 0.2 : 0.1) + Math.sin(this.animT * 4) * 0.04);
  }
}
