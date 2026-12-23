import { emptyCommand, type InputSource, type PlayerCommand } from '../core/Input';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { CONFIG } from '../config';
import type { Touch } from '../content/gimmicks';

const S2 = Math.SQRT1_2;

/**
 * 1인 모드의 AI 동료. 키보드/패드처럼 PlayerCommand를 만들어 낸다.
 * follow: 따라오며 싸움 / wait: 그 자리에서 움직이지 않고 싸움
 * 안 풀린 압력판 위에 서 있으면 모드와 상관없이 자리를 지킨다 (1인으로 두 발판 밟기)
 */
export class PartnerAI implements InputSource {
  readonly label = 'AI';
  mode: 'follow' | 'wait' = 'follow';
  private ultLatch = false;
  private skillT = 0;
  private strafe = 1;

  /** me/lead를 주면 동료 NPC용 (w.players 밖의 캐릭터가 가장 가까운 플레이어를 따른다) */
  constructor(private w: World, private idx: () => number, private meFn?: () => Player | undefined, private leadFn?: () => Player | undefined) {}
  private artT = 0;
  private getMe() { return this.meFn ? this.meFn() : this.w.players[this.idx()]; }
  private getLead() { return this.leadFn ? this.leadFn() : this.w.players[1 - this.idx()]; }

  private toScreen(wx: number, wz: number, c: PlayerCommand) {
    const l = Math.hypot(wx, wz);
    if (l < 1e-3) return;
    wx /= l; wz /= l;
    c.moveX = (wx - wz) * S2;
    c.moveY = (-wx - wz) * S2;
  }

  /** 켜진 반응 문 중 내 몫(아직 안 켜진 원소)이 남은 것 · 그 문 칸 */
  private doorHelp(me: Player, lead: Player): { x: number; z: number; melee: boolean } | null {
    const gm = this.w.dungeon.gimmicks, g = this.w.grid;
    const mine: Touch = me.element !== 'none' ? me.element : me.kind === 'warrior' ? 'heavy' : lead.element;
    for (const d of gm.list) {
      if (d.kind !== 'rdoor' || !d.icons) continue;
      const st = gm.state(d);
      if (st !== 'litA' && st !== 'litB') continue;
      const need = d.icons[st === 'litA' ? 1 : 0];
      if (need !== mine || Math.hypot(d.x - lead.x, d.z - lead.z) > 8 || Math.hypot(d.x - me.x, d.z - me.z) > 14) continue;
      // 문 칸 중 나와 가장 가까운 칸
      let best = { x: d.x, z: d.z }, bd = 1e9;
      for (const i of d.cells ?? []) { const x = i % g.w, z = Math.floor(i / g.w), dd = Math.hypot(x - me.x, z - me.z); if (dd < bd) { bd = dd; best = { x, z }; } }
      return { ...best, melee: !!me.def.ai.melee };
    }
    return null;
  }

