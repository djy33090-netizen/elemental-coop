import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { markStatus } from '../coop/CoopMech';

export type Element = 'fire' | 'ice' | 'lightning' | 'earth' | 'wind' | 'water' | 'none';

/** 원소별 색 (파티클·피해 숫자) */
export const ELEMENT_COLOR: Record<Element, number> = { fire: 0xff8a30, ice: 0xbff0ff, lightning: 0xffe860, earth: 0xc09060, wind: 0x9ef0c0, water: 0x4aa8ff, none: 0xffffff };
export const ELEMENT_NAME: Record<Element, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '대지', wind: '바람', water: '물', none: '' };

/** 빙결 얼음 블록의 금: 0(막 얼음) ~ 3(곧 풀림). 픽셀 텍스처 4장을 미리 만든다 */
let crackTex: THREE.CanvasTexture[] | null = null;
function cracks() {
  if (crackTex) return crackTex;
  crackTex = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const lines: [number, number][][] = [];
  for (let k = 0; k < 4; k++) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d')!;
    g.fillStyle = '#bfefff';
    g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#e8fbff';
    for (let i = 0; i < 18; i++) g.fillRect(Math.floor(rnd() * 16), Math.floor(rnd() * 16), 1, 1);
    // 단계마다 금이 하나씩 늘어난다 (이전 금은 그대로)
    if (k > 0) {
      const path: [number, number][] = [];
      let x = 3 + Math.floor(rnd() * 10), y = 0;
      while (y < 16) { path.push([x, y]); y++; x = Math.max(0, Math.min(15, x + Math.floor(rnd() * 3) - 1)); }
      lines.push(path);
    }
    g.fillStyle = '#ffffff';
    for (const path of lines) for (const [x, y] of path) g.fillRect(x, y, 1, 1);
    g.fillStyle = '#5aa8d0';
    for (const path of lines) for (const [x, y] of path) if (x < 15) g.fillRect(x + 1, y, 1, 1);
    const t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    crackTex.push(t);
  }
  return crackTex;
}

/** 적 하나의 상태이상: 화상 · 냉기 게이지(0~100) · 빙결 · 수증기(시야 차단) */
export class Status {
  burn = 0; // 남은 시간
  burnBy: Player | null = null;
  burnTick = 0;
  burnDps = CONFIG.status.burnDps;
  chill = 0; // 냉기 게이지 0..100
  chillBy: Player | null = null; // 마지막으로 냉기를 건 캐릭터
  frozenBy: Player | null = null; // 얼린 캐릭터
  sinceChill = 99; // 마지막으로 냉기를 받은 뒤 지난 시간
  frozen = 0; // 남은 시간
  frozenMax = 0;
  freezeImmune = 0; // 빙결이 풀린 뒤 면역 (금 간 얼음 아이콘)
  weak = 0; // 보스: 얼어붙은 약점 남은 시간
  chillImmune = 0; // 보스: 약점이 끝난 뒤 냉기 면역
  blind = 0; // 수증기 장막 안 (Zones가 매 프레임 갱신)
  shock = 0; // ⚡ 감전 남은 시간: 번개를 다시 맞으면 옆 적에게 튄다
  shockBy: Player | null = null;
  staggerCd = 0; // 감전 경직이 너무 자주 걸리지 않게
  press = 0; // 🪨 압박 남은 시간: 느려지고 받는 피해 증가
  pressBy: Player | null = null;
  gust = 0; // 🌀 휩쓸림 남은 시간: 조금 느려지고, 다른 원소를 맞으면 주변으로 퍼진다
  gustBy: Player | null = null;
  wet = 0; // 💧 젖음 남은 시간: 조금 느려지고, 다른 원소를 맞으면 물 반응
  wetBy: Player | null = null;
  lock = 0; // 원소 반응 잠깐 잠금
  /** 🤝 공명 타이밍 링: 누가 건 어떤 원소가 몇 초 남았나 */
  markBy: Player | null = null;
  markEl: Element = 'none';
  markT = 0;
  markMax = 0;
  private cube: THREE.Mesh | null = null;
  private crack = -1;

