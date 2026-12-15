// 🌳 스킬트리 화면 (일시정지 메뉴·캐릭터 선택): 두 캐릭터의 나무를 나란히.
// 저절로 배우는 것(스킬2·패시브·궁극기) + 레벨마다 ⚔️ 이지선다 갈래. 고른 칸은 밝게, 안 고른 쪽은 흐리게, 다음 갈래는 반짝.
import { TREE_STEPS, MAX_LEVEL, stepText, duelOrder, type TreeFlag } from '../content/skilltree';
import { PASSIVES } from '../content/passives';
import { getRunSeed } from '../dungeon/Generator';
import type { Player } from '../players/Player';

export function skillTreeHtml(players: Player[], level: number, preview = false): string {
  const seed = getRunSeed();
  const cols = players.map((p) => {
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
  const lvText = level >= MAX_LEVEL ? `팀 레벨 ${level} (최고)` : `팀 레벨 ${level} — 다음: Lv ${level + 1}`;
  return `<div class="st-head">${lvText}</div><div class="st-cols">${cols.join('')}</div>`;
}
