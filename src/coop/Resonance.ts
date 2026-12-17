// ✨ 삼중 공명 · 사중 합심기 · 여섯 공명의 실제 효과 (어떤 조합이 무엇을 하는지는 content/resonance.ts)
import { pathResonance, pathAfterResonance } from '../skills/pathSkills';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { applyChill, freeze, type Element } from '../status/Status';
import { RES_EL_COLOR, tripleById, tripleKey, type ResEl, type TripleDef } from '../content/resonance';

/** 이 타격이 공명에서 어떤 원소로 셈해지나 (곰돌의 원소 없는 타격·강타 = 강타) */
export function resElOf(el: Element, o: DamageOpts): ResEl | null {
  if (o.by?.kind === 'warrior' && (el === 'none' || o.heavy)) return 'strike';
  return el === 'none' || el === 'water' ? null : el; // 물은 삼중 공명 표에 없다 (보통 반응만)
}

interface Field { on: boolean; x: number; z: number; t: number; tick: number; def: TripleDef | null; by: Player | undefined; spin: number }

export class Resonance {
  /** 남는 장판 (미리 만든 칸을 돌려 쓴다) */
  private fields: Field[] = Array.from({ length: 6 }, () => ({ on: false, x: 0, z: 0, t: 0, tick: 0, def: null, by: undefined, spin: 0 }));
  /** 터졌을 때 (도감·친구 화면·연출) */
  onFire: (id: string, x: number, z: number) => void = () => {};

  clear() { for (const f of this.fields) f.on = false; }

