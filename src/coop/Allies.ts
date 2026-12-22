// 🤝 동료 NPC: 지역에 먼저 와서 싸우고 있는 새싹반 친구(캐릭터 그대로 + AI)와 마을 의용대(약한 근접).
// 처음엔 방어선을 지키다가 플레이어가 가까이 오면 합류해 따라온다. 쓰러지면 짧게 부활시킬 수 있고, 지역이 끝나면 먼저 떠난다.
import { hasPath, allyPathFlags, refreshLoadout } from '../content/paths';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import { Actor } from '../entities/Actor';
import type { Enemy } from '../entities/Enemy';
import { createPlayer, charDef, CHARACTERS, type CharacterId } from '../content/characters';
import type { Player } from '../players/Player';
import { PartnerAI } from './Partner';
import { TREE_STEPS, DUELS, type TreeFlag } from '../content/skilltree';
import { ALLY_PLAN } from '../content/resonance';
import type { RegionId } from '../content/regions';
import { voxelMaterial } from '../core/Voxel';

export type AllyState = 'guard' | 'follow' | 'down' | 'leave' | 'gone';
const STATES: AllyState[] = ['guard', 'follow', 'down', 'leave', 'gone'];

/** 의용대: 원소 없는 주민. 붙어서 때린다 */
export class Militia extends Actor {
  cd = 0;
  animT = 0;
  moving = false;
  swing = 0;
  private legs: THREE.Object3D[] = [];
  constructor(color: number) {
    super(voxelMaterial());
    this.radius = 0.3;
    const m = new THREE.MeshLambertMaterial({ color });
    const dark = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).multiplyScalar(0.7) });
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      o.position.set(x, y, z);
      o.castShadow = true;
      return o;
    };
    this.body.add(box(0.42, 0.42, 0.34, m, 0, 0.55, 0), box(0.38, 0.34, 0.34, m, 0, 0.95, 0.02),
      box(0.1, 0.16, 0.06, dark, -0.11, 1.18, 0), box(0.1, 0.16, 0.06, dark, 0.11, 1.18, 0),
      // 의용대 띠 (초록 완장)
      box(0.44, 0.08, 0.36, new THREE.MeshLambertMaterial({ color: 0x5ac070 }), 0, 0.62, 0),
      // 나무 막대
      box(0.06, 0.06, 0.6, new THREE.MeshLambertMaterial({ color: 0x8a6030 }), 0.26, 0.6, 0.25));
    const eye = new THREE.MeshBasicMaterial({ color: 0x1a1420 });
    this.body.add(box(0.05, 0.06, 0.02, eye, -0.08, 0.98, 0.19), box(0.05, 0.06, 0.02, eye, 0.08, 0.98, 0.19));
    for (const x of [-0.11, 0.11]) { const l = box(0.12, 0.32, 0.14, dark, x, 0.16, 0); this.legs.push(l); this.body.add(l); }
  }
  pose(dt: number, down: boolean) {
    this.animT += dt;
    this.swing = Math.max(0, this.swing - dt * 4);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.facing;
    this.body.rotation.x = down ? -Math.PI / 2 * 0.95 : this.swing * 0.4;
    this.body.position.y = down ? 0.15 : 0;
    const k = this.moving && !down ? 0.7 : 0;
    this.legs[0].rotation.x = Math.sin(this.animT * 11) * k;
    this.legs[1].rotation.x = -Math.sin(this.animT * 11) * k;
  }
}

export interface Ally {
  kind: CharacterId | 'militia';
  name: string;
  color: number;
  p: Player | null;
  m: Militia | null;
  state: AllyState;
  hx: number; hz: number;
  reviveT: number;
  leaveT: number;
  ai: PartnerAI | null;
  /** 친구 화면이 부드럽게 따라갈 목표 */
  tx: number; ty: number; tz: number;
  /** 벽에 막힘 검사: 마지막 위치·멈춘 시간·안 보인 시간 */
  sx?: number; sz?: number; stuckT?: number; hideT?: number;
}

const actor = (a: Ally): Actor => (a.p ?? a.m)!;
const hpOf = (a: Ally) => actor(a).hp;

