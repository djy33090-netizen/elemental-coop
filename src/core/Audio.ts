// 외부 음원 없이 WebAudio로 효과음과 배경음악을 직접 합성한다.

export type Sfx =
  | 'shard' | 'swing' | 'hit' | 'heavyHit' | 'blocked' | 'place' | 'wall' | 'pull' | 'slam' | 'dash' | 'launch'
  | 'explode' | 'enemyDie' | 'hurt' | 'down' | 'revive' | 'combo' | 'door' | 'solve' | 'chest' | 'pick'
  | 'arrow' | 'roar' | 'bossSlam' | 'gem' | 'heal' | 'buy' | 'spike' | 'fuse' | 'magic' | 'fall' | 'ui' | 'portal' | 'dodge'
  | 'fireBolt' | 'iceShot' | 'fireball' | 'freeze' | 'shatter' | 'steam' | 'meteor' | 'blizzard' | 'fusion'
  | 'melt' | 'ignite' | 'nova' | 'immune' | 'iceWall' | 'charge'
  | 'spark' | 'thunder' | 'rock' | 'quake';

export type Track = 'none' | 'explore' | 'battle' | 'boss';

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
}

// A 단조 기반 짧은 루프들
const SONGS: Record<Exclude<Track, 'none'>, Song> = {
  explore: {
    bpm: 92, steps: 64, wave: 'triangle', leadVol: 0.05,
    bass: rep([45, 0, 0, 0, 0, 0, 45, 0, 41, 0, 0, 0, 0, 0, 41, 0, 43, 0, 0, 0, 0, 0, 43, 0, 40, 0, 0, 0, 0, 0, 40, 0], 2),
    lead: [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 0, 0, 65, 0, 0, 69, 0, 0, 72, 0, 71, 0, 69, 0, 0, 0, 0, 0,
      67, 0, 0, 71, 0, 0, 74, 0, 72, 0, 71, 0, 0, 0, 0, 0, 64, 0, 68, 0, 71, 0, 76, 0, 74, 0, 0, 0, 0, 0, 0, 0],
    arp: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]],
    kick: [0, 32], snare: [], hat: [8, 24, 40, 56],
  },
  battle: {
    bpm: 140, steps: 32, wave: 'square', leadVol: 0.035,
    bass: [33, 0, 33, 45, 0, 33, 0, 45, 33, 0, 33, 45, 0, 36, 0, 38, 29, 0, 29, 41, 0, 29, 0, 41, 31, 0, 31, 43, 0, 40, 0, 43],
    lead: [69, 0, 72, 0, 76, 0, 74, 72, 0, 0, 71, 0, 72, 0, 74, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 0, 0, 68, 0, 71, 0],
    kick: [0, 6, 8, 16, 22, 24], snare: [4, 12, 20, 28], hat: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },
  boss: {
    bpm: 152, steps: 32, wave: 'sawtooth', leadVol: 0.03,
    bass: [33, 33, 0, 33, 34, 0, 33, 0, 33, 33, 0, 36, 35, 0, 34, 0, 33, 33, 0, 33, 34, 0, 33, 0, 39, 0, 38, 0, 37, 0, 36, 0],
    lead: [81, 0, 0, 80, 0, 0, 77, 0, 76, 0, 0, 0, 75, 0, 76, 0, 81, 0, 0, 84, 0, 0, 83, 0, 82, 0, 81, 0, 80, 0, 0, 0],
    kick: [0, 3, 8, 11, 16, 19, 24, 27], snare: [4, 12, 20, 28, 30], hat: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30],
  },
};

function rep<T>(a: T[], n: number): T[] { let o: T[] = []; for (let i = 0; i < n; i++) o = o.concat(a); return o; }

