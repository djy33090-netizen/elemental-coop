import { Player } from './Player';
import { buildAnimal } from './models';
import type { CharacterDef } from '../content/characters/types';

/** 데이터만으로 만드는 캐릭터 (동물 마법사 모양). 고유 동작이 필요하면 def.create로 따로 만든다 */
export class Hero extends Player {
  constructor(index: number, def: CharacterDef) {
    super(index, def);
    if (def.look) buildAnimal(this, def.look);
  }
}