/** 레벨에 맞는 동료 스킬: 저절로 배우는 것(궁극기 빼고) + 레벨 수만큼 스킬 갈래 앞쪽 */
function allyFlags(level: number, kind: CharacterId): TreeFlag[] {
  // 🛤️ 길 캐릭터: 기본 길로
  if (hasPath(kind)) return allyPathFlags(kind, level);
  const out: TreeFlag[] = TREE_STEPS.filter((s) => s.lv <= level && s.flag !== 'ult').map((s) => s.flag);
  const skills = DUELS.filter((d) => d.cat === 'skill' && d.minLv <= level);
  skills.slice(0, Math.max(0, Math.floor((level - 1) / 2))).forEach((d) => out.push(d.a));
  return out;
}

export class Allies {
  list: Ally[] = [];
  /** 말풍선 (온라인: 친구 화면에도) */
  onSay: (i: number, text: string) => void = () => {};
  private key = '';

  constructor(private w: World) {}

  /** 지역 시작: 표대로 동료를 방어선(출발 방 다음 방)에 세운다 */
  spawn(region: RegionId, pair: CharacterId[], level: number) {
    this.clear();
    const w = this.w, plan = ALLY_PLAN[region], d = w.dungeon;
    if (!plan || !d) return;
    const room = d.rooms[Math.min(d.rooms.length - 1, CONFIG.allies.guardRoom)] ?? d.rooms[0];
    const mates = plan.mates.filter((k) => !pair.includes(k)).slice(0, plan.max);
    const A = CONFIG.allies;
    const nMil = plan.militia.length ? Math.min(plan.militia.length, A.militiaMin + Math.floor(Math.random() * (A.militiaMax - A.militiaMin + 1))) : 0;
    const specs: { kind: CharacterId | 'militia'; name: string; color: number }[] = [
      ...mates.map((k) => ({ kind: k, name: charDef(k).name, color: charDef(k).stats.color })),
      ...plan.militia.slice(0, nMil),
    ].map((s) => ({ kind: (s as { kind?: CharacterId }).kind ?? 'militia', name: s.name, color: s.color }));
    specs.forEach((s, i) => {
      const a = Math.PI * 2 * (i / Math.max(1, specs.length));
      const pos = w.findSolidNear(Math.round(room.cx + Math.sin(a) * 2), Math.round(room.cz + Math.cos(a) * 2));
      this.add(s.kind, s.name, s.color, pos.x, pos.z, level);
    });
    this.key = this.makeKey();
  }

  /** 최종전: 남은 새싹반 넷이 한꺼번에 달려온다 */
  runIn(pair: CharacterId[], level: number, x: number, z: number) {
    const w = this.w;
    const mates = CHARACTERS.map((c) => c.id).filter((k) => !pair.includes(k) && !this.list.some((a) => a.kind === k && a.state !== 'gone'));
    mates.forEach((k, i) => {
      const a = Math.PI * 2 * (i / mates.length);
      const pos = w.findSolidNear(Math.round(x + Math.sin(a) * 6), Math.round(z + Math.cos(a) * 6));
      const al = this.add(k, charDef(k).name, charDef(k).stats.color, pos.x, pos.z, level);
      al.state = 'follow';
      w.particles.burst(pos.x, 1, pos.z, al.color, 30, 4, 0.2, 0.8, 3);
    });
    this.key = this.makeKey();
  }

  private add(kind: CharacterId | 'militia', name: string, color: number, x: number, z: number, level: number): Ally {
    const w = this.w, A = CONFIG.allies;
    const al: Ally = { kind, name, color, p: null, m: null, state: 'guard', hx: x, hz: z, reviveT: 0, leaveT: 0, ai: null, tx: x, ty: 0, tz: z };
    if (kind === 'militia') {
      const m = new Militia(color);
      m.hp = m.maxHp = A.militiaHp;
      al.m = m;
      m.x = x; m.z = z; m.y = w.grid.topHeight(Math.round(x), Math.round(z));
      w.scene.add(m.group);
    } else {
      const p = createPlayer(kind, 2 + this.list.length);
      p.maxHp = p.hp = Math.round(p.maxHp * A.mateHp);
      p.mods.damage *= A.mateDamage;
      for (const f of allyFlags(level, p.kind)) p.tree.add(f);
      refreshLoadout(p);
      p.setPosition(x, z, w);
      p.aimMarker.visible = false;
      al.p = p;
      al.ai = new PartnerAI(w, () => 0, () => p, () => this.leadFor(al));
      al.ai.mode = 'wait';
      w.scene.add(p.group);
    }
    this.list.push(al);
    return al;
  }

