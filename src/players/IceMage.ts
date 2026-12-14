import { CONFIG } from '../config';
import { Player } from './Player';
import { buildMage } from './models';
import { slot } from '../skills/Skill';
import { frostStream, iceSpear, iceWall, blizzard } from '../skills/iceSkills';

/** ❄️ 얼음 마법사: 제어 담당. 느리고 단단하다 */
export class IceMage extends Player {
  readonly kind = 'ice' as const;
  readonly displayName = '얼음 마법사';
  readonly element = 'ice' as const;
  readonly ultDef = blizzard;
  readonly ultPerDamage = CONFIG.ice.ultPerDamage;

  constructor(index: number) {
    super(index, CONFIG.ice.hp, CONFIG.ice.speed, CONFIG.ice.color);
    this.slots = [slot(frostStream), slot(iceSpear), slot(iceWall)];
    buildMage(this, {
      robe: 0x2e6fd0, robeDark: 0x1f4f9a, trim: 0xe8f4ff, hat: 0x1f4a8a, hatBand: 0x8ae8ff,
      skin: 0xe8c8a8, hair: 0xe8eef4, beard: 0xf4f8fc, orb: 0x8ae8ff, staff: 0xc8d8e8,
    });
  }
}
