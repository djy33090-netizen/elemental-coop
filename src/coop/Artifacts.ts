import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { ARTIFACTS, artCd, artPower, type ArtifactId } from '../content/artifacts';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { Enemy } from '../entities/Enemy';

/**
 * 🎒 아티팩트 실행기 (방장에서만 돈다. 친구 화면에는 파티클·예고 원·글자가 그대로 넘어간다)
 * 시간이 걸리는 것(샘·토템·피뢰침·정령)은 미리 만든 칸(pool)에서 꺼내 쓴다 → 게임 중 new 없음
 */
type Lasting = 'spring' | 'fireTotem' | 'iceTotem' | 'rod' | 'spirit' | 'magmaShell';
interface Effect { on: boolean; id: Lasting; p: Player; pow: number; x: number; z: number; t: number; tick: number }

const C = () => CONFIG.artifacts;
const POOL = 12;

export interface ArtSlot { id: ArtifactId | null; lv: number; cd: number }
export const emptyArts = (): ArtSlot[] => [{ id: null, lv: 0, cd: 0 }, { id: null, lv: 0, cd: 0 }];

export class Artifacts {
  private fx: Effect[] = [];
  /** 소리 없이 시험할 때 */
  constructor() {
    for (let i = 0; i < POOL; i++) this.fx.push({ on: false, id: 'spring', p: null as unknown as Player, pow: 1, x: 0, z: 0, t: 0, tick: 0 });
  }

  clear() { for (const f of this.fx) f.on = false; }

  /** slot 칸 사용 (쿨타임이면 false) */
  use(p: Player, slot: number, w: World): boolean {
    const s = p.arts[slot];
    if (!s?.id || s.cd > 0 || !p.alive()) return false;
    const id = s.id, pow = artPower(id, s.lv);
    s.cd = artCd(id);
    const def = ARTIFACTS[id];
    sfx('artifact');
    w.ui.floatText(`${def.icon} ${def.name}`, p.x, p.y + 2.1, p.z, 'art-use');
    this.fire(id, p, pow, w);
    return true;
  }