  /** 팀 레벨이 오르면 새싹반 동료도 같이 배운다 */
  syncLevel(level: number) {
    for (const a of this.list) if (a.p) { for (const f of allyFlags(level, a.p.kind)) a.p.tree.add(f); refreshLoadout(a.p); }
  }

  /** 가장 가까운 살아 있는 플레이어 */
  private leadFor(a: Ally): Player | undefined {
    const o = actor(a);
    let best: Player | undefined, bd = 1e9;
    for (const p of this.w.players) {
      if (!p.alive()) continue;
      const d = p.dist(o);
      if (d < bd) { bd = d; best = p; }
    }
    return best ?? this.w.players[0];
  }

  /** 지역이 끝났다: 다음 지역으로 먼저 떠난다 */
  leave() {
    for (const a of this.list) if (a.state !== 'gone') { a.state = 'leave'; a.leaveT = CONFIG.allies.leaveTime; }
  }

  clear() {
    for (const a of this.list) this.remove(a);
    this.list = [];
    this.key = '';
  }

  private remove(a: Ally) {
    const s = this.w.scene;
    if (a.p) { s.remove(a.p.group); s.remove(a.p.aimMarker); if (a.p.streamFx) s.remove(a.p.streamFx); }
    if (a.m) s.remove(a.m.group);
  }

  /** 근처(합심기 거리)에 있는 깨어 있는 동료 수 */
  nearCount(x: number, z: number, r = CONFIG.allies.near) {
    let n = 0;
    for (const a of this.list) if ((a.state === 'follow' || a.state === 'guard') && Math.hypot(actor(a).x - x, actor(a).z - z) <= r) n++;
    return n;
  }
  /** 근처 동료들 (합심기 원 그리기) */
  near(x: number, z: number, r = CONFIG.allies.near) {
    return this.list.filter((a) => (a.state === 'follow' || a.state === 'guard') && Math.hypot(actor(a).x - x, actor(a).z - z) <= r);
  }
  pos(a: Ally) { return actor(a); }

  say(i: number, text: string) {
    const a = this.list[i];
    if (!a) return;
    const o = actor(a);
    this.w.ui.floatText(`${a.name}: ${text}`, o.x, o.y + 2.2, o.z, 'ally-say');
  }

  private speak(i: number, text: string) { this.say(i, text); this.onSay(i, text); }

