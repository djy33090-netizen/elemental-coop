// 🤝 합체 변신 (docs: 불과얼음-합체-시스템-기획).
// 합체 버튼을 누르면 두 캐릭터가 하나가 된다: 1P(몸)가 움직이며 평타·합체 스킬, 2P(탄 사람)가 막기·합체 궁극기.
// 몸은 원래 Player 객체를 그대로 쓰고 능력치만 잠시 바꾼다. 탄 사람은 숨겨 몸 위치에 붙여 두고,
// alive()가 false가 되어 적의 목표·치유·버프 대상에서 빠진다. 수치는 config.merge, 조합 데이터는 content/merges.ts.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import { mergeFor, mergeElements, mergeKey, type MergeDef } from '../content/merges';
import { mergeBasic, mergeMove, statusOf, type MergeCtx, type MZone } from './mergeMoves';
import type { Player } from '../players/Player';
import { wearMerge, shedMerge } from '../players/mergeLook';
import type { PlayerCommand } from '../core/Input';
import type { World } from '../core/World';

const M = () => CONFIG.merge;

/** 몸이 원래 가지고 있던 값 (풀 때 되돌린다) */
interface Saved { maxHp: number; speed: number; armor: number; radius: number; riderMax: number }

export type MergeEnd = 'time' | 'ko' | 'manual' | 'floor';

export class Merge {
  body: Player | null = null;
  rider: Player | null = null;
  def: MergeDef | null = null;
  /** 남은 시간 · 반응으로 늘어난 시간 */
  t = 0;
  added = 0;
  /** 해제 뒤 게이지가 안 차는 시간 · 이번 보스전에 합체한 횟수 */
  cool = 0;
  bossUses = 0;
  intro = 0;
  els: Element[] = [];
  soak = false;
  private elI = 0;
  basicCd = 0;
  skillCd = 0;
  blockT = 0;
  blockAge = 99;
  blockCd = 0;
  ultUsed = false;
  strongNext = false;
  fortT = 0;
  private fortCut = 1;
  private fortInv = false;
  private holdT = 0;
  private aiT = 0;
  zones: MZone[] = [];
  private saved: Saved | null = null;
  /** 몸이 될 플레이어 번호 (Game이 정한다: 혼자면 조작 중인 캐릭터, 둘이면 1P) */
  pickBody: () => number = () => 0;
  /** 탄 사람을 AI가 맡는가 (혼자 할 때) */
  riderAuto: () => boolean = () => false;
  /** 합체·해제 순간 (화면 연출·온라인) */
  onChange: (on: boolean, why?: MergeEnd) => void = () => {};
  /** 막기 성공 (화면 연출·온라인) */
  onBlock: (perfect: boolean) => void = () => {};

  get on() { return !!this.body; }
  isRider(p: Player) { return this.rider === p; }

  private bossFight(w: World) { return w.enemies.some((e) => e.boss && !e.dead); }

  /** 지금 합체할 수 없는 이유 (없으면 null) */
  blocked(w: World): string | null {
    if (this.on) return '이미 합체 중';
    if (this.bossFight(w) && this.bossUses >= M().bossMax) return `보스전 합체는 ${M().bossMax}번까지`;
    return null;
  }

