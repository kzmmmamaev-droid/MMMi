/** Visual scale of playable heroes, independent of combat and collision statistics. */
export const HERO_HEIGHT=1.80;
// The unscaled avatar is approximately 1.96 m; actual meshes are fitted on load.
export const HERO_MODEL_SCALE=HERO_HEIGHT/1.96;

export type HeroClassId = 'warrior' | 'rogue' | 'mage' | 'necromancer';

// One magic bolt per second at starting wisdom, up to 25% faster.
export function magicAttacksPerSecond(wisdom: number): number {
  return 1 + Math.min(0.25, Math.max(0, wisdom - 10) * 0.01);
}


export type CameraMode = 'third_person' | 'isometric';

export type ItemRarity = 'common' | 'magic' | 'rare' | 'legendary';

export type ItemSlot =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'greaves'
  | 'boots'
  | 'belt'
  | 'ring'
  | 'amulet';

export type EquipSlotKey =
  | 'weapon'
  | 'shield'
  | 'helmet'
  | 'armor'
  | 'greaves'
  | 'boots'
  | 'belt'
  | 'ring1'
  | 'ring2'
  | 'amulet';

export type ItemMaterialId =
  | 'rusty_iron'
  | 'dark_steel'
  | 'cured_leather'
  | 'bone'
  | 'obsidian'
  | 'blood_bronze'
  | 'silver_ash'
  | 'infernal_gold'
  | 'witchwood'
  | 'spectral_jade';

