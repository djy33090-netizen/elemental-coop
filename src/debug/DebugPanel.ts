import { audio, SFX_LIST, type Sfx, type Track } from '../core/Audio';
import { MUSIC_INFO } from '../assets/music';
import { FOES } from '../content/foes';
import { ARTIFACTS, ARTIFACT_IDS } from '../content/artifacts';
import { REGIONS } from '../content/regions';
import { clearRun, loadRun, worldSave } from '../progression/RunSave';
import { meta } from '../progression/Meta';
import { cosmetics } from '../progression/Cosmetics';
import { achievements } from '../progression/Achievements';
import { SKINS, PETS } from '../content/cosmetics';
import { unlocks } from '../progression/Unlocks';
import GUI from 'lil-gui';
import { CONFIG } from '../config';
import { drawMapPreview } from './MapPreview';
import { genDebug, type DungeonData } from '../dungeon/Generator';
import { ROOM_TEMPLATES } from '../content/rooms';

/** 패널이 게임에 바라는 것 (게임 쪽 코드를 직접 알지 않게) */
export interface DebugHost {
  /** 📊 성능 수치 (게임이 0.5초마다 고친다) */
  perfStats: { fps: number; calls: number; tris: number; enemies: number; projectiles: number; particles: number; step: number; note: string };
  dungeonData(): DungeonData | null;
  rebuildFloor(seed: number): void;
  /** 🌳 팀 경험치 더하기 (레벨업 시험) */
  addXp(n: number): void;
  /** 🤝 남은 새싹반 친구를 모두 부른다 (합심기 시험) */
  callAllies(): void;
  /** ✨ 가까운 적에게 삼중 공명을 하나 터뜨린다 */
  testTriple(): void;
  /** ⚔️ 습격 바로 */
  raidNow(): void;
  /** 👾 마물 하나(또는 한 무리) 앞에 소환 */
  spawnFoe(kind: string, elite: boolean): void;
  spawnBoss(kind: string): void;
  giveArtifact(id: string): void;
  /** 🛤️ 갈래 시험: i번 캐릭터의 lv 레벨을 none/a/b/ab로 (팀 레벨도 그만큼 올린다) */
  setPath(i: number, lv: number, v: string): void;
  /** 🎯 맞아도 쓰러지지 않고 공격하지 않는 허수아비 n개 */
  dummies(n: number): void;
  /** 🌿 기믹: 1P 앞에 하나 놓기 · 모두 처음으로 · 범위 보기 · 지름길 돌 기록 지우기 */
  gimmick(op: 'spawn' | 'reset' | 'show' | 'hide' | 'shortcuts', kind?: string): void;
}

/**
 * 개발 모드 전용 조절 패널 (` 키로 열고 닫기). config 수치를 바로 바꾼다.
 * 지금은 냉기·빙결 수치만. 나머지 디버그 도구는 이 패널에 이어서 붙인다.
 */