  get chilled() { return this.chill > 0 && this.frozen <= 0; }
  /** 이동/공격 속도 배율 */
  get speedMul() {
    const C = CONFIG.chill;
    if (this.frozen > 0) return 0;
    let m = 1;
    if (this.chill >= 67) m = C.slow[2];
    else if (this.chill >= 34) m = C.slow[1];
    else if (this.chill > 0) m = C.slow[0];
    if (this.weak > 0) m = Math.min(m, C.bossWeakSlow);
    if (this.press > 0) m = Math.min(m, CONFIG.status.pressSlow);
    if (this.gust > 0) m = Math.min(m, CONFIG.status.gustSlow);
    if (this.wet > 0) m = Math.min(m, CONFIG.status.wetSlow);
    return m;
  }

  clearVisual(e: Enemy) {
    if (this.cube) { e.group.remove(this.cube); this.cube.geometry.dispose(); this.cube = null; } /* 재질은 dispose하지 않는다: 같은 모양의 마지막 재질을 버리면 셰이더도 지워져 다음에 다시 만들며 멈칫한다 (재질은 저절로 정리된다) */
    this.crack = -1;
  }

  showFrozen(e: Enemy, on: boolean) {
    if (on && !this.cube) {
      const s = e.radius * 2 + 0.35;
      this.cube = new THREE.Mesh(
        new THREE.BoxGeometry(s, e.height + 0.3, s),
        frozenMat(),
      );
      this.cube.position.y = (e.height + 0.3) / 2;
      this.crack = 0;
      e.group.add(this.cube);
    } else if (!on) this.clearVisual(e);
  }

  /** 빙결 남은 시간 → 금 단계 (방장·친구 화면 공통) */
  updateFrozenVisual(e: Enemy) {
    this.showFrozen(e, this.frozen > 0);
    if (!this.cube) return;
    const k = this.frozenMax > 0 ? Math.min(3, Math.floor((1 - this.frozen / this.frozenMax) * 4)) : 0;
    if (k !== this.crack) {
      this.crack = k;
      (this.cube.material as THREE.MeshLambertMaterial).map = cracks()[k];
    }
  }
}

const frozenMat = () => new THREE.MeshLambertMaterial({ color: 0xffffff, map: cracks()[0], transparent: true, opacity: 0.62, emissive: 0x2a6a8a, depthWrite: false });
/** 🚀 첫 빙결에 멈칫하지 않게 미리 한 번 그려 둘 얼음 덩어리 */
export const frozenWarmMesh = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), frozenMat());

export function applyBurn(e: Enemy, w: World, by: Player | null, t = CONFIG.status.burnTime, dps?: number) {
  if (e.immune === 'fire' || e.statusImmune === 'fire' || e.dead) return;
  const s = e.status;
  if (s.burn <= 0) s.burnTick = 0.5;
  s.burn = Math.max(s.burn, t * w.coop.statusTime);
  s.burnBy = by;
  s.burnDps = (dps ?? CONFIG.status.burnDps) * (by?.mods.burnDmg ?? 1);
  markStatus(e, by, 'fire', s.burn);
}

/** ⚡ 감전: 잠깐 경직(보스는 짧게) + 다시 번개를 맞으면 옆 적에게 튄다 */
export function applyShock(e: Enemy, w: World, by: Player | null, t = CONFIG.status.shockTime) {
  if (e.immune === 'lightning' || e.dead) return;
  const s = e.status;
  s.shock = Math.max(s.shock, t * w.coop.statusTime);
  s.shockBy = by;
  markStatus(e, by, 'lightning', s.shock);
  if (s.staggerCd <= 0) {
    e.stun = Math.max(e.stun, CONFIG.status.shockStagger * (e.boss ? 0.3 : 1));
    s.staggerCd = CONFIG.status.shockStaggerCd;
  }
}

/** 🪨 압박: 느려지고 받는 피해가 늘어난다 */
export function applyPress(e: Enemy, w: World, by: Player | null, t = CONFIG.status.pressTime) {
  if (e.immune === 'earth' || e.dead) return;
  const s = e.status;
  s.press = Math.max(s.press, t * w.coop.statusTime);
  s.pressBy = by;
  markStatus(e, by, 'earth', s.press);
}

/** 🌀 휩쓸림: 조금 느려지고, 다른 원소 공격을 맞으면 주변으로 퍼지는 반응 */
export function applyGust(e: Enemy, w: World, by: Player | null, t = CONFIG.status.gustTime) {
  if (e.immune === 'wind' || e.dead) return;
  const s = e.status;
  s.gust = Math.max(s.gust, t * w.coop.statusTime);
  s.gustBy = by;
  markStatus(e, by, 'wind', s.gust);
}

