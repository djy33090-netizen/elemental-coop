import type { DataConnection, Peer as PeerT } from 'peerjs';

/**
 * 두 폰을 직접 잇는 연결 (WebRTC). 처음 서로를 찾을 때만 PeerJS 공개 중개 서버를 쓴다.
 * 방장은 4자리 방 코드로 기다리고, 친구는 그 코드로 들어온다.
 */
export type NetMsg = { t: string; [k: string]: unknown };

const PREFIX = 'fireice-coop-';

export class Net {
  private peer: PeerT | null = null;
  private conn: DataConnection | null = null;
  onMessage: (m: NetMsg) => void = () => {};
  onOpen: () => void = () => {};
  onClose: (reason: string) => void = () => {};
  code = '';
  /** 왕복 지연(ms) */
  ping = 0;
  private closed = false;
  /** 마지막으로 받은 시각 — 창을 닫아 버리면 끊김 신호가 안 올 수 있어 직접 잰다 */
  private lastRecv = performance.now();

  get connected() { return !!this.conn?.open; }

  /** 방 만들기: 쓸 수 있는 코드를 찾을 때까지 몇 번 시도 */
  async host(): Promise<string> {
    const { Peer } = await import('peerjs');
    for (let tries = 0; tries < 5; tries++) {
      const code = String(1000 + Math.floor(Math.random() * 9000));
      try {
        const peer = await new Promise<PeerT>((ok, fail) => {
          const p = new Peer(PREFIX + code);
          p.once('open', () => ok(p));
          p.once('error', (e) => { p.destroy(); fail(e); });
        });
        this.peer = peer;
        this.code = code;
        peer.on('connection', (c) => {
          if (this.conn?.open) { c.close(); return; } // 이미 친구가 들어와 있음
          this.attach(c);
        });
        peer.on('disconnected', () => { if (!this.closed) peer.reconnect(); });
        return code;
      } catch (e) {
        if ((e as { type?: string }).type !== 'unavailable-id') throw e;
      }
    }
    throw new Error('방 코드를 만들지 못했어요');
  }

  /** 코드로 참가 */
  async join(code: string): Promise<void> {
    const { Peer } = await import('peerjs');
    const peer = await new Promise<PeerT>((ok, fail) => {
      const p = new Peer();
      p.once('open', () => ok(p));
      p.once('error', (e) => { p.destroy(); fail(e); });
    });
    this.peer = peer;
    this.code = code;
    await new Promise<void>((ok, fail) => {
      const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      const timer = setTimeout(() => fail(new Error('방을 찾지 못했어요. 코드를 확인해 주세요')), 12000);
      peer.once('error', (e) => { clearTimeout(timer); fail((e as { type?: string }).type === 'peer-unavailable' ? new Error('그 코드의 방이 없어요') : e); });
      c.once('open', () => { clearTimeout(timer); ok(); });
      this.attach(c);
    });
  }

  private attach(c: DataConnection) {
    this.conn = c;
    c.on('open', () => { this.lastRecv = performance.now(); this.onOpen(); });
    this.startTimer();
    if (c.open) this.onOpen();
    this.lastRecv = performance.now();
    c.on('data', (d) => {
      this.lastRecv = performance.now();
      const m = d as NetMsg;
      if (m.t === 'ping') { this.send({ t: 'pong', at: m.at }); return; }
      if (m.t === 'pong') { this.ping = performance.now() - (m.at as number); return; }
      this.onMessage(m);
    });
    c.on('close', () => { if (!this.closed) this.onClose('친구와 연결이 끊겼어요'); });
    c.on('error', () => { if (!this.closed) this.onClose('연결 오류가 났어요'); });
  }

  send(m: NetMsg) {
    if (this.conn?.open) {
      try { this.conn.send(m); } catch { /* 끊기는 중 */ }
    }
  }

  /** 1초마다 지연 측정 + 오래 아무것도 안 오면 끊긴 것으로 본다 (화면 그리기와 따로 돈다) */
  private timer = 0;
  private startTimer() {
    clearInterval(this.timer);
    let lastTick = performance.now();
    this.timer = window.setInterval(() => {
      const now = performance.now();
      // 내 화면이 멈춰 있던 시간(새 층 만들기 등)은 친구가 조용했던 시간으로 치지 않는다:
      // 멈춘 동안 온 메시지는 아직 처리 전이라, 그대로 재면 멀쩡한 연결을 끊어 버린다
      if (now - lastTick > 2000) this.lastRecv = Math.max(this.lastRecv, now);
      lastTick = now;
      if (!this.connected || this.closed) return;
      this.send({ t: 'ping', at: now });
      if (now - this.lastRecv > 10000) {
        this.closed = true;
        clearInterval(this.timer);
        this.onClose('친구와 연결이 끊겼어요');
      }
    }, 1000);
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    this.conn?.close();
    this.peer?.destroy();
    this.conn = null;
    this.peer = null;
  }
}
