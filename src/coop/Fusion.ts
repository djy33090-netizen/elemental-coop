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
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    w.coopGauge = 0;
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

/** 공통 합체 궁극기: 두 사람의 원소가 번갈아 큰 폭발로 터진다 (서로 다른 원소라 반응도 일어난다) */
function unison(x: number, z: number, a: Player, b: Player, w: World) {
  const C = CONFIG.reactions.unison;
  for (let i = 0; i < C.pulses; i++) {
    const p = i % 2 ? b : a;
    w.later(i * C.every, () => {
      const el = p.element;
      const r = C.radius;
      w.particles.ring(x, 0.2, z, el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el], r, 40);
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