/** 💧 젖음: 조금 느려지고, 짝의 다른 원소를 맞으면 물 반응 */
export function applyWet(e: Enemy, w: World, by: Player | null, t = CONFIG.status.wetTime) {
  if (e.immune === 'water' || e.dead) return;
  const s = e.status;
  s.wet = Math.max(s.wet, t * w.coop.statusTime);
  s.wetBy = by;
  markStatus(e, by, 'water', s.wet);
}

/** 냉기 게이지를 amount만큼 올린다. 100이 되면 빙결 (보스는 얼어붙은 약점) */
export function applyChill(e: Enemy, w: World, by: Player | null, amount: number) {
  if (e.immune === 'ice' || e.statusImmune === 'ice' || e.dead || amount <= 0) return;
  const s = e.status;
  if (s.frozen > 0 || s.weak > 0 || s.freezeImmune > 0 || s.chillImmune > 0) return;
  s.chill = Math.min(CONFIG.chill.max, s.chill + amount);
  s.sinceChill = 0;
  s.chillBy = by;
  markStatus(e, by, 'ice', CONFIG.coopMech.ring.max);
  if (s.chill >= CONFIG.chill.max) {
    if (e.boss) weaken(e, w);
    else freeze(e, w, by);
  }
}

export function freeze(e: Enemy, w: World, by: Player | null) {
  const s = e.status;
  const C = CONFIG.chill;
  s.chill = 0;
  s.frozenBy = by ?? s.chillBy;
  s.frozen = s.frozenMax = (e.elite ? C.eliteFreezeTime : C.freezeTime) * w.coop.statusTime * (by?.mods.freezeTime ?? 1);
  s.burn = 0; // 얼면 불이 꺼진다
  s.showFrozen(e, true);
  sfx('freeze', 0.7);
  w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xbff0ff, 14, 2.5, 0.12, 0.6, 2);
  w.ui.floatText('빙결!', e.x, e.y + e.height + 0.5, e.z, 'ice');
}

/** 보스: 얼지 않는 대신 '얼어붙은 약점' — 느려지고 불 피해를 더 받는다 */
function weaken(e: Enemy, w: World) {
  const s = e.status;
  s.chill = 0;
  s.weak = CONFIG.chill.bossWeakTime;
  sfx('freeze', 0.9);
  w.particles.burst(e.x, e.y + e.height * 0.6, e.z, 0xbff0ff, 30, 3, 0.16, 0.8, 2);
  w.ui.floatText('얼어붙은 약점! 불로 공격!', e.x, e.y + e.height + 0.8, e.z, 'ice');
}

/** 매 프레임 상태이상 진행 (화상 피해, 냉기 감소, 빙결 해제) */
export function updateStatus(e: Enemy, dt: number, w: World) {
  const s = e.status;
  statusFx(e, dt, w);
  s.lock = Math.max(0, s.lock - dt);
  s.blind = Math.max(0, s.blind - dt);
  s.staggerCd = Math.max(0, s.staggerCd - dt);
  if (s.shock > 0) {
    s.shock -= dt;
  }
  if (s.press > 0) {
    s.press -= dt;
  }
  if (s.gust > 0) {
    s.gust -= dt;
  }
  if (s.wet > 0) {
    s.wet -= dt;
  }
  if (s.burn > 0) {
    s.burn -= dt;
    s.burnTick -= dt;
    if (s.burnTick <= 0) {
      s.burnTick = 0.5;
      w.damageEnemy(e, s.burnDps * 0.5, { element: 'fire', kind: 'burn', by: s.burnBy ?? undefined, noReact: true, quiet: true });
    }
  }
  const C = CONFIG.chill;
  s.freezeImmune = Math.max(0, s.freezeImmune - dt);
  s.chillImmune = Math.max(0, s.chillImmune - dt);
  if (s.frozen > 0) {
    s.frozen -= dt;
    if (s.frozen <= 0) {
      s.frozen = 0;
      s.chill = 0;
      s.freezeImmune = C.immuneTime;
      w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xbff0ff, 8, 2, 0.1, 0.4, 2);
    }
  } else if (s.weak > 0) {
    s.weak -= dt;
    if (s.weak <= 0) { s.weak = 0; s.chillImmune = C.bossImmuneTime; }
  } else if (s.chill > 0) {
    s.sinceChill += dt;
    if (s.sinceChill > C.decayDelay) s.chill = Math.max(0, s.chill - C.decay * dt);
  }
  s.updateFrozenVisual(e);
}

