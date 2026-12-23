import { castShape } from '../skills/castShape';
import { CONFIG } from '../config';
import { pathAfterUlt, pathOnFusion, pathOnFusionRequest } from '../skills/pathSkills';
import { treeFusion } from '../skills/treeFx';
import { sfx } from '../core/Audio';
import { trigger } from './reactions';
import { fusionFor } from '../content/fusions';
import { quadFor, RES_EL_COLOR } from '../content/resonance';
import { ELEMENT_COLOR } from '../status/Status';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

/**
 * 궁극기 버튼 처리.
 * 협동 게이지가 가득 차 있고 둘이 가까우면, 먼저 누른 쪽은 잠깐 기다린다(window).
 * 그 사이 동료도 누르면 합체 궁극기 '극한의 소용돌이', 아니면 각자 궁극기.
 */
export class Fusion {
  pending: { p: Player; t: number } | null = null;

  fusionPossible(p: Player, w: World) {
    const o = w.players.find((q) => q !== p);
    return !!o && o.alive() && p.has('ult') && o.has('ult') && w.coopGauge >= CONFIG.fusion.gaugeMax && p.dist(o) <= CONFIG.fusion.range;
  }

  request(p: Player, w: World) {
    pathOnFusionRequest(w);
    if (this.fusionPossible(p, w)) {
      if (this.pending && this.pending.p !== p) { this.pending = null; this.cast(w); return; }
      if (!this.pending) {
        this.pending = { p, t: CONFIG.fusion.window };
        w.ui.floatText('합체! 동료도 궁극기를!', p.x, p.y + 2.1, p.z, 'fusion-call');
        sfx('charge', 0.4);
      }
      return;
    }
    this.personal(p, w);
  }

  /** 🌟 같이 궁 버튼: 한 사람만 눌러도 바로 둘이 함께 합체 궁극기 (타이밍 맞추기 어렵다는 말에) */
  together(p: Player, w: World) {
    if (w.merge.on) return;
    if (!this.fusionPossible(p, w)) { this.whyNot(p, w, null); return; }
    pathOnFusionRequest(w);
    this.pending = null;
    this.cast(w);
  }

  private whyNot(p: Player, w: World, stop: string | null) {
    const o = w.players.find((q) => q !== p);
    const why = stop ?? (!p.has('ult') || !o?.has('ult') ? 'Lv 5에 열려요' : w.coopGauge < CONFIG.fusion.gaugeMax ? '협동 게이지를 채워요' : '동료 곁으로!');
    w.ui.floatText(why, p.x, p.y + 1.9, p.z, 'fail');
  }

  /** 🤝 합체 버튼: 한 사람만 눌러도 둘이 하나로 합체 변신 (coop/Merge.ts) */
  mergeStart(p: Player, w: World) {
    if (w.merge.on) return; // 합체 중에는 꾹 눌러 풀기 (Merge.bodyAct)
    const stop = w.merge.blocked(w);
    if (!this.fusionPossible(p, w) || stop) { this.whyNot(p, w, stop); return; }
    pathOnFusionRequest(w);
    this.pending = null;
    w.merge.start(w);
  }

  private personal(p: Player, w: World) {
    if (!p.has('ult')) { w.ui.floatText('Lv 5에 배워요', p.x, p.y + 1.9, p.z, 'fail'); return; }
    if (!p.ultReady()) { w.ui.floatText('궁극기 충전 중', p.x, p.y + 1.9, p.z, 'fail'); return; }
    if (p.ultDef.execute(p, w)) {
      castShape(p, p.ultDef, w, true);
      w.dungeon?.gimmicks.cast(p, p.ultDef, w);
      p.ult = 0;
      p.ultLockT = CONFIG.ult.lock * p.ultLen;
      p.feel('ult', CONFIG.face.ult);
      p.swing = 1;
      p.lock = 0.3;
      pathAfterUlt(p, w);
      w.onUlt(p);
      w.onBark('ult', p, true); // 🗣️ 궁극기 대사
    }
  }

  private cast(w: World) {
    const [a, b] = w.players;
    // 🎯 두 사람 가운데가 아니라, 근처에서 적이 가장 많이 몰린 곳에
    const { x, z } = fusionTarget((a.x + b.x) / 2, (a.z + b.z) / 2, w);
    w.coopGauge = 0;
    fusionFx(x, z, a, b, w);
    w.onFusionUlt(x, z);
    for (const p of w.players) { p.iframes = Math.max(p.iframes, 1.2); p.swing = 1; }
    const f = fusionFor(a.kind, b.kind);
    // 🌈 최종전 마지막 일격: 여섯 공명
    if (w.sixReady) { w.sixReady = false; six(x, z, a, b, w); return; }
    // 🌟 동료 둘 이상이 곁에 있으면 사중 합심기
    const mates = w.allies.near(x, z);
    if (mates.length >= 2) { quad(x, z, a, b, mates.slice(0, 2).map((m) => ({ el: m.p?.element ?? 'none', by: m.p ?? a, pos: w.allies.pos(m) })), w); return; }
    if (f.unique === 'vortex') w.zones.startVortex(x, z);
    else unison(x, z, a, b, w);
    trigger(f.reaction, x, 2.4, z, w);
    treeFusion(x, z, w);
    pathOnFusion(x, z, w);
    w.onBond('fusion');
    w.ui.banner(`합체 궁극기 — ${f.name}!`, 2.5);
  }