  /**
   * 원소 타격 하나를 기록하고, 서로 다른 셋의 서로 다른 원소 셋이 모이면 터뜨린다.
   * 반환: 공명이 터졌는가 (그러면 이번 타격의 보통 반응은 건너뛴다)
   */
  hit(e: Enemy, el: ResEl, src: string | undefined, w: World, by?: Player): boolean {
    if (!src || e.dead) return false;
    const C = CONFIG.resonance, now = w.stats.time;
    if (now < e.resLock) return false;
    const live = e.marks.filter((m) => m.src && now - m.t <= C.window && m.el !== el && m.src !== src);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.el === b.el || a.src === b.src) continue;
      const def = tripleById(tripleKey([a.el as ResEl, b.el as ResEl, el]));
      if (!def) continue;
      for (const m of e.marks) m.src = '';
      e.resLock = now + C.lockout;
      this.fire(def, e, w, by);
      return true;
    }
    // 기록: 같은 시전자 칸을 덮어쓰고, 없으면 가장 오래된 칸
    let slot = e.marks.find((m) => m.src === src);
    if (!slot) slot = e.marks.reduce((o, m) => (m.t < o.t || !m.src ? m : o), e.marks[0]);
    slot.el = el; slot.src = src; slot.t = now;
    return false;
  }

  fire(def: TripleDef, e: Enemy, w: World, by?: Player) {
    const C = CONFIG.resonance, x = e.x, z = e.z;
    const has = (k: ResEl) => def.els.includes(k);
    // 🛤️ 불멍 9 합심: 중심(끌어모음) / 마무리(피해)
    const R9 = pathResonance(w), pull9 = R9.pull > 0;
    const mul = (by?.mods.damage ?? 1) * (def.detonate ? C.detonateMul : 1) * R9.mul;
    const near = w.enemies.filter((o) => !o.dead && Math.hypot(o.x - x, o.z - z) <= C.radius + o.radius);
    if (def.pull || pull9) for (const o of near) if (o !== e && !o.heavy) o.knock(x - o.x, z - o.z, def.pull ? C.pull : R9.pull);
    if (pull9) w.particles.burst(x, 0.5, z, 0xff7a20, 30, 3, 0.2, 0.8, -5);
    for (const o of near) {
      w.damageEnemy(o, C.damage * mul, {
        by, element: 'none', kind: 'triple', noReact: true, big: o === e,
        burn: has('fire') ? CONFIG.status.burnTime : undefined,
        shock: has('lightning') ? CONFIG.status.shockTime : undefined,
        press: has('earth') ? CONFIG.status.pressTime : undefined,
        gust: has('wind') ? CONFIG.status.gustTime : undefined,
        stun: has('strike') || def.quake ? C.quakeStun : undefined,
        knock: def.quake ? C.quakeKnock : def.pull ? 0 : 2, fromX: x, fromZ: z,
      });
      if (o.dead) continue;
      if (def.freeze || has('ice')) { if (def.freeze && !o.boss) freeze(o, w, by ?? null); else applyChill(o, w, by ?? null, CONFIG.chill.perHit * 3); }
    }
    if (def.chain) for (let i = 0; i < def.chain; i++) w.later(0.12 * (i + 1), () => { if (!e.dead) w.chainLightning(e, C.chainDamage * (by?.mods.damage ?? 1), by); });
    if (def.scatter) for (let i = 0; i < def.scatter; i++) {
      const a = (i / def.scatter) * Math.PI * 2 + Math.random(), r = 1 + Math.random() * (C.radius - 1);
      w.later(0.05 * i, () => w.zones.addFlame(Math.round(x + Math.cos(a) * r), Math.round(z + Math.sin(a) * r), C.scatterFlame, by ?? null, w));
    }
    if (def.field) {
      const f = this.fields.find((q) => !q.on) ?? this.fields[0];
      Object.assign(f, { on: true, x, z, t: def.field, tick: 0, def, by, spin: 0 });
    }
    // 연출: 세 원소 색 고리 + 기둥
    def.els.forEach((k, i) => {
      w.particles.ring(x, 0.2 + i * 0.5, z, RES_EL_COLOR[k], C.radius * (0.7 + i * 0.15), 36);
      w.particles.burst(x, 1, z, RES_EL_COLOR[k], 30, 6, 0.22, 0.9, 4);
    });
    w.particles.burst(x, 0.5, z, 0xffffff, 20, 3, 0.15, 1.4, -4);
    pathAfterResonance(e, x, z, w);
    w.coopGauge = Math.min(CONFIG.fusion.gaugeMax, w.coopGauge + C.gauge);
    w.stats.triples++;
    sfx('triple');
    w.shake(0.8);
    w.hitstop(0.12);
    w.slowT = Math.max(w.slowT, 0.25);
    this.onFire(def.id, x, z);
  }

  update(dt: number, w: World) {
    const C = CONFIG.resonance;
    for (const f of this.fields) {
      if (!f.on || !f.def) continue;
      f.t -= dt; f.spin += dt * 4;
      if (f.t <= 0) { f.on = false; continue; }
      if ((f.tick -= dt) > 0) continue;
      f.tick = C.fieldTick;
      const def = f.def, has = (k: ResEl) => def.els.includes(k);
      // 회오리: 불·얼음이 번갈아
      const flip = def.whirl ? Math.floor(f.spin) % 2 === 0 : false;
      for (let i = 0; i < 3; i++) {
        const a = f.spin + (i / 3) * Math.PI * 2;
        w.particles.burst(f.x + Math.cos(a) * C.fieldRadius * 0.7, 0.4 + i * 0.4, f.z + Math.sin(a) * C.fieldRadius * 0.7, RES_EL_COLOR[def.els[i]], 3, 1.5, 0.14, 0.5, 1);
      }
      for (const o of w.enemies) {
        if (o.dead || Math.hypot(o.x - f.x, o.z - f.z) > C.fieldRadius + o.radius) continue;
        w.damageEnemy(o, C.fieldDamage * (f.by?.mods.damage ?? 1), {
          by: f.by, element: 'none', kind: 'triple', noReact: true, quiet: true,
          burn: (def.whirl ? flip : has('fire')) ? CONFIG.status.burnTime * 0.5 : undefined,
          shock: has('lightning') ? CONFIG.status.shockTime : undefined,
          stun: has('lightning') ? 0.2 : undefined,
        });
        if (!o.dead && (def.whirl ? !flip : false)) applyChill(o, w, f.by ?? null, CONFIG.chill.perHit);
      }
    }
  }
}
