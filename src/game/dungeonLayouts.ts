import { BossArchetypeId, EnemyKind } from './models';
import { AltarStyle, FurnitureKind } from './props';

export const DUNGEON_HALF = 56;
const GRID_N = 44;
const CELL_M = 2.5; // 44 * 2.5 = 110m -> [-55 .. +55] inside DUNGEON_HALF = 56
const GRID_ORIGIN = -GRID_N * CELL_M * 0.5; // -55

export type BossTier = 'lesser' | 'standard' | 'dread';

export interface WallRectSpec {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface WalkableRectSpec {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
}

export interface WallTorchSpec {
  x: number;
  z: number;
  rotY: number;
  lx: number;
  lz: number;
}

export interface ArchwaySpec {
  x: number;
  z: number;
  axis: 'x' | 'z';
  openingWidth: number;
  thickness?: number;
}

export interface EnemySpawnSpec {
  tribalBoss?: "goblin"|"orc";
  forestHealth?: number;
  x: number;
  z: number;
  kind: EnemyKind;
  elite?: boolean;
  boss?: boolean;
  miniBoss?: boolean;
  bossArchetype?: BossArchetypeId;
  bossTier?: BossTier;
  bossTitle?: string;
  linkedChestId?: number;
}

export interface ChestSpawnSpec {
  id: number;
  x: number;
  z: number;
  rotY: number;
}

export interface AltarSpawnSpec {
  id: number;
  x: number;
  z: number;
  rotY: number;
  style: AltarStyle;
  name: string;
}

export interface PropSpawnSpec {
  x: number;
  z: number;
  rotY: number;
  scale?: number;
}

export interface TableSpawnSpec extends PropSpawnSpec {
  broken: boolean;
}

export interface FurnitureSpawnSpec extends PropSpawnSpec {
  kind: FurnitureKind;
}

export interface CobwebSpawnSpec {
  x: number;
  z: number;
  rotY: number;
  width: number;
  height: number;
  kind?: 'web' | 'moss' | 'flora';
  variant?: number;
  inwardX?: number;
  inwardZ?: number;
  mode?: 'wall_corner' | 'pillar' | 'arch';
}

export interface DungeonBlueprint {
  id: string;
  walls: WallRectSpec[];
  walkableRects: WalkableRectSpec[];
  torches: WallTorchSpec[];
  archways: ArchwaySpec[];
  pillars: [number, number][];
  barrels: [number, number][];
  runes: { x: number; z: number; size: number; color: number }[];
  chests: ChestSpawnSpec[];
  altars: AltarSpawnSpec[];
  tables: TableSpawnSpec[];
  furniture: FurnitureSpawnSpec[];
  rubble: PropSpawnSpec[];
  planks: PropSpawnSpec[];
  cobwebs: CobwebSpawnSpec[];
  playerSpawn: [number, number];
  portalPos: [number, number];
  spawns: EnemySpawnSpec[];
}

type RoomRole = 'spawn' | 'boss' | 'hub' | 'chamber' | 'miniboss';

interface RawRoom {
  id: string;
  role: 'spawn' | 'boss' | 'hub' | 'chamber';
  c1: number;
  r1: number;
  c2: number;
  r2: number;
}

interface RawCorridor {
  c1: number;
  r1: number;
  c2: number;
  r2: number;
}

interface FloorPlanDef {
  id: string;
  rooms: RawRoom[];
  corridors: RawCorridor[];
}

interface WorldRoom {
  id: string;
  role: RoomRole;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
}

function createRng(seed: number): () => number {
  let s = (seed | 0) ^ 0x6d2b79f5;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BOSS_ARCHETYPES: BossArchetypeId[] = [
  'bone_reaper',
  'ash_inquisitor',
  'plague_colossus',
  'iron_tyrant',
  'blood_archdemon',
];

const BOSS_TITLES: Record<BossArchetypeId, { main: string[]; mini: string[] }> = {
  bone_reaper: {
    main: ['Малгарот Жнец Костей', 'Архилич Некрополя'],
    mini: ['Жнец Склепа', 'Страж Оссуария'],
  },
  ash_inquisitor: {
    main: ['Азгатор Пепельный Инквизитор', 'Верховный Палач Пепла'],
    mini: ['Инквизитор Углей', 'Опалённый Надзиратель'],
  },
  plague_colossus: {
    main: ['Мордрек Чумной Колосс', 'Пожиратель Скверны'],
    mini: ['Гниющий Страж', 'Чумной Воевода'],
  },
  iron_tyrant: {
    main: ['Вельзевул Железный Тиран', 'Король Ржавого Бастиона'],
    mini: ['Капитан Лазутчиков', 'Стальной Паладин Тьмы'],
  },
  blood_archdemon: {
    main: ['Архидемон Тёмного Предела', 'Владыка Алой Бездны'],
    mini: ['Князь Пекла', 'Кровавый Хранитель'],
  },
};

// 10 Distinct Floor Plans (01..10) modeled after the dungeon architecture diagrams
const FLOOR_PLANS: FloorPlanDef[] = [
  // Plan 01: Classic loop around large central hub, top-right Boss Portal
  {
    id: 'plan_01',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 34, c2: 8, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 13, r1: 34, c2: 21, r2: 41 },
      { id: 'bot_right', role: 'chamber', c1: 26, r1: 31, c2: 35, r2: 39 },
      { id: 'mid_left', role: 'chamber', c1: 2, r1: 23, c2: 8, r2: 30 },
      { id: 'top_left', role: 'chamber', c1: 3, r1: 6, c2: 12, r2: 14 },
      { id: 'top_mid', role: 'chamber', c1: 16, r1: 7, c2: 22, r2: 13 },
      { id: 'boss', role: 'boss', c1: 29, r1: 3, c2: 40, r2: 12 },
      { id: 'hub', role: 'hub', c1: 13, r1: 17, c2: 26, r2: 29 },
      { id: 'mid_right', role: 'chamber', c1: 31, r1: 22, c2: 38, r2: 28 },
    ],
    corridors: [
      { c1: 8, r1: 36, c2: 13, r2: 38 },
      { c1: 21, r1: 35, c2: 26, r2: 37 },
      { c1: 4, r1: 30, c2: 6, r2: 34 },
      { c1: 5, r1: 14, c2: 7, r2: 23 },
      { c1: 12, r1: 9, c2: 16, r2: 11 },
      { c1: 22, r1: 8, c2: 29, r2: 10 },
      { c1: 8, r1: 25, c2: 13, r2: 27 },
      { c1: 18, r1: 13, c2: 20, r2: 17 },
      { c1: 16, r1: 29, c2: 18, r2: 34 },
      { c1: 26, r1: 24, c2: 31, r2: 26 },
      { c1: 26, r1: 19, c2: 34, r2: 21 },
      { c1: 32, r1: 12, c2: 34, r2: 21 },
    ],
  },