  start(w: World): boolean {
    if (this.blocked(w)) return false;
    const bi = this.pickBody();
    const body = w.players[bi], rider = w.players[1 - bi];
    if (!body || !rider || !body.alive() || !rider.alive()) return false;
    const def = mergeFor(body.kind, rider.kind);
    const { els, soak } = mergeElements(body.element, rider.element);
    this.body = body; this.rider = rider; this.def = def;
    this.els = els; this.soak = soak; this.elI = 0;
    this.t = M().time; this.added = 0; this.intro = M().intro;
    this.basicCd = 0; this.skillCd = 0; this.blockT = 0; this.blockAge = 99; this.blockCd = 0;
    this.ultUsed = false; this.strongNext = false; this.fortT = 0; this.holdT = 0; this.aiT = 0;
    if (this.bossFight(w)) this.bossUses++;
    // 능력치: 체력 합 × 1.2, 이동 속도 × 1.2, 받는 피해 × 0.8, 크기 × 1.35
    this.saved = { maxHp: body.maxHp, speed: body.baseSpeed, armor: body.armor, radius: body.radius, riderMax: rider.maxHp };
    body.maxHp = Math.round((body.maxHp + rider.maxHp) * M().hp);
    body.hp = Math.min(body.maxHp, Math.round((body.hp + rider.hp) * M().hp));
    body.baseSpeed *= M().speed;
    body.armor *= M().taken;
    body.radius *= M().radius;
    body.invulnT = Math.max(body.invulnT, M().intro);
    body.lock = 0; body.dashT = 0;
    rider.riding = true;
    rider.aimHold = null;
    rider.group.visible = false;
    rider.aimMarker.visible = false;
    this.follow();
    w.coopGauge = 0;
    // 🎬 합체 연출: 컷인 + 빛기둥 + 주변 적 살짝 밀기
    w.onFusionUlt(body.x, body.z);
    const [ca, cb] = [ELEMENT_COLOR[body.element === 'none' ? 'water' : body.element], ELEMENT_COLOR[rider.element === 'none' ? 'fire' : rider.element]];
    w.particles.pillar(body.x, body.y, body.z, 1.1, 7, ca, 1.2);
    w.later(0.2, () => w.particles.pillar(body.x, body.y, body.z, 0.8, 8, cb, 1.1));
    w.particles.ring(body.x, 0.2, body.z, 0xffffff, 3, 36);
    for (const e of w.enemies) if (!e.dead && body.dist(e) < 3.2) e.knock(e.x - body.x, e.z - body.z, e.boss ? 1 : 5);
    w.ui.banner(`🤝 합체! ${def.name}`, 2.4);
    sfx('fusion');
    w.shake(0.5);
    w.mergeSeen(mergeKey(body.kind, rider.kind));
    wearMerge(body, rider, def);
    this.onChange(true);
    return true;
  }

  end(w: World, why: MergeEnd) {
    const body = this.body, rider = this.rider, s = this.saved;
    if (!body || !rider || !s) return;
    const ratio = Math.max(0, Math.min(1, body.hp / body.maxHp));
    body.maxHp = s.maxHp; body.baseSpeed = s.speed; body.armor = s.armor; body.radius = s.radius;
    rider.riding = false;
    rider.group.visible = true;
    // 몸 옆 빈자리로 내려놓는다
    const spot = w.findSolidNear(body.x + Math.sin(body.facing + Math.PI / 2), body.z + Math.cos(body.facing + Math.PI / 2));
    rider.setPosition(spot.x, spot.z, w);
    if (why === 'ko') {
      body.hp = Math.max(1, Math.round(body.maxHp * M().koHp));
      rider.hp = Math.max(1, Math.round(rider.maxHp * M().koHp));
      body.stunT = rider.stunT = M().koStun;
    } else {
      body.hp = Math.max(1, Math.round(body.maxHp * ratio));
      rider.hp = Math.max(1, Math.round(rider.maxHp * ratio));
    }
    body.iframes = Math.max(body.iframes, M().splitIframes);
    rider.iframes = Math.max(rider.iframes, M().splitIframes);
    body.tauntT = 0;
    shedMerge(body);
    this.body = this.rider = this.def = null;
    this.saved = null;
    this.zones.length = 0;
    this.blockT = 0; this.fortT = 0;
    if (why !== 'floor') {
      this.cool = M().cooldown;
      w.particles.ring(body.x, 0.2, body.z, 0xffffff, 2.4, 30);
      w.particles.burst(body.x, body.y + 1, body.z, 0xffffff, 20, 4, 0.14, 0.6, 2);
      w.ui.banner(why === 'ko' ? '합체가 풀렸다! 잠깐 어지러워…' : '합체 해제', 1.6);
      sfx('fuse');
    }
    this.onChange(false, why);
  }

  /** 층이 바뀌면: 합체를 풀고 보스전 횟수·대기도 처음부터 */
  reset(w: World) {
    if (this.on) this.end(w, 'floor');
    this.bossUses = 0;
    this.cool = 0;
    this.zones.length = 0;
  }