  read(): PlayerCommand {
    const c = emptyCommand();
    const w = this.w;
    const me = this.getMe();
    const lead = this.getLead();
    if (!me || !lead || !me.alive() || !w.grid) return c;
    this.skillT -= 1 / 60;
    // 🎒 아티팩트: 적이 모였거나 누가 다쳤을 때 (가끔만 살핀다)
    this.artT -= 1 / 60;
    if (this.artT <= 0) {
      this.artT = CONFIG.artifacts.aiEvery;
      const k = w.artifacts.aiPick(me, w);
      if (k === 0) c.art1 = true; else if (k === 1) c.art2 = true;
    }

    // 쓰러진 동료 살리기가 최우선
    if (lead.downed) {
      const d = me.dist(lead);
      if (d > 1.2) this.go(lead.x - me.x, lead.z - me.z, c);
      c.interact = d < 1.6;
      return c;
    }
    // 동료가 합체 궁극기를 부르면 같이 누른다
    const pend = w.fusion.pending;
    if (pend && pend.p === lead && !this.ultLatch && me.dist(lead) < 4) { c.ult = true; this.ultLatch = true; }
    if (!pend) this.ultLatch = false;
    if (pend && pend.p === lead && me.dist(lead) >= 3.5) { this.go(lead.x - me.x, lead.z - me.z, c); return c; }

    // 🤝 보스 협동 기믹: 보스가 정해 준 내 몫 (둥지 하나 맡기·피뢰침 밟기·미끼 피하기 등). 동료 NPC는 하지 않는다
    if (!this.meFn) {
      for (const e of w.enemies) {
        if (!e.boss || e.dead) continue;
        const duty = e.aiDuty(me, lead, w);
        if (!duty) continue;
        const d = Math.hypot(duty.x - me.x, duty.z - me.z);
        if (d > (duty.near ?? 0.8)) this.go(duty.x - me.x, duty.z - me.z, c);
        else if (duty.near && duty.near > 3 && d < duty.near - 2) this.go(me.x - duty.x, me.z - duty.z, c);
        if (duty.aim && !duty.aim.dead) {
          c.aimWorld = { x: duty.aim.x, z: duty.aim.z };
          c.fire = !me.def.ai.melee || me.dist(duty.aim) < 2.6;
          if (this.skillT <= 0 && me.dist(duty.aim) < 9) {
            const use = me.def.ai.skill({ td: me.dist(duty.aim), near: 1, ready: [me.slots[1].cd <= 0 && !me.locked(1), me.slots[2].cd <= 0 && !me.locked(2)] });
            if (use) { if (use[0] === 1) c.skill1 = true; else c.skill2 = true; this.skillT = use[1]; }
          }
        }
        return c;
      }
    }
    // 내가 피해를 줄 수 있는 가장 가까운 적
    let tgt: Enemy | null = null, td = 1e9;
    let near = 0;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable) continue;
      const d = me.dist(e);
      if (d < 3) near++;
      if (e.immune === me.element) continue;
      if (e.boss && e.resist[me.element] < 0.5 && w.enemies.some((o) => o.boss && !o.dead && o !== e)) continue;
      if (d < td && d < 13 && w.lineOfSight(me.x, me.z, e.x, e.z, 0.8)) { tgt = e; td = d; }
    }

    // 🚪 반응 문: 짝이 한쪽 원소를 켜 두면, 나머지 원소를 내가 한 번 닿게 한다
    if ((!tgt || td > 6) && !this.meFn && w.dungeon) {
      const door = this.doorHelp(me, lead);
      if (door) {
        c.aimWorld = { x: door.x, z: door.z };
        const d = Math.hypot(door.x - me.x, door.z - me.z), reach = door.melee ? 1.4 : 5;
        if (d > reach) this.go(door.x - me.x, door.z - me.z, c); else c.fire = true;
        return c;
      }
    }
    // 🔥 근처에 적이 없으면 꺼진 횃불에 불을 붙인다 (불·번개 캐릭터)
    if ((!tgt || td > 8) && !this.meFn && (me.element === 'fire' || me.element === 'lightning') && w.dungeon) {
      let best: { x: number; z: number } | null = null, bd = 10;
      for (const t of w.dungeon.torches) {
        if (t.lit) continue;
        const d = Math.hypot(t.f.x - me.x, t.f.z - me.z);
        if (d < bd && Math.hypot(t.f.x - lead.x, t.f.z - lead.z) < 12 && w.lineOfSight(me.x, me.z, t.f.x, t.f.z, 0.5)) { bd = d; best = t.f; }
      }
      if (best) {
        c.aimWorld = { x: best.x, z: best.z };
        c.fire = true;
        if (bd > 6) this.go(best.x - me.x, best.z - me.z, c);
        return c;
      }
    }
    let mx = 0, mz = 0;
    const dl = me.dist(lead);
    // 동료가 강(액체·구멍) 건너편에 있으면 각자의 방법으로 건넌다
    // 다리(얼음·통나무·징검돌) 위에 서 있으면 멈추지 말고 끝까지 건넌다
    const onBridge = w.grid.isLiquid(Math.round(me.x), Math.round(me.z));
    if ((!tgt || dl > 7) && this.mode === 'follow' && (onBridge ? dl > 1.6 : dl > 3.5 && this.blocked(me.x, me.z, lead.x, lead.z)) && this.cross(me, lead, c)) return c;
    const hold = this.mode === 'wait' || !!w.dungeon?.onLivePlate(me.x, me.z);
    // 🧱 동료가 벽(건물·방 모서리) 건너편이면 곧장 가지 말고 길을 따라간다. 그래도 오래 못 따라오면 곁으로 옮긴다
    if (this.mode === 'follow' && !this.meFn && !hold) {
      if (this.unstick(me, lead)) return c;
      if (dl > 3.5 && !(tgt && td < 6 && dl < 8) && w.dungeon && !w.dungeon.paths.straight(me.x, me.z, lead.x, lead.z, me.stepUp, false) && this.followPath(me, lead, c)) {
        if (tgt) { c.aimWorld = { x: tgt.x, z: tgt.z }; c.fire = !me.def.ai.melee || td < 2.4; }
        return c;
      }
    }
    if (this.mode === 'follow') {
      if (dl > 5) { mx += (lead.x - me.x) / dl * 1.5; mz += (lead.z - me.z) / dl * 1.5; }
      else if (dl < 1.6) { mx -= (lead.x - me.x) / dl; mz -= (lead.z - me.z) / dl; }
    }
    if (tgt) {
      c.aimWorld = { x: tgt.x, z: tgt.z };
      c.fire = true;
      const ai = me.def.ai;
      if (ai.melee) {
        // 근접: 붙어서 벤다
        c.fire = td < 2.4;
        if (td > 1.5 && (this.mode === 'follow' ? dl < 9 : td < 4)) { mx += (tgt.x - me.x) / td * 1.4; mz += (tgt.z - me.z) / td * 1.4; }
      } else {
        const keep = ai.keep;
        if (td < keep - 1.5) { mx -= (tgt.x - me.x) / td; mz -= (tgt.z - me.z) / td; }
        else if (td > 10 && this.mode === 'follow' && dl < 7) { mx += (tgt.x - me.x) / td * 0.6; mz += (tgt.z - me.z) / td * 0.6; }
      }
      // 스킬 (캐릭터 데이터가 언제 쓸지 정한다)
      if (this.skillT <= 0) {
        const use = ai.skill({ td, near, ready: [me.slots[1].cd <= 0 && !me.locked(1), me.slots[2].cd <= 0 && !me.locked(2)] });
        if (use) { if (use[0] === 1) c.skill1 = true; else c.skill2 = true; this.skillT = use[1]; }
        // 🆕 세 번째 스킬: 적이 둘 이상 가깝거나 보스면 (자기 주변형은 가까울 때만)
        else if (me.slots[3] && me.slots[3].cd <= 0 && !me.locked(3)) {
          const sh = me.slots[3].def.aim, self = sh?.kind === 'self';
          if ((self ? td < (sh?.radius ?? 3) : td < (sh?.range ?? 8)) && (near >= 2 || tgt.boss)) { c.skill3 = true; this.skillT = 1.2; }
        }
      }
      // 궁극기: 적이 모여 있거나 보스
      if (me.ultReady() && !w.fusion.fusionPossible(me, w)) {
        const crowd = w.enemies.filter((e) => !e.dead && Math.hypot(e.x - tgt!.x, e.z - tgt!.z) < 4).length;
        if (crowd >= 3 || tgt.boss) c.ult = true;
      }
    }
    if (hold) return c;
    if (mx || mz) this.go(mx, mz, c);
    if (near >= 2 && me.dodgeCd <= 0 && Math.random() < 0.02) c.dodge = true;
    return c;
  }

  /** me에서 to 쪽으로 3칸 안에 구멍(녹은 액체 포함)이 있나 */
  private blocked(x: number, z: number, tx: number, tz: number) {
    const d = Math.hypot(tx - x, tz - z) || 1;
    for (let s = 0.6; s <= Math.min(3, d); s += 0.3) if (this.w.grid.isHole(Math.round(x + ((tx - x) / d) * s), Math.round(z + ((tz - z) / d) * s))) return true;
    return false;
  }

  private path: number[] = [];
  /** 다음 길찾기 시각 (게임 시간) */
  private pathT = 0;

  /** 강 건너기: 걸어갈 길(다리·얼음)이 있으면 따라가기 → 통나무 쓰러뜨리기 → 대시·회피·점멸 → 동료 쪽으로 쏘기(얼리기·증발·징검돌) */
  private cross(me: Player, lead: Player, c: PlayerCommand) {
    const w = this.w;
    // 길찾기는 게임 시간 기준 CONFIG.coop.aiRepath초마다 (예산이 없으면 null → 다음에)
    if (w.stats.time >= this.pathT && w.dungeon) {
      const found = w.dungeon.paths.find(me.x, me.z, lead.x, lead.z, me.stepUp, false);
      if (found) { this.path = found; this.pathT = w.stats.time + CONFIG.coop.aiRepath; }
    }
    const g = w.grid;
    while (this.path.length && Math.hypot((this.path[0] % g.w) - me.x, Math.floor(this.path[0] / g.w) - me.z) < 0.35) this.path.shift();
    if (this.path.length && this.path.length < 40) {
      const nx = this.path[0] % g.w, nz = Math.floor(this.path[0] / g.w);
      this.toScreen(nx - me.x, nz - me.z, c);
      return true;
    }
    const log = w.dungeon?.features.nearestLog(me.x, me.z, 8);
    if (log) {
      const d = Math.hypot(log.x - me.x, log.z - me.z);
      c.aimWorld = { x: log.x, z: log.z };
      if (me.def.ai.melee && d > 1.4) this.go(log.x - me.x, log.z - me.z, c);
      else c.fire = true;
      return true;
    }
    this.toScreen(lead.x - me.x, lead.z - me.z, c);
    c.aimWorld = { x: lead.x, z: lead.z };
    const near = !this.blocked(me.x, me.z, lead.x, lead.z) || this.w.grid.isHole(Math.round(me.x + (lead.x - me.x) / me.dist(lead) * 0.9), Math.round(me.z + (lead.z - me.z) / me.dist(lead) * 0.9));
    const dash = me.crossRule('dash'), dodge = me.crossRule('dodge'), blink = me.crossRule('blink');
    if (near && dodge && me.dodgeCd <= 0) { c.dodge = true; return true; }
    const slotOf = (ids: string[]) => me.slots.findIndex((s, i) => i > 0 && ids.includes(s.def.id) && s.cd <= 0 && !me.locked(i));
    if (near && (dash || blink)) {
      const k = slotOf(dash ? ['dash', 'charge'] : ['blink']);
      if (k === 1) { c.skill1 = true; return true; }
      if (k === 2) { c.skill2 = true; return true; }
    }
    // 강가까지 다가가며 동료 쪽으로 쏜다 (얼음 화살·불·바위가 길을 만든다)
    c.fire = true;
    if (!near) return false;
    return true;
  }

  /** 길찾기로 동료에게 간다 (건물 벽·방 모서리를 돌아서) */
  private followPath(me: Player, lead: Player, c: PlayerCommand) {
    const w = this.w, g = w.grid;
    if (w.stats.time >= this.pathT && w.dungeon) {
      const found = w.dungeon.paths.find(me.x, me.z, lead.x, lead.z, me.stepUp, false);
      if (found) { this.path = found; this.pathT = w.stats.time + CONFIG.coop.aiRepath; }
    }
    while (this.path.length && Math.hypot((this.path[0] % g.w) - me.x, Math.floor(this.path[0] / g.w) - me.z) < 0.35) this.path.shift();
    if (!this.path.length || this.path.length > 80) return false;
    const nx = this.path[0] % g.w, nz = Math.floor(this.path[0] / g.w);
    this.toScreen(nx - me.x, nz - me.z, c);
    return true;
  }

  /** 멀리 떨어진 채 stuckTime초 동안 거의 못 움직이면 동료 곁으로 옮긴다 (벽에 끼임 방지) */
  private stuckT = 0;
  private farT = 0;
  private lastX = 0;
  private lastZ = 0;
  private unstick(me: Player, lead: Player) {
    const S = CONFIG.coop.unstick;
    const moved = Math.hypot(me.x - this.lastX, me.z - this.lastZ);
    this.lastX = me.x; this.lastZ = me.z;
    const dl = me.dist(lead);
    // 움직이고는 있어도 오래 멀리 떨어져 있으면 (같은 자리를 맴돔)
    this.farT = dl > S.far ? this.farT + 1 / 60 : 0;
    if (dl < S.dist || moved > S.move) this.stuckT = 0;
    else this.stuckT += 1 / 60;
    if (this.stuckT < S.time && this.farT < S.farTime) return false;
    this.stuckT = 0; this.farT = 0;
    const w = this.w;
    const s = w.findSolidNear(lead.x - Math.sin(lead.facing) * 1.2, lead.z - Math.cos(lead.facing) * 1.2);
    w.particles.burst(me.x, me.y + 0.8, me.z, 0xffffff, 16, 2, 0.12, 0.5, -1);
    me.setPosition(s.x, s.z, w);
    w.particles.burst(me.x, me.y + 0.8, me.z, 0xffffff, 16, 2, 0.12, 0.5, -1);
    this.path = [];
    return true;
  }

  /** 구멍/녹은 액체로 걸어 들어가지 않게 피해서 이동 */
  private go(wx: number, wz: number, c: PlayerCommand) {
    const me = this.getMe()!;
    const a0 = Math.atan2(wx, wz);
    for (const off of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) {
      const a = a0 + off;
      const ax = Math.sin(a), az = Math.cos(a);
      const fx = Math.round(me.x + ax * 0.7), fz = Math.round(me.z + az * 0.7);
      if (this.w.grid.isHole(fx, fz)) continue;
      this.toScreen(ax, az, c);
      return;
    }
  }
}
