import { CONFIG } from '../config';
import { treeFusion } from '../skills/treeFx';
import { sfx } from '../core/Audio';
import { trigger } from './reactions';
import { fusionFor } from '../content/fusions';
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

  private personal(p: Player, w: World) {
    if (!p.has('ult')) { w.ui.floatText('Lv 5에 배워요', p.x, p.y + 1.9, p.z, 'fail'); return; }
    if (!p.ultReady()) { w.ui.floatText('궁극기 충전 중', p.x, p.y + 1.9, p.z, 'fail'); return; }
    if (p.ultDef.execute(p, w)) {
      p.ult = 0;
      p.swing = 1;
      p.lock = 0.3;
      w.ui.floatText(p.ultDef.name + '!', p.x, p.y + 2.1, p.z, `${p.kind} big`);
    }
  }

  private cast(w: World) {
    const [a, b] = w.players;
    const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    w.coopGauge = 0;
    for (const p of w.players) { p.iframes = Math.max(p.iframes, 1.2); p.swing = 1; }
    const f = fusionFor(a.kind, b.kind);
    if (f.unique === 'vortex') w.zones.startVortex(x, z);
    else unison(x, z, a, b, w);
    trigger(f.reaction, x, 2.4, z, w);
    treeFusion(x, z, w);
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
