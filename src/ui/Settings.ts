/** 설정: 브라우저에 저장 (저장이 안 되는 환경이어도 게임은 동작) */
export type Quality = 'low' | 'mid' | 'high';
export interface SettingsData {
  sfx: number; // 0~1
  music: number; // 0~1
  /** 메뉴 소리 0~1 */
  ui: number;
  quality: Quality;
  shake: boolean;
  /** 화면 가장자리 연기·재 파티클 */
  ash: boolean;
  /** 🌞 화면 밝기: 기본(던전 분위기) · 밝게 · 대낮 */
  light: Light;
  /** 🏷️ 내 이름 (머리 위 이름표 · 온라인 친구 화면에도). 비우면 캐릭터 이름 */
  name: string;
  /** 💥 궁극기 컷인 (시전자 얼굴이 화면 위를 지나감) */
  cutin: boolean;
  /** 🤝 협동 장치 (공명 링·짝 줄·등 맞대기·바통·던지기·핑) */
  coop: boolean;
}
export type Light = 'base' | 'bright' | 'day';

const KEY = 'ef-settings';
const touch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
const DEFAULTS: SettingsData = { sfx: 0.9, music: 0.6, ui: 0.8, quality: touch ? 'mid' : 'high', shake: true, ash: true, light: 'day', name: '', cutin: true, coop: true };

function load(): SettingsData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* 저장소 없음 */ }
  return { ...DEFAULTS };
}

export const settings: SettingsData = load();

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* 저장 실패해도 이번 판은 그대로 */ }
}
