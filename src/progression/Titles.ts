import type { Stats } from '../core/World';

// 🏅 결과 화면 칭호: 기록에서 저절로 계산, 둘에게 서로 다른 칭호 하나씩
interface Cand { icon: string; name: (n: number) => string; score: (s: Stats, i: number, o: number) => number; min: number }
const at = (a: number[] | undefined, i: number) => a?.[i] ?? 0;
const CANDS: Cand[] = [
  { icon: '✨', name: (n) => `퍼펙트 공명 ${n}회`, score: (s, i) => at(s.pf, i), min: 3 },
  { icon: '🙌', name: () => '구조왕', score: (s, i) => s.revives?.[i] ?? 0, min: 2 },
  { icon: '⚗️', name: () => '반응 장인', score: (s, i, o) => at(s.rx, i) - at(s.rx, o) * 0.5, min: 8 },
  { icon: '🛡️', name: () => '철벽', score: (s, i, o) => at(s.hurt, o) - at(s.hurt, i), min: 40 },
  { icon: '💥', name: () => '큰 한 방', score: (s, i, o) => (at(s.dmg, i) - at(s.dmg, o)) / 50, min: 4 },
];
const FALLBACK = [{ icon: '🤝', name: '든든한 짝꿍' }, { icon: '🌟', name: '빛나는 짝꿍' }];

/** [플레이어0 칭호, 플레이어1 칭호] */
export function runTitles(s: Stats): { icon: string; name: string }[] {
  const out: ({ icon: string; name: string } | null)[] = [null, null];
  const used = new Set<number>();
  const all: { i: number; c: number; v: number; raw: number }[] = [];
  for (let i = 0; i < 2; i++) CANDS.forEach((c, k) => { const v = c.score(s, i, 1 - i); if (v >= c.min) all.push({ i, c: k, v: v / c.min, raw: v }); });
  all.sort((a, b) => b.v - a.v);
  for (const a of all) {
    if (out[a.i] || used.has(a.c)) continue;
    const c = CANDS[a.c];
    out[a.i] = { icon: c.icon, name: c.name(Math.round(c === CANDS[0] ? at(s.pf, a.i) : a.raw)) };
    used.add(a.c);
  }
  return out.map((t, i) => t ?? FALLBACK[i]);
}
