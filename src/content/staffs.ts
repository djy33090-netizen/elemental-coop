// 🪄 지팡이: 기본 발사 방식을 바꾼다. 캐릭터별 4종. 첫 번째가 기본 지팡이.
// 새 지팡이 = 아래 STAFFS에 항목 추가 (새 투사체 동작이 필요하면 entities/Projectiles.ts에도)
import { sfx } from '../core/Audio';
import { fireBolt } from '../skills/fireSkills';
import { frostStream } from '../skills/iceSkills';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { StaffDef } from './types';

/** 지팡이 밸런스 수치 */
export const STAFF_STATS = {
  shotgun: { cooldown: 0.75, pellets: 5, spread: 0.9, damage: 4.5, speed: 17, range: 6.5, burn: 1.5 },
  spray: { cooldown: 0.06, damage: 2.4, speed: 12, range: 4.2, jitter: 0.15, burn: 1 },
  snipe: { cooldown: 0.35, charge: 0.9, minCharge: 0.2, autoRelease: 0.35, minDamage: 18, maxDamage: 70, speed: 34, range: 18, burn: 3 },
  // 얼음 지팡이는 피해보다 냉기 게이지(0~100)를 올리는 방식이 다르다
  bounce: { cooldown: 0.42, damage: 2, chill: 22, speed: 17, range: 11, bounces: 3, bounceRange: 5 },
  field: { cooldown: 0.5, damage: 2, chill: 15, speed: 14, range: 9, patchRadius: 1.4, patchTime: 3.5, patchChill: 18 },
  cyclone: { cooldown: 1.1, damage: 2, chill: 20, speed: 5, range: 8, radius: 1.0, tick: 0.5 },
};
const S = STAFF_STATS;

/** 갈래 수만큼 부채꼴 각도 */
const fan = (p: Player, n: number, step: number) => Array.from({ length: n }, (_, i) => p.aimAngle + (i - (n - 1) / 2) * step);

function snipeRelease(p: Player, w: World) {
  const k = p.staffCharge;
  p.staffCharge = 0;
  p.staffFull = 0;
  if (k < S.snipe.minCharge) return;
  const m = p.muzzle();
  const dmg = (S.snipe.minDamage + (S.snipe.maxDamage - S.snipe.minDamage) * k) * p.mods.damage;
  w.projectiles.spawn('snipe', m.x, m.z, p.aimAngle, S.snipe.speed, S.snipe.range, dmg, 'player', { by: p, element: 'fire', burn: S.snipe.burn, pierce: new Set(), kind: 'snipe', knock: 2 + k * 4, big: k > 0.9 });
  p.slots[0].cd = p.cooldownOf(0);
  p.swing = 1;
  sfx('fireball', 0.5 + k * 0.5);
  w.shake(0.1 + k * 0.15);
}