export class DebugPanel {
  private gui: GUI;
  private preview = document.createElement('canvas');
  private map = { seed: 0 };
  constructor(private host?: DebugHost) {
    this.gui = new GUI({ title: '개발 패널 ( ` )' });
    if (host) {
      const pf = this.gui.addFolder('📊 성능');
      const ps = host.perfStats;
      pf.add(ps, 'fps').name('FPS').listen().disable();
      pf.add(ps, 'calls').name('그리기 횟수').listen().disable();
      pf.add(ps, 'tris').name('삼각형').listen().disable();
      pf.add(ps, 'enemies').name('적').listen().disable();
      pf.add(ps, 'projectiles').name('투사체').listen().disable();
      pf.add(ps, 'particles').name('파티클').listen().disable();
      pf.add(ps, 'step').name('자동 품질 단계').listen().disable();
      pf.add(ps, 'note').name('떨어진 원인').listen().disable();
    }
    const chill = this.gui.addFolder('냉기 · 빙결');
    chill.add(CONFIG.ice.stream, 'chillPerSec', 10, 200, 5).name('냉기 줄기 초당 냉기');
    chill.add(CONFIG.chill, 'decay', 0, 100, 5).name('초당 냉기 감소');
    chill.add(CONFIG.chill, 'freezeTime', 0.5, 6, 0.1).name('빙결 시간(초)');
    chill.add(CONFIG.chill, 'eliteFreezeTime', 0.2, 4, 0.1).name('엘리트 빙결(초)');
    chill.add(CONFIG.chill, 'immuneTime', 0, 10, 0.5).name('빙결 면역(초)');
    chill.add(CONFIG.chill, 'bossWeakTime', 1, 10, 0.5).name('보스 약점(초)');
    const stream = this.gui.addFolder('냉기 줄기 자원');
    stream.add(CONFIG.ice.stream, 'drain', 5, 80, 1).name('초당 소모');
    stream.add(CONFIG.ice.stream, 'regen', 5, 120, 1).name('초당 회복');
    stream.add(CONFIG.ice.stream, 'overheat', 0, 5, 0.1).name('과열(초)');
    const prog = this.gui.addFolder('진행');
    prog.add(unlocks, 'all').name('캐릭터 모두 해금 (다음 선택 화면부터)').onChange((v: boolean) => unlocks.setAll(v));
    prog.add({ go: () => { clearRun(); } }, 'go').name('저장한 판 지우기');
    prog.add({ go: () => this.host?.addXp(1) }, 'go').name('🌳 다음 레벨로');
    prog.add({ go: () => this.host?.callAllies() }, 'go').name('🤝 동료 넷 부르기');
    prog.add({ go: () => this.host?.testTriple() }, 'go').name('✨ 공명 시험 (무작위)');
    prog.add({ go: () => this.host?.raidNow() }, 'go').name('⚔️ 마물 습격 지금');
    // 🛤️ 갈래 시험: 캐릭터마다 레벨별 A/B를 바로 켜고 끈다 (허수아비에 써 보기)
    const path = this.gui.addFolder('🛤️ 갈래 시험');
    const pp: Record<string, number | string> = { who: 0 };
    path.add(pp, 'who', { '1P': 0, '2P': 1 }).name('캐릭터');
    const setAll = (f: (lv: number) => string) => { for (let lv = 1; lv <= 10; lv++) { pp['L' + lv] = f(lv); this.host?.setPath(Number(pp.who), lv, f(lv)); } path.controllersRecursive().forEach((c) => c.updateDisplay()); };
    path.add({ go: () => setAll(() => 'a') }, 'go').name('모두 A');
    path.add({ go: () => setAll(() => 'b') }, 'go').name('모두 B');
    path.add({ go: () => setAll((lv) => (lv % 2 ? 'a' : 'b')) }, 'go').name('번갈아 A·B');
    path.add({ go: () => setAll(() => 'none') }, 'go').name('모두 끄기');
    for (let lv = 1; lv <= 10; lv++) {
      pp['L' + lv] = 'none';
      path.add(pp, 'L' + lv, { '없음': 'none', A: 'a', B: 'b', '둘 다': 'ab' }).name(`Lv${lv}`).onChange((v: string) => this.host?.setPath(Number(pp.who), lv, v));
    }
    path.add({ go: () => this.host?.dummies(5) }, 'go').name('🎯 허수아비 5개');
    path.close();
    const gm = this.gui.addFolder('🌿 기믹');
    const gk = { kind: 'grass', show: false };
    gm.add(gk, 'kind', { '🔥 풀숲': 'grass', '🌱 덩굴 싹': 'vine', '🚪 반응 문': 'rdoor', '🧱 금 간 벽': 'crack', '💧 물방울 열매': 'fruitW', '💣 폭탄 열매': 'fruitB', '⛲ 샘': 'spring', '🪨 지름길 돌': 'stone' }).name('종류');
    gm.add({ go: () => this.host?.gimmick('spawn', gk.kind) }, 'go').name('1P 앞에 놓기');
    gm.add(gk, 'show').name('범위 보기').onChange((v: boolean) => this.host?.gimmick(v ? 'show' : 'hide'));
    gm.add({ go: () => this.host?.gimmick('reset') }, 'go').name('모두 처음 상태로');
    gm.add({ go: () => this.host?.gimmick('shortcuts') }, 'go').name('지름길 돌 기록 지우기');
    const foe = this.gui.addFolder('👾 마물 소환');
    const pick = { kind: 'warded', elite: false };
    foe.add(pick, 'kind', Object.fromEntries(Object.entries(FOES).map(([k, f]) => [`${f.icon} ${f.name}`, k]))).name('종류');
    foe.add(pick, 'elite').name('정예로');
    foe.add({ go: () => this.host?.spawnFoe(pick.kind, pick.elite) }, 'go').name('앞에 소환');
    // 👑 보스 소환: 지역 보스를 바로 앞에 (협동 기믹 시험용)
    const boss = { kind: 'thorn' };
    foe.add(boss, 'kind', Object.fromEntries(REGIONS.map((r) => [`👑 ${r.bossName}`, r.boss]))).name('보스');
    foe.add({ go: () => this.host?.spawnBoss(boss.kind) }, 'go').name('보스 앞에 소환');
    foe.close();
    // 🔊 소리 시험: 효과음 하나씩 · 곡 고정해서 듣기
    const snd = this.gui.addFolder('🔊 소리 시험');
    const sp = { name: 'learn' as Sfx, pan: 0, track: 'town', flavor: 'forest' };
    snd.add(sp, 'name', [...SFX_LIST]).name('효과음');
    snd.add(sp, 'pan', -1, 1, 0.5).name('좌우');
    snd.add({ go: () => audio.play(sp.name, 1, sp.pan) }, 'go').name('▶ 효과음 듣기');
    snd.add({ go: () => { let i = 0; const next = () => { if (i >= SFX_LIST.length) return; console.info('[소리]', SFX_LIST[i]); audio.play(SFX_LIST[i++]); setTimeout(next, 700); }; next(); } }, 'go').name('▶ 효과음 모두 차례로');
    const tracks = [...new Set(['explore', 'battle', 'battle2', 'boss', 'final', 'title', 'camp', 'town', 'defense', 'resonance', 'victory', 'defeat', ...Object.keys(MUSIC_INFO).filter((k) => !k.startsWith('explore_'))])];
    snd.add(sp, 'track', tracks).name('곡');
    snd.add(sp, 'flavor', ['forest', 'ice', 'lava', 'storm', 'desert', 'crystal', 'dark', 'temple', 'school', 'gate', 'ancient', 'king']).name('탐험곡 지역');
    snd.add({ go: () => { audio.forceTrack = { t: sp.track as Track, flavor: sp.flavor }; } }, 'go').name('▶ 곡 고정해서 듣기');
    snd.add({ go: () => { audio.forceTrack = null; } }, 'go').name('■ 곡 고정 풀기');
    snd.add({ go: () => audio.duck() }, 'go').name('🔉 음악 줄이기(덕킹) 시험');
    snd.close();
    // 🎒 아티팩트 얻기 (같은 것을 또 얻으면 레벨 업)
    const art = this.gui.addFolder('🎒 아티팩트');
    const ap = { id: 'spirit' };
    art.add(ap, 'id', Object.fromEntries(ARTIFACT_IDS.map((k) => [`${ARTIFACTS[k].icon} ${ARTIFACTS[k].name}`, k]))).name('종류');
    art.add({ go: () => this.host?.giveArtifact(ap.id) }, 'go').name('얻기 (+1 레벨)');
    art.add({ go: () => { for (const k of ARTIFACT_IDS) this.host?.giveArtifact(k); } }, 'go').name('모두 얻기');
    art.add(CONFIG.artifacts, 'perLv', 0, 0.5, 0.01).name('레벨당 위력');
    art.close();
    // 🏫 학교 마을: 공명 조각·주민 구출 시험
    const town = this.gui.addFolder('🏫 학교 마을');
    town.add({ go: () => meta.add(100) }, 'go').name('🔮 공명 조각 +100');
    town.add({ go: () => { for (const r of REGIONS) worldSave.add('rescued', r.id); } }, 'go').name('주민 모두 구출 (마을 다시 들어가면 반영)');
    town.add({ go: () => worldSave.add('scenes', 'post_credits') }, 'go').name('🕳️ 깊은 우물 열기');
    town.add({ go: () => { cosmetics.data.skins = Object.values(SKINS).flat().map((k) => k.id); cosmetics.data.pets = PETS.map((k) => k.id); cosmetics.save(); achievements.check(); } }, 'go').name('💎🐾 꾸미기·펫 모두 얻기');
    town.add({ go: () => console.info('[업적]', achievements.check().map((a) => a.name), achievements.ctx()) }, 'go').name('📜 업적 다시 확인 (콘솔)');
    town.add({ go: () => { const g = this.host as unknown as { world: { players: { hfT: number }[] }; together: { onHighFive: () => void } } | null; g?.world.players.forEach((p) => (p.hfT = CONFIG.together.hfBuff)); g?.together.onHighFive(); } }, 'go').name('🙌 하이파이브 힘 켜기');
    town.close();
    prog.add({ go: () => (this.host as unknown as { playAllScenes: (auto: boolean) => void } | null)?.playAllScenes(true) }, 'go').name('🎬 모든 장면 차례로 (대사 점검)');
    prog.add({ go: () => { const r = loadRun(); console.info('[저장]', r ? `${r.label} · 강화 ${r.ups.length}개 · ${Math.round(r.stats.time)}초` : '없음'); } }, 'go').name('저장 내용 보기 (콘솔)');
    prog.add({ go: () => { try { localStorage.removeItem('ef-story-seen'); localStorage.removeItem('ef-rel'); } catch { /* 없음 */ } location.reload(); } }, 'go').name('이야기·관계 처음부터 (새로고침)');
    if (host) {
      const map = this.gui.addFolder('맵');
      map.add(this.map, 'seed').name('시드').listen();
      map.add({ go: () => host.rebuildFloor(Math.floor(this.map.seed) >>> 0) }, 'go').name('이 시드로 다시 생성');
      map.add({ go: () => host.rebuildFloor((this.map.seed = Math.floor(Math.random() * 1e9))) }, 'go').name('새 시드');
      // 템플릿 하나만 시험: 같은 종류 방을 모두 이 템플릿으로
      const opts: Record<string, string> = { '끔': '' };
      for (const t of ROOM_TEMPLATES) opts[`${t.id} (${t.type})`] = t.id;
      map.add(genDebug, 'forceTemplate', opts).name('템플릿 시험').onChange(() => host.rebuildFloor(Math.floor(this.map.seed) >>> 0));
      this.preview.className = 'map-preview';
      this.preview.style.cssText = 'display:block;margin:4px auto;image-rendering:pixelated;max-width:100%';
      (map as unknown as { $children: HTMLElement }).$children.appendChild(this.preview);
      this.refreshMap();
    }
    this.gui.hide();
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Backquote') return;
      e.preventDefault();
      if (this.gui._hidden) { this.gui.show(); this.refreshMap(); } else this.gui.hide();
    });
  }

  /** 지금 층의 지도를 다시 그린다 */
  refreshMap() {
    const d = this.host?.dungeonData();
    if (!d) return;
    this.map.seed = d.seed;
    drawMapPreview(this.preview, d);
  }
}
