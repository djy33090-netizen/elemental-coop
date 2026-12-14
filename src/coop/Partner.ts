import { emptyCommand, type InputSource, type PlayerCommand } from '../core/Input';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';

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

  constructor(private w: World, private idx: () => number) {}

  private toScreen(wx: number, wz: number, c: PlayerCommand) {
    const l = Math.hypot(wx, wz);
    if (l < 1e-3) return;
    wx /= l; wz /= l;
    c.moveX = (wx - wz) * S2;
    c.moveY = (-wx - wz) * S2;
  }

  read(): PlayerCommand {
    const c = emptyCommand();
    const w = this.w;
    const me = w.players[this.idx()];
    const lead = w.players[1 - this.idx()];
    if (!me || !lead || !me.alive() || !w.grid) return c;
    this.skillT -= 1 / 60;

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

    // 내가 피해를 줄 수 있는 가장 가까운 적
    let tgt: Enemy | null = null, td = 1e9;
    let near = 0;
    for (const e of w.enemies) {
      if (e.dead || e.spawnT > 0) continue;
      const d = me.dist(e);
      if (d < 3) near++;
      if (e.immune === me.element) continue;
      if (e.boss && e.resist[me.element] < 0.5 && w.enemies.some((o) => o.boss && !o.dead && o !== e)) continue;
      if (d < td && d < 13 && w.lineOfSight(me.x, me.z, e.x, e.z, 0.8)) { tgt = e; td = d; }
    }

    let mx = 0, mz = 0;
    const dl = me.dist(lead);
    const hold = this.mode === 'wait' || !!w.dungeon?.onLivePlate(me.x, me.z);
    if (this.mode === 'follow') {
      if (dl > 5) { mx += (lead.x - me.x) / dl * 1.5; mz += (lead.z - me.z) / dl * 1.5; }
      else if (dl < 1.6) { mx -= (lead.x - me.x) / dl; mz -= (lead.z - me.z) / dl; }
    }
    if (tgt) {
      c.aimWorld = { x: tgt.x, z: tgt.z };
      c.fire = true;
      if (me.kind === 'warrior') {
        // 전사: 붙어서 벤다
        c.fire = td < 2.4;
        if (td > 1.5 && (this.mode === 'follow' ? dl < 9 : td < 4)) { mx += (tgt.x - me.x) / td * 1.4; mz += (tgt.z - me.z) / td * 1.4; }
      } else {
        const keep = me.kind === 'fire' ? 5 : 4;
        if (td < keep - 1.5) { mx -= (tgt.x - me.x) / td; mz -= (tgt.z - me.z) / td; }
        else if (td > 10 && this.mode === 'follow' && dl < 7) { mx += (tgt.x - me.x) / td * 0.6; mz += (tgt.z - me.z) / td * 0.6; }
      }
      // 스킬
      if (this.skillT <= 0) {
        if (me.kind === 'warrior') {
          if (td > 3 && td < 6.5 && me.slots[1].cd <= 0) { c.skill1 = true; this.skillT = 1.5; }
          else if (near >= 2 && me.slots[2].cd <= 0) { c.skill2 = true; this.skillT = 1.5; }
        } else if (me.kind === 'fire') {
          if (td > 3 && td < 9 && me.slots[1].cd <= 0) { c.skill1 = true; this.skillT = 1.5; }
          else if (near >= 2 && me.slots[2].cd <= 0) { c.skill2 = true; this.skillT = 1.5; }
        } else {
          if (near >= 1 && me.slots[1].cd <= 0) { c.skill1 = true; this.skillT = 1.2; }
          else if (td < 5 && Math.random() < 0.02 && me.slots[2].cd <= 0) { c.skill2 = true; this.skillT = 2; }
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

  /** 구멍/녹은 액체로 걸어 들어가지 않게 피해서 이동 */
  private go(wx: number, wz: number, c: PlayerCommand) {
    const me = this.w.players[this.idx()];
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
