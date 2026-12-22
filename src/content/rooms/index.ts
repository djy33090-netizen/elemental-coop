import type { RoomTemplate, TemplateRoomType } from './types';
import { START_ROOMS } from './start';
import { COMBAT_ROOMS } from './combat';
import { PUZZLE_ROOMS } from './puzzle';
import { TREASURE_ROOMS } from './treasure';
import { BOSS_ROOMS } from './boss';
import { SHAPE_ROOMS } from './shapes';
import { SHAPE_ROOMS_2 } from './shapes2';
import { REGION_ROOMS } from './regionRooms';

export type { RoomTemplate, RoomBuilder, SizeClass, Side, Zone } from './types';

/** 모든 방 템플릿. 새 방은 파일을 만들고 여기에 더하면 된다 */
export const ROOM_TEMPLATES: RoomTemplate[] = [...START_ROOMS, ...COMBAT_ROOMS, ...PUZZLE_ROOMS, ...TREASURE_ROOMS, ...BOSS_ROOMS, ...SHAPE_ROOMS, ...SHAPE_ROOMS_2, ...REGION_ROOMS];

export const templatesFor = (type: TemplateRoomType) => ROOM_TEMPLATES.filter((t) => t.type === type);
export const templateById = (id: string) => ROOM_TEMPLATES.find((t) => t.id === id);