  /** 방장(혼자) 쪽 매 프레임 */
  update(dt: number) {
    const w = this.w, A = CONFIG.allies;
    if (!w.grid) return;
    this.list.forEach((a, i) => {
      if (a.state === 'gone') return;
      const o = actor(a);
      const lead = this.leadFor(a);
      // 떠나는 중: 걸어 나가며 흐려진다
      if (a.state === 'leave') {
        a.leaveT -= dt;
        o.group.position.y += dt * 1.5;
        if (a.leaveT <= 0) {
          w.particles.burst(o.x, o.y + 1, o.z, a.color, 16, 2, 0.15, 0.6, -2);
          this.remove(a);
          a.state = 'gone';
        }
        return;
      }
      // 쓰러짐: 플레이어가 곁에 있으면 짧게 부활
      if (a.state === 'down') {
        const helper = w.players.find((p) => p.alive() && p.dist(o) < 1.6);
        if (helper) {
          a.reviveT += dt;
          if (Math.floor(a.reviveT * 6) !== Math.floor((a.reviveT - dt) * 6)) w.particles.ring(o.x, o.y + 0.1, o.z, 0x9effa0, 0.9 * (a.reviveT / A.reviveTime), 14);
          if (a.reviveT >= A.reviveTime) {
            a.state = 'follow';
            o.hp = Math.round(o.maxHp * A.reviveHp);
            if (a.p) a.p.downed = false;
            sfx('revive', 0.7);
            w.ui.floatText(`${a.name} 일어났다!`, o.x, o.y + 1.8, o.z, 'heal');
          }
        } else a.reviveT = Math.max(0, a.reviveT - dt * 0.5);
        if (a.p) a.p.update(dt, w, a.ai!.read()); else a.m!.pose(dt, true);
        return;
      }
      // 합류
      if (a.state === 'guard' && lead && lead.dist(o) < A.joinDist) {
        a.state = 'follow';
        if (a.ai) a.ai.mode = 'follow';
        sfx('allyJoin');
        w.particles.burst(o.x, o.y + 1, o.z, a.color, 18, 2.5, 0.15, 0.6, 2);
        this.speak(i, a.kind === 'militia' ? '새싹반이다! 같이 가자!' : ['와 줬구나! 같이 막자!', '여긴 우리가 지켰어, 앞으로 가!'][i % 2]);
        w.onBark('allyJoin');
      }
      // 너무 멀어지면 (문 건너편 등) 따라온 것으로 친다
      // 🧱 벽에 막혀 못 따라오면 (멈춘 채 멀거나, 오래 안 보이면) 곁으로 옮긴다
      if (a.state === 'follow' && lead && this.stuck(a, o, lead, dt)) {
        const pos = w.findSolidNear(Math.round(lead.x - Math.sin(lead.facing) * 1.5), Math.round(lead.z - Math.cos(lead.facing) * 1.5));
        w.particles.burst(o.x, o.y + 0.8, o.z, 0xffffff, 14, 2, 0.12, 0.5, -1);
        if (a.p) a.p.setPosition(pos.x, pos.z, w); else { o.x = pos.x; o.z = pos.z; o.y = w.grid.topHeight(Math.round(pos.x), Math.round(pos.z)); }
        w.particles.burst(o.x, o.y + 0.8, o.z, 0xffffff, 14, 2, 0.12, 0.5, -1);
        a.sx = o.x; a.sz = o.z; a.stuckT = 0; a.hideT = 0;
      }
      if (a.p) {
        const c = a.ai!.read();
        c.ult = false; c.interact = false;
        a.p.update(dt, w, c);
        a.p.updateShield(dt, w.scene);
        a.p.aimMarker.visible = false;
      } else this.militia(a, dt, lead);
      // 마물에게 붙어 있으면 다친다 (동료는 적이 따로 노리지 않는 대신)
      let hurt = 0;
      for (const e of w.enemies) {
        if (e.dead || e.spawnT > 0 || e.status.frozen > 0 || e.stun > 0) continue;
        if (Math.hypot(e.x - o.x, e.z - o.z) < e.radius + o.radius + 0.35) hurt += A.contactDps * (e.boss ? 2 : 1) * (e.elite ? 1.5 : 1);
      }
      if (hurt > 0 && (!a.p || a.p.iframes <= 0)) {
        o.hp -= hurt * dt * (a.p ? a.p.armor * a.p.damageTakenMul() : 1);
        o.flash = Math.max(o.flash, 0.05);
        if (o.hp <= 0) {
          o.hp = 0;
          a.state = 'down';
          a.reviveT = 0;
          if (a.p) a.p.downed = true;
          sfx('allyDown');
          this.speak(i, '도와줘…!');
        }
      }
    });
  }

  /** 따라오는 동료가 벽에 막혔나: 0.5초마다 얼마나 움직였는지 보고, 멀리서 거의 제자리면 막힌 것 */
  private stuck(a: Ally, o: Actor, lead: Player, dt: number) {
    const A = CONFIG.allies, d = lead.dist(o);
    if (d > A.warpDist) return true;
    if (d <= A.catchUp) { a.stuckT = 0; a.hideT = 0; a.sx = o.x; a.sz = o.z; return false; }
    a.hideT = this.w.lineOfSight(o.x, o.z, lead.x, lead.z, 0.8) ? 0 : (a.hideT ?? 0) + dt;
    a.stuckT = (a.stuckT ?? 0) + dt;
    if (a.sx === undefined || Math.hypot(o.x - a.sx, o.z - (a.sz ?? 0)) > A.stuckMove) { a.sx = o.x; a.sz = o.z; a.stuckT = 0; }
    // 싸우느라 서 있는 건 막힌 게 아니다: 안 보이거나 많이 멀 때만
    return (a.stuckT >= A.stuckTime && (a.hideT > 0 || d > A.catchUp * 2)) || a.hideT >= A.farTime;
  }