  private fire(id: ArtifactId, p: Player, pow: number, w: World) {
    const A = C();
    const ax = Math.sin(p.aimAngle), az = Math.cos(p.aimAngle);
    const partner = w.players.find((q) => q !== p && q.alive()) ?? null;
    switch (id) {
      case 'feather': {
        const F = A.feather;
        const s = w.findSolidNear(p.x + ax * F.dist, p.z + az * F.dist);
        w.particles.burst(p.x, p.y + 0.6, p.z, 0xe8f4ff, 16, 3, 0.12, 0.5, 2);
        p.setPosition(s.x, s.z, w);
        p.iframes = Math.max(p.iframes, F.iframes);
        this.around(w, p.x, p.z, F.radius, (e) => { e.knock(e.x - p.x, e.z - p.z, F.knock); });
        w.particles.burst(p.x, p.y + 0.6, p.z, 0xe8f4ff, 20, 4, 0.12, 0.5, 2);
        break;
      }
      case 'magnet': {
        const M = A.magnet;
        const tx = p.x + ax * 1.5, tz = p.z + az * 1.5;
        this.around(w, p.x, p.z, M.radius, (e) => { if (!e.boss) e.knock(tx - e.x, tz - e.z, M.pull); w.damageEnemy(e, M.damage * pow * p.mods.damage, { by: p, element: 'none', kind: 'art', quiet: true }); });
        w.telegraphs.circle(p.x, p.y, p.z, M.radius, 0.35, 0xc0a0ff);
        w.particles.burst(tx, p.y + 0.6, tz, 0xc0a0ff, 24, -3, 0.14, 0.5, 0);
        break;
      }
      case 'bomb': {
        const B = A.bomb;
        const x = p.x + ax * B.ahead, z = p.z + az * B.ahead;
        this.around(w, x, z, B.radius, (e) => w.damageEnemy(e, B.damage * pow * p.mods.damage, { by: p, element: 'fire', kind: 'art', burn: CONFIG.status.burnTime, knock: 4, fromX: x, fromZ: z }));
        w.particles.burst(x, 0.6, z, 0xff7a20, 40, 6, 0.18, 0.7, 4);
        w.shake(0.25);
        sfx('boom', 0.6);
        break;
      }
      case 'quake': {
        const Q = A.quake;
        this.around(w, p.x, p.z, Q.radius, (e) => w.damageEnemy(e, Q.damage * pow * p.mods.damage, { by: p, element: 'earth', kind: 'art', stun: Q.stun, press: CONFIG.status.pressTime, knock: 3, fromX: p.x, fromZ: p.z }));
        w.telegraphs.circle(p.x, p.y, p.z, Q.radius, 0.3, 0xc89050);
        w.particles.burst(p.x, 0.3, p.z, 0xa07850, 36, 5, 0.18, 0.6, 3);
        w.shake(0.3);
        break;
      }
      case 'vine': {
        const V = A.vine;
        const x = p.x + ax * V.ahead, z = p.z + az * V.ahead;
        this.around(w, x, z, V.radius, (e) => w.damageEnemy(e, V.damage * pow * p.mods.damage, { by: p, element: 'none', kind: 'art', stun: V.stun * pow, quiet: true }));
        w.telegraphs.circle(x, 0, z, V.radius, 0.6, 0x60c050);
        w.particles.burst(x, 0.3, z, 0x60c050, 30, 3, 0.16, 0.9, 4);
        break;
      }
      case 'guard': {
        const G = A.guard;
        for (const q of w.players) if (q.alive()) { q.shield = Math.max(q.shield, G.shield * pow); q.shieldT = G.time; w.particles.burst(q.x, q.y + 1, q.z, 0xffe090, 18, 2, 0.12, 0.6, 1); }
        break;
      }
      case 'wind': {
        const W = A.wind;
        this.around(w, p.x, p.z, W.radius, (e) => w.damageEnemy(e, W.damage * pow * p.mods.damage, { by: p, element: 'wind', kind: 'art', gust: CONFIG.status.gustTime, knock: W.knock, fromX: p.x, fromZ: p.z }));
        w.telegraphs.circle(p.x, p.y, p.z, W.radius, 0.3, 0x9af0d0);
        w.particles.burst(p.x, p.y + 0.5, p.z, 0xc8fff0, 30, 7, 0.12, 0.5, 1);
        break;
      }
      case 'frostRing': {
        const R = A.frostRing;
        this.around(w, p.x, p.z, R.radius, (e) => w.damageEnemy(e, R.damage * pow * p.mods.damage, { by: p, element: 'ice', kind: 'art', chill: R.chill }));
        w.telegraphs.circle(p.x, p.y, p.z, R.radius, 0.35, 0x8ae8ff);
        w.particles.burst(p.x, p.y + 0.4, p.z, 0xbff4ff, 36, 5, 0.14, 0.6, 1);
        break;
      }
      case 'hourglass': {
        const H = A.hourglass;
        for (const q of w.players) if (q.alive()) {
          for (const s of q.slots) s.cd = Math.max(0, s.cd - H.cut * pow);
          q.addUlt(H.ult * pow, w);
          w.particles.burst(q.x, q.y + 1.2, q.z, 0xf2d27a, 16, 2, 0.12, 0.8, -1);
        }
        break;
      }
      case 'bell': {
        const B = A.bell;
        // 나와 짝의 원소를 차례로 입혀 그 자리에서 반응이 터지게
        const els: [Player, Element][] = [[p, p.element]];
        if (partner && partner.element !== p.element) els.push([partner, partner.element]);
        this.around(w, p.x, p.z, B.radius, (e) => { for (const [q, el] of els) if (!e.dead) w.damageEnemy(e, B.damage * pow * q.mods.damage, { by: q, element: el, kind: 'art', burn: el === 'fire' ? 2 : undefined, chill: el === 'ice' ? 25 : undefined, shock: el === 'lightning' ? 2 : undefined, press: el === 'earth' ? 2 : undefined, gust: el === 'wind' ? 2 : undefined, quiet: true }); });
        w.telegraphs.circle(p.x, p.y, p.z, B.radius, 0.45, 0xfff0a0);
        w.particles.burst(p.x, p.y + 1.5, p.z, 0xfff0a0, 30, 4, 0.14, 0.7, 2);
        break;
      }
      case 'bond': {
        const B = A.bond;
        if (partner) {
          const s = w.findSolidNear(partner.x - Math.sin(partner.facing), partner.z - Math.cos(partner.facing));
          w.particles.burst(p.x, p.y + 0.8, p.z, 0xff9ac8, 16, 2, 0.12, 0.5, 1);
          p.setPosition(s.x, s.z, w);
        }
        for (const q of w.players) if (q.alive()) { q.heal(B.heal * pow, w); w.particles.burst(q.x, q.y + 1, q.z, 0xff9ac8, 14, 2, 0.12, 0.6, 2); }
        break;
      }
      case 'vineHeart': {
        // 🌱 덩굴 사냥꾼: 주변 적을 다 묶고, 묶은 만큼 둘 다 회복
        const V = A.vineHeart;
        let caught = 0;
        this.around(w, p.x, p.z, V.radius, (e) => { caught++; w.damageEnemy(e, V.damage * pow * p.mods.damage, { by: p, element: 'earth', kind: 'art', stun: V.stun * pow, quiet: true }); });
        const heal = V.heal * pow * Math.min(V.healMax, caught);
        if (heal > 0) for (const q of w.players) if (q.alive()) q.heal(heal, w);
        w.telegraphs.circle(p.x, p.y, p.z, V.radius, 0.5, 0x60c040);
        w.particles.fx('upheave', p.x, 0.2, p.z, V.radius * 0.5);
        w.particles.ring(p.x, 0.15, p.z, 0x60c040, V.radius, 28);
        sfx('timber', 0.5);
        break;
      }
      case 'wolfFang': {
        // 🦷 서리 늑대: 조준 방향으로 질주, 길 위 적은 얼음 피해, 지나간 길은 얼어붙는다
        const F = A.wolfFang;
        const x0 = p.x, z0 = p.z, s = w.findSolidNear(p.x + ax * F.dist, p.z + az * F.dist);
        const len = Math.hypot(s.x - x0, s.z - z0);
        for (let k = 0; k <= len; k += 0.8) {
          const fx = x0 + ax * k, fz = z0 + az * k;
          w.grid.freeze(Math.round(fx), Math.round(fz));
          if (k % 1.6 < 0.8) w.particles.fx('ice_trail', fx, 0.4, fz, 2);
        }
        for (const e of w.enemies) {
          if (e.dead || e.spawnT > 0) continue;
          const t = (e.x - x0) * ax + (e.z - z0) * az;
          if (t < -0.5 || t > len + 0.5) continue;
          if (Math.abs((e.x - x0) * az - (e.z - z0) * ax) > F.width + e.radius) continue;
          w.damageEnemy(e, F.damage * pow * p.mods.damage, { by: p, element: 'ice', kind: 'art', chill: F.chill, knock: 3, fromX: x0, fromZ: z0 });
        }
        p.setPosition(s.x, s.z, w);
        p.iframes = Math.max(p.iframes, F.iframes);
        w.particles.fx('ice_big', s.x, 0.5, s.z, 1);
        sfx('frostLeap', 0.7);
        break;
      }
      case 'magmaShell': {
        // 🐚 용암 거북: 둘 다 보호막 + 내 주변을 태우는 열기
        const M = A.magmaShell;
        for (const q of w.players) if (q.alive()) { q.shield = Math.max(q.shield, M.shield * pow); q.shieldT = M.time; w.particles.fx('guard', q.x, q.y, q.z, 1); }
        sfx('emberShield', 0.7);
        this.start('magmaShell', p, pow, w);
        break;
      }
      default: this.start(id, p, pow, w);
    }
  }

