import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { makeElite } from '../entities/Elite';
import { spawnPack } from '../entities/foes';
import { RaidChief } from '../entities/RaidChief';
import type { BossBar } from '../entities/Bosses';
import { regionOf, type Room } from './Generator';
import type { World, EnemySpawn } from '../core/World';

/** 터치 기기(폰)인가 — 한꺼번에 나오는 수를 줄인다 */
const TOUCH = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

/**
 * ⚔️ 레이드 방 진행 (방장·혼자 하기에서만 돈다)
 * 문이 닫히면 웨이브 3번: 사방 입구 넷에서 마물이 줄지어 들어온다.
 * 웨이브 끝에 대장(돌격대장 → 마물 대장)이 나오고, 대장까지 쓰러뜨려야 다음 웨이브.
 * 한꺼번에 살아 있는 수는 maxAlive까지 — 나머지는 쓰러지는 대로 채운다.
 */
export class Raid {
  room: Room | null = null;
  wave = 0;
  phase: 'idle' | 'spawn' | 'rest' | 'done' = 'idle';
  private t = 0;
  private gate = 0;
  private gates: { x: number; z: number }[] = [];
  private queue: { kind: EnemySpawn; elite: boolean }[] = [];
  private chiefTier = 0;
  private chief: RaidChief | null = null;
  private glowT = 0;

  /** 이 방이 아직 레이드 중인가 (방 클리어를 막는다) */
  holds(rid: number) { return this.room?.id === rid && (this.phase === 'spawn' || this.phase === 'rest'); }
  get on() { return this.phase === 'spawn' || this.phase === 'rest'; }

  /** 화면 표시용: 웨이브 몇 번째 / 전체, 남은 적 */
  info(w: World): number[] | null {
    const r = this.room;
    if (!r || !this.on) return null;
    return [this.wave, CONFIG.raid.waves.length, this.queue.length + this.alive(w) + (this.chiefTier ? 1 : 0), r.cx, r.cz];
  }

  private alive(w: World) {
    const id = this.room?.id;
    let n = 0;
    for (const e of w.enemies) if (!e.dead && !e.optional && e.room === id) n++;
    return n;
  }

  start(r: Room, w: World) {
    this.room = r;
    this.wave = 0;
    // 입구 넷: 방 네 변의 가운데 (벽 바로 안쪽)
    const cand = [{ x: r.cx, z: r.z0 + 1 }, { x: r.x1 - 1, z: r.cz }, { x: r.cx, z: r.z1 - 1 }, { x: r.x0 + 1, z: r.cz }];
    this.gates = cand.map((c) => w.findSolidNear(c.x, c.z)).filter((s) => w.grid.room(Math.round(s.x), Math.round(s.z)) === r.id);
    if (!this.gates.length) this.gates = [{ x: r.cx, z: r.cz }];
    this.nextWave(w);
  }

  private nextWave(w: World) {
    const R = CONFIG.raid;
    this.wave++;
    const i = this.wave - 1;
    const table = ((CONFIG.foes.table[regionOf(w.floor).id] ?? CONFIG.foes.table.rabbit) as [EnemySpawn, number][]).filter(([k]) => k !== 'raccoon');
    const total = table.reduce((a, [, wt]) => a + wt, 0);
    this.queue = [];
    for (let n = 0; n < R.waves[i]; n++) {
      let x = Math.random() * total;
      for (const [k, wt] of table) { x -= wt; if (x <= 0) { this.queue.push({ kind: k, elite: false }); break; } }
    }
    // 정예는 웨이브 뒤쪽에 섞는다 (끝까지 긴장)
    for (let e = 0; e < R.elites[i] && e < this.queue.length; e++) this.queue[this.queue.length - 1 - e * 3].elite = true;
    this.chiefTier = R.chiefAt[i] ?? 0;
    this.phase = 'spawn';
    this.t = 0.6;
    const last = this.wave === R.waves.length;
    w.ui.banner(this.wave === 1 ? `⚔️ 레이드! 사방에서 몰려온다 — 웨이브 1/${R.waves.length}` : `⚔️ 웨이브 ${this.wave}/${R.waves.length}${last ? ' — 마지막!' : ''}`, 3);
    sfx('alarm');
    sfx('roar', 0.6);
    w.shake(0.4);
    for (const g of this.gates) w.particles.burst(g.x, 0.4, g.z, 0xff4030, 24, 3, 0.14, 0.7, 3);
  }

