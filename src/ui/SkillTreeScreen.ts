// 🌳 스킬트리 화면 (일시정지 메뉴): 두 캐릭터의 나무를 나란히. 배운 칸은 밝게, 다음 레벨은 반짝, 갈래는 옆으로 나란히.
import { TREE_STEPS, MAX_LEVEL, stepText, type TreeFlag } from '../content/skilltree';
import { PASSIVES } from '../content/passives';
import type { Player } from '../players/Player';

export function skillTreeHtml(players: Player[], level: number): string {
  const cols = players.map((p) => {
    const d = p.def;
    const names = { s1: d.skills[p.treeSlot('s1')].name, s2: d.skills[p.treeSlot('s2')].name, ult: d.ult.name, passive: PASSIVES[p.kind].name };
    const node = (lv: number, f: TreeFlag) => {
      const t = stepText(p.kind, f, names);
      const got = p.has(f), next = !got && lv === level + 1, gone = !got && lv <= level;
      return `<div class="st-node${got ? ' got' : next ? ' next' : gone ? ' gone' : ''}"><b>${t.name}</b><small>${t.desc}</small></div>`;
    };
    const rows = [
      `<div class="st-row"><span class="st-lv">Lv 1</span><div class="st-node got"><b>${d.skills[0].name} · ${names.s1}</b><small>처음부터 쓸 수 있다</small></div></div>`,
      ...TREE_STEPS.map((s) => `<div class="st-row${s.kind === 'pick' ? ' pick' : ''}"><span class="st-lv">Lv ${s.lv}</span>${s.kind === 'auto' ? node(s.lv, s.flag) : `${node(s.lv, s.flags[0])}<em>또는</em>${node(s.lv, s.flags[1])}`}</div>`),
    ];
    return `<div class="st-col ${p.kind}"><div class="st-name">${d.icon} ${p.displayName}</div>${rows.join('<div class="st-link"></div>')}</div>`;
  });
  const lvText = level >= MAX_LEVEL ? `팀 레벨 ${level} (최고)` : `팀 레벨 ${level} — 다음: Lv ${level + 1}`;
  return `<div class="st-head">${lvText}</div><div class="st-cols">${cols.join('')}</div>`;
}