export type ItemIconId =
  | 'wpn_lion_broadsword'
  | 'wpn_curved_sabre'
  | 'wpn_basket_rapier'
  | 'wpn_heavy_falchion'
  | 'wpn_ruby_dagger'
  | 'wpn_double_battleaxe'
  | 'wpn_sun_warhammer'
  | 'wpn_flanged_mace'
  | 'wpn_triple_flail'
  | 'wpn_halberd_axe'
  | 'wpn_skull_scythe'
  | 'wpn_spine_club'
  | 'wpn_raven_pick'
  | 'wpn_plague_kris'
  | 'wpn_skull_mace'
  | 'wpn_bone_trident'
  | 'wpn_reaper_greatsword'
  | 'wpn_soul_censer'
  | 'wpn_rib_halberd'
  | 'wpn_skeletal_claw'
  | 'wpn_oak_staff'
  | 'wpn_lunar_glaive'
  | 'wpn_sapphire_hammer'
  | 'wpn_flame_blade'
  | 'wpn_frost_sickle'
  | 'wpn_storm_trident'
  | 'wpn_sun_scepter'
  | 'wpn_rose_gauntlet'
  | 'wpn_ember_spear'
  | 'wpn_void_twinblade'
  | 'helm_iron_spangenhelm'
  | 'helm_stitched_leather'
  | 'helm_bronze_crested'
  | 'helm_royal_turban'
  | 'helm_crusader_greathelm'
  | 'helm_antler_bark'
  | 'helm_beast_skull'
  | 'helm_crystal_crown'
  | 'helm_bronze_lamellar'
  | 'helm_winged_steel'
  | 'armor_gothic_plate'
  | 'armor_laced_jerkin'
  | 'armor_quilted_gambeson'
  | 'armor_bronze_scale'
  | 'armor_bark_vest'
  | 'armor_ossuary_ribs'
  | 'armor_crystal_cuirass'
  | 'armor_heavy_chainmail'
  | 'armor_crimson_lamellar'
  | 'armor_sun_parade'
  | 'greaves_articulated_steel'
  | 'greaves_laced_leather'
  | 'greaves_quilted_wraps'
  | 'greaves_bronze_scale'
  | 'greaves_bark_guards'
  | 'greaves_ossuary_bones'
  | 'greaves_crystal_shards'
  | 'greaves_heavy_chainmail'
  | 'greaves_crimson_lamellar'
  | 'greaves_silver_parade'
  | 'boots_steel_sabatons'
  | 'boots_hunter_cuffed'
  | 'boots_bandaged_linen'
  | 'boots_bronze_scale'
  | 'boots_fur_tracker'
  | 'boots_woven_bast'
  | 'boots_crystal_steel'
  | 'boots_black_buckled'
  | 'boots_crimson_brocade'
  | 'boots_bone_claws'
  | 'belt_iron_chain'
  | 'belt_embossed_leather'
  | 'belt_crimson_sash'
  | 'belt_sun_plaque'
  | 'belt_rope_cincture'
  | 'belt_bone_fangs'
  | 'belt_amethyst_buckle'
  | 'belt_alchemist_vials'
  | 'belt_wolf_fur'
  | 'belt_filigree_chains'
  | 'ring_iron_signet'
  | 'ring_braided_leather'
  | 'ring_crimson_cord'
  | 'ring_serpent_coil'
  | 'ring_carved_bone'
  | 'ring_thorn_twig'
  | 'ring_sapphire_silver'
  | 'ring_crescent_moon'
  | 'ring_claw_ruby'
  | 'ring_obsidian_facet'
  | 'ring2_scratched_signet'
  | 'ring2_thick_leather'
  | 'ring2_crimson_silk'
  | 'ring2_bronze_cobra'
  | 'ring2_floral_bone'
  | 'ring2_leaf_vine'
  | 'ring2_crystal_silver'
  | 'ring2_ornate_crescent'
  | 'ring2_talon_ruby'
  | 'ring2_obsidian_band'
  | 'amulet_rune_hammer'
  | 'amulet_leather_pouch'
  | 'amulet_crimson_banner'
  | 'amulet_sun_medallion'
  | 'amulet_stag_wood'
  | 'amulet_ivory_fang'
  | 'amulet_sapphire_crystal'
  | 'amulet_silver_crescent'
  | 'amulet_amber_scarab'
  | 'amulet_raven_totem'
  | 'greaves_samurai_lamellar'
  | 'greaves_rose_steel'
  | 'greaves_wicker'
  | 'greaves_amethyst_glass'
  | 'greaves_amber_leaf'
  | 'greaves_lava'
  | 'greaves_moon'
  | 'greaves_shell'
  | 'greaves_raven'
  | 'greaves_porcelain'
  | 'boots_segmented'
  | 'boots_laced'
  | 'boots_quilted'
  | 'boots_lamellar'
  | 'boots_bark'
  | 'boots_ossuary'
  | 'boots_shards'
  | 'boots_chainmail'
  | 'boots_red_lamellar'
  | 'boots_parade'
  | 'shield_sun'
  | 'shield_buckler'
  | 'shield_heron'
  | 'shield_thunder'
  | 'shield_castle'
  | 'shield_boar'
  | 'shield_wicker'
  | 'shield_spiral'
  | 'shield_rose'
  | 'shield_chevron'
  | 'shield_stained_glass'
  | 'shield_bark'
  | 'shield_lava'
  | 'shield_moon'
  | 'shield_beetle'
  | 'shield_shell'
  | 'shield_ice'
  | 'shield_raven'
  | 'shield_porcelain'
  | 'shield_bones';

export interface ItemStats {
  maxMana?: number;
  critDamage?: number; // percentage points added to the critical multiplier
  damage?: number;
  magicDamage?: number;
  armor?: number;
  maxHp?: number;
  critChance?: number; // percentage e.g. 5 = +5%
  lifeSteal?: number; // percentage e.g. 3 = 3%
  moveSpeed?: number; // percentage e.g. 8 = +8%
}

export interface LootItem {
  tempered?: boolean;
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  material: ItemMaterialId;
  iconId: ItemIconId;
  level: number;
  stats: ItemStats;
  value: number;
  flavor: string;
}

export type EquippedGear = Record<EquipSlotKey, LootItem | null>;

