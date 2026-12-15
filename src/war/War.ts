// ⚔️ "지금은 전쟁 중": 전황(방어선·대피 못 한 주민·다음 습격) + 지역 이벤트(방어전·호위·구조·역공명 기둥) + 습격 + 환경음·연기
// 방장(혼자)이 상태를 정하고, 친구 화면은 net()으로 받은 숫자만 그린다 (모습 그리기는 양쪽 공통 render)
import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World, EnemySpawn } from '../core/World';
import type { Room } from '../dungeon/Generator';
import type { Enemy } from '../entities/Enemy';
import { Militia } from '../coop/Allies';
import { Rubble, Pillar } from './props';
import { WAR_PLAN, WAR_TEXT, type Front, type WarEventKind } from '../content/war';
import type { RegionId } from '../content/regions';

const KINDS: WarEventKind[] = ['defense', 'escort', 'rescue', 'pillar'];
const EV_STATES = ['wait', 'run', 'done', 'fail'] as const;
type EvState = (typeof EV_STATES)[number];
const FRONTS: Front[] = ['danger', 'holding', 'broken', 'stable'];
const NPC_COLORS = [0xf0ece4, 0xc08a50, 0x8a9aa8, 0xd0b080, 0xa07050];

interface WarEv {
  kind: WarEventKind;
  room: Room;
  state: EvState;
  t: number; waveT: number; hp: number;
  who: string;
  /** 갇힌·숨은 주민 위치 (보이면 npcOn) */
  nx: number; nz: number; npcOn: boolean;
  /** 안전한 곳 (호위) */
  sx: number; sz: number;
  props: Enemy[];
  /** 이 일로 줄어드는 '대피 못 한 주민' 수 */
  saves: number;
  radioed: boolean;
}
interface Vis { barricade: THREE.Group | null; npc: Militia | null; npcColor: number }

export class War {
  active = false;
  front: Front = 'stable';
  trapped = 0;
  raidT = 0;
  events: WarEv[] = [];
  /** 친구 화면용: 받은 이벤트 숫자 */
  private netEv: number[][] = [];
  private vis: Vis[] = [];
  private ambT = 5;
  private smokeT = 0;
  private smoke: { x: number; z: number }[] = [];
  /** 무전 말풍선 (동료 NPC가 말한다) */
  onRadio: (text: string) => void = () => {};

  constructor(private w: World) {}

  /** 지역 시작: 표대로 이벤트를 방에 붙이고, 도착 연출 (불타는 연기·대피 행렬) */
  start(region: RegionId) {
    this.clear();
    const w = this.w, d = w.dungeon, plan = WAR_PLAN[region];
    if (!d || !plan || !plan.events.length) return;
    this.active = true;
    this.front = 'danger';
    this.trapped = plan.trapped;
    this.raidT = CONFIG.war.raidFirst;
    // 이벤트 방: 메인 길의 전투방 (첫 전투방은 동료가 지키는 방어선이라 그다음부터)
    const rooms = d.rooms.filter((r) => r.type === 'combat' && r.main).sort((a, b) => a.order - b.order);
    const pick = rooms.length > 2 ? rooms.slice(1) : rooms;
    const per = Math.max(1, Math.floor(plan.trapped / plan.events.length));
    plan.events.forEach((kind, i) => {
      const room = pick[Math.min(pick.length - 1, Math.floor(((i + 1) / (plan.events.length + 1)) * pick.length))];
      if (!room || this.events.some((e) => e.room === room)) return;
      const prev = d.rooms.find((r) => r.main && r.order === room.order - 1) ?? d.rooms[0];
      const corner = w.findSolidNear(Math.round(room.x0 + 2 + Math.random() * 2), Math.round(room.z0 + 2 + Math.random() * 2));
      const c = w.findSolidNear(Math.round(room.cx), Math.round(room.cz));
      const ev: WarEv = {
        kind, room, state: 'wait', t: 0, waveT: 0, hp: CONFIG.war.barricadeHp, who: plan.who[i % plan.who.length],
        nx: kind === 'escort' ? corner.x : c.x, nz: kind === 'escort' ? corner.z : c.z, npcOn: kind === 'escort',
        sx: prev.cx, sz: prev.cz, props: [], saves: kind === 'escort' || kind === 'rescue' ? per : 0, radioed: false,
      };
      this.events.push(ev);
    });
    // 남은 주민을 이벤트에 고루 나눈 뒤 나머지는 보스를 치유하면 돌아온다
    // 불타는 집들: 방 가장자리 몇 곳에서 연기가 오른다
    for (const r of d.rooms.slice(0, 6)) this.smoke.push(w.findSolidNear(Math.round(r.x0 + 1), Math.round(r.z1 - 1)));
    // 대피 행렬: 출발 방에서 주민들이 줄지어 빠져나간다
    const s0 = d.rooms[0], a = Math.random() * Math.PI * 2;
    for (let i = 0; i < 5; i++) w.later(0.4 + i * 0.35, () => w.healed.spawn(s0.cx + Math.sin(a) * 1.5, w.grid.topHeight(Math.round(s0.cx), Math.round(s0.cz)), s0.cz + Math.cos(a) * 1.5, NPC_COLORS[i % NPC_COLORS.length], false, a + Math.PI));
    w.ui.banner(`⚔️ ${plan.arrive}`, 4);
  }

