import { EXPRS } from '../players/models';
import { ARTIFACT_IDS } from '../content/artifacts';
import { AFFIXES, eliteLook } from '../entities/Elite';
import { makeFoe } from '../entities/foes';
import { RaidChief } from '../entities/RaidChief';
import { makeMidBoss } from '../entities/MidBosses';
import { worldSave } from '../progression/RunSave';
import { NATIVE_KINDS, FOES, bossSeenKey } from '../content/foes';
import type { PlayerCommand, InputSource } from '../core/Input';
import type { World } from '../core/World';
import type { Enemy, EnemyKind } from '../entities/Enemy';
import { Slime, Archer, FlameSpirit, FrostGolem } from '../entities/enemies';
import { Guardian } from '../entities/Guardians';
import { Bomber, Shaman } from '../entities/enemies2';
import { WardOrb, LightningRod, type BossBar } from '../entities/Bosses';
import { makeFloorBoss } from '../entities/BossFactory';
import { Post } from '../entities/Bosses2';
import { PROJ_TYPES } from '../entities/Projectiles';
import { Rubble, Pillar } from '../war/props';
import { CONFIG } from '../config';
import { MARK_ELS } from '../coop/CoopMech';

/**
 * 온라인 협동 = 방장 권한 방식.
 * - 방장 폰이 실제 게임을 돌리고, 초당 SNAP_HZ번 상태(스냅샷)를 보낸다.
 * - 친구 폰은 자기 조작만 방장에게 보내고, 받은 상태로 화면을 그린다.
 * 던전 모양은 같은 시드로 양쪽이 똑같이 만들므로 보내지 않는다.
 */
export const SNAP_HZ = 20;
export const INPUT_HZ = 30;

const r2 = (v: number) => Math.round(v * 100) / 100;
const ENEMY_KINDS: EnemyKind[] = ['slime', 'archer', 'spirit', 'golem', 'guardian', 'colossus', 'magma', 'warden', 'orb', 'bomber', 'shaman', 'king', 'rubble', 'pillar',
  'warded', 'twin', 'linker', 'boar', 'summoner', 'shielder', 'bat', 'raccoon', ...NATIVE_KINDS,
  'lrod', 'nest', 'bmirror', 'thorn', 'sandqueen', 'mirrorlord', 'shade', 'principal', 'chief', 'vinehunter', 'frostalpha', 'magmaturtle', 'mimic'];

/** 친구 조작: 이번 프레임 눌림(스킬·회피 등)은 보내는 사이에 놓치지 않게 모은다 */
const ONE_SHOT = ['skill1', 'skill2', 'skill3', 'ult', 'dodge', 'menuLeft', 'menuRight', 'confirm', 'swap', 'follow', 'art1', 'art2', 'fuse', 'merge'] as const;

export class InputPacker {
  private acc: Partial<PlayerCommand> = {};
  add(c: PlayerCommand) { for (const k of ONE_SHOT) if (c[k]) this.acc[k] = true; }
  take(c: PlayerCommand): PlayerCommand {
    const out = { ...c };
    for (const k of ONE_SHOT) out[k] = !!(c[k] || this.acc[k]);
    this.acc = {};
    if (out.aimWorld) out.aimWorld = { x: r2(out.aimWorld.x), z: r2(out.aimWorld.z) };
    return out;
  }
}

const EMPTY: PlayerCommand = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, skill1: false, skill2: false, skill3: false, ult: false, dodge: false, interact: false, menuLeft: false, menuRight: false, confirm: false, swap: false, follow: false, map: false, art1: false, art2: false, fuse: false, fuseHeld: false, merge: false, mergeHeld: false, hold1: false, hold2: false, hold3: false, holdU: false };