  // Plan 02: East wing vertical ascent to top-right Boss, twin south loops
  {
    id: 'plan_02',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 33, c2: 9, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 14, r1: 32, c2: 24, r2: 41 },
      { id: 'bot_right', role: 'chamber', c1: 29, r1: 35, c2: 36, r2: 41 },
      { id: 'mid_left', role: 'chamber', c1: 3, r1: 19, c2: 10, r2: 29 },
      { id: 'hub', role: 'hub', c1: 14, r1: 17, c2: 25, r2: 28 },
      { id: 'mid_right', role: 'chamber', c1: 29, r1: 22, c2: 38, r2: 31 },
      { id: 'top_left', role: 'chamber', c1: 7, r1: 5, c2: 19, r2: 13 },
      { id: 'top_mid', role: 'chamber', c1: 22, r1: 7, c2: 28, r2: 13 },
      { id: 'boss', role: 'boss', c1: 30, r1: 5, c2: 41, r2: 14 },
    ],
    corridors: [
      { c1: 9, r1: 35, c2: 14, r2: 37 },
      { c1: 24, r1: 37, c2: 29, r2: 39 },
      { c1: 5, r1: 29, c2: 7, r2: 33 },
      { c1: 10, r1: 22, c2: 14, r2: 24 },
      { c1: 18, r1: 28, c2: 20, r2: 32 },
      { c1: 25, r1: 24, c2: 29, r2: 26 },
      { c1: 32, r1: 31, c2: 34, r2: 35 },
      { c1: 7, r1: 13, c2: 9, r2: 19 },
      { c1: 16, r1: 13, c2: 18, r2: 17 },
      { c1: 19, r1: 9, c2: 22, r2: 11 },
      { c1: 33, r1: 14, c2: 35, r2: 22 },
    ],
  },

  // Plan 03: Wide eastern hall + far-right bastion + T-corridor to elevated Boss
  {
    id: 'plan_03',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 33, c2: 9, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 13, r1: 33, c2: 21, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 25, r1: 33, c2: 33, r2: 40 },
      { id: 'mid_left', role: 'chamber', c1: 3, r1: 21, c2: 10, r2: 28 },
      { id: 'top_left', role: 'chamber', c1: 5, r1: 6, c2: 17, r2: 15 },
      { id: 'top_mid', role: 'chamber', c1: 20, r1: 8, c2: 26, r2: 14 },
      { id: 'hub', role: 'hub', c1: 16, r1: 18, c2: 30, r2: 29 },
      { id: 'far_right', role: 'chamber', c1: 34, r1: 20, c2: 41, r2: 32 },
      { id: 'boss', role: 'boss', c1: 27, r1: 1, c2: 38, r2: 8 },
    ],
    corridors: [
      { c1: 9, r1: 36, c2: 13, r2: 38 },
      { c1: 21, r1: 36, c2: 25, r2: 38 },
      { c1: 5, r1: 28, c2: 7, r2: 33 },
      { c1: 6, r1: 15, c2: 8, r2: 21 },
      { c1: 17, r1: 10, c2: 20, r2: 12 },
      { c1: 10, r1: 23, c2: 16, r2: 25 },
      { c1: 27, r1: 29, c2: 29, r2: 33 },
      { c1: 30, r1: 24, c2: 34, r2: 26 },
      { c1: 26, r1: 10, c2: 32, r2: 12 },
      { c1: 30, r1: 8, c2: 32, r2: 18 },
    ],
  },

  // Plan 04: Tall eastern sanctum connected both to Boss and bottom-right L-passage
  {
    id: 'plan_04',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 32, c2: 9, r2: 40 },
      { id: 'bot_mid', role: 'chamber', c1: 13, r1: 33, c2: 21, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 24, r1: 34, c2: 30, r2: 40 },
      { id: 'mid_left', role: 'chamber', c1: 5, r1: 19, c2: 13, r2: 28 },
      { id: 'hub', role: 'hub', c1: 17, r1: 20, c2: 29, r2: 30 },
      { id: 'mid_right', role: 'chamber', c1: 32, r1: 21, c2: 40, r2: 34 },
      { id: 'top_left', role: 'chamber', c1: 7, r1: 6, c2: 19, r2: 15 },
      { id: 'top_mid', role: 'chamber', c1: 22, r1: 8, c2: 28, r2: 14 },
      { id: 'boss', role: 'boss', c1: 31, r1: 4, c2: 41, r2: 14 },
    ],
    corridors: [
      { c1: 9, r1: 35, c2: 13, r2: 37 },
      { c1: 21, r1: 36, c2: 24, r2: 38 },
      { c1: 6, r1: 28, c2: 8, r2: 32 },
      { c1: 13, r1: 23, c2: 17, r2: 25 },
      { c1: 18, r1: 30, c2: 20, r2: 33 },
      { c1: 29, r1: 24, c2: 32, r2: 26 },
      { c1: 30, r1: 35, c2: 36, r2: 37 },
      { c1: 34, r1: 34, c2: 36, r2: 37 },
      { c1: 9, r1: 15, c2: 11, r2: 19 },
      { c1: 17, r1: 15, c2: 19, r2: 20 },
      { c1: 19, r1: 10, c2: 22, r2: 12 },
      { c1: 28, r1: 10, c2: 31, r2: 12 },
      { c1: 35, r1: 14, c2: 37, r2: 21 },
    ],
  },

  // Plan 05: Western alcoves flanking big central hub, north-central hall into Boss
  {
    id: 'plan_05',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 5, r1: 31, c2: 16, r2: 40 },
      { id: 'bot_mid', role: 'chamber', c1: 19, r1: 31, c2: 29, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 33, r1: 30, c2: 41, r2: 38 },
      { id: 'mid_left', role: 'chamber', c1: 1, r1: 21, c2: 9, r2: 28 },
      { id: 'mid_up_left', role: 'chamber', c1: 5, r1: 12, c2: 12, r2: 18 },
      { id: 'hub', role: 'hub', c1: 15, r1: 16, c2: 27, r2: 28 },
      { id: 'mid_right', role: 'chamber', c1: 32, r1: 20, c2: 40, r2: 27 },
      { id: 'top_left', role: 'chamber', c1: 10, r1: 3, c2: 23, r2: 12 },
      { id: 'boss', role: 'boss', c1: 29, r1: 4, c2: 41, r2: 13 },
    ],
    corridors: [
      { c1: 16, r1: 34, c2: 19, r2: 36 },
      { c1: 29, r1: 33, c2: 33, r2: 35 },
      { c1: 6, r1: 18, c2: 8, r2: 21 },
      { c1: 9, r1: 23, c2: 15, r2: 25 },
      { c1: 12, r1: 16, c2: 15, r2: 18 },
      { c1: 14, r1: 28, c2: 16, r2: 31 },
      { c1: 21, r1: 28, c2: 23, r2: 31 },
      { c1: 27, r1: 22, c2: 32, r2: 24 },
      { c1: 35, r1: 27, c2: 37, r2: 30 },
      { c1: 18, r1: 12, c2: 20, r2: 16 },
      { c1: 23, r1: 7, c2: 29, r2: 9 },
    ],
  },

  // Plan 06: Boss Portal at TOP-LEFT! Ring around central hub + eastern loop
  {
    id: 'plan_06',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 3, r1: 33, c2: 10, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 15, r1: 34, c2: 23, r2: 41 },
      { id: 'bot_right', role: 'chamber', c1: 27, r1: 31, c2: 37, r2: 41 },
      { id: 'mid_left', role: 'chamber', c1: 4, r1: 19, c2: 11, r2: 29 },
      { id: 'hub', role: 'hub', c1: 15, r1: 17, c2: 28, r2: 29 },
      { id: 'mid_right', role: 'chamber', c1: 32, r1: 19, c2: 40, r2: 27 },
      { id: 'boss', role: 'boss', c1: 6, r1: 4, c2: 17, r2: 13 },
      { id: 'top_mid', role: 'chamber', c1: 20, r1: 7, c2: 26, r2: 13 },
      { id: 'top_right', role: 'chamber', c1: 30, r1: 5, c2: 39, r2: 14 },
    ],
    corridors: [
      { c1: 10, r1: 36, c2: 15, r2: 38 },
      { c1: 23, r1: 35, c2: 27, r2: 37 },
      { c1: 6, r1: 29, c2: 8, r2: 33 },
      { c1: 11, r1: 23, c2: 15, r2: 25 },
      { c1: 18, r1: 29, c2: 20, r2: 34 },
      { c1: 28, r1: 22, c2: 32, r2: 24 },
      { c1: 33, r1: 27, c2: 35, r2: 31 },
      { c1: 17, r1: 9, c2: 20, r2: 11 },
      { c1: 21, r1: 13, c2: 23, r2: 17 },
      { c1: 26, r1: 9, c2: 30, r2: 11 },
      { c1: 34, r1: 14, c2: 36, r2: 19 },
    ],
  },

  // Plan 07: Massive south-east chamber + wide central hall + dual upper routes to Boss
  {
    id: 'plan_07',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 33, c2: 10, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 13, r1: 34, c2: 19, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 23, r1: 30, c2: 39, r2: 41 },
      { id: 'mid_left', role: 'chamber', c1: 5, r1: 20, c2: 14, r2: 29 },
      { id: 'hub', role: 'hub', c1: 18, r1: 16, c2: 31, r2: 25 },
      { id: 'mid_right', role: 'chamber', c1: 34, r1: 16, c2: 41, r2: 26 },
      { id: 'top_left', role: 'chamber', c1: 5, r1: 5, c2: 16, r2: 13 },
      { id: 'top_mid', role: 'chamber', c1: 19, r1: 7, c2: 25, r2: 13 },
      { id: 'boss', role: 'boss', c1: 27, r1: 3, c2: 38, r2: 12 },
    ],
    corridors: [
      { c1: 10, r1: 36, c2: 13, r2: 38 },
      { c1: 19, r1: 35, c2: 23, r2: 37 },
      { c1: 6, r1: 29, c2: 8, r2: 33 },
      { c1: 14, r1: 21, c2: 18, r2: 23 },
      { c1: 25, r1: 25, c2: 27, r2: 30 },
      { c1: 31, r1: 19, c2: 34, r2: 21 },
      { c1: 36, r1: 26, c2: 38, r2: 30 },
      { c1: 16, r1: 9, c2: 19, r2: 11 },
      { c1: 20, r1: 13, c2: 22, r2: 16 },
      { c1: 25, r1: 8, c2: 27, r2: 10 },
      { c1: 29, r1: 12, c2: 31, r2: 16 },
    ],
  },

  // Plan 08: Boss Portal at TOP-LEFT! Long west shaft + huge east arena + upper mini-chambers
  {
    id: 'plan_08',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 33, c2: 10, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 14, r1: 32, c2: 21, r2: 39 },
      { id: 'bot_right', role: 'chamber', c1: 25, r1: 31, c2: 35, r2: 41 },
      { id: 'mid_low', role: 'chamber', c1: 14, r1: 23, c2: 21, r2: 29 },
      { id: 'mid_left', role: 'chamber', c1: 2, r1: 15, c2: 10, r2: 22 },
      { id: 'hub_left', role: 'chamber', c1: 12, r1: 13, c2: 22, r2: 21 },
      { id: 'hub_east', role: 'hub', c1: 25, r1: 14, c2: 39, r2: 28 },
      { id: 'boss', role: 'boss', c1: 7, r1: 3, c2: 18, r2: 11 },
      { id: 'top_mid', role: 'chamber', c1: 21, r1: 4, c2: 26, r2: 9 },
      { id: 'top_right', role: 'chamber', c1: 29, r1: 4, c2: 35, r2: 9 },
    ],
    corridors: [
      { c1: 10, r1: 35, c2: 14, r2: 37 },
      { c1: 21, r1: 35, c2: 25, r2: 37 },
      { c1: 16, r1: 29, c2: 18, r2: 32 },
      { c1: 4, r1: 22, c2: 6, r2: 33 },
      { c1: 10, r1: 17, c2: 12, r2: 19 },
      { c1: 16, r1: 21, c2: 18, r2: 23 },
      { c1: 22, r1: 16, c2: 25, r2: 18 },
      { c1: 29, r1: 28, c2: 31, r2: 31 },
      { c1: 18, r1: 5, c2: 21, r2: 7 },
      { c1: 26, r1: 5, c2: 29, r2: 7 },
      { c1: 31, r1: 9, c2: 33, r2: 14 },
    ],
  },

  // Plan 09: Large northwest & southeast bastions + twin eastern corridors into central hub
  {
    id: 'plan_09',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 2, r1: 33, c2: 9, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 13, r1: 35, c2: 19, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 22, r1: 30, c2: 36, r2: 41 },
      { id: 'mid_left', role: 'chamber', c1: 4, r1: 21, c2: 11, r2: 29 },
      { id: 'top_left', role: 'chamber', c1: 5, r1: 5, c2: 17, r2: 16 },
      { id: 'top_mid', role: 'chamber', c1: 20, r1: 6, c2: 28, r2: 12 },
      { id: 'hub', role: 'hub', c1: 22, r1: 16, c2: 31, r2: 25 },
      { id: 'boss', role: 'boss', c1: 32, r1: 5, c2: 42, r2: 14 },
    ],
    corridors: [
      { c1: 9, r1: 36, c2: 13, r2: 38 },
      { c1: 19, r1: 36, c2: 22, r2: 38 },
      { c1: 5, r1: 29, c2: 7, r2: 33 },
      { c1: 7, r1: 16, c2: 9, r2: 21 },
      { c1: 17, r1: 8, c2: 20, r2: 10 },
      { c1: 24, r1: 12, c2: 26, r2: 16 },
      { c1: 23, r1: 25, c2: 25, r2: 30 },
      { c1: 31, r1: 19, c2: 35, r2: 21 },
      { c1: 33, r1: 21, c2: 35, r2: 30 },
      { c1: 28, r1: 8, c2: 32, r2: 10 },
    ],
  },

  // Plan 10: Symmetrical cross hub + crooked northern passage into top-right Boss
  {
    id: 'plan_10',
    rooms: [
      { id: 'spawn', role: 'spawn', c1: 3, r1: 33, c2: 11, r2: 41 },
      { id: 'bot_mid', role: 'chamber', c1: 14, r1: 32, c2: 24, r2: 40 },
      { id: 'bot_right', role: 'chamber', c1: 28, r1: 34, c2: 38, r2: 40 },
      { id: 'mid_left', role: 'chamber', c1: 2, r1: 20, c2: 11, r2: 29 },
      { id: 'hub', role: 'hub', c1: 16, r1: 16, c2: 28, r2: 28 },
      { id: 'mid_right', role: 'chamber', c1: 32, r1: 21, c2: 40, r2: 28 },
      { id: 'top_left', role: 'chamber', c1: 8, r1: 6, c2: 14, r2: 12 },
      { id: 'top_mid', role: 'chamber', c1: 16, r1: 7, c2: 21, r2: 12 },
      { id: 'boss', role: 'boss', c1: 30, r1: 4, c2: 41, r2: 13 },
    ],
    corridors: [
      { c1: 11, r1: 35, c2: 14, r2: 37 },
      { c1: 24, r1: 36, c2: 28, r2: 38 },
      { c1: 5, r1: 29, c2: 7, r2: 33 },
      { c1: 11, r1: 23, c2: 16, r2: 25 },
      { c1: 18, r1: 28, c2: 20, r2: 32 },
      { c1: 28, r1: 23, c2: 32, r2: 25 },
      { c1: 34, r1: 28, c2: 36, r2: 34 },
      { c1: 8, r1: 12, c2: 10, r2: 20 },
      { c1: 14, r1: 8, c2: 16, r2: 10 },
      { c1: 17, r1: 12, c2: 19, r2: 16 },
      { c1: 24, r1: 8, c2: 26, r2: 16 },
      { c1: 24, r1: 8, c2: 30, r2: 10 },
    ],
  },
  // A deliberately unused slot for the hand-authored village cellar (plan 11).
  { id: 'ravenwood_cellar', rooms: [], corridors: [] },
  {
    id: 'ravenwood_catacombs_upper',
    rooms: [
      {id:'spawn',role:'spawn',c1:18,r1:34,c2:26,r2:41},
      {id:'west_crypts',role:'chamber',c1:5,r1:25,c2:13,r2:35},
      {id:'east_crypts',role:'chamber',c1:31,r1:26,c2:39,r2:35},
      {id:'hub',role:'hub',c1:16,r1:19,c2:28,r2:29},
      {id:'ossuary',role:'chamber',c1:5,r1:9,c2:13,r2:18},
      {id:'boss',role:'boss',c1:17,r1:4,c2:29,r2:14},
    ],
    corridors: [
      {c1:21,r1:29,c2:24,r2:34},{c1:13,r1:26,c2:16,r2:28},
      {c1:28,r1:26,c2:31,r2:28},{c1:8,r1:18,c2:10,r2:25},
      {c1:13,r1:12,c2:17,r2:14},{c1:21,r1:14,c2:24,r2:19},
    ],
  },
  {
    id: 'ravenwood_catacombs_lower',
    rooms: [
      {id:'spawn',role:'spawn',c1:4,r1:34,c2:12,r2:41},
      {id:'tombs',role:'chamber',c1:17,r1:31,c2:27,r2:40},
      {id:'east_vault',role:'chamber',c1:32,r1:23,c2:40,r2:36},
      {id:'hub',role:'hub',c1:15,r1:15,c2:27,r2:25},
      {id:'west_vault',role:'chamber',c1:4,r1:13,c2:11,r2:24},
      {id:'north_crypts',role:'chamber',c1:14,r1:3,c2:23,r2:10},
      {id:'boss',role:'boss',c1:29,r1:4,c2:41,r2:16},
    ],
    corridors: [
      {c1:12,r1:35,c2:17,r2:38},{c1:27,r1:32,c2:32,r2:35},
      {c1:20,r1:25,c2:23,r2:31},{c1:11,r1:18,c2:15,r2:21},
      {c1:18,r1:10,c2:21,r2:15},{c1:23,r1:7,c2:29,r2:10},
      {c1:35,r1:16,c2:38,r2:23},
    ],
  },
];