  /** 반응을 일으키면 1초씩 (최대 30초까지) */
  onReact() {
    if (!this.on) return;
    const room = M().maxTime - M().time - this.added;
    if (room <= 0) return;
    const k = Math.min(room, M().perReact);
    this.added += k; this.t += k;
  }

  /** 몸이 받는 피해를 고친다 (막기·요새). 0 이하면 다 막은 것 */
  hurt(amount: number, w: World) {
    const body = this.body!;
    if (this.intro > 0) return 0;
    if (this.fortT > 0) { if (this.fortInv) return 0; amount *= this.fortCut; }
    if (this.blockT > 0) {
      const B = M().block, perfect = this.blockAge <= B.perfect;
      if (perfect) {
        this.blockCd = Math.min(this.blockCd, B.perfectCd);
        this.strongNext = true;
        w.ui.floatText('완벽한 막기!', body.x, body.y + 2.2, body.z, 'perfect');
        w.particles.ring(body.x, 0.8, body.z, 0xfff6a0, 1.6, 24);
        sfx('perfect', 0.9);
      } else {
        w.ui.floatText('막기', body.x, body.y + 2, body.z, 'block');
        sfx('blocked', 0.7);
      }
      this.onBlock(perfect);
      this.blockT = 0;
      return perfect ? 0 : amount * (1 - B.cut);
    }
    return amount;
  }

  /** 막 쓰러지려는 순간 (몸 체력이 0 이하) */
  ko(w: World) { this.end(w, 'ko'); }

  /** 탄 사람을 몸 위치에 붙인다 */
  private follow() {
    const b = this.body, r = this.rider;
    if (!b || !r) return;
    r.x = b.x; r.y = b.y; r.z = b.z; r.facing = b.facing;
    r.group.position.set(b.x, b.y, b.z);
  }