/** 방장 쪽: 친구 폰에서 온 조작을 P2 입력으로 쓴다 */
export class RemoteSource implements InputSource {
  readonly label = 'Online';
  private cmd: PlayerCommand = { ...EMPTY };
  private fresh = false;
  set(c: PlayerCommand) {
    // 아직 읽지 않은 눌림은 유지 (메시지 두 개가 한 프레임에 오는 경우)
    if (this.fresh) for (const k of ONE_SHOT) c[k] = !!(c[k] || this.cmd[k]);
    this.cmd = c;
    this.fresh = true;
  }
  read(): PlayerCommand {
    const c = this.cmd;
    if (this.fresh) { this.fresh = false; return c; }
    const held = { ...c };
    for (const k of ONE_SHOT) held[k] = false;
    return held;
  }
  reset() { this.cmd = { ...EMPTY }; this.fresh = false; }
}

/** 방장: 지금 상태를 작게 묶는다 */
export function makeSnapshot(w: World) {
  return {
    t: 's',
    p: w.players.map((p) => [
      r2(p.x), r2(p.y), r2(p.z), r2(p.facing), Math.round(p.hp), p.maxHp, Math.round(p.ult), p.downed ? 1 : 0,
      p.moving ? 1 : 0, r2(p.swing), r2(p.dodgeT), r2(p.iframes), r2(p.aimAngle),
      ...p.slots.map((s) => r2(s.cd)), p.netExtra().map(r2), r2(p.shieldKind === 'ember' ? -p.shield : p.shield),
      p.arts.flatMap((a) => [a.id ? ARTIFACT_IDS.indexOf(a.id) : -1, a.lv, r2(a.cd)]),
      EXPRS.indexOf(p.expr), r2(p.exprT),
    ]),
    e: w.enemies.filter((e) => !e.dead).map((e) => [
      e.id, ENEMY_KINDS.indexOf(e.kind), r2(e.x), r2(e.y), r2(e.z), r2(e.facing), Math.round(e.hp), e.maxHp, r2(e.spawnT), r2(e.flash),
      r2(e.status.burn), Math.round(e.status.chill), r2(e.status.frozen), r2(e.stun), e.netFlag(), r2(e.status.weak), r2(e.status.freezeImmune + e.status.chillImmune), r2(e.status.shock), r2(e.status.press),
      e.affix ? AFFIXES.indexOf(e.affix) : -1, r2(e.status.gust), r2(e.status.markT), MARK_ELS.indexOf(e.status.markEl), r2(e.status.wet),
    ]),
    pr: w.projectiles.list.map((p) => [PROJ_TYPES.indexOf(p.type), r2(p.x), r2(p.y), r2(p.z), r2(p.vx), r2(p.vz)]),
    g: Math.round(w.coopGauge),
    k: w.stats.kills,
    c: w.stats.coins,
    cu: w.curse,
    ch: (() => { const c = w.dungeon?.challengeLeft(); return c ? [r2(c.t), c.x, c.z] : null; })(),
    rd: w.dungeon?.raidInfo(w) ?? null,
    al: w.allies.net(),
    wr: w.war.net(),
    iw: w.iceWalls.net(),
    mg: w.merge.net(w),
  };
}
export type Snapshot = ReturnType<typeof makeSnapshot>;

function makeEnemy(kind: EnemyKind, el: number): Enemy {
  switch (kind) {
    case 'slime': return new Slime();
    case 'archer': return new Archer();
    case 'spirit': return new FlameSpirit();
    case 'golem': return new FrostGolem();
    case 'colossus': case 'magma': case 'warden': case 'king': case 'thorn': case 'sandqueen': case 'mirrorlord': case 'shade': case 'principal': return makeFloorBoss(kind);
    case 'lrod': return new LightningRod(null);
    case 'nest': case 'bmirror': return new Post(kind, null, 100);
    case 'orb': return new WardOrb(null, 0);
    case 'bomber': return new Bomber();
    case 'shaman': return new Shaman();
    case 'rubble': return new Rubble();
    case 'pillar': return new Pillar();
    case 'guardian': return new Guardian(el & 1 ? 'ice' : 'fire');
    case 'chief': return new RaidChief(el & 4096 ? 2 : 1);
    case 'vinehunter': case 'frostalpha': case 'magmaturtle': return makeMidBoss(kind, 1);
    default: return makeFoe(kind);
  }
}