  private militia(a: Ally, dt: number, lead: Player | undefined) {
    const w = this.w, m = a.m!, A = CONFIG.allies;
    m.cd -= dt;
    let tgt: Enemy | null = null, td = 1e9;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable || e.spawnT > 0) continue;
      const d = m.dist(e);
      if (d < td && d < (a.state === 'guard' ? 6 : 9)) { tgt = e; td = d; }
    }
    let mx = 0, mz = 0;
    if (tgt) {
      m.faceTo(tgt.x, tgt.z);
      if (td > tgt.radius + m.radius + 0.4) { mx = (tgt.x - m.x) / td; mz = (tgt.z - m.z) / td; }
      else if (m.cd <= 0) {
        m.cd = A.militiaCd;
        m.swing = 1;
        w.damageEnemy(tgt, A.militiaDamage, { element: 'none', kind: 'militia', src: 'militia', knock: 1, fromX: m.x, fromZ: m.z, quiet: true });
      }
    } else if (a.state === 'follow' && lead) {
      const d = m.dist(lead);
      if (d > 2.5) { mx = (lead.x - m.x) / d; mz = (lead.z - m.z) / d; m.faceTo(lead.x, lead.z); }
    } else if (a.state === 'guard') {
      const d = Math.hypot(a.hx - m.x, a.hz - m.z);
      if (d > 0.6) { mx = (a.hx - m.x) / d; mz = (a.hz - m.z) / d; }
    }
    m.moving = !!(mx || mz);
    if (m.moving) {
      const nx = Math.round(m.x + mx * 0.6), nz = Math.round(m.z + mz * 0.6);
      if (!w.grid.isHole(nx, nz)) m.move(w.grid, mx * A.militiaSpeed * dt, mz * A.militiaSpeed * dt);
    }
    m.physics(dt, w.grid, false);
    m.y = m.footTop(w.grid);
    m.pose(dt, false);
  }

  // ───── 온라인 ─────
  private makeKey() { return this.list.map((a) => `${a.kind}:${a.color}:${a.name}`).join('|'); }
  /** 방장 → 친구: 모습 목록(바뀔 때만 다시 만든다) + 위치·상태 */
  net() {
    return {
      k: this.key,
      a: this.list.map((a) => {
        const o = actor(a);
        return [Math.round(o.x * 100) / 100, Math.round(o.y * 100) / 100, Math.round(o.z * 100) / 100, Math.round(o.facing * 100) / 100, STATES.indexOf(a.state),
          (a.p?.moving ?? a.m!.moving) ? 1 : 0, Math.round((a.p?.swing ?? a.m!.swing) * 10) / 10, Math.round((hpOf(a) / o.maxHp) * 100)];
      }),
    };
  }
  /** 친구 화면: 받은 상태로 모습만 */
  applyNet(n: { k: string; a: number[][] } | undefined, dt: number) {
    if (!n) return;
    const w = this.w;
    if (n.k !== this.key) {
      this.clear();
      if (n.k) for (const s of n.k.split('|')) {
        const [kind, color, name] = s.split(':');
        this.add(kind as CharacterId | 'militia', name, Number(color), 0, 0, 1);
      }
      this.key = n.k;
    }
    n.a.forEach((v, i) => {
      const a = this.list[i];
      if (!a) return;
      a.tx = v[0]; a.ty = v[1]; a.tz = v[2];
      const st = STATES[v[4]];
      if (st === 'gone' && a.state !== 'gone') this.remove(a);
      a.state = st;
      const o = actor(a);
      o.facing = v[3];
      if (a.p) { a.p.moving = v[5] === 1; a.p.swing = Math.max(a.p.swing, v[6]); a.p.downed = st === 'down'; }
      else { a.m!.moving = v[5] === 1; a.m!.swing = Math.max(a.m!.swing, v[6]); }
    });
    void w;
    this.tick(dt);
  }
  /** 친구 화면: 매 프레임 목표로 부드럽게 */
  tick(dt: number) {
    const k = Math.min(1, dt * 14);
    for (const a of this.list) {
      if (a.state === 'gone') continue;
      const o = actor(a);
      if (Math.hypot(a.tx - o.x, a.tz - o.z) > 4) { o.x = a.tx; o.z = a.tz; o.y = a.ty; }
      o.x += (a.tx - o.x) * k; o.y += (a.ty - o.y) * k; o.z += (a.tz - o.z) * k;
      if (a.p) { a.p.puppet(dt); a.p.aimMarker.visible = false; } else a.m!.pose(dt, a.state === 'down');
    }
  }
}
