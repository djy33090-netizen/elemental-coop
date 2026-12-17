// 🌳 스킬트리 화면 (일시정지 메뉴·캐릭터 선택): 두 캐릭터의 나무를 나란히.
// 저절로 배우는 것(스킬2·패시브·궁극기) + 레벨마다 ⚔️ 이지선다 갈래. 고른 칸은 밝게, 안 고른 쪽은 흐리게, 다음 갈래는 반짝.
import { TREE_STEPS, MAX_LEVEL, stepText, duelOrder, type TreeFlag } from '../content/skilltree';
import { CONFIG } from '../config';
import { PASSIVES } from '../content/passives';
import { getRunSeed } from '../dungeon/Generator';
import type { Player } from '../players/Player';
import { PATHS, hasPath, pathRows, pathCount, canFull, LEVEL_TITLE, PATH_MAX } from '../content/paths';

/** 🛤️ 두 갈래 길 캐릭터: 레벨마다 A 또는 B */
function pathCol(p: Player, players: Player[], level: number, preview: boolean) {
  const P = PATHS[p.kind]!, mate = players.find((q) => q !== p);
  const [na, nb] = pathCount(p);
  const next = pathRows(p, mate).find((r) => !r.pick)?.lv ?? 0;
  const rows = pathRows(p, mate).map((r) => {
    const c = (s: 'a' | 'b') => (r.pick === s || p.tree.has(`L${r.lv}${s}` as TreeFlag) ? ' got' : r.pick ? ' gone' : r.lv === next && r.lv <= level + 1 ? ' next' : '');
    const node = (o: { name: string; desc: string; icon: string }, s: 'a' | 'b') => `<div class="st-node path-${s}${c(s)}"><b>${o.icon} ${o.name}</b><small>${o.desc}</small></div>`;
    return `<div class="st-row pick"><span class="st-lv">Lv ${r.lv}<br><small>${LEVEL_TITLE[r.lv - 1]}</small></span>${node(r.a, 'a')}<em>또는</em>${node(r.b, 'b')}</div>`;
  });
  const fullA = canFull(p, 'a') ? ' ✨' : '', fullB = canFull(p, 'b') ? ' ✨' : '';
  return `<div class="st-col ${p.kind}"><div class="st-name">${p.def.icon} ${p.displayName}</div>`
    + `<div class="st-sub"><span class="pband a">${P.icons[0]} ${P.names[0]} ${preview ? '' : na}${fullA}</span> <span class="pband b">${P.icons[1]} ${P.names[1]} ${preview ? '' : nb}${fullB}</span></div>`
    + `<div class="st-sub">같은 길을 Lv1~9에서 ${CONFIG.paths.fullNeed}번 이상 고르면 Lv ${PATH_MAX} 완전 각성 — A: ${P.full[0]} · B: ${P.full[1]}</div>`
    + rows.join('<div class="st-link"></div>') + '</div>';
}

export function skillTreeHtml(players: Player[], level: number, preview = false): string {
  const seed = getRunSeed();
  const cols = players.map((p) => {
    if (hasPath(p.kind)) return pathCol(p, players, level, preview);
    const d = p.def;
    const names = { s1: d.skills[p.treeSlot('s1')].name, s2: d.skills[p.treeSlot('s2')].name, ult: d.ult.name, passive: PASSIVES[p.kind].name };
    const node = (f: TreeFlag, cls: string) => {
      const t = stepText(p.kind, f, names);
      return `<div class="st-node${cls}"><b>${t.name}</b><small>${t.desc}</small></div>`;
    };
    const order = duelOrder(p.kind, seed, p.index);
    const nextId = order.find((x) => !p.has(x.a) && !p.has(x.b))?.id;
    const rows = [
      `<div class="st-row"><span class="st-lv">Lv 1</span><div class="st-node got"><b>${d.skills[0].name} · ${names.s1}</b><small>처음부터 쓸 수 있다</small></div></div>`,
      ...TREE_STEPS.map((s) => `<div class="st-row"><span class="st-lv">Lv ${s.lv}</span>${node(s.flag, p.has(s.flag) ? ' got' : s.lv === level + 1 ? ' next' : '')}</div>`),
      `<div class="st-sub">⚔️ 레벨이 오를 때마다 둘 중 하나${preview ? ' (나오는 순서는 판마다 달라요)' : ''}</div>`,
      ...order.map((x, k) => {
        const ga = p.has(x.a), gb = p.has(x.b), done = ga || gb, nx = x.id === nextId;
        const c = (g: boolean) => (g ? ' got' : done ? ' gone' : nx ? ' next' : '');
        return `<div class="st-row pick"><span class="st-lv">${preview ? '⚔️' : `Lv ${k + 2}`}</span>${node(x.a, c(ga))}<em>또는</em>${node(x.b, c(gb))}</div>`;
      }),
    ];
    return `<div class="st-col ${p.kind}"><div class="st-name">${d.icon} ${p.displayName}</div>${rows.join('<div class="st-link"></div>')}</div>`;
  });
  const pu = CONFIG.autoGrow.pickUntil;
  const lvText = level >= pu ? `팀 레벨 ${level} 🎓 — Lv${pu} 스킬 마스터! 이제 고르지 않아도 레벨마다 체력·피해·범위가 저절로 오르고, Lv6~10 갈래는 더 많이 고른 길로 저절로 배워요 (Lv7 스킬 충전 · Lv9 발사 개수 +1 · Lv11 평타 강화 …)` : `팀 레벨 ${level} — 다음: Lv ${level + 1} (Lv${pu}까지 갈래를 골라요)`;
  return `<div class="st-head">${lvText}</div><div class="st-cols">${cols.join('')}</div>`;
}
