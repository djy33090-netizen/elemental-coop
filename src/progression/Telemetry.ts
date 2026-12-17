import { CONFIG } from '../config';

/**
 * 📊 재미를 숫자로 재는 기록 (이 기기에만, localStorage 'ef-telemetry', 최근 20판).
 * 전투 한 번(적이 나타나서 다 쓰러질 때까지)마다:
 * 종류(일반·레이드·보스) · 지역 · 전투 시간 · 받은 피해 · 반응 횟수 · 퍼펙트 공명 · 둘이 떨어져 있던 시간 · 프레임(평균·최저)
 * 저장이 안 되는 환경이어도 게임은 그대로 돈다.
 */
export type FightKind = 0 | 1 | 2 | 3; // 없음 · 일반 · 레이드 · 보스
export const KIND_NAME = ['', '일반', '레이드', '보스'] as const;

/** 전투 한 번: [종류, 지역번호(층), 시간, 받은 피해, 반응, 퍼펙트, 떨어진 시간, 평균fps, 최저fps] */
export type Seg = [number, number, number, number, number, number, number, number, number];
export interface RunLog { at: number; cleared: boolean; segs: Seg[] }

const KEY = 'ef-telemetry';

function load(): RunLog[] {
  try { const raw = localStorage.getItem(KEY); if (raw) { const a = JSON.parse(raw); if (Array.isArray(a)) return a; } } catch { /* 없음 */ }
  return [];
}
function save(l: RunLog[]) {
  try { localStorage.setItem(KEY, JSON.stringify(l.slice(-CONFIG.telemetry.keep))); } catch { /* 무시 */ }
}

const r1 = (v: number) => Math.round(v * 10) / 10;

export class Telemetry {
  segs: Seg[] = [];
  private cur: { kind: FightKind; floor: number; t: number; dmg: number; rx: number; pf: number; apart: number; frames: number; ft: number; win: number; winN: number; minFps: number } | null = null;
  private calm = 0;
  /** 이번 판 전체 프레임 (전투 밖 포함): 0.5초 묶음 최저 fps */
  private winT = 0; private winN = 0; minFps = 999;

  /** 판 시작 */
  reset() { this.segs = []; this.cur = null; this.calm = 0; this.minFps = 999; this.winT = this.winN = 0; }

  /** 매 프레임: 실제 걸린 시간(dt), 지금 싸우는 중인지, 받은 피해, 둘 사이 거리 */
  tick(dt: number, kind: FightKind, floor: number, hurt: number, dist: number) {
    if (dt <= 0) return;
    // 판 전체 최저 프레임 (0.5초 묶음 평균이라 한 번 튄 프레임에 흔들리지 않는다)
    this.winT += dt; this.winN++;
    if (this.winT >= CONFIG.telemetry.window) { this.minFps = Math.min(this.minFps, this.winN / this.winT); this.winT = this.winN = 0; }
    const c = this.cur;
    if (kind) {
      this.calm = 0;
      if (!c) { this.cur = { kind, floor, t: 0, dmg: 0, rx: 0, pf: 0, apart: 0, frames: 0, ft: 0, win: 0, winN: 0, minFps: 999 }; return; }
      if (kind > c.kind) c.kind = kind; // 싸우다 보스가 나오면 보스 전투
    } else if (c) {
      // 적이 잠깐 비는 사이(웨이브 사이)는 같은 전투로 친다
      this.calm += dt;
      if (this.calm >= CONFIG.telemetry.gap) { this.end(); return; }
    }
    if (!this.cur) return;
    const s = this.cur;
    s.t += dt; s.dmg += hurt; s.frames++; s.ft += dt;
    if (dist > CONFIG.telemetry.apart) s.apart += dt;
    s.win += dt; s.winN++;
    if (s.win >= CONFIG.telemetry.window) { s.minFps = Math.min(s.minFps, s.winN / s.win); s.win = s.winN = 0; }
  }

  reaction() { if (this.cur) this.cur.rx++; }
  perfect() { if (this.cur) this.cur.pf++; }

  /** 전투 하나를 끝내 기록에 넣는다 */
  end() {
    const s = this.cur, calm = this.calm;
    this.cur = null; this.calm = 0;
    if (!s) return;
    const t = s.t - calm;
    if (t < CONFIG.telemetry.minFight) return;
    const avg = s.frames / Math.max(0.001, s.ft);
    this.segs.push([s.kind, s.floor, r1(t), Math.round(s.dmg), s.rx, s.pf, r1(s.apart), Math.round(avg), Math.round(s.minFps < 999 ? s.minFps : avg)]);
    if (this.segs.length > CONFIG.telemetry.maxSegs) this.segs.shift();
  }

  /** 판이 끝났을 때 저장 */
  finish(cleared: boolean) {
    this.end();
    if (!this.segs.length) return;
    const l = load();
    l.push({ at: Date.now(), cleared, segs: this.segs.slice() });
    save(l);
  }

  static all(): RunLog[] { return load(); }
}

/** 지역별로 묶기: 전투 시간 평균(종류별)과 최저 프레임 */
export function byRegion(segs: Seg[]) {
  const m = new Map<number, { floor: number; n: number; t: number; boss: number; raid: number; minFps: number; dmg: number; rx: number }>();
  for (const s of segs) {
    const g = m.get(s[1]) ?? { floor: s[1], n: 0, t: 0, boss: 0, raid: 0, minFps: 999, dmg: 0, rx: 0 };
    if (s[0] === 1) { g.n++; g.t += s[2]; }
    else if (s[0] === 3) g.boss = Math.max(g.boss, s[2]);
    else if (s[0] === 2) g.raid = Math.max(g.raid, s[2]);
    g.minFps = Math.min(g.minFps, s[8]); g.dmg += s[3]; g.rx += s[4];
    m.set(s[1], g);
  }
  return [...m.values()].sort((a, b) => a.floor - b.floor).map((g) => ({ ...g, avg: g.n ? g.t / g.n : 0 }));
}
