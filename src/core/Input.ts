// 입력 → "행동 명령(PlayerCommand)" 변환.
// 게임 로직은 PlayerCommand만 본다. 온라인 협동으로 바꿀 때는 InputSource만 교체하면 된다.

export interface PlayerCommand {
  /** 화면 기준 이동 (-1..1, y는 화면 위쪽이 +) */
  moveX: number;
  moveY: number;
  /** 화면 기준 조준 방향 (오른스틱 등). 0이면 조준 입력 없음 */
  aimX: number;
  aimY: number;
  /** 월드 좌표 조준점 (마우스). 있으면 aimX/Y보다 우선 */
  aimWorld?: { x: number; z: number };
  fire: boolean; // 누르고 있는 동안
  skill1: boolean; // 이번 프레임에 눌림
  skill2: boolean;
  /** 🆕 세 번째 스킬 (C) */
  skill3?: boolean;
  ult: boolean;
  dodge: boolean;
  interact: boolean; // 누르고 있는 동안 (부활)
  menuLeft: boolean;
  menuRight: boolean;
  confirm: boolean;
  swap: boolean; // 1인 모드: 조작 캐릭터 전환 / 개발 모드 전환
  map: boolean; // 전체 지도 열기/닫기 (패드 Back)
  follow: boolean; // 1인 모드: 동료 따라오기/대기
  /** 🎒 아티팩트 1·2칸 (이번 프레임에 눌림) */
  art1: boolean;
  art2: boolean;
  /** 🤝 합체 궁극기 바로 쓰기 (한 사람만 눌러도 둘이 함께) */
  fuse?: boolean;
  /** 🤝 합체 버튼을 누르고 있다 (합체 중 꾹 누르면 풀림) */
  fuseHeld?: boolean;
  /** 🤝 합체 변신 버튼 (누르면 합체, 합체 중 꾹 누르면 풀기) */
  merge?: boolean;
  mergeHeld?: boolean;
  /** 🎯 스킬1·스킬2·궁극기 버튼을 지금 누르고 있는가 (꾹 눌러 조준). 없으면 누르는 즉시 쓴다 */
  hold1?: boolean;
  hold2?: boolean;
  hold3?: boolean;
  holdU?: boolean;
}

export function emptyCommand(): PlayerCommand {
  return {
    moveX: 0, moveY: 0, aimX: 0, aimY: 0, fire: false, skill1: false, skill2: false, ult: false,
    dodge: false, interact: false, menuLeft: false, menuRight: false, confirm: false, swap: false, follow: false, map: false, art1: false, art2: false,
  };
}

export interface InputSource {
  readonly label: string;
  read(): PlayerCommand;
}

/** 전역 키보드 상태. 프레임 끝에 endFrame()으로 "이번 프레임 눌림"을 비운다. */
export class Keyboard {
  private down = new Set<string>();
  private pressed = new Set<string>();
  constructor() {
    window.addEventListener('keydown', (e) => {
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
  }
  isDown(...codes: string[]) { return codes.some((c) => this.down.has(c)); }
  wasPressed(...codes: string[]) { return codes.some((c) => this.pressed.has(c)); }
  endFrame() { this.pressed.clear(); }
}

/** 마우스: 화면 좌표 + 버튼. 월드 조준점은 Game이 카메라로 계산해 넣는다 */
export class Mouse {
  x = -1; y = -1;
  left = false;
  leftPressed = false;
  active = false; // 한 번이라도 움직였으면 마우스 조준 사용
  world: { x: number; z: number } | null = null;
  constructor(target: HTMLElement) {
    target.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this.x = e.clientX; this.y = e.clientY; this.active = true; } });
    target.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      this.left = true; this.leftPressed = true; this.x = e.clientX; this.y = e.clientY; this.active = true;
    });
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) this.left = false; });
    window.addEventListener('blur', () => (this.left = false));
  }
  endFrame() { this.leftPressed = false; }
}

