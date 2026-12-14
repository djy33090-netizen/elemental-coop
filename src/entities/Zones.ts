import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { applyBurn, applyChill, type Element } from '../status/Status';
import { trigger, vaporVeil } from '../coop/reactions';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import { STAFF_STATS } from '../content/staffs';


interface Flame { x: number; z: number; t: number; tick: number; by: Player | null; mesh: THREE.Mesh }
interface Blizzard { x: number; z: number; r: number; t: number; tick: number; n: number; by: Player; disc: THREE.Mesh }
interface Vapor { x: number; z: number; r: number; t: number }
interface Meteor { x: number; z: number; t: number; by: Player; rock: THREE.Mesh }
interface Patch { x: number; z: number; r: number; t: number; t0: number; tick: number; by: Player | null; disc: THREE.Mesh }
interface Cloud { x: number; z: number; r: number; t: number; tick: number; by: Player; group: THREE.Group }
interface Magnet { x: number; z: number; r: number; t: number; tick: number; by: Player | null; disc: THREE.Mesh }
interface Vortex { x: number; z: number; t: number; tick: number; a: number; disc: THREE.Mesh }

const flameGeo = new THREE.BoxGeometry(0.9, 0.06, 0.9);
const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a20).multiplyScalar(1.6), transparent: true, opacity: 0.7, depthWrite: false });

/** 바닥에 남는 범위 효과: 불길, 눈보라, 수증기, 메테오, 합체 소용돌이 */
export class Zones {
  flames = new Map<number, Flame>();
  blizzards: Blizzard[] = [];
  vapors: Vapor[] = [];
  meteors: Meteor[] = [];
  vortex: Vortex | null = null;
  patches: Patch[] = [];
  clouds: Cloud[] = [];
  magnets: Magnet[] = [];
  private patchMat = new THREE.MeshBasicMaterial({ color: 0xc8f0ff, transparent: true, opacity: 0.45, depthWrite: false });
  private patchGeo = new THREE.CircleGeometry(1, 20);

  constructor(private scene: THREE.Scene) {}

  // ── 불길 (불길 대시, 메테오) ──
  addFlame(x: number, z: number, t: number, by: Player | null, w: World) {
    const cx = Math.round(x), cz = Math.round(z);
    if (!w.grid.solid(cx, cz) && !w.grid.isLiquid(cx, cz)) return;
    if (w.grid.melt(cx, cz)) { sfx('melt', 0.4); w.particles.burst(cx, 0.2, cz, 0xf0f8ff, 6, 2, 0.15, 0.5, 2); }
    if (!w.grid.solid(cx, cz)) return;
    const key = w.grid.idx(cx, cz);
    const f = this.flames.get(key);
    if (f) { f.t = Math.max(f.t, t); f.by = by ?? f.by; return; }
    const mesh = new THREE.Mesh(flameGeo, flameMat);
    mesh.position.set(cx, w.grid.levelAt(cx, cz) + 0.04, cz);
    this.scene.add(mesh);
    this.flames.set(key, { x: cx, z: cz, t, tick: 0, by, mesh });
  }

  removeFlame(key: number) {
    const f = this.flames.get(key);
    if (!f) return;
    this.scene.remove(f.mesh);
    this.flames.delete(key);
  }

  /** 반경 안의 불길 칸들을 없애고 개수를 돌려준다 (수증기 장막 판정) */
  quenchFlames(x: number, z: number, r: number) {
    let n = 0;
    for (const [k, f] of this.flames) if (Math.hypot(f.x - x, f.z - z) <= r) { this.removeFlame(k); n++; }
    return n;
  }

  /**
   * (x,z)에 깔린 동료의 원소 범위 (브론의 원소 입히기). self가 만든 것은 제외.
   * 불길·메테오 불 = 불 / 눈보라·빙판 = 얼음
   */
  elementAt(x: number, z: number, self: Player, w: World): Element | null {
    const f = this.flames.get(w.grid.idx(Math.round(x), Math.round(z)));
    if (f && f.by && f.by !== self) return 'fire';
    for (const b of this.blizzards) if (b.by !== self && Math.hypot(b.x - x, b.z - z) <= b.r) return 'ice';
    for (const pt of this.patches) if (pt.by && pt.by !== self && Math.hypot(pt.x - x, pt.z - z) <= pt.r) return 'ice';
    for (const c of this.clouds) if (c.by !== self && Math.hypot(c.x - x, c.z - z) <= c.r) return 'lightning';
    if (w.iceWalls.rockNear(x, z, self, 1.6)) return 'earth';
    return null;
  }

