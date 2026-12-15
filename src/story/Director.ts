import { CONFIG } from '../config';
import { SCENES } from '../content/story/scenes';
import { BARKS } from '../content/story/barks';
import type { Bark, BarkEvent, Line, StoryCtx, StoryTrigger } from '../content/story/types';
import type { CharacterId } from '../content/characters';
import { charDef } from '../content/characters';
import { josa } from '../ui/josa';

const SEEN_KEY = 'ef-story-seen';

/** music: 장면 동안 나올 곡 (없으면 지금 곡 그대로) */
export type ScenePlay = ({ id: string; lines: Line[] } | { id: string; summary: string }) & { music?: string };

/** 장면 음악 기본값: 첫 장면 = 프롤로그, 보스 등장 = 슬픈 곡, 치유 뒤 = 치유 곡 */
function sceneMusic(trigger: StoryTrigger, floor: number, set?: string): string | undefined {
  if (set) return set;
  if (trigger === 'floorStart' && floor === 1) return 'prologue';
  if (trigger === 'bossIntro') return 'lament';
  if (trigger === 'bossClear') return 'healed';
  return undefined;
}

/**
 * 이야기 진행: 어떤 장면을 보여 줄지, 전투 말풍선을 지금 띄워도 되는지 정한다.
 * 장면은 처음 한 번만, 말풍선은 줄마다 쿨타임 + 캐릭터마다 최소 간격.
 */
export class StoryDirector {
  private seen = new Set<string>();
  private lineCd = new Map<string, number>();
  private gap = [0, 0];

  constructor() {
    try { for (const id of JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as string[]) this.seen.add(id); } catch { /* 처음부터 */ }
  }

  /** 이 시점의 장면 (이미 봤으면 null). 보여 줄 것으로 표시해 둔다 */
  scene(trigger: StoryTrigger, ctx: StoryCtx): ScenePlay | null {
    // 대화로 본 것과 요약으로 본 것은 따로 기억 (다른 조합으로 먼저 봐도, 불멍·빙냥 대화는 나중에 볼 수 있게)
    const s = SCENES.find((q) => q.trigger === trigger && q.floor === ctx.floor && !this.seen.has(q.cast.every((c) => ctx.pair.includes(c)) ? q.id : `${q.id}:sum`));
    if (!s) return null;
    const together = s.cast.every((c) => ctx.pair.includes(c));
    this.seen.add(together ? s.id : `${s.id}:sum`);
    try { localStorage.setItem(SEEN_KEY, JSON.stringify([...this.seen])); } catch { /* 이번만 */ }
    const music = sceneMusic(trigger, ctx.floor, s.music);
    if (!together) return { id: s.id, summary: s.summary, music };
    return { id: s.id, lines: s.lines.filter((l) => !l.condition || l.condition(ctx)), music };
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
    if (this.gap[index] > 0) return null;
    if (!force && Math.random() > (S.barkChance[ev] ?? 0.5)) return null;
    const list = (BARKS[who]?.[ev] ?? []).filter((b) => typeof b === 'string' || rel >= b.rel);
    const free = list.filter((b) => !this.lineCd.has(who + text(b)));
    if (!free.length) return null;
    const pick = free[Math.floor(Math.random() * free.length)];
    this.lineCd.set(who + text(pick), S.barkLineCooldown);
    this.gap[index] = S.barkGap;
    return fill(text(pick), charDef(partner).name);
  }
}

const text = (b: Bark) => (typeof b === 'string' ? b : b.text);
/** {p} → 이름, {p:이/가} → 이름+조사 */
const fill = (t: string, name: string) => t.replace(/\{p(?::([^}]+))?\}/g, (_m, pair?: string) => (pair ? josa(name, pair as Parameters<typeof josa>[1]) : name));
