import { CONFIG } from '../config';
import type { CharacterId } from './characters';

// 💎 찬란의 꾸미기 (캐릭터마다 3벌) · 🐾 보름 정원의 펫 5마리

/** 색 바꾸기: 진한 색(눈·검정·흰색 제외)의 색상을 돌리고 채도·밝기를 곱한다 */
export interface SkinDef { id: string; name: string; icon: string; hue: number; sat: number; light: number; price: number; path?: boolean }

const S = (id: string, name: string, icon: string, hue: number, sat: number, light: number, tier: number): SkinDef =>
  ({ id, name, icon, hue, sat, light, price: CONFIG.cosmetics.skinPrice[tier] });

export const SKINS: Record<CharacterId, SkinDef[]> = {
  fire: [S('fire-sakura', '벚꽃 강아지', '🌸', -40, 0.8, 1.15, 0), S('fire-ember', '잿불 강아지', '🔥', -10, 1.2, 0.7, 1), S('fire-aurora', '오로라 강아지', '🌌', 170, 1, 1, 2)],
  ice: [S('ice-mint', '박하 고양이', '🌿', -60, 1, 1.05, 0), S('ice-dusk', '노을 고양이', '🌇', 160, 0.9, 1, 1), S('ice-snow', '함박눈 고양이', '❄️', 0, 0.2, 1.4, 2)],
  warrior: [S('warrior-iron', '무쇠 곰', '⚙️', 0, 0.2, 0.9, 0), S('warrior-honey', '꿀단지 곰', '🍯', 15, 1.3, 1.15, 1), S('warrior-panda', '판다 곰', '🐼', 0, 0, 1.3, 2)],
  nova: [S('nova-lemon', '레몬 여우', '🍋', 15, 1.2, 1.1, 0), S('nova-violet', '보라 여우', '💜', 200, 1, 0.95, 1), S('nova-storm', '먹구름 여우', '⛈️', 0, 0.3, 0.75, 2)],
  terra: [S('terra-moss', '이끼 다람쥐', '🍀', 50, 1.1, 1, 0), S('terra-clay', '찰흙 다람쥐', '🏺', -30, 1, 1.1, 1), S('terra-gem', '보석 다람쥐', '💎', 180, 1.2, 1, 2)],
  wind: [S('wind-sky', '하늘 토끼', '☁️', 120, 0.9, 1.15, 0), S('wind-peach', '복숭아 토끼', '🍑', -90, 1, 1.15, 1), S('wind-night', '밤바람 토끼', '🌙', 160, 0.7, 0.75, 2)],
  owl: [S('owl-snow', '흰눈 부엉이', '🤍', 0, 0.15, 1.45, 0), S('owl-forest', '숲 부엉이', '🌲', 70, 1, 0.95, 1), S('owl-moon', '달밤 부엉이', '🌙', 200, 0.8, 0.8, 2)],
  octo: [S('octo-coral', '산호 문어', '🪸', 20, 1.1, 1.1, 0), S('octo-deep', '심해 문어', '🌑', 200, 0.9, 0.7, 1), S('octo-pearl', '진주 문어', '🦪', 0, 0.2, 1.4, 2)],
  turtle: [S('turtle-sea', '바다 거북', '🌊', 60, 1, 1, 0), S('turtle-sand', '모래 거북', '🏖️', -60, 0.7, 1.15, 1), S('turtle-jade', '옥 거북', '💚', 20, 1.3, 1.2, 2)],
  raccoon: [S('raccoon-snow', '눈 너구리', '⛄', 0, 0.2, 1.4, 0), S('raccoon-red', '레서판다 너구리', '🍁', -20, 1.4, 1.05, 1), S('raccoon-party', '파티 너구리', '🥳', 280, 1.1, 1.05, 2)],
};
/** 🛤️ 길 완주 꾸미기: 그 길로 완전 각성하면 처음 한 번 받는다 (살 수 없다) [A 길, B 길] */
const PS = (id: string, name: string, icon: string, hue: number, sat: number, light: number): SkinDef => ({ id, name, icon, hue, sat, light, price: 0, path: true });
export const PATH_SKINS: Record<CharacterId, [SkinDef, SkinDef]> = {
  fire: [PS('fire-blaze', '화염 강아지', '☄️', -15, 1.4, 0.85), PS('fire-camp', '모닥불 강아지', '🏕️', 20, 1.1, 1.2)],
  ice: [PS('ice-blade', '서리칼 고양이', '🗡️', 30, 1.3, 0.8), PS('ice-guard', '빙벽 고양이', '🛡️', -20, 0.5, 1.3)],
  warrior: [PS('warrior-charge', '돌격 곰', '🐗', -25, 1.4, 0.9), PS('warrior-guard', '수호 곰', '🏰', 200, 0.6, 1.15)],
  nova: [PS('nova-flash', '섬광 여우', '⚡', 40, 1.4, 1.2), PS('nova-trap', '함정 여우', '🪤', 240, 1.1, 0.8)],
  terra: [PS('terra-quake', '지진 다람쥐', '🌋', -40, 1.3, 0.8), PS('terra-root', '뿌리 다람쥐', '🌱', 80, 1.2, 1.05)],
  wind: [PS('wind-gale', '칼바람 토끼', '🌪️', 190, 1.2, 0.75), PS('wind-breeze', '순풍 토끼', '🍃', 60, 1.1, 1.15)],
  owl: [PS('owl-sniper', '명사수 부엉이', '🎯', -20, 1.3, 0.8), PS('owl-feather', '깃털 바람 부엉이', '🪶', 120, 0.8, 1.2)],
  octo: [PS('octo-cannon', '물대포 문어', '🌊', 160, 1.3, 0.85), PS('octo-tide', '물결 문어', '🫧', 120, 0.8, 1.2)],
  turtle: [PS('turtle-spring', '샘물 거북', '⛲', 40, 1.2, 1.2), PS('turtle-shell', '등껍질 거북', '🐚', -40, 0.8, 0.85)],
  raccoon: [PS('raccoon-trap', '함정꾼 너구리', '🍌', 40, 1.3, 1.05), PS('raccoon-cracker', '폭죽꾼 너구리', '🎆', 300, 1.2, 1)],
};
/** 💞 짝 숙련 25회 꾸미기: 금빛 (살 수 없다) */
export const PAIR_SKINS: Record<CharacterId, SkinDef> = {
  fire: PS('fire-pair', '단짝 금빛 강아지', '💛', 25, 1.3, 1.2), ice: PS('ice-pair', '단짝 금빛 고양이', '💛', 25, 1.3, 1.2),
  warrior: PS('warrior-pair', '단짝 금빛 곰', '💛', 25, 1.3, 1.2), nova: PS('nova-pair', '단짝 금빛 여우', '💛', 25, 1.3, 1.2),
  terra: PS('terra-pair', '단짝 금빛 다람쥐', '💛', 25, 1.3, 1.2), wind: PS('wind-pair', '단짝 금빛 토끼', '💛', 25, 1.3, 1.2),
  owl: PS('owl-pair', '단짝 금빛 부엉이', '💛', 25, 1.3, 1.2),
  octo: PS('octo-pair', '단짝 금빛 문어', '💛', 25, 1.3, 1.2),
  turtle: PS('turtle-pair', '단짝 금빛 거북', '💛', 25, 1.3, 1.2),
  raccoon: PS('raccoon-pair', '단짝 금빛 너구리', '💛', 25, 1.3, 1.2),
};
/** 다른 곳에서 더하는 색 (🎨 캐릭터 변형) */
export const EXTRA_SKINS: SkinDef[] = [];
export const skinById = (id: string) => [...Object.values(SKINS), ...Object.values(PATH_SKINS)].flat().concat(Object.values(PAIR_SKINS), EXTRA_SKINS).find((s) => s.id === id);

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
