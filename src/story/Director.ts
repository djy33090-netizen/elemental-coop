import { CONFIG } from '../config';
import { SCENES, RAGE_ORDER } from '../content/story/scenes';
import { BARKS } from '../content/story/barks';
import type { Bark, BarkEvent, Emotion, StoryCtx, StoryTrigger } from '../content/story/types';
import type { CharacterId } from '../content/characters';
import { charDef } from '../content/characters';
import { josa } from '../ui/josa';
import { worldSave } from '../progression/RunSave';
import { REGIONS } from '../content/regions';
import { campLines, fillCamp } from '../content/story/camp';

/** 화면에 보여 줄 한 줄 (말하는 사람·이름·말투가 이번 판 짝에 맞게 정해진 뒤) */
export interface PlayLine {
  speaker: CharacterId | 'narrator' | 'principal' | 'demon' | 'resident';
  text: string;
  emotion?: Emotion;
  name?: string;
  icon?: string;
  music?: string;
  /** 짝이 아닌 친구가 '동료'로 나와서 말한다 */
  ally?: boolean;
}

/** music: 장면 동안 나올 곡 (없으면 지금 곡 그대로). seen: 전에 본 장면 (건너뛰기가 바로 보인다) */
export interface ScenePlay { id: string; lines: PlayLine[]; music?: string; seen: boolean }

/** 장면 음악 기본값 */
function sceneMusic(trigger: StoryTrigger): string | undefined {
  if (trigger === 'regionBossIntro') return 'lament';
  if (trigger === 'regionBossClear') return 'healed';
  return undefined;
}

/** 짝 중 화가 더 잘 나는 쪽 (검은 불 장면) */
export const rageOf = (pair: CharacterId[]) => RAGE_ORDER.find((k) => pair.includes(k)) ?? pair[0];

/**
 * 이야기 진행: 어떤 장면을 보여 줄지, 전투 말풍선을 지금 띄워도 되는지 정한다.
 * 장면은 판마다 늘 나온다. 말풍선은 줄마다 쿨타임 + 캐릭터마다 최소 간격.
 */
export class StoryDirector {
  private lineCd = new Map<string, number>();
  private gap = [0, 0];

  /**
   * 이 시점의 장면들을 한 번에 이어서 (예: 본줄기 + 지역 도착). 없으면 null.
   * 같은 판에서 같은 장면은 한 번만 (once에 기억).
   */
  scene(triggers: StoryTrigger[], ctx: StoryCtx, once: Set<string>): ScenePlay | null {
    const found = triggers.flatMap((t) => SCENES.filter((s) => s.trigger === t && (!s.region || s.region === ctx.region) && (s.n === undefined || s.n === ctx.floor) && !once.has(s.id)));
    return this.build(found, ctx, once, true);
  }

  /** 장면들을 이번 짝에 맞춰 한 줄씩 만든다. mark: 본 장면으로 기록 (개발 패널 점검은 기록하지 않는다) */
  build(found: typeof SCENES, ctx: StoryCtx, once: Set<string>, mark: boolean): ScenePlay | null {
    if (!found.length) return null;
    const [a, b] = ctx.pair;
    const rage = rageOf(ctx.pair), calm = rage === a ? b : a;
    const names: Record<string, string> = { A: charDef(a).name, B: charDef(b).name, R: charDef(rage).name };
    const fill = (t: string) =>
      t.replace(/\{([ABR])\}(이랑|랑|은|는|이|가|을|를|과|와)?/g, (_m, k: string, j?: string) => {
        const n = names[k];
        if (!j) return n;
        if (j === '이랑' || j === '랑') return josa(n, '과/와').slice(0, -1) + (josa(n, '이/가').endsWith('이') ? '이랑' : '랑');
        const pair = ({ 은: '은/는', 는: '은/는', 이: '이/가', 가: '이/가', 을: '을/를', 를: '을/를', 과: '과/와', 와: '과/와' } as const)[j as '은'];
        return josa(n, pair);
      });
    const lines: PlayLine[] = [];
    let seen = true;
    for (const s of found) {
      once.add(s.id);
      if (mark && !worldSave.has('scenes', s.id)) { seen = false; worldSave.add('scenes', s.id); }
      s.lines.forEach((l, k) => {
        if (l.condition && !l.condition(ctx)) return;
        const who = l.speaker === 'A' ? a : l.speaker === 'B' ? b : l.speaker === 'rage' ? rage : l.speaker === 'calm' ? calm : l.speaker;
        const isChar = who !== 'narrator' && who !== 'principal' && who !== 'demon' && who !== 'resident';
        const text = fill((isChar && l.v?.[who as CharacterId]) || l.text);
        // 장면 첫 줄이 곡을 바꾼다 (장면마다 음악이 다르면)
        const music = l.music ?? (k === 0 && s !== found[0] ? s.music ?? sceneMusic(s.trigger) : undefined);
        lines.push({ speaker: who as PlayLine['speaker'], text, emotion: l.emotion, name: l.name, icon: l.icon, music, ally: isChar && !ctx.pair.includes(who as CharacterId) });
      });
    }
    if (!lines.length) return null;
    return { id: found.map((s) => s.id).join('+'), lines, music: found[0].music ?? sceneMusic(found[0].trigger), seen };
  }

  update(dt: number) {
    this.lineCd.forEach((t, k) => { if (t - dt <= 0) this.lineCd.delete(k); else this.lineCd.set(k, t - dt); });
    this.gap = this.gap.map((g) => Math.max(0, g - dt));
  }