/**
 * 친구 화면: 받은 상태를 목표로 두고, 매 프레임 부드럽게 따라간다.
 * (네트워크가 초당 20번이라 바로 옮기면 뚝뚝 끊겨 보인다)
 */
export class SnapshotView {
  private target: Snapshot | null = null;
  private byId = new Map<number, { e: Enemy; tx: number; ty: number; tz: number }>();
  private pt: { x: number; y: number; z: number }[] = [];
  private bossKey = '';

  receive(s: Snapshot) { this.target = s; }

  apply(w: World, dt: number) {
    const s = this.target;
    const k = Math.min(1, dt * 14);
    // 🤝 동료 NPC: 받은 상태가 있으면 맞추고, 없으면 목표로 부드럽게
    if (s && s.al) w.allies.applyNet(s.al, dt); else w.allies.tick(dt);
    w.war.applyNet(s?.wr, dt);
    if (s) {
      this.target = null;
      s.p.forEach((a, i) => {
        const p = w.players[i];
        if (!p) return;
        const n = p.slots.length;
        this.pt[i] = { x: a[0] as number, y: a[1] as number, z: a[2] as number };
        p.facing = a[3] as number; p.hp = a[4] as number; p.maxHp = a[5] as number; p.ult = a[6] as number;
        p.downed = a[7] === 1; p.moving = a[8] === 1; p.swing = Math.max(p.swing, a[9] as number);
        p.dodgeT = a[10] as number; p.iframes = a[11] as number; p.aimAngle = a[12] as number;
        for (let j = 0; j < n; j++) p.slots[j].cd = a[13 + j] as number;
        p.setNetExtra((a[13 + n] as number[]) ?? []);
        { const sh = (a[14 + n] as number) ?? 0; p.shield = Math.abs(sh); if (sh < 0) p.shieldKind = 'ember'; }
        const ar = (a[15 + n] as number[]) ?? [];
        p.arts.forEach((s, j) => { const k = ar[j * 3] ?? -1; s.id = k >= 0 ? ARTIFACT_IDS[k] ?? null : null; s.lv = ar[j * 3 + 1] ?? 0; s.cd = ar[j * 3 + 2] ?? 0; });
        // 🙂 표정
        p.expr = EXPRS[a[16 + n] as number] ?? 'normal'; p.exprT = (a[17 + n] as number) ?? 0;
        p.updateShield(0, w.scene);
      });
      const seen = new Set<number>();
      for (const a of s.e) {
        const id = a[0];
        seen.add(id);
        let o = this.byId.get(id);
        if (!o) {
          const e = makeEnemy(ENEMY_KINDS[a[1]], a[14]);
          if (e.kind in FOES && !worldSave.has('foes', e.kind)) worldSave.add('foes', e.kind);
          if (e.boss && !worldSave.has('foes', bossSeenKey(e.kind))) worldSave.add('foes', bossSeenKey(e.kind));
          e.x = a[2]; e.y = a[3]; e.z = a[4];
          // 🎁 미믹이 나타나면 그 자리 상자 모양은 숨긴다
          if (e.kind === 'mimic') w.dungeon.hideChestNear(e.x, e.z);
          w.scene.add(e.group);
          w.enemies.push(e);
          o = { e, tx: a[2], ty: a[3], tz: a[4] };
          this.byId.set(id, o);
        }
        const e = o.e;
        o.tx = a[2]; o.ty = a[3]; o.tz = a[4];
        e.facing = a[5]; e.hp = a[6]; e.maxHp = a[7]; e.spawnT = a[8];
        e.setNetFlag(a[14]);
        if (a[9] > 0) e.flash = a[9];
        e.status.burn = a[10]; e.status.chill = a[11]; e.stun = a[13];
        // 빙결: 금 단계를 그리려면 처음 얼었을 때 시간을 기억
        if (a[12] > e.status.frozen + 0.2 || e.status.frozenMax <= 0) e.status.frozenMax = a[12];
        e.status.frozen = a[12];
        e.status.weak = a[15] ?? 0; e.status.freezeImmune = a[16] ?? 0;
        e.status.shock = a[17] ?? 0; e.status.press = a[18] ?? 0; e.status.gust = a[20] ?? 0; e.status.wet = a[23] ?? 0;
        { const mt = a[21] ?? 0; if (mt > e.status.markT + 0.15 || e.status.markMax <= 0) e.status.markMax = Math.max(mt, CONFIG.coopMech.ring.min); e.status.markT = mt; e.status.markEl = MARK_ELS[a[22] ?? 5] ?? 'none'; }
        if ((a[19] ?? -1) >= 0 && !e.elite) eliteLook(e, AFFIXES[a[19]]);
      }
      for (const [id, o] of this.byId) {
        if (seen.has(id)) continue;
        o.e.dead = true;
        // 💚 친구 화면에도 치유 연출 (층이 바뀌어 사라진 것은 아래 floor 메시지가 먼저 지운다)
        if (!o.e.prop) w.healed.spawn(o.e.x, o.e.y, o.e.z, o.e.color, o.e.boss);
        o.e.status.clearVisual(o.e);
        // 💥 방장 화면처럼 날아가며 사라진다
        if (o.e.prop || o.e.boss) w.dropEnemy(o.e); else w.fling(o.e);
        this.byId.delete(id);
      }
      w.enemies = w.enemies.filter((e) => !e.dead);
      // 보스 체력바: 보스 구성이 바뀌면 다시 그린다
      const bosses = w.enemies.filter((e) => e.boss) as BossBar[];
      const key = bosses.map((b) => b.id).join(',');
      if (key !== this.bossKey) { this.bossKey = key; w.ui.setBosses(bosses); }
      w.projectiles.mirror(s.pr);
      w.coopGauge = s.g;
      w.stats.kills = s.k;
      w.stats.coins = s.c ?? 0;
      w.curse = s.cu ?? 1;
      w.dungeon?.setRemoteChallenge(s.ch ?? null);
      w.dungeon?.setRemoteRaid(s.rd ?? null);
      w.iceWalls.applyNet(s.iw, w);
      w.merge.applyNet(s.mg ?? null, w); // 🤝 합체 상태
    } else {
      w.projectiles.coast(dt);
    }
    w.players.forEach((p, i) => {
      const t = this.pt[i];
      if (t) {
        // 너무 멀면(순간이동·층 이동) 바로 옮긴다
        if (Math.hypot(t.x - p.x, t.z - p.z) > 4) { p.x = t.x; p.z = t.z; }
        p.x += (t.x - p.x) * k; p.y += (t.y - p.y) * k; p.z += (t.z - p.z) * k;
      }
      p.puppet(dt);
    });
    for (const o of this.byId.values()) {
      const e = o.e;
      if (Math.hypot(o.tx - e.x, o.tz - e.z) > 4) { e.x = o.tx; e.z = o.tz; }
      e.x += (o.tx - e.x) * k; e.y += (o.ty - e.y) * k; e.z += (o.tz - e.z) * k;
      e.puppet(dt, w);
    }
  }

  /** 층이 바뀌면 적 목록을 비운다 */
  reset(w: World) {
    for (const o of this.byId.values()) { o.e.status.clearVisual(o.e); w.dropEnemy(o.e); }
    this.byId.clear();
    w.enemies = [];
    this.pt = [];
    this.target = null;
  }
}