  /** 시간이 걸리는 것: 빈 칸에 넣는다 (칸이 다 차면 가장 오래된 것을 덮는다) */
  private start(id: Lasting, p: Player, pow: number, w: World) {
    let f = this.fx.find((q) => !q.on);
    if (!f) f = this.fx.reduce((a, b) => (a.t < b.t ? a : b));
    const A = C();
    const time = (A as unknown as Record<Lasting, { time: number }>)[id].time;
    f.on = true; f.id = id; f.p = p; f.pow = pow; f.x = p.x; f.z = p.z; f.t = time; f.tick = 0;
    const col = id === 'spring' ? 0x70f0b0 : id === 'fireTotem' || id === 'magmaShell' ? 0xff7a20 : id === 'iceTotem' ? 0x8ae8ff : id === 'rod' ? 0xfff07a : ELEMENT_COLOR[p.element] ?? 0xffffff;
    if (id !== 'spirit' && id !== 'magmaShell') w.telegraphs.circle(f.x, p.y, f.z, (A as unknown as Record<string, { radius: number }>)[id].radius, time, col);
    w.particles.burst(f.x, 0.4, f.z, col, 24, 3, 0.15, 0.8, 4);
  }

  update(dt: number, w: World) {
    const A = C();
    for (const f of this.fx) {
      if (!f.on) continue;
      f.t -= dt; f.tick -= dt;
      if (f.t <= 0 || !f.p) { f.on = false; continue; }
      const p = f.p;
      if (f.id === 'spring') {
        const S = A.spring;
        for (const q of w.players) if (q.alive() && Math.hypot(q.x - f.x, q.z - f.z) < S.radius) q.heal(S.heal * f.pow * dt, w);
        if (f.tick <= 0) { f.tick = 0.3; w.particles.burst(f.x, 0.3, f.z, 0x70f0b0, 4, 1.4, 0.1, 0.8, 3); }
      } else if (f.id === 'fireTotem' || f.id === 'iceTotem') {
        const T = f.id === 'fireTotem' ? A.fireTotem : A.iceTotem;
        if (f.tick <= 0) {
          f.tick = T.every;
          const fire = f.id === 'fireTotem';
          this.around(w, f.x, f.z, T.radius, (e) => w.damageEnemy(e, T.damage * f.pow * p.mods.damage, { by: p, element: fire ? 'fire' : 'ice', kind: 'art', burn: fire ? CONFIG.status.burnTime : undefined, chill: fire ? undefined : A.iceTotem.chill, quiet: true }));
          w.particles.burst(f.x, 0.9, f.z, fire ? 0xff7a20 : 0x8ae8ff, 8, 2.4, 0.14, 0.6, 3);
        }
      } else if (f.id === 'rod') {
        const R = A.rod;
        if (f.tick <= 0) {
          f.tick = R.every;
          const e = this.nearest(w, f.x, f.z, R.radius);
          if (e) { w.bolt(f.x, 3, f.z, e.x, e.y + 1, e.z, 0xfff07a); w.damageEnemy(e, R.damage * f.pow * p.mods.damage, { by: p, element: 'lightning', kind: 'art', shock: CONFIG.status.shockTime, quiet: true }); }
          else w.particles.burst(f.x, 2.8, f.z, 0xfff07a, 3, 1, 0.1, 0.3, 0);
        }
      } else if (f.id === 'magmaShell') {
        // 주인을 따라다니며 주변을 태운다
        const M = A.magmaShell;
        f.x = p.x; f.z = p.z;
        if (f.tick <= 0) {
          f.tick = M.every;
          this.around(w, f.x, f.z, M.radius, (e) => w.damageEnemy(e, M.damage * f.pow * p.mods.damage, { by: p, element: 'fire', kind: 'art', burn: CONFIG.status.burnTime, quiet: true }));
          w.particles.ring(f.x, 0.2, f.z, 0xff7a20, M.radius, 14);
          w.particles.fx('fire_trail', f.x, 0.5, f.z, 3);
        }
      } else if (f.id === 'spirit') {
        const S = A.spirit;
        // 주인 어깨 위를 따라다닌다
        f.x += (p.x + Math.sin(p.facing + 2.2) * 0.9 - f.x) * Math.min(1, dt * 6);
        f.z += (p.z + Math.cos(p.facing + 2.2) * 0.9 - f.z) * Math.min(1, dt * 6);
        const col = ELEMENT_COLOR[p.element] ?? 0xd8d0ff;
        if (Math.random() < dt * 20) w.particles.burst(f.x, p.y + 1.9, f.z, col, 1, 0.4, 0.16, 0.4, 0.5);
        if (f.tick <= 0) {
          f.tick = S.every;
          const e = this.nearest(w, f.x, f.z, S.range);
          if (e) {
            w.bolt(f.x, p.y + 1.9, f.z, e.x, e.y + 1, e.z, col);
            const el = p.element;
            w.damageEnemy(e, S.damage * f.pow * p.mods.damage, { by: p, element: el, kind: 'art', burn: el === 'fire' ? 1.5 : undefined, chill: el === 'ice' ? 12 : undefined, shock: el === 'lightning' ? 1.5 : undefined, quiet: true });
          }
        }
      }
    }
  }

