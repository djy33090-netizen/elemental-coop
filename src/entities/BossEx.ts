import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from './Enemy';

/**
 * 👑 보스 EX 페이즈 (어려움 모드·진엔딩 후): 체력이 at 아래로 내려가면 한 번 포효하고,
 * every초마다 보스마다 정해진 EX 패턴 하나 (새 모델 없음, 예고 → 피해). 방장만 판정, 예고는 친구 화면에도 간다.
 */
type Pat = 'rain' | 'cross' | 'nova' | 'chase';
const PATS: Pat[] = ['rain', 'cross', 'nova', 'chase'];
/** 보스 종류마다 고정 패턴 (이름 글자로 고른다 → 13종이 고루 나뉜다) */
const patOf = (kind: string) => PATS[[...kind].reduce((a, c) => a + c.charCodeAt(0), 0) % PATS.length];

export class BossEx {
  private st = new WeakMap<Enemy, { t: number; n: number }>();

  update(dt: number, w: World, on: boolean) {
    if (!on || !CONFIG.bossEx.on) return;
    const C = CONFIG.bossEx;
    for (const e of w.enemies) {
      if (!e.boss || e.dead || e.prop || e.hp > e.maxHp * C.at) continue;
      let s = this.st.get(e);
      if (!s) {
        s = { t: C.first, n: 0 };
        this.st.set(e, s);
        // 포효: 고리 + 흔들림 (글씨 없음)
        w.particles.ring(e.x, 0.2, e.z, 0xff3060, 5, 40);
        w.particles.ring(e.x, 0.3, e.z, e.color, 3.5, 32);
        w.shake(0.6);
        sfx('bossEx');
      }
      s.t -= dt;
      if (s.t > 0) continue;
      s.t = C.every;
      s.n++;
      this.cast(patOf(e.kind), e, w, s.n);
    }
  }

  private hit(w: World, x: number, z: number, r: number, dmg: number) {
    for (const p of w.players) if (p.alive() && Math.hypot(p.x - x, p.z - z) <= r + p.radius) w.damagePlayer(p, dmg, x, z);
    w.particles.burst(x, 0.4, z, 0xff4070, 10, 4, 0.14, 0.5, 3);
  }

  private cast(pat: Pat, e: Enemy, w: World, n: number) {
    const C = CONFIG.bossEx, warn = C.warn, dmg = C.damage * e.dmgMul, col = 0xff3060;
    if (pat === 'rain') {
      // 두 사람 발밑 + 그 주변에 떨어지는 원
      for (const p of w.players) {
        if (!p.alive()) continue;
        for (let k = 0; k < C.rain; k++) {
          const a = (k / C.rain) * Math.PI * 2 + n, d = k ? C.rainSpread : 0;
          const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
          w.telegraphs.circle(x, p.y, z, C.rainR, warn, col);
          w.later(warn, () => this.hit(w, x, z, C.rainR, dmg));
        }
      }
    } else if (pat === 'cross') {
      // 보스에서 십자(번갈아 X자)로 뻗는 줄
      const base = n % 2 ? Math.PI / 4 : 0;
      for (let k = 0; k < 4; k++) {
        const a = base + (k * Math.PI) / 2;
        w.telegraphs.line(e.x, e.y, e.z, a, C.crossLen, C.crossW, warn, col);
        const ex = e.x, ez = e.z;
        w.later(warn, () => {
          for (const p of w.players) {
            if (!p.alive()) continue;
            const dx = p.x - ex, dz = p.z - ez, along = dx * Math.sin(a) + dz * Math.cos(a), side = Math.abs(dx * Math.cos(a) - dz * Math.sin(a));
            if (along > 0 && along < C.crossLen && side < C.crossW / 2 + p.radius) w.damagePlayer(p, dmg, ex, ez);
          }
          for (let d = 1; d < C.crossLen; d += 2) w.particles.burst(ex + Math.sin(a) * d, 0.4, ez + Math.cos(a) * d, 0xff4070, 3, 2, 0.12, 0.4, 2);
        });
      }
    } else if (pat === 'nova') {
      // 보스 둘레 큰 원: 멀리 떨어져야 산다
      w.telegraphs.circle(e.x, e.y, e.z, C.novaR, warn * 1.3, col, () => e);
      w.later(warn * 1.3, () => { if (!e.dead) { this.hit(w, e.x, e.z, C.novaR, dmg * 1.2); w.particles.ring(e.x, 0.3, e.z, 0xff3060, C.novaR, 40); w.shake(0.4); } });
    } else {
      // 쫓아오는 원 세 번 (사람마다)
      for (const p of w.players) {
        if (!p.alive()) continue;
        for (let k = 0; k < 3; k++) w.later(k * C.chaseGap, () => {
          if (!p.alive()) return;
          const x = p.x, z = p.z;
          w.telegraphs.circle(x, p.y, z, C.chaseR, warn * 0.8, col);
          w.later(warn * 0.8, () => this.hit(w, x, z, C.chaseR, dmg * 0.7));
        });
      }
    }
    sfx('bossExCast', 0.8);
  }
}
