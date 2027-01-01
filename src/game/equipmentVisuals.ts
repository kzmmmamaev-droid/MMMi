import {sizeWeapon,weaponLimits,quarterTurnWeapon} from './weaponProportions';
import * as THREE from 'three';
import { MATERIAL_META } from './loot';
import { DungeonTextureSet } from './textures';
import { HeroClassId, ItemIconId, LootItem } from './types';
import { buildWarriorWingedHelmet } from './warriorModel';

export type MaterialFinish = 'metal' | 'cloth' | 'bone' | 'wood';

export interface EquipPaletteSpec {
  primary: number;
  secondary: number;
  trim: number;
  glow: number;
  metalness: number;
  roughness: number;
  finish: MaterialFinish;
  envIntensity: number;
  glowIntensity: number;
}

const DEFAULT_CLASS_STYLE: Record<HeroClassId, EquipPaletteSpec> = {
  warrior: {
    primary: 0x878a91,
    secondary: 0x495239,
    trim: 0xc69a4a,
    glow: 0xd97706,
    metalness: 0.72,
    roughness: 0.34,
    finish: 'metal',
    envIntensity: 1.68,
    glowIntensity: 0.9,
  },
  rogue: {
    primary: 0x455a50,
    secondary: 0x2a3631,
    trim: 0x8291a0,
    glow: 0x10b981,
    metalness: 0.36,
    roughness: 0.62,
    finish: 'cloth',
    envIntensity: 1.25,
    glowIntensity: 1.1,
  },
  necromancer: {
    primary: 0x364c4d,
    secondary: 0x202d30,
    trim: 0xbcb29f,
    glow: 0x2dd4bf,
    metalness: 0.24,
    roughness: 0.68,
    finish: 'bone',
    envIntensity: 1.2,
    glowIntensity: 1.25,
  },
  mage: {
    primary: 0x523770,
    secondary: 0x321f48,
    trim: 0xc29354,
    glow: 0xb57cf0,
    metalness: 0.28,
    roughness: 0.65,
    finish: 'cloth',
    envIntensity: 1.25,
    glowIntensity: 1.25,
  },
};

