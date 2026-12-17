// 외부 음원 없이 WebAudio로 효과음과 배경음악을 직접 합성한다.
import { CONFIG } from '../config';
import { settings } from '../ui/Settings';
import { MUSIC_INFO } from '../assets/music';

/** 음악 파일 (tools/music/render.py로 만든 mp3). 한 파일짜리 빌드에서는 그 안에 함께 들어간다 */
const MUSIC_URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(import.meta.glob('../assets/music/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)) {
  MUSIC_URLS[path.slice(path.lastIndexOf('/') + 1, -4)] = url;
}

export const SFX_LIST = [
  'shard', 'swing', 'hit', 'heavyHit', 'blocked', 'place', 'wall', 'pull', 'slam', 'dash', 'launch', 'explode', 'enemyDie', 'hurt', 'down', 'revive', 'combo', 'door', 'solve', 'chest', 'pick', 'arrow', 'roar', 'bossSlam', 'gem', 'heal', 'buy', 'spike', 'fuse', 'magic', 'fall', 'ui', 'portal', 'dodge', 'fireBolt', 'iceShot', 'fireball', 'freeze', 'shatter', 'steam', 'meteor', 'blizzard', 'fusion', 'melt', 'ignite', 'nova', 'immune', 'iceWall', 'charge', 'spark', 'thunder', 'rock', 'quake', 'alarm', 'finale', 'hitFire', 'hitIce', 'hitBolt', 'hitEarth', 'hitWind', 'thump', 'gust', 'whirl', 'blade', 'timber', 'iceResonance', 'evaporate', 'frostBreak', 'levelUp', 'reroll', 'triple', 'quad', 'allyJoin', 'allyDown', 'bell', 'boom', 'shout', 'crumble', 'wardBreak', 'beam', 'dash', 'summon', 'block', 'bite', 'burrow', 'reflect', 'raccoon', 'revive', 'artifact', 'artGet', 'learn', 'search', 'rescue', 'core', 'hornBreak',
  'ultRise', 'ultBoomFire', 'ultBoomIce', 'ultBoomBolt', 'ultBoomEarth', 'ultBoomWind', 'ultBoomWater', 'ultBoomForce', 'ultReady', 'justDodge', 'cdReady', 'killThud', 'evolve', 'toss', 'tossLand', 'baton', 'backToBack', 'perfect', 'ping0', 'ping1', 'ping2', 'ping3', 'blessPick', 'bossEx', 'bossExCast', 'eventRisk', 'eventSafe', 'starCatch', 'owlShot', 'owlPierce', 'owlVolley', 'owlHoot', 'owlLeap', 'owlBurst', 'owlMoon', 'owlRain', 'owlCarry', 'splash', 'octoShot', 'octoWave', 'octoInk', 'octoBubble', 'octoGrab', 'octoTide', 'octoWhirl', 'racPop', 'racTrap', 'racSmoke', 'racBox', 'racFlip', 'racRocket', 'racParade',
  'flameDash', 'meteorCall', 'emberShield', 'bonfire', 'phoenix', 'iceSpear', 'blizzardCall', 'frostLeap', 'icePrison', 'iceFort', 'shieldUp', 'shieldCharge', 'tauntShout', 'groundSplit', 'leapSlam', 'guardRoar', 'blinkZap', 'stormCall', 'trapSet', 'rodSet', 'fenceBuzz', 'fissure', 'stoneArmor', 'pillarRise', 'rockfallCall', 'stoneFort', 'windPath', 'featherUp', 'windSong', 'stormEye',
] as const;
export type Sfx = typeof SFX_LIST[number];

/** 곡: 상황 이름(explore·battle·boss…) 또는 음악 파일 이름(boss_thorn, lament…) */
export type Track = 'none' | 'explore' | 'battle' | 'battle2' | 'boss' | 'final' | 'title' | 'camp' | 'town' | 'victory' | 'defeat'
  | 'lament' | 'healed' | 'prologue' | 'blackfire' | 'sky_cracks' | 'ending' | 'postcredits' | 'defense' | 'resonance' | 'raid' | `boss_${string}`;
/** 코드로 합성하는 대체 음악이 있는 곡 */
type SynthTrack = 'none' | 'explore' | 'battle' | 'boss' | 'final';
/** 파일이 없거나 못 불렀을 때 대신 나올 합성 음악 */
const synthOf = (t: Track): SynthTrack =>
  t === 'none' || t === 'victory' || t === 'defeat' || t === 'ending' || t === 'postcredits' || t === 'sky_cracks' ? 'none'
    : t === 'battle' || t === 'battle2' || t === 'defense' || t === 'raid' ? 'battle'
      : t === 'final' || t === 'resonance' ? 'final'
        : t === 'boss' || t.startsWith('boss_') ? 'boss' : 'explore';
/** 파일이 없을 때 대신 틀 다른 파일 */
const FILE_FALLBACK: Partial<Record<string, string>> = { raid: 'defense', battle2: 'battle', town: 'camp', defense: 'battle2', resonance: 'final', boss_principal: 'boss' };

/** 같은 곡을 테마마다 다르게 들리게 하는 색깔 (조옮김·음계·악기·울림) */
interface Flavor {
  /** 반음 단위 조옮김 */
  tr: number;
  /** 음계 바꾸기: 원래 음(12로 나눈 나머지) → 바뀔 음 */
  alter?: Record<number, number>;
  /** 주선율 악기 (없으면 곡 기본) */
  lead?: OscillatorType;
  /** 빠르기 배율 */
  tempo?: number;
  /** 울림(리버브) 양 0~1 */
  wet: number;
  /** 테마만의 덧소리 */
  extra?: 'chime' | 'drum' | 'rumble' | 'tabla' | 'sparkle' | 'choir' | 'organ';
}

const FLAVORS: Record<string, Flavor> = {
  forest: { tr: 0, wet: 0.18 },
  ice: { tr: 3, lead: 'sine', wet: 0.4, extra: 'chime' },
  lava: { tr: -2, lead: 'sawtooth', wet: 0.15, extra: 'drum' },
  storm: { tr: 2, lead: 'square', wet: 0.25, extra: 'rumble', tempo: 1.04 },
  // 모래: 프리지안 느낌 (시 → 시♭, 솔 → 솔♯)
  desert: { tr: 0, alter: { 11: 10, 7: 8 }, lead: 'triangle', wet: 0.2, extra: 'tabla' },
  crystal: { tr: 5, lead: 'triangle', wet: 0.5, extra: 'sparkle' },
  dark: { tr: -3, lead: 'sine', wet: 0.45, tempo: 0.9, extra: 'choir' },
  /** 5층부터 깨어난 고대 보스 */
  ancient: { tr: -1, wet: 0.35, extra: 'choir' },
  /** 마지막 왕 */
  king: { tr: 0, wet: 0.4, extra: 'organ' },
};

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

interface Song {
  bpm: number;
  steps: number; // 16분음표 개수
  bass: (number | 0)[];
  lead: (number | 0)[];
  arp?: number[][]; // 마디별 화음 (아르페지오)
  kick: number[]; snare: number[]; hat: number[];
  wave: OscillatorType;
  leadVol: number;
  kickVol?: number;
  /** 화음 찌르기: 이 박자들에 마디별 화음을 짧게 */
  stab?: { steps: number[]; chords: number[][] };
  /** 낮게 깔리는 지속음 (마디마다 다시 친다) */
  drone?: number[];
  /** 이 루프 수마다 마지막 반 마디에 스네어 몰아치기 */
  fillEvery?: number;
  /** 긴박감(적 수)에 따라 겹쳐지는 층을 쓸지 */
  layers?: boolean;
}

// A 단조 기반 짧은 루프들 (전투·보스는 쉬지 않고 몰아붙이는 16분음표 베이스)
const SONGS: Record<Exclude<SynthTrack, 'none'>, Song> = {
  explore: {
    bpm: 92, steps: 64, wave: 'triangle', leadVol: 0.045, kickVol: 0.22,
    bass: rep([45, 0, 0, 0, 0, 0, 45, 0, 41, 0, 0, 0, 0, 0, 41, 0, 43, 0, 0, 0, 0, 0, 43, 0, 40, 0, 0, 0, 0, 0, 40, 0], 2),
    lead: [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 0, 0, 65, 0, 0, 69, 0, 0, 72, 0, 71, 0, 69, 0, 0, 0, 0, 0,
      67, 0, 0, 71, 0, 0, 74, 0, 72, 0, 71, 0, 0, 0, 0, 0, 64, 0, 68, 0, 71, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    arp: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]],
    // 심장 박동처럼 두 번씩 치는 낮은 북 + 깔리는 지속음 → 조용해도 불안하게
    kick: [0, 3, 16, 19, 32, 35, 48, 51], snare: [], hat: [8, 24, 40, 56],
    drone: [33, 29, 31, 28],
  },
  battle: {
    bpm: 148, steps: 32, wave: 'square', leadVol: 0.034, fillEvery: 4, layers: true,
    bass: [33, 33, 45, 33, 33, 45, 33, 46, 33, 33, 45, 33, 36, 0, 38, 0, 29, 29, 41, 29, 29, 41, 29, 40, 31, 31, 43, 31, 40, 0, 44, 0],
    lead: [76, 0, 0, 76, 0, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 72, 0, 0, 72, 0, 0, 74, 0, 71, 0, 68, 0, 69, 0, 0, 0],
    stab: { steps: [0, 6, 16, 22], chords: [[57, 60, 64], [53, 57, 60]] },
    kick: [0, 4, 8, 12, 14, 16, 20, 24, 28, 30], snare: [4, 12, 20, 28], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
    drone: [33, 29],
  },
  boss: {
    bpm: 162, steps: 32, wave: 'sawtooth', leadVol: 0.03, fillEvery: 2, layers: true,
    // 반음 부딪힘(A–B♭)으로 불길하게
    bass: [33, 33, 34, 33, 33, 34, 33, 0, 33, 33, 34, 33, 39, 0, 38, 0, 33, 33, 34, 33, 33, 34, 33, 0, 40, 0, 39, 0, 38, 0, 37, 0],
    lead: [81, 0, 80, 0, 81, 0, 0, 0, 84, 0, 83, 0, 82, 0, 81, 0, 81, 0, 80, 0, 81, 0, 0, 0, 88, 0, 87, 0, 86, 0, 85, 0],
    stab: { steps: [0, 3, 8, 11, 16, 19, 24, 27], chords: [[45, 48, 52], [46, 49, 53]] },
    kick: [0, 3, 6, 8, 11, 14, 16, 19, 22, 24, 27, 30], snare: [4, 12, 20, 28], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
    drone: [33, 34],
  },
  // 마지막 왕: 무겁게 내려가는 베이스 + 행진하는 북 + 높은 선율
  final: {
    bpm: 138, steps: 64, wave: 'sawtooth', leadVol: 0.03, fillEvery: 2, layers: true,
    bass: rep([33, 0, 33, 45, 33, 0, 33, 44, 31, 0, 31, 43, 31, 0, 31, 41, 29, 0, 29, 41, 29, 0, 29, 40, 28, 0, 28, 40, 32, 0, 32, 44], 2),
    lead: [81, 0, 0, 0, 79, 0, 77, 0, 76, 0, 0, 0, 74, 0, 76, 0, 77, 0, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 71, 0, 0, 0,
      81, 0, 0, 0, 83, 0, 84, 0, 86, 0, 0, 0, 84, 0, 83, 0, 81, 0, 80, 0, 81, 0, 83, 0, 80, 0, 0, 0, 76, 0, 0, 0],
    stab: { steps: [0, 8, 16, 24, 32, 40, 48, 56], chords: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]] },
    kick: [0, 2, 8, 10, 16, 18, 24, 26, 32, 34, 40, 42, 48, 50, 56, 58, 60, 62], snare: [4, 12, 20, 28, 36, 44, 52, 60],
    hat: [2, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62],
    drone: [33, 31, 29, 28],
  },
};

function rep<T>(a: T[], n: number): T[] { let o: T[] = []; for (let i = 0; i < n; i++) o = o.concat(a); return o; }