export class AudioSys {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxBus!: GainNode;
  private musicBus!: GainNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  muted = false;
  private track: Track = 'none';
  private want: Track = 'none';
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
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
      this.musicBus = c.createGain(); this.musicBus.gain.value = 0.55; this.musicBus.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.timer = window.setInterval(() => this.schedule(), 25);
    }
    // 아이폰: 앱을 내렸다 오면 'interrupted' 상태가 되므로 running이 아니면 항상 다시 켠다
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    this.iosPlayback();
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

  music(t: Track) { this.want = t; }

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
    o.connect(g).connect(opt.bus ?? this.sfxBus);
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
    s.connect(f).connect(g).connect(opt.bus ?? this.sfxBus);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }

  play(name: Sfx, vol = 1) {
    if (!this.ctx || this.muted) return;
    const now = performance.now();
    if ((this.last.get(name) ?? 0) > now - 35) return; // 같은 소리 폭주 방지
    this.last.set(name, now);
    const v = vol;
    const r = 1 + (Math.random() - 0.5) * 0.08;
    switch (name) {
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
      case 'charge': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, { type: 'sine', vol: 0.08 * v, delay: i * 0.05 })); break;
      // ⚡ 번개: 짧고 날카로운 지직 / 천둥: 큰 노이즈 + 낮은 울림
      case 'spark': this.tone(1800, 0.06, { type: 'square', vol: 0.06 * v, slide: 0.4 }); this.hiss(0.08, { vol: 0.12 * v, freq: 6000, type: 'highpass' }); break;
      case 'thunder': this.hiss(0.5, { vol: 0.4 * v, freq: 1200, slide: 0.3 }); this.tone(60, 0.5, { type: 'sawtooth', vol: 0.15 * v, slide: 0.5 }); this.tone(2400, 0.05, { type: 'square', vol: 0.08 * v }); break;
      // 🪨 돌: 둔탁한 쿵 / 지진: 길게 울리는 저음
      case 'rock': this.tone(140, 0.12, { type: 'triangle', vol: 0.25 * v, slide: 0.5 }); this.hiss(0.1, { vol: 0.15 * v, freq: 600 }); break;
      case 'quake': this.tone(45, 0.8, { type: 'sine', vol: 0.5 * v, slide: 0.6 }); this.hiss(0.7, { vol: 0.35 * v, freq: 400, slide: 0.5 }); break;
      case 'dodge': this.hiss(0.12, { vol: 0.12 * v, freq: 1500, type: 'bandpass', slide: 2 }); break;
    }
  }

  // ---------- 배경음악 시퀀서 ----------
  private schedule() {
    const c = this.ctx;
    if (!c) return;
    if (this.want !== this.track) {
      // 짧게 페이드아웃 후 곡 교체
      this.musicBus.gain.cancelScheduledValues(c.currentTime);
      this.musicBus.gain.setTargetAtTime(0.0001, c.currentTime, 0.08);
      this.track = this.want;
      this.step = 0;
      this.nextTime = c.currentTime + 0.35;
      this.musicBus.gain.setTargetAtTime(0.55, c.currentTime + 0.35, 0.2);
    }
    if (this.track === 'none') return;
    const song = SONGS[this.track];
    const stepDur = 60 / song.bpm / 4;
    if (this.nextTime < c.currentTime - 0.2) this.nextTime = c.currentTime + 0.05;
    while (this.nextTime < c.currentTime + 0.12) {
      this.playStep(song, this.step % song.steps, this.nextTime, stepDur);
      this.step++;
      this.nextTime += stepDur;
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
    o.connect(g).connect(this.musicBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private playStep(s: Song, i: number, t: number, sd: number) {
    const b = s.bass[i % s.bass.length];
    if (b) this.note(NOTE(b), t, sd * 1.8, 'triangle', 0.16);
    const l = s.lead[i % s.lead.length];
    if (l) this.note(NOTE(l), t, sd * 2.5, s.wave, s.leadVol);
    if (s.arp && i % 2 === 0) {
      const chord = s.arp[Math.floor(i / 16) % s.arp.length];
      this.note(NOTE(chord[(i / 2) % chord.length] + 12), t, sd * 1.5, 'sine', 0.035);
    }
    if (s.kick.includes(i)) {
      const c = this.ctx!;
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(this.musicBus); o.start(t); o.stop(t + 0.16);
    }
    if (s.snare.includes(i)) this.hiss(0.12, { vol: 0.12, freq: 1800, type: 'bandpass', bus: this.musicBus, at: t });
    if (s.hat.includes(i)) this.hiss(0.04, { vol: 0.04, freq: 7000, type: 'highpass', bus: this.musicBus, at: t });
  }
}

/** 어디서나 쓰는 전역 오디오 */
export const audio = new AudioSys();
export const sfx = (n: Sfx, v = 1) => audio.play(n, v);
