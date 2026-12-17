import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import { settings } from '../ui/Settings';

/**
 * 🤝 협동 장치 (업그레이드 6단계)
 *  1 공명 타이밍 링 — 짝이 건 상태이상이 끝나 가는 링, 마지막 순간에 반응을 일으키면 퍼펙트
 *  3 바통 터치 궁극기 — 내 궁극기가 끝나는 순간 짝이 이어 쓰면 두 번째가 더 세다
 *  4 짝 줄 — 둘 사이 3~6칸이면 원소 줄, 줄에 닿은 적에게 두 원소
 *  5 등 맞대기 — 붙어서 반대쪽을 보면 잠시 뒤 받는 피해 감소
 *  6 짝 던지기 — 곰돌·토리가 짝을 적진으로 던진다
 * 판정(피해·버프)은 방장만, 그림(링·줄·빛 테두리)은 양쪽 화면이 같은 값으로 각자 그린다.
 */
export const MARK_ELS: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'none', 'water'];

export function mechOn() { return CONFIG.coopMech.on && settings.coop !== false; }

/** 상태이상이 걸릴 때: 링을 새로 시작 (짝이 있을 때만 의미가 있다) */
export function markStatus(e: Enemy, by: Player | null, el: Element, t: number) {
  if (!by || !mechOn()) return;
  const s = e.status, R = CONFIG.coopMech.ring;
  const len = Math.min(R.max, Math.max(R.min, t));
  s.markBy = by; s.markEl = el; s.markT = len; s.markMax = len;
}

/** 이 공격이 퍼펙트 공명인가: 짝이 건 링이 마지막 window초 안 */
export function isPerfect(e: Enemy, by: Player | undefined | null) {
  const s = e.status;
  return !!by && !!s.markBy && s.markBy !== by && s.markT > 0 && s.markT <= CONFIG.coopMech.ring.perfect;
}

const RING_MAX = 40;

/** 짝 줄: 원소마다 짧게 거는 상태이상 */
function elStatus(el: Element) {
  const T = CONFIG.coopMech.tether;
  switch (el) {
    case 'fire': return { burn: T.status };
    case 'ice': return { chill: T.chill };
    case 'lightning': return { shock: T.status };
    case 'earth': return { press: T.status };
    case 'wind': return { gust: T.status };
    default: return {};
  }
}

