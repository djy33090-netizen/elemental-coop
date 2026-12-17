import { luca } from './luca';
import { ciel } from './ciel';
import { warrior } from './warrior';
import { nova } from './nova';
import { terra } from './terra';
import { sylph } from './sylph';
import { owl } from './owl';
import { octo } from './octo';
import { turtle } from './turtle';
import { raccoon } from './raccoon';
import { Hero } from '../../players/Hero';
import type { CharacterDef, CharacterId } from './types';

export type { CharacterDef, CharacterId, Ability } from './types';

/** 선택 화면에 나오는 순서 */
export const CHARACTERS: CharacterDef[] = [luca, ciel, warrior, nova, terra, sylph, owl, octo, turtle, raccoon];

export const characterById = (id: string) => CHARACTERS.find((c) => c.id === id);
export const charDef = (id: CharacterId) => characterById(id)!;

/** 캐릭터 만들기: 고유 클래스가 있으면 그것으로, 없으면 데이터로 */
export const createPlayer = (id: CharacterId, index: number) => {
  const d = charDef(id);
  return d.create ? d.create(index) : new Hero(index, d);
};