  update(dt: number, w: World) {
    if (!this.pending) return;
    this.pending.t -= dt;
    if (this.pending.t <= 0) {
      const p = this.pending.p;
      this.pending = null;
      if (p.alive()) this.personal(p, w);
    }
  }
}

/** 🎯 같이궁이 떨어질 곳: 가운데(mx,mz)에서 aimRange 안, 폭발 반경에 적이 가장 많이 들어가는 무리의 중심 */
export function fusionTarget(mx: number, mz: number, w: World): { x: number; z: number } {
  const R = CONFIG.fusion.aimRange, r = CONFIG.reactions.unison.radius;
  const list = w.enemies.filter((e) => !e.dead && Math.hypot(e.x - mx, e.z - mz) <= R);
  let best: { x: number; z: number; n: number } | null = null;
  for (const s of list) {
    let n = 0, sx = 0, sz = 0;
    for (const e of list) if (Math.hypot(e.x - s.x, e.z - s.z) <= r) { const k = e.boss ? 3 : 1; n += k; sx += e.x * k; sz += e.z * k; }
    if (!best || n > best.n) best = { x: sx / n, z: sz / n, n };
  }
  return best ? { x: best.x, z: best.z } : { x: mx, z: mz };
}

/** ✨ 같이궁 연출: 두 사람에게서 원소 빛줄기가 뻗어 → 떨어지는 곳에 두 색 빛기둥·겹 충격파·화면 번쩍 */
function fusionFx(x: number, z: number, a: Player, b: Player, w: World) {
  const F = CONFIG.fusion.fx, P = w.particles;
  const col = (p: Player) => (p.element === 'none' ? 0xffe0a0 : ELEMENT_COLOR[p.element]);
  const ca = col(a), cb = col(b);
  for (const p of [a, b]) {
    const dx = x - p.x, dz = z - p.z, len = Math.hypot(dx, dz);
    if (len < 0.5) continue;
    const ang = Math.atan2(dx, dz), c = col(p);
    P.beam(p.x, p.y + 0.9, p.z, ang, len, F.beamW, c, F.travel + 0.25);
    P.beam(p.x, p.y + 0.9, p.z, ang, len, F.beamW * 0.35, 0xffffff, F.travel + 0.15);
    // 빛줄기를 따라 흐르는 알갱이
    for (let k = 0; k < 6; k++) P.stream(p.x, p.y + 1, p.z, (dx / len) * (len / F.travel) * (0.7 + k * 0.06), 2, (dz / len) * (len / F.travel) * (0.7 + k * 0.06), c, F.travel, 0.16);
    P.flash(p.x, p.y, p.z, c, 1.4, 0.35);
  }
  w.later(F.travel, () => {
    P.pillar(x, 0, z, F.pillarR, F.pillarH, ca, 0.8);
    P.pillar(x, 0, z, F.pillarR * 0.55, F.pillarH * 1.1, cb, 0.9);
    P.pillar(x, 0, z, F.pillarR * 0.2, F.pillarH * 1.2, 0xffffff, 0.6);
    P.dome(x, 0, z, CONFIG.reactions.unison.radius * 0.9, cb, 0.7);
    P.flash(x, 0, z, 0xffffff, CONFIG.reactions.unison.radius * 1.1, 0.4);
    for (let i = 0; i < F.rings; i++) w.later(i * F.ringGap, () => P.shock(x, 0, z, i % 2 ? cb : ca, CONFIG.reactions.unison.radius * (1 + i * 0.35), 0.6));
    P.burst(x, 1.2, z, ca, F.burst / 2, 9, 0.26, 1, 6);
    P.burst(x, 1.2, z, cb, F.burst / 2, 9, 0.26, 1, 6);
    P.screen(0xffffff, F.screen, 0.35);
    w.hitstop(F.hitstop);
    w.shake(1);
  });
}