  // ── 뇌운 (노바): 아래의 적에게 번개가 떨어진다 ──
  addCloud(x: number, z: number, by: Player, w: World) {
    const C = CONFIG.nova.cloud;
    const r = C.radius * by.mods.areaMul;
    const group = new THREE.Group();
    const cmat = new THREE.MeshLambertMaterial({ color: 0x4a4860, emissive: 0x141020, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2, d = i ? r * 0.45 : 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.4), cmat);
      m.position.set(Math.cos(a) * d, 4 + Math.random() * 0.4, Math.sin(a) * d);
      group.add(m);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: 0xfff080, transparent: true, opacity: 0.12, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.06;
    group.add(disc);
    group.position.set(x, w.grid.levelAt(Math.round(x), Math.round(z)), z);
    this.scene.add(group);
    this.clouds.push({ x, z, r, t: C.duration, tick: 0.2, by, group });
  }

  // ── 자기 폭풍 (번개+대지 반응): 적을 가운데로 끌어당기며 피해 ──
  addMagnet(x: number, z: number, by: Player | null, w: World) {
    const C = CONFIG.reactions.magnet;
    const disc = new THREE.Mesh(new THREE.RingGeometry(C.radius * 0.2, C.radius, 36), new THREE.MeshBasicMaterial({ color: 0xc080ff, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, w.grid.levelAt(Math.round(x), Math.round(z)) + 0.07, z);
    this.scene.add(disc);
    this.magnets.push({ x, z, r: C.radius, t: C.time, tick: 0, by, disc });
  }

  // ── 눈보라 ──
  addBlizzard(x: number, z: number, by: Player) {
    const C = CONFIG.ice.blizzard;
    const r = C.radius * by.mods.areaMul;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.18, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.05, z);
    this.scene.add(disc);
    this.blizzards.push({ x, z, r, t: C.duration * by.mods.ultTime, tick: 0, n: 0, by, disc });
    sfx('blizzard');
  }

  addVapor(x: number, z: number, r: number, t: number) { this.vapors.push({ x, z, r, t }); }

  // ── 메테오 ──
  addMeteor(x: number, z: number, by: Player, w: World) {
    const C = CONFIG.fire.meteor;
    const r = C.radius * by.mods.areaMul;
    w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, r, C.delay, 0xff6020);
    const rock = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff5a10).multiplyScalar(2) }));
    rock.position.set(x + 4, 14, z - 4);
    this.scene.add(rock);
    this.meteors.push({ x, z, t: C.delay, by, rock });
    sfx('fireball', 0.8);
  }

  // ── 합체 궁극기 ──
  // ── 빙판 (빙판 지팡이): 위에 선 적에게 계속 냉기, 아래 액체는 얼린다 ──
  addFrostPatch(x: number, z: number, r: number, t: number, by: Player | null, w: World) {
    if (this.patches.length >= 12) { const old = this.patches.shift()!; this.scene.remove(old.disc); }
    const disc = new THREE.Mesh(this.patchGeo, this.patchMat.clone());
    disc.rotation.x = -Math.PI / 2;
    disc.scale.setScalar(r);
    disc.position.set(x, w.grid.levelAt(Math.round(x), Math.round(z)) + 0.05, z);
    this.scene.add(disc);
    this.patches.push({ x, z, r, t, t0: t, tick: 0, by, disc });
    w.particles.burst(x, 0.2, z, 0xe0f8ff, 10, r * 1.5, 0.1, 0.4, 1);
    for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz++)
      for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx++) if (Math.hypot(cx - x, cz - z) <= r) w.grid.freeze(cx, cz);
  }

  startVortex(x: number, z: number) {
    const C = CONFIG.fusion;
    const disc = new THREE.Mesh(new THREE.RingGeometry(C.radius - 0.3, C.radius, 48), new THREE.MeshBasicMaterial({ color: 0xffa0ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.06, z);
    this.scene.add(disc);
    this.vortex = { x, z, t: C.duration, tick: 0, a: 0, disc };
    sfx('fusion');
  }

  update(dt: number, w: World) {
    // 뇌운
    this.clouds = this.clouds.filter((c) => {
      c.t -= dt;
      c.group.rotation.y += dt * 0.3;
      if (c.t <= 0) { this.scene.remove(c.group); return false; }
      c.tick -= dt;
      if (c.tick <= 0) {
        c.tick = CONFIG.nova.cloud.every;
        const inside = w.enemies.filter((e) => !e.dead && e.spawnT <= 0 && Math.hypot(e.x - c.x, e.z - c.z) <= c.r + e.radius);
        if (inside.length) {
          const e = inside[Math.floor(Math.random() * inside.length)];
          w.bolt(e.x + (Math.random() - 0.5), 4, e.z + (Math.random() - 0.5), e.x, e.y + e.height * 0.5, e.z, 0xfff080);
          w.particles.burst(e.x, e.y + 0.2, e.z, 0xffe860, 8, 3, 0.08, 0.25, 2);
          w.damageEnemy(e, CONFIG.nova.cloud.damage * c.by.mods.damage, { by: c.by, element: 'lightning', kind: 'cloud', shock: CONFIG.status.shockTime, quiet: true });
          sfx('spark', 0.6);
        }
      }
      return true;
    });
    // 자기 폭풍
    this.magnets = this.magnets.filter((m) => {
      const C = CONFIG.reactions.magnet;
      m.t -= dt;
      m.disc.rotation.z += dt * 3;
      if (m.t <= 0) { this.scene.remove(m.disc); (m.disc.material as THREE.Material).dispose(); return false; }
      for (const e of w.enemies) {
        if (e.dead || e.boss || e.heavy) continue;
        const d = Math.hypot(e.x - m.x, e.z - m.z);
        if (d > m.r + e.radius || d < 0.4) continue;
        e.move(w.grid, ((m.x - e.x) / d) * C.pull * dt, ((m.z - e.z) / d) * C.pull * dt, e.floats);
      }
      if (Math.random() < dt * 20) { const a = Math.random() * Math.PI * 2; w.particles.burst(m.x + Math.cos(a) * m.r, 0.5, m.z + Math.sin(a) * m.r, 0xd0a0ff, 1, 1, 0.08, 0.3, 0); }
      m.tick -= dt;
      if (m.tick <= 0) {
        m.tick = C.every;
        for (const e of [...w.enemies]) {
          if (e.dead || Math.hypot(e.x - m.x, e.z - m.z) > m.r + e.radius) continue;
          w.damageEnemy(e, C.damage, { by: m.by ?? undefined, element: 'none', kind: 'magnet', noReact: true, quiet: true });
        }
      }
      return true;
    });
    // 빙판
    this.patches = this.patches.filter((pt) => {
      pt.t -= dt;
      (pt.disc.material as THREE.MeshBasicMaterial).opacity = 0.45 * Math.min(1, pt.t / 0.6);
      if (pt.t <= 0) { this.scene.remove(pt.disc); (pt.disc.material as THREE.Material).dispose(); return false; }
      pt.tick -= dt;
      if (pt.tick <= 0) {
        pt.tick = 0.6;
        for (const e of w.enemies) {
          if (e.dead || e.floats || Math.hypot(e.x - pt.x, e.z - pt.z) > pt.r + e.radius * 0.5) continue;
          applyChill(e, w, pt.by, STAFF_STATS.field.patchChill);
        }
      }
      return true;
    });
    // 불길
    for (const [k, f] of this.flames) {
      f.t -= dt;
      if (f.t <= 0) { this.removeFlame(k); continue; }
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7;
      f.mesh.scale.setScalar(Math.min(1, f.t * 2));
      if (Math.random() < dt * 9) w.particles.burst(f.x + (Math.random() - 0.5) * 0.8, 0.1, f.z + (Math.random() - 0.5) * 0.8, Math.random() < 0.6 ? 0xff7a20 : 0xffd060, 1, 0.3, 0.12, 0.6, 2.2);
      f.tick -= dt;
      if (f.tick <= 0) {
        f.tick = 0.4;
        for (const e of [...w.enemies]) {
          if (e.dead || e.floats || Math.round(e.x) !== f.x || Math.round(e.z) !== f.z) continue;
          w.damageEnemy(e, CONFIG.fire.dash.trailDps * 0.4 * (f.by?.mods.damage ?? 1), { by: f.by ?? undefined, element: 'fire', kind: 'trail', burn: 2, quiet: true });
        }
      }
    }
    // 눈보라
    for (const b of [...this.blizzards]) {
      b.t -= dt;
      const C = CONFIG.ice.blizzard;
      for (let i = 0; i < 6; i++) if (Math.random() < dt * 30) {
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * b.r;
        w.particles.burst(b.x + Math.cos(a) * rr, 2.5 + Math.random() * 1.5, b.z + Math.sin(a) * rr, 0xf4fbff, 1, 1.2, 0.09, 0.9, -1);
      }
      b.tick -= dt;
      if (b.tick <= 0) {
        b.tick = C.tick;
        b.n++;
        for (let cz = Math.round(b.z - b.r); cz <= Math.round(b.z + b.r); cz++)
          for (let cx = Math.round(b.x - b.r); cx <= Math.round(b.x + b.r); cx++)
            if (Math.hypot(cx - b.x, cz - b.z) <= b.r) w.grid.freeze(cx, cz);
        for (const e of [...w.enemies]) {
          if (e.dead || Math.hypot(e.x - b.x, e.z - b.z) > b.r + e.radius) continue;
          w.damageEnemy(e, C.damage * b.by.mods.damage, { by: b.by, element: 'ice', kind: 'blizzard', chill: b.n % C.chillEvery === 0 ? CONFIG.chill.perHit : 0, quiet: true });
        }
      }
      (b.disc.material as THREE.MeshBasicMaterial).opacity = 0.18 * Math.min(1, b.t);
      if (b.t <= 0) { this.scene.remove(b.disc); b.disc.geometry.dispose(); this.blizzards.splice(this.blizzards.indexOf(b), 1); }
    }
    // 수증기 장막: 안의 적은 플레이어를 못 본다
    for (const v of [...this.vapors]) {
      v.t -= dt;
      if (Math.random() < dt * 22) {
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * v.r;
        w.particles.burst(v.x + Math.cos(a) * rr, 0.3 + Math.random(), v.z + Math.sin(a) * rr, Math.random() < 0.5 ? 0xe8ecf0 : 0xc8d0d8, 1, 0.3, 0.75, 1.3, 0.4);
      }
      for (const e of w.enemies) if (!e.dead && !e.boss && Math.hypot(e.x - v.x, e.z - v.z) < v.r + e.radius) e.status.blind = 0.25;
      if (v.t <= 0) this.vapors.splice(this.vapors.indexOf(v), 1);
    }
    // 메테오
    for (const m of [...this.meteors]) {
      m.t -= dt;
      const k = Math.max(0, m.t / CONFIG.fire.meteor.delay);
      m.rock.position.set(m.x + 4 * k, 14 * k + 0.5, m.z - 4 * k);
      m.rock.rotation.x += dt * 5; m.rock.rotation.y += dt * 4;
      if (Math.random() < 0.8) w.particles.burst(m.rock.position.x, m.rock.position.y, m.rock.position.z, 0xff8030, 2, 0.6, 0.25, 0.4, 1);
      if (m.t <= 0) {
        this.scene.remove(m.rock);
        this.meteors.splice(this.meteors.indexOf(m), 1);
        const C = CONFIG.fire.meteor;
        const r = C.radius * m.by.mods.areaMul;
        sfx('meteor');
        w.shake(0.9);
        w.hitstop(0.08);
        w.particles.burst(m.x, 0.5, m.z, 0xff6a20, 70, 8, 0.3, 1.1, 6);
        w.particles.burst(m.x, 0.5, m.z, 0x4a3a30, 25, 5, 0.25, 1, 5);
        w.particles.ring(m.x, 0.1, m.z, 0xffb040, r, 40);
        w.explode(m.x, m.z, r, C.damage, 'fire', m.by, { burn: CONFIG.status.burnTime, knock: 7, kind: 'meteor', quiet: true });
        for (let i = 0; i < C.flames * 3; i++) {
          const a = Math.random() * Math.PI * 2, rr = Math.random() * r * 0.8;
          this.addFlame(m.x + Math.cos(a) * rr, m.z + Math.sin(a) * rr, 3, m.by, w);
        }
      }
    }
    // 합체 소용돌이: 적을 빨아들이며 불과 얼음으로 계속 때린다
    const v = this.vortex;
    if (v) {
      const C = CONFIG.fusion;
      v.t -= dt;
      v.a += dt * 7;
      v.disc.rotation.z = v.a;
      for (let i = 0; i < 2; i++) {
        const arm = v.a + i * Math.PI;
        for (let s = 0; s < 3; s++) {
          const rr = C.radius * (0.25 + ((v.a * 0.3 + s / 3) % 1) * 0.75);
          const aa = arm + rr * 0.6;
          w.particles.burst(v.x + Math.cos(aa) * rr, 0.4 + s * 0.5, v.z + Math.sin(aa) * rr, i === 0 ? 0xff7a20 : 0x7ae0ff, 1, 0.6, 0.22, 0.5, 1);
        }
      }
      for (const e of w.enemies) {
        if (e.dead || e.heavy) continue;
        const d = Math.hypot(e.x - v.x, e.z - v.z);
        if (d < C.radius + 1 && d > 0.6) { e.kbx += ((v.x - e.x) / d) * C.pull * dt * 4; e.kbz += ((v.z - e.z) / d) * C.pull * dt * 4; }
      }
      v.tick -= dt;
      if (v.tick <= 0) {
        v.tick = C.tick;
        for (const e of [...w.enemies]) {
          if (e.dead || Math.hypot(e.x - v.x, e.z - v.z) > C.radius + e.radius) continue;
          w.damageEnemy(e, C.tickDamage * w.coop.fusionMult, { element: 'none', kind: 'fusion', noReact: true, quiet: true });
          if (!e.dead) { applyBurn(e, w, null, 1.5); if (e.status.chill < 66) applyChill(e, w, null, Math.min(20, 66 - e.status.chill)); }
        }
        w.shake(0.35);
      }
      if (v.t <= 0) {
        this.scene.remove(v.disc);
        this.vortex = null;
        sfx('explode');
        sfx('shatter', 0.6);
        w.shake(1);
        w.hitstop(0.15);
        w.particles.burst(v.x, 1, v.z, 0xff7a20, 80, 9, 0.3, 1.2, 6);
        w.particles.burst(v.x, 1, v.z, 0x7ae0ff, 80, 9, 0.3, 1.2, 6);
        w.particles.ring(v.x, 0.2, v.z, 0xffffff, C.radius, 60);
        for (const e of [...w.enemies]) {
          if (e.dead || Math.hypot(e.x - v.x, e.z - v.z) > C.radius + 1 + e.radius) continue;
          w.damageEnemy(e, C.finalDamage * w.coop.fusionMult, { element: 'none', kind: 'fusion', noReact: true, big: true, knock: 6, fromX: v.x, fromZ: v.z });
          if (!e.dead) applyChill(e, w, null, CONFIG.chill.max);
        }
      }
    }
  }

  /** 서리 폭발이 불길과 겹치면 수증기 장막 */
  frostMeetsFlames(x: number, z: number, r: number, w: World) {
    const n = this.quenchFlames(x, z, r);
    if (n > 0) vaporVeil(x, z, w);
    return n > 0;
  }

  clear() {
    for (const k of [...this.flames.keys()]) this.removeFlame(k);
    this.blizzards.forEach((b) => this.scene.remove(b.disc));
    this.meteors.forEach((m) => this.scene.remove(m.rock));
    if (this.vortex) this.scene.remove(this.vortex.disc);
    for (const pt of this.patches) { this.scene.remove(pt.disc); (pt.disc.material as THREE.Material).dispose(); }
    this.patches = [];
    this.clouds.forEach((c) => this.scene.remove(c.group));
    this.magnets.forEach((m) => this.scene.remove(m.disc));
    this.clouds = []; this.magnets = [];
    this.blizzards = []; this.vapors = []; this.meteors = []; this.vortex = null;
  }
}

export { trigger };