export class CoopMech {
  private rings: THREE.InstancedMesh;
  private tether: THREE.Mesh;
  private tetherCol: Float32Array;
  private backs: THREE.Mesh[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private up = new THREE.Vector3(0, 1, 0);
  private tetherA = 0;
  private tetherTick = 0;
  /** 적마다 줄 피해 쿨다운 */
  private tetherHit = new WeakMap<Enemy, number>();
  private t = 0;
  /** 궁극기가 끝나는 시각 (플레이어 번호별) */
  private ultEnd = [-9, -9];
  /** 0~1: 등 맞대기 빛 테두리 */
  backGlow = 0;

  constructor(scene: THREE.Scene) {
    const ringGeo = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), RING_MAX);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(RING_MAX * 3), 3);
    this.rings.frustumCulled = false; this.rings.count = 0; this.rings.renderOrder = 5;
    scene.add(this.rings);
    // 짝 줄: 납작한 띠 (끝마다 각자 원소 색)
    const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
    this.tetherCol = new Float32Array(4 * 3);
    g.setAttribute('color', new THREE.BufferAttribute(this.tetherCol, 3));
    this.tether = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.tether.frustumCulled = false; this.tether.visible = false; this.tether.renderOrder = 5;
    scene.add(this.tether);
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffe8a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      b.visible = false; b.renderOrder = 5;
      scene.add(b); this.backs.push(b);
    }
  }

  reset() { this.ultEnd = [-9, -9]; this.backGlow = 0; this.tetherA = 0; this.rings.count = 0; this.tether.visible = false; for (const b of this.backs) b.visible = false; }

  /** 둘 다 있을 때만 (혼자 + AI 동료도 포함) */
  private pair(w: World): [Player, Player] | null {
    const [a, b] = w.players;
    return a && b && a.alive() && b.alive() && !a.downed && !b.downed ? [a, b] : null;
  }

  /** 짝 줄이 켜질 거리인가 (양쪽 화면이 같은 값으로 계산) */
  private tetherOn(w: World) {
    const P = this.pair(w), T = CONFIG.coopMech.tether;
    if (!P || !T.on || !mechOn()) return null;
    const d = P[0].dist(P[1]);
    return d >= T.min && d <= T.max && w.enemies.some((e) => !e.dead && !e.prop) ? P : null;
  }

  /** 등 맞대기 조건: 가까이 + 서로 반대쪽 */
  private backPose(w: World) {
    const P = this.pair(w), B = CONFIG.coopMech.back;
    if (!P || !B.on || !mechOn()) return false;
    const [a, b] = P;
    if (a.dist(b) > B.range) return false;
    return Math.cos(a.facing - b.facing) <= B.dot;
  }

  /** 방장: 판정 */
  hostUpdate(dt: number, w: World) {
    this.t += dt;
    const C = CONFIG.coopMech;
    for (const p of w.players) { p.batonT = Math.max(0, p.batonT - dt); }
    // 4 짝 줄
    const P = this.tetherOn(w);
    this.tetherTick -= dt;
    if (P && this.tetherTick <= 0) {
      this.tetherTick = C.tether.every;
      const [a, b] = P;
      const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      for (const e of w.enemies) {
        if (e.dead || e.prop) continue;
        const k = Math.max(0, Math.min(1, ((e.x - a.x) * dx + (e.z - a.z) * dz) / L2));
        const px = a.x + dx * k, pz = a.z + dz * k;
        if (Math.hypot(e.x - px, e.z - pz) > C.tether.width + e.radius) continue;
        const last = this.tetherHit.get(e) ?? -9;
        if (this.t - last < C.tether.perEnemy) continue;
        this.tetherHit.set(e, this.t);
        for (const p of [a, b]) {
          if (e.dead) break;
          w.damageEnemy(e, C.tether.damage * p.mods.damage, { by: p, element: p.element, kind: 'tether', knock: 0, quiet: true, ...elStatus(p.element) });
        }
        w.particles.burst(px, e.y + 0.6, pz, 0xffffff, 4, 2, 0.08, 0.3, 1);
      }
    }
    // 5 등 맞대기
    for (const p of w.players) p.backT = this.backPose(w) ? p.backT + dt : 0;
    // 6 짝 던지기: 곰돌·토리가 상호작용을 누른 순간
    w.players.forEach((p, i) => {
      const on = !!p.cmd?.interact;
      if (on && !this.prevAct[i] && !p.downed) this.tryToss(p, w);
      this.prevAct[i] = on;
    });
    // 6 짝 던지기 착지
    for (const p of w.players) {
      if (p.tossT <= 0) continue;
      p.tossT -= dt;
      if (p.tossT <= 0) this.land(p, w);
    }
  }

  /** 6 짝 던지기: 던지는 사람이 상호작용을 누르면 (전투 중, 짝이 가까이) */
  tryToss(thrower: Player, w: World) {
    const T = CONFIG.coopMech.toss;
    if (!T.on || !mechOn() || !T.kinds.includes(thrower.kind) || thrower.tossCd > 0) return false;
    const mate = w.players.find((q) => q !== thrower);
    if (!mate || !this.pair(w) || mate.tossT > 0 || thrower.dist(mate) > T.range) return false;
    if (!w.enemies.some((e) => !e.dead && !e.prop && thrower.dist(e) < T.near)) return false;
    const ang = thrower.aimAngle;
    let tx = thrower.x + Math.sin(ang) * T.dist, tz = thrower.z + Math.cos(ang) * T.dist;
    const s = w.findSolidNear(tx, tz); tx = s.x; tz = s.z;
    mate.tossT = mate.tossDur = T.air;
    mate.tossFrom = { x: mate.x, z: mate.z, y: mate.y };
    mate.tossTo = { x: tx, z: tz };
    mate.iframes = Math.max(mate.iframes, T.air + 0.2);
    thrower.tossCd = T.cd;
    thrower.swing = 1;
    w.particles.burst(mate.x, mate.y + 0.5, mate.z, ELEMENT_COLOR[thrower.element], 12, 3, 0.12, 0.4, 2);
    sfx('toss');
    return true;
  }

  private land(p: Player, w: World) {
    const T = CONFIG.coopMech.toss, to = p.tossTo;
    p.tossT = 0;
    p.body.rotation.x = 0;
    p.setPosition(to.x, to.z, w);
    const thrower = w.players.find((q) => q !== p);
    for (const e of w.enemies) {
      if (e.dead || e.prop || Math.hypot(e.x - p.x, e.z - p.z) > T.radius + e.radius) continue;
      w.damageEnemy(e, T.damage * p.mods.damage, { by: p, element: thrower?.element ?? 'none', kind: 'toss', heavy: true, knock: 6, fromX: p.x, fromZ: p.z });
    }
    w.particles.ring(p.x, p.y + 0.1, p.z, ELEMENT_COLOR[thrower?.element ?? 'none'], T.radius, 28);
    w.particles.burst(p.x, p.y + 0.3, p.z, 0xc09060, 18, 5, 0.14, 0.6, 4);
    w.shake(0.35);
    sfx('tossLand');
  }

  /** 방장: 궁극기를 쓸 때 — 짝 궁극기가 끝난 직후면 바통 터치 */
  onUlt(p: Player, w: World, len: number) {
    const B = CONFIG.coopMech.baton, i = w.players.indexOf(p), j = 1 - i;
    if (i < 0) return;
    if (B.on && mechOn() && w.players[j] && Math.abs(this.t - this.ultEnd[j]) <= B.window) {
      p.batonT = Math.max(len, B.min);
      const o = w.players[j];
      for (const q of [p, o]) {
        w.particles.ring(q.x, q.y + 0.1, q.z, 0xffe070, 2.2, 28);
        w.particles.burst(q.x, q.y + 1, q.z, 0xffffff, 12, 3, 0.1, 0.5, 2);
      }
      sfx('baton');
    }
    this.ultEnd[i] = this.t + len;
  }

  /** 받는 피해 배율 (등 맞대기) */
  takenMul(p: Player) {
    return p.backT >= CONFIG.coopMech.back.delay ? CONFIG.coopMech.back.taken : 1;
  }

  /** 양쪽 화면: 링·줄·빛 테두리 그리기 */
  render(dt: number, w: World) {
    const R = CONFIG.coopMech.ring;
    // 1 공명 링
    let n = 0;
    if (mechOn() && R.on && w.players.length === 2) {
      for (const e of w.enemies) {
        const s = e.status;
        if (s.markT <= 0) continue;
        s.markT = Math.max(0, s.markT - dt);
        if (e.dead || n >= RING_MAX || s.markMax <= 0) continue;
        const k = s.markT / s.markMax, perfect = s.markT <= R.perfect;
        const rad = (e.radius + 0.25) * (1 + k * R.grow);
        this.s.set(rad, 1, rad);
        this.v.set(e.x, e.y + 0.06, e.z);
        this.m.compose(this.v, this.q.identity(), this.s);
        this.rings.setMatrixAt(n, this.m);
        this.c.setHex(perfect ? 0xffffff : ELEMENT_COLOR[s.markEl]);
        if (perfect) this.c.multiplyScalar(1.4 + Math.sin(performance.now() / 40) * 0.4);
        this.rings.setColorAt(n, this.c);
        n++;
      }
    }
    this.rings.count = n;
    if (n) { this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true; }
    // 4 짝 줄
    const P = this.tetherOn(w);
    this.tetherA = Math.max(0, Math.min(1, this.tetherA + (P ? dt * 4 : -dt * 6)));
    const [a, b] = w.players;
    if (this.tetherA > 0 && a && b) {
      const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      this.tether.visible = true;
      this.tether.position.set((a.x + b.x) / 2, Math.max(a.y, b.y) + 0.5, (a.z + b.z) / 2);
      this.tether.rotation.set(0, Math.atan2(-dz, dx), 0);
      const pulse = 1 + Math.sin(performance.now() / 120) * 0.25;
      this.tether.scale.set(L, 1, CONFIG.coopMech.tether.width * 0.6 * pulse);
      const ca = new THREE.Color(ELEMENT_COLOR[a.element]), cb = new THREE.Color(ELEMENT_COLOR[b.element]);
      // PlaneGeometry 꼭짓점: 0 왼위, 1 오른위, 2 왼아래, 3 오른아래 (x가 길이 방향)
      [ca, cb, ca, cb].forEach((c, i) => c.toArray(this.tetherCol, i * 3));
      (this.tether.geometry.getAttribute('color') as THREE.BufferAttribute).needsUpdate = true;
      (this.tether.material as THREE.MeshBasicMaterial).opacity = 0.7 * this.tetherA;
    } else this.tether.visible = false;
    // 5 등 맞대기 빛 테두리 (위치·방향만 보고 양쪽 화면이 같이 계산)
    const pose = this.backPose(w);
    this.backHold = pose ? this.backHold + dt : 0;
    const on = this.backHold >= CONFIG.coopMech.back.delay;
    this.backGlow = Math.max(0, Math.min(1, this.backGlow + (on ? dt * 5 : -dt * 4)));
    this.backs.forEach((m, i) => {
      const p = w.players[i];
      m.visible = this.backGlow > 0 && !!p;
      if (!m.visible || !p) return;
      m.position.set(p.x, p.y + 0.08, p.z);
      m.scale.setScalar(1 + Math.sin(performance.now() / 150) * 0.06);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.8 * this.backGlow;
    });
    if (on && !this.backWas) sfx('backToBack', 0.7);
    this.backWas = on;
    // 6 던져진 짝: 포물선 (방장은 실제 위치, 친구 화면은 받은 y로)
    for (const p of w.players) {
      if (p.tossT <= 0 || !p.tossDur) continue;
      const k = 1 - p.tossT / p.tossDur, f = p.tossFrom, to = p.tossTo;
      p.x = f.x + (to.x - f.x) * k; p.z = f.z + (to.z - f.z) * k;
      p.y = f.y + Math.sin(k * Math.PI) * CONFIG.coopMech.toss.height;
      p.group.position.set(p.x, p.y, p.z);
      p.body.rotation.x = k * Math.PI * 2;
    }
  }
  private prevAct = [false, false];
  private backHold = 0;
  private backWas = false;
}