/** 공통 합체 궁극기: 두 사람의 원소가 번갈아 큰 폭발로 터진다 (서로 다른 원소라 반응도 일어난다) */
function unison(x: number, z: number, a: Player, b: Player, w: World) {
  const C = CONFIG.reactions.unison;
  for (let i = 0; i < C.pulses; i++) {
    const p = i % 2 ? b : a;
    w.later(i * C.every, () => {
      const el = p.element;
      const r = C.radius;
      w.particles.ring(x, 0.2, z, el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el], r, 40);
      const c = el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el];
      w.particles.shock(x, 0, z, c, r * 1.15, 0.55);
      w.particles.flash(x, 0, z, c, r * 0.8, 0.3);
      w.particles.pillar(x, 0, z, 1.2, 7, c, 0.45);
      w.particles.burst(x, 0.8, z, el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el], 40, r * 1.6, 0.2, 0.8, 4);
      w.explode(x, z, r, C.damage * w.coop.fusionMult, el, p, {
        kind: 'unison', knock: 4,
        burn: el === 'fire' ? CONFIG.status.burnTime : undefined,
        chill: el === 'ice' ? CONFIG.chill.perHit * 2 : undefined,
        shock: el === 'lightning' ? CONFIG.status.shockTime : undefined,
        press: el === 'earth' ? CONFIG.status.pressTime : undefined,
        stun: el === 'none' ? 0.8 : undefined,
      });
      sfx('explode', 0.9);
      w.shake(0.7);
    });
  }
}

type Part = { el: import('../status/Status').Element; by: Player; pos: { x: number; z: number } };

/** 사중 합심기: 넷이 원을 그리고, 참여한 원소가 차례로 크게 터진다 */
function quad(x: number, z: number, a: Player, b: Player, mates: Part[], w: World) {
  const C = CONFIG.reactions.unison, R = CONFIG.resonance;
  const q = quadFor(a.kind, b.kind);
  const parts: Part[] = [{ el: a.element, by: a, pos: a }, { el: b.element, by: b, pos: b }, ...mates];
  sfx('quad');
  w.ui.banner(`🌟 사중 합심기 — ${q.name}!`, 3);
  w.onBond('fusion');
  w.onQuad(q.name, x, z);
  // 넷을 잇는 원
  parts.forEach((p, i) => {
    const n = parts[(i + 1) % parts.length];
    for (let k = 0; k <= 8; k++) w.particles.burst(p.pos.x + (n.pos.x - p.pos.x) * (k / 8), 1, p.pos.z + (n.pos.z - p.pos.z) * (k / 8), 0xffffff, 1, 0.3, 0.14, 0.7, -1);
  });
  for (let i = 0; i < R.quadPulses; i++) {
    const p = parts[i % parts.length];
    w.later(0.2 + i * C.every, () => {
      const el = p.el, col = el === 'none' ? RES_EL_COLOR.strike : el === 'water' ? ELEMENT_COLOR.water : RES_EL_COLOR[el];
      w.particles.ring(x, 0.2, z, col, R.quadRadius, 48);
      w.particles.burst(x, 1, z, col, 50, R.quadRadius * 1.4, 0.24, 0.9, 4);
      w.explode(x, z, R.quadRadius, C.damage * w.coop.fusionMult * R.quadMul, el, p.by, {
        kind: 'quad', knock: 4,
        burn: el === 'fire' ? CONFIG.status.burnTime : undefined,
        chill: el === 'ice' ? CONFIG.chill.perHit * 2 : undefined,
        shock: el === 'lightning' ? CONFIG.status.shockTime : undefined,
        press: el === 'earth' ? CONFIG.status.pressTime : undefined,
        gust: el === 'wind' ? CONFIG.status.gustTime : undefined,
        stun: el === 'none' ? 1 : undefined,
      });
      sfx('explode', 1);
      w.shake(0.9);
    });
  }
}

/** 여섯 공명: 여섯 명의 원소가 한 번에 — 최종전을 끝내는 일격 */
function six(x: number, z: number, a: Player, b: Player, w: World) {
  sfx('quad');
  sfx('finale', 1);
  w.ui.banner('🌈 여섯 공명 — 우리 여섯이 함께!', 4);
  w.onQuad('여섯 공명', x, z);
  const cols = Object.values(RES_EL_COLOR);
  cols.forEach((c, i) => w.later(i * 0.15, () => {
    w.particles.ring(x, 0.3 + i * 0.4, z, c, 4 + i * 1.5, 48);
    w.particles.burst(x, 2 + i * 0.5, z, c, 60, 8, 0.25, 1.2, -2);
    w.shake(1);
  }));
  w.later(1.0, () => {
    for (const e of [...w.enemies]) {
      if (e.dead) continue;
      if (e.boss) e.spawnT = 0;
      w.damageEnemy(e, e.boss ? CONFIG.resonance.six : CONFIG.reactions.unison.damage * 3, { by: a, element: 'none', kind: 'six', noReact: true, big: true, knock: 6, fromX: x, fromZ: z });
    }
    w.hitstop(0.3);
  });
  void b;
}