  /** AI 동료: 쓸 칸 (없으면 -1) */
  aiPick(p: Player, w: World): number {
    const A = C();
    for (let i = 0; i < 2; i++) {
      const s = p.arts[i];
      if (!s?.id || s.cd > 0) continue;
      const near = this.count(w, p.x, p.z, A.aiRange);
      const low = w.players.some((q) => q.alive() && q.hp < q.maxHp * A.aiHealAt);
      switch (s.id) {
        case 'spring': case 'bond': if (low) return i; break;
        case 'vineHeart': if (near >= 2 || low) return i; break;
        case 'magmaShell': if (low || near >= 2) return i; break;
        case 'wolfFang': break; // 질주는 엉뚱한 데로 가지 않게 AI는 쓰지 않는다
        case 'guard': if (low || near >= 3) return i; break;
        case 'feather': break; // 이동기는 쓰지 않는다 (엉뚱한 데로 날아가지 않게)
        case 'hourglass': if (near >= 2 && p.slots.some((q) => q.cd > 2)) return i; break;
        default: if (near >= 2 || w.enemies.some((e) => e.boss && !e.dead && p.dist(e) < A.aiRange)) return i;
      }
    }
    return -1;
  }

  private around(w: World, x: number, z: number, r: number, fn: (e: Enemy) => void) {
    for (const e of w.enemies) if (!e.dead && e.spawnT <= 0 && Math.hypot(e.x - x, e.z - z) < r + e.radius) fn(e);
  }
  private nearest(w: World, x: number, z: number, r: number) {
    let best: Enemy | null = null, bd = r;
    for (const e of w.enemies) { if (e.dead || e.spawnT > 0 || e.optional) continue; const d = Math.hypot(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
    return best;
  }
  private count(w: World, x: number, z: number, r: number) {
    let n = 0;
    for (const e of w.enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < r) n++;
    return n;
  }
}
