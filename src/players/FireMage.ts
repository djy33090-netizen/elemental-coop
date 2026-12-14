import { CONFIG } from '../config';
import { Player } from './Player';
import { buildMage } from './models';
import { slot } from '../skills/Skill';
import { fireBolt, fireball, flameDash, meteor } from '../skills/fireSkills';

/** 🔥 불 마법사: 피해량 담당. 빠르고 약하다 */
export class FireMage extends Player {
  readonly kind = 'fire' as const;
  readonly displayName = '불 마법사';
  readonly element = 'fire' as const;
  readonly ultDef = meteor;
  readonly ultPerDamage = CONFIG.fire.ultPerDamage;

  constructor(index: number) {
    super(index, CONFIG.fire.hp, CONFIG.fire.speed, CONFIG.fire.color);
    this.slots = [slot(fireBolt), slot(fireball), slot(flameDash)];
    buildMage(this, {
      robe: 0xc0392b, robeDark: 0x8e2420, trim: 0xf2a03a, hat: 0x9a2a1a, hatBand: 0xffb040,
      skin: 0xf0c8a0, hair: 0xe8582a, orb: 0xff7a20, staff: 0x5a3a24,
    });
  }
}
