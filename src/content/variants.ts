import { CONFIG } from '../config';
import type { CharacterId } from './characters/types';
import type { Player } from '../players/Player';
import { EXTRA_SKINS, type SkinDef } from './cosmetics';

// 🎨 캐릭터 변형: 같은 동물·원소, 다른 패시브·색. 선택 화면의 🎨 칩으로 고른다 (지팡이 값 뒤에 '|v'로 실려 간다)
export interface VariantDef { name: string; icon: string; desc: string; skin: SkinDef; apply: (p: Player) => void }
const V = CONFIG.variants;
const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
const sk = (id: string, hue: number, sat: number, light: number): SkinDef => ({ id: `var-${id}`, name: '변형', icon: '🎨', hue, sat, light, price: 0 });

export const VARIANTS: Record<CharacterId, VariantDef> = {
  fire: { name: '잿불', icon: '🌋', desc: `화상 피해 +${pc(V.fire.burn)} (불씨 번짐 대신)`, skin: sk('fire', -20, 0.7, 0.75), apply: (p) => { p.mods.burnDmg *= V.fire.burn; } },
  ice: { name: '얼음 심장', icon: '💎', desc: `빙결 시간 +${pc(V.ice.freeze)} (서리 피부 대신)`, skin: sk('ice', 40, 1.2, 0.9), apply: (p) => { p.mods.freezeTime *= V.ice.freeze; } },
  warrior: { name: '가시 갑옷', icon: '🌵', desc: `받는 피해 늘 -${pc(V.warrior.armor)} (불굴 대신)`, skin: sk('warrior', 80, 0.8, 0.9), apply: (p) => { p.armor *= V.warrior.armor; } },
  nova: { name: '정전기', icon: '🔋', desc: `공격 속도 +${pc(V.nova.atk)} (과충전 대신)`, skin: sk('nova', -40, 1.3, 1.1), apply: (p) => { p.mods.attackSpeed *= V.nova.atk; } },
  terra: { name: '단단한 껍질', icon: '🥥', desc: `최대 체력 +${pc(V.terra.hp)} (뿌리 내리기 대신)`, skin: sk('terra', -60, 0.9, 0.85), apply: (p) => { p.maxHp = Math.round(p.maxHp * V.terra.hp); p.hp = p.maxHp; } },
  owl: { name: '밤눈', icon: '🌒', desc: `기본 화살 피해 +${pc(V.owl.basic)} (원소 깃 대신)`, skin: sk('owl', 220, 0.7, 0.7), apply: (p) => { p.mods.basic *= V.owl.basic; } },
  octo: { name: '심해', icon: '🌑', desc: `젖음 시간 ×${V.octo.wet} (촉촉함 대신)`, skin: sk('octo', 230, 0.8, 0.65), apply: () => {} },
  raccoon: { name: '날쌘 꼬리', icon: '💨', desc: `이동 속도 +${pc(V.raccoon.speed)} (약 올리기 대신)`, skin: sk('raccoon', 30, 0.9, 1.1), apply: (p) => { p.mods.speed *= V.raccoon.speed; } },
  turtle: { name: '고목 거북', icon: '🪵', desc: `최대 체력 +${pc(V.turtle.hp)} (느긋한 곁 대신)`, skin: sk('turtle', -30, 0.6, 0.8), apply: (p) => { p.maxHp = Math.round(p.maxHp * V.turtle.hp); p.hp = Math.min(p.maxHp, Math.round(p.hp * V.turtle.hp)); } },
  wind: { name: '회오리 발', icon: '🌀', desc: `이동 속도 +${pc(V.wind.speed)} (순풍 대신, 나만)`, skin: sk('wind', 150, 0.9, 1), apply: (p) => { p.mods.speed *= V.wind.speed; } },
};

EXTRA_SKINS.push(...Object.values(VARIANTS).map((v) => v.skin));

/** 지팡이 값 → [지팡이 id, 변형인가] */
export function parseStaff(s: string): [string, boolean] { const [a, v] = (s ?? '').split('|'); return [a ?? '', v === 'v']; }