function gridToWorld(idx: number): number {
  return GRID_ORIGIN + idx * CELL_M;
}

export function getFloorBlueprint(floorNum: number): DungeonBlueprint {
  if(floorNum===11)return {
    id:'ravenwood_cellar',
    walkableRects:[{x1:-8,z1:-10,x2:8,z2:10}],
    walls:[{x:0,z:-10.65,w:17.3,d:1.3},{x:0,z:10.65,w:17.3,d:1.3},
      {x:-8.65,z:0,w:1.3,d:20},{x:8.65,z:0,w:1.3,d:20}],
    torches:[{x:-7.9,z:-4,rotY:Math.PI/2,lx:-7.1,lz:-4},
      {x:7.9,z:5,rotY:-Math.PI/2,lx:7.1,lz:5}],
    archways:[],pillars:[],barrels:[[-6,-6],[-5.2,-4],[6,-5],[6,-1],[-5,7]],
    runes:[],chests:[],altars:[],
    tables:[{x:-4,z:2,rotY:Math.PI/2,broken:false}],
    furniture:[{x:6.4,z:3,rotY:Math.PI/2,kind:'shelf'},
      {x:-6,z:-1,rotY:Math.PI/2,kind:'bench'},{x:5,z:7,rotY:0,kind:'rack'}],
    rubble:[{x:-2,z:-8.5,rotY:.4,scale:.6},{x:2,z:-8.6,rotY:1.3,scale:.7}],
    planks:[],cobwebs:[],playerSpawn:[0,3.8],portalPos:[0,-8],
    spawns:[],
  };

  const rand = createRng(floorNum * 9973 + 42197);
  const randRange = (min: number, max: number) => min + rand() * (max - min);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];

  const planIdx = floorNum===12||floorNum===13 ? floorNum-1 : ((floorNum-1)%10+10)%10;
  const plan = FLOOR_PLANS[planIdx];

  // Build 44x44 occupancy grid: 0 = abyss void, 1 = walkable floor, 2 = solid perimeter wall
  const grid: number[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(0));
  const fillRect = (c1: number, r1: number, c2: number, r2: number, val: number) => {
    const sc = Math.max(1, c1);
    const ec = Math.min(GRID_N - 1, c2);
    const sr = Math.max(1, r1);
    const er = Math.min(GRID_N - 1, r2);
    for (let r = sr; r < er; r++) {
      for (let c = sc; c < ec; c++) {
        grid[r][c] = val;
      }
    }
  };

  for (const rm of plan.rooms) {
    fillRect(rm.c1, rm.r1, rm.c2, rm.r2, 1);
  }
  for (const co of plan.corridors) {
    fillRect(co.c1, co.r1, co.c2, co.r2, 1);
  }

  // Ring every walkable tile with 1-cell (2.5m) solid stone border walls (8-way adjacency seals all corners)
  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      if (grid[r][c] !== 0) continue;
      let touchesFloor = false;
      for (let dr = -1; dr <= 1 && !touchesFloor; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < GRID_N && nc >= 0 && nc < GRID_N && grid[nr][nc] === 1) {
            touchesFloor = true;
            break;
          }
        }
      }
      if (touchesFloor) {
        grid[r][c] = 2;
      }
    }
  }

  // Greedy merge walkable cells (1) into non-overlapping floor rectangles
  const walkableRects: WalkableRectSpec[] = [];
  const floorSeen: boolean[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(false));
  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      if (grid[r][c] !== 1 || floorSeen[r][c]) continue;
      let cEnd = c + 1;
      while (cEnd < GRID_N && grid[r][cEnd] === 1 && !floorSeen[r][cEnd]) cEnd++;
      let rEnd = r + 1;
      outer: while (rEnd < GRID_N) {
        for (let cc = c; cc < cEnd; cc++) {
          if (grid[rEnd][cc] !== 1 || floorSeen[rEnd][cc]) break outer;
        }
        rEnd++;
      }
      for (let rr = r; rr < rEnd; rr++) {
        for (let cc = c; cc < cEnd; cc++) {
          floorSeen[rr][cc] = true;
        }
      }
      walkableRects.push({
        x1: gridToWorld(c),
        z1: gridToWorld(r),
        x2: gridToWorld(cEnd),
        z2: gridToWorld(rEnd),
      });
    }
  }

  // Greedy merge wall cells (2) capped at max 5 cells (12.5m) so occlusion fading stays localized
  const walls: WallRectSpec[] = [];
  const wallSeen: boolean[][] = Array.from({ length: GRID_N }, () => Array(GRID_N).fill(false));
  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      if (grid[r][c] !== 2 || wallSeen[r][c]) continue;
      let cEnd = c + 1;
      while (cEnd < GRID_N && cEnd - c < 5 && grid[r][cEnd] === 2 && !wallSeen[r][cEnd]) {
        cEnd++;
      }
      let rEnd = r + 1;
      // Only merge vertically if width is 1 or uniform narrow block, capped at 5 cells
      outerW: while (rEnd < GRID_N && rEnd - r < 5) {
        for (let cc = c; cc < cEnd; cc++) {
          if (grid[rEnd][cc] !== 2 || wallSeen[rEnd][cc]) break outerW;
        }
        rEnd++;
      }
      for (let rr = r; rr < rEnd; rr++) {
        for (let cc = c; cc < cEnd; cc++) {
          wallSeen[rr][cc] = true;
        }
      }
      const x1 = gridToWorld(c);
      const x2 = gridToWorld(cEnd);
      const z1 = gridToWorld(r);
      const z2 = gridToWorld(rEnd);
      walls.push({
        x: (x1 + x2) * 0.5,
        z: (z1 + z2) * 0.5,
        w: x2 - x1,
        d: z2 - z1,
      });
    }
  }

  // Convert rooms to world coords
  const rooms: WorldRoom[] = plan.rooms.map((rm) => {
    const xMin = gridToWorld(rm.c1);
    const xMax = gridToWorld(rm.c2);
    const zMin = gridToWorld(rm.r1);
    const zMax = gridToWorld(rm.r2);
    return {
      id: rm.id,
      role: rm.role,
      xMin,
      xMax,
      zMin,
      zMax,
      cx: (xMin + xMax) * 0.5,
      cz: (zMin + zMax) * 0.5,
      w: xMax - xMin,
      d: zMax - zMin,
    };
  });

  // Place decorative passable Gothic Archways at corridor entrances
  const archways: ArchwaySpec[] = [];
  const tryPlaceArchway = (x: number, z: number, axis: 'x' | 'z') => {
    for (const a of archways) {
      if (Math.hypot(a.x - x, a.z - z) < 7.5) return;
    }
    archways.push({ x, z, axis, openingWidth: 4.8, thickness: 2.2 });
  };

  for (const co of plan.corridors) {
    const cw = co.c2 - co.c1;
    const ch = co.r2 - co.r1;
    if (cw >= ch && cw >= 2) {
      // Horizontal E-W corridor (2 cells tall): place archway near midpoint or entrance
      const midC = (co.c1 + co.c2) * 0.5;
      const midR = (co.r1 + co.r2) * 0.5;
      tryPlaceArchway(gridToWorld(midC), gridToWorld(midR), 'z');
    } else if (ch > cw && ch >= 2) {
      // Vertical N-S corridor (2 cells wide)
      const midC = (co.c1 + co.c2) * 0.5;
      const midR = (co.r1 + co.r2) * 0.5;
      tryPlaceArchway(gridToWorld(midC), gridToWorld(midR), 'x');
    }
  }

  // Place flickering wall-mounted iron torch sconces ONLY on wall faces bordering walkable rooms/corridors
  const torches: WallTorchSpec[] = [];
  const nearArchway = (wx: number, wz: number): boolean => {
    for (let i = 0; i < archways.length; i++) {
      if (Math.hypot(archways[i].x - wx, archways[i].z - wz) < 4.2) return true;
    }
    return false;
  };
  const addTorchIfSpaced = (x: number, z: number, rotY: number, lx: number, lz: number) => {
    if (nearArchway(x, z)) return;
    for (let i = 0; i < torches.length; i++) {
      if (Math.hypot(torches[i].x - x, torches[i].z - z) < 8.5) return;
    }
    torches.push({ x, z, rotY, lx, lz });
  };

  for (let r = 0; r < GRID_N; r++) {
    for (let c = 0; c < GRID_N; c++) {
      if (grid[r][c] !== 2) continue;
      const cx = gridToWorld(c + 0.5);
      const cz = gridToWorld(r + 0.5);
      // North wall bordering walkable room to its South (+Z)
      if (r + 1 < GRID_N && grid[r + 1][c] === 1 && c % 4 === 1) {
        const faceZ = gridToWorld(r + 1);
        addTorchIfSpaced(cx, faceZ, 0, cx, faceZ + 0.78);
      }
      // South wall bordering walkable room to its North (-Z)
      if (r - 1 >= 0 && grid[r - 1][c] === 1 && c % 4 === 3) {
        const faceZ = gridToWorld(r);
        addTorchIfSpaced(cx, faceZ, Math.PI, cx, faceZ - 0.78);
      }
      // West wall bordering walkable room to its East (+X)
      if (c + 1 < GRID_N && grid[r][c + 1] === 1 && r % 4 === 1) {
        const faceX = gridToWorld(c + 1);
        addTorchIfSpaced(faceX, cz, Math.PI / 2, faceX + 0.78, cz);
      }
      // East wall bordering walkable room to its West (-X)
      if (c - 1 >= 0 && grid[r][c - 1] === 1 && r % 4 === 3) {
        const faceX = gridToWorld(c);
        addTorchIfSpaced(faceX, cz, -Math.PI / 2, faceX - 0.78, cz);
      }
    }
  }

  // Assign 2 or 3 normal chambers as Mini-Boss + Locked Treasure Chest rooms
  const candidateMiniRooms = rooms.filter(
    (rm) => rm.role === 'chamber' && Math.min(rm.w, rm.d) >= 13.5
  );
  for (let i = candidateMiniRooms.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = candidateMiniRooms[i];
    candidateMiniRooms[i] = candidateMiniRooms[j];
    candidateMiniRooms[j] = tmp;
  }
  const miniCount = Math.min(candidateMiniRooms.length, floorNum === 1 ? 2 : rand() < 0.5 ? 2 : 3);
  for (let i = 0; i < miniCount; i++) {
    candidateMiniRooms[i].role = 'miniboss';
  }

  const spawnRoom = rooms.find((rm) => rm.role === 'spawn') ?? rooms[0];
  const bossRoom = rooms.find((rm) => rm.role === 'boss') ?? rooms[rooms.length - 1];

  const playerSpawn: [number, number] = [spawnRoom.cx, spawnRoom.cz + spawnRoom.d * 0.14];
  const portalPos: [number, number] = [bossRoom.cx, bossRoom.zMin + 4.4];

  const isPointWalkable = (wx: number, wz: number, pad = 0.8): boolean => {
    const checkOffsets: [number, number][] = [
      [0, 0],
      [pad, 0],
      [-pad, 0],
      [0, pad],
      [0, -pad],
    ];
    for (let k = 0; k < checkOffsets.length; k++) {
      const px = wx + checkOffsets[k][0];
      const pz = wz + checkOffsets[k][1];
      const c = Math.floor((px - GRID_ORIGIN) / CELL_M);
      const r = Math.floor((pz - GRID_ORIGIN) / CELL_M);
      if (r < 0 || r >= GRID_N || c < 0 || c >= GRID_N || grid[r][c] !== 1) {
        return false;
      }
    }
    return true;
  };

  const occupiedProps: { x: number; z: number; r: number }[] = [
    { x: playerSpawn[0], z: playerSpawn[1], r: 4.2 },
    { x: portalPos[0], z: portalPos[1], r: 4.8 },
  ];
  for (const a of archways) {
    occupiedProps.push({ x: a.x, z: a.z, r: 4.0 });
  }

  const canPlaceSpot = (px: number, pz: number, clearance: number): boolean => {
    if (!isPointWalkable(px, pz, clearance + 0.5)) return false;
    for (let i = 0; i < occupiedProps.length; i++) {
      const o = occupiedProps[i];
      if (Math.hypot(px - o.x, pz - o.z) < o.r + clearance) return false;
    }
    return true;
  };

  const samplePointInRoom = (rm: WorldRoom, margin = 3.0): [number, number] => {
    const xLo = Math.min(rm.cx, rm.xMin + margin);
    const xHi = Math.max(rm.cx, rm.xMax - margin);
    const zLo = Math.min(rm.cz, rm.zMin + margin);
    const zHi = Math.max(rm.cz, rm.zMax - margin);
    return [randRange(xLo, xHi), randRange(zLo, zHi)];
  };

  const spawns: EnemySpawnSpec[] = [];
  const pillars: [number, number][] = [];
  const barrels: [number, number][] = [];
  const runes: { x: number; z: number; size: number; color: number }[] = [];
  const chests: ChestSpawnSpec[] = [];
  const altars: AltarSpawnSpec[] = [];
  const tables: TableSpawnSpec[] = [];
  const furniture: FurnitureSpawnSpec[] = [];
  const rubble: PropSpawnSpec[] = [];
  const planks: PropSpawnSpec[] = [];
  const cobwebs: CobwebSpawnSpec[] = [];

  // Main Floor Boss
  const mainArchetype = BOSS_ARCHETYPES[(floorNum - 1) % BOSS_ARCHETYPES.length];
  const tierCycle: BossTier[] = ['standard', 'lesser', 'dread', 'standard', 'dread'];
  const mainTier = tierCycle[(floorNum - 1) % tierCycle.length];
  const mainTitle = pick(BOSS_TITLES[mainArchetype].main);

  runes.push({
    x: bossRoom.cx,
    z: bossRoom.cz + 1.2,
    size: Math.min(11.0, Math.min(bossRoom.w, bossRoom.d) * 0.55),
    color: mainTier === 'dread' ? 0x991b1b : mainTier === 'lesser' ? 0x0f766e : 0x7c2d12,
  });
  spawns.push({
    x: bossRoom.cx,
    z: bossRoom.cz + 0.5,
    kind: 'boss',
    elite: true,
    boss: true,
    miniBoss: false,
    bossArchetype: mainArchetype,
    bossTier: mainTier,
    bossTitle: mainTitle,
  });
  occupiedProps.push({ x: bossRoom.cx, z: bossRoom.cz + 0.5, r: 3.8 });

  for (const sx of [-1, 1]) {
    const px = bossRoom.cx + sx * Math.min(8.2, bossRoom.w * 0.32);
    const pz = bossRoom.cz + 2.2;
    if (canPlaceSpot(px, pz, 1.4)) {
      pillars.push([px, pz]);
      occupiedProps.push({ x: px, z: pz, r: 2.0 });
    }
    const gx = bossRoom.cx + sx * Math.min(5.2, bossRoom.w * 0.24);
    const gz = bossRoom.cz + 3.6;
    if (canPlaceSpot(gx, gz, 1.15)) {
      const guardKind: EnemyKind =
        sx < 0 ? (floorNum % 2 === 1 ? 'cultist' : 'kobold') : floorNum % 2 === 1 ? 'knight' : 'sentinel';
      spawns.push({ x: gx, z: gz, kind: guardKind });
      occupiedProps.push({ x: gx, z: gz, r: 1.05 });
    }
  }

  // Diverse thematic rosters spanning all 20 low-poly monster models
  const roomThemes: {
    swarmPool: EnemyKind[];
    standardPool: EnemyKind[];
    elitePool: EnemyKind[];
  }[] = [
    {
      swarmPool: ['skeleton', 'goblin', 'wraith', 'imp'],
      standardPool: ['skeleton', 'wraith', 'cultist', 'sentinel'],
      elitePool: ['knight', 'sentinel', 'brute'],
    },
    {
      swarmPool: ['spider', 'spider', 'beetle', 'imp', 'wolf'],
      standardPool: ['spider', 'beetle', 'wolf', 'imp', 'goblin'],
      elitePool: ['golem', 'gargoyle', 'ogre'],
    },
    {
      swarmPool: ['ratman', 'kobold', 'toad', 'goblin'],
      standardPool: ['mushroom', 'toad', 'leshy', 'ratman', 'kobold'],
      elitePool: ['mushroom', 'leshy', 'ogre'],
    },
    {
      swarmPool: ['goblin', 'ratman', 'skeleton', 'mimic'],
      standardPool: ['goblin', 'brute', 'ogre', 'mimic', 'cultist'],
      elitePool: ['brute', 'ogre', 'knight'],
    },
    {
      swarmPool: ['wraith', 'imp', 'cultist', 'sentinel'],
      standardPool: ['sentinel', 'golem', 'gargoyle', 'cultist', 'mimic', 'knight'],
      elitePool: ['golem', 'knight', 'gargoyle', 'demon'],
    },
  ];
  const allRegularMonsters: EnemyKind[] = [
    'skeleton',
    'knight',
    'wraith',
    'brute',
    'goblin',
    'ratman',
    'kobold',
    'ogre',
    'spider',
    'beetle',
    'imp',
    'wolf',
    'golem',
    'gargoyle',
    'sentinel',
    'mimic',
    'mushroom',
    'toad',
    'leshy',
    'cultist',
  ];

  let nextChestId = 1;
  let nextAltarId = 1;
  let altarIdx = 0;
  const altarStyles: AltarStyle[] = ['blood', 'arcane', 'bone'];
  const altarNames: Record<AltarStyle, string> = {
    blood: 'Алтарь Крови',
    arcane: 'Рунный Алтарь',
    bone: 'Алтарь Костей',
  };
  const furnKinds: FurnitureKind[] = ['bench', 'rack', 'shelf', 'sarcophagus'];

  const trySpawnMonsterInRoom = (
    rm: WorldRoom,
    kind: EnemyKind,
    elite: boolean,
    clearance = 1.25
  ): boolean => {
    for (let attempt = 0; attempt < 24; attempt++) {
      const [mx, mz] = samplePointInRoom(rm, 2.5);
      if (canPlaceSpot(mx, mz, clearance)) {
        spawns.push({ x: mx, z: mz, kind, elite });
        occupiedProps.push({ x: mx, z: mz, r: 0.98 });
        return true;
      }
    }
    return false;
  };

  // Populate every room: architectural & environment props FIRST, then collision-free monsters
  for (let rIdx = 0; rIdx < rooms.length; rIdx++) {
    const rm = rooms[rIdx];
    const theme = roomThemes[(rIdx + floorNum) % roomThemes.length];

    // Room corners handled globally below using exact grid corner detection

    if (rm.role === 'spawn') {
      const [bx, bz] = [rm.xMin + 3.2, rm.zMax - 3.2];
      if (canPlaceSpot(bx, bz, 0.9)) {
        barrels.push([bx, bz]);
        occupiedProps.push({ x: bx, z: bz, r: 1.2 });
      }
      const [tx, tz] = [rm.xMax - 3.6, rm.zMin + 3.6];
      if (canPlaceSpot(tx, tz, 1.2)) {
        tables.push({ x: tx, z: tz, rotY: randRange(-0.4, 0.4), broken: false });
        occupiedProps.push({ x: tx, z: tz, r: 1.4 });
      }
      continue;
    }

    if (rm.role === 'boss') {
      for (const sx of [-1, 1]) {
        const bx = rm.cx + sx * (rm.w * 0.36);
        const bz = rm.zMin + 3.8;
        if (canPlaceSpot(bx, bz, 0.9)) {
          barrels.push([bx, bz]);
          occupiedProps.push({ x: bx, z: bz, r: 1.2 });
        }
      }
      const [px, pz] = samplePointInRoom(rm, 3.2);
      if (isPointWalkable(px, pz, 0.8)) {
        planks.push({ x: px, z: pz, rotY: rand() * Math.PI });
      }
      continue;
    }

    // 1. Place pillars, chests, altars, tables, furniture, rubble, barrels BEFORE monsters
    let chestIdForMini = 0;
    let miniBossPayload: {
      mbArch: BossArchetypeId;
      mbTier: BossTier;
      mbTitle: string;
      mbX: number;
      mbZ: number;
    } | null = null;

    if (rm.role === 'miniboss') {
      chestIdForMini = nextChestId++;
      const mbArch = BOSS_ARCHETYPES[(floorNum + rIdx) % BOSS_ARCHETYPES.length];
      const mbTier: BossTier =
        (rIdx + floorNum) % 3 === 0 ? 'dread' : (rIdx + floorNum) % 2 === 0 ? 'standard' : 'lesser';
      const mbTitle = pick(BOSS_TITLES[mbArch].mini);

      runes.push({
        x: rm.cx,
        z: rm.cz,
        size: Math.min(8.5, Math.min(rm.w, rm.d) * 0.5),
        color: mbTier === 'dread' ? 0x7f1d1d : mbTier === 'lesser' ? 0x374151 : 0x581c87,
      });

      let chestX = rm.cx;
      let chestZ = rm.cz - Math.min(4.0, rm.d * 0.24);
      if (!canPlaceSpot(chestX, chestZ, 1.4)) {
        chestX = rm.cx;
        chestZ = rm.cz;
      }
      chests.push({ id: chestIdForMini, x: chestX, z: chestZ, rotY: randRange(-0.3, 0.3) });
      occupiedProps.push({ x: chestX, z: chestZ, r: 2.0 });

      const mbX = rm.cx;
      const mbZ = rm.cz + Math.min(2.2, rm.d * 0.14);
      miniBossPayload = { mbArch, mbTier, mbTitle, mbX, mbZ };
      occupiedProps.push({ x: mbX, z: mbZ, r: 2.5 });
    } else if (rm.role === 'hub') {
      runes.push({
        x: rm.cx,
        z: rm.cz,
        size: Math.min(11.5, Math.min(rm.w, rm.d) * 0.48),
        color: 0x6d28d9,
      });
      const pxSpan = Math.min(7.5, rm.w * 0.28);
      const pzSpan = Math.min(6.5, rm.d * 0.26);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const px = rm.cx + sx * pxSpan;
          const pz = rm.cz + sz * pzSpan;
          if (canPlaceSpot(px, pz, 1.5)) {
            pillars.push([px, pz]);
            occupiedProps.push({ x: px, z: pz, r: 2.0 });
          }
        }
      }
    } else if (Math.min(rm.w, rm.d) >= 18 && rand() < 0.65) {
      const px = rm.cx + randRange(-2.0, 2.0);
      const pz = rm.cz + randRange(-2.0, 2.0);
      if (canPlaceSpot(px, pz, 1.5)) {
        pillars.push([px, pz]);
        occupiedProps.push({ x: px, z: pz, r: 2.0 });
      }
    }

    // Altars (2-3 per floor across chambers/hub)
    if (altars.length < 3 && (rm.role === 'hub' || rand() < 0.42)) {
      for (let t = 0; t < 12; t++) {
        const [ax, az] = samplePointInRoom(rm, 3.2);
        if (canPlaceSpot(ax, az, 1.5)) {
          const style = altarStyles[altarIdx % altarStyles.length];
          altarIdx++;
          altars.push({
            id: nextAltarId++,
            x: ax,
            z: az,
            rotY: randRange(-0.5, 0.5),
            style,
            name: altarNames[style],
          });
          occupiedProps.push({ x: ax, z: az, r: 2.2 });
          break;
        }
      }
    }

    // Tables, furniture, rubble, planks, barrels
    if (rand() < 0.68) {
      for (let t = 0; t < 10; t++) {
        const [tx, tz] = samplePointInRoom(rm, 2.8);
        if (canPlaceSpot(tx, tz, 1.2)) {
          tables.push({ x: tx, z: tz, rotY: randRange(0, Math.PI), broken: rand() < 0.42 });
          occupiedProps.push({ x: tx, z: tz, r: 1.5 });
          break;
        }
      }
    }

    const fCount = rm.role === 'hub' ? 2 : 1;
    for (let f = 0; f < fCount; f++) {
      for (let t = 0; t < 10; t++) {
        const [fx, fz] = samplePointInRoom(rm, 2.6);
        if (canPlaceSpot(fx, fz, 1.2)) {
          const fk = pick(furnKinds);
          furniture.push({
            x: fx,
            z: fz,
            rotY: Math.floor(rand() * 4) * (Math.PI / 2) + randRange(-0.18, 0.18),
            kind: fk,
          });
          occupiedProps.push({ x: fx, z: fz, r: fk === 'sarcophagus' ? 1.55 : 1.35 });
          break;
        }
      }
    }

    for (let rb = 0; rb < 2; rb++) {
      const [rx, rz] = samplePointInRoom(rm, 2.4);
      if (canPlaceSpot(rx, rz, 0.9)) {
        const sc = randRange(0.75, 1.2);
        rubble.push({ x: rx, z: rz, rotY: rand() * Math.PI * 2, scale: sc });
        occupiedProps.push({ x: rx, z: rz, r: 0.75 * sc + 0.35 });
      }
    }

    for (let pl = 0; pl < 2; pl++) {
      const [px, pz] = samplePointInRoom(rm, 2.2);
      if (isPointWalkable(px, pz, 0.7)) {
        planks.push({ x: px, z: pz, rotY: rand() * Math.PI * 2, scale: randRange(0.85, 1.15) });
      }
    }

    if (rand() < 0.78) {
      const [bx, bz] = samplePointInRoom(rm, 2.6);
      if (canPlaceSpot(bx, bz, 0.95)) {
        barrels.push([bx, bz]);
        occupiedProps.push({ x: bx, z: bz, r: 1.18 });
      }
    }

    // 2. Now spawn room monsters in guaranteed prop-free, wall-free, non-overlapping positions!
    if (rm.role === 'miniboss' && miniBossPayload) {
      spawns.push({
        x: miniBossPayload.mbX,
        z: miniBossPayload.mbZ,
        kind: 'boss',
        elite: true,
        boss: true,
        miniBoss: true,
        bossArchetype: miniBossPayload.mbArch,
        bossTier: miniBossPayload.mbTier,
        bossTitle: miniBossPayload.mbTitle,
        linkedChestId: chestIdForMini,
      });

      const guardCount = 2 + Math.floor(rand() * 3); // 2..4 guards
      for (let g = 0; g < guardCount; g++) {
        trySpawnMonsterInRoom(rm, pick(theme.standardPool), false, 1.2);
      }
    } else if (rm.role === 'hub') {
      // Grand central hub: dense varied horde (8-12 monsters)
      const hubCount = 8 + Math.min(4, floorNum);
      for (let m = 0; m < hubCount; m++) {
        const isEl = m < 2;
        const kind = isEl
          ? pick(theme.elitePool)
          : m % 3 === 0
          ? pick(allRegularMonsters)
          : pick(theme.swarmPool);
        trySpawnMonsterInRoom(rm, kind, isEl, isEl ? 1.4 : 1.15);
      }
    } else {
      // Normal chambers explicitly vary between SPARSE (1-3), MODERATE (4-6), and SWARM (7-11)
      const areaSqM = rm.w * rm.d;
      const densityRoll = rand();
      let targetCount: number;
      let useSwarm = false;
      if (densityRoll < 0.28 || areaSqM < 190) {
        // Sparse ambush / elite guardian room (1-3 monsters)
        targetCount = 1 + Math.floor(rand() * 3);
      } else if (densityRoll < 0.72) {
        // Moderate patrol room (4-6 monsters)
        targetCount = 4 + Math.floor(rand() * 3);
      } else {
        // Dense swarm chamber (7-11 monsters scaled safely to room capacity)
        useSwarm = true;
        targetCount = Math.min(11, Math.max(7, Math.round(areaSqM / 34) + Math.min(2, floorNum - 1)));
      }

      for (let m = 0; m < targetCount; m++) {
        const isEl = m === 0 && (targetCount <= 3 ? rand() < 0.85 : rand() < 0.55);
        const kind = isEl
          ? pick(theme.elitePool)
          : useSwarm
          ? pick(theme.swarmPool)
          : m === 1 && rand() < 0.35
          ? pick(allRegularMonsters)
          : pick(theme.standardPool);
        trySpawnMonsterInRoom(rm, kind, isEl, isEl ? 1.35 : 1.12);
      }
    }
  }

  // Corridor patrol packs + planks on longer corridors (strictly checking occupiedProps)
  for (const co of plan.corridors) {
    const cx = gridToWorld((co.c1 + co.c2) * 0.5);
    const cz = gridToWorld((co.r1 + co.r2) * 0.5);
    const lenCells = Math.max(co.c2 - co.c1, co.r2 - co.r1);
    const corridorPool: EnemyKind[] = [
      'skeleton',
      'goblin',
      'spider',
      'ratman',
      'wolf',
      'imp',
      'wraith',
      'kobold',
    ];
    if (lenCells >= 4 && canPlaceSpot(cx, cz, 1.15)) {
      spawns.push({ x: cx, z: cz, kind: pick(corridorPool) });
      occupiedProps.push({ x: cx, z: cz, r: 0.95 });
      if (lenCells >= 7) {
        const px = gridToWorld(co.c1 + (co.c2 - co.c1) * 0.3);
        const pz = gridToWorld(co.r1 + (co.r2 - co.r1) * 0.3);
        if (canPlaceSpot(px, pz, 1.15)) {
          spawns.push({ x: px, z: pz, kind: pick(corridorPool) });
          occupiedProps.push({ x: px, z: pz, r: 0.95 });
        }
      }
    }
    if (rand() < 0.45 && isPointWalkable(cx, cz, 0.8)) {
      planks.push({ x: cx, z: cz, rotY: rand() * Math.PI });
    }
  }

  // Discover true 90-degree concave wall corners across rooms and corridors for realistic weathering
  const pickCornerAging = (): { kind: 'web' | 'moss' | 'flora'; variant: number } => {
    const roll = rand();
    // Mix all 3 sets across every floor while biasing toward damp foliage on mossy/underground floors
    const dampBias = floorNum % 3 === 1 ? 0.0 : 0.1;
    if (roll < 0.44 - dampBias) {
      return { kind: 'web', variant: Math.floor(rand() * 5) };
    }
    if (roll < 0.78) {
      return { kind: 'moss', variant: Math.floor(rand() * 5) };
    }
    return { kind: 'flora', variant: Math.floor(rand() * 5) };
  };

  const addCornerAgingIfValid = (
    x: number,
    z: number,
    inwardX: number,
    inwardZ: number,
    mode: 'wall_corner' | 'pillar' | 'arch',
    minSpacing = 2.0
  ) => {
    if (Math.hypot(x - portalPos[0], z - portalPos[1]) < 3.4) return;
    for (let i = 0; i < cobwebs.length; i++) {
      if (Math.hypot(cobwebs[i].x - x, cobwebs[i].z - z) < minSpacing) return;
    }
    const { kind, variant } = pickCornerAging();
    const isSmall = mode !== 'wall_corner';
    cobwebs.push({
      x,
      z,
      rotY: 0,
      width: isSmall ? randRange(0.95, 1.25) : randRange(1.55, 2.15),
      height: isSmall ? randRange(1.05, 1.35) : randRange(1.5, 2.05),
      kind,
      variant,
      inwardX,
      inwardZ,
      mode,
    });
  };

  for (let r = 1; r < GRID_N - 1; r++) {
    for (let c = 1; c < GRID_N - 1; c++) {
      if (grid[r][c] !== 1) continue;
      const nw = grid[r - 1][c] === 2 && grid[r][c - 1] === 2;
      const ne = grid[r - 1][c] === 2 && grid[r][c + 1] === 2;
      const sw = grid[r + 1][c] === 2 && grid[r][c - 1] === 2;
      const se = grid[r + 1][c] === 2 && grid[r][c + 1] === 2;

      if (nw && rand() < 0.82) addCornerAgingIfValid(gridToWorld(c), gridToWorld(r), 1, 1, 'wall_corner');
      if (ne && rand() < 0.82) addCornerAgingIfValid(gridToWorld(c + 1), gridToWorld(r), -1, 1, 'wall_corner');
      if (sw && rand() < 0.82) addCornerAgingIfValid(gridToWorld(c), gridToWorld(r + 1), 1, -1, 'wall_corner');
      if (se && rand() < 0.82) addCornerAgingIfValid(gridToWorld(c + 1), gridToWorld(r + 1), -1, -1, 'wall_corner');
    }
  }

  // Also weather pillar upper corners & archway inner jamb corners
  for (const [px, pz] of pillars) {
    if (rand() < 0.65) {
      const sx = rand() < 0.5 ? -1 : 1;
      const sz = rand() < 0.5 ? -1 : 1;
      addCornerAgingIfValid(px + sx * 0.56, pz + sz * 0.56, -sx, -sz, 'pillar', 1.4);
    }
  }
  for (const a of archways) {
    if (rand() < 0.58) {
      const halfOpen = a.openingWidth * 0.5;
      const side = rand() < 0.5 ? -1 : 1;
      if (a.axis === 'x') {
        addCornerAgingIfValid(a.x + side * halfOpen, a.z - 0.9, -side, 1, 'arch', 1.8);
      } else {
        addCornerAgingIfValid(a.x - 0.9, a.z + side * halfOpen, 1, -side, 'arch', 1.8);
      }
    }
  }

  // Guarantee at least 1 altar per floor
  if (altars.length === 0) {
    const fallback = rooms.find((rm) => rm.role === 'hub') ?? rooms.find((rm) => rm.role === 'chamber') ?? rooms[1];
    for (let t = 0; t < 16; t++) {
      const [ax, az] = samplePointInRoom(fallback, 2.6);
      if (canPlaceSpot(ax, az, 1.4)) {
        altars.push({
          id: nextAltarId++,
          x: ax,
          z: az,
          rotY: 0,
          style: 'blood',
          name: 'Алтарь Крови',
        });
        break;
      }
    }
  }

  if(floorNum===12||floorNum===13){
    const undead:EnemyKind[]=['skeleton','skeleton','knight','wraith'];
    spawns.forEach((m,i)=>{
      if(!m.boss) m.kind=undead[i%undead.length];
      else if(!m.miniBoss){
        m.bossArchetype=floorNum===12?'bone_reaper':'iron_tyrant';
        m.bossTitle=floorNum===12?'Страж оссуария':'Хранитель древних гробниц';
        m.bossTier=floorNum===12?'standard':'dread';
      }
    });
    furniture.forEach((f,i)=>{if(i%2===0)f.kind='sarcophagus';});
  }
  return {
    id: `${plan.id}_floor_${floorNum}`,
    walls,
    walkableRects,
    torches,
    archways,
    pillars,
    barrels,
    runes,
    chests,
    altars,
    tables,
    furniture,
    rubble,
    planks,
    cobwebs,
    playerSpawn,
    portalPos,
    spawns,
  };
}