  /**
   * 말풍선 한 줄 고르기. 띄울 수 없으면 null.
   * force: 확률 없이 (쓰러짐·부활처럼 꼭 말하는 상황)
   */
  bark(index: number, who: CharacterId, partner: CharacterId, ev: BarkEvent, rel: number, force = false): string | null {
    const S = CONFIG.story;
    // 🗣️ 궁극기 대사는 다른 말풍선 직후라도 꼭 나온다 (같은 줄은 되도록 피한다)
    const must = ev === 'ult';
    if (this.gap[index] > 0 && !must) return null;
    if (!force && Math.random() > (S.barkChance[ev] ?? 0.5)) return null;
    const list = (BARKS[who]?.[ev] ?? []).filter((b) => typeof b === 'string' || rel >= b.rel);
    let free = list.filter((b) => !this.lineCd.has(who + text(b)));
    if (!free.length && must) free = list;
    if (!free.length) return null;
    const pick = free[Math.floor(Math.random() * free.length)];
    this.lineCd.set(who + text(pick), S.barkLineCooldown);
    this.gap[index] = S.barkGap;
    return fillP(text(pick), charDef(partner).name);
  }
}

const text = (b: Bark) => (typeof b === 'string' ? b : b.text);
/** {p} → 이름, {p:이/가} → 이름+조사 */
const fillP = (t: string, name: string) => t.replace(/\{p(?::([^}]+))?\}/g, (_m, pair?: string) => (pair ? josa(name, pair as Parameters<typeof josa>[1]) : name));

/**
 * 🎬 개발용 대사 점검: 모든 장면을 모든 짝(15쌍)으로 만들어 보고 이상한 줄을 찾는다.
 * 빈 줄, 채워지지 않은 {A}, 조사 괄호 표기 '을(를)', 두 칸 띄어쓰기, 짝이 안 맞는 괄호·따옴표, 앞뒤 공백.
 */
export function auditScenes(pairs: [CharacterId, CharacterId][]): string[] {
  const d = new StoryDirector(), issues = new Set<string>();
  for (const pair of pairs) for (const sc of SCENES) {
    const ctx = { pair, rel: 3, region: sc.region ?? 'rabbit', floor: sc.n ?? 1, clues: 99, rescued: REGIONS.map((r) => r.id) } as StoryCtx;
    const play = d.build([sc], ctx, new Set(), false);
    if (!play) { if (sc.lines.length) issues.add(`${sc.id}: 줄이 하나도 안 나옴 (${pair.join('+')})`); continue; }
    play.lines.forEach((l, i) => {
      const t = l.text, at = `${sc.id} #${i + 1} (${pair.join('+')})`;
      if (!t || !t.trim()) issues.add(`${at}: 빈 줄`);
      if (/[{}]/.test(t)) issues.add(`${at}: 채워지지 않은 자리 — ${t}`);
      if (/(을\(를\)|이\(가\)|은\(는\)|과\(와\))/.test(t)) issues.add(`${at}: 조사 괄호 — ${t}`);
      if (/ {2,}/.test(t) || t !== t.trim()) issues.add(`${at}: 띄어쓰기 — "${t}"`);
      const cnt = (c: string) => t.split(c).length - 1;
      if (cnt('(') !== cnt(')')) issues.add(`${at}: 괄호 짝 — ${t}`);
      if (cnt('"') % 2 || cnt('“') !== cnt('”')) issues.add(`${at}: 따옴표 짝 — ${t}`);
      if (/undefined|null|NaN/.test(t)) issues.add(`${at}: 값 없음 — ${t}`);
      if (l.speaker === 'resident' && !l.name) issues.add(`${at}: 주민 이름 없음`);
    });
  }
  // 전투 말풍선·모닥불 대화도 같은 규칙으로
  const check = (at: string, t: string) => {
    if (!t || !t.trim()) issues.add(`${at}: 빈 줄`);
    if (/[{}]/.test(t)) issues.add(`${at}: 채워지지 않은 자리 — ${t}`);
    if (/(을\(를\)|이\(가\)|은\(는\)|과\(와\))/.test(t)) issues.add(`${at}: 조사 괄호 — ${t}`);
    if (/ {2,}/.test(t) || t !== t.trim()) issues.add(`${at}: 띄어쓰기 — "${t}"`);
    if (t.split('(').length !== t.split(')').length) issues.add(`${at}: 괄호 짝 — ${t}`);
  };
  for (const [who, evs] of Object.entries(BARKS)) for (const [ev, list] of Object.entries(evs ?? {})) for (const b of list ?? []) {
    for (const [, partner] of pairs.filter(([x]) => x === who).slice(0, 1)) check(`말풍선 ${who}/${ev}`, fillP(text(b), charDef(partner).name));
  }
  for (const [a, b] of pairs) for (let lv = 0; lv <= 3; lv++) campLines(a, b, lv).forEach(([, t], i) => check(`모닥불 ${a}+${b} 관계${lv} #${i + 1}`, fillCamp(t, charDef(a).name, charDef(b).name)));
  return [...issues];
}
/** 모든 장면을 순서대로 (한 짝 기준) — 개발 패널에서 차례로 틀어 본다 */
export function allScenePlays(pair: [CharacterId, CharacterId]): ScenePlay[] {
  const d = new StoryDirector();
  return SCENES.map((sc) => d.build([sc], { pair, rel: 3, region: sc.region ?? 'rabbit', floor: sc.n ?? 1, clues: 99, rescued: REGIONS.map((r) => r.id) } as StoryCtx, new Set(), false)).filter((p): p is ScenePlay => !!p);
}