/** 메뉴 소리 (UI 볼륨) */
const UI_SFX = new Set<Sfx>(['ui', 'buy', 'reroll', 'pick', 'learn']);
/** 이 소리가 나면 음악을 잠깐 낮춘다 */
const DUCK_SFX = new Set<Sfx>(['triple', 'quad', 'fusion', 'meteor', 'hornBreak', 'core', 'rescue', 'levelUp']);

export class AudioSys {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  /** 메뉴 소리 (따로 볼륨) */
  private uiBus!: GainNode;
  /** 좌우 소리: 미리 만든 5개 위치 (-1, -0.5, 0, 0.5, 1) — 매번 새로 만들지 않는다 */
  private pans: AudioNode[] = [];
  /** 큰 반응 때 음악을 잠깐 줄이는 마디 */
  private duckGain!: GainNode;
  /** 이번 play 호출이 소리를 보낼 곳 */
  private out!: AudioNode;
  /** 소리 위치 계산용: 화면 가운데(두 사람 사이)의 월드 좌표 */
  private lx = 0;
  private lz = 0;
  private musicBus!: GainNode;
  /** 합성 음악 / 파일 음악은 각자 버스를 거쳐 musicBus로 (볼륨·먹먹함은 musicBus에서) */
  private synthBus!: GainNode;
  private fileBus!: GainNode;
  /** 위험할 때 배경음악을 먹먹하게 */
  private musicFilter!: BiquadFilterNode;
  /** 긴박감: 0(한산) ~ 1(적이 가득·보스 분노) */
  private intensity = 0;
  private wantIntensity = 0;
  private danger = false;
  private nextBeat = 0;
  private loop = 0;
  private lastTick = 0;
  /** 친 심장 박동 수 (확인용) */
  beats = 0;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  muted = false;
  private track: SynthTrack = 'none';
  private want: Track = 'none';
  /** 지금 곡 색깔 / 원하는 색깔 (테마·보스 종류) */
  flavor = 'forest';
  private wantFlavor = 'forest';
  private fl: Flavor = FLAVORS.forest;
  private reverb!: ConvolverNode;
  private wet!: GainNode;
  private sfxWet!: GainNode;
  private step = 0;
  private nextTime = 0;
  private timer: number | null = null;

  constructor() {
    try { this.muted = localStorage.getItem('bb-muted') === '1'; } catch { /* 없음 */ }
  }