export const STAFFS: StaffDef[] = [
  // ── 🔥 불 마법사 ──
  { ...fireBolt, id: 'f_rapid', for: 'fire', title: '연사 지팡이', desc: '빠른 불꽃탄을 연달아 쏜다 (기본)' },
  {
    id: 'f_shotgun', for: 'fire', title: '산탄 지팡이', name: '산탄', icon: '✴️', cooldown: S.shotgun.cooldown,
    desc: '부채꼴로 불꽃 5발. 가까울수록 강하다',
    execute(p, w) {
      const m = p.muzzle();
      const n = S.shotgun.pellets + p.mods.multiShot * 2;
      for (const a of fan(p, n, S.shotgun.spread / (n - 1))) {
        w.projectiles.spawn('bolt', m.x, m.z, a + (Math.random() - 0.5) * 0.06, S.shotgun.speed * (0.9 + Math.random() * 0.2), S.shotgun.range, S.shotgun.damage * p.mods.damage, 'player', { by: p, element: 'fire', burn: S.shotgun.burn });
      }
      sfx('fireball', 0.45);
      return true;
    },
  },
  {
    id: 'f_spray', for: 'fire', title: '화염방사 지팡이', name: '화염 분사', icon: '♨️', cooldown: S.spray.cooldown,
    desc: '짧은 거리에 불길을 계속 뿜는다. 여러 적을 꿰뚫는다',
    execute(p, w) {
      const m = p.muzzle();
      const a = p.aimAngle + (Math.random() - 0.5) * 2 * S.spray.jitter;
      w.projectiles.spawn('spray', m.x, m.z, a, S.spray.speed * (0.85 + Math.random() * 0.3), S.spray.range, S.spray.damage * p.mods.damage, 'player', { by: p, element: 'fire', burn: S.spray.burn, pierce: new Set(), kind: 'spray', quiet: true });
      if (Math.random() < 0.3) sfx('fireBolt', 0.25);
      return true;
    },
  },
  {
    id: 'f_snipe', for: 'fire', title: '저격 지팡이', name: '저격', icon: '🎯', cooldown: S.snipe.cooldown,
    desc: '누르고 있으면 모으고, 떼면 꿰뚫는 한 발 (가득 차면 자동 발사)',
    execute: () => false,
    hold(p, w, dt, held) {
      if (held && p.slots[0].cd <= 0) {
        const was = p.staffCharge;
        p.staffCharge = Math.min(1, p.staffCharge + dt / S.snipe.charge);
        if (was < 1 && p.staffCharge >= 1) sfx('charge', 0.35);
        const m = p.muzzle();
        if (Math.random() < dt * (10 + p.staffCharge * 30)) w.particles.burst(m.x, 0.9, m.z, p.staffCharge >= 1 ? 0xffe080 : 0xff8a30, 1, 0.6 + p.staffCharge, 0.06 + p.staffCharge * 0.08, 0.25, 0);
        if (p.staffCharge >= 1) {
          p.staffFull += dt;
          if (p.staffFull >= S.snipe.autoRelease) snipeRelease(p, w);
        }
        return;
      }
      if (p.staffCharge > 0) snipeRelease(p, w);
    },
  },
  // ── ❄️ 얼음 마법사 ──
  { ...frostStream, id: 'i_stream', for: 'ice', title: '서리 지팡이', desc: '누르고 있는 동안 냉기 줄기. 적을 얼린다 (기본)' },
  {
    id: 'i_bounce', for: 'ice', title: '튕김 지팡이', name: '튕기는 파편', icon: '🔷', cooldown: S.bounce.cooldown,
    desc: '맞으면 가까운 다른 적에게 3번까지 튕긴다',
    execute(p, w) {
      const m = p.muzzle();
      for (const a of fan(p, 1 + p.mods.multiShot, 0.2)) {
        w.projectiles.spawn('shard', m.x, m.z, a, S.bounce.speed, S.bounce.range, S.bounce.damage * p.mods.damage, 'player', { by: p, element: 'ice', chill: S.bounce.chill, bounces: S.bounce.bounces, hit: new Set(), kind: 'shard' });
      }
      sfx('iceShot', 0.55);
      return true;
    },
  },
  {
    id: 'i_field', for: 'ice', title: '빙판 지팡이', name: '빙판탄', icon: '🧊', cooldown: S.field.cooldown,
    desc: '맞은 자리에 빙판이 깔려 위의 적에게 계속 냉기',
    execute(p, w) {
      const m = p.muzzle();
      for (const a of fan(p, 1 + p.mods.multiShot, 0.25)) {
        w.projectiles.spawn('frostBall', m.x, m.z, a, S.field.speed, S.field.range, S.field.damage * p.mods.damage, 'player', { by: p, element: 'ice', chill: S.field.chill, kind: 'frostBall' });
      }
      sfx('iceShot', 0.5);
      return true;
    },
  },
  {
    id: 'i_cyclone', for: 'ice', title: '회오리 지팡이', name: '눈 회오리', icon: '🌀', cooldown: S.cyclone.cooldown,
    desc: '느리게 나아가는 큰 회오리. 닿는 적을 계속 때린다',
    execute(p, w) {
      const m = p.muzzle();
      w.projectiles.spawn('cyclone', m.x, m.z, p.aimAngle, S.cyclone.speed, S.cyclone.range, S.cyclone.damage * p.mods.damage, 'player', { by: p, element: 'ice', chill: S.cyclone.chill, pierce: new Set(), radius: S.cyclone.radius, tickT: S.cyclone.tick, kind: 'cyclone', quiet: true, knock: 0.4 });
      sfx('nova', 0.4);
      return true;
    },
  },
];

export const staffById = (id: string | undefined) => STAFFS.find((s) => s.id === id);
export const staffsFor = (kind: string) => STAFFS.filter((s) => s.for === kind);
/** 이 캐릭터의 기본 지팡이 id (없으면 '') */
export const defaultStaff = (kind: string) => staffsFor(kind)[0]?.id ?? '';
