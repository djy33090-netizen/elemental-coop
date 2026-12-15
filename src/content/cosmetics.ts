import { CONFIG } from '../config';
import type { CharacterId } from './characters';

// 💎 찬란의 꾸미기 (캐릭터마다 3벌) · 🐾 보름 정원의 펫 5마리

/** 색 바꾸기: 진한 색(눈·검정·흰색 제외)의 색상을 돌리고 채도·밝기를 곱한다 */
export interface SkinDef { id: string; name: string; icon: string; hue: number; sat: number; light: number; price: number }

const S = (id: string, name: string, icon: string, hue: number, sat: number, light: number, tier: number): SkinDef =>
  ({ id, name, icon, hue, sat, light, price: CONFIG.cosmetics.skinPrice[tier] });

export const SKINS: Record<CharacterId, SkinDef[]> = {
  fire: [S('fire-sakura', '벚꽃 강아지', '🌸', -40, 0.8, 1.15, 0), S('fire-ember', '잿불 강아지', '🔥', -10, 1.2, 0.7, 1), S('fire-aurora', '오로라 강아지', '🌌', 170, 1, 1, 2)],
  ice: [S('ice-mint', '박하 고양이', '🌿', -60, 1, 1.05, 0), S('ice-dusk', '노을 고양이', '🌇', 160, 0.9, 1, 1), S('ice-snow', '함박눈 고양이', '❄️', 0, 0.2, 1.4, 2)],
  warrior: [S('warrior-iron', '무쇠 곰', '⚙️', 0, 0.2, 0.9, 0), S('warrior-honey', '꿀단지 곰', '🍯', 15, 1.3, 1.15, 1), S('warrior-panda', '판다 곰', '🐼', 0, 0, 1.3, 2)],
  nova: [S('nova-lemon', '레몬 여우', '🍋', 15, 1.2, 1.1, 0), S('nova-violet', '보라 여우', '💜', 200, 1, 0.95, 1), S('nova-storm', '먹구름 여우', '⛈️', 0, 0.3, 0.75, 2)],
  terra: [S('terra-moss', '이끼 다람쥐', '🍀', 50, 1.1, 1, 0), S('terra-clay', '찰흙 다람쥐', '🏺', -30, 1, 1.1, 1), S('terra-gem', '보석 다람쥐', '💎', 180, 1.2, 1, 2)],
  wind: [S('wind-sky', '하늘 토끼', '☁️', 120, 0.9, 1.15, 0), S('wind-peach', '복숭아 토끼', '🍑', -90, 1, 1.15, 1), S('wind-night', '밤바람 토끼', '🌙', 160, 0.7, 0.75, 2)],
};
export const skinById = (id: string) => Object.values(SKINS).flat().find((s) => s.id === id);

export type PetId = 'chick' | 'turtle' | 'bee' | 'butterfly' | 'hedgehog';
export interface PetDef { id: PetId; name: string; icon: string; color: number; desc: string; price: number }
const P = CONFIG.cosmetics.petPrice;
export const PETS: PetDef[] = [
  { id: 'chick', name: '삐약이', icon: '🐥', color: 0xffe060, desc: '하트를 더 멀리서 끌어온다', price: P[0] },
  { id: 'turtle', name: '느림보', icon: '🐢', color: 0x60b060, desc: '둘 다 최대 체력 +8%', price: P[1] },
  { id: 'bee', name: '붕붕이', icon: '🐝', color: 0xffc030, desc: '둘 다 초당 체력 0.3 회복', price: P[2] },
  { id: 'butterfly', name: '나풀이', icon: '🦋', color: 0x80a0ff, desc: '둘 다 합심기 충전 +10%', price: P[3] },
  { id: 'hedgehog', name: '가시공', icon: '🦔', color: 0xa07850, desc: '둘 다 피해 +5%', price: P[4] },
];
export const petById = (id: string) => PETS.find((p) => p.id === id);