  private ctx(w: World): MergeCtx {
    const self = this, body = this.body!;
    return {
      body,
      el() { const e = self.els[self.elI % self.els.length]; self.elI++; return e; },
      dmg(base) { return base * M().damage * Math.max(body.mods.damage, self.rider?.mods.damage ?? 1); },
      hit(x, z, r, dmg, o = {}) {
        const el = o.el ?? this.el();
        const st = statusOf(el);
        // ✨ 합체 기술은 잘 보이게: 맞은 자리에 원소 색 번쩍임 + 퍼지는 충격파 (작은 연타는 번쩍임만)
        const col = el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el];
        w.particles.flash(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, col, r * (o.quiet ? 0.8 : 1.1), o.quiet ? 0.25 : 0.4);
        if (!o.quiet) { w.particles.shock(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, col, r * 1.25, 0.5); w.particles.pillar(x, 0, z, r * 0.35, 2.2, col, 0.35); }
        w.explode(x, z, r, dmg / Math.max(0.01, body.mods.damage), el, body, { kind: 'merge', ...st, stun: o.stun ?? (el === 'none' ? 0.3 : undefined), knock: o.knock ?? 1.5, quiet: o.quiet });
      },
      heal(n) { if (n > 0) body.heal(n, w); },
      zone(z) { if (self.zones.length < 12) self.zones.push(z); },
      takeStrong() { const s = self.strongNext; self.strongNext = false; return s; },
      fortify(t, cut, inv) { self.fortT = Math.max(self.fortT, t); self.fortCut = cut; self.fortInv = inv; },
    };
  }

  update(dt: number, w: World) {
    if (this.cool > 0 && !this.on) this.cool -= dt;
    if (!this.on) return;
    const body = this.body!, rider = this.rider!;
    // 둘 중 누가 사라졌으면(층 이동·캐릭터 교체) 바로 푼다
    if (!w.players.includes(body) || !w.players.includes(rider)) { shedMerge(body); this.body = this.rider = null; this.saved = null; return; }
    this.intro = Math.max(0, this.intro - dt);
    this.basicCd = Math.max(0, this.basicCd - dt);
    this.skillCd = Math.max(0, this.skillCd - dt);
    this.blockCd = Math.max(0, this.blockCd - dt);
    this.blockT = Math.max(0, this.blockT - dt);
    this.blockAge += dt;
    this.fortT = Math.max(0, this.fortT - dt);
    this.follow();
    this.tickZones(dt, w);
    // 몸 주변 두 원소 빛 알갱이 (가볍게)
    if (Math.random() < dt * 8) {
      const el = this.els[(Math.random() * this.els.length) | 0], a = Math.random() * Math.PI * 2;
      w.particles.burst(body.x + Math.cos(a) * 0.7, body.y + 0.5 + Math.random(), body.z + Math.sin(a) * 0.7, ELEMENT_COLOR[el === 'none' ? 'water' : el], 1, 0.5, 0.1, 0.6, 1);
    }
    if (this.riderAuto()) this.riderAi(dt, w);
    this.t -= dt;
    if (this.t <= 0) this.end(w, 'time');
  }

  /** 몸(1P)의 공격: 평타 · 합체 스킬 · 꾹 눌러 풀기 */
  bodyAct(p: Player, cmd: PlayerCommand, dt: number, w: World) {
    if (cmd.mergeHeld) { this.holdT += dt; if (this.holdT >= M().unfuseHold) { this.holdT = 0; this.end(w, 'manual'); return; } } else this.holdT = 0;
    if (p.dashT > 0 || this.intro > 0.4) return;
    const c = this.ctx(w);
    if (cmd.fire && this.basicCd <= 0 && p.lock <= 0) { this.basicCd = mergeBasic(c, this.def!.basic, w); p.swing = 1; }
    if ((cmd.skill1 || cmd.skill2 || cmd.skill3) && p.lock <= 0) {
      if (this.skillCd > 0) w.ui.floatText(`${Math.ceil(this.skillCd)}`, p.x, p.y + 2, p.z, 'fail');
      else { mergeMove(c, this.def!.skill, w, false); this.skillCd = M().skillCd; p.lock = 0.2; p.swing = 1; }
    }
    // 혼자 할 때(AI가 탄 사람)는 궁극기를 몸이 직접 쓸 수 있다
    if (cmd.ult && this.riderAuto()) this.ult(w);
  }

  /** 탄 사람(2P)의 입력: 막기 · 합체 궁극기 */
  riderAct(cmd: PlayerCommand, w: World) {
    if (this.riderAuto()) return;
    if (cmd.dodge || cmd.skill1 || cmd.skill2 || cmd.skill3) this.block(w);
    if (cmd.ult) this.ult(w);
  }

  block(w: World) {
    const body = this.body;
    if (!body || this.blockCd > 0) return;
    const B = M().block;
    this.blockT = B.time; this.blockAge = 0; this.blockCd = B.cd;
    for (const e of w.enemies) if (!e.dead && body.dist(e) < B.push) e.knock(e.x - body.x, e.z - body.z, e.boss ? 0.5 : B.pushForce);
    w.particles.ring(body.x, 0.9, body.z, 0xbfe8ff, 1.3, 20);
    w.particles.fx('guard', body.x, body.y, body.z, 1.2);
    sfx('shieldUp', 0.6);
  }

  ult(w: World) {
    const body = this.body;
    if (!body || this.ultUsed || this.intro > 0) return;
    this.ultUsed = true;
    // 2P는 조준하지 않는다: 가장 가까운 적 무리 쪽, 없으면 몸이 보는 쪽
    let best = null as null | { x: number; z: number }, bd = 12;
    for (const e of w.enemies) { if (e.dead || e.untargetable) continue; const d = body.dist(e); if (d < bd) { bd = d; best = e; } }
    if (best) { body.aimAngle = Math.atan2(best.x - body.x, best.z - body.z); body.aimPoint = { x: best.x, z: best.z }; }
    mergeMove(this.ctx(w), this.def!.ult, w, true);
    w.onFusionUlt(body.x, body.z);
    w.ui.banner(`합체 궁극기 — ${this.def!.ult.name}!`, 2.2);
    w.onBark('ult', this.rider ?? body, true);
    w.onBond('fusion');
    sfx('ultRise', 0.9);
  }

  /** 혼자 할 때 AI 2P: 적이 가까우면 막고, 적이 모이면 궁극기 */
  private riderAi(dt: number, w: World) {
    const body = this.body!, R = M().rider;
    this.aiT += dt;
    let near = 0, crowd = 0, boss = false;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable) continue;
      const d = body.dist(e);
      if (d < R.blockNear) near++;
      if (d < R.ultRange) { crowd++; if (e.boss) boss = true; }
    }
    if (near > 0 && this.blockCd <= 0 && Math.random() < dt * 2) this.block(w);
    if (!this.ultUsed && this.intro <= 0 && (this.aiT > R.ultAfter && (crowd >= R.ultCrowd || boss) || (this.t < 3 && crowd > 0))) this.ult(w);
  }

  private tickZones(dt: number, w: World) {
    const body = this.body!;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t -= dt;
      if (z.t <= 0) { this.zones.splice(i, 1); continue; }
      if (z.follow) { z.x = body.x; z.z = body.z; }
      if (z.vx || z.vz) { z.x += (z.vx ?? 0) * dt; z.z += (z.vz ?? 0) * dt; }
      if (z.pull) for (const e of w.enemies) {
        if (e.dead || e.untargetable) continue;
        const d = Math.hypot(e.x - z.x, e.z - z.z);
        if (d < z.r * 1.8 && d > 0.3) e.knock(z.x - e.x, z.z - e.z, (e.boss ? 0.2 : 1) * z.pull * dt * 4);
      }
      if ((z.tick -= dt) > 0) continue;
      z.tick = z.every;
      if (z.strikes) {
        // 원 안 무작위 한 점에 내리친다 (적이 있으면 적에게)
        const es = w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - z.x, e.z - z.z) < z.r);
        const t = es.length ? es[(Math.random() * es.length) | 0] : null;
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * z.r;
        const x = t ? t.x : z.x + Math.cos(a) * rr, zz = t ? t.z : z.z + Math.sin(a) * rr;
        w.particles.pillar(x, 0, zz, 0.45, 4, z.color, 0.35);
        w.particles.flash(z.x, 0.05, z.z, z.color, z.r, z.every + 0.1);
        if (z.dmg > 0) this.ctx(w).hit(x, zz, 1.2, z.dmg, { stun: z.stun, knock: z.push ? 4 : 1, quiet: true });
      } else {
        w.particles.flash(z.x, 0.05, z.z, z.color, z.r, z.every + 0.1);
        w.particles.ring(z.x, 0.15, z.z, z.color, z.r, 12);
        if (z.dmg > 0) this.ctx(w).hit(z.x, z.z, z.r, z.dmg, { stun: z.stun, knock: z.push ? 4 : 0.5, quiet: true });
      }
      if (z.heal && Math.hypot(body.x - z.x, body.z - z.z) < z.r + 0.5) body.heal(z.heal, w);
    }
  }

  /** 친구 화면: 방장이 보낸 합체 상태를 따라간다 (기술·피해는 방장이 계산하고, 연출은 이미 따로 온다) */
  applyNet(a: number[] | null, w: World) {
    if (!a) {
      if (!this.on) return;
      const r = this.rider!;
      r.riding = false; r.group.visible = true;
      shedMerge(this.body!);
      this.body = this.rider = this.def = null;
      this.onChange(false);
      return;
    }
    const bi = a[0], body = w.players[bi], rider = w.players[1 - bi];
    if (!body || !rider) return;
    if (!this.on) {
      this.body = body; this.rider = rider;
      this.def = mergeFor(body.kind, rider.kind);
      this.els = mergeElements(body.element, rider.element).els;
      rider.riding = true; rider.group.visible = false;
      w.mergeSeen(mergeKey(body.kind, rider.kind));
      wearMerge(body, rider, this.def);
      this.onChange(true);
    }
    this.t = a[1]; this.blockCd = a[2]; this.ultUsed = a[3] === 1; this.blockT = a[4] ? 0.1 : 0; this.skillCd = a[5];
    this.follow();
  }

  /** 온라인: 친구 화면용 상태 [조합 번호, 몸 번호, 남은 시간, 막기 대기, 궁극기 썼나, 막는 중, 스킬 대기] */
  net(w: World): number[] | null {
    if (!this.on) return null;
    return [w.players.indexOf(this.body!), Math.round(this.t * 10) / 10, Math.round(this.blockCd * 10) / 10, this.ultUsed ? 1 : 0, this.blockT > 0 ? 1 : 0, Math.round(this.skillCd * 10) / 10];
  }
}