  update(dt: number, w: World) {
    const r = this.room;
    if (!r || !this.on) return;
    const R = CONFIG.raid;
    this.t -= dt;
    // 사방 입구 넷을 붉게 빛내 '사방에서 온다'를 보여 준다 (입자라 친구 화면에도 간다)
    if ((this.glowT -= dt) <= 0) {
      this.glowT = 0.7;
      for (const g of this.gates) { w.particles.flash(g.x, 0.05, g.z, 0xff4030, 1.4, 0.8); w.particles.shock(g.x, 0.05, g.z, 0xff6040, 1.8, 0.7); }
    }
    if (this.chief?.dead) { this.chief = null; w.ui.setBosses([]); }
    if (this.phase === 'rest') {
      if (this.t <= 0) this.nextWave(w);
      return;
    }
    // 입구에서 줄지어 들어온다
    if (this.t <= 0) {
      this.t = R.every;
      let alive = this.alive(w);
      const cap = TOUCH ? R.maxAliveTouch : R.maxAlive;
      for (let k = 0; k < R.burst && this.queue.length && alive < cap; k++) {
        const g = this.pickGate(w);
        const q = this.queue.shift()!;
        const s = w.findSolidNear(g.x + (Math.random() - 0.5) * 1.6, g.z + (Math.random() - 0.5) * 1.6);
        if (w.grid.room(Math.round(s.x), Math.round(s.z)) !== r.id) { this.queue.push(q); continue; }
        const pack = spawnPack(w, q.kind, s.x, s.z, r.id);
        for (const e of pack) {
          e.spawnT = Math.min(e.spawnT, 0.35);
          if (q.elite) makeElite(e, w);
          // 🚀 렉 줄이기: 몰려오는 졸개는 그림자를 그리지 않는다 (마리당 그리기 4번 → 0번). 정예는 그대로
          else e.group.traverse((o) => { o.castShadow = false; });
        }
        alive += pack.length;
      }
      // 무리가 다 들어오면 대장
      if (!this.queue.length && this.chiefTier && !this.chief) this.spawnChief(w);
    }
    if (this.queue.length || this.chiefTier || this.chief) return;
    const last = this.wave >= R.waves.length;
    const alive = this.alive(w);
    if (!last && alive <= R.next) {
      this.phase = 'rest';
      this.t = R.rest;
      w.ui.banner(`웨이브 ${this.wave} 버텼다! 다음 웨이브까지 ${R.rest}초`, 2.5);
      sfx('solve', 0.5);
    } else if (last && alive === 0) this.finish(w);
  }

  /** 플레이어 바로 옆 입구는 건너뛴다 (눈앞에서 튀어나오지 않게) */
  private pickGate(w: World) {
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[this.gate++ % this.gates.length];
      if (!w.players.some((p) => p.alive() && Math.hypot(p.x - g.x, p.z - g.z) < 3)) return g;
    }
    return this.gates[this.gate++ % this.gates.length];
  }

  private spawnChief(w: World) {
    const r = this.room!;
    const tier = this.chiefTier as 1 | 2;
    this.chiefTier = 0;
    const c = new RaidChief(tier);
    // 지역 마물 중 가벼운 것을 함성으로 부른다
    const table = (CONFIG.foes.table[regionOf(w.floor).id] ?? CONFIG.foes.table.rabbit) as [EnemySpawn, number][];
    c.summonKinds = table.filter(([k]) => k !== 'raccoon' && k !== 'golem').slice(0, 3).map(([k]) => k);
    if (!c.summonKinds.length) c.summonKinds = ['slime'];
    const g = this.pickGate(w);
    const s = w.findSolidNear(g.x, g.z);
    w.addEnemy(c, s.x, s.z, r.id);
    this.chief = c;
    w.ui.setBosses([c as unknown as BossBar]);
    w.ui.banner(tier === 2 ? '👹 마물 대장이 나타났다! 돌진은 옆으로, 폭격 원은 피해서' : '💢 중간보스 돌격대장 등장! 벽 쪽으로 돌진을 유도하면 휘청인다', 4);
    sfx('roar');
    w.shake(0.7);
    w.particles.burst(s.x, 1, s.z, c.color, 50, 5, 0.22, 1, 4);
  }

  private finish(w: World) {
    const r = this.room!;
    const G = CONFIG.raid.reward;
    this.phase = 'done';
    w.gainXp(G.xp);
    w.stats.coins += G.coins;
    for (const p of w.players) { if (p.downed) p.revive(w, G.heal); else p.heal(p.maxHp * G.heal, w); }
    w.onArtifact(r.cx, 0.5, r.cz);
    w.ui.banner(`🏆 레이드 완료! 경험치 +${G.xp} · 동전 +${G.coins} · 아티팩트`, 4);
    sfx('levelUp');
    w.shake(0.3);
  }
}
