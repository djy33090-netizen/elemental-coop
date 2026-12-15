import { CONFIG } from '../config';
import { ARTIFACTS, ARTIFACT_IDS, type ArtifactId, type Rarity } from '../content/artifacts';

/**
 * 🎒 아티팩트 보관함 (localStorage 'ef-arts'): 판을 넘어 남는다.
 * own: 가진 것과 레벨 · eq: P1·P2가 낀 두 칸 (P2 칸은 2인·1인 동료 공통)
 */
const KEY = 'ef-arts';
interface ArmoryData { v: 1; own: Partial<Record<ArtifactId, number>>; eq: (ArtifactId | null)[][] }

function load(): ArmoryData {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as ArmoryData | null;
    if (s && s.v === 1 && s.own && Array.isArray(s.eq)) {
      // 사라진 아티팩트는 지운다 (예전 저장)
      for (const k of Object.keys(s.own)) if (!(k in ARTIFACTS)) delete s.own[k as ArtifactId];
      s.eq = [0, 1].map((i) => [0, 1].map((j) => { const id = s.eq[i]?.[j] ?? null; return id && s.own[id] ? id : null; }));
      return s;
    }
  } catch { /* 깨진 기록은 새로 */ }
  const own: ArmoryData['own'] = {};
  const st = CONFIG.artifacts.starter as ArtifactId[];
  for (const id of st) own[id] = 1;
  return { v: 1, own, eq: [[st[0] ?? null, st[1] ?? null], [st[0] ?? null, st[1] ?? null]] };
}

export const armory = {
  data: load(),
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* 저장 실패해도 이번 판은 그대로 */ } },
  level(id: ArtifactId) { return this.data.own[id] ?? 0; },
  owned(): ArtifactId[] { return ARTIFACT_IDS.filter((id) => this.level(id) > 0); },
  /** 얻기: 처음이면 Lv1, 이미 있으면 레벨 +1 (최대에서는 그대로). 빈 칸이 있으면 바로 낀다 */
  gain(id: ArtifactId): { lv: number; fresh: boolean } {
    const cur = this.level(id), fresh = cur === 0;
    const lv = Math.min(CONFIG.artifacts.lvMax, cur + 1);
    this.data.own[id] = lv;
    if (fresh) for (const row of this.data.eq) { const j = row.indexOf(null); if (j >= 0 && !row.includes(id)) row[j] = id; }
    this.save();
    return { lv, fresh };
  },
  /** 대장간 강화 (12단계 마을에서 씀) */
  upgrade(id: ArtifactId) {
    const cur = this.level(id);
    if (!cur || cur >= CONFIG.artifacts.lvMax) return false;
    this.data.own[id] = cur + 1;
    this.save();
    return true;
  },
  /** player 칸 slot에 끼기 (같은 것을 두 칸에 끼면 다른 칸과 맞바꾼다) */
  equip(player: number, slot: number, id: ArtifactId | null) {
    const row = this.data.eq[player];
    if (!row) return;
    const other = row.indexOf(id);
    if (id && other >= 0 && other !== slot) row[other] = row[slot];
    row[slot] = id;
    this.save();
  },
  /** 무작위로 하나 고르기 (등급 가중치) */
  roll(rnd = Math.random): ArtifactId {
    const W = CONFIG.artifacts.drop.weight as Record<Rarity, number>;
    let sum = 0;
    for (const id of ARTIFACT_IDS) sum += W[ARTIFACTS[id].rarity];
    let r = rnd() * sum;
    for (const id of ARTIFACT_IDS) { r -= W[ARTIFACTS[id].rarity]; if (r <= 0) return id; }
    return ARTIFACT_IDS[0];
  },
};
