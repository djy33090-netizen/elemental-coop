import { REGIONS, regionById, type RegionId } from '../content/regions';

/**
 * 지역 사이 지도: 지나온 지역 · 남은 지역 · 학교 방향.
 * 치유한 지역 위에는 그 지역 주민 아이콘이 뜨고, 이번 판에 못 들르는 지역은 "아직 구하지 못한 이웃".
 * order: 이번 판 지역 순서 / next: 다음에 들어갈 지역 번호(1부터) / rescued: 이번 판에 치유한 지역 / ever: 판을 넘어 구한 지역
 */
export function regionMapHtml(order: RegionId[], next: number, rescued: string[], ever: string[]): string {
  const pos = (id: RegionId) => regionById(id)!.map;
  // 지나온 길 · 갈 길
  const lines: string[] = [];
  // 학교에서 출발해 order 순서대로: i번째 선은 i번째 지역으로 들어가는 길
  const path: RegionId[] = ['school', ...order];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = pos(path[i - 1]), [x1, y1] = pos(path[i]);
    const cls = i < next ? 'done' : i === next ? 'now' : 'todo';
    lines.push(`<line class="${cls}" x1="${x0}" y1="${y0 * 0.62}" x2="${x1}" y2="${y1 * 0.62}"/>`);
  }
  const nodes = REGIONS.map((r) => {
    const i = order.indexOf(r.id);
    const [x, y] = r.map;
    const state = i < 0 ? 'skip' : i + 1 < next ? 'done' : i + 1 === next ? 'next' : 'todo';
    const saved = rescued.includes(r.id) || (state !== 'done' && ever.includes(r.id));
    const icon = r.resident && saved ? `<span class="rm-res">${r.resident.icon}</span>` : '';
    const step = i >= 0 && r.id !== 'school' ? `<span class="rm-step">${i + 1}</span>` : '';
    const note = state === 'skip'
      ? `<small>${r.resident && !ever.includes(r.id) ? '아직 구하지 못한 이웃' : '이번에는 들르지 못한다'}</small>`
      : state === 'next' ? '<small>다음 목적지</small>' : r.id === 'school' && state === 'todo' ? '<small>출발한 곳</small>' : '';
    return `<div class="rm-node ${state}${r.id === 'school' ? ' school' : ''}${r.id === 'gate' ? ' gate' : ''}" style="left:${x}%;top:${y}%">${icon}<i></i>${step}<b>${r.name}</b>${note}</div>`;
  }).join('');
  return `<div class="rmap"><svg viewBox="0 0 100 62" preserveAspectRatio="none">${lines.join('')}</svg>${nodes}</div>`;
}