  /** 사용자 입력(클릭/키) 안에서 호출해야 소리가 난다 */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp).connect(c.destination);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = settings.sfx; this.sfxBus.connect(this.master);
      this.uiBus = c.createGain(); this.uiBus.gain.value = settings.ui; this.uiBus.connect(this.master);
      this.out = this.sfxBus;
      for (const pv of [-1, -0.5, 0, 0.5, 1]) {
        if (!pv || !c.createStereoPanner) { this.pans.push(this.sfxBus); continue; }
        const pn = c.createStereoPanner();
        pn.pan.value = pv * CONFIG.audio.panWidth;
        pn.connect(this.sfxBus);
        this.pans.push(pn);
      }
      this.musicFilter = c.createBiquadFilter();
      this.musicFilter.type = 'lowpass'; this.musicFilter.frequency.value = 18000; this.musicFilter.Q.value = 0.7;
      this.duckGain = c.createGain();
      this.musicFilter.connect(this.duckGain).connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.gain.value = this.musicLevel(); this.musicBus.connect(this.musicFilter);
      // 울림: 만든 잔향(소음이 점점 줄어드는 2초)으로 동굴·얼음 테마를 넓게 들리게
      this.reverb = c.createConvolver();
      const len = Math.floor(c.sampleRate * CONFIG.audio.reverbTime), ir = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4); }
      this.reverb.buffer = ir;
      this.wet = c.createGain(); this.wet.gain.value = this.fl.wet;
      this.sfxWet = c.createGain(); this.sfxWet.gain.value = this.fl.wet * CONFIG.audio.sfxReverb;
      this.synthBus = c.createGain(); this.synthBus.connect(this.musicBus);
      this.fileBus = c.createGain(); this.fileBus.gain.value = CONFIG.audio.files.gain; this.fileBus.connect(this.musicBus);
      this.synthBus.connect(this.wet).connect(this.reverb);
      this.sfxBus.connect(this.sfxWet).connect(this.reverb);
      this.reverb.connect(this.musicFilter);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.timer = window.setInterval(() => this.schedule(), 25);
    }
    // 아이폰: 앱을 내렸다 오면 'interrupted'·'suspended'가 되므로 running이 아니면 다시 켠다.
    // 다녀온 뒤 첫 터치에서는 running이라고 나와도 소리가 안 나는 경우가 있어 한 번 껐다 켠다
    const c = this.ctx;
    if (c.state !== 'running') c.resume().then(() => { if (c.state === 'running') this.kick = false; }).catch(() => {});
    else if (this.kick) { this.kick = false; c.suspend().then(() => c.resume()).catch(() => {}); }
    this.iosPlayback();
  }

  /** 다른 앱·바탕화면에 다녀오는 중: 소리를 직접 멈춰 두고, 돌아와 첫 터치 때 깨끗하게 다시 켠다 */
  private kick = false;
  sleep() {
    this.kick = true;
    if (!this.ctx) return;
    this.ctx.suspend().catch(() => {});
    this.silent?.pause();
  }

  private silent: HTMLAudioElement | null = null;
  /**
   * 아이폰 무음 스위치가 켜져 있어도 소리가 나게 한다.
   * 1) 지원하는 iOS(16.4+)는 오디오 세션을 '재생' 종류로 바꾼다.
   * 2) 그 밖에는 소리 없는 오디오 요소를 반복 재생해 같은 효과를 낸다 (사용자 입력 안에서만 허용됨).
   */
  private iosPlayback() {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) { nav.audioSession.type = 'playback'; return; }
      if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
      if (!this.silent) {
        // 0.1초짜리 무음 WAV
        const n = 800, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
        const str = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
        str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
        v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
        v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
        str(36, 'data'); v.setUint32(40, n * 2, true);
        this.silent = new Audio(URL.createObjectURL(new Blob([buf], { type: 'audio/wav' })));
        this.silent.loop = true;
        this.silent.setAttribute('playsinline', '');
      }
      if (this.silent.paused) this.silent.play().catch(() => {});
    } catch { /* 소리 없이도 게임은 동작 */ }
  }

  toggleMute() {
    this.muted = !this.muted;
    try { localStorage.setItem('bb-muted', this.muted ? '1' : '0'); } catch { /* 없음 */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  /** 곡과 색깔(테마 또는 보스 종류)을 고른다. 색깔만 바뀌면 다음 마디에서 자연스럽게 바뀐다 */
  /** 개발 패널 소리 시험: 정해 두면 게임이 바꾸려 해도 이 곡만 */
  forceTrack: { t: Track; flavor: string } | null = null;
  music(t: Track, flavor = 'forest') {
    if (this.forceTrack) { t = this.forceTrack.t; flavor = this.forceTrack.flavor; }
    // ⚔️ 새 싸움이 시작될 때마다 다음 전투 곡으로
    const isB = (x: Track) => x === 'battle' || x === 'battle2';
    if (isB(t) && !isB(this.want)) this.battleN++;
    this.want = t; this.fileFlavor = flavor; this.wantFlavor = FLAVORS[flavor] ? flavor : 'forest'; }
  /** 지금까지 시작한 싸움 수 (전투 곡 돌리기) */
  private battleN = 0;
  /** 파일 곡 고르기용 색깔 (학교·악마의 문처럼 합성 음악에는 없는 지역도) */
  private fileFlavor = 'forest';

  private applyFlavor(t: number) {
    this.flavor = this.wantFlavor;
    this.fl = FLAVORS[this.flavor];
    this.wet.gain.setTargetAtTime(this.fl.wet, t, 0.5);
    this.sfxWet.gain.setTargetAtTime(this.fl.wet * CONFIG.audio.sfxReverb, t, 0.5);
  }
  /** 색깔을 입힌 음 높이 */
  private nn(n: number) {
    const f = this.fl, pc = ((n % 12) + 12) % 12;
    const a = f.alter?.[pc];
    return NOTE((a === undefined ? n : n - pc + a) + f.tr);
  }

  /** 방장: 친구 화면에도 들려줄 소리를 여기로 넘긴다 (온라인일 때만 설정) */
  relay: ((kind: 'p' | 'w' | 'k', a: string | number, b: number) => void) | null = null;

  private musicLevel() { return Math.max(0.0001, settings.music * 0.92); }
  /** 설정의 효과음·배경음 볼륨을 바로 반영 */
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(Math.max(0.0001, settings.sfx), t, 0.05);
    this.uiBus.gain.setTargetAtTime(Math.max(0.0001, settings.ui), t, 0.05);
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(this.musicLevel(), t, 0.05);
  }

  /** 매 프레임: 지금 얼마나 긴박한지 알려 준다 (intensity 0~1, danger: 누군가 위험) */
  tension(intensity: number, danger: boolean) {
    this.wantIntensity = Math.max(0, Math.min(1, intensity));
    if (danger !== this.danger && this.ctx) {
      const A = CONFIG.audio;
      this.musicFilter.frequency.setTargetAtTime(danger ? A.muffleHz : 18000, this.ctx.currentTime, danger ? 0.15 : 0.4);
      if (danger) this.nextBeat = this.ctx.currentTime + 0.05;
    }
    this.danger = danger;
  }

  // ---------- 합성 도구 ----------
  private tone(freq: number, dur: number, opt: { type?: OscillatorType; vol?: number; slide?: number; delay?: number; attack?: number; bus?: GainNode } = {}) {
    const c = this.ctx!;
    const t0 = c.currentTime + (opt.delay ?? 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = opt.type ?? 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opt.slide), t0 + dur);
    const v = opt.vol ?? 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + (opt.attack ?? 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(opt.bus ?? this.out);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  private hiss(dur: number, opt: { vol?: number; freq?: number; q?: number; type?: BiquadFilterType; slide?: number; delay?: number; bus?: GainNode; at?: number } = {}) {
    const c = this.ctx!;
    const t0 = opt.at ?? c.currentTime + (opt.delay ?? 0);
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = opt.type ?? 'lowpass';
    f.frequency.setValueAtTime(opt.freq ?? 2000, t0);
    if (opt.slide) f.frequency.exponentialRampToValueAtTime(Math.max(40, (opt.freq ?? 2000) * opt.slide), t0 + dur);
    f.Q.value = opt.q ?? 1;
    const g = c.createGain();
    g.gain.setValueAtTime(opt.vol ?? 0.3, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f).connect(g).connect(opt.bus ?? this.out);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }

  /** 매 프레임: 화면 가운데의 월드 위치 (좌우 소리 계산용) */
  listen(x: number, z: number) { this.lx = x; this.lz = z; }
  /** 이 월드 위치에서 난 소리: 화면 오른쪽이면 오른쪽 귀로 */
  playAt(name: Sfx, x: number, z: number, vol = 1) {
    // 쿼터뷰(45도)에서 화면 오른쪽 = 월드 (+x, -z) 방향
    const sx = ((x - this.lx) - (z - this.lz)) * Math.SQRT1_2;
    this.play(name, vol, Math.max(-1, Math.min(1, sx / CONFIG.audio.panRange)));
  }
  /** 🔉 큰 반응: 음악을 잠깐 낮춘다 */
  duck(depth = CONFIG.audio.duck.depth, hold = CONFIG.audio.duck.hold) {
    if (!this.ctx) return;
    const g = this.duckGain.gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.setTargetAtTime(depth, t, 0.03);
    g.setTargetAtTime(1, t + hold, CONFIG.audio.duck.release);
  }

  /** 내 화면에서만 (친구 폰으로 넘기지 않는 연출 소리) */
  /** ✋ 다음 소리 음높이 배율 (연타 음높이) */
  pitch = 1;

  playLocal(name: Sfx, vol = 1) {
    const r = this.relay;
    this.relay = null;
    try { this.play(name, vol); } finally { this.relay = r; }
  }

  play(name: Sfx, vol = 1, pan = 0) {
    if (name !== 'ui') this.relay?.('p', name, vol);
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if ((this.last.get(name) ?? 0) > now - 35) return; // 같은 소리 폭주 방지
    this.last.set(name, now);
    this.out = UI_SFX.has(name) ? this.uiBus : this.pans[Math.round((pan + 1) * 2)] ?? this.sfxBus;
    if (DUCK_SFX.has(name)) this.duck();
    const v = vol;
    const r = (1 + (Math.random() - 0.5) * 0.08) * this.pitch;
    switch (name) {
      // 🎵 스킬마다 고유한 시전음
      case 'flameDash': this.hiss(0.3, { vol: 0.28 * v, freq: 500, type: 'bandpass', slide: 4, q: 1.2 }); for (let i = 0; i < 4; i++) this.hiss(0.04, { vol: 0.12 * v, freq: 3500, type: 'highpass', delay: 0.05 + i * 0.05 }); this.tone(110 * r, 0.25, { type: 'sawtooth', vol: 0.06 * v, slide: 1.8 }); break;
      case 'meteorCall': this.tone(1800 * r, 0.9, { type: 'sine', vol: 0.06 * v, slide: 0.25, attack: 0.1 }); this.hiss(0.9, { vol: 0.18 * v, freq: 3000, type: 'bandpass', slide: 0.2, q: 2 }); this.tone(55, 0.6, { type: 'sine', vol: 0.3 * v, delay: 0.35, slide: 0.7, attack: 0.3 }); break;
      case 'emberShield': [392, 494, 587].forEach((f, i) => this.tone(f * r, 0.35, { type: 'triangle', vol: 0.07 * v, delay: i * 0.04, attack: 0.03 })); for (let i = 0; i < 5; i++) this.hiss(0.03, { vol: 0.1 * v, freq: 4000, type: 'highpass', delay: 0.04 + i * 0.06 }); this.tone(150, 0.3, { type: 'sine', vol: 0.12 * v, slide: 1.3 }); break;
      case 'bonfire': this.tone(70, 0.4, { type: 'sine', vol: 0.35 * v, slide: 0.6 }); this.hiss(0.5, { vol: 0.2 * v, freq: 700, slide: 0.5 }); for (let i = 0; i < 7; i++) this.hiss(0.025, { vol: 0.14 * v, freq: 3000 + i * 300, type: 'highpass', delay: 0.1 + Math.random() * 0.6 }); break;
      case 'phoenix': this.tone(330 * r, 0.7, { type: 'sawtooth', vol: 0.08 * v, slide: 3, attack: 0.08 }); this.tone(660 * r, 0.6, { type: 'triangle', vol: 0.07 * v, slide: 2.4, delay: 0.08 }); [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.06 * v, delay: 0.3 + i * 0.06 })); this.hiss(0.8, { vol: 0.25 * v, freq: 900, type: 'bandpass', slide: 3, q: 1 }); break;
      case 'iceSpear': this.tone(2600 * r, 0.12, { type: 'triangle', vol: 0.09 * v, slide: 0.7 }); this.tone(3900 * r, 0.08, { type: 'sine', vol: 0.05 * v, delay: 0.02 }); this.hiss(0.18, { vol: 0.2 * v, freq: 2500, type: 'bandpass', slide: 0.4, q: 3 }); break;
      case 'blizzardCall': this.hiss(1.6, { vol: 0.3 * v, freq: 600, type: 'bandpass', slide: 2.2, q: 3 }); this.hiss(1.4, { vol: 0.12 * v, freq: 6000, type: 'highpass', delay: 0.2 }); [1319, 1568, 1976, 2349, 1760].forEach((f, i) => this.tone(f, 0.4, { type: 'sine', vol: 0.04 * v, delay: 0.15 + i * 0.18 })); break;
      case 'frostLeap': this.hiss(0.2, { vol: 0.22 * v, freq: 1200, type: 'bandpass', slide: 0.4, q: 2 }); [1760, 2349].forEach((f, i) => this.tone(f * r, 0.15, { type: 'triangle', vol: 0.06 * v, delay: 0.12 + i * 0.04 })); this.hiss(0.2, { vol: 0.15 * v, freq: 7000, type: 'highpass', delay: 0.14 }); break;
      case 'icePrison': for (let i = 0; i < 5; i++) this.tone((900 + i * 260) * r, 0.07, { type: 'square', vol: 0.04 * v, delay: i * 0.035 }); this.hiss(0.25, { vol: 0.2 * v, freq: 5000, type: 'highpass' }); this.tone(180, 0.25, { type: 'triangle', vol: 0.2 * v, delay: 0.18, slide: 0.6 }); this.tone(2794, 0.4, { type: 'sine', vol: 0.05 * v, delay: 0.2 }); break;
      case 'iceFort': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.9, { type: 'sine', vol: 0.06 * v, delay: i * 0.07, attack: 0.04 })); this.tone(60, 0.8, { type: 'sine', vol: 0.4 * v, slide: 0.7 }); this.hiss(0.7, { vol: 0.25 * v, freq: 5000, type: 'highpass' }); for (let i = 0; i < 4; i++) this.tone(200 - i * 20, 0.12, { type: 'triangle', vol: 0.15 * v, delay: 0.1 + i * 0.09, slide: 0.7 }); break;
      case 'shieldUp': this.tone(880 * r, 0.25, { type: 'square', vol: 0.06 * v, slide: 0.98 }); this.tone(1320 * r, 0.3, { type: 'triangle', vol: 0.08 * v }); this.tone(130, 0.12, { type: 'sine', vol: 0.3 * v, slide: 0.5 }); this.hiss(0.06, { vol: 0.2 * v, freq: 4000, type: 'highpass' }); break;
      case 'shieldCharge': for (let i = 0; i < 3; i++) this.tone(90 * r, 0.1, { type: 'sine', vol: 0.35 * v, delay: i * 0.08, slide: 0.5 }); this.hiss(0.35, { vol: 0.3 * v, freq: 400, type: 'bandpass', slide: 5, q: 1 }); this.tone(660, 0.12, { type: 'triangle', vol: 0.06 * v, delay: 0.05 }); break;
      case 'tauntShout': this.tone(150 * r, 0.45, { type: 'sawtooth', vol: 0.14 * v, slide: 0.8, attack: 0.03 }); this.tone(225 * r, 0.4, { type: 'sawtooth', vol: 0.08 * v, slide: 0.8, attack: 0.03 }); this.tone(1047, 0.25, { type: 'triangle', vol: 0.06 * v, delay: 0.05 }); this.hiss(0.3, { vol: 0.15 * v, freq: 900, type: 'bandpass', q: 2 }); break;
      case 'groundSplit': this.tone(260, 0.2, { type: 'sawtooth', vol: 0.12 * v, slide: 0.3 }); for (let i = 0; i < 6; i++) { this.tone(70 - i * 4, 0.2, { type: 'sine', vol: 0.3 * v, delay: 0.25 + i * 0.07, slide: 0.6 }); this.hiss(0.1, { vol: 0.2 * v, freq: 900, delay: 0.25 + i * 0.07 }); } break;
      case 'leapSlam': this.hiss(0.35, { vol: 0.22 * v, freq: 400, type: 'bandpass', slide: 6, q: 1.5 }); this.tone(220 * r, 0.3, { type: 'triangle', vol: 0.1 * v, slide: 2 }); break;
      case 'guardRoar': this.tone(90 * r, 0.8, { type: 'sawtooth', vol: 0.2 * v, slide: 0.7, attack: 0.05 }); this.tone(135 * r, 0.7, { type: 'sawtooth', vol: 0.12 * v, slide: 0.75, attack: 0.05 }); this.hiss(0.7, { vol: 0.25 * v, freq: 500, slide: 0.6 }); [392, 523, 659].forEach((f, i) => this.tone(f, 0.6, { type: 'triangle', vol: 0.06 * v, delay: 0.3 + i * 0.06 })); break;
      case 'blinkZap': this.tone(400 * r, 0.12, { type: 'square', vol: 0.08 * v, slide: 6 }); this.hiss(0.1, { vol: 0.2 * v, freq: 5000, type: 'highpass' }); this.tone(2400 * r, 0.1, { type: 'square', vol: 0.05 * v, delay: 0.1, slide: 0.3 }); break;
      case 'stormCall': this.tone(40, 1.2, { type: 'sawtooth', vol: 0.12 * v, slide: 1.6, attack: 0.3 }); this.hiss(1.2, { vol: 0.3 * v, freq: 300, slide: 4 }); for (let i = 0; i < 5; i++) this.tone(1500 + Math.random() * 1500, 0.04, { type: 'square', vol: 0.05 * v, delay: 0.2 + Math.random() * 0.9 }); break;
      case 'trapSet': this.tone(1200 * r, 0.04, { type: 'square', vol: 0.06 * v }); this.tone(600 * r, 0.04, { type: 'square', vol: 0.05 * v, delay: 0.05 }); this.tone(120, 0.3, { type: 'sawtooth', vol: 0.04 * v, delay: 0.08 }); break;
      case 'rodSet': this.tone(700 * r, 0.3, { type: 'triangle', vol: 0.1 * v, slide: 0.98 }); this.tone(1400 * r, 0.25, { type: 'sine', vol: 0.05 * v }); this.tone(100, 0.6, { type: 'sawtooth', vol: 0.05 * v, delay: 0.1, attack: 0.1 }); this.hiss(0.08, { vol: 0.15 * v, freq: 6000, type: 'highpass', delay: 0.3 }); break;
      case 'fenceBuzz': this.tone(100, 0.9, { type: 'sawtooth', vol: 0.07 * v, attack: 0.05 }); this.tone(150, 0.9, { type: 'square', vol: 0.03 * v, attack: 0.05 }); for (let i = 0; i < 4; i++) this.hiss(0.05, { vol: 0.15 * v, freq: 6000, type: 'highpass', delay: i * 0.2 }); break;
      case 'fissure': for (let i = 0; i < 7; i++) { this.tone((160 - i * 8) * r, 0.08, { type: 'triangle', vol: 0.18 * v, delay: i * 0.06, slide: 0.5 }); this.hiss(0.06, { vol: 0.14 * v, freq: 1500, delay: i * 0.06 }); } break;
      case 'stoneArmor': this.hiss(0.35, { vol: 0.2 * v, freq: 300, type: 'bandpass', slide: 1.5, q: 2 }); [0, 0.12, 0.24].forEach((d) => this.tone(120 * r, 0.1, { type: 'triangle', vol: 0.22 * v, delay: d, slide: 0.6 })); this.tone(330, 0.35, { type: 'sine', vol: 0.06 * v, delay: 0.3 }); break;
      case 'pillarRise': this.hiss(0.4, { vol: 0.25 * v, freq: 200, type: 'bandpass', slide: 3, q: 2 }); this.tone(60 * r, 0.4, { type: 'sawtooth', vol: 0.1 * v, slide: 2 }); this.tone(150, 0.15, { type: 'triangle', vol: 0.2 * v, delay: 0.35, slide: 0.6 }); break;
      case 'rockfallCall': this.hiss(0.5, { vol: 0.15 * v, freq: 2500, type: 'bandpass', slide: 0.2, q: 2 }); this.tone(900 * r, 0.5, { type: 'sine', vol: 0.04 * v, slide: 0.3 }); this.tone(50, 0.3, { type: 'sine', vol: 0.25 * v, delay: 0.1 }); break;
      case 'stoneFort': this.tone(40, 1.0, { type: 'sine', vol: 0.5 * v, slide: 0.8 }); this.hiss(0.9, { vol: 0.3 * v, freq: 300, slide: 0.6 }); for (let i = 0; i < 6; i++) this.tone(130 + (i % 3) * 20, 0.12, { type: 'triangle', vol: 0.2 * v, delay: 0.15 + i * 0.1, slide: 0.6 }); break;
      case 'windPath': this.hiss(0.6, { vol: 0.18 * v, freq: 1200, type: 'bandpass', slide: 2.5, q: 5 }); [880, 1175, 1480, 1760].forEach((f, i) => this.tone(f, 0.25, { type: 'sine', vol: 0.04 * v, delay: i * 0.07 })); break;
      case 'featherUp': this.hiss(0.5, { vol: 0.15 * v, freq: 2000, type: 'bandpass', slide: 2, q: 3 }); [1047, 1319, 1568, 2093].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.05 * v, delay: i * 0.05, attack: 0.02 })); break;
      case 'windSong': [784, 880, 1047, 1175, 1319, 1568].forEach((f, i) => this.tone(f, 0.35, { type: 'sine', vol: 0.06 * v, delay: i * 0.09, attack: 0.04 })); this.hiss(1.0, { vol: 0.12 * v, freq: 1500, type: 'bandpass', slide: 1.5, q: 6 }); break;
      case 'stormEye': this.hiss(1.6, { vol: 0.3 * v, freq: 250, type: 'bandpass', slide: 3, q: 3 }); this.tone(55, 1.4, { type: 'sine', vol: 0.3 * v, slide: 1.5, attack: 0.2 }); this.tone(220, 1.2, { type: 'triangle', vol: 0.05 * v, slide: 2, attack: 0.3 }); break;
      case 'shard': this.tone(900 * r, 0.08, { type: 'square', vol: 0.06 * v, slide: 0.5 }); break;
      case 'swing': this.hiss(0.15, { vol: 0.18 * v, freq: 900, type: 'bandpass', slide: 3, q: 2 }); break;
      case 'hit': this.tone(180 * r, 0.1, { type: 'square', vol: 0.18 * v, slide: 0.4 }); this.hiss(0.07, { vol: 0.25 * v, freq: 3000 }); break;
      case 'heavyHit': this.tone(110 * r, 0.18, { type: 'sawtooth', vol: 0.25 * v, slide: 0.3 }); this.hiss(0.12, { vol: 0.35 * v, freq: 1800 }); break;
      case 'blocked': this.tone(1400, 0.12, { type: 'triangle', vol: 0.12 * v }); this.tone(2100, 0.1, { type: 'sine', vol: 0.08 * v, delay: 0.02 }); break;
      case 'place': this.tone(220 * r, 0.09, { type: 'triangle', vol: 0.2 * v, slide: 0.7 }); this.hiss(0.05, { vol: 0.12 * v, freq: 1200 }); break;
      case 'wall': for (let i = 0; i < 3; i++) this.tone(160 + i * 40, 0.12, { type: 'square', vol: 0.12 * v, delay: i * 0.05, slide: 0.8 }); break;
      case 'pull': this.tone(300, 0.25, { type: 'sine', vol: 0.15 * v, slide: 3 }); this.tone(450, 0.25, { type: 'triangle', vol: 0.06 * v, slide: 2.5 }); break;
      case 'slam': this.tone(80, 0.4, { type: 'sine', vol: 0.5 * v, slide: 0.4 }); this.hiss(0.35, { vol: 0.4 * v, freq: 800, slide: 0.2 }); break;
      case 'dash': this.hiss(0.25, { vol: 0.25 * v, freq: 600, type: 'bandpass', slide: 4, q: 1.5 }); break;
      case 'launch': this.tone(140, 0.2, { type: 'square', vol: 0.2 * v, slide: 0.5 }); this.hiss(0.25, { vol: 0.2 * v, freq: 2500, type: 'bandpass', slide: 0.3 }); break;
      case 'explode': this.tone(70, 0.5, { type: 'sine', vol: 0.5 * v, slide: 0.3 }); this.hiss(0.6, { vol: 0.45 * v, freq: 1500, slide: 0.1 }); break;
      case 'enemyDie': this.tone(400 * r, 0.25, { type: 'square', vol: 0.12 * v, slide: 0.25 }); this.hiss(0.2, { vol: 0.15 * v, freq: 2500, slide: 0.3 }); break;
      case 'hurt': this.tone(260, 0.2, { type: 'sawtooth', vol: 0.18 * v, slide: 0.5 }); break;
      case 'down': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', vol: 0.2 * v, delay: i * 0.12 })); break;
      case 'revive': [262, 330, 392, 523, 659].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.15 * v, delay: i * 0.07 })); break;
      case 'combo': [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, 0.25, { type: 'square', vol: 0.08 * v, delay: i * 0.06 }); this.tone(f * 2, 0.2, { type: 'sine', vol: 0.05 * v, delay: i * 0.06 }); }); break;
      case 'door': this.tone(90, 0.35, { type: 'sawtooth', vol: 0.12 * v, slide: 0.8 }); this.hiss(0.35, { vol: 0.12 * v, freq: 500 }); break;
      case 'solve': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.12 * v, delay: i * 0.08 })); break;
      case 'chest': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.12 * v, delay: i * 0.05 })); break;
      case 'pick': this.tone(660, 0.1, { type: 'square', vol: 0.08 * v }); this.tone(990, 0.15, { type: 'square', vol: 0.08 * v, delay: 0.08 }); break;
      // 레벨업: 위로 올라가는 반짝임 + 받쳐 주는 화음
      case 'levelUp': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => { this.tone(f, 0.35, { type: 'triangle', vol: 0.1 * v, delay: i * 0.07 }); this.tone(f * 2, 0.25, { type: 'sine', vol: 0.04 * v, delay: i * 0.07 + 0.03 }); }); this.tone(196, 0.9, { type: 'sine', vol: 0.12 * v, attack: 0.05 }); break;
      // 카드 다시 뽑기: 휘리릭 섞는 소리
      case 'triple': this.hiss(0.6, { vol: 0.22 * v, freq: 900, type: 'bandpass' }); [262, 330, 392, 523].forEach((f, i) => this.tone(f, 0.7, { type: 'triangle', vol: 0.1 * v, delay: i * 0.05 })); this.tone(98, 0.9, { type: 'sine', vol: 0.25 * v }); break;
      case 'quad': [196, 247, 294, 392, 494, 587, 784].forEach((f, i) => this.tone(f, 1.1, { type: 'triangle', vol: 0.09 * v, delay: i * 0.06 })); this.hiss(1.2, { vol: 0.2 * v, freq: 600, type: 'lowpass' }); this.tone(65, 1.4, { type: 'sine', vol: 0.3 * v }); break;
      case 'allyJoin': [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, { type: 'square', vol: 0.05 * v, delay: i * 0.08 })); break;
      case 'allyDown': this.tone(440, 0.3, { type: 'triangle', vol: 0.08 * v }); this.tone(330, 0.4, { type: 'triangle', vol: 0.08 * v, delay: 0.15 }); break;
      // ⚔️ 멀리서 들리는 전쟁 소리 (작게 · 비명이나 잔혹한 소리는 없음)
      case 'bell': [0, 1.1, 2.2].forEach((d) => { this.tone(523, 1.6, { type: 'sine', vol: 0.05 * v, delay: d, attack: 0.005 }); this.tone(1318, 1.0, { type: 'sine', vol: 0.02 * v, delay: d }); }); break;
      case 'boom': this.hiss(1.2, { vol: 0.12 * v, freq: 180, type: 'lowpass' }); this.tone(48, 1.0, { type: 'sine', vol: 0.12 * v }); break;
      case 'shout': for (let i = 0; i < 3; i++) this.hiss(0.5, { vol: 0.035 * v, freq: 500 + i * 220, type: 'bandpass', delay: i * 0.12 }); break;
      case 'crumble': for (let i = 0; i < 6; i++) this.hiss(0.12, { vol: 0.07 * v, freq: 300 + Math.random() * 400, type: 'lowpass', delay: i * 0.09 }); break;
      case 'wardBreak': this.hiss(0.35, { vol: 0.16 * v, freq: 3200, type: 'highpass' }); [1320, 990, 660].forEach((f, i) => this.tone(f, 0.25, { type: 'triangle', vol: 0.08 * v, delay: i * 0.04 })); break;
      case 'beam': this.tone(220, 0.4, { type: 'sawtooth', vol: 0.03 * v, slide: 1.04 }); this.tone(440, 0.4, { type: 'sine', vol: 0.03 * v }); break;
      case 'dash': this.hiss(0.4, { vol: 0.12 * v, freq: 260, type: 'lowpass', slide: 0.5 }); this.tone(90, 0.35, { type: 'square', vol: 0.05 * v, slide: 0.6 }); break;
      case 'summon': [392, 523, 784].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', vol: 0.06 * v, delay: i * 0.08 })); this.hiss(0.5, { vol: 0.05 * v, freq: 1200, type: 'bandpass' }); break;
      case 'block': this.tone(700, 0.08, { type: 'square', vol: 0.06 * v, slide: 0.7 }); this.hiss(0.06, { vol: 0.1 * v, freq: 2500, type: 'bandpass' }); break;
      case 'bite': this.hiss(0.05, { vol: 0.1 * v, freq: 1800, type: 'bandpass' }); this.tone(1400, 0.06, { type: 'triangle', vol: 0.04 * v, slide: 0.6 }); break;
      case 'burrow': this.hiss(0.5, { vol: 0.12 * v, freq: 200, type: 'lowpass' }); this.tone(60, 0.4, { type: 'sine', vol: 0.12 * v }); break;
      case 'reflect': this.tone(1760, 0.18, { type: 'sine', vol: 0.07 * v, slide: 1.3 }); this.tone(2640, 0.14, { type: 'sine', vol: 0.04 * v, delay: 0.03 }); break;
      case 'raccoon': [660, 880, 990, 1320].forEach((f, i) => this.tone(f, 0.12, { type: 'square', vol: 0.035 * v, delay: i * 0.07 })); break;
      case 'artifact': this.tone(660, 0.12, { type: 'triangle', vol: 0.08 * v }); this.tone(990, 0.2, { type: 'sine', vol: 0.05 * v, delay: 0.05, slide: 1.3 }); this.hiss(0.25, { vol: 0.04 * v, freq: 2400, type: 'bandpass' }); break;
      // 🌳 스킬을 배웠다: 맑은 종 두 번 + 위로 미끄러지는 소리
      case 'learn': this.tone(784, 0.4, { type: 'sine', vol: 0.1 * v }); this.tone(1175, 0.5, { type: 'sine', vol: 0.08 * v, delay: 0.1 }); this.tone(392, 0.3, { type: 'triangle', vol: 0.08 * v, slide: 2 }); break;
      // 🔍 상자·서랍 뒤지기: 바스락 + 딸깍
      case 'search': this.hiss(0.18, { vol: 0.16 * v, freq: 2200, type: 'bandpass', q: 1.5 }); this.hiss(0.12, { vol: 0.12 * v, freq: 3500, type: 'bandpass', delay: 0.12 }); this.tone(880 * r, 0.06, { type: 'square', vol: 0.06 * v, delay: 0.24 }); break;
      // 🏡 주민이 돌아왔다: 따뜻한 화음이 천천히 퍼진다
      case 'rescue': [262, 330, 392, 523].forEach((f, i) => this.tone(f, 1.6, { type: 'triangle', vol: 0.08 * v, delay: i * 0.12, attack: 0.08 })); this.tone(1047, 1.2, { type: 'sine', vol: 0.04 * v, delay: 0.5, attack: 0.1 }); break;
      // 💠 원소핵: 맑게 울리는 결정 소리
      case 'core': [1319, 1568, 1976, 2637].forEach((f, i) => this.tone(f, 0.9, { type: 'sine', vol: 0.06 * v, delay: i * 0.05 })); this.tone(131, 1.0, { type: 'sine', vol: 0.15 * v, attack: 0.02 }); break;
      // 💥 뿔·보호막이 부서졌다: 쩍 갈라지는 소리 + 낮은 충격
      case 'hornBreak': this.hiss(0.4, { vol: 0.4 * v, freq: 4000, type: 'highpass', slide: 0.3 }); this.tone(220, 0.3, { type: 'square', vol: 0.16 * v, slide: 0.3 }); this.tone(55, 0.6, { type: 'sine', vol: 0.4 * v }); break;
      case 'artGet': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.09 * v, delay: i * 0.08 })); this.tone(1568, 0.8, { type: 'sine', vol: 0.04 * v, delay: 0.34 }); break;
      case 'revive': this.tone(330, 0.6, { type: 'sine', vol: 0.08 * v, slide: 1.6 }); this.hiss(0.6, { vol: 0.05 * v, freq: 900, type: 'bandpass' }); break;
      case 'reroll': for (let i = 0; i < 4; i++) this.hiss(0.05, { vol: 0.08 * v, freq: 3000 + i * 600, type: 'highpass', delay: i * 0.05 }); this.tone(700, 0.12, { type: 'square', vol: 0.05 * v, delay: 0.2 }); break;
      case 'ui': this.tone(880, 0.05, { type: 'square', vol: 0.05 * v }); break;
      case 'arrow': this.hiss(0.12, { vol: 0.15 * v, freq: 3500, type: 'highpass' }); this.tone(1200, 0.06, { type: 'triangle', vol: 0.05 * v, slide: 0.6 }); break;
      case 'roar': this.tone(70, 1.2, { type: 'sawtooth', vol: 0.3 * v, slide: 0.6, attack: 0.1 }); this.tone(73, 1.2, { type: 'sawtooth', vol: 0.25 * v, slide: 0.55, attack: 0.1 }); this.hiss(1.2, { vol: 0.2 * v, freq: 400 }); break;
      case 'bossSlam': this.tone(50, 0.7, { type: 'sine', vol: 0.6 * v, slide: 0.4 }); this.hiss(0.6, { vol: 0.5 * v, freq: 600, slide: 0.15 }); break;
      case 'gem': this.tone(1320 * r, 0.08, { type: 'sine', vol: 0.1 * v }); this.tone(1760 * r, 0.12, { type: 'sine', vol: 0.08 * v, delay: 0.05 }); break;
      case 'heal': [523, 784, 1047].forEach((f, i) => this.tone(f, 0.15, { type: 'sine', vol: 0.1 * v, delay: i * 0.05 })); break;
      case 'buy': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.12, { type: 'square', vol: 0.06 * v, delay: i * 0.06 })); break;
      case 'spike': this.tone(1800, 0.06, { type: 'square', vol: 0.06 * v, slide: 0.5 }); this.hiss(0.08, { vol: 0.15 * v, freq: 4000, type: 'highpass' }); break;
      case 'fuse': this.hiss(0.4, { vol: 0.08 * v, freq: 5000, type: 'highpass' }); this.tone(880, 0.05, { type: 'square', vol: 0.05 * v }); break;
      case 'magic': this.tone(600, 0.4, { type: 'sine', vol: 0.1 * v, slide: 2 }); this.tone(900, 0.4, { type: 'triangle', vol: 0.05 * v, slide: 1.5, delay: 0.05 }); break;
      case 'fall': this.tone(500, 0.5, { type: 'triangle', vol: 0.12 * v, slide: 0.2 }); break;
      case 'portal': [262, 392, 523, 784].forEach((f, i) => this.tone(f, 0.6, { type: 'sine', vol: 0.1 * v, delay: i * 0.1, attack: 0.1 })); break;
      case 'fireBolt': this.hiss(0.09, { vol: 0.1 * v, freq: 1400 * r, type: 'bandpass', slide: 0.5, q: 1.2 }); this.tone(320 * r, 0.06, { type: 'sawtooth', vol: 0.04 * v, slide: 0.6 }); break;
      case 'iceShot': this.tone(1500 * r, 0.1, { type: 'sine', vol: 0.08 * v, slide: 1.6 }); this.tone(2250 * r, 0.08, { type: 'triangle', vol: 0.04 * v, slide: 1.4 }); break;
      case 'fireball': this.hiss(0.4, { vol: 0.2 * v, freq: 500, type: 'bandpass', slide: 2, q: 0.8 }); this.tone(120, 0.3, { type: 'sawtooth', vol: 0.08 * v, slide: 1.5 }); break;
      case 'freeze': [1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.18, { type: 'sine', vol: 0.07 * v, delay: i * 0.04 })); this.hiss(0.2, { vol: 0.1 * v, freq: 6000, type: 'highpass' }); break;
      case 'shatter': this.hiss(0.5, { vol: 0.4 * v, freq: 5000, type: 'highpass' }); [2637, 3136, 2349, 3520].forEach((f, i) => this.tone(f, 0.12, { type: 'square', vol: 0.05 * v, delay: i * 0.03 })); this.tone(90, 0.3, { type: 'sine', vol: 0.35 * v, slide: 0.4 }); break;
      case 'steam': this.hiss(0.7, { vol: 0.45 * v, freq: 2500, type: 'bandpass', slide: 0.4, q: 0.6 }); this.tone(70, 0.4, { type: 'sine', vol: 0.4 * v, slide: 0.5 }); break;
      case 'meteor': this.tone(45, 1.0, { type: 'sine', vol: 0.6 * v, slide: 0.4 }); this.hiss(1.0, { vol: 0.5 * v, freq: 900, slide: 0.15 }); break;
      case 'blizzard': this.hiss(1.4, { vol: 0.25 * v, freq: 3000, type: 'bandpass', slide: 0.5, q: 0.5 }); break;
      case 'fusion': this.tone(55, 2.2, { type: 'sawtooth', vol: 0.3 * v, slide: 3, attack: 0.3 }); this.tone(82, 2.2, { type: 'square', vol: 0.12 * v, slide: 2.5, attack: 0.3 }); this.hiss(2.2, { vol: 0.35 * v, freq: 1500, type: 'bandpass', slide: 3 }); break;
      case 'melt': this.hiss(0.35, { vol: 0.2 * v, freq: 3500, type: 'highpass', slide: 0.4 }); this.tone(600, 0.2, { type: 'sine', vol: 0.06 * v, slide: 0.4 }); break;
      case 'ignite': this.hiss(0.5, { vol: 0.3 * v, freq: 700, type: 'bandpass', slide: 2.5, q: 0.7 }); [392, 523].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.08 * v, delay: 0.1 + i * 0.08 })); break;
      case 'nova': this.tone(900, 0.35, { type: 'sine', vol: 0.15 * v, slide: 0.3 }); this.hiss(0.4, { vol: 0.3 * v, freq: 4000, type: 'highpass', slide: 0.5 }); break;
      case 'immune': this.tone(220, 0.1, { type: 'square', vol: 0.06 * v }); this.tone(200, 0.12, { type: 'square', vol: 0.05 * v, delay: 0.06 }); break;
      case 'iceWall': [330, 440, 554].forEach((f, i) => this.tone(f * 2, 0.15, { type: 'triangle', vol: 0.1 * v, delay: i * 0.05 })); this.hiss(0.25, { vol: 0.15 * v, freq: 5000, type: 'highpass' }); break;
      // 💥 궁극기 2단: 시전 '휘잉' → 원소별 발동 '쾅'
      case 'evolve': this.tone(392 * r, 0.5, { type: 'triangle', vol: 0.08 * v, slide: 2, attack: 0.04 }); this.tone(588 * r, 0.45, { type: 'sine', vol: 0.06 * v, slide: 2, delay: 0.12 }); this.tone(784 * r, 0.6, { type: 'sine', vol: 0.05 * v, delay: 0.24 }); this.hiss(0.5, { vol: 0.15 * v, freq: 2400, type: 'highpass', slide: 1.5 }); break;
      case 'ultRise': this.hiss(0.35, { vol: 0.3 * v, freq: 500, type: 'bandpass', slide: 6, q: 1.4 }); this.tone(180 * r, 0.32, { type: 'sawtooth', vol: 0.06 * v, slide: 3.2, attack: 0.05 }); this.tone(720 * r, 0.3, { type: 'sine', vol: 0.05 * v, slide: 2, delay: 0.05 }); break;
      case 'ultBoomFire': this.tone(48, 0.9, { type: 'sine', vol: 0.55 * v, slide: 0.5 }); this.hiss(0.9, { vol: 0.45 * v, freq: 900, slide: 0.3 }); for (let i = 0; i < 6; i++) this.hiss(0.04, { vol: 0.14 * v, freq: 3000 + i * 400, type: 'highpass', delay: 0.15 + i * 0.08 }); break;
      case 'ultBoomIce': this.tone(60, 0.7, { type: 'sine', vol: 0.45 * v, slide: 0.6 }); this.hiss(0.6, { vol: 0.3 * v, freq: 6000, type: 'highpass' }); [2093, 2637, 3136, 2349].forEach((f, i) => this.tone(f, 0.5, { type: 'sine', vol: 0.05 * v, delay: 0.05 + i * 0.07 })); break;
      case 'ultBoomBolt': this.hiss(0.25, { vol: 0.5 * v, freq: 2500, type: 'highpass' }); this.tone(40, 0.8, { type: 'sawtooth', vol: 0.18 * v, slide: 0.6 }); for (let i = 0; i < 4; i++) this.tone(1800 + i * 500, 0.05, { type: 'square', vol: 0.06 * v, delay: 0.05 + i * 0.09 }); this.hiss(0.8, { vol: 0.25 * v, freq: 200, delay: 0.1, slide: 0.5 }); break;
      case 'ultBoomEarth': for (let i = 0; i < 3; i++) this.tone(55 - i * 6, 0.5, { type: 'sine', vol: 0.5 * v, delay: i * 0.1, slide: 0.6 }); this.hiss(0.8, { vol: 0.4 * v, freq: 500, slide: 0.4 }); this.tone(110, 0.3, { type: 'triangle', vol: 0.2 * v, slide: 0.5 }); break;
      case 'ultBoomWind': this.hiss(1.1, { vol: 0.45 * v, freq: 400, type: 'bandpass', slide: 4, q: 2 }); this.hiss(1, { vol: 0.2 * v, freq: 2500, type: 'bandpass', slide: 0.4, q: 3, delay: 0.1 }); this.tone(70, 0.7, { type: 'sine', vol: 0.4 * v, slide: 0.6 }); break;
      case 'ultBoomWater': this.hiss(1.2, { vol: 0.5 * v, freq: 600, type: 'lowpass', slide: 0.5 }); this.tone(55, 0.9, { type: 'sine', vol: 0.5 * v, slide: 0.6 }); [880, 1175, 1568].forEach((f, i) => this.tone(f * r, 0.12, { type: 'sine', vol: 0.06 * v, slide: 1.6, delay: 0.1 + i * 0.07 })); break;
      case 'splash': this.hiss(0.45, { vol: 0.4 * v, freq: 900, type: 'bandpass', slide: 0.5, q: 0.8 }); this.tone(180 * r, 0.12, { type: 'sine', vol: 0.15 * v, slide: 2.4 }); this.tone(320 * r, 0.1, { type: 'sine', vol: 0.08 * v, slide: 2, delay: 0.06 }); break;
      case 'octoShot': this.tone(420 * r, 0.12, { type: 'sine', vol: 0.1 * v, slide: 1.8 }); this.hiss(0.12, { vol: 0.12 * v, freq: 1600, type: 'bandpass', q: 1.5 }); break;
      case 'octoWave': this.hiss(0.8, { vol: 0.4 * v, freq: 500, type: 'bandpass', slide: 2.5, q: 0.7 }); this.tone(110 * r, 0.5, { type: 'sine', vol: 0.2 * v, slide: 0.7 }); break;
      case 'octoInk': this.tone(160 * r, 0.25, { type: 'sine', vol: 0.18 * v, slide: 0.5 }); this.hiss(0.3, { vol: 0.2 * v, freq: 400, type: 'lowpass' }); break;
      case 'octoBubble': [600, 800, 1000, 750].forEach((f, i) => this.tone(f * r, 0.08, { type: 'sine', vol: 0.07 * v, slide: 1.8, delay: i * 0.05 })); break;
      case 'octoGrab': this.tone(140 * r, 0.3, { type: 'triangle', vol: 0.15 * v, slide: 0.6 }); this.hiss(0.25, { vol: 0.2 * v, freq: 700, type: 'bandpass', q: 1 }); break;
      case 'octoTide': this.hiss(1.6, { vol: 0.5 * v, freq: 300, type: 'bandpass', slide: 3, q: 0.6 }); this.tone(65, 1.2, { type: 'sine', vol: 0.45 * v, slide: 0.8 }); break;
      case 'octoWhirl': this.hiss(1.2, { vol: 0.4 * v, freq: 500, type: 'bandpass', slide: 2.2, q: 2 }); this.tone(200 * r, 0.9, { type: 'sine', vol: 0.12 * v, slide: 0.5 }); break;
      case 'racPop': this.hiss(0.12, { vol: 0.25 * v, freq: 2200, type: 'highpass' }); this.tone(900 * r, 0.06, { type: 'square', vol: 0.05 * v, slide: 0.5 }); break;
      case 'racTrap': this.tone(300 * r, 0.12, { type: 'triangle', vol: 0.1 * v, slide: 1.8 }); this.tone(500 * r, 0.12, { type: 'triangle', vol: 0.08 * v, slide: 0.5, delay: 0.1 }); break;
      case 'racSmoke': this.hiss(0.9, { vol: 0.3 * v, freq: 500, type: 'lowpass', slide: 0.6 }); this.tone(200 * r, 0.15, { type: 'sine', vol: 0.1 * v }); break;
      case 'racBox': [523, 659, 784, 1047].forEach((f, i) => this.tone(f * r, 0.1, { type: 'square', vol: 0.04 * v, delay: i * 0.05 })); this.hiss(0.3, { vol: 0.3 * v, freq: 1500, delay: 0.2 }); break;
      case 'racFlip': this.hiss(0.2, { vol: 0.15 * v, freq: 1000, type: 'bandpass', slide: 2, q: 1 }); this.tone(440 * r, 0.15, { type: 'triangle', vol: 0.08 * v, slide: 1.6 }); break;
      case 'racRocket': this.hiss(0.35, { vol: 0.15 * v, freq: 3000, type: 'bandpass', slide: 0.3, q: 2 }); this.tone(1200 * r, 0.3, { type: 'sine', vol: 0.04 * v, slide: 0.5 }); break;
      case 'racParade': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f * r, 0.12, { type: 'square', vol: 0.045 * v, delay: i * 0.08 })); this.tone(98, 0.4, { type: 'sine', vol: 0.3 * v }); break;
      case 'ultBoomForce': this.tone(45, 0.8, { type: 'sine', vol: 0.6 * v, slide: 0.55 }); this.tone(90 * r, 0.4, { type: 'sawtooth', vol: 0.12 * v, slide: 0.5 }); this.hiss(0.5, { vol: 0.4 * v, freq: 700, slide: 0.4 }); [523, 784].forEach((f, i) => this.tone(f, 0.4, { type: 'triangle', vol: 0.06 * v, delay: 0.08 + i * 0.06 })); break;
      case 'ultReady': this.tone(1568, 0.25, { type: 'sine', vol: 0.09 * v }); this.tone(2349, 0.3, { type: 'sine', vol: 0.06 * v, delay: 0.06 }); break;
      case 'justDodge': this.hiss(0.18, { vol: 0.25 * v, freq: 6000, type: 'highpass' }); [1760, 2637].forEach((f, i) => this.tone(f * r, 0.18, { type: 'sine', vol: 0.07 * v, delay: i * 0.05 })); break;
      case 'cdReady': this.tone(1318 * r, 0.12, { type: 'sine', vol: 0.05 * v }); break;
      case 'toss': this.hiss(0.4, { vol: 0.25 * v, freq: 700, type: 'bandpass', slide: 3, q: 1 }); this.tone(220 * r, 0.3, { type: 'triangle', vol: 0.1 * v, slide: 2.2 }); break;
      case 'tossLand': this.tone(60 * r, 0.35, { type: 'sine', vol: 0.5 * v, slide: 0.5 }); this.hiss(0.3, { vol: 0.35 * v, freq: 300, type: 'lowpass' }); break;
      case 'baton': this.tone(523 * r, 0.18, { type: 'square', vol: 0.05 * v }); this.tone(784 * r, 0.3, { type: 'square', vol: 0.05 * v, delay: 0.09 }); this.tone(1047 * r, 0.4, { type: 'sine', vol: 0.06 * v, delay: 0.18 }); break;
      case 'backToBack': this.tone(330 * r, 0.5, { type: 'sine', vol: 0.06 * v, attack: 0.08 }); this.tone(495 * r, 0.5, { type: 'sine', vol: 0.05 * v, attack: 0.08, delay: 0.05 }); break;
      case 'perfect': this.tone(1320 * r, 0.25, { type: 'sine', vol: 0.09 * v }); this.tone(1980 * r, 0.35, { type: 'triangle', vol: 0.06 * v, delay: 0.04 }); this.tone(90, 0.3, { type: 'sine', vol: 0.4 * v, slide: 0.6 }); this.hiss(0.25, { vol: 0.2 * v, freq: 3000, type: 'highpass' }); break;
      case 'ping0': this.tone(880 * r, 0.12, { type: 'sine', vol: 0.08 * v }); this.tone(1320 * r, 0.16, { type: 'sine', vol: 0.06 * v, delay: 0.08 }); break;
      case 'ping1': this.tone(660 * r, 0.1, { type: 'square', vol: 0.05 * v }); this.tone(660 * r, 0.1, { type: 'square', vol: 0.05 * v, delay: 0.12 }); break;
      case 'ping2': this.tone(990 * r, 0.14, { type: 'triangle', vol: 0.08 * v, slide: 0.7 }); this.tone(990 * r, 0.14, { type: 'triangle', vol: 0.08 * v, slide: 0.7, delay: 0.16 }); break;
      case 'ping3': this.tone(523 * r, 0.12, { type: 'sine', vol: 0.07 * v }); this.tone(659 * r, 0.12, { type: 'sine', vol: 0.07 * v, delay: 0.07 }); this.tone(784 * r, 0.2, { type: 'sine', vol: 0.07 * v, delay: 0.14 }); break;
      case 'blessPick': this.hiss(0.7, { vol: 0.2 * v, freq: 1200, type: 'bandpass', slide: 2, q: 0.8 }); this.tone(660 * r, 0.4, { type: 'sine', vol: 0.06 * v, attack: 0.05 }); this.tone(990 * r, 0.5, { type: 'sine', vol: 0.05 * v, delay: 0.1 }); break;
      case 'bossEx': this.tone(55, 1.1, { type: 'sawtooth', vol: 0.18 * v, slide: 0.7 }); this.tone(82, 1, { type: 'square', vol: 0.08 * v, slide: 0.6, delay: 0.05 }); this.hiss(1, { vol: 0.35 * v, freq: 260, type: 'lowpass', slide: 0.5 }); break;
      case 'bossExCast': this.tone(140 * r, 0.4, { type: 'sawtooth', vol: 0.08 * v, slide: 1.8 }); this.hiss(0.35, { vol: 0.2 * v, freq: 900, type: 'bandpass', slide: 2 }); break;
      case 'eventRisk': this.tone(220 * r, 0.25, { type: 'square', vol: 0.06 * v, slide: 0.6 }); this.tone(330 * r, 0.35, { type: 'sawtooth', vol: 0.05 * v, delay: 0.12, slide: 1.4 }); this.hiss(0.3, { vol: 0.15 * v, freq: 600 }); break;
      case 'eventSafe': this.tone(587 * r, 0.2, { type: 'sine', vol: 0.07 * v }); this.tone(880 * r, 0.3, { type: 'sine', vol: 0.06 * v, delay: 0.1 }); break;
      // 🦉 콕콕: 활시위 '팅' + 바람 가르는 소리, 부엉이 울음은 낮은 두 음
      case 'owlShot': this.tone(620 * r, 0.06, { type: 'triangle', vol: 0.07 * v, slide: 0.6 }); this.hiss(0.08, { vol: 0.1 * v, freq: 2600, type: 'bandpass', slide: 0.5, q: 2 }); break;
      case 'owlPierce': this.tone(420 * r, 0.1, { type: 'triangle', vol: 0.1 * v, slide: 0.5 }); this.hiss(0.22, { vol: 0.2 * v, freq: 1800, type: 'bandpass', slide: 0.3, q: 3 }); this.tone(1400 * r, 0.08, { type: 'sine', vol: 0.05 * v, delay: 0.03 }); break;
      case 'owlVolley': for (let i = 0; i < 3; i++) { this.tone((560 + i * 90) * r, 0.05, { type: 'triangle', vol: 0.06 * v, slide: 0.6, delay: i * 0.035 }); this.hiss(0.06, { vol: 0.08 * v, freq: 2800, type: 'bandpass', q: 2, delay: i * 0.035 }); } break;
      case 'owlHoot': this.tone(392 * r, 0.22, { type: 'sine', vol: 0.12 * v, attack: 0.04 }); this.tone(330 * r, 0.32, { type: 'sine', vol: 0.12 * v, attack: 0.05, delay: 0.26 }); break;
      case 'owlLeap': this.hiss(0.25, { vol: 0.18 * v, freq: 900, type: 'bandpass', slide: 2.2, q: 1 }); this.hiss(0.12, { vol: 0.12 * v, freq: 600, type: 'bandpass', slide: 1.8, q: 1, delay: 0.1 }); break;
      case 'owlBurst': this.hiss(0.18, { vol: 0.18 * v, freq: 1200, slide: 0.5 }); this.tone(180 * r, 0.15, { type: 'sine', vol: 0.12 * v, slide: 0.6 }); break;
      case 'owlMoon': this.tone(880 * r, 0.5, { type: 'sine', vol: 0.08 * v, slide: 0.5, attack: 0.02 }); this.tone(1320 * r, 0.4, { type: 'triangle', vol: 0.05 * v, slide: 0.6 }); this.hiss(0.35, { vol: 0.25 * v, freq: 2200, type: 'bandpass', slide: 0.25, q: 3 }); this.tone(70, 0.3, { type: 'sine', vol: 0.2 * v, slide: 0.7 }); break;
      case 'owlRain': this.tone(330 * r, 0.3, { type: 'sine', vol: 0.1 * v, attack: 0.03 }); this.tone(262 * r, 0.4, { type: 'sine', vol: 0.1 * v, attack: 0.04, delay: 0.3 }); this.hiss(1.2, { vol: 0.1 * v, freq: 3200, type: 'highpass', delay: 0.1 }); break;
      case 'owlCarry': this.tone(1180 * r, 0.1, { type: 'sine', vol: 0.06 * v, slide: 1.4 }); break;
      case 'starCatch': this.tone(1320 * r, 0.12, { type: 'sine', vol: 0.07 * v }); this.tone(1760 * r, 0.18, { type: 'triangle', vol: 0.05 * v, delay: 0.05 }); break;
      case 'killThud': this.tone(70 * r, 0.22, { type: 'sine', vol: 0.4 * v, slide: 0.5 }); this.hiss(0.08, { vol: 0.15 * v, freq: 400 }); break;
      case 'charge': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, { type: 'sine', vol: 0.08 * v, delay: i * 0.05 })); break;
      // ⚡ 번개: 짧고 날카로운 지직 / 천둥: 큰 노이즈 + 낮은 울림
      case 'spark': this.tone(1800, 0.06, { type: 'square', vol: 0.06 * v, slide: 0.4 }); this.hiss(0.08, { vol: 0.12 * v, freq: 6000, type: 'highpass' }); break;
      case 'thunder': this.hiss(0.5, { vol: 0.4 * v, freq: 1200, slide: 0.3 }); this.tone(60, 0.5, { type: 'sawtooth', vol: 0.15 * v, slide: 0.5 }); this.tone(2400, 0.05, { type: 'square', vol: 0.08 * v }); break;
      // 🪨 돌: 둔탁한 쿵 / 지진: 길게 울리는 저음
      // 통나무가 삐걱이다 쿵 쓰러진다
      case 'timber': [180, 150, 120].forEach((f, i) => this.tone(f * r, 0.12, { type: 'sawtooth', vol: 0.08 * v, delay: i * 0.09, slide: 0.8 })); this.tone(55, 0.5, { type: 'sine', vol: 0.5 * v, delay: 0.38, slide: 0.5 }); this.hiss(0.35, { vol: 0.3 * v, freq: 500, delay: 0.38, slide: 0.5 }); break;
      // 두 원소가 얼음 덩어리를 한꺼번에 깬다: 맑게 울리는 공명 + 와르르
      case 'iceResonance': [1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, 0.35, { type: 'sine', vol: 0.07 * v, delay: i * 0.05 })); this.hiss(0.6, { vol: 0.45 * v, freq: 4000, type: 'highpass', delay: 0.15 }); this.tone(80, 0.4, { type: 'sine', vol: 0.4 * v, delay: 0.15, slide: 0.4 }); break;
      // 서리 깨기: 묵직한 강타 + 서리가 바스러지는 소리
      case 'frostBreak': this.tone(95 * r, 0.25, { type: 'sine', vol: 0.45 * v, slide: 0.5 }); this.hiss(0.3, { vol: 0.35 * v, freq: 6000, type: 'highpass' }); [2093, 2794].forEach((f, i) => this.tone(f * r, 0.1, { type: 'triangle', vol: 0.06 * v, delay: 0.04 + i * 0.04 })); break;
      // 물이 불에 증발한다: 짧은 치익
      case 'evaporate': this.hiss(0.25, { vol: 0.25 * v, freq: 3000, type: 'bandpass', slide: 0.5, q: 0.8 }); break;
      case 'rock': this.tone(140, 0.12, { type: 'triangle', vol: 0.25 * v, slide: 0.5 }); this.hiss(0.1, { vol: 0.15 * v, freq: 600 }); break;
      case 'quake': this.tone(45, 0.8, { type: 'sine', vol: 0.5 * v, slide: 0.6 }); this.hiss(0.7, { vol: 0.35 * v, freq: 400, slide: 0.5 }); break;
      // 전투 시작: 불협화음 금관 + 심벌 → 문이 쾅 닫히며 경보
      case 'alarm':
        [110, 116.5, 164.8].forEach((f) => this.tone(f, 0.9, { type: 'sawtooth', vol: 0.12 * v, slide: 0.7, attack: 0.02 }));
        this.tone(55, 0.6, { type: 'sine', vol: 0.45 * v, slide: 0.5 });
        this.hiss(1.1, { vol: 0.22 * v, freq: 6000, type: 'highpass', slide: 0.5 });
        [880, 830].forEach((f, i) => this.tone(f, 0.16, { type: 'square', vol: 0.05 * v, delay: 0.25 + i * 0.18 }));
        break;
      // 마지막 적: 깊은 쿵 + 빨려 들어가는 바람 + 맑은 종소리
      case 'finale':
        this.tone(48, 1.2, { type: 'sine', vol: 0.6 * v, slide: 0.5 });
        this.hiss(0.9, { vol: 0.35 * v, freq: 300, type: 'bandpass', slide: 8, q: 0.8 });
        [1047, 1568, 2093].forEach((f, i) => this.tone(f, 1.4, { type: 'sine', vol: 0.06 * v, delay: 0.08 + i * 0.03 }));
        break;
      // 원소별 맞는 소리 (기본 타격음 위에 겹친다)
      case 'hitFire': this.hiss(0.16, { vol: 0.16 * v, freq: 900 * r, type: 'bandpass', slide: 0.4, q: 0.9 }); this.tone(220 * r, 0.08, { type: 'sawtooth', vol: 0.05 * v, slide: 0.5 }); break;
      case 'hitIce': this.tone(2600 * r, 0.07, { type: 'triangle', vol: 0.07 * v, slide: 0.8 }); this.tone(3900 * r, 0.05, { type: 'sine', vol: 0.05 * v, delay: 0.015 }); break;
      case 'hitBolt': this.hiss(0.06, { vol: 0.14 * v, freq: 7000, type: 'highpass' }); this.tone(1100 * r, 0.05, { type: 'square', vol: 0.05 * v, slide: 1.8 }); break;
      case 'hitEarth': this.tone(95 * r, 0.14, { type: 'triangle', vol: 0.28 * v, slide: 0.5 }); this.hiss(0.09, { vol: 0.14 * v, freq: 500 }); break;
      case 'hitWind': this.hiss(0.1, { vol: 0.14 * v, freq: 2200 * r, type: 'bandpass', slide: 2.2, q: 2 }); break;
      // 🌀 바람: 칼날 휙 / 돌풍 훅 / 회오리 우웅
      case 'blade': this.hiss(0.1, { vol: 0.1 * v, freq: 3000 * r, type: 'bandpass', slide: 0.4, q: 3 }); this.tone(700 * r, 0.06, { type: 'sine', vol: 0.03 * v, slide: 1.6 }); break;
      case 'gust': this.hiss(0.45, { vol: 0.32 * v, freq: 500, type: 'bandpass', slide: 5, q: 0.9 }); this.tone(180, 0.3, { type: 'sine', vol: 0.1 * v, slide: 2 }); break;
      case 'whirl': this.hiss(1.2, { vol: 0.22 * v, freq: 700, type: 'bandpass', slide: 2.5, q: 4 }); this.tone(120, 1, { type: 'triangle', vol: 0.08 * v, slide: 1.8, attack: 0.15 }); break;
      // 처치: 몸이 꺼지는 낮은 쿵
      case 'thump': this.tone(75, 0.22, { type: 'sine', vol: 0.4 * v, slide: 0.45 }); break;
      case 'dodge': this.hiss(0.12, { vol: 0.12 * v, freq: 1500, type: 'bandpass', slide: 2 }); break;
    }
    this.out = this.sfxBus;
  }

  // ---------- 배경음악 시퀀서 ----------
  private schedule() {
    const c = this.ctx;
    if (!c) return;
    const synthWant = this.files(c);
    if (synthWant !== this.track) {
      // 짧게 페이드아웃 후 곡 교체
      this.synthBus.gain.cancelScheduledValues(c.currentTime);
      this.synthBus.gain.setTargetAtTime(0.0001, c.currentTime, 0.08);
      this.track = synthWant;
      this.applyFlavor(c.currentTime);
      this.step = 0;
      this.loop = 0;
      this.nextTime = c.currentTime + 0.35;
      this.synthBus.gain.setTargetAtTime(1, c.currentTime + 0.35, 0.2);
    }
    const A = CONFIG.audio;
    // 긴박감은 천천히 따라간다 (갑자기 박자가 튀지 않게)
    const dt = Math.min(0.5, Math.max(0, c.currentTime - this.lastTick));
    this.lastTick = c.currentTime;
    this.intensity += (this.wantIntensity - this.intensity) * Math.min(1, dt / CONFIG.audio.tensionLag);
    // 위험: 심장 박동 (음악과 따로, 먹먹해지지 않는 효과음 쪽으로)
    if (this.danger && !this.muted) {
      if (this.nextBeat < c.currentTime) this.nextBeat = c.currentTime + 0.02;
      while (this.nextBeat < c.currentTime + 0.12) {
        this.heartbeat(this.nextBeat);
        this.nextBeat += A.heartbeatInterval;
      }
    }
    if (this.track === 'none') return;
    const song = SONGS[this.track];
    const boost = song.layers ? 1 + A.tempoBoost * this.intensity : 1;
    const stepDur = 60 / (song.bpm * boost * (this.fl.tempo ?? 1)) / 4;
    if (this.nextTime < c.currentTime - 0.2) this.nextTime = c.currentTime + 0.05;
    while (this.nextTime < c.currentTime + 0.12) {
      const i = this.step % song.steps;
      if (i % 16 === 0 && this.wantFlavor !== this.flavor) this.applyFlavor(this.nextTime);
      this.playStep(song, i, this.nextTime, stepDur);
      this.step++;
      if (this.step % song.steps === 0) this.loop++;
      this.nextTime += stepDur;
    }
  }

  // ---------- 배경음악 파일 ----------
  private bufs = new Map<string, AudioBuffer>();
  private loading = new Map<string, Promise<void>>();
  private failed = new Set<string>();
  /** 최근에 쓴 순서 (메모리 절약: 오래된 곡부터 버린다) */
  private recent: string[] = [];
  private cur: { key: string; src: AudioBufferSourceNode; gain: GainNode; at: number; start: number; loopLen: number; rate: number } | null = null;
  /** 지금 고른 곡의 빠르기·음높이 배율 (지역마다 다른 전투 곡) */
  private fileRate = 1;
  /** 탐험 곡은 다시 돌아오면 멈췄던 곳부터 */
  private resumeAt = new Map<string, number>();
  /** 한 번만 나오는 곡(승리·패배)을 이미 틀었는지 */
  private onceKey = '';
  private waitKey = '';
  private waitSince = 0;
  /** 디버그: 지금 파일로 나오는 곡 */
  get fileTrack() { return this.cur?.key ?? ''; }

  /** 곡 + 색깔 → 음악 파일 이름 (없으면 '') */
  private fileKey(t: Track, flavor: string) {
    this.fileRate = 1;
    if (t === 'none') return '';
    const ok = (k: string) => !!MUSIC_URLS[k] && !this.failed.has(k);
    if (t === 'explore') { const k = 'explore_' + flavor; return ok(k) ? k : ok('explore_forest') ? 'explore_forest' : ''; }
    // ⚔️ 전투 곡: 그 지역 전용 파일 → 지역별 섞기(다른 곡 + 빠르기·음높이)
    if (t === 'battle' || t === 'battle2') {
      const n = this.battleN + (t === this.want ? 0 : 1);
      // 지역 전용 곡(battle_<지역>.mp3)과 섞기 곡을 번갈아: 같은 지역에서도 매번 다르게
      if (ok('battle_' + flavor) && n % 2 === 0) return 'battle_' + flavor;
      // 싸울 때마다 곡 목록(battlePool)을 돌아가며: 지역마다 시작점이 달라 같은 지역에서도 매번 다르다
      const pool = CONFIG.audio.battlePool.filter(([k]) => ok(k));
      if (pool.length) {
        const mix = CONFIG.audio.battleMix[flavor];
        const off = Math.max(0, Object.keys(CONFIG.audio.battleMix).indexOf(flavor)) * 3;
        const [k, rate] = pool[(off + (n >> 1)) % pool.length];
        this.fileRate = rate * (mix ? 1 + (mix[1] - 1) * 0.5 : 1);
        return k;
      }
    }
    let key: string | undefined = t;
    // 보스 전용 곡 → 다른 대체 곡 → 일반 보스 곡 순서
    for (let n = 0; key && n < 4; n++) {
      if (ok(key)) return key;
      key = FILE_FALLBACK[key] ?? (key.startsWith('boss_') ? 'boss' : undefined);
    }
    return '';
  }

  private load(key: string) {
    if (this.bufs.has(key) || this.loading.has(key) || this.failed.has(key) || !this.ctx) return;
    const c = this.ctx;
    const job = fetch(MUSIC_URLS[key])
      .then((r) => r.arrayBuffer())
      .then((data) => new Promise<AudioBuffer>((ok, bad) => { const p = c.decodeAudioData(data, ok, bad); if (p) p.then(ok, bad); }))
      .then((buf) => {
        this.bufs.set(key, buf);
        this.touch(key);
      })
      .catch(() => { this.failed.add(key); })
      .finally(() => { this.loading.delete(key); });
    this.loading.set(key, job);
  }

  /** 곡을 미리 불러 둔다 (전투 곡처럼 곧 쓸 곡) */
  preload(t: Track, flavor = 'forest') { const k = this.fileKey(t, flavor); if (k) this.load(k); }

  private touch(key: string) {
    this.recent = [key, ...this.recent.filter((k) => k !== key)];
    while (this.recent.length > CONFIG.audio.files.cache) {
      const old = this.recent.pop()!;
      if (old !== this.cur?.key) this.bufs.delete(old);
      else this.recent.splice(this.recent.length - 1, 0, old);
    }
  }

  /** mp3 앞의 무음(인코더 지연)을 건너뛴 실제 곡 시작 위치(초) */
  private startOf(buf: AudioBuffer, len: number) {
    const extra = buf.duration - len;
    if (extra < 0.003) return 0;
    const d = buf.getChannelData(0), lim = Math.min(d.length, Math.ceil((extra + 0.01) * buf.sampleRate));
    for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > 1e-4) return Math.min(extra, i / buf.sampleRate);
    return extra;
  }

  private fadeOut(t: number, time: number) {
    const cur = this.cur;
    if (!cur) return;
    this.cur = null;
    if (cur.loopLen) this.resumeAt.set(cur.key, ((t - cur.at) * cur.rate + cur.start) % cur.loopLen);
    cur.gain.gain.cancelScheduledValues(t);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
    cur.gain.gain.linearRampToValueAtTime(0, t + time);
    cur.src.stop(t + time + 0.05);
  }

  private startFile(key: string, t: number, fadeIn: number) {
    const c = this.ctx!, buf = this.bufs.get(key)!, info = MUSIC_INFO[key] ?? { loop: true, len: buf.duration };
    const src = c.createBufferSource(), gain = c.createGain();
    src.buffer = buf;
    const rate = this.fileRate;
    src.playbackRate.value = rate;
    const off = this.startOf(buf, info.len);
    const len = Math.min(info.len, buf.duration - off);
    let start = 0;
    if (info.loop) {
      src.loop = true;
      src.loopStart = off;
      src.loopEnd = off + len;
      // 탐험·쉬는 곡은 멈췄던 곳부터, 전투 곡은 처음부터 힘차게
      if (!/^(battle|boss|final|defense|resonance)/.test(key)) start = this.resumeAt.get(key) ?? 0;
    } else this.onceKey = key;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + Math.max(0.01, fadeIn));
    src.connect(gain).connect(this.fileBus);
    src.start(t, off + start);
    if (!info.loop) src.onended = () => { if (this.cur?.src === src) this.cur = null; };
    this.cur = { key, src, gain, at: t, start, loopLen: info.loop ? len : 0, rate };
    this.touch(key);
  }

  /** 매 틱: 파일 음악을 맞추고, 합성 음악이 대신 나와야 할 곡을 돌려준다 */
  private files(c: AudioContext): SynthTrack {
    const F = CONFIG.audio.files;
    const key = this.fileKey(this.want, this.fileFlavor);
    const t = c.currentTime;
    if (key !== this.onceKey && this.onceKey && this.cur?.key !== this.onceKey) this.onceKey = '';
    if (!key) {
      this.fadeOut(t, F.fadeOut);
      this.onceKey = '';
      return synthOf(this.want);
    }
    // 탐험 중에는 전투 곡을 미리 불러 둔다 (문이 닫히는 순간 바로 바뀌게)
    if (key.startsWith('explore_')) { const r = this.fileRate, b = this.fileKey('battle', this.fileFlavor); this.fileRate = r; if (b) this.load(b); }
    if (this.cur?.key === key && this.cur.rate === this.fileRate) return 'none';
    if (key === this.onceKey) return 'none'; // 승리·패배 곡은 한 번만
    const ready = this.bufs.has(key);
    if (!ready) {
      this.load(key);
      if (this.waitKey !== key) { this.waitKey = key; this.waitSince = t; }
      // 잠깐은 기다리고(지금 곡 유지), 오래 걸리면 합성 음악으로
      if (this.failed.has(key) || t - this.waitSince > F.waitMax) { this.fadeOut(t, F.fadeOut); return synthOf(this.want); }
      return this.cur ? 'none' : (t - this.waitSince > F.waitMax ? synthOf(this.want) : 'none');
    }
    const urgent = /^(battle|boss|final|victory|defeat|defense|resonance)/.test(key);
    const fast = key === 'victory' || key === 'defeat';
    const hadFile = !!this.cur;
    this.fadeOut(t, fast ? 0.25 : urgent ? F.fadeOutFast : F.fadeOut);
    this.startFile(key, t + (hadFile && !urgent ? F.gap : 0), fast ? 0.01 : urgent ? F.fadeInFast : F.fadeIn);
    return 'none';
  }

  /** 연속 처치: 이어질수록 반음씩 높아지는 짧은 소리 (두 옥타브까지) */
  streak(n: number) {
    this.relay?.('k', n, 0);
    const c = this.ctx;
    if (!c || this.muted) return;
    const f = NOTE(72 + Math.min(24, n - 3));
    this.tone(f, 0.09, { type: 'square', vol: 0.045 });
    this.tone(f * 1.5, 0.12, { type: 'sine', vol: 0.035, delay: 0.03 });
  }

  private warnEnds: number[] = [];
  /** 공격 예고: 바닥 표시가 차오르는 동안 점점 높아지는 경고음 (큰 공격일수록 크게). 동시에 3개까지 */
  warn(dur: number, size: number) {
    this.relay?.('w', dur, size);
    const c = this.ctx, A = CONFIG.audio;
    if (!c || this.muted || dur < A.warnMinTime) return;
    const t = c.currentTime;
    this.warnEnds = this.warnEnds.filter((e) => e > t);
    if (this.warnEnds.length >= 3) return;
    this.warnEnds.push(t + dur);
    const v = A.warnVol * Math.min(1.6, 0.6 + size / 4);
    const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(880, t + dur);
    // 떨림이 점점 빨라진다
    lfo.frequency.setValueAtTime(6, t); lfo.frequency.linearRampToValueAtTime(22, t + dur);
    lg.gain.value = v * 0.5;
    lfo.connect(lg).connect(g.gain);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3000, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
    o.connect(f).connect(g).connect(this.sfxBus);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.06); lfo.stop(t + dur + 0.06);
  }

  private heartbeat(t: number) {
    const c = this.ctx!;
    this.beats++;
    for (const [dt, f, v] of [[0, 62, 0.5], [0.16, 52, 0.38]] as const) {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.setValueAtTime(f * 1.6, t + dt); o.frequency.exponentialRampToValueAtTime(f, t + dt + 0.08);
      g.gain.setValueAtTime(0.0001, t + dt); g.gain.exponentialRampToValueAtTime(v, t + dt + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.2);
      o.connect(g).connect(this.sfxBus); o.start(t + dt); o.stop(t + dt + 0.22);
    }
  }

  private note(freq: number, t: number, dur: number, type: OscillatorType, vol: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.synthBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** 테마만의 덧소리 */
  private extra(s: Song, i: number, t: number, sd: number, lead: number) {
    const c = this.ctx!, e = this.fl.extra;
    if (!e) return;
    const bar = Math.floor(i / 16);
    switch (e) {
      case 'chime': // 얼음: 선율 두 옥타브 위 맑은 종
        if (lead) this.note(this.nn(lead + 24), t, sd * 6, 'sine', 0.014);
        break;
      case 'sparkle': // 수정: 반 박마다 반짝이는 높은 화음 조각
        if (i % 4 === 2) { const ch = s.arp?.[bar % s.arp.length] ?? s.stab?.chords[bar % s.stab.chords.length] ?? [57, 60, 64]; this.note(this.nn(ch[(i >> 2) % ch.length] + 36), t, sd * 3, 'sine', 0.012); }
        break;
      case 'drum': // 용암: 낮은 북 두 번
        if (i % 8 === 6 || i % 8 === 7) {
          const o = c.createOscillator(), g = c.createGain();
          o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.15);
          g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
          o.connect(g).connect(this.synthBus); o.start(t); o.stop(t + 0.22);
        }
        break;
      case 'rumble': // 폭풍: 마디마다 멀리서 우르르
        if (i % 32 === 12) this.hiss(1.6, { vol: 0.05, freq: 300, slide: 0.5, bus: this.synthBus, at: t });
        break;
      case 'tabla': // 모래: 뒷박 손북 (높이가 툭 떨어지는 짧은 음)
        if (i % 4 === 3 || i % 16 === 10) {
          const o = c.createOscillator(), g = c.createGain();
          o.frequency.setValueAtTime(i % 16 === 10 ? 330 : 520, t); o.frequency.exponentialRampToValueAtTime(i % 16 === 10 ? 160 : 380, t + 0.08);
          g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
          o.connect(g).connect(this.synthBus); o.start(t); o.stop(t + 0.14);
        }
        break;
      case 'choir': // 어둠·고대: 마디마다 흐릿한 합창 (살짝 어긋난 세 음)
        if (i % 16 === 0) {
          const ch = s.stab?.chords[bar % s.stab.chords.length] ?? s.arp?.[bar % s.arp.length] ?? [57, 60, 64];
          for (const n of ch) for (const dt of [0.996, 1.004]) {
            const o = c.createOscillator(), g = c.createGain();
            o.type = 'triangle'; o.frequency.value = this.nn(n + 12) * dt;
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + sd * 4); g.gain.exponentialRampToValueAtTime(0.0001, t + sd * 16);
            o.connect(g).connect(this.synthBus); o.start(t); o.stop(t + sd * 16 + 0.05);
          }
        }
        break;
      case 'organ': // 왕: 반 마디마다 파이프 오르간 화음 (배음 세 겹)
        if (i % 8 === 0) {
          const ch = s.stab?.chords[bar % s.stab.chords.length] ?? [57, 60, 64];
          for (const n of ch) for (const [m, v] of [[1, 0.012], [2, 0.007], [4, 0.003]] as const) this.note(this.nn(n) * m, t, sd * 7.5, 'sine', v);
        }
        break;
    }
  }

  private playStep(s: Song, i: number, t: number, sd: number) {
    const A = CONFIG.audio;
    const I = s.layers ? this.intensity : 0;
    const b = s.bass[i % s.bass.length];
    if (b) {
      this.note(this.nn(b), t, sd * (s.layers ? 0.9 : 1.8), 'triangle', 0.16);
      // 적이 많아지면 한 옥타브 위 베이스가 겹쳐 더 거칠게
      if (I > A.layerAt[0]) this.note(this.nn(b + 12), t, sd * 0.7, 'square', 0.03);
    }
    // 낮게 깔리는 지속음 (마디 시작마다)
    if (s.drone && i % 16 === 0) {
      const d = s.drone[Math.floor(i / 16) % s.drone.length];
      this.note(this.nn(d), t, sd * 16, 'sawtooth', 0.035);
      this.note(this.nn(d) * 1.007, t, sd * 16, 'sawtooth', 0.03);
    }
    // 화음 찌르기
    if (s.stab?.steps.includes(i)) {
      const ch = s.stab.chords[Math.floor(i / 16) % s.stab.chords.length];
      for (const n of ch) this.note(this.nn(n), t, sd * 0.9, 'sawtooth', 0.022);
    }
    // 아주 긴박하면 높은 현악 트레몰로 (16분음표로 떨림)
    if (s.stab && I > A.layerAt[1]) {
      const ch = s.stab.chords[Math.floor(i / 16) % s.stab.chords.length];
      this.note(this.nn(ch[0] + 24 + (i % 2 ? 7 : 0)), t, sd * 0.8, 'sawtooth', 0.018 * I);
    }
    const l = s.lead[i % s.lead.length];
    if (l) this.note(this.nn(l), t, sd * 2.5, this.fl.lead ?? s.wave, s.leadVol);
    this.extra(s, i, t, sd, l);
    if (s.arp && i % 2 === 0) {
      const chord = s.arp[Math.floor(i / 16) % s.arp.length];
      this.note(this.nn(chord[(i / 2) % chord.length] + 12), t, sd * 1.5, 'sine', 0.035);
    }
    if (s.kick.includes(i)) {
      const c = this.ctx!;
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(s.kickVol ?? 0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(this.synthBus); o.start(t); o.stop(t + 0.16);
    }
    // 몇 루프마다 마지막 반 마디를 스네어로 몰아친다 (점점 세게)
    const fill = s.fillEvery && this.loop % s.fillEvery === s.fillEvery - 1 && i >= s.steps - 8;
    if (fill) this.hiss(0.1, { vol: 0.06 + 0.02 * (i - (s.steps - 8)), freq: 1800, type: 'bandpass', bus: this.synthBus, at: t });
    else if (s.snare.includes(i)) this.hiss(0.12, { vol: 0.13, freq: 1800, type: 'bandpass', bus: this.synthBus, at: t });
    // 하이햇: 박자 사이(뒷박)를 강조
    if (s.hat.includes(i)) this.hiss(0.035, { vol: i % 2 ? 0.05 : 0.025, freq: 7000, type: 'highpass', bus: this.synthBus, at: t });
  }
}

/** 어디서나 쓰는 전역 오디오 */
export const audio = new AudioSys();
export const sfx = (n: Sfx, v = 1) => audio.play(n, v);
/** 위치가 있는 소리 (좌우로 들린다) */
export const sfxAt = (n: Sfx, x: number, z: number, v = 1) => audio.playAt(n, x, z, v);