/** 상태이상 반짝임 (화상 불씨·감전 불꽃·서리 등). 방장·친구 화면이 각자 그린다 (보내지 않음) */
export function statusFx(e: Enemy, dt: number, w: World) {
  const s = e.status, relay = w.particles.relay, R = Math.random, P = w.particles;
  P.relay = null;
  if (s.shock > 0 && R() < dt * 8) P.burst(e.x + (R() - 0.5) * e.radius * 2, e.y + e.height * R(), e.z + (R() - 0.5) * e.radius * 2, 0xfff080, 1, 1.5, 0.06, 0.2, 0);
  if (s.press > 0 && R() < dt * 5) P.burst(e.x, e.y + e.height + 0.1, e.z, 0xa08060, 1, 0.5, 0.1, 0.5, -1);
  if (s.gust > 0 && R() < dt * 7) { const a = R() * Math.PI * 2; P.burst(e.x + Math.cos(a) * e.radius * 1.2, e.y + e.height * R(), e.z + Math.sin(a) * e.radius * 1.2, 0xc8ffe0, 1, 1.2, 0.07, 0.35, -0.5); }
  if (s.wet > 0 && R() < dt * 6) P.burst(e.x + (R() - 0.5) * e.radius * 1.6, e.y + e.height * (0.5 + R() * 0.5), e.z + (R() - 0.5) * e.radius * 1.6, 0x6ab8ff, 1, 0.3, 0.08, 0.4, 6);
  if (s.burn > 0 && R() < dt * 14) P.burst(e.x + (R() - 0.5) * e.radius, e.y + e.height * (0.3 + R() * 0.7), e.z + (R() - 0.5) * e.radius, R() < 0.5 ? 0xff7a20 : 0xffc040, 1, 0.5, 0.09, 0.45, 2.5);
  if (s.frozen <= 0 && s.weak > 0 && R() < dt * 12) P.burst(e.x + (R() - 0.5) * e.radius * 2, e.y + e.height * R(), e.z + (R() - 0.5) * e.radius * 2, 0xbff0ff, 1, 0.5, 0.1, 0.6, 0.3);
  else if (s.frozen <= 0 && s.weak <= 0 && s.chill > 0 && R() < dt * s.chill * 0.08) P.burst(e.x, e.y + e.height, e.z, 0xd8f4ff, 1, 0.4, 0.06, 0.5, 0.2);
  P.relay = relay;
}

/**
 * 반응 창: 아직 짝이 터뜨릴 수 있는 상태이상마다 작은 원소 아이콘 + 줄어드는 테두리.
 * 테두리가 다 사라지기 전에 짝이 다른 원소로 맞히면 반응이 터진다. 반환: HTML (없으면 빈 문자열)
 */
export function reactionChips(e: Enemy) {
  const s = e.status, S = CONFIG.status;
  const q = (v: number) => Math.max(0, Math.min(1, Math.round(v * 10) / 10));
  const chips: string[] = [];
  const chip = (k: string, icon: string, frac: number) => chips.push(`<i class="rw rw-${k}" style="--p:${q(frac)}">${icon}</i>`);
  // 냉기·빙결은 따로 있는 냉기 게이지 막대가 반응 창 역할을 한다
  if (s.burn > 0) chip('fire', '🔥', s.burn / S.burnTime);
  if (s.shock > 0) chip('lightning', '⚡', s.shock / S.shockTime);
  if (s.press > 0) chip('earth', '🪨', s.press / S.pressTime);
  if (s.gust > 0) chip('wind', '🌀', s.gust / S.gustTime);
  if (s.wet > 0) chip('water', '💧', s.wet / S.wetTime);
  let t = chips.join('');
  if (s.blind > 0) t += '<i class="rx-plain">💨</i>';
  if (e.stun > 0 && s.frozen <= 0) t += '<i class="rx-plain">💫</i>';
  return t;
}

/** 적 머리 위 아이콘 문자열 */
export function statusIcons(e: Enemy) {
  const s = e.status;
  let t = '';
  if (s.burn > 0) t += '🔥';
  if (s.shock > 0) t += '⚡';
  if (s.press > 0) t += '🪨';
  if (s.gust > 0) t += '🌀';
  if (s.wet > 0) t += '💧';
  if (s.blind > 0) t += '💨';
  if (e.stun > 0 && s.frozen <= 0) t += '💫';
  return t;
}