const ICON_VISUAL_MAP: Partial<Record<ItemIconId, EquipPaletteSpec>> = {
  // Weapons 1-10
  wpn_lion_broadsword: { primary: 0xb8c0cc, secondary: 0x5d2424, trim: 0xd4a44a, glow: 0xd97706, metalness: 0.86, roughness: 0.24, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.35 },
  wpn_curved_sabre: { primary: 0xc4cbd6, secondary: 0x4a2f22, trim: 0xd6a64c, glow: 0xf59e0b, metalness: 0.88, roughness: 0.22, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.3 },
  wpn_basket_rapier: { primary: 0xc6ced9, secondary: 0x25354f, trim: 0xb39464, glow: 0x60a5fa, metalness: 0.9, roughness: 0.2, finish: 'metal', envIntensity: 1.95, glowIntensity: 0.28 },
  wpn_heavy_falchion: { primary: 0x9aa2ad, secondary: 0x4e3023, trim: 0xb8904e, glow: 0xd97706, metalness: 0.84, roughness: 0.28, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.25 },
  wpn_ruby_dagger: { primary: 0xb4bcc8, secondary: 0x5a2520, trim: 0xd4a246, glow: 0xef4444, metalness: 0.86, roughness: 0.24, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.35 },
  wpn_double_battleaxe: { primary: 0x9ca4b0, secondary: 0x5d2b22, trim: 0xc89a4a, glow: 0xf59e0b, metalness: 0.85, roughness: 0.28, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.35 },
  wpn_sun_warhammer: { primary: 0x6d6967, secondary: 0x592c21, trim: 0xdca742, glow: 0xfbbf24, metalness: 0.82, roughness: 0.32, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.9 },
  wpn_flanged_mace: { primary: 0x737982, secondary: 0x4f2c21, trim: 0xc79a4b, glow: 0xf59e0b, metalness: 0.86, roughness: 0.28, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.35 },
  wpn_triple_flail: { primary: 0x6d7076, secondary: 0x563222, trim: 0xc99c4a, glow: 0xfbbf24, metalness: 0.84, roughness: 0.3, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.4 },
  wpn_halberd_axe: { primary: 0xa4acb8, secondary: 0x5c2b22, trim: 0xd2a44a, glow: 0xf59e0b, metalness: 0.86, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.35 },

  // Weapons 11-20
  wpn_skull_scythe: { primary: 0xa8a095, secondary: 0x542c44, trim: 0xd4cab8, glow: 0x2dd4bf, metalness: 0.56, roughness: 0.44, finish: 'bone', envIntensity: 1.5, glowIntensity: 0.65 },
  wpn_spine_club: { primary: 0xc8beaa, secondary: 0x4a2a24, trim: 0x9b8e78, glow: 0x14b8a6, metalness: 0.16, roughness: 0.68, finish: 'bone', envIntensity: 1.2, glowIntensity: 0.4 },
  wpn_raven_pick: { primary: 0x525762, secondary: 0x2b2530, trim: 0x9c9284, glow: 0xa855f7, metalness: 0.72, roughness: 0.36, finish: 'metal', envIntensity: 1.65, glowIntensity: 0.5 },
  wpn_plague_kris: { primary: 0x48b878, secondary: 0x4a2926, trim: 0xc49f54, glow: 0x34d399, metalness: 0.68, roughness: 0.26, finish: 'metal', envIntensity: 1.65, glowIntensity: 1.45 },
  wpn_skull_mace: { primary: 0x666870, secondary: 0x4a2a28, trim: 0xd7ccb6, glow: 0x2dd4bf, metalness: 0.78, roughness: 0.34, finish: 'bone', envIntensity: 1.7, glowIntensity: 0.75 },
  wpn_bone_trident: { primary: 0xd0c6b2, secondary: 0x4d2a3d, trim: 0x8e7c64, glow: 0x5eead4, metalness: 0.22, roughness: 0.62, finish: 'bone', envIntensity: 1.25, glowIntensity: 0.6 },
  wpn_reaper_greatsword: { primary: 0x76757a, secondary: 0x4c2924, trim: 0x96897c, glow: 0x94a3b8, metalness: 0.82, roughness: 0.34, finish: 'metal', envIntensity: 1.75, glowIntensity: 0.4 },
  wpn_soul_censer: { primary: 0x5f6168, secondary: 0x3b2a32, trim: 0x8d8278, glow: 0xa855f7, metalness: 0.82, roughness: 0.32, finish: 'metal', envIntensity: 1.75, glowIntensity: 1.8 },
  wpn_rib_halberd: { primary: 0x9ea3ad, secondary: 0x4e2d34, trim: 0xcfc4b0, glow: 0x2dd4bf, metalness: 0.64, roughness: 0.4, finish: 'bone', envIntensity: 1.55, glowIntensity: 0.55 },
  wpn_skeletal_claw: { primary: 0xcabfa8, secondary: 0x383238, trim: 0xb68d52, glow: 0x2dd4bf, metalness: 0.42, roughness: 0.52, finish: 'bone', envIntensity: 1.4, glowIntensity: 0.6 },

  // Weapons 21-30
  wpn_oak_staff: { primary: 0x725032, secondary: 0x4b7c2e, trim: 0x8c6d42, glow: 0x84cc16, metalness: 0.08, roughness: 0.78, finish: 'wood', envIntensity: 1.15, glowIntensity: 0.45 },
  wpn_lunar_glaive: { primary: 0xb8c4d4, secondary: 0x312a54, trim: 0xb99a62, glow: 0x93c5fd, metalness: 0.85, roughness: 0.24, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.85 },
  wpn_sapphire_hammer: { primary: 0x2563eb, secondary: 0x232a4f, trim: 0xd4a448, glow: 0x3b82f6, metalness: 0.45, roughness: 0.18, finish: 'metal', envIntensity: 1.9, glowIntensity: 1.4 },
  wpn_flame_blade: { primary: 0xf97316, secondary: 0x5c231c, trim: 0xd8a244, glow: 0xfb923c, metalness: 0.55, roughness: 0.22, finish: 'metal', envIntensity: 1.75, glowIntensity: 1.75 },
  wpn_frost_sickle: { primary: 0x67b8f5, secondary: 0x4a3328, trim: 0xb0c2d6, glow: 0x38bdf8, metalness: 0.48, roughness: 0.18, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.45 },
  wpn_storm_trident: { primary: 0xb98d56, secondary: 0x254b82, trim: 0xd6ae68, glow: 0x38bdf8, metalness: 0.8, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.6 },
  wpn_sun_scepter: { primary: 0x524c54, secondary: 0x5a251f, trim: 0xdba742, glow: 0xf59e0b, metalness: 0.82, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.7 },
  wpn_rose_gauntlet: { primary: 0xe295a8, secondary: 0x5a7338, trim: 0xd4a656, glow: 0xf472b6, metalness: 0.52, roughness: 0.24, finish: 'metal', envIntensity: 1.75, glowIntensity: 0.95 },
  wpn_ember_spear: { primary: 0xea7a22, secondary: 0x482b20, trim: 0xc9964a, glow: 0xf97316, metalness: 0.65, roughness: 0.26, finish: 'metal', envIntensity: 1.8, glowIntensity: 1.6 },
  wpn_void_twinblade: { primary: 0x9333ea, secondary: 0x45225c, trim: 0xc49a52, glow: 0xc084fc, metalness: 0.58, roughness: 0.22, finish: 'metal', envIntensity: 1.8, glowIntensity: 1.65 },

  // Helmets
  helm_iron_spangenhelm: { primary: 0x8b929d, secondary: 0x4e545e, trim: 0xb9c0cc, glow: 0x94a3b8, metalness: 0.85, roughness: 0.28, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.25 },
  helm_stitched_leather: { primary: 0x7c4b2d, secondary: 0x4f2e1b, trim: 0xb57c4e, glow: 0xd97706, metalness: 0.1, roughness: 0.72, finish: 'cloth', envIntensity: 1.1, glowIntensity: 0.2 },
  helm_bronze_crested: { primary: 0xc69645, secondary: 0x9b2220, trim: 0xe3b963, glow: 0xf59e0b, metalness: 0.86, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.35 },
  helm_royal_turban: { primary: 0x5b348c, secondary: 0x3b1f63, trim: 0xd8a846, glow: 0xef4444, metalness: 0.24, roughness: 0.66, finish: 'cloth', envIntensity: 1.25, glowIntensity: 1.1 },
  helm_crusader_greathelm: { primary: 0x94969c, secondary: 0x525256, trim: 0xc9c2b8, glow: 0xf59e0b, metalness: 0.86, roughness: 0.3, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.3 },
  helm_antler_bark: { primary: 0x6f5337, secondary: 0x526b2f, trim: 0x9c7648, glow: 0x84cc16, metalness: 0.08, roughness: 0.82, finish: 'wood', envIntensity: 1.1, glowIntensity: 0.4 },
  helm_beast_skull: { primary: 0xd8cdb8, secondary: 0x9e2a22, trim: 0xa69478, glow: 0xef4444, metalness: 0.14, roughness: 0.66, finish: 'bone', envIntensity: 1.2, glowIntensity: 0.65 },
  helm_crystal_crown: { primary: 0x38466e, secondary: 0x202840, trim: 0xb8ad9d, glow: 0x3b82f6, metalness: 0.74, roughness: 0.26, finish: 'metal', envIntensity: 1.8, glowIntensity: 1.45 },
  helm_bronze_lamellar: { primary: 0xb36436, secondary: 0x8d2324, trim: 0xd89358, glow: 0xf97316, metalness: 0.8, roughness: 0.3, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.3 },
  helm_winged_steel: { primary: 0x6c727e, secondary: 0x3c414a, trim: 0xc2c8d2, glow: 0x93c5fd, metalness: 0.88, roughness: 0.24, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.35 },

  // Armor
  armor_gothic_plate: { primary: 0x88909c, secondary: 0x4c525e, trim: 0xc9ab68, glow: 0x94a3b8, metalness: 0.88, roughness: 0.24, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.3 },
  armor_laced_jerkin: { primary: 0x724228, secondary: 0x482817, trim: 0xb68248, glow: 0xd97706, metalness: 0.14, roughness: 0.68, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.2 },
  armor_quilted_gambeson: { primary: 0xbca987, secondary: 0x735b42, trim: 0x5c422c, glow: 0xf59e0b, metalness: 0.08, roughness: 0.78, finish: 'cloth', envIntensity: 1.1, glowIntensity: 0.2 },
  armor_bronze_scale: { primary: 0xbe893c, secondary: 0x6e471b, trim: 0xe3b864, glow: 0xf59e0b, metalness: 0.84, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.35 },
  armor_bark_vest: { primary: 0x6c4c30, secondary: 0x50692c, trim: 0x9b7a4a, glow: 0x84cc16, metalness: 0.08, roughness: 0.82, finish: 'wood', envIntensity: 1.1, glowIntensity: 0.35 },
  armor_ossuary_ribs: { primary: 0xd3c7b0, secondary: 0x583828, trim: 0x9e8c72, glow: 0x2dd4bf, metalness: 0.16, roughness: 0.64, finish: 'bone', envIntensity: 1.25, glowIntensity: 0.55 },
  armor_crystal_cuirass: { primary: 0x2768c7, secondary: 0x1a3975, trim: 0xc29552, glow: 0x38bdf8, metalness: 0.54, roughness: 0.18, finish: 'metal', envIntensity: 1.9, glowIntensity: 1.4 },
  armor_heavy_chainmail: { primary: 0x838890, secondary: 0x4c4f56, trim: 0x9a7542, glow: 0x94a3b8, metalness: 0.82, roughness: 0.34, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.25 },
  armor_crimson_lamellar: { primary: 0x9c2624, secondary: 0x5c1414, trim: 0xd4a246, glow: 0xef4444, metalness: 0.72, roughness: 0.28, finish: 'metal', envIntensity: 1.75, glowIntensity: 0.55 },
  armor_sun_parade: { primary: 0xb7bcc6, secondary: 0x747b87, trim: 0xdfb14e, glow: 0xfbbf24, metalness: 0.88, roughness: 0.22, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.85 },

  // Greaves and repurposed boot icons
  greaves_articulated_steel: { primary: 0x596275, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_laced_leather: { primary: 0x87513b, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_heavy_chainmail: { primary: 0x465747, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_bronze_scale: { primary: 0x916337, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_quilted_wraps: { primary: 0x8c4a34, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_samurai_lamellar: { primary: 0x35466b, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_rose_steel: { primary: 0x77777e, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_crimson_lamellar: { primary: 0x783c36, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_silver_parade: { primary: 0x9199a4, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_wicker: { primary: 0x9a784e, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'wood', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_amethyst_glass: { primary: 0x693b8c, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_amber_leaf: { primary: 0x9b692f, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'wood', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_lava: { primary: 0x4a3533, secondary: 0x302a29, trim: 0xc3a475, glow: 0xfb6b23, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_moon: { primary: 0x3c3458, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_bark_guards: { primary: 0x665238, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'wood', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_shell: { primary: 0xa99c85, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'bone', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_crystal_shards: { primary: 0x80a9ce, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.75, roughness: 0.32, finish: 'metal', envIntensity: 1.7, glowIntensity: 0.3 },
  greaves_raven: { primary: 0x3c384c, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_porcelain: { primary: 0xd1c9b8, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'bone', envIntensity: 1.15, glowIntensity: 0.3 },
  greaves_ossuary_bones: { primary: 0xb7a58d, secondary: 0x302a29, trim: 0xc3a475, glow: 0x94a3b8, metalness: 0.12, roughness: 0.72, finish: 'bone', envIntensity: 1.15, glowIntensity: 0.3 },
  boots_segmented: { primary: 0x848b97, secondary: 0x4b515c, trim: 0xc4a462, glow: 0x94a3b8, metalness: 0.86, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.25 },
  boots_laced: { primary: 0x744428, secondary: 0x482817, trim: 0xb68248, glow: 0xd97706, metalness: 0.12, roughness: 0.68, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.2 },
  boots_quilted: { primary: 0x3f4c60, secondary: 0xc6b490, trim: 0x6a5540, glow: 0x60a5fa, metalness: 0.08, roughness: 0.78, finish: 'cloth', envIntensity: 1.1, glowIntensity: 0.2 },
  boots_lamellar: { primary: 0xbe893c, secondary: 0x6e471b, trim: 0xe3b864, glow: 0xf59e0b, metalness: 0.84, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.3 },
  boots_bark: { primary: 0x6c4c30, secondary: 0x50692c, trim: 0x9b7a4a, glow: 0x84cc16, metalness: 0.08, roughness: 0.82, finish: 'wood', envIntensity: 1.1, glowIntensity: 0.3 },
  boots_ossuary: { primary: 0xd3c7b0, secondary: 0x583828, trim: 0x9e8c72, glow: 0x2dd4bf, metalness: 0.16, roughness: 0.64, finish: 'bone', envIntensity: 1.25, glowIntensity: 0.45 },
  boots_shards: { primary: 0x2768c7, secondary: 0x1a3975, trim: 0xc29552, glow: 0x38bdf8, metalness: 0.54, roughness: 0.18, finish: 'metal', envIntensity: 1.9, glowIntensity: 1.3 },
  boots_chainmail: { primary: 0x828790, secondary: 0x4c4f56, trim: 0x9a7542, glow: 0x94a3b8, metalness: 0.82, roughness: 0.34, finish: 'metal', envIntensity: 1.8, glowIntensity: 0.25 },
  boots_red_lamellar: { primary: 0x9c2624, secondary: 0x5c1414, trim: 0xd4a246, glow: 0xef4444, metalness: 0.72, roughness: 0.28, finish: 'metal', envIntensity: 1.75, glowIntensity: 0.45 },
  boots_parade: { primary: 0xc0c6d0, secondary: 0x767e8a, trim: 0xd8c394, glow: 0xe2e8f0, metalness: 0.88, roughness: 0.22, finish: 'metal', envIntensity: 1.9, glowIntensity: 0.4 },

  // Boots
  boots_steel_sabatons: { primary: 0x858c97, secondary: 0x4b515c, trim: 0xc4a462, glow: 0x94a3b8, metalness: 0.86, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.25 },
  boots_hunter_cuffed: { primary: 0x77472a, secondary: 0x482917, trim: 0xb68248, glow: 0xd97706, metalness: 0.12, roughness: 0.66, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.2 },
  boots_bandaged_linen: { primary: 0xc0b093, secondary: 0x4d433b, trim: 0x7d6b56, glow: 0xf59e0b, metalness: 0.06, roughness: 0.82, finish: 'cloth', envIntensity: 1.1, glowIntensity: 0.15 },
  boots_bronze_scale: { primary: 0xbe893c, secondary: 0x6e471b, trim: 0xe3b864, glow: 0xf59e0b, metalness: 0.84, roughness: 0.26, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.3 },
  boots_fur_tracker: { primary: 0x8c7a66, secondary: 0x5c422c, trim: 0xbda88e, glow: 0xd97706, metalness: 0.08, roughness: 0.84, finish: 'cloth', envIntensity: 1.1, glowIntensity: 0.15 },
  boots_woven_bast: { primary: 0x9e7d4f, secondary: 0x634b2b, trim: 0xc9a56e, glow: 0x84cc16, metalness: 0.06, roughness: 0.86, finish: 'wood', envIntensity: 1.05, glowIntensity: 0.15 },
  boots_crystal_steel: { primary: 0x2768c7, secondary: 0x1e2c4a, trim: 0xc4a462, glow: 0x38bdf8, metalness: 0.62, roughness: 0.2, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.3 },
  boots_black_buckled: { primary: 0x3f434a, secondary: 0x26282e, trim: 0xb6bcc6, glow: 0x94a3b8, metalness: 0.42, roughness: 0.46, finish: 'cloth', envIntensity: 1.4, glowIntensity: 0.2 },
  boots_crimson_brocade: { primary: 0x9c2628, secondary: 0x5a1518, trim: 0xd9a84c, glow: 0xef4444, metalness: 0.34, roughness: 0.5, finish: 'cloth', envIntensity: 1.35, glowIntensity: 0.35 },
  boots_bone_claws: { primary: 0xd0c4ae, secondary: 0x4c4036, trim: 0xa69478, glow: 0x2dd4bf, metalness: 0.2, roughness: 0.62, finish: 'bone', envIntensity: 1.25, glowIntensity: 0.45 },

  // Belts
  belt_iron_chain: { primary: 0x7b828e, secondary: 0x454a54, trim: 0xb4bcc8, glow: 0x94a3b8, metalness: 0.86, roughness: 0.28, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.2 },
  belt_embossed_leather: { primary: 0x7a4626, secondary: 0x4a2815, trim: 0xc99c4a, glow: 0xd97706, metalness: 0.16, roughness: 0.64, finish: 'cloth', envIntensity: 1.2, glowIntensity: 0.2 },
  belt_crimson_sash: { primary: 0xa8222a, secondary: 0x621319, trim: 0xdcb050, glow: 0xef4444, metalness: 0.22, roughness: 0.62, finish: 'cloth', envIntensity: 1.25, glowIntensity: 0.35 },
  belt_sun_plaque: { primary: 0xc4953f, secondary: 0x6c4c22, trim: 0xe6be68, glow: 0xfbbf24, metalness: 0.85, roughness: 0.24, finish: 'metal', envIntensity: 1.85, glowIntensity: 0.65 },
  belt_rope_cincture: { primary: 0xa8824c, secondary: 0x6a502c, trim: 0xcba66c, glow: 0xf59e0b, metalness: 0.06, roughness: 0.86, finish: 'wood', envIntensity: 1.05, glowIntensity: 0.15 },
  belt_bone_fangs: { primary: 0xd4c8b0, secondary: 0x7d2324, trim: 0x8f765a, glow: 0xef4444, metalness: 0.15, roughness: 0.64, finish: 'bone', envIntensity: 1.2, glowIntensity: 0.35 },
  belt_amethyst_buckle: { primary: 0x4d2a5c, secondary: 0x2c1738, trim: 0xd4a448, glow: 0xa855f7, metalness: 0.42, roughness: 0.38, finish: 'metal', envIntensity: 1.55, glowIntensity: 1.35 },
  belt_alchemist_vials: { primary: 0x72482c, secondary: 0x442a1a, trim: 0xc6984c, glow: 0x38bdf8, metalness: 0.24, roughness: 0.56, finish: 'cloth', envIntensity: 1.3, glowIntensity: 1.1 },
  belt_wolf_fur: { primary: 0x8d7b66, secondary: 0x5e4128, trim: 0xb9b0a2, glow: 0xf59e0b, metalness: 0.12, roughness: 0.78, finish: 'cloth', envIntensity: 1.15, glowIntensity: 0.2 },
  belt_filigree_chains: { primary: 0xb5bcc6, secondary: 0x5c347a, trim: 0xd9e0ea, glow: 0xc084fc, metalness: 0.86, roughness: 0.22, finish: 'metal', envIntensity: 1.85, glowIntensity: 1.15 },
};

const swatchCache = new Map<ItemIconId, THREE.CanvasTexture>();
const pendingSwatchMats = new Map<ItemIconId, Set<THREE.MeshStandardMaterial>>();
const _cTmp1 = new THREE.Color();
const _cTmp2 = new THREE.Color();

function createProceduralFallbackSwatch(iconId: ItemIconId, spec: EquipPaletteSpec): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  _cTmp1.setHex(spec.primary);
  _cTmp2.setHex(spec.secondary);
  const r1 = Math.round(_cTmp1.r * 255);
  const g1 = Math.round(_cTmp1.g * 255);
  const b1 = Math.round(_cTmp1.b * 255);

  ctx.fillStyle = `rgb(${Math.min(255, Math.round(r1 * 1.12))}, ${Math.min(255, Math.round(g1 * 1.12))}, ${Math.min(255, Math.round(b1 * 1.12))})`;
  ctx.fillRect(0, 0, size, size);

  // Subtle tonal grain based on icon hash
  let seed = 17;
  for (let i = 0; i < iconId.length; i++) {
    seed = (seed * 31 + iconId.charCodeAt(i)) >>> 0;
  }
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 5 + rand() * 14;
    const bright = rand() > 0.45;
    ctx.fillStyle = bright
      ? `rgba(255, 245, 225, ${0.08 + rand() * 0.1})`
      : `rgba(${Math.round(_cTmp2.r * 255)}, ${Math.round(_cTmp2.g * 255)}, ${Math.round(_cTmp2.b * 255)}, ${0.14 + rand() * 0.14})`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSwatchFromIconImage(img: HTMLImageElement, targetCanvas: HTMLCanvasElement): void {
  const srcSize = 160;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcSize;
  srcCanvas.height = srcSize;
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) return;
  sctx.drawImage(img, 0, 0, srcSize, srcSize);
  const data = sctx.getImageData(0, 0, srcSize, srcSize).data;

  // Collect painterly foreground pixels inside central region, ignoring dark #181818 bg
  const samples: [number, number, number][] = [];
  for (let y = 24; y < 136; y += 2) {
    for (let x = 24; x < 136; x += 2) {
      const idx = (y * srcSize + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const maxC = Math.max(r, g, b);
      const sum = r + g + b;
      if (maxC > 48 && sum > 110) {
        samples.push([r, g, b]);
      }
    }
  }
  if (samples.length < 16) return;

  // Measure average luminance so dark icons still keep clear readable PBR albedo under crypt lighting
  let avgLum = 0;
  for (let i = 0; i < samples.length; i++) {
    const [r, g, b] = samples[i];
    avgLum += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }
  avgLum /= samples.length;
  // Target balanced painterly albedo brightness ~0.64 (never washed out, never muddy black)
  const lumScale = THREE.MathUtils.clamp(0.64 / Math.max(0.2, avgLum), 1.0, 2.25);

  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const tctx = targetCanvas.getContext('2d');
  if (!tctx) return;

  // Base fill from median-bright sampled pixel
  const midSample = samples[Math.floor(samples.length * 0.5)];
  tctx.fillStyle = `rgb(${Math.min(242, Math.round(midSample[0] * lumScale))}, ${Math.min(
    242,
    Math.round(midSample[1] * lumScale)
  )}, ${Math.min(242, Math.round(midSample[2] * lumScale))})`;
  tctx.fillRect(0, 0, w, h);

  // Seamless wrapped painterly strokes sampled directly from the icon sprite
  let s = 1337;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 160; i++) {
    const [sr, sg, sb] = samples[Math.floor(rnd() * samples.length)];
    const r = Math.min(248, Math.round(sr * lumScale));
    const g = Math.min(248, Math.round(sg * lumScale));
    const b = Math.min(248, Math.round(sb * lumScale));
    const px = rnd() * w;
    const py = rnd() * h;
    const rx = 4 + rnd() * 11;
    const ry = 3 + rnd() * 8;
    const rot = rnd() * Math.PI;
    tctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.55)`;
    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        tctx.save();
        tctx.translate(px + ox, py + oy);
        tctx.rotate(rot);
        tctx.beginPath();
        tctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        tctx.fill();
        tctx.restore();
      }
    }
  }
}

export function attachIconSwatchTexture(
  mat: THREE.MeshStandardMaterial,
  iconId: ItemIconId,
  spec: EquipPaletteSpec
): void {
  mat.userData.boundIconId = iconId;
  const cached = swatchCache.get(iconId);
  if (cached) {
    mat.map = cached;
    mat.needsUpdate = true;
    return;
  }

  // Create immediate synchronous swatch & upgrade it seamlessly once /assets/icons/<iconId>.png decodes
  const tex = createProceduralFallbackSwatch(iconId, spec);
  swatchCache.set(iconId, tex);
  mat.map = tex;
  mat.needsUpdate = true;

  let waiters = pendingSwatchMats.get(iconId);
  if (!waiters) {
    waiters = new Set<THREE.MeshStandardMaterial>();
    pendingSwatchMats.set(iconId, waiters);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = tex.image as HTMLCanvasElement;
      buildSwatchFromIconImage(img, canvas);
      tex.needsUpdate = true;
      const set = pendingSwatchMats.get(iconId);
      if (set) {
        set.forEach((m) => {
          if (m.userData.boundIconId === iconId) {
            m.map = tex;
            m.needsUpdate = true;
          }
        });
        pendingSwatchMats.delete(iconId);
      }
    };
    img.onerror = () => {
      pendingSwatchMats.delete(iconId);
    };
    img.src = `./assets/icons/${iconId}.png`;
  }
  waiters.add(mat);
}

export function getEquipmentVisualPalette(
  item: LootItem | null,
  heroClass: HeroClassId
): EquipPaletteSpec {
  if (!item) {
    return DEFAULT_CLASS_STYLE[heroClass];
  }
  const iconSpec = ICON_VISUAL_MAP[item.iconId] ?? DEFAULT_CLASS_STYLE[heroClass];
  const matSpec = MATERIAL_META[item.material];
  if (!matSpec) return iconSpec;

  // Blend 76% icon signature palette + 24% item material tint, lifting shadow-crushed hues cleanly
  const primary = _cTmp1.setHex(iconSpec.primary).lerp(_cTmp2.set(matSpec.primary), 0.24).getHex();
  const secondary = _cTmp1.setHex(iconSpec.secondary).lerp(_cTmp2.set(matSpec.secondary), 0.22).getHex();
  const trim = _cTmp1.setHex(iconSpec.trim).lerp(_cTmp2.set(matSpec.highlight), 0.2).getHex();

  return {
    ...iconSpec,
    primary,
    secondary,
    trim,
  };
}

export function getFinishMaps(
  finish: MaterialFinish,
  textures: DungeonTextureSet
): { fallbackMap: THREE.Texture; bumpMap: THREE.Texture; bumpScale: number } {
  if (finish === 'cloth') {
    return { fallbackMap: textures.clothColor, bumpMap: textures.clothBump, bumpScale: 0.05 };
  }
  if (finish === 'bone') {
    return { fallbackMap: textures.boneColor, bumpMap: textures.boneBump, bumpScale: 0.048 };
  }
  if (finish === 'wood') {
    return { fallbackMap: textures.woodColor, bumpMap: textures.woodBump, bumpScale: 0.048 };
  }
  return { fallbackMap: textures.metalColor, bumpMap: textures.metalBump, bumpScale: 0.042 };
}

function makeEquipMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

export function disposeChildVisualGroup(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      if (m.geometry) geos.add(m.geometry);
      if (Array.isArray(m.material)) {
        m.material.forEach((mt) => mats.add(mt));
      } else if (m.material) {
        mats.add(m.material);
      }
    }
  });
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
  geos.forEach((g) => g.dispose());
  mats.forEach((mt) => mt.dispose());
}

export function buildEquippedWeaponGroup(
  weapon: LootItem | null,
  heroClass: HeroClassId,
  textures: DungeonTextureSet
): {
  group: THREE.Group;
  baseMats: THREE.MeshStandardMaterial[];
  accentMats: THREE.MeshStandardMaterial[];
} {
  const iconId: ItemIconId =
    weapon?.iconId ??
    (heroClass === 'warrior'
      ? 'wpn_lion_broadsword'
      : heroClass === 'rogue'
      ? 'wpn_ruby_dagger'
      : heroClass === 'mage'
      ? 'wpn_oak_staff'
      : 'wpn_skull_mace');

  const spec = getEquipmentVisualPalette(weapon, heroClass);
  const { bumpMap, bumpScale } = getFinishMaps(spec.finish, textures);

  // Neutral white/light-tinted multiplier when icon swatch texture is attached so icon colors stay vivid & faithful
  const primaryColor = new THREE.Color(spec.primary).lerp(new THREE.Color(0xffffff), 0.45);
  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    bumpMap,
    bumpScale,
    metalness: spec.metalness,
    roughness: spec.roughness,
    envMapIntensity: spec.envIntensity,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  primaryMat.userData.baseColorHex = primaryColor.getHex();
  attachIconSwatchTexture(primaryMat, iconId, spec);

  const gripMat = new THREE.MeshStandardMaterial({
    color: spec.secondary,
    map: spec.finish === 'wood' ? textures.woodColor : textures.clothColor,
    bumpMap: spec.finish === 'wood' ? textures.woodBump : textures.clothBump,
    bumpScale: 0.04,
    metalness: 0.14,
    roughness: 0.72,
    envMapIntensity: 1.15,
  });
  gripMat.userData.baseColorHex = spec.secondary;

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trim,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.03,
    metalness: 0.85,
    roughness: 0.25,
    envMapIntensity: 1.85,
  });
  trimMat.userData.baseColorHex = spec.trim;

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd8cdb8,
    map: textures.boneColor,
    bumpMap: textures.boneBump,
    bumpScale: 0.045,
    metalness: 0.12,
    roughness: 0.66,
    envMapIntensity: 1.2,
  });
  boneMat.userData.baseColorHex = 0xd8cdb8;

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.glow,
    emissive: spec.glow,
    emissiveIntensity: spec.glowIntensity,
    metalness: 0.25,
    roughness: 0.2,
    envMapIntensity: 1.4,
  });
  accentMat.userData.defaultEmissive = spec.glow;
  accentMat.userData.defaultIntensity = spec.glowIntensity;

  const group = new THREE.Group();
  const baseMats: THREE.MeshStandardMaterial[] = [primaryMat, trimMat, gripMat];
  const accentMats: THREE.MeshStandardMaterial[] = [accentMat];

  const makeExtraMat = (opts: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(opts);
    baseMats.push(m);
    return m;
  };

  const leatherGripMat = makeExtraMat({
    color: spec.secondary,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.045,
    metalness: 0.12,
    roughness: 0.74,
    envMapIntensity: 1.15,
  });

  const makeExtrudedBlade = (pts: [number, number][], depth = 0.026, bevelSize = 0.01) => {
    const shape = new THREE.Shape();
    pts.forEach(([x, y], idx) => {
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevelSize > 0,
      bevelSegments: 1,
      steps: 1,
      bevelSize,
      bevelThickness: bevelSize,
    });
    // Center extrusion thickness strictly around z = 0 so rotated blades never drift off-axis
    geo.translate(0, 0, -depth * 0.5);
    return geo;
  };

  const orientSwordBlade = (mesh: THREE.Mesh, cantRad = 0.38) => {
    mesh.rotation.order = 'ZYX';
    mesh.rotation.set(Math.PI / 2, 0, cantRad);
  };

  const addHandle = (len = 0.32, zCenter = -0.05, r = 0.034, addWrap = true) => {
    group.userData.gripCenter=[0,.02,zCenter];group.userData.gripAxis=[0,0,1];
    const grip = makeEquipMesh(new THREE.CylinderGeometry(r, r * 0.92, len, 8), leatherGripMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0, 0.02, zCenter);
    group.add(grip);

    if (addWrap) {
      const rings = Math.max(2, Math.floor(len / 0.08));
      for (let i = 0; i < rings; i++) {
        const rz = zCenter - len * 0.36 + (i / Math.max(1, rings - 1)) * (len * 0.72);
        const band = makeEquipMesh(new THREE.TorusGeometry(r * 1.03, r * 0.17, 4, 8), trimMat);
        band.position.set(0, 0.02, rz);
        group.add(band);
      }
    }
    const pommelZ = zCenter - len * 0.5 - 0.024;
    const pommel = makeEquipMesh(new THREE.OctahedronGeometry(r * 1.55, 0), trimMat);
    pommel.position.set(0, 0.02, pommelZ);
    group.add(pommel);
    return { guardZ: zCenter + len * 0.5 + 0.012, pommelZ, pommel };
  };

  const addLongShaft = (
    len = 1.9,
    r = 0.034,
    mat: THREE.Material = gripMat,
    gripRatio = 0.28,
    xOffset = 0,
    withButtSpike = true
  ) => {
    const pitch = Math.PI / 2.65; // ~68 deg forward pitch (+Z / +Y)
    group.userData.gripCenter=[xOffset,.02,-.04];
    group.userData.gripAxis=[0,Math.cos(pitch),Math.sin(pitch)];
    const botY = -len * 0.5;
    const topY = len * 0.5;
    const gripY = botY + len * gripRatio;

    const shaftGroup = new THREE.Group();
    shaftGroup.rotation.x = pitch;
    // Place gripY dead-center inside the fist at (xOffset, 0.02, -0.04)
    shaftGroup.position.set(
      xOffset,
      0.02 - gripY * Math.cos(pitch),
      -0.04 - gripY * Math.sin(pitch)
    );

    const shaft = makeEquipMesh(new THREE.CylinderGeometry(r, r * 0.9, len, 8), mat);
    shaftGroup.add(shaft);

    // Leather grip sleeve + upper/lower brass collars around hand position
    const wrapLen = Math.min(0.36, len * 0.34);
    const wrap = makeEquipMesh(
      new THREE.CylinderGeometry(r * 1.12, r * 1.08, wrapLen, 8),
      leatherGripMat
    );
    wrap.position.y = gripY;
    shaftGroup.add(wrap);

    for (const s of [-1, 1]) {
      const collar = makeEquipMesh(
        new THREE.CylinderGeometry(r * 1.24, r * 1.24, 0.036, 8),
        trimMat
      );
      collar.position.y = gripY + s * (wrapLen * 0.5 + 0.01);
      shaftGroup.add(collar);
    }

    if (withButtSpike) {
      const ferrule = makeEquipMesh(new THREE.CylinderGeometry(r * 1.18, r * 0.95, 0.06, 8), trimMat);
      ferrule.position.y = botY + 0.02;
      const cap = makeEquipMesh(new THREE.ConeGeometry(r * 1.35, 0.14, 6), trimMat);
      cap.rotation.x = Math.PI;
      cap.position.y = botY - 0.06;
      shaftGroup.add(ferrule, cap);
    }

    group.add(shaftGroup);
    return { shaft: shaftGroup, topY, botY, gripY };
  };

  const addChainBetween = (
    parent: THREE.Object3D,
    pA: THREE.Vector3,
    pB: THREE.Vector3,
    linkCount = 5,
    linkRadius = 0.024,
    mat: THREE.Material = primaryMat
  ) => {
    const dir = new THREE.Vector3().subVectors(pB, pA);
    const dist = dir.length();
    if (dist < 0.02) return;
    const step = dir.clone().divideScalar(linkCount + 1);
    const unitY = new THREE.Vector3(0, 1, 0);
    const quat = new THREE.Quaternion().setFromUnitVectors(unitY, dir.clone().normalize());

    // Central thin core rod + alternating chain torus links
    const core = makeEquipMesh(new THREE.CylinderGeometry(0.009, 0.009, dist, 5), mat);
    core.position.copy(pA).add(pB).multiplyScalar(0.5);
    core.quaternion.copy(quat);
    parent.add(core);

    for (let i = 1; i <= linkCount; i++) {
      const link = makeEquipMesh(
        new THREE.TorusGeometry(linkRadius, linkRadius * 0.34, 4, 8),
        mat
      );
      link.position.copy(pA).addScaledVector(step, i);
      link.quaternion.copy(quat);
      if (i % 2 === 1) link.rotateY(Math.PI / 2);
      parent.add(link);
    }
  };

  const addRibbonTail = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    len = 0.34,
    w = 0.065
  ) => {
    const rMat = makeExtraMat({
      color: colorHex,
      roughness: 0.82,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const ribGeo = makeExtrudedBlade(
      [
        [-w * 0.5, 0],
        [w * 0.5, 0],
        [w * 0.72, -len * 0.65],
        [w * 0.18, -len],
        [-w * 0.05, -len * 0.72],
        [-w * 0.45, -len * 0.92],
      ],
      0.01,
      0
    );
    const rMesh = makeEquipMesh(ribGeo, rMat, false);
    rMesh.position.set(x, y, z);
    rMesh.rotation.x = 0.35;
    parent.add(rMesh);
  };

  const addStylizedSkull = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1,
    mat: THREE.Material = boneMat,
    withGlowEyes = false
  ) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(x, y, z);
    sGroup.scale.setScalar(scale);

    const cranium = makeEquipMesh(new THREE.DodecahedronGeometry(0.11, 0), mat);
    cranium.scale.set(0.92, 1.05, 1.05);
    const brow = makeEquipMesh(new THREE.BoxGeometry(0.16, 0.042, 0.08), mat);
    brow.position.set(0, 0.028, 0.072);
    const jaw = makeEquipMesh(new THREE.BoxGeometry(0.105, 0.078, 0.095), mat);
    jaw.position.set(0, -0.072, 0.055);
    sGroup.add(cranium, brow, jaw);

    const eyeMat = withGlowEyes
      ? accentMat
      : makeExtraMat({ color: 0x0b090e, roughness: 0.95, metalness: 0.05 });
    for (const sx of [-0.042, 0.042]) {
      const eye = makeEquipMesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat, false);
      eye.position.set(sx, 0.002, 0.098);
      sGroup.add(eye);
    }
    parent.add(sGroup);
    return sGroup;
  };

  switch (iconId) {
    case 'wpn_lion_broadsword':
    case 'wpn_reaper_greatsword': {
      const isReaper = iconId === 'wpn_reaper_greatsword';
      const { guardZ, pommelZ } = addHandle(isReaper ? 0.44 : 0.32, -0.06, isReaper ? 0.036 : 0.033);
      const cant = 0.36;
      const sw = new THREE.Group();
      sw.position.set(0, 0.02, guardZ);
      sw.rotation.z = cant;

      const bladeGeo = makeExtrudedBlade(
        isReaper
          ? [
              [-0.105, 0],
              [0.105, 0],
              [0.12, 0.42],
              [0.092, 0.52],
              [0.115, 0.78],
              [0.082, 0.95],
              [0.11, 1.18],
              [0, 1.48],
              [-0.105, 1.16],
              [-0.082, 0.88],
              [-0.115, 0.56],
              [-0.095, 0.3],
            ]
          : [
              [-0.062, 0],
              [0.062, 0],
              [0.07, 1.02],
              [0, 1.32],
              [-0.07, 1.02],
            ],
        isReaper ? 0.032 : 0.026
      );
      const blade = makeEquipMesh(bladeGeo, primaryMat);
      blade.rotation.x = Math.PI / 2;
      sw.add(blade);

      // Central fuller spine ridge
      const fuller = makeEquipMesh(
        new THREE.BoxGeometry(isReaper ? 0.05 : 0.026, isReaper ? 0.048 : 0.04, isReaper ? 0.96 : 0.88),
        trimMat
      );
      fuller.position.set(0, 0, isReaper ? 0.56 : 0.48);
      sw.add(fuller);

      if (isReaper) {
        // Swept horned gothic crossguard + Reaper skeletal relief inlay on lower fuller
        const guardGeo = makeExtrudedBlade(
          [
            [-0.27, 0.04],
            [-0.18, -0.02],
            [0, -0.055],
            [0.18, -0.02],
            [0.27, 0.04],
            [0.21, 0.09],
            [0.06, 0.05],
            [-0.06, 0.05],
            [-0.21, 0.09],
          ],
          0.052,
          0.01
        );
        const guard = makeEquipMesh(guardGeo, trimMat);
        guard.rotation.x = Math.PI / 2;
        const skullRelief = addStylizedSkull(sw, 0, 0.026, 0.28, 0.52, boneMat, false);
        skullRelief.rotation.x = -Math.PI / 2;
        const guardGem = makeEquipMesh(new THREE.OctahedronGeometry(0.045, 0), accentMat, false);
        guardGem.position.set(0, 0.03, 0.02);
        sw.add(guard, guardGem);
      } else {
        // Broadsword curved brass crossguard + red heraldic lion shield plaque + fleur pommel
        const guardGeo = makeExtrudedBlade(
          [
            [-0.22, -0.03],
            [-0.12, 0.01],
            [0, 0.03],
            [0.12, 0.01],
            [0.22, -0.03],
            [0.19, 0.05],
            [0, 0.08],
            [-0.19, 0.05],
          ],
          0.048,
          0.01
        );
        const guard = makeEquipMesh(guardGeo, trimMat);
        guard.rotation.x = Math.PI / 2;
        const crimsonShieldMat = makeExtraMat({ color: 0x8b1e24, roughness: 0.48, metalness: 0.25 });
        const shieldGeo = makeExtrudedBlade(
          [
            [-0.052, 0.05],
            [0.052, 0.05],
            [0.048, -0.015],
            [0, -0.065],
            [-0.048, -0.015],
          ],
          0.066,
          0.008
        );
        const shield = makeEquipMesh(shieldGeo, crimsonShieldMat);
        shield.rotation.x = Math.PI / 2;
        shield.position.set(0, 0, 0.02);
        const lionDot = makeEquipMesh(new THREE.OctahedronGeometry(0.024, 0), trimMat);
        lionDot.position.set(0, 0.042, 0.025);
        sw.add(guard, shield, lionDot);

        const discPommel = makeEquipMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.038, 10), trimMat);
        discPommel.rotation.z = Math.PI / 2;
        discPommel.position.set(0, 0.02, pommelZ);
        group.add(discPommel);
      }

      group.add(sw);
      break;
    }

    case 'wpn_curved_sabre': {
      const { guardZ, pommelZ } = addHandle(0.32, -0.06, 0.031);
      // Graceful curved blade sweeping upward (+Y) along +Z forward, convex cutting edge toward -Y
      const bladeGeo = makeExtrudedBlade(
        [
          [-0.044, 0],
          [0.036, 0],
          [0.03, 0.48],
          [0.095, 0.92],
          [0.24, 1.32],
          [0.045, 0.96],
          [-0.04, 0.52],
        ],
        0.022,
        0.009
      );
      const blade = makeEquipMesh(bladeGeo, primaryMat);
      orientSwordBlade(blade, Math.PI / 2);
      blade.position.set(0, 0.02, guardZ);

      // Ornate gold ricasso heel + swept S-crossguard
      const ricasso = makeEquipMesh(new THREE.BoxGeometry(0.036, 0.075, 0.14), trimMat);
      ricasso.position.set(0, 0.02, guardZ + 0.065);
      const guard = makeEquipMesh(new THREE.BoxGeometry(0.056, 0.26, 0.052), trimMat);
      guard.position.set(0, 0.01, guardZ);

      // Continuous D-guard knuckle bow connecting bottom of crossguard (y=-0.10, z=guardZ) to pommel (y=-0.02, z=pommelZ)
      const bowSpan = guardZ - pommelZ;
      const bow = makeEquipMesh(
        new THREE.TorusGeometry(bowSpan * 0.5, 0.015, 6, 14, Math.PI),
        trimMat
      );
      bow.rotation.y = Math.PI / 2;
      bow.rotation.z = Math.PI;
      bow.scale.set(1.0, 0.85, 1.0);
      bow.position.set(0, -0.015, (guardZ + pommelZ) * 0.5);

      group.add(blade, ricasso, guard, bow);
      break;
    }

    case 'wpn_heavy_falchion': {
      const { guardZ, pommelZ } = addHandle(0.34, -0.06, 0.034);
      // Heavy cleaving falchion widening toward clipped tip, cutting edge facing DOWN (-Y) for chops
      const bladeGeo = makeExtrudedBlade(
        [
          [-0.048, 0],
          [0.052, 0],
          [0.105, 0.72],
          [0.145, 1.04],
          [0.01, 1.32],
          [-0.045, 0.96],
          [-0.038, 0.45],
        ],
        0.028,
        0.01
      );
      const blade = makeEquipMesh(bladeGeo, primaryMat);
      orientSwordBlade(blade, -Math.PI / 2);
      blade.position.set(0, 0.02, guardZ);

      // Flared crossguard aligned vertically with blade edge plane + heavy fluted pommel
      const guardGeo = makeExtrudedBlade(
        [
          [-0.14, -0.02],
          [0, 0.03],
          [0.14, -0.02],
          [0.12, 0.045],
          [0, 0.07],
          [-0.12, 0.045],
        ],
        0.055,
        0.008
      );
      const guard = makeEquipMesh(guardGeo, trimMat);
      orientSwordBlade(guard, -Math.PI / 2);
      guard.position.set(0, 0.02, guardZ);

      const bigPommel = makeEquipMesh(new THREE.DodecahedronGeometry(0.056, 0), trimMat);
      bigPommel.position.set(0, 0.02, pommelZ - 0.01);
      group.add(blade, guard, bigPommel);
      break;
    }

    case 'wpn_basket_rapier': {
      const { guardZ, pommelZ } = addHandle(0.3, -0.06, 0.029);
      const foil = makeEquipMesh(new THREE.CylinderGeometry(0.01, 0.03, 1.4, 6), primaryMat);
      foil.rotation.x = Math.PI / 2;
      foil.position.set(0, 0.02, guardZ + 0.7);

      // Domed pierced cup basket opening BACKWARD over the hand (-Z) to shield fingers
      const basket = makeEquipMesh(
        new THREE.SphereGeometry(0.135, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        trimMat
      );
      basket.rotation.x = Math.PI / 2;
      basket.position.set(0, 0.02, guardZ - 0.025);

      // Swept cross-quillons + crossed protective cage rings + knuckle bow
      const cross = makeEquipMesh(new THREE.BoxGeometry(0.36, 0.028, 0.032), trimMat);
      cross.position.set(0, 0.02, guardZ);
      const cageRing1 = makeEquipMesh(new THREE.TorusGeometry(0.135, 0.013, 5, 12), trimMat);
      cageRing1.position.set(0, 0.02, guardZ - 0.02);
      const bow = makeEquipMesh(
        new THREE.TorusGeometry((guardZ - pommelZ) * 0.5, 0.013, 5, 12, Math.PI),
        trimMat
      );
      bow.rotation.y = Math.PI / 2;
      bow.rotation.z = Math.PI;
      bow.scale.set(1, 0.78, 1);
      bow.position.set(0, -0.01, (guardZ + pommelZ) * 0.5);

      const sphericalPommel = makeEquipMesh(new THREE.DodecahedronGeometry(0.048, 0), trimMat);
      sphericalPommel.position.set(0, 0.02, pommelZ);
      group.add(foil, basket, cross, cageRing1, bow, sphericalPommel);
      break;
    }

    case 'wpn_ruby_dagger':
    case 'wpn_plague_kris': {
      const isKris = iconId === 'wpn_plague_kris';
      const { guardZ, pommelZ } = addHandle(0.28, -0.06, 0.031);
      const sub = new THREE.Group();
      sub.position.set(0, 0.02, guardZ);
      sub.rotation.z = 0.42;

      const bladeGeo = makeExtrudedBlade(
        isKris
          ? [
              [-0.055, 0],
              [0.055, 0],
              [0.088, 0.22],
              [0.015, 0.42],
              [0.105, 0.64],
              [0.02, 0.92],
              [-0.065, 0.68],
              [0.01, 0.46],
              [-0.08, 0.24],
            ]
          : [
              [-0.085, 0],
              [0.085, 0],
              [0.098, 0.34],
              [0, 0.76],
              [-0.098, 0.34],
            ],
        0.024
      );
      const blade = makeEquipMesh(bladeGeo, isKris ? accentMat : primaryMat, !isKris);
      blade.rotation.x = Math.PI / 2;

      // Swept horned/winged crossguard
      const guardGeo = makeExtrudedBlade(
        [
          [-0.17, -0.025],
          [-0.07, 0.01],
          [0, 0.035],
          [0.07, 0.01],
          [0.17, -0.025],
          [0.14, 0.045],
          [0, 0.075],
          [-0.14, 0.045],
        ],
        0.044,
        0.008
      );
      const guard = makeEquipMesh(guardGeo, trimMat);
      guard.rotation.x = Math.PI / 2;
      sub.add(blade, guard);

      if (isKris) {
        const skGuard = addStylizedSkull(sub, 0, 0.025, 0.015, 0.45, boneMat, true);
        skGuard.rotation.x = -Math.PI / 2;
        const skPommel = addStylizedSkull(group, 0, 0.02, pommelZ - 0.01, 0.42, boneMat, false);
        skPommel.rotation.x = Math.PI / 2;
        addRibbonTail(group, 0, -0.02, pommelZ + 0.03, 0x4b2248, 0.26, 0.055);
      } else {
        const gem = makeEquipMesh(new THREE.OctahedronGeometry(0.044, 0), accentMat, false);
        gem.position.set(0, 0.032, 0.01);
        const pointPommel = makeEquipMesh(new THREE.ConeGeometry(0.046, 0.11, 5), trimMat);
        pointPommel.rotation.x = -Math.PI / 2;
        pointPommel.position.set(0, 0.02, pommelZ - 0.035);
        sub.add(gem);
        group.add(pointPommel);
      }
      group.add(sub);
      break;
    }

    case 'wpn_double_battleaxe':
    case 'wpn_halberd_axe':
    case 'wpn_rib_halberd':
    case 'wpn_lunar_glaive': {
      const isDouble = iconId === 'wpn_double_battleaxe';
      const isRib = iconId === 'wpn_rib_halberd';
      const isGlaive = iconId === 'wpn_lunar_glaive';
      const { shaft, topY, botY } = addLongShaft(
        isDouble ? 1.48 : 1.9,
        0.035,
        isRib ? boneMat : gripMat,
        isDouble ? 0.24 : 0.29
      );

      if (isGlaive) {
        // Ornate silver socket collar at topY + swept barbed blade with glowing moon orb inside crescent cutout
        const collar = makeEquipMesh(new THREE.CylinderGeometry(0.056, 0.044, 0.14, 8), trimMat);
        collar.position.y = topY - 0.04;
        const glaiveGeo = makeExtrudedBlade(
          [
            [-0.045, 0],
            [0.05, 0],
            [0.11, 0.16],
            [0.04, 0.28],
            [0.14, 0.42],
            [0.18, 0.62],
            [0.02, 0.78],
            [-0.075, 0.48],
            [-0.03, 0.24],
            [-0.09, 0.14],
          ],
          0.026
        );
        const blade = makeEquipMesh(glaiveGeo, primaryMat);
        blade.position.set(0, topY, 0);
        const moonOrb = makeEquipMesh(new THREE.SphereGeometry(0.052, 8, 8), accentMat, false);
        moonOrb.position.set(0.075, topY + 0.36, 0);
        const moonCrescent = makeEquipMesh(
          new THREE.TorusGeometry(0.068, 0.015, 5, 10, Math.PI * 1.25),
          trimMat
        );
        moonCrescent.position.copy(moonOrb.position);
        moonCrescent.rotation.z = Math.PI * 0.4;
        const buttCrystal = makeEquipMesh(new THREE.OctahedronGeometry(0.048, 0), accentMat, false);
        buttCrystal.position.y = botY - 0.14;
        shaft.add(collar, blade, moonOrb, moonCrescent, buttCrystal);
      } else {
        const headY = topY - 0.16;
        const collar = makeEquipMesh(new THREE.CylinderGeometry(0.065, 0.055, 0.2, 8), trimMat);
        collar.position.y = headY;
        shaft.add(collar);

        // Crescent sweeping axe blade anchored cleanly into collar
        const axeHeadGeo = makeExtrudedBlade(
          [
            [0.02, -0.11],
            [0.24, -0.22],
            [0.39, -0.34],
            [0.45, 0],
            [0.39, 0.34],
            [0.24, 0.22],
            [0.02, 0.11],
          ],
          0.026
        );
        const rightAxe = makeEquipMesh(axeHeadGeo, primaryMat);
        rightAxe.position.set(0, headY, 0);
        shaft.add(rightAxe);

        if (isDouble) {
          const leftAxe = makeEquipMesh(axeHeadGeo, primaryMat);
          leftAxe.rotation.y = Math.PI;
          leftAxe.position.set(0, headY, 0);
          const topSpike = makeEquipMesh(new THREE.ConeGeometry(0.052, 0.24, 6), trimMat);
          topSpike.position.y = topY + 0.08;
          shaft.add(leftAxe, topSpike);
        } else if (isRib) {
          // Central skull socket + top bone spear + 4 arched ivory ribs fanning out opposite the axe blade
          addStylizedSkull(shaft, 0, headY + 0.02, 0.03, 0.88, boneMat, true);
          const boneTip = makeEquipMesh(new THREE.ConeGeometry(0.048, 0.32, 5), boneMat);
          boneTip.position.y = topY + 0.12;
          shaft.add(boneTip);
          for (let r = 0; r < 4; r++) {
            const ribShape = makeExtrudedBlade(
              [
                [0, -0.02],
                [-0.18, 0.08],
                [-0.32 - r * 0.015, 0.02],
                [-0.37 - r * 0.015, -0.12],
                [-0.28 - r * 0.015, -0.02],
                [-0.16, 0.03],
                [0, -0.06],
              ],
              0.024,
              0.006
            );
            const ribMesh = makeEquipMesh(ribShape, boneMat);
            ribMesh.position.set(-0.02, headY - 0.12 + r * 0.085, 0);
            shaft.add(ribMesh);
          }
          addRibbonTail(shaft, 0, headY - 0.24, 0.03, 0x4b2248, 0.36, 0.07);
        } else {
          // Halberd: tall diamond top spear tip + hooked downward rear armor-piercing beak
          const spearGeo = makeExtrudedBlade(
            [
              [-0.055, 0],
              [0.055, 0],
              [0.068, 0.12],
              [0, 0.42],
              [-0.068, 0.12],
            ],
            0.024
          );
          const spear = makeEquipMesh(spearGeo, primaryMat);
          spear.position.set(0, topY - 0.06, 0);
          const beakGeo = makeExtrudedBlade(
            [
              [0, 0.04],
              [-0.22, 0.08],
              [-0.3, -0.08],
              [-0.18, -0.01],
              [0, -0.04],
            ],
            0.022
          );
          const beak = makeEquipMesh(beakGeo, trimMat);
          beak.position.set(-0.02, headY + 0.02, 0);
          shaft.add(spear, beak);
        }
      }
      break;
    }

    case 'wpn_sun_warhammer':
    case 'wpn_sapphire_hammer': {
      const isSapphire = iconId === 'wpn_sapphire_hammer';
      const { shaft, topY, botY } = addLongShaft(1.42, 0.038, gripMat, 0.24);
      const headY = topY - 0.14;
      const headMat = isSapphire ? accentMat : primaryMat;

      // Twin chamfered octagonal hammer heads + ornate brass collar band
      const hammerHead = makeEquipMesh(
        new THREE.CylinderGeometry(0.165, 0.165, 0.54, 8),
        headMat,
        !isSapphire
      );
      hammerHead.rotation.z = Math.PI / 2;
      hammerHead.position.y = headY;

      for (const sx of [-0.27, 0.27]) {
        const faceCap = makeEquipMesh(
          new THREE.CylinderGeometry(0.12, 0.165, 0.055, 8),
          isSapphire ? accentMat : trimMat,
          !isSapphire
        );
        faceCap.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
        faceCap.position.set(sx, headY, 0);
        shaft.add(faceCap);
      }

      const band = makeEquipMesh(new THREE.BoxGeometry(0.22, 0.34, 0.34), trimMat);
      band.position.y = headY;
      const topSpike = makeEquipMesh(new THREE.ConeGeometry(0.06, 0.18, 6), trimMat);
      topSpike.position.y = headY + 0.24;

      for (const sz of [-0.18, 0.18]) {
        if (isSapphire) {
          const gem = makeEquipMesh(new THREE.OctahedronGeometry(0.095, 0), accentMat, false);
          gem.position.set(0, headY, sz);
          shaft.add(gem);
        } else {
          // 8-pointed golden sun star emblem on both broad faces
          for (let r = 0; r < 4; r++) {
            const rayBar = makeEquipMesh(new THREE.BoxGeometry(0.19, 0.032, 0.025), accentMat, false);
            rayBar.position.set(0, headY, sz);
            rayBar.rotation.z = (r * Math.PI) / 4;
            shaft.add(rayBar);
          }
          const sunHub = makeEquipMesh(new THREE.SphereGeometry(0.052, 8, 8), trimMat);
          sunHub.position.set(0, headY, sz);
          shaft.add(sunHub);
        }
      }

      if (isSapphire) {
        const botGem = makeEquipMesh(new THREE.OctahedronGeometry(0.06, 0), accentMat, false);
        botGem.position.y = botY - 0.14;
        shaft.add(botGem);
      }

      shaft.add(hammerHead, band, topSpike);
      break;
    }

    case 'wpn_flanged_mace':
    case 'wpn_skull_mace':
    case 'wpn_sun_scepter':
    case 'wpn_spine_club': {
      const isSpine = iconId === 'wpn_spine_club';
      const { shaft, topY, botY } = addLongShaft(
        isSpine ? 1.32 : 1.24,
        0.035,
        isSpine ? boneMat : gripMat,
        0.24
      );
      if (isSpine) {
        for (let v = 0; v < 6; v++) {
          const vy = botY + 0.56 + v * 0.135;
          const vert = makeEquipMesh(
            new THREE.CylinderGeometry(0.068 + v * 0.008, 0.06 + v * 0.008, 0.105, 7),
            boneMat
          );
          vert.position.y = vy;
          const ridge = makeEquipMesh(new THREE.BoxGeometry(0.038, 0.08, 0.18 + v * 0.012), boneMat);
          ridge.position.y = vy;
          const spurL = makeEquipMesh(new THREE.ConeGeometry(0.026, 0.125, 4), boneMat);
          spurL.rotation.z = Math.PI / 2.2;
          spurL.position.set(-0.088, vy, 0);
          const spurR = spurL.clone();
          spurR.rotation.z = -Math.PI / 2.2;
          spurR.position.x = 0.088;
          shaft.add(vert, ridge, spurL, spurR);
        }
        addStylizedSkull(shaft, 0, botY - 0.04, 0, 0.52, boneMat, false);
      } else if (iconId === 'wpn_skull_mace') {
        const headY = topY + 0.08;
        const halo = makeEquipMesh(new THREE.TorusGeometry(0.19, 0.032, 6, 12), primaryMat);
        halo.position.y = headY;
        const sk = addStylizedSkull(shaft, 0, headY, 0, 1.12, boneMat, true);
        for (const side of [-1, 1]) {
          const horn = makeEquipMesh(new THREE.ConeGeometry(0.026, 0.13, 5), boneMat);
          horn.position.set(side * 0.085, 0.11, 0);
          horn.rotation.z = -side * 0.48;
          sk.add(horn);
        }
        for (let s = 0; s < 8; s++) {
          const ang = (s * Math.PI * 2) / 8;
          const sp = makeEquipMesh(new THREE.ConeGeometry(0.026, 0.12, 4), trimMat);
          sp.position.set(Math.cos(ang) * 0.24, headY + Math.sin(ang) * 0.24, 0);
          sp.rotation.z = ang - Math.PI / 2;
          shaft.add(sp);
        }
        shaft.add(halo);
      } else if (iconId === 'wpn_sun_scepter') {
        const headY = topY + 0.09;
        // Dark obsidian notched wheel disc framing bright 12-ray golden sun medallion & amber core
        const obsidianDisc = makeEquipMesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.085, 12),
          primaryMat
        );
        obsidianDisc.rotation.x = Math.PI / 2;
        obsidianDisc.position.y = headY;
        const goldRing = makeEquipMesh(new THREE.TorusGeometry(0.17, 0.028, 6, 14), trimMat);
        goldRing.position.y = headY;
        const sunCore = makeEquipMesh(new THREE.SphereGeometry(0.105, 10, 10), accentMat, false);
        sunCore.position.y = headY;
        shaft.add(obsidianDisc, goldRing, sunCore);
        for (let s = 0; s < 12; s++) {
          const ang = (s * Math.PI * 2) / 12;
          const ray = makeEquipMesh(new THREE.ConeGeometry(0.024, 0.12, 4), trimMat);
          ray.position.set(Math.cos(ang) * 0.23, headY + Math.sin(ang) * 0.23, 0);
          ray.rotation.z = ang - Math.PI / 2;
          shaft.add(ray);
        }
      } else {
        // Gothic flanged mace with stepped winged flanges + ribbed bronze collars + top peak
        const headY = topY - 0.08;
        const core = makeEquipMesh(new THREE.CylinderGeometry(0.068, 0.056, 0.3, 8), primaryMat);
        core.position.y = headY;
        const topSpike = makeEquipMesh(new THREE.ConeGeometry(0.046, 0.16, 6), trimMat);
        topSpike.position.y = headY + 0.21;
        shaft.add(core, topSpike);

        const flangeGeo = makeExtrudedBlade(
          [
            [0.04, -0.14],
            [0.12, -0.1],
            [0.165, 0.04],
            [0.11, 0.14],
            [0.04, 0.14],
          ],
          0.02,
          0.005
        );
        for (let f = 0; f < 6; f++) {
          const ang = (f * Math.PI * 2) / 6;
          const flange = makeEquipMesh(flangeGeo, primaryMat);
          flange.position.y = headY;
          flange.rotation.y = ang;
          shaft.add(flange);
        }
        for (const rY of [headY - 0.22, headY - 0.36]) {
          const band = makeEquipMesh(new THREE.TorusGeometry(0.042, 0.014, 5, 10), trimMat);
          band.rotation.x = Math.PI / 2;
          band.position.y = rY;
          shaft.add(band);
        }
      }
      break;
    }

    case 'wpn_triple_flail':
    case 'wpn_soul_censer': {
      const isCenser = iconId === 'wpn_soul_censer';
      const { shaft, topY } = addLongShaft(1.02, 0.034, gripMat, 0.26);
      const ringPos = new THREE.Vector3(0, topY + 0.05, 0);
      const ring = makeEquipMesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), trimMat);
      ring.position.copy(ringPos);
      shaft.add(ring);

      if (isCenser) {
        // Gravity in pitched shaftGroup pulls toward (0, -0.38, +0.92), so censer hangs forward-down cleanly!
        const censerPos = new THREE.Vector3(0, topY - 0.18, 0.56);
        const capLoopPos = censerPos.clone().add(new THREE.Vector3(0, 0.086, -0.213));
        addChainBetween(shaft, ringPos, capLoopPos, 7, 0.025, primaryMat);

        const lanternGroup = new THREE.Group();
        lanternGroup.position.copy(censerPos);
        // Align lantern upright with world gravity (-Y) by counter-rotating pitch
        lanternGroup.rotation.x = -Math.PI / 2.65;

        const baseCup = makeEquipMesh(new THREE.CylinderGeometry(0.095, 0.06, 0.065, 6), trimMat);
        baseCup.position.y = -0.13;
        const finial = makeEquipMesh(new THREE.ConeGeometry(0.045, 0.12, 6), trimMat);
        finial.rotation.x = Math.PI;
        finial.position.y = -0.21;
        const roof = makeEquipMesh(new THREE.ConeGeometry(0.118, 0.11, 6), trimMat);
        roof.position.y = 0.16;
        const roofLoop = makeEquipMesh(new THREE.TorusGeometry(0.034, 0.011, 5, 8), trimMat);
        roofLoop.position.y = 0.23;
        const soulFlame = makeEquipMesh(new THREE.OctahedronGeometry(0.088, 0), accentMat, false);
        soulFlame.scale.set(0.85, 1.3, 0.85);
        lanternGroup.add(baseCup, finial, roof, roofLoop, soulFlame);

        for (let r = 0; r < 6; r++) {
          const ang = (r * Math.PI * 2) / 6;
          const rib = makeEquipMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 5), primaryMat);
          rib.position.set(Math.cos(ang) * 0.095, 0.01, Math.sin(ang) * 0.095);
          lanternGroup.add(rib);
        }
        shaft.add(lanternGroup);
      } else {
        // 3 chains hanging forward-down in staggered depths, zero chain-ball gaps, gold star medallions
        const drops = [
          { ox: -0.15, drop: 0.36 },
          { ox: 0.0, drop: 0.5 },
          { ox: 0.15, drop: 0.38 },
        ];
        drops.forEach(({ ox, drop }) => {
          const ballPos = new THREE.Vector3(ox, topY + 0.05 - drop * 0.38, drop * 0.92);
          const chainEnd = ballPos.clone().lerp(ringPos, 0.18);
          addChainBetween(shaft, ringPos, chainEnd, 5, 0.022, primaryMat);

          const ball = makeEquipMesh(new THREE.DodecahedronGeometry(0.082, 0), primaryMat);
          ball.position.copy(ballPos);
          shaft.add(ball);

          for (const [sx, sy, sz] of [
            [0.095, 0, 0],
            [-0.095, 0, 0],
            [0, 0, 0.095],
            [0, -0.095, 0],
          ]) {
            const sp = makeEquipMesh(new THREE.ConeGeometry(0.022, 0.075, 4), trimMat);
            sp.position.set(ballPos.x + sx, ballPos.y + sy, ballPos.z + sz);
            sp.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              new THREE.Vector3(sx, sy, sz).normalize()
            );
            shaft.add(sp);
          }

          const star = makeEquipMesh(new THREE.OctahedronGeometry(0.036, 0), trimMat);
          star.position.set(ballPos.x, ballPos.y + 0.068, ballPos.z + 0.04);
          shaft.add(star);
        });
      }
      break;
    }

    case 'wpn_skull_scythe':
    case 'wpn_frost_sickle':
    case 'wpn_raven_pick': {
      const isFrost = iconId === 'wpn_frost_sickle';
      const isRaven = iconId === 'wpn_raven_pick';
      const { shaft, topY, botY } = addLongShaft(
        isFrost ? 1.12 : 1.88,
        0.035,
        iconId === 'wpn_skull_scythe' ? boneMat : gripMat,
        isFrost ? 0.24 : 0.29
      );

      if (isFrost) {
        const collar = makeEquipMesh(new THREE.CylinderGeometry(0.055, 0.044, 0.16, 8), trimMat);
        collar.position.y = topY - 0.02;
        const sapGem = makeEquipMesh(new THREE.OctahedronGeometry(0.055, 0), accentMat, false);
        sapGem.position.set(0, topY - 0.02, 0.048);

        // True tapered crescent moon sickle blade sweeping out from collar
        const sickleGeo = makeExtrudedBlade(
          [
            [-0.04, 0],
            [0.05, 0.02],
            [0.12, 0.22],
            [0.04, 0.44],
            [-0.18, 0.56],
            [-0.44, 0.48],
            [-0.6, 0.24],
            [-0.56, 0.04],
            [-0.44, 0.24],
            [-0.24, 0.38],
            [-0.04, 0.34],
            [0.01, 0.18],
          ],
          0.026
        );
        const blade = makeEquipMesh(sickleGeo, accentMat, false);
        blade.position.set(0, topY + 0.02, 0);

        // Hanging crystal icicles + dangling diamond crystal pommel
        for (const [ix, iy, h] of [
          [-0.22, topY + 0.36, 0.14],
          [-0.42, topY + 0.25, 0.18],
          [-0.08, topY + 0.15, 0.12],
        ]) {
          const icicle = makeEquipMesh(new THREE.ConeGeometry(0.024, h, 4), accentMat, false);
          icicle.rotation.x = Math.PI;
          icicle.position.set(ix, iy, 0);
          shaft.add(icicle);
        }
        const dangGem = makeEquipMesh(new THREE.OctahedronGeometry(0.045, 0), accentMat, false);
        dangGem.position.y = botY - 0.15;
        shaft.add(collar, sapGem, blade, dangGem);
      } else if (isRaven) {
        const headY = topY - 0.08;
        // Dark metallic raven cranium with hollow dark eye socket
        const sk = addStylizedSkull(shaft, 0, headY, 0, 1.0, primaryMat, false);
        sk.scale.set(0.85, 0.95, 1.1);
        const beakGeo = makeExtrudedBlade(
          [
            [0, 0.08],
            [-0.28, 0.05],
            [-0.5, -0.14],
            [-0.36, -0.02],
            [0, -0.06],
          ],
          0.032
        );
        const beak = makeEquipMesh(beakGeo, primaryMat);
        beak.position.set(0, headY, 0);

        // 5 fanned dark raven wing feathers on the back counterweight
        const featherMat = makeExtraMat({ color: 0x241e2c, roughness: 0.72, metalness: 0.25 });
        for (let f = 0; f < 5; f++) {
          const fGeo = makeExtrudedBlade(
            [
              [0, -0.02],
              [0.34 - f * 0.025, 0.03],
              [0.39 - f * 0.025, 0],
              [0.02, -0.04],
            ],
            0.016,
            0.004
          );
          const feather = makeEquipMesh(fGeo, featherMat);
          feather.position.set(0.04, headY + 0.04, 0);
          feather.rotation.z = 0.35 - f * 0.26;
          shaft.add(feather);
        }
        addRibbonTail(shaft, 0, headY - 0.2, 0.03, 0x4b2248, 0.34, 0.065);
        shaft.add(beak);
      } else {
        // Skull Scythe: bone vertebra knots down shaft + horned skull socket + sweeping serrated scythe blade + purple ribbons
        const headY = topY - 0.06;
        for (let k = 0; k < 4; k++) {
          const knot = makeEquipMesh(new THREE.CylinderGeometry(0.054, 0.05, 0.08, 6), boneMat);
          knot.position.y = botY + 0.55 + k * 0.34;
          shaft.add(knot);
        }
        const sk = addStylizedSkull(shaft, 0, headY, 0.02, 1.08, boneMat, true);
        for (const sx of [-1, 1]) {
          const horn = makeEquipMesh(new THREE.ConeGeometry(0.028, 0.16, 5), boneMat);
          horn.position.set(sx * 0.09, 0.11, -0.01);
          horn.rotation.z = -sx * 0.55;
          sk.add(horn);
        }
        const scytheGeo = makeExtrudedBlade(
          [
            [0.02, 0.09],
            [-0.36, 0.18],
            [-0.72, 0.16],
            [-0.95, -0.05],
            [-0.98, -0.44],
            [-0.82, -0.14],
            [-0.56, 0.02],
            [-0.24, 0.03],
            [0, -0.07],
          ],
          0.026
        );
        const blade = makeEquipMesh(scytheGeo, primaryMat);
        blade.position.set(0, headY + 0.02, 0);
        addRibbonTail(shaft, 0, headY - 0.22, 0.03, 0x4b2248, 0.38, 0.07);
        shaft.add(blade);
      }
      break;
    }

    case 'wpn_bone_trident':
    case 'wpn_storm_trident':
    case 'wpn_ember_spear': {
      const isEmber = iconId === 'wpn_ember_spear';
      const isStorm = iconId === 'wpn_storm_trident';
      const { shaft, topY, botY } = addLongShaft(
        1.92,
        0.034,
        iconId === 'wpn_bone_trident' ? boneMat : gripMat,
        0.29
      );

      if (isEmber) {
        const collar = makeEquipMesh(new THREE.CylinderGeometry(0.068, 0.048, 0.15, 8), trimMat);
        collar.position.y = topY - 0.02;
        const outerSpearGeo = makeExtrudedBlade(
          [
            [-0.065, 0],
            [0.065, 0],
            [0.125, 0.16],
            [0.075, 0.34],
            [0, 0.64],
            [-0.075, 0.34],
            [-0.125, 0.16],
          ],
          0.028
        );
        const outerHead = makeEquipMesh(outerSpearGeo, primaryMat);
        outerHead.position.set(0, topY + 0.02, 0);

        // Glowing molten-ember rune core inset inside dark obsidian spear wings
        const coreGeo = makeExtrudedBlade(
          [
            [-0.035, 0.06],
            [0.035, 0.06],
            [0.055, 0.24],
            [0, 0.52],
            [-0.055, 0.24],
          ],
          0.034,
          0.005
        );
        const coreHead = makeEquipMesh(coreGeo, accentMat, false);
        coreHead.position.set(0, topY + 0.02, 0);

        const amberButt = makeEquipMesh(new THREE.OctahedronGeometry(0.055, 0), accentMat, false);
        amberButt.position.y = botY - 0.14;
        shaft.add(collar, outerHead, coreHead, amberButt);
      } else {
        const tineMat = isStorm ? trimMat : boneMat;
        const headY = topY - 0.05;

        if (isStorm) {
          const collar = makeEquipMesh(new THREE.CylinderGeometry(0.062, 0.044, 0.15, 8), trimMat);
          collar.position.y = headY;
          addRibbonTail(shaft, 0.03, headY - 0.15, 0.03, 0x1d4ed8, 0.42, 0.065);
          shaft.add(collar);
        } else {
          addStylizedSkull(shaft, 0, headY + 0.02, 0.02, 0.82, boneMat, true);
          addRibbonTail(shaft, 0, headY - 0.16, 0.03, 0x4b2248, 0.36, 0.065);
        }

        // Curved barbed U-fork outer prongs + barbed center spearhead all emerging cleanly from headY + 0.05
        const centerGeo = makeExtrudedBlade(
          [
            [-0.038, 0],
            [0.038, 0],
            [0.06, 0.24],
            [0, 0.58],
            [-0.06, 0.24],
          ],
          0.024
        );
        const centerTine = makeEquipMesh(centerGeo, tineMat);
        centerTine.position.set(0, headY + 0.04, 0);
        shaft.add(centerTine);

        for (const sx of [-1, 1]) {
          const prongGeo = makeExtrudedBlade(
            [
              [0, 0],
              [sx * 0.14, 0.04],
              [sx * 0.24, 0.18],
              [sx * 0.21, 0.44],
              [sx * 0.13, 0.32],
              [sx * 0.16, 0.18],
              [sx * 0.06, 0.08],
              [0, 0.07],
            ],
            0.022
          );
          const prong = makeEquipMesh(prongGeo, tineMat);
          prong.position.set(0, headY + 0.04, 0);
          shaft.add(prong);
        }

        if (isStorm) {
          addChainBetween(
            shaft,
            new THREE.Vector3(-0.18, headY + 0.34, 0),
            new THREE.Vector3(0, headY + 0.42, 0.02),
            3,
            0.012,
            accentMat
          );
          addChainBetween(
            shaft,
            new THREE.Vector3(0, headY + 0.42, 0.02),
            new THREE.Vector3(0.18, headY + 0.34, 0),
            3,
            0.012,
            accentMat
          );
        }
      }
      break;
    }

    case 'wpn_flame_blade': {
      const { guardZ, pommelZ } = addHandle(0.32, -0.06, 0.034);
      const sw = new THREE.Group();
      sw.position.set(0, 0.02, guardZ);
      sw.rotation.z = 0.38;

      const flameGeo = makeExtrudedBlade(
        [
          [-0.065, 0],
          [0.065, 0],
          [0.115, 0.24],
          [0.04, 0.46],
          [0.125, 0.74],
          [0.045, 0.98],
          [0.135, 1.32],
          [-0.025, 1.06],
          [-0.1, 0.78],
          [-0.03, 0.5],
          [-0.105, 0.25],
        ],
        0.024
      );
      const blade = makeEquipMesh(flameGeo, accentMat, false);
      blade.rotation.x = Math.PI / 2;

      const guardGeo = makeExtrudedBlade(
        [
          [-0.22, 0.08],
          [-0.11, -0.02],
          [0, -0.04],
          [0.11, -0.02],
          [0.22, 0.08],
          [0.16, 0.11],
          [0, 0.04],
          [-0.16, 0.11],
        ],
        0.048,
        0.01
      );
      const guard = makeEquipMesh(guardGeo, trimMat);
      guard.rotation.x = Math.PI / 2;
      const coreGem = makeEquipMesh(new THREE.OctahedronGeometry(0.048, 0), accentMat, false);
      coreGem.position.set(0, 0.032, 0.02);
      const emberPommel = makeEquipMesh(new THREE.OctahedronGeometry(0.05, 0), accentMat, false);
      emberPommel.position.set(0, 0.02, pommelZ - 0.02);
      sw.add(blade, guard, coreGem);
      group.add(sw, emberPommel);
      break;
    }

    case 'wpn_oak_staff': {
      const { shaft, topY } = addLongShaft(1.88, 0.04, gripMat, 0.29);
      const leafMat = makeExtraMat({
        color: 0x5c9a1a,
        emissive: 0x2f540f,
        emissiveIntensity: 0.35,
        roughness: 0.68,
      });
      const acornMat = makeExtraMat({
        color: 0xc28a38,
        roughness: 0.48,
        metalness: 0.2,
      });

      // Helical climbing green ivy vine wrapping the wooden staff shaft
      for (let v = 0; v < 8; v++) {
        const ang = v * 1.1;
        const vy = -0.35 + v * 0.16;
        const vineNode = makeEquipMesh(new THREE.DodecahedronGeometry(0.042, 0), leafMat);
        vineNode.position.set(Math.cos(ang) * 0.044, vy, Math.sin(ang) * 0.044);
        shaft.add(vineNode);
      }

      // 3 twisting gnarled wooden top boughs cradling green oak foliage clusters & golden acorns
      for (let b = 0; b < 3; b++) {
        const ang = (b * Math.PI * 2) / 3;
        const branch = makeEquipMesh(new THREE.CylinderGeometry(0.02, 0.034, 0.28, 6), gripMat);
        branch.position.set(Math.cos(ang) * 0.08, topY + 0.09, Math.sin(ang) * 0.08);
        branch.rotation.z = -Math.cos(ang) * 0.55;
        branch.rotation.x = Math.sin(ang) * 0.55;

        const foliage = makeEquipMesh(new THREE.DodecahedronGeometry(0.135, 0), leafMat);
        foliage.scale.set(1.25, 0.8, 1.1);
        foliage.position.set(Math.cos(ang) * 0.16, topY + 0.21, Math.sin(ang) * 0.16);

        const acorn = makeEquipMesh(new THREE.SphereGeometry(0.036, 7, 7), acornMat);
        acorn.scale.set(0.85, 1.3, 0.85);
        acorn.position.set(Math.cos(ang) * 0.13, topY + 0.07, Math.sin(ang) * 0.13);
        shaft.add(branch, foliage, acorn);
      }
      const centerCanopy = makeEquipMesh(new THREE.DodecahedronGeometry(0.15, 0), leafMat);
      centerCanopy.scale.set(1.2, 0.85, 1.2);
      centerCanopy.position.y = topY + 0.27;
      shaft.add(centerCanopy);
      break;
    }

    case 'wpn_void_twinblade': {
      // Shift grip slightly forward on 1.66m shaft and place slightly outward x=+0.05 so rear blade clears shoulder cleanly
      const { shaft, topY, botY } = addLongShaft(1.66, 0.033, gripMat, 0.42, 0.05, false);
      const crescentGeo = makeExtrudedBlade(
        [
          [-0.04, 0],
          [0.04, 0],
          [0.17, 0.06],
          [0.24, 0.26],
          [0.14, 0.15],
          [0.06, 0.12],
          [-0.06, 0.12],
          [-0.14, 0.15],
          [-0.24, 0.26],
          [-0.17, 0.06],
        ],
        0.024
      );
      for (const [endY, dir] of [
        [topY, 1],
        [botY, -1],
      ] as const) {
        const collar = makeEquipMesh(new THREE.CylinderGeometry(0.054, 0.042, 0.11, 8), trimMat);
        collar.position.y = endY;
        const orb = makeEquipMesh(new THREE.OctahedronGeometry(0.068, 0), accentMat, false);
        orb.position.y = endY + dir * 0.16;
        const blades = makeEquipMesh(crescentGeo, accentMat, false);
        blades.position.y = endY + dir * 0.05;
        if (dir < 0) blades.rotation.z = Math.PI;
        shaft.add(collar, orb, blades);
      }
      break;
    }

    case 'wpn_skeletal_claw':
    case 'wpn_rose_gauntlet': {
      const isRose = iconId === 'wpn_rose_gauntlet';
      const cuffMat = isRose ? trimMat : primaryMat;
      const bodyMat = isRose ? accentMat : trimMat;
      const clawMat = isRose ? trimMat : boneMat;

      // Forearm cuff positioned BACKWARD (-Z from weaponPivot) so it cleanly sheaths wrist & forearm!
      const cuff = makeEquipMesh(new THREE.CylinderGeometry(0.098, 0.112, 0.28, 8), cuffMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.01, -0.11);
      const cuffRim = makeEquipMesh(new THREE.TorusGeometry(0.104, 0.016, 5, 10), trimMat);
      cuffRim.position.set(0, 0.01, -0.24);

      const knuckleBridge = makeEquipMesh(new THREE.BoxGeometry(0.18, 0.135, 0.14), bodyMat, !isRose);
      knuckleBridge.position.set(0, 0.01, 0.07);
      group.add(cuff, cuffRim, knuckleBridge);

      if (isRose) {
        // Faceted rose-quartz finger plates + golden lattice strips + green vine & blooming pink roses on cuff
        const vineMat = makeExtraMat({ color: 0x4b7c2e, roughness: 0.72 });
        const roseMat = makeExtraMat({
          color: 0xf472b6,
          emissive: 0xbe185d,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        });
        const vineRing = makeEquipMesh(new THREE.TorusGeometry(0.106, 0.018, 5, 12), vineMat);
        vineRing.position.set(0, 0.01, -0.14);
        group.add(vineRing);

        for (const [rx, ry, rz] of [
          [0.09, 0.075, -0.12],
          [-0.07, 0.085, -0.16],
          [0.02, -0.08, -0.15],
        ]) {
          const rose = makeEquipMesh(new THREE.DodecahedronGeometry(0.044, 0), roseMat, false);
          rose.position.set(rx, ry, rz);
          group.add(rose);
        }

        for (let f = -1.5; f <= 1.5; f += 1) {
          const finger = makeEquipMesh(new THREE.BoxGeometry(0.04, 0.06, 0.15), accentMat, false);
          finger.position.set(f * 0.044, 0.005, 0.19);
          finger.rotation.x = 0.25;
          const lattice = makeEquipMesh(new THREE.BoxGeometry(0.044, 0.018, 0.16), clawMat);
          lattice.position.set(f * 0.044, 0.032, 0.19);
          lattice.rotation.x = 0.25;
          group.add(finger, lattice);
        }
      } else {
        // Carved skull badge on top of forearm cuff + 4 articulated skeletal finger talons + thumb talon
        const cuffSkull = addStylizedSkull(group, 0, 0.09, -0.1, 0.56, boneMat, false);
        cuffSkull.rotation.x = -Math.PI / 2;

        const talonGeo = makeExtrudedBlade(
          [
            [-0.018, 0],
            [0.018, 0],
            [0.02, 0.1],
            [0.042, 0.24],
            [0.005, 0.14],
            [-0.018, 0.08],
          ],
          0.022,
          0.004
        );
        for (let f = -1.5; f <= 1.5; f += 1) {
          const prox = makeEquipMesh(new THREE.CylinderGeometry(0.017, 0.02, 0.12, 6), clawMat);
          prox.rotation.x = Math.PI / 2 + 0.15;
          prox.position.set(f * 0.046, 0.01, 0.18);
          const talon = makeEquipMesh(talonGeo, primaryMat);
          orientSwordBlade(talon, -Math.PI / 2);
          talon.position.set(f * 0.048, -0.01, 0.22);
          group.add(prox, talon);
        }
        const thumbTalon = makeEquipMesh(talonGeo, primaryMat);
        orientSwordBlade(thumbTalon, -Math.PI / 2);
        thumbTalon.position.set(-0.11, -0.02, 0.11);
        thumbTalon.rotation.y = -0.45;
        group.add(thumbTalon);
      }
      break;
    }

    default: {
      const { guardZ } = addHandle(0.32, -0.06, 0.034);
      const blade = makeEquipMesh(
        makeExtrudedBlade([
          [-0.06, 0],
          [0.06, 0],
          [0.075, 1.0],
          [0, 1.28],
          [-0.075, 1.0],
        ]),
        primaryMat
      );
      orientSwordBlade(blade, 0.36);
      blade.position.set(0, 0.02, guardZ);
      const guard = makeEquipMesh(new THREE.BoxGeometry(0.38, 0.07, 0.08), trimMat);
      guard.rotation.z = 0.36;
      guard.position.set(0, 0.02, guardZ);
      group.add(blade, guard);
      break;
    }
  }

  sizeWeapon(group,weaponLimits[iconId]??[1.1,.35],
    new THREE.Vector3().fromArray(group.userData.gripCenter??[0,.02,-.06]),
    new THREE.Vector3().fromArray(group.userData.gripAxis??[0,0,1]));
  quarterTurnWeapon(group);
  return { group, baseMats, accentMats };
}

export function buildEquippedHelmetGroup(
  helmet: LootItem | null,
  heroClass: HeroClassId,
  textures: DungeonTextureSet,
  classHelmMat: THREE.MeshStandardMaterial,
  classHelmTrimMat: THREE.MeshStandardMaterial,
  classGlowMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  baseMats: THREE.MeshStandardMaterial[];
  accentMats: THREE.MeshStandardMaterial[];
} {
  const group = new THREE.Group();
  const baseMats: THREE.MeshStandardMaterial[] = [];
  const accentMats: THREE.MeshStandardMaterial[] = [];

  if (!helmet) {
    // Class default hood / helm silhouette
    if (heroClass === 'warrior') {
      const darkVisorMat = new THREE.MeshStandardMaterial({
        color: 0x050507,
        roughness: 0.95,
        metalness: 0.05,
      });
      const warriorHelm = buildWarriorWingedHelmet(classHelmMat, classHelmTrimMat, darkVisorMat);
      group.add(warriorHelm);
      return { group, baseMats: [classHelmMat, classHelmTrimMat], accentMats: [] };
    } else if (heroClass === 'rogue') {
      const hoodPts = [
        new THREE.Vector2(0.275, -0.17),
        new THREE.Vector2(0.22, -0.04),
        new THREE.Vector2(0.23, 0.09),
        new THREE.Vector2(0.19, 0.2),
        new THREE.Vector2(0.08, 0.29),
        new THREE.Vector2(0.001, 0.32),
      ];
      const hoodGeo = new THREE.LatheGeometry(hoodPts, 16);
      hoodGeo.scale(1.0, 1.0, 1.18);
      const hood = makeEquipMesh(hoodGeo, classHelmMat);
      hood.rotation.x = -0.14;
      const mask = makeEquipMesh(
        new THREE.CylinderGeometry(0.175, 0.155, 0.15, 10, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
        classHelmTrimMat
      );
      mask.position.set(0, -0.055, 0.055);
      group.add(hood, mask);
      for (const sx of [-0.065, 0.065]) {
        const eye = makeEquipMesh(new THREE.BoxGeometry(0.048, 0.025, 0.04), classGlowMat, false);
        eye.position.set(sx, 0.035, 0.175);
        group.add(eye);
      }
    } else if (heroClass === 'mage') {
      const cowlPts = [
        new THREE.Vector2(0.28, -0.17),
        new THREE.Vector2(0.22, -0.02),
        new THREE.Vector2(0.24, 0.08),
        new THREE.Vector2(0.27, 0.12),
        new THREE.Vector2(0.17, 0.24),
        new THREE.Vector2(0.09, 0.42),
      ];
      const cowlGeo = new THREE.LatheGeometry(cowlPts, 16);
      cowlGeo.scale(1.02, 1.0, 1.12);
      const tip = makeEquipMesh(new THREE.ConeGeometry(0.092, 0.34, 10), classHelmMat);
      tip.position.set(0, 0.51, -0.11);
      tip.rotation.x = -0.58;
      const diadem = makeEquipMesh(new THREE.TorusGeometry(0.215, 0.024, 6, 16), classHelmTrimMat);
      diadem.rotation.x = Math.PI / 2 - 0.12;
      diadem.position.set(0, 0.1, 0.04);
      const gem = makeEquipMesh(new THREE.OctahedronGeometry(0.055, 0), classGlowMat, false);
      gem.position.set(0, 0.12, 0.25);
      group.add(makeEquipMesh(cowlGeo, classHelmMat), tip, diadem, gem);
      for (const sx of [-0.062, 0.062]) {
        const eye = makeEquipMesh(new THREE.SphereGeometry(0.024, 6, 6), classGlowMat, false);
        eye.position.set(sx, 0.02, 0.17);
        group.add(eye);
      }
    } else {
      const shroudPts = [
        new THREE.Vector2(0.28, -0.17),
        new THREE.Vector2(0.225, -0.03),
        new THREE.Vector2(0.235, 0.1),
        new THREE.Vector2(0.18, 0.24),
        new THREE.Vector2(0.001, 0.35),
      ];
      const shroudGeo = new THREE.LatheGeometry(shroudPts, 16);
      shroudGeo.scale(1.0, 1.0, 1.15);
      const shroud = makeEquipMesh(shroudGeo, classHelmMat);
      shroud.position.z = -0.03;
      const skullUpper = makeEquipMesh(new THREE.SphereGeometry(0.17, 12, 10), classHelmTrimMat);
      skullUpper.position.set(0, 0.03, 0.07);
      skullUpper.scale.set(0.92, 0.98, 1.05);
      const jaw = makeEquipMesh(new THREE.BoxGeometry(0.14, 0.11, 0.12), classHelmTrimMat);
      jaw.position.set(0, -0.08, 0.12);
      group.add(shroud, skullUpper, jaw);
      for (const side of [-1, 1]) {
        const horn = makeEquipMesh(new THREE.ConeGeometry(0.044, 0.3, 8), classHelmTrimMat);
        horn.position.set(side * 0.21, 0.2, 0.02);
        horn.rotation.z = -side * 0.55;
        const socket = makeEquipMesh(new THREE.SphereGeometry(0.032, 6, 6), classGlowMat, false);
        socket.position.set(side * 0.062, 0.025, 0.21);
        group.add(horn, socket);
      }
    }
    return { group, baseMats: [classHelmMat, classHelmTrimMat], accentMats: [] };
  }

  // Dedicated 3D helmet matching equipped helmet.iconId!
  const spec = getEquipmentVisualPalette(helmet, heroClass);
  const { bumpMap, bumpScale } = getFinishMaps(spec.finish, textures);
  const primaryCol = new THREE.Color(spec.primary).lerp(new THREE.Color(0xffffff), 0.38);

  const helmMat = new THREE.MeshStandardMaterial({
    color: primaryCol,
    bumpMap,
    bumpScale,
    metalness: spec.metalness,
    roughness: spec.roughness,
    envMapIntensity: spec.envIntensity,
    side: THREE.DoubleSide,
  });
  attachIconSwatchTexture(helmMat, helmet.iconId, spec);

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.trim,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.03,
    metalness: 0.84,
    roughness: 0.26,
    envMapIntensity: 1.8,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: spec.secondary,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.04,
    metalness: 0.18,
    roughness: 0.68,
    envMapIntensity: 1.2,
    side: THREE.DoubleSide,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.glow,
    emissive: spec.glow,
    emissiveIntensity: spec.glowIntensity,
    roughness: 0.2,
  });

  baseMats.push(helmMat, trimMat, secondaryMat);
  accentMats.push(accentMat);

  const addBaseDome = (openFace = true) => {
    const pts = [
      new THREE.Vector2(0.24, -0.14),
      new THREE.Vector2(0.215, -0.02),
      new THREE.Vector2(0.228, 0.08),
      new THREE.Vector2(0.21, 0.18),
      new THREE.Vector2(0.11, 0.26),
      new THREE.Vector2(0.001, 0.29),
    ];
    const geo = new THREE.LatheGeometry(pts, 16, openFace ? Math.PI * 0.24 : 0, openFace ? Math.PI * 1.52 : Math.PI * 2);
    geo.scale(0.98, 1.0, 1.12);
    const dome = makeEquipMesh(geo, helmMat);
    if (openFace) dome.rotation.y = Math.PI;
    group.add(dome);
  };

  switch (helmet.iconId) {
    case 'helm_iron_spangenhelm': {
      addBaseDome(true);
      const band = makeEquipMesh(new THREE.TorusGeometry(0.225, 0.022, 6, 16), trimMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(0.98, 1.12, 1);
      band.position.y = 0.06;
      const nasal = makeEquipMesh(new THREE.BoxGeometry(0.042, 0.2, 0.04), trimMat);
      nasal.position.set(0, 0.0, 0.245);
      const ridge = makeEquipMesh(new THREE.BoxGeometry(0.036, 0.07, 0.44), trimMat);
      ridge.position.set(0, 0.24, 0);
      group.add(band, nasal, ridge);
      break;
    }

    case 'helm_stitched_leather': {
      addBaseDome(true);
      const stitch = makeEquipMesh(new THREE.TorusGeometry(0.225, 0.015, 6, 16), trimMat);
      stitch.position.set(0, 0.05, 0);
      stitch.rotation.y = Math.PI / 2;
      group.add(stitch);
      break;
    }

    case 'helm_bronze_crested': {
      addBaseDome(true);
      const nasal = makeEquipMesh(new THREE.BoxGeometry(0.044, 0.19, 0.042), helmMat);
      nasal.position.set(0, -0.01, 0.24);
      const crest = makeEquipMesh(new THREE.BoxGeometry(0.07, 0.2, 0.48), secondaryMat);
      crest.position.set(0, 0.34, -0.04);
      const crestBase = makeEquipMesh(new THREE.BoxGeometry(0.05, 0.08, 0.38), trimMat);
      crestBase.position.set(0, 0.24, -0.02);
      group.add(nasal, crest, crestBase);
      break;
    }

    case 'helm_royal_turban': {
      const wrap = makeEquipMesh(new THREE.SphereGeometry(0.265, 14, 10), helmMat);
      wrap.scale.set(1.06, 0.84, 1.12);
      wrap.position.y = 0.12;
      const fold = makeEquipMesh(new THREE.TorusGeometry(0.245, 0.068, 8, 16), helmMat);
      fold.rotation.x = Math.PI / 2 + 0.12;
      fold.position.y = 0.1;
      const goldFront = makeEquipMesh(new THREE.CylinderGeometry(0.22, 0.2, 0.12, 10, 1, true, -Math.PI * 0.36, Math.PI * 0.72), trimMat);
      goldFront.position.set(0, 0.06, 0.03);
      const ruby = makeEquipMesh(new THREE.OctahedronGeometry(0.048, 0), accentMat, false);
      ruby.position.set(0, 0.09, 0.26);
      group.add(wrap, fold, goldFront, ruby);
      break;
    }

    case 'helm_crusader_greathelm': {
      const bucket = makeEquipMesh(new THREE.CylinderGeometry(0.235, 0.225, 0.42, 14), helmMat);
      bucket.scale.set(0.95, 1, 1.08);
      bucket.position.y = 0.04;
      const vCross = makeEquipMesh(new THREE.BoxGeometry(0.044, 0.38, 0.04), trimMat);
      vCross.position.set(0, 0.03, 0.24);
      const hCross = makeEquipMesh(new THREE.BoxGeometry(0.26, 0.04, 0.04), trimMat);
      hCross.position.set(0, 0.08, 0.24);
      const slit = makeEquipMesh(new THREE.BoxGeometry(0.22, 0.03, 0.03), accentMat, false);
      slit.position.set(0, 0.09, 0.245);
      group.add(bucket, vCross, hCross, slit);
      break;
    }

    case 'helm_antler_bark': {
      addBaseDome(true);
      const moss = makeEquipMesh(new THREE.DodecahedronGeometry(0.16, 0), secondaryMat);
      moss.scale.set(1.2, 0.65, 1.1);
      moss.position.set(0, 0.24, -0.02);
      group.add(moss);
      for (const side of [-1, 1]) {
        const beam = makeEquipMesh(new THREE.CylinderGeometry(0.026, 0.042, 0.36, 6), trimMat);
        beam.position.set(side * 0.25, 0.28, 0);
        beam.rotation.z = -side * 0.62;
        const fork = makeEquipMesh(new THREE.ConeGeometry(0.024, 0.22, 5), trimMat);
        fork.position.set(side * 0.34, 0.39, 0.05);
        fork.rotation.z = -side * 0.15;
        group.add(beam, fork);
      }
      break;
    }

    case 'helm_beast_skull': {
      const cranium = makeEquipMesh(new THREE.SphereGeometry(0.22, 12, 10), helmMat);
      cranium.scale.set(0.95, 0.92, 1.24);
      cranium.position.set(0, 0.08, 0.02);
      const snout = makeEquipMesh(new THREE.BoxGeometry(0.18, 0.13, 0.22), helmMat);
      snout.position.set(0, -0.02, 0.18);
      const warpaint = makeEquipMesh(new THREE.BoxGeometry(0.055, 0.18, 0.03), secondaryMat);
      warpaint.position.set(0, 0.12, 0.25);
      group.add(cranium, snout, warpaint);
      for (const side of [-1, 1]) {
        const fang = makeEquipMesh(new THREE.ConeGeometry(0.026, 0.13, 5), helmMat);
        fang.rotation.x = Math.PI;
        fang.position.set(side * 0.08, -0.1, 0.24);
        const eye = makeEquipMesh(new THREE.SphereGeometry(0.03, 6, 6), accentMat, false);
        eye.position.set(side * 0.07, 0.04, 0.22);
        group.add(fang, eye);
      }
      break;
    }

    case 'helm_crystal_crown': {
      addBaseDome(true);
      const diadem = makeEquipMesh(new THREE.TorusGeometry(0.22, 0.024, 6, 16), trimMat);
      diadem.rotation.x = Math.PI / 2;
      diadem.position.y = 0.09;
      group.add(diadem);
      for (const [cx, cy, cz, sc] of [
        [0, 0.24, 0.23, 1.15],
        [-0.14, 0.19, 0.18, 0.78],
        [0.14, 0.19, 0.18, 0.78],
      ]) {
        const shard = makeEquipMesh(new THREE.ConeGeometry(0.048 * sc, 0.18 * sc, 5), accentMat, false);
        shard.position.set(cx, cy, cz);
        group.add(shard);
      }
      break;
    }

    case 'helm_bronze_lamellar': {
      addBaseDome(true);
      const cord = makeEquipMesh(new THREE.TorusGeometry(0.23, 0.028, 6, 16), secondaryMat);
      cord.rotation.x = Math.PI / 2;
      cord.scale.set(0.98, 1.12, 1);
      cord.position.y = 0.05;
      const skirt = makeEquipMesh(
        new THREE.CylinderGeometry(0.23, 0.28, 0.16, 14, 1, true, Math.PI * 0.28, Math.PI * 1.44),
        helmMat
      );
      skirt.rotation.y = Math.PI;
      skirt.position.y = -0.08;
      group.add(cord, skirt);
      break;
    }

    case 'helm_winged_steel':
    default: {
      const darkVisorMat = new THREE.MeshStandardMaterial({
        color: 0x050507,
        roughness: 0.95,
        metalness: 0.05,
      });
      helmMat.flatShading = true;
      helmMat.needsUpdate = true;
      trimMat.flatShading = true;
      trimMat.needsUpdate = true;
      const warriorWinged = buildWarriorWingedHelmet(helmMat, trimMat, darkVisorMat);
      group.add(warriorWinged);
      break;
    }
  }

  return { group, baseMats, accentMats };
}