export interface HeroAttributes {
  strength: number;
  agility: number;
  vitality: number;
  wisdom: number;
}

export type PassiveKey='offense'|'defense';
export const PASSIVES={
  warrior:{offense:['Тяжёлый клинок','+1 к физическому урону'],defense:['Стальная кожа','+3 к броне до усиления щитом']},
  necromancer:{offense:['Костяные клинки','+10% к урону скелетов'],defense:['Костяной панцирь','−10% к входящему урону скелетов']},
  rogue:{offense:['Зоркий глаз','+1% к шансу критического удара'],defense:['Лёгкий шаг','+4% к скорости бега']},
  mage:{offense:['Сила рун','+1 к магическому урону'],defense:['Поток маны','+1 мана в секунду']}
} as const;

export type SkillKey = 'skill1' | 'skill2' | 'skill3' | 'skill4' | 'skill5' | 'skill6';

export type SkillLevels = Record<SkillKey, number>;

export interface SkillCooldownInfo {
  id: SkillKey | 'jump';
  name: string;
  manaCost: number;
  cooldown: number;
  remaining: number;
  keyHint: string;
  level: number;
  maxLevel: number;
  unlockLevel: number;
  desc: string;
}

export interface HeroClassConfig {
  id: HeroClassId;
  name: string;
  title: string;
  description: string;
  levelBonusSummary: string;
  accentColor: string;
  baseHp: number;
  baseMana: number;
  baseDamage: number;
  baseSpeed: number;
  attackRange: number;
  isRanged: boolean;
  skills: {
    basic: { name: string; desc: string };
    skill1: { name: string; desc: string; mana: number; cooldown: number };
    skill2: { name: string; desc: string; mana: number; cooldown: number };
    skill3: { name: string; desc: string; mana: number; cooldown: number };
    skill4?: { name: string; desc: string; mana: number; cooldown: number };
    skill5?: { name: string; desc: string; mana: number; cooldown: number };
    skill6?: { name: string; desc: string; mana: number; cooldown: number };
    jump: { name: string; desc: string; cooldown: number };
  };
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassConfig> = {
  warrior: {
    id: 'warrior',
    name: 'Воин',
    title: 'Бастион Стали',
    description: 'Тяжеловооружённый боец ближнего боя. Раскалывает землю и зовёт на помощь медведя.',
    levelBonusSummary: 'С ростом уровня и умений: растёт урон и шанс оглушить врага при атаке.',
    accentColor: '#dc2626',
    baseHp: 220,
    baseMana: 90,
    baseDamage: 24,
    baseSpeed: 6.4,
    attackRange: 3.1,
    isRanged: false,
    skills: {
      basic: { name: 'Рассечение', desc: 'Серия рубящих ударов по дуге перед собой.' },
      skill1: {
        name: 'Оглушающий Удар',
        desc: 'Сокрушающий удар по площади, оглушающий врагов на 2 сек.',
        mana: 20,
        cooldown: 3.0,
      },
      skill2: { name: 'Раскол Земли', desc: 'Сокрушительный удар по земле с оглушением.', mana: 30, cooldown: 6.5 },
      skill3: { name: 'Боевая ярость', desc: 'На 5 минут усиливает обычный урон в 2–3 раза (по рангу умения).', mana: 34, cooldown: 300 },
      skill4: {
        name: 'Медвежья эгида',
        desc: 'Призывает медведя, который отвлекает врагов. Утраивает броню воина на 15 с. Повторный призыв лечит медведя.',
        mana: 24,
        cooldown: 20.0,
      },
      jump: { name: 'Прыжок', desc: 'Прыжок на месте или в направлении движения. Краткая защита при отталкивании.', cooldown: 0 },
    },
  },
  rogue: {
    id: 'rogue',
    name: 'Вор',
    title: 'Мастер Клинков',
    description: 'Молниеносный убийца из ордена Ночи. Скрывается в тенях и охотится вместе с лесным волком.',
    levelBonusSummary: 'С ростом уровня и умений: растут шанс и сила критического удара.',
    accentColor: '#10b981',
    baseHp: 165,
    baseMana: 110,
    baseDamage: 21,
    baseSpeed: 7.5,
    attackRange: 3.4,
    isRanged: false,
    skills: {
      basic: { name: 'Парный Выпад', desc: 'Быстрые выпады проклятыми кинжалами.' },
      skill1: { name: 'Круговой удар', desc: 'Поражает всех врагов вокруг и оглушает их на 1 секунду.', mana: 24, cooldown: 3.5 },
      skill2: { name: 'Завеса теней', desc: 'Враги теряют вас из виду на 4 с. Каждый новый ранг добавляет 0,5 с. Атака снимает скрытность.', mana: 27, cooldown: 13 },
      skill3: { name: 'Стрелы Бездны', desc: 'Веерный залп пронзающих теневых болтов.', mana: 30, cooldown: 6.5 },
      skill5: { name: 'Смертельная точность', desc: 'На 5 минут: +30 п.п. к шансу крита, множитель критического урона ×3.', mana: 30, cooldown: 300 },
      skill4: { name: 'Лесной волк', desc: 'Призывает быстрого волка ближнего боя. Повторный призыв исцеляет его.', mana: 34, cooldown: 16 },
      jump: { name: 'Прыжок', desc: 'Прыжок на месте или в направлении движения. Краткая защита при отталкивании.', cooldown: 0 },
    },
  },
  mage: {
    id: 'mage',
    name: 'Маг',
    title: 'Повелитель Пепла',
    description: 'Чародей запретных рун. Сражается посохом, магическими стрелами, огнём и льдом, призывает грозового атронаха.',
    levelBonusSummary: 'С ростом уровня и умений: растут урон и область действия заклинаний.',
    accentColor: '#8b5cf6',
    baseHp: 145,
    baseMana: 170,
    baseDamage: 20,
    baseSpeed: 6.6,
    attackRange: 3.0,
    isRanged: false,
    skills: {
      basic: { name: 'Удар посохом', desc: 'Обычный физический удар оружием по врагам вблизи.' },
      skill1: { name: 'Магическая стрела', desc: 'Выпускает светящуюся стрелу магической энергии в цель на расстоянии. Мудрость немного ускоряет перезарядку.', mana: 30, cooldown: 0.5 },
      skill2: { name: 'Огненный шар', desc: 'Летящий огненный шар взрывается при столкновении с врагом и наносит большой урон по области.', mana: 38, cooldown: 1 },
      skill3: { name: 'Грозовой атронах', desc: 'Призывает атронаха, который бьёт врагов молниями издалека. Повторный призыв исцеляет его.', mana: 38, cooldown: 16 },
      skill5: { name: 'Исцеление', desc: 'Восстанавливает 25–45% максимального здоровья в зависимости от ранга.', mana: 32, cooldown: 8 },
      skill4: { name: 'Ледяной Разряд', desc: 'Волна стужи, наносящая урон и сильно замедляющая врагов.', mana: 34, cooldown: 4.5 },
      jump: { name: 'Прыжок', desc: 'Прыжок на месте или в направлении движения. Краткая защита при отталкивании.', cooldown: 0 },
    },
  },
  necromancer: {
    id: 'necromancer',
    name: 'Некромант',
    title: 'Владыка Костей',
    description: 'Повелитель смерти и жнец душ. Вытягивает жизненную силу из врагов и поднимает на помощь призрачных скелетов-стражей.',
    levelBonusSummary: 'С ростом уровня и умений: растут число и сила скелетов и урон Чумы.',
    accentColor: '#14b8a6',
    baseHp: 160,
    baseMana: 160,
    baseDamage: 18,
    baseSpeed: 6.5,
    attackRange: 2.9,
    isRanged: false,
    skills: {
      basic: { name: 'Костяной удар', desc: 'Физический удар оружием вблизи; дополнительно похищает 1% снятого здоровья.' },
      skill1: { name: 'Сгусток тёмной энергии', desc: 'Выпускает заряд тёмной энергии на расстояние. Дополнительно похищает 1% снятого здоровья; мудрость ускоряет перезарядку.', mana: 30, cooldown: 1 },
      skill2: { name: 'Призыв Скелетов', desc: 'Поднимает призрачного скелета-стража (число и мощь растут с уровнем).', mana: 34, cooldown: 5.5 },
      skill3: { name: 'Поток Душ', desc: 'Пять пронзающих зарядов с дополнительным вампиризмом 1%. Каждый новый ранг прибавляет 25% урона первого ранга; на V ранге урон удваивается.', mana: 35, cooldown: 6.0 },
      skill6: { name: 'Чума', desc: 'Заражает ближайшего видимого врага на 15 сек. Наносит урон каждую секунду, значительно растущий с уровнем героя, игнорируя броню. Передаётся врагам в радиусе 4–6 м (по рангу); не складывается.', mana: 34, cooldown: 12 },
      skill5: { name: 'Похищение крови', desc: 'Красный заряд наносит урон врагу и возвращается, восстанавливая 100% фактически снятого здоровья.', mana: 30, cooldown: 2 },
      jump: { name: 'Прыжок', desc: 'Прыжок на месте или в направлении движения. Краткая защита при отталкивании.', cooldown: 0 },
    },
  },
};

export const SKILL_KEYS: readonly SkillKey[] = ['skill1','skill2','skill3','skill4','skill5','skill6'];
const SKILL_UNLOCKS: Record<HeroClassId, Record<SkillKey,number>> = {
  warrior: {skill1:1,skill2:1,skill3:1,skill4:1,skill5:1,skill6:1},
  rogue: {skill1:1,skill2:1,skill3:1,skill4:1,skill5:1,skill6:1},
  mage: {skill1:1,skill2:1,skill3:1,skill4:1,skill5:1,skill6:1},
  necromancer: {skill1:1,skill2:1,skill3:1,skill4:1,skill5:1,skill6:1},
};
export function skillUnlockLevel(heroClass:HeroClassId, slot:SkillKey):number {
  return SKILL_UNLOCKS[heroClass][slot];
}
export function initialSkillLevels(heroClass:HeroClassId):SkillLevels {
  return Object.fromEntries(SKILL_KEYS.map(slot=>[slot,
    HERO_CLASSES[heroClass].skills[slot] && skillUnlockLevel(heroClass,slot)===1 ? 1 : 0
  ])) as SkillLevels;
}
export function canLearnSkill(heroClass:HeroClassId,slot:SkillKey,level:number,rank:number,points:number):boolean {
  return !!HERO_CLASSES[heroClass].skills[slot] && level>=skillUnlockLevel(heroClass,slot) && rank<5 && points>0;
}
export function canUseSkill(heroClass:HeroClassId,slot:SkillKey,level:number,rank:number):boolean {
  return !!HERO_CLASSES[heroClass].skills[slot] && level>=skillUnlockLevel(heroClass,slot) && rank>0;
}
export function earnsSkillPoint(level:number):boolean {
  return level===2 || level===4 || (level>1 && level%3===0);
}
export function skillCooldownSeconds(heroClass:HeroClassId,slot:SkillKey,wisdom:number):number {
  const spec=HERO_CLASSES[heroClass].skills[slot];
  if(!spec)return 0;
  return slot==='skill1' && (heroClass==='mage'||heroClass==='necromancer')
    ? spec.cooldown/magicAttacksPerSecond(wisdom) : spec.cooldown;
}

export interface FloatingDamageEvent {
  id: number;
  x: number; // screen % or px
  y: number;
  text: string;
  kind: 'normal' | 'crit' | 'heal' | 'gold' | 'loot' | 'player_hit' | 'plague';
}

export interface MinimapDot {
  x: number; // -1 to 1 normalized arena coords
  z: number;
  kind: 'enemy' | 'elite' | 'miniboss' | 'boss' | 'loot' | 'chest' | 'portal' | 'exit' | 'ally';
}

export interface MinimapWall {
  x: number; // normalized center x (-1..1)
  z: number; // normalized center z (-1..1)
  w: number; // normalized width
  d: number; // normalized depth
  kind?: 'wall' | 'passage' | 'floor';
}

export interface NearbyLootPrompt {
  id: string;
  name: string;
  rarity: ItemRarity;
  slot: ItemSlot;
}

export interface NearbyChestPrompt {
  id: number;
  name: string;
  locked: boolean;
}

export interface NearbyAltarPrompt {
  id: number;
  name: string;
}

export interface FloorInfo {
  floor: number;
  zoneName: string;
  enemiesRemaining: number;
  totalEnemies: number;
  portalOpen: boolean;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
}

export type EnvironmentPresetId = 'crypt' | 'ashen_day' | 'twilight_ruins' | 'inferno';

export type MapFormat = 'glb' | 'gltf' | 'fbx' | 'obj';

export interface CustomMapConfig {
  id: string;
  name: string;
  sourceType: 'file' | 'url';
  url: string;
  format: MapFormat;
  autoFit: boolean;
  scale: number;
  offsetY: number;
  rotationDeg: number;
  collisionMode: 'auto' | 'bounds_only';
  envPreset: EnvironmentPresetId;
  fogDensity: number;
  exposure: number;
  envMapUrl?: string;
  envMapName?: string;
  envMapExt?: 'hdr' | 'exr';
}

export interface CustomMapMetrics {
  width: number;
  depth: number;
  height: number;
  meshCount: number;
  triCount: number;
}

export interface HudSnapshot {
  heroClass: HeroClassId;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  xp: number;
  xpToNext: number;
  level: number;
  gold: number;
  potions: number;
  maxPotions: number;
  statPoints: number;
  skillPoints: number;
  skillLevels: SkillLevels;
  passives:Record<PassiveKey,number>;
  stealthRemaining:number;
  companionName:string|null;
  attributes: HeroAttributes;
  totalDamage: number;
  totalMagicDamage: number;
  totalArmor: number;
  critChance: number;
  critDamageMult: number;
  stunChance: number;
  aoeBonusPct: number;
  maxSkeletons: number;
  lifeSteal: number;
  minionCount: number;
  kills: number;
  floorInfo: FloorInfo;
  cooldowns: SkillCooldownInfo[];
  shieldBuffRemaining: number;
  rogueCritBuffRemaining: number;
  furyBuffRemaining: number;
  furyDamageMultiplier: number;
  potionCooldown: number;
  nearbyLoot: NearbyLootPrompt | null;
  nearbyChest: NearbyChestPrompt | null;
  nearbyAltar: NearbyAltarPrompt | null;
  huntKills: number | null;
  expedition:'available'|'active'|'return';
  tribalQuests:import('./tribalQuests').TribalQuestProgress;
  villageQuestNpcs:{id:string;name:string;x:number;z:number}[];
  canTalk:boolean;
  bellStage:number;
  catacombsCleared:boolean;
  inCatacombs:boolean;
  storyPage:number|null;
  forestAction: string | null;
  nearPortal: boolean;
  inventory: LootItem[];
  equipped: EquippedGear;
  minimap: MinimapDot[];
  minimapWalls: MinimapWall[];
  playerNormPos: { x: number; z: number; yaw: number; cameraHeading: number };
  cameraMode: CameraMode;
  isDead: boolean;
  isPaused: boolean;
  bannerMessage: string | null;
  customMapName: string | null;
  envPreset: EnvironmentPresetId;
}
