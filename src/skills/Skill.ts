import type { Player } from '../players/Player';
import type { World } from '../core/World';

/** 스킬 = 데이터 + 실행 함수. execute가 false면 사용 실패 (쿨타임 소모 없음) */
/**
 * 🎯 꾹 눌러 조준할 때 보이는 모양 (스킬마다 다르다)
 * circle: 떨어지는 자리 원(radius) · shot: 날아가는 줄 + 터지는 원 · line: 일직선(width) · dash: 이동 화살표
 * cone: 앞쪽 부채꼴(arc = 반각) · wall: 가로 벽(width) · self: 내 주변 원 · ally: 가장 가까운 동료 표시
 * range: 최대 거리 (조준 표시가 이 안에서만 움직인다)
 */
export interface AimShape { kind: 'circle' | 'shot' | 'line' | 'dash' | 'cone' | 'wall' | 'self' | 'ally'; range: number; radius?: number; width?: number; arc?: number }

export interface SkillDef {
  /** 꾹 눌러 조준할 때의 모양 (없으면 작은 원) */
  aim?: AimShape;
  id: string;
  name: string;
  icon: string;
  cooldown: number;
  lock?: number; // 사용 후 경직 시간
  execute(p: Player, w: World): boolean;
  /** 누르고 있는 동안 계속 처리하는 방식(냉기 줄기·차징)이면: 매 프레임 호출. 발사·쿨타임은 스스로 처리 */
  hold?(p: Player, w: World, dt: number, held: boolean): void;
}

export interface SkillSlot { def: SkillDef; cd: number }

export const slot = (def: SkillDef): SkillSlot => ({ def, cd: 0 });