/** P1: WASD + 마우스 조준 · 좌클릭 발사 · Q/E 스킬 · R 궁극기 · Space 회피 · F 부활 */
export class P1Source implements InputSource {
  readonly label = 'Keyboard + Mouse';
  constructor(private kb: Keyboard, private mouse: Mouse) {}
  read(): PlayerCommand {
    const k = this.kb;
    let mx = (k.isDown('KeyD') ? 1 : 0) - (k.isDown('KeyA') ? 1 : 0);
    let my = (k.isDown('KeyW') ? 1 : 0) - (k.isDown('KeyS') ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const c = emptyCommand();
    c.moveX = mx; c.moveY = my;
    if (this.mouse.active && this.mouse.world) c.aimWorld = { ...this.mouse.world };
    c.fire = this.mouse.left || k.isDown('KeyJ');
    c.skill1 = k.wasPressed('KeyQ');
    c.skill2 = k.wasPressed('KeyE');
    c.skill3 = k.wasPressed('KeyC');
    c.ult = k.wasPressed('KeyR');
    c.hold1 = k.isDown('KeyQ'); c.hold2 = k.isDown('KeyE'); c.hold3 = k.isDown('KeyC'); c.holdU = k.isDown('KeyR');
    c.dodge = k.wasPressed('Space');
    c.interact = k.isDown('KeyF');
    c.menuLeft = k.wasPressed('KeyA');
    c.menuRight = k.wasPressed('KeyD');
    c.confirm = k.wasPressed('Space', 'KeyJ');
    c.swap = k.wasPressed('Tab');
    c.follow = k.wasPressed('KeyG');
    c.fuse = k.wasPressed('KeyT');
    c.fuseHeld = k.isDown('KeyT');
    c.merge = k.wasPressed('KeyY');
    c.mergeHeld = k.isDown('KeyY');
    c.art1 = k.wasPressed('Digit1');
    c.art2 = k.wasPressed('Digit2');
    return c;
  }
}

/** P2 키보드: 방향키 이동(조준은 이동 방향 자동) · 넘패드 1 발사 · 2/3/6 스킬 · 5 궁극기 · 0 회피 · Enter 부활 */
export class P2KeySource implements InputSource {
  readonly label = 'Keyboard Arrows';
  constructor(private kb: Keyboard) {}
  read(): PlayerCommand {
    const k = this.kb;
    let mx = (k.isDown('ArrowRight') ? 1 : 0) - (k.isDown('ArrowLeft') ? 1 : 0);
    let my = (k.isDown('ArrowUp') ? 1 : 0) - (k.isDown('ArrowDown') ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const c = emptyCommand();
    c.moveX = mx; c.moveY = my;
    // 넘패드가 없는 노트북용 보조 키: , . / ; 오른쪽Shift
    c.fire = k.isDown('Numpad1', 'Comma');
    c.skill1 = k.wasPressed('Numpad2', 'Period');
    c.skill2 = k.wasPressed('Numpad3', 'Slash');
    c.skill3 = k.wasPressed('Numpad6', 'Quote');
    c.ult = k.wasPressed('Numpad5', 'Semicolon');
    c.hold1 = k.isDown('Numpad2', 'Period'); c.hold2 = k.isDown('Numpad3', 'Slash'); c.hold3 = k.isDown('Numpad6', 'Quote'); c.holdU = k.isDown('Numpad5', 'Semicolon');
    c.dodge = k.wasPressed('Numpad0', 'ShiftRight');
    c.interact = k.isDown('NumpadEnter', 'Enter', 'NumpadAdd');
    c.menuLeft = k.wasPressed('ArrowLeft');
    c.menuRight = k.wasPressed('ArrowRight');
    c.confirm = k.wasPressed('Numpad1', 'Comma', 'NumpadEnter');
    c.art1 = k.wasPressed('Numpad4', 'BracketLeft');
    c.art2 = k.wasPressed('Numpad7', 'BracketRight');
    return c;
  }
}

/** Gamepad (표준 매핑): 왼스틱 이동 · 오른스틱 조준 · RT 발사 · LB/RB 스킬 · Y 궁극기 · A 회피 · X 부활 */
export class GamepadSource implements InputSource {
  readonly label = 'Gamepad';
  private prev: boolean[] = [];
  private prevStickX = 0;
  constructor(private index: number) {}
  connected(): boolean {
    const pads = navigator.getGamepads?.() ?? [];
    return !!pads[this.index];
  }
  read(): PlayerCommand {
    const cmd = emptyCommand();
    const pad = (navigator.getGamepads?.() ?? [])[this.index];
    if (!pad) return cmd;
    const btn = (i: number) => !!pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.4;
    const edge = (i: number) => btn(i) && !this.prev[i];
    let mx = pad.axes[0] ?? 0, my = -(pad.axes[1] ?? 0);
    if (Math.hypot(mx, my) < 0.2) { mx = 0; my = 0; }
    if (btn(14)) mx = -1; if (btn(15)) mx = 1; if (btn(12)) my = 1; if (btn(13)) my = -1;
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    cmd.moveX = mx; cmd.moveY = my;
    const ax = pad.axes[2] ?? 0, ay = -(pad.axes[3] ?? 0);
    if (Math.hypot(ax, ay) > 0.3) { cmd.aimX = ax; cmd.aimY = ay; }
    cmd.fire = btn(7);
    cmd.skill1 = edge(4);
    cmd.skill2 = edge(5);
    cmd.skill3 = edge(2);
    cmd.ult = edge(3);
    cmd.hold1 = btn(4); cmd.hold2 = btn(5); cmd.hold3 = btn(2); cmd.holdU = btn(3);
    cmd.dodge = edge(0);
    cmd.interact = btn(2) || btn(7); // 발사(RT)를 누르고 있어도 부활 (X는 세 번째 스킬과 같이 쓴다)
    const sx = mx < -0.6 ? -1 : mx > 0.6 ? 1 : 0;
    cmd.menuLeft = sx === -1 && this.prevStickX !== -1;
    cmd.menuRight = sx === 1 && this.prevStickX !== 1;
    cmd.confirm = edge(0);
    cmd.map = edge(8);
    cmd.swap = edge(11);
    cmd.follow = edge(10);
    cmd.art1 = edge(6);
    cmd.art2 = edge(1);
    this.prevStickX = sx;
    this.prev = pad.buttons.map((b) => b.pressed || b.value > 0.4);
    return cmd;
  }
}

/** 여러 입력을 OR로 합친다 */
export class MergedSource implements InputSource {
  constructor(private sources: InputSource[], readonly label: string) {}
  read(): PlayerCommand {
    const out = emptyCommand();
    for (const s of this.sources) {
      const c = s.read();
      if (Math.hypot(c.moveX, c.moveY) > Math.hypot(out.moveX, out.moveY)) { out.moveX = c.moveX; out.moveY = c.moveY; }
      if (Math.hypot(c.aimX, c.aimY) > Math.hypot(out.aimX, out.aimY)) { out.aimX = c.aimX; out.aimY = c.aimY; }
      if (!out.aimWorld && c.aimWorld) out.aimWorld = c.aimWorld;
      out.fire ||= c.fire; out.skill1 ||= c.skill1; out.skill2 ||= c.skill2; out.skill3 ||= !!c.skill3; out.ult ||= c.ult;
      out.dodge ||= c.dodge; out.interact ||= c.interact; out.menuLeft ||= c.menuLeft;
      out.menuRight ||= c.menuRight; out.confirm ||= c.confirm;
      out.swap ||= c.swap; out.follow ||= c.follow; out.map ||= c.map;
      out.art1 ||= c.art1; out.art2 ||= c.art2; out.fuse ||= c.fuse; out.fuseHeld ||= c.fuseHeld; out.merge ||= c.merge; out.mergeHeld ||= c.mergeHeld;
      out.hold1 ||= c.hold1; out.hold2 ||= c.hold2; out.hold3 ||= c.hold3; out.holdU ||= c.holdU;
    }
    return out;
  }
}
