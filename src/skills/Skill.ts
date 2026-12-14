import type { Player } from '../players/Player';
import type { World } from '../core/World';

/** 스킬 = 데이터 + 실행 함수. execute가 false면 사용 실패 (쿨타임 소모 없음) */
export interface SkillDef {
  id: string;
  name: string;
  icon: string;
  cooldown: number;
  lock?: number; // 사용 후 경직 시간
  execute(p: Player, w: World): boolean;
}

export interface SkillSlot { def: SkillDef; cd: number }

export const slot = (def: SkillDef): SkillSlot => ({ def, cd: 0 });
