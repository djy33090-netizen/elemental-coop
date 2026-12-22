import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { Bridge, Grid, Obj, Tile } from './Grid';
import type { Room } from './Generator';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { LightSource } from '../render/LightPool';
import type { Element } from '../status/Status';

function hash(x: number, z: number, k = 0) {
  let h = (x * 374761393 + z * 668265263 + k * 1442695040) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface CrystalRt { x: number; z: number; room: number; cd: number; mesh: THREE.Group; glow: number }
interface BrazierRt { x: number; z: number; room: number; lit: boolean; flame: THREE.Mesh }
interface StrikeRt { x: number; z: number; t: number }

const EL_COLOR: Record<string, number> = { fire: 0xff7a30, ice: 0x80e0ff, lightning: 0xfff080, earth: 0xc8a060 };

/**
 * 지역마다 다른 규칙 (모두 칸 위치로 정해져 방장·친구 폰이 같은 결과를 만든다):
 *  ⚡ 폭풍 탑: 전투 중 예고 원에 번개가 떨어진다 (적도 맞는다)
 *  🏜️ 모래 유적: 모래 늪 위에서는 느려진다
 *  💎 수정 동굴: 수정을 원소로 맞히면 주변 적 모두에게 그 원소가 퍼진다
 *  🌑 어둠의 숲: 어둡다. 화로에 불을 붙이면 그 방이 밝아진다
 */
export class Hazards {
  readonly group = new THREE.Group();
  private sand: Uint8Array;
  readonly crystals: CrystalRt[] = [];
  readonly braziers: BrazierRt[] = [];
  private strikes: StrikeRt[] = [];
  private stormT = new Map<number, number>();
  private bolts: { mesh: THREE.Mesh; t: number }[] = [];
  private time = 0;
  private lightList: LightSource[] = [];
  /** 🥾 행군 길 위험 */
  private trail: 'lava' | 'water' | 'pit' | undefined;
  private crumbles: { cells: number[]; pit: boolean; st: 0 | 1 | 2; t: number }[] = [];
  private trailT = 0;
  private trailHits: { x: number; z: number; t: number }[] = [];
  /** 방장이 친구 폰에 보낼 사건: [종류, ...값] */
  events: number[][] = [];

  constructor(scene: THREE.Scene, private grid: Grid, private rooms: Room[], avoid: (x: number, z: number) => boolean) {
    const H = CONFIG.hazards;
    this.sand = new Uint8Array(grid.w * grid.h);
    const free = (x: number, z: number) => {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const i = grid.idx(x + dx, z + dz);
        if (grid.tiles[i] !== Tile.FLOOR || grid.obj[i] || grid.level[i] !== 0 || grid.stair[i] || grid.rail[i] || avoid(x + dx, z + dz)) return false;
      }
      return true;
    };
    const sandBoxes: number[] = [];
    for (const r of rooms) {
      if (r.type === 'start') continue;
      // 모래 늪: 방 바닥의 얼룩 모양 (문 앞은 피한다)
      if (r.theme === 'desert' && r.type !== 'boss') {
        for (let z = r.z0 + 1; z <= r.z1 - 1; z++) for (let x = r.x0 + 1; x <= r.x1 - 1; x++) {
          const i = grid.idx(x, z);
          if (grid.tiles[i] !== Tile.FLOOR || grid.level[i] !== 0 || grid.stair[i] || grid.obj[i] || avoid(x, z)) continue;
          const n = blob(x, z, 4, 71);
          if (n < H.sand.threshold) continue;
          this.sand[i] = 1;
          sandBoxes.push(x, z);
        }
      }
      if (r.size === 'small' || (r.type !== 'combat' && r.type !== 'boss')) continue;
      // 수정 / 화로: 방 안쪽의 빈 자리에 몇 개
      const want = r.theme === 'crystal' ? H.crystal.perRoom : r.theme === 'dark' ? H.dark.braziers : 0;
      if (!want) continue;
      const spots: [number, number][] = [];
      for (let z = r.z0 + 2; z <= r.z1 - 2; z++) for (let x = r.x0 + 2; x <= r.x1 - 2; x++) if (free(x, z)) spots.push([x, z]);
      spots.sort((a, b) => hash(a[0], a[1], 5 + r.id) - hash(b[0], b[1], 5 + r.id));
      const placed: [number, number][] = [];
      for (const [x, z] of spots) {
        if (placed.length >= want) break;
        if (Math.abs(x - r.cx) <= 1 && Math.abs(z - r.cz) <= 1) continue;
        if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 4)) continue;
        if (!free(x, z)) continue;
        placed.push([x, z]);
        grid.obj[grid.idx(x, z)] = Obj.PROP;
        if (r.theme === 'crystal') this.addCrystal(x, z, r.id);
        else this.addBrazier(x, z, r.id);
      }
    }
    if (sandBoxes.length) {
      const n = sandBoxes.length / 2;
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
      const m = new THREE.Matrix4(), c = new THREE.Color();
      for (let j = 0; j < n; j++) {
        const x = sandBoxes[j * 2], z = sandBoxes[j * 2 + 1];
        m.makeScale(1, 1, 1).setPosition(x, 0.02, z);
        mesh.setMatrixAt(j, m);
        mesh.setColorAt(j, c.setHex((x + z) % 2 ? 0xb08048 : 0xa47440).multiplyScalar(0.92 + hash(x, z, 3) * 0.16));
      }
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    for (let i = 0; i < 3; i++) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 14, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8d0ff).multiplyScalar(3), transparent: true, opacity: 0 }));
      bolt.visible = false;
      this.group.add(bolt);
      this.bolts.push({ mesh: bolt, t: 0 });
    }
    scene.add(this.group);
  }

  private addCrystal(x: number, z: number, room: number) {
    const g = new THREE.Group();
    const col = hash(x, z, 9) < 0.5 ? 0xff70e0 : 0x60f0ff;
    const mat = new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 });
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.5, 0.45), mat);
    a.position.y = 0.75; a.rotation.y = 0.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), mat);
    b.position.set(0.3, 0.45, 0.1); b.rotation.z = -0.3;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.7, 0.25), mat);
    c.position.set(-0.25, 0.35, -0.2); c.rotation.x = 0.3;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.9), new THREE.MeshLambertMaterial({ color: 0x3a2a50 }));
    base.position.y = 0.08;
    g.add(base, a, b, c);
    a.castShadow = true;
    g.position.set(x, 0, z);
    this.group.add(g);
    this.crystals.push({ x, z, room, cd: 0, mesh: g, glow: 0 });
  }

  private addBrazier(x: number, z: number, room: number) {
    const g = new THREE.Group();
    const iron = new THREE.MeshLambertMaterial({ color: 0x3a3a44 });
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), iron); leg.position.y = 0.35;
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.8), iron); bowl.position.y = 0.8;
    const coal = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), new THREE.MeshLambertMaterial({ color: 0x2a1a14 })); coal.position.y = 0.92;
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.45), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa030).multiplyScalar(2.2) }));
    flame.position.y = 1.2;
    flame.visible = false;
    g.add(leg, bowl, coal, flame);
    leg.castShadow = bowl.castShadow = true;
    g.position.set(x, 0, z);
    this.group.add(g);
    this.braziers.push({ x, z, room, lit: false, flame });
  }

  /** 모래 늪 위 이동 속도 배율 */
  slowAt(x: number, z: number) {
    const i = this.grid.idx(Math.round(x), Math.round(z));
    return this.sand[i] ? CONFIG.hazards.sand.slow : 1;
  }
  onSand(x: number, z: number) { return this.sand[this.grid.idx(Math.round(x), Math.round(z))] === 1; }

  /** 어둠의 정도 (0~1): 어둠의 숲 방에서, 꺼진 화로가 많을수록 어둡다 */
  darkness(room: Room | null) {
    if (!room || room.theme !== 'dark') return 0;
    const bs = this.braziers.filter((b) => b.room === room.id);
    if (!bs.length) return CONFIG.hazards.dark.base * 0.6;
    const lit = bs.filter((b) => b.lit).length / bs.length;
    return CONFIG.hazards.dark.base * (1 - lit);
  }

  lights(): LightSource[] {
    this.lightList.length = 0;
    for (const b of this.braziers) if (b.lit) this.lightList.push({ x: b.x, y: 1.6, z: b.z, color: 0xff9a40, intensity: 16, distance: 11, mode: 'flicker' });
    for (const c of this.crystals) if (c.glow > 0) this.lightList.push({ x: c.x, y: 1.4, z: c.z, color: 0xff80e8, intensity: 10 * c.glow, distance: 7, mode: 'pulse' });
    return this.lightList;
  }

  /** 원소 공격이 (x,z) 반지름 r에 닿았다: 화로 점화·수정 공명. 맞은 게 있으면 true */
  hitElement(x: number, z: number, r: number, el: Element, w: World, by?: Player) {
    if (el === 'none' as Element) return false;
    let hit = false;
    for (let i = 0; i < this.braziers.length; i++) {
      const b = this.braziers[i];
      if (Math.hypot(b.x - x, b.z - z) > r + 0.55) continue;
      hit = true;
      if (b.lit || el !== 'fire') continue;
      this.light(i, w);
      this.events.push([1, i]);
      const left = this.braziers.filter((q) => q.room === b.room && !q.lit).length;
      w.ui.floatText(left ? `화로 점화! (남은 화로 ${left})` : '방이 밝아졌다!', b.x, 2.2, b.z, 'fire');
    }
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (Math.hypot(c.x - x, c.z - z) > r + 0.6) continue;
      hit = true;
      if (c.cd > 0) continue;
      c.cd = CONFIG.hazards.crystal.cooldown;
      this.resonate(i, el, w, by);
    }
    return hit;
  }

  private light(i: number, w: World) {
    const b = this.braziers[i];
    if (b.lit) return;
    b.lit = true;
    b.flame.visible = true;
    sfx('ignite');
    w.particles.burst(b.x, 1.2, b.z, 0xffa030, 20, 2.5, 0.14, 0.6, 3);
  }

  /** 수정 공명: 주변 적 모두에게 그 원소 피해 + 상태 */
  private resonate(i: number, el: Element, w: World, by?: Player) {
    const c = this.crystals[i];
    const C = CONFIG.hazards.crystal;
    this.pulseFx(i, el, w);
    this.events.push([2, i, ['fire', 'ice', 'lightning', 'earth', 'wind'].indexOf(el)]);
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable || Math.hypot(e.x - c.x, e.z - c.z) > C.radius + e.radius) continue;
      w.damageEnemy(e, C.damage * (by?.mods.damage ?? 1), {
        by, element: el, kind: 'crystal', fromX: c.x, fromZ: c.z,
        burn: el === 'fire' ? CONFIG.status.burnTime : undefined,
        chill: el === 'ice' ? CONFIG.chill.perHit : undefined,
        shock: el === 'lightning' ? CONFIG.status.shockTime : undefined,
        press: el === 'earth' ? CONFIG.status.pressTime : undefined,
        gust: el === 'wind' ? CONFIG.status.gustTime : undefined,
      });
    }
  }

  private pulseFx(i: number, el: Element, w: World) {
    const c = this.crystals[i];
    const col = EL_COLOR[el] ?? 0xff80e8;
    c.glow = 1;
    sfx('charge', 0.6);
    w.particles.ring(c.x, 0.3, c.z, col, CONFIG.hazards.crystal.radius, 36);
    w.particles.burst(c.x, 1.2, c.z, col, 24, 4, 0.14, 0.6, 3);
    w.ui.floatText('수정 공명!', c.x, 2.4, c.z, 'charge');
  }

  /** 🥾 행군 길: 위험 종류와 무너지는 다리 */
  setTrail(kind: 'lava' | 'water' | 'pit' | undefined, list: { cells: number[]; pit: boolean }[] | undefined) {
    this.trail = kind;
    this.crumbles = (list ?? []).map((c) => ({ ...c, st: 0, t: 0 }));
    this.trailT = CONFIG.hazards.trail.first;
  }

  private trailFx(k: number, x: number, z: number, w: World) {
    const T = CONFIG.hazards.trail;
    if (k === 0) { // 용암 분출
      w.particles.pillar?.(x, 0, z, 0xff6020, T.radius, 1.6);
      w.particles.burst(x, 0.3, z, 0xff8030, 30, 6, 0.2, 0.8, 6);
      w.particles.ring(x, 0.1, z, 0xff5010, T.radius, 22);
      sfx('boom', 0.4); w.shake(0.25);
    } else if (k === 1) { // 고드름
      w.particles.burst(x, 2.5, z, 0xd0f4ff, 26, 5, 0.18, 0.7, 4);
      w.particles.ring(x, 0.1, z, 0x90e0ff, T.radius, 22);
      sfx('shatter', 0.45); w.shake(0.2);
    } else this.boltFx(x, z, w);
  }
  private dustFx(x: number, z: number, w: World) { w.particles.burst(x, 0.2, z, 0x9a8a78, 14, 2.5, 0.14, 0.6, 3); }

  /** 친구 폰: 방장이 보낸 사건 재생 */
  replay(e: number[], w: World) {
    if (e[0] === 1) this.light(e[1], w);
    else if (e[0] === 2) this.pulseFx(e[1], (['fire', 'ice', 'lightning', 'earth', 'wind'][e[2]] ?? 'lightning') as Element, w);
    else if (e[0] === 3) this.boltFx(e[1] / 10, e[2] / 10, w);
    else if (e[0] === 4) this.dustFx(e[1] / 10, e[2] / 10, w);
    else if (e[0] === 5) this.trailFx(e[1], e[2] / 10, e[3] / 10, w);
    else if (e[0] === 6) w.telegraphs.circle(e[1] / 10, 0, e[2] / 10, CONFIG.hazards.trail.radius, CONFIG.hazards.trail.warn, [0xff6020, 0x90e0ff, 0xb0a0ff][e[3]] ?? 0xffffff);
  }

  private boltFx(x: number, z: number, w: World) {
    const b = this.bolts.find((q) => q.t <= 0) ?? this.bolts[0];
    b.t = 0.25;
    b.mesh.position.set(x, 7, z);
    b.mesh.visible = true;
    w.particles.burst(x, 0.3, z, 0xd8d0ff, 26, 5, 0.16, 0.5, 5);
    w.particles.ring(x, 0.1, z, 0xb0a0ff, CONFIG.hazards.storm.radius, 24);
    w.shake(0.35);
    sfx('thunder', 0.5);
  }

  /** sim: 방장(또는 혼자)만 규칙을 돌린다. 친구 폰은 연출만 */
  update(dt: number, w: World, sim: boolean) {
    this.time += dt;
    const S = CONFIG.hazards.storm;
    for (const b of this.bolts) {
      if (b.t <= 0) continue;
      b.t -= dt;
      (b.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, b.t / 0.25);
      b.mesh.scale.x = b.mesh.scale.z = 0.6 + Math.random() * 0.8;
      if (b.t <= 0) b.mesh.visible = false;
    }
    for (const c of this.crystals) {
      c.cd = Math.max(0, c.cd - dt);
      c.glow = Math.max(0, c.glow - dt * 1.5);
      c.mesh.children[1].scale.setScalar(1 + c.glow * 0.25);
    }
    for (const b of this.braziers) if (b.lit) {
      b.flame.scale.set(1, 0.85 + Math.sin(this.time * 12 + b.x) * 0.15, 1);
      if (Math.random() < dt * 6) w.particles.burst(b.x, 1.4, b.z, 0xffa030, 1, 0.4, 0.08, 0.6, 2);
    }
    // 모래 늪: 밟으면 모래가 튄다
    for (const p of w.players) if (p.alive() && p.moving && this.onSand(p.x, p.z) && Math.random() < dt * 8) w.particles.burst(p.x, 0.1, p.z, 0xc8a06a, 2, 1, 0.08, 0.4, 1);
    if (!sim) return;
    this.updateTrail(dt, w);
    // 번개: 전투 중인 폭풍 방
    for (const r of this.rooms) {
      if (r.theme !== 'storm' || r.state !== 'active') { this.stormT.delete(r.id); continue; }
      let t = this.stormT.get(r.id) ?? S.first;
      t -= dt;
      if (t <= 0) {
        t = S.every * (0.75 + Math.random() * 0.5);
        const ps = w.players.filter((p) => p.alive() && w.grid.room(Math.round(p.x), Math.round(p.z)) === r.id);
        const es = w.enemies.filter((e) => !e.dead && e.room === r.id);
        for (let k = 0; k < S.count; k++) {
          const onPlayer = ps.length && (Math.random() < S.onPlayer || !es.length);
          const tgt = onPlayer ? ps[Math.floor(Math.random() * ps.length)] : es[Math.floor(Math.random() * es.length)];
          if (!tgt) break;
          const x = tgt.x + (Math.random() - 0.5) * 2.4, z = tgt.z + (Math.random() - 0.5) * 2.4;
          if (w.grid.get(Math.round(x), Math.round(z)) === Tile.WALL) continue;
          w.telegraphs.circle(x, 0, z, S.radius, S.warn, 0xb0a0ff);
          this.strikes.push({ x, z, t: S.warn });
        }
      }
      this.stormT.set(r.id, t);
    }
    for (let i = this.strikes.length - 1; i >= 0; i--) {
      const s = this.strikes[i];
      s.t -= dt;
      if (s.t > 0) continue;
      this.strikes.splice(i, 1);
      this.boltFx(s.x, s.z, w);
      this.events.push([3, Math.round(s.x * 10), Math.round(s.z * 10)]);
      for (const p of w.players) if (p.alive() && Math.hypot(p.x - s.x, p.z - s.z) < S.radius + p.radius) w.damagePlayer(p, S.playerDamage, s.x, s.z);
      for (const e of [...w.enemies]) {
        if (e.dead || e.untargetable || Math.hypot(e.x - s.x, e.z - s.z) > S.radius + e.radius) continue;
        w.damageEnemy(e, S.enemyDamage, { element: 'lightning', kind: 'storm', shock: CONFIG.status.shockTime, fromX: s.x, fromZ: s.z });
      }
      this.hitElement(s.x, s.z, S.radius, 'lightning', w);
    }
  }

  /** 🥾 행군 길: 무너지는 다리 + 길 위에 떨어지는 위험 (방장만) */
  private updateTrail(dt: number, w: World) {
    if (!this.trail) return;
    const T = CONFIG.hazards.trail, g = this.grid;
    const standing = (i: number) => w.players.some((p) => p.alive() && p.falling <= 0 && g.idx(Math.round(p.x), Math.round(p.z)) === i);
    for (const c of this.crumbles) {
      if (c.st === 0) {
        // 다른 무엇(불 등)으로 이미 없어졌으면 다시 놓일 때까지 기다린다
        if (c.cells.some((i) => (c.pit ? g.tiles[i] !== Tile.FLOOR : g.frozen[i] <= 0))) { c.st = 2; c.t = T.back; continue; }
        if (!c.cells.some(standing)) continue;
        c.st = 1; c.t = T.shake;
        // 돌다리는 남은 시간이 짧아지면 깜빡이다 사라진다 (얼음 판과 같은 규칙)
        if (!c.pit) for (const i of c.cells) g.frozen[i] = T.shake;
        const i = c.cells[c.cells.length >> 1];
        w.ui.floatText('다리가 흔들린다!', i % g.w, 1.2, Math.floor(i / g.w), 'hint');
        sfx('quake', 0.35);
      } else if (c.st === 1) {
        c.t -= dt;
        if (Math.random() < dt * 10) {
          const i = c.cells[Math.floor(Math.random() * c.cells.length)], x = i % g.w, z = Math.floor(i / g.w);
          this.dustFx(x, z, w); this.events.push([4, x * 10, z * 10]);
        }
        if (c.t > 0) continue;
        if (c.pit) for (const i of c.cells) g.set(i % g.w, Math.floor(i / g.w), Tile.PIT);
        else for (const i of c.cells) g.frozen[i] = 0;
        c.st = 2; c.t = T.back;
        sfx('boom', 0.3);
      } else {
        c.t -= dt;
        if (c.t > 0) continue;
        c.st = 0;
        if (c.pit) for (const i of c.cells) g.set(i % g.w, Math.floor(i / g.w), Tile.FLOOR);
        else for (const i of c.cells) { g.frozen[i] = T.bridgeT; g.bridge[i] = Bridge.STONE; }
        g.version++;
      }
    }
    // 길 위에 있는 사람 쪽으로 위험이 떨어진다 (방 안에서는 쉰다)
    const k = this.trail === 'lava' ? 0 : this.trail === 'water' ? 1 : 2;
    const onPath = w.players.filter((p) => p.alive() && g.room(Math.round(p.x), Math.round(p.z)) < 0 && g.get(Math.round(p.x), Math.round(p.z)) === Tile.FLOOR);
    if (onPath.length) {
      this.trailT -= dt;
      if (this.trailT <= 0) {
        this.trailT = T.every * (0.75 + Math.random() * 0.5);
        for (let n = 0; n < T.count; n++) {
          const p = onPath[Math.floor(Math.random() * onPath.length)];
          const x = p.x + (Math.random() - 0.5) * 2 * T.spread, z = p.z + (Math.random() - 0.5) * 2 * T.spread;
          const t = g.get(Math.round(x), Math.round(z));
          if (t === Tile.WALL || t === Tile.VOID) continue;
          w.telegraphs.circle(x, 0, z, T.radius, T.warn, [0xff6020, 0x90e0ff, 0xb0a0ff][k]);
          this.events.push([6, Math.round(x * 10), Math.round(z * 10), k]);
          this.trailHits.push({ x, z, t: T.warn });
        }
      }
    }
    for (let i = this.trailHits.length - 1; i >= 0; i--) {
      const s = this.trailHits[i];
      s.t -= dt;
      if (s.t > 0) continue;
      this.trailHits.splice(i, 1);
      this.trailFx(k, s.x, s.z, w);
      this.events.push([5, k, Math.round(s.x * 10), Math.round(s.z * 10)]);
      for (const p of w.players) if (p.alive() && Math.hypot(p.x - s.x, p.z - s.z) < T.radius + p.radius) w.damagePlayer(p, T.damage, s.x, s.z);
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); });
  }
}

function blob(x: number, z: number, cell: number, k: number) {
  const gx = Math.floor(x / cell), gz = Math.floor(z / cell);
  const fx = x / cell - gx, fz = z / cell - gz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(gx, gz, k), b = hash(gx + 1, gz, k), c = hash(gx, gz + 1, k), d = hash(gx + 1, gz + 1, k);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