  clear() {
    for (const v of this.vis) this.dropVis(v);
    this.vis = [];
    this.events = [];
    this.netEv = [];
    this.smoke = [];
    this.active = false;
    this.front = 'stable';
    this.trapped = 0;
  }

  /** 이 방이 아직 끝나면 안 되는가 (방어전이 진행 중) */
  /** 시간 제한이 걸린 일(바리케이드·기둥)이 진행 중인가 (친구 폰은 받은 상태로) */
  timed() {
    if (this.active) return this.events.some((e) => e.state === 'run' && (e.kind === 'defense' || e.kind === 'pillar'));
    return this.netEv.some((a) => EV_STATES[a[1]] === 'run' && (KINDS[a[0]] === 'defense' || KINDS[a[0]] === 'pillar'));
  }
  holds(roomId: number) { return this.events.some((e) => e.room.id === roomId && e.kind === 'defense' && e.state === 'run'); }

  /** 보스 치유 → 전황 안정, 주민이 돌아온다 */
  stabilize() {
    if (!this.active) return;
    this.front = 'stable';
    this.trapped = 0;
    this.welcome();
  }
  private welcome() {
    const w = this.w;
    w.ui.banner('🕊 전황 안정 — 숨어 있던 주민들이 돌아온다', 3.5);
    const p = w.players[0];
    if (!p) return;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      w.later(0.2 * i, () => w.healed.spawn(p.x + Math.sin(a) * 6, p.y, p.z + Math.cos(a) * 6, NPC_COLORS[i % NPC_COLORS.length], false, a + Math.PI));
    }
  }

  // ───────── 방장(혼자) ─────────
  update(dt: number) {
    const w = this.w;
    if (!this.active || !w.dungeon) return;
    this.ambient(dt);
    if (this.front === 'stable') { this.render(dt); return; }
    for (const ev of this.events) this.tickEvent(ev, dt);
    // 습격: 오래 머물면 마물이 몰려온다 (보스와 싸우는 중에는 멈춤)
    const inBoss = w.dungeon.rooms.some((r) => r.type === 'boss' && r.state === 'active');
    if (!inBoss) {
      this.raidT -= dt;
      if (this.raidT <= 0) { this.raidT = CONFIG.war.raidEvery; this.raid(); }
    }
    if (this.events.length && this.events.every((e) => e.state === 'done' || e.state === 'fail') && this.front === 'danger') this.front = 'holding';
    this.render(dt);
  }

  private tickEvent(ev: WarEv, dt: number) {
    const w = this.w, C = CONFIG.war, r = ev.room, T = WAR_TEXT[ev.kind];
    if (ev.state === 'done' || ev.state === 'fail') return;
    const begin = () => {
      ev.state = 'run';
      w.ui.banner(T.start, 3);
      sfx('alarm', 0.8);
      this.onRadio(T.radio);
      w.onBark(ev.kind === 'defense' ? 'defense' : 'rescue');
    };
    if (ev.kind === 'defense') {
      if (ev.state === 'wait' && r.state === 'active') { begin(); ev.t = C.defenseTime; ev.waveT = 3; ev.hp = C.barricadeHp; }
      if (ev.state !== 'run') return;
      ev.t -= dt; ev.waveT -= dt;
      if (ev.waveT <= 0) { ev.waveT = C.defenseWave; this.spawnAround(r, C.defenseCount + Math.floor(w.floor * 0.5), r.id); }
      // 바리케이드에 붙은 마물이 부순다
      for (const e of w.enemies) if (!e.dead && !e.prop && e.spawnT <= 0 && Math.hypot(e.x - ev.nx, e.z - ev.nz) < 1.6 + e.radius) ev.hp -= C.barricadeDps * dt;
      if (ev.hp <= 0) { ev.state = 'fail'; this.front = 'broken'; w.ui.banner(T.fail, 3); sfx('rock', 1); w.shake(0.6); }
      else if (ev.t <= 0) { ev.state = 'done'; this.reward(ev); }
    } else if (ev.kind === 'rescue') {
      if (ev.state === 'wait' && r.state === 'active') {
        begin();
        for (let i = 0; i < C.rubbleCount; i++) {
          const a = (i / C.rubbleCount) * Math.PI * 2;
          const q = w.findSolidNear(Math.round(ev.nx + Math.sin(a) * 1.2), Math.round(ev.nz + Math.cos(a) * 1.2));
          const rb = new Rubble();
          w.addEnemy(rb, q.x, q.z, r.id);
          ev.props.push(rb);
        }
        ev.npcOn = true;
      }
      if (ev.state === 'run' && ev.props.every((p) => p.dead)) { ev.state = 'done'; this.reward(ev); this.flee(ev); }
    } else if (ev.kind === 'pillar') {
      if (ev.state === 'wait' && r.state === 'active') {
        begin();
        const pl = new Pillar();
        w.addEnemy(pl, ev.nx, ev.nz, r.id);
        ev.props.push(pl);
        ev.t = C.pillarTime;
      }
      if (ev.state !== 'run') return;
      const pl = ev.props[0] as Pillar;
      if (pl.dead) { ev.state = 'done'; this.reward(ev); return; }
      ev.t -= dt;
      pl.charge = 1 - ev.t / C.pillarTime;
      if (ev.t <= 0) {
        // 터진다: 주변 피해 + 마물이 몰려오고, 기둥은 다시 차오른다
        ev.t = C.pillarTime;
        w.particles.ring(pl.x, 0.3, pl.z, 0xa040ff, 6, 40);
        w.particles.burst(pl.x, 2, pl.z, 0x6020a0, 60, 7, 0.25, 1, 3);
        for (const p of w.players) if (p.alive() && p.dist(pl) < 6) w.damagePlayer(p, C.pillarBlast, pl.x, pl.z);
        this.spawnAround(r, C.pillarWave, r.id);
        sfx('explode', 1); w.shake(0.8);
        if (!ev.radioed) { ev.radioed = true; w.ui.banner(WAR_TEXT.pillar.fail, 2.5); }
      }
    } else if (ev.kind === 'escort') {
      const lead = w.players.filter((p) => p.alive()).sort((a, b) => Math.hypot(a.x - ev.nx, a.z - ev.nz) - Math.hypot(b.x - ev.nx, b.z - ev.nz))[0];
      if (!lead) return;
      const dl = Math.hypot(lead.x - ev.nx, lead.z - ev.nz);
      if (ev.state === 'wait' && r.state === 'cleared' && dl < 1.8) {
        begin();
        w.ui.floatText(`${ev.who}: 고마워요… 데려가 주세요!`, ev.nx, 2, ev.nz, 'ally-say');
      }
      if (ev.state !== 'run') return;
      // 마물이 가까우면 웅크린다
      const scared = w.enemies.some((e) => !e.dead && !e.prop && Math.hypot(e.x - ev.nx, e.z - ev.nz) < 2.5);
      if (!scared && dl > 1.3) {
        const s = Math.min(dl - 1.2, C.escortSpeed * dt);
        const nx = ev.nx + ((lead.x - ev.nx) / dl) * s, nz = ev.nz + ((lead.z - ev.nz) / dl) * s;
        // 벽·구멍에 막히면 잠시 뒤 플레이어 곁으로 (길을 잃지 않게)
        if (!w.grid.isHole(Math.round(nx), Math.round(nz)) && w.grid.topHeight(Math.round(nx), Math.round(nz)) <= w.grid.topHeight(Math.round(ev.nx), Math.round(ev.nz)) + 1) { ev.nx = nx; ev.nz = nz; ev.waveT = 0; }
        else ev.waveT += dt;
      }
      if (dl > 14 || ev.waveT > 1.5) { const q = w.findSolidNear(Math.round(lead.x - 1), Math.round(lead.z)); ev.nx = q.x; ev.nz = q.z; ev.waveT = 0; }
      // 안전한 곳 표시
      if (Math.floor(w.stats.time * 2) !== Math.floor((w.stats.time - dt) * 2)) w.particles.ring(ev.sx, 0.15, ev.sz, 0x7dff9a, C.escortSafe, 24);
      if (Math.hypot(ev.nx - ev.sx, ev.nz - ev.sz) < C.escortSafe) { ev.state = 'done'; this.reward(ev); this.flee(ev); }
    }
  }

  private reward(ev: WarEv) {
    const w = this.w, R = CONFIG.war.reward;
    w.ui.banner(WAR_TEXT[ev.kind].done, 3);
    sfx('solve', 0.8);
    w.addCoins(R.coins, ev.nx, 2, ev.nz);
    w.gainXp(R.xp);
    this.trapped = Math.max(0, this.trapped - ev.saves);
    if (ev.saves) w.onBark('rescue');
  }
  /** 구한 주민이 꾸벅하고 도망쳐 사라진다 */
  private flee(ev: WarEv) {
    ev.npcOn = false;
    this.w.healed.spawn(ev.nx, this.w.grid.topHeight(Math.round(ev.nx), Math.round(ev.nz)), ev.nz, NPC_COLORS[0]);
    this.w.ui.floatText(`${ev.who}: 고마워요!`, ev.nx, 2, ev.nz, 'ally-say');
  }

  /** 습격 웨이브: 가장 앞에 선 플레이어 둘레에서 */
  raid() {
    const w = this.w, C = CONFIG.war, p = w.players.find((q) => q.alive());
    if (!p || !w.dungeon) return;
    const room = w.dungeon.rooms.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1);
    const n = Math.round(C.raidCount + (w.floor - 1) * C.raidPerFloor);
    const kinds: EnemySpawn[] = ['slime', 'archer', 'spirit', 'golem', 'bomber'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const q = w.findSolidNear(Math.round(p.x + Math.sin(a) * C.raidDist), Math.round(p.z + Math.cos(a) * C.raidDist));
      w.spawnEnemy(kinds[Math.floor(Math.random() * Math.min(kinds.length, 2 + w.floor))], q.x, q.z, room?.id ?? -1);
    }
    w.ui.banner('⚠ 마물 습격! 늑장 부리면 계속 몰려온다', 2.5);
    sfx('alarm', 1);
    w.shake(0.3);
    this.onRadio(['습격이 또 와!', '서쪽 방어선 뚫렸어!', '조심해, 몰려온다!'][Math.floor(Math.random() * 3)]);
    w.onBark('defense');
  }

  private spawnAround(r: Room, n: number, roomId: number) {
    const w = this.w;
    const kinds: EnemySpawn[] = ['slime', 'archer', 'spirit', 'golem'];
    for (let i = 0; i < n; i++) {
      const side = i % 4;
      const x = side === 0 ? r.x0 + 1 : side === 1 ? r.x1 - 1 : r.x0 + 1 + Math.random() * (r.x1 - r.x0 - 2);
      const z = side === 2 ? r.z0 + 1 : side === 3 ? r.z1 - 1 : r.z0 + 1 + Math.random() * (r.z1 - r.z0 - 2);
      const q = w.findSolidNear(Math.round(x), Math.round(z));
      w.spawnEnemy(kinds[Math.floor(Math.random() * kinds.length)], q.x, q.z, roomId);
    }
    sfx('roar', 0.4);
  }

  /** 환경음 (종소리·멀리 폭발·함성·무너짐) + 불타는 집 연기. 친구 화면도 각자 */
  private ambient(dt: number) {
    if (this.front === 'stable') return;
    const w = this.w, C = CONFIG.war;
    if ((this.ambT -= dt) <= 0) {
      this.ambT = C.ambient[0] + Math.random() * (C.ambient[1] - C.ambient[0]);
      const s = (['bell', 'boom', 'shout', 'crumble'] as const)[Math.floor(Math.random() * 4)];
      sfx(s, 0.5);
    }
    if ((this.smokeT -= dt) <= 0) {
      this.smokeT = C.smokeEvery;
      for (const s of this.smoke) {
        w.particles.burst(s.x, 1.5, s.z, 0x3a3436, 2, 0.6, 0.35, 2.2, -1.6);
        if (Math.random() < 0.5) w.particles.burst(s.x, 0.8, s.z, 0xff8030, 1, 0.8, 0.1, 0.8, -2.5);
      }
    }
  }

  // ───────── 모습 (양쪽 공통) ─────────
  private data(): number[][] {
    return this.events.map((e) => [KINDS.indexOf(e.kind), EV_STATES.indexOf(e.state), Math.round(e.nx * 100) / 100, Math.round(e.nz * 100) / 100, e.npcOn ? 1 : 0, Math.round((e.hp / CONFIG.war.barricadeHp) * 100), Math.round(e.t), Math.round(e.sx), Math.round(e.sz)]);
  }
  private render(dt: number) { this.draw(this.active ? this.data() : this.netEv, dt); }

  private draw(list: number[][], dt: number) {
    const w = this.w;
    list.forEach((a, i) => {
      const v = this.vis[i] ?? (this.vis[i] = { barricade: null, npc: null, npcColor: NPC_COLORS[(i + 1) % NPC_COLORS.length] });
      const kind = KINDS[a[0]], st = EV_STATES[a[1]];
      // 바리케이드: 방어전 중에만
      const showBar = kind === 'defense' && st === 'run';
      if (showBar && !v.barricade) v.barricade = this.makeBarricade(a[2], a[3]);
      if (v.barricade) {
        v.barricade.visible = showBar;
        const k = a[5] / 100;
        v.barricade.scale.y = 0.35 + k * 0.65;
      }
      const showNpc = a[4] === 1 && st !== 'done';
      if (showNpc && !v.npc) { v.npc = new Militia(v.npcColor); w.scene.add(v.npc.group); }
      if (v.npc) {
        v.npc.group.visible = showNpc;
        if (showNpc) {
          const m = v.npc;
          m.moving = Math.hypot(a[2] - m.x, a[3] - m.z) > 0.02;
          if (m.moving) m.faceTo(a[2], a[3]);
          m.x = a[2]; m.z = a[3];
          m.y = w.grid ? w.grid.topHeight(Math.round(m.x), Math.round(m.z)) : 0;
          m.pose(dt, st === 'wait' || (kind === 'rescue' && st === 'run'));
        }
      }
    });
  }
  private makeBarricade(x: number, z: number) {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a6030 }), dark = new THREE.MeshLambertMaterial({ color: 0x5a3a20 });
    for (let i = -1; i <= 1; i++) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), dark);
      post.position.set(i * 0.7, 0.55, 0); g.add(post);
    }
    for (const y of [0.35, 0.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.12), wood); b.position.set(0, y, 0.1); b.rotation.z = y === 0.35 ? 0.08 : -0.06; g.add(b); }
    const top = this.w.grid ? this.w.grid.topHeight(Math.round(x), Math.round(z)) : 0;
    g.position.set(x, top, z + 0.8);
    this.w.scene.add(g);
    return g;
  }
  private dropVis(v: Vis) {
    if (v.barricade) this.w.scene.remove(v.barricade);
    if (v.npc) this.w.scene.remove(v.npc.group);
  }

  // ───────── 온라인 ─────────
  net() { return [FRONTS.indexOf(this.front), this.trapped, Math.round(this.raidT), this.active ? 1 : 0, this.data()] as const; }
  private guestFront: Front = 'stable';
  /** 친구 화면: 받은 상태 → 전황 숫자 + 모습 */
  applyNet(n: readonly [number, number, number, number, number[][]] | undefined, dt: number) {
    if (n) {
      const f = FRONTS[n[0]];
      if (f === 'stable' && this.guestFront !== 'stable' && n[3]) this.welcomeGuest();
      this.guestFront = f;
      this.front = f; this.trapped = n[1]; this.raidT = n[2];
      this.netEv = n[4];
      this.guestOn = n[3] === 1;
    }
    if (this.guestOn) { this.ambientGuest(dt); this.draw(this.netEv, dt); }
  }
  guestOn = false;
  private ambientGuest(dt: number) {
    if (this.front === 'stable') return;
    if ((this.ambT -= dt) <= 0) {
      const C = CONFIG.war;
      this.ambT = C.ambient[0] + Math.random() * (C.ambient[1] - C.ambient[0]);
      sfx((['bell', 'boom', 'shout', 'crumble'] as const)[Math.floor(Math.random() * 4)], 0.5);
    }
  }
  private welcomeGuest() {
    const w = this.w, p = w.players[1] ?? w.players[0];
    if (!p) return;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; w.healed.spawn(p.x + Math.sin(a) * 6, p.y, p.z + Math.cos(a) * 6, NPC_COLORS[i % NPC_COLORS.length], false, a + Math.PI); }
  }
  /** 친구 화면: 층이 바뀌면 모습을 치운다 */
  resetGuest() { for (const v of this.vis) this.dropVis(v); this.vis = []; this.netEv = []; this.guestOn = false; this.guestFront = 'stable'; this.front = 'stable'; }

  /** 위쪽 전황 한 줄 (없으면 '') */
  hudText() {
    const on = this.active || this.guestOn;
    if (!on) return '';
    const F = { danger: '🛡 방어선 위태', holding: '🛡 방어선 버티는 중', broken: '🛡 방어선 무너짐', stable: '🕊 전황 안정' }[this.front];
    if (this.front === 'stable') return F;
    const m = Math.max(0, this.raidT), mm = Math.floor(m / 60), ss = Math.floor(m % 60).toString().padStart(2, '0');
    const run = (this.active ? this.data() : this.netEv).find((a) => EV_STATES[a[1]] === 'run');
    const ev = run ? KINDS[run[0]] : null;
    const extra = ev === 'defense' ? ` · 🛡 바리케이드 ${run![5]}% · 남은 ${run![6]}초` : ev === 'pillar' ? ` · ⏳ 기둥 폭발까지 ${run![6]}초` : ev === 'escort' ? ' · 🏠 초록 원까지 데려가기' : ev === 'rescue' ? ' · 🧱 잔해 부수기' : '';
    return `${F} · 🏠 대피 못 한 주민 ${this.trapped} · ⏱ 습격까지 ${mm}:${ss}${extra}`;
  }
}
