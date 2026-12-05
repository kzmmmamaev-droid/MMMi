import {
  EquipSlotKey,
  HeroClassId,
  ItemIconId,
  ItemMaterialId,
  ItemRarity,
  ItemSlot,
  ItemStats,
  LootItem,
} from './types';

type NounGender = 'm' | 'f' | 'n' | 'p';

interface ItemBaseSpec {
  name: string;
  gender: NounGender;
  iconId: ItemIconId;
  materials: ItemMaterialId[];
}

export interface MaterialSpec {
  id: ItemMaterialId;
  label: string;
  adj: Record<NounGender, string>;
  primary: string;
  secondary: string;
  highlight: string;
  accent: string;
  minRarity?: ItemRarity;
}

export const MATERIAL_META: Record<ItemMaterialId, MaterialSpec> = {
  rusty_iron: {
    id: 'rusty_iron',
    label: 'Ржавое железо',
    adj: { m: 'Ржавый железный', f: 'Ржавая железная', n: 'Ржавое железное', p: 'Ржавые железные' },
    primary: '#5a4e48',
    secondary: '#372a24',
    highlight: '#987c6c',
    accent: '#9a441f',
  },
  dark_steel: {
    id: 'dark_steel',
    label: 'Воронёная сталь',
    adj: { m: 'Воронёный стальной', f: 'Воронёная стальная', n: 'Воронёное стальное', p: 'Воронёные стальные' },
    primary: '#525b68',
    secondary: '#2b313a',
    highlight: '#b4c2d4',
    accent: '#64748b',
  },
  cured_leather: {
    id: 'cured_leather',
    label: 'Дымлёная кожа',
    adj: { m: 'Кожаный дымлёный', f: 'Кожаная дымлёная', n: 'Кожаное дымлёное', p: 'Кожаные дымлёные' },
    primary: '#6b4228',
    secondary: '#3d2214',
    highlight: '#a9744d',
    accent: '#c28b48',
  },
  bone: {
    id: 'bone',
    label: 'Чумная кость',
    adj: { m: 'Костяной', f: 'Костяная', n: 'Костяное', p: 'Костяные' },
    primary: '#c8beaa',
    secondary: '#766b59',
    highlight: '#ece6d8',
    accent: '#4a3f34',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Обсидиан Бездны',
    adj: { m: 'Обсидиановый', f: 'Обсидиановая', n: 'Обсидиановое', p: 'Обсидиановые' },
    primary: '#231c2e',
    secondary: '#0f0b17',
    highlight: '#7c5ca8',
    accent: '#a855f7',
    minRarity: 'magic',
  },
  blood_bronze: {
    id: 'blood_bronze',
    label: 'Кровавая бронза',
    adj: { m: 'Кроваво-бронзовый', f: 'Кроваво-бронзовая', n: 'Кроваво-бронзовое', p: 'Кроваво-бронзовые' },
    primary: '#8f4733',
    secondary: '#4c1e16',
    highlight: '#d68963',
    accent: '#dc2626',
    minRarity: 'magic',
  },
  silver_ash: {
    id: 'silver_ash',
    label: 'Пепельное серебро',
    adj: { m: 'Серебряный пепельный', f: 'Серебряная пепельная', n: 'Серебряное пепельное', p: 'Серебряные пепельные' },
    primary: '#9aa4b2',
    secondary: '#4b535e',
    highlight: '#e6eef8',
    accent: '#38bdf8',
    minRarity: 'magic',
  },
  infernal_gold: {
    id: 'infernal_gold',
    label: 'Инфернальное золото',
    adj: { m: 'Инфернально-золотой', f: 'Инфернально-золотая', n: 'Инфернально-золотое', p: 'Инфернально-золотые' },
    primary: '#c28b27',
    secondary: '#6b3b0e',
    highlight: '#fde088',
    accent: '#f97316',
    minRarity: 'rare',
  },
  witchwood: {
    id: 'witchwood',
    label: 'Чёрный ясень',
    adj: { m: 'Чёрноясневый', f: 'Чёрноясневая', n: 'Чёрноясневое', p: 'Чёрноясневые' },
    primary: '#463327',
    secondary: '#221712',
    highlight: '#7d5b44',
    accent: '#9333ea',
  },
  spectral_jade: {
    id: 'spectral_jade',
    label: 'Призрачный нефрит',
    adj: { m: 'Нефритовый призрачный', f: 'Нефритовая призрачная', n: 'Нефритовое призрачное', p: 'Нефритовые призрачные' },
    primary: '#266d66',
    secondary: '#123836',
    highlight: '#74d6ca',
    accent: '#2dd4bf',
    minRarity: 'magic',
  },
};

const WEAPON_BASES: Record<HeroClassId, ItemBaseSpec[]> = {
  warrior: [
    { name: 'рыцарский палаш', gender: 'm', iconId: 'wpn_lion_broadsword', materials: ['rusty_iron', 'dark_steel', 'silver_ash', 'infernal_gold'] },
    { name: 'боевой фальшион', gender: 'm', iconId: 'wpn_heavy_falchion', materials: ['rusty_iron', 'dark_steel', 'blood_bronze'] },
    { name: 'двусторонняя секира', gender: 'f', iconId: 'wpn_double_battleaxe', materials: ['dark_steel', 'blood_bronze', 'infernal_gold'] },
    { name: 'тяжёлый боевой молот', gender: 'm', iconId: 'wpn_sun_warhammer', materials: ['rusty_iron', 'dark_steel', 'blood_bronze', 'infernal_gold'] },
    { name: 'гранёный пернач', gender: 'm', iconId: 'wpn_flanged_mace', materials: ['dark_steel', 'obsidian', 'blood_bronze'] },
    { name: 'трёхцепный кистень', gender: 'm', iconId: 'wpn_triple_flail', materials: ['rusty_iron', 'dark_steel', 'blood_bronze'] },
    { name: 'боевая алебарда', gender: 'f', iconId: 'wpn_halberd_axe', materials: ['dark_steel', 'silver_ash', 'infernal_gold'] },
    { name: 'рунный кристальный молот', gender: 'm', iconId: 'wpn_sapphire_hammer', materials: ['silver_ash', 'obsidian', 'spectral_jade'] },
    { name: 'двуручный меч жнеца', gender: 'm', iconId: 'wpn_reaper_greatsword', materials: ['dark_steel', 'obsidian', 'blood_bronze'] },
  ],
  rogue: [
    { name: 'кривая сабля', gender: 'f', iconId: 'wpn_curved_sabre', materials: ['dark_steel', 'silver_ash', 'blood_bronze'] },
    { name: 'корзинчатая рапира', gender: 'f', iconId: 'wpn_basket_rapier', materials: ['dark_steel', 'silver_ash', 'infernal_gold'] },
    { name: 'рубиновый стилет', gender: 'm', iconId: 'wpn_ruby_dagger', materials: ['blood_bronze', 'infernal_gold', 'dark_steel'] },
    { name: 'клюв ворона', gender: 'm', iconId: 'wpn_raven_pick', materials: ['obsidian', 'dark_steel', 'bone'] },
    { name: 'чумной крис', gender: 'm', iconId: 'wpn_plague_kris', materials: ['spectral_jade', 'obsidian', 'dark_steel'] },
    { name: 'костяной коготь', gender: 'm', iconId: 'wpn_skeletal_claw', materials: ['bone', 'obsidian', 'dark_steel'] },
    { name: 'перчатка кристальных роз', gender: 'f', iconId: 'wpn_rose_gauntlet', materials: ['blood_bronze', 'infernal_gold', 'silver_ash'] },
    { name: 'руническое копьё пепла', gender: 'n', iconId: 'wpn_ember_spear', materials: ['blood_bronze', 'infernal_gold', 'obsidian'] },
  ],
  mage: [
    { name: 'посох живого дуба', gender: 'm', iconId: 'wpn_oak_staff', materials: ['witchwood', 'spectral_jade', 'cured_leather'] },
    { name: 'лунная глефа', gender: 'f', iconId: 'wpn_lunar_glaive', materials: ['silver_ash', 'obsidian', 'dark_steel'] },
    { name: 'рунный кристальный молот', gender: 'm', iconId: 'wpn_sapphire_hammer', materials: ['silver_ash', 'obsidian', 'infernal_gold'] },
    { name: 'пламенный клинок Бездны', gender: 'm', iconId: 'wpn_flame_blade', materials: ['infernal_gold', 'blood_bronze', 'obsidian'] },
    { name: 'ледяной серп стужи', gender: 'm', iconId: 'wpn_frost_sickle', materials: ['silver_ash', 'spectral_jade', 'obsidian'] },
    { name: 'грозовой трезубец', gender: 'm', iconId: 'wpn_storm_trident', materials: ['silver_ash', 'dark_steel', 'spectral_jade'] },
    { name: 'солнечный скипетр', gender: 'm', iconId: 'wpn_sun_scepter', materials: ['infernal_gold', 'blood_bronze', 'obsidian'] },
    { name: 'перчатка кристальных роз', gender: 'f', iconId: 'wpn_rose_gauntlet', materials: ['infernal_gold', 'silver_ash', 'spectral_jade'] },
    { name: 'руническое копьё пепла', gender: 'n', iconId: 'wpn_ember_spear', materials: ['blood_bronze', 'infernal_gold', 'obsidian'] },
    { name: 'двойной скипетр Бездны', gender: 'm', iconId: 'wpn_void_twinblade', materials: ['obsidian', 'silver_ash', 'spectral_jade'] },
  ],
  necromancer: [
    { name: 'коса жатвы черепов', gender: 'f', iconId: 'wpn_skull_scythe', materials: ['bone', 'obsidian', 'spectral_jade'] },
    { name: 'позвоночная палица', gender: 'f', iconId: 'wpn_spine_club', materials: ['bone', 'rusty_iron', 'obsidian'] },
    { name: 'клюв ворона', gender: 'm', iconId: 'wpn_raven_pick', materials: ['obsidian', 'bone', 'dark_steel'] },
    { name: 'чумной крис склепа', gender: 'm', iconId: 'wpn_plague_kris', materials: ['spectral_jade', 'bone', 'obsidian'] },
    { name: 'булава с черепом', gender: 'f', iconId: 'wpn_skull_mace', materials: ['bone', 'dark_steel', 'blood_bronze'] },
    { name: 'костяной трезубец', gender: 'm', iconId: 'wpn_bone_trident', materials: ['bone', 'witchwood', 'spectral_jade'] },
    { name: 'меч жнеца душ', gender: 'm', iconId: 'wpn_reaper_greatsword', materials: ['rusty_iron', 'obsidian', 'bone'] },
    { name: 'цепная лампа душ', gender: 'f', iconId: 'wpn_soul_censer', materials: ['obsidian', 'dark_steel', 'spectral_jade'] },
    { name: 'секира рёбер склепа', gender: 'f', iconId: 'wpn_rib_halberd', materials: ['bone', 'dark_steel', 'blood_bronze'] },
    { name: 'когтистая перчатка праха', gender: 'f', iconId: 'wpn_skeletal_claw', materials: ['bone', 'obsidian', 'spectral_jade'] },
  ],
};

const SLOT_BASES: Record<Exclude<ItemSlot, 'weapon'>, ItemBaseSpec[]> = {
  helmet: [
    { name: 'шпангенхельм', gender: 'm', iconId: 'helm_iron_spangenhelm', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'шнурованный кожаный шлем', gender: 'm', iconId: 'helm_stitched_leather', materials: ['cured_leather', 'witchwood'] },
    { name: 'гребневый коринфский шлем', gender: 'm', iconId: 'helm_bronze_crested', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'тюрбанный венец стражи', gender: 'm', iconId: 'helm_royal_turban', materials: ['infernal_gold', 'blood_bronze', 'obsidian'] },
    { name: 'топфхельм крестоносца', gender: 'm', iconId: 'helm_crusader_greathelm', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'рогатый лесной шлем', gender: 'm', iconId: 'helm_antler_bark', materials: ['witchwood', 'spectral_jade', 'bone'] },
    { name: 'черепная личина зверя', gender: 'f', iconId: 'helm_beast_skull', materials: ['bone', 'blood_bronze', 'obsidian'] },
    { name: 'хрустальный венец Бездны', gender: 'm', iconId: 'helm_crystal_crown', materials: ['obsidian', 'silver_ash', 'spectral_jade'] },
    { name: 'ламеллярный шлем', gender: 'm', iconId: 'helm_bronze_lamellar', materials: ['blood_bronze', 'rusty_iron', 'infernal_gold'] },
    { name: 'крылатый рыцарский шлем', gender: 'm', iconId: 'helm_winged_steel', materials: ['dark_steel', 'silver_ash', 'obsidian'] },
  ],
  armor: [
    { name: 'готическая кираса', gender: 'f', iconId: 'armor_gothic_plate', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'шнурованный колет', gender: 'm', iconId: 'armor_laced_jerkin', materials: ['cured_leather', 'rusty_iron', 'witchwood'] },
    { name: 'стёганый гамбезон', gender: 'm', iconId: 'armor_quilted_gambeson', materials: ['cured_leather', 'bone', 'rusty_iron'] },
    { name: 'чешуйчатый хауберк', gender: 'm', iconId: 'armor_bronze_scale', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'панцирь из коры', gender: 'm', iconId: 'armor_bark_vest', materials: ['witchwood', 'cured_leather', 'spectral_jade'] },
    { name: 'кираса склепа', gender: 'f', iconId: 'armor_ossuary_ribs', materials: ['bone', 'cured_leather', 'blood_bronze'] },
    { name: 'хрустальная кираса Бездны', gender: 'f', iconId: 'armor_crystal_cuirass', materials: ['obsidian', 'silver_ash', 'spectral_jade'] },
    { name: 'тяжёлая кольчуга', gender: 'f', iconId: 'armor_heavy_chainmail', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'ламеллярный панцирь', gender: 'm', iconId: 'armor_crimson_lamellar', materials: ['blood_bronze', 'dark_steel', 'infernal_gold'] },
    { name: 'солнечный нагрудник', gender: 'm', iconId: 'armor_sun_parade', materials: ['silver_ash', 'infernal_gold', 'blood_bronze'] },
  ],
  greaves: [
    { name: 'сегментные поножи', gender: 'p', iconId: 'greaves_articulated_steel', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'шнурованные кожаные поножи', gender: 'p', iconId: 'greaves_laced_leather', materials: ['cured_leather', 'witchwood'] },
    { name: 'стёганые обмотки', gender: 'p', iconId: 'greaves_quilted_wraps', materials: ['cured_leather', 'bone', 'dark_steel'] },
    { name: 'чешуйчатые поножи', gender: 'p', iconId: 'greaves_bronze_scale', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'поножи из живой коры', gender: 'p', iconId: 'greaves_bark_guards', materials: ['witchwood', 'spectral_jade', 'cured_leather'] },
    { name: 'костяные наголенники', gender: 'p', iconId: 'greaves_ossuary_bones', materials: ['bone', 'cured_leather', 'blood_bronze'] },
    { name: 'хрустальные поножи Бездны', gender: 'p', iconId: 'greaves_crystal_shards', materials: ['obsidian', 'silver_ash', 'spectral_jade'] },
    { name: 'кольчужные чулки', gender: 'p', iconId: 'greaves_heavy_chainmail', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'ламеллярные поножи', gender: 'p', iconId: 'greaves_crimson_lamellar', materials: ['blood_bronze', 'dark_steel', 'infernal_gold'] },
    { name: 'гравированные поножи', gender: 'p', iconId: 'greaves_silver_parade', materials: ['silver_ash', 'infernal_gold', 'dark_steel'] },
  ],
  boots: [
    { name: 'латные сабатоны', gender: 'p', iconId: 'boots_steel_sabatons', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'охотничьи ботфорты', gender: 'p', iconId: 'boots_hunter_cuffed', materials: ['cured_leather', 'witchwood'] },
    { name: 'перевязанные сапоги странника', gender: 'p', iconId: 'boots_bandaged_linen', materials: ['cured_leather', 'bone'] },
    { name: 'чешуйчатые сапоги', gender: 'p', iconId: 'boots_bronze_scale', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'меховые сапоги следопыта', gender: 'p', iconId: 'boots_fur_tracker', materials: ['cured_leather', 'bone', 'witchwood'] },
    { name: 'плетёные башмаки', gender: 'p', iconId: 'boots_woven_bast', materials: ['witchwood', 'cured_leather'] },
    { name: 'рунные сапоги с кристаллами', gender: 'p', iconId: 'boots_crystal_steel', materials: ['obsidian', 'silver_ash', 'spectral_jade'] },
    { name: 'чёрные сапоги с пряжками', gender: 'p', iconId: 'boots_black_buckled', materials: ['dark_steel', 'cured_leather', 'obsidian'] },
    { name: 'парчовые сапоги аристократа', gender: 'p', iconId: 'boots_crimson_brocade', materials: ['blood_bronze', 'infernal_gold'] },
    { name: 'когтистые сапоги склепа', gender: 'p', iconId: 'boots_bone_claws', materials: ['bone', 'obsidian', 'spectral_jade'] },
  ],
  belt: [
    { name: 'цепной ремень', gender: 'm', iconId: 'belt_iron_chain', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'тиснёный ремень', gender: 'm', iconId: 'belt_embossed_leather', materials: ['cured_leather', 'blood_bronze', 'witchwood'] },
    { name: 'багровый кушак', gender: 'm', iconId: 'belt_crimson_sash', materials: ['blood_bronze', 'infernal_gold', 'cured_leather'] },
    { name: 'пояс солнечных дисков', gender: 'm', iconId: 'belt_sun_plaque', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'плетеный пояс-вервь', gender: 'm', iconId: 'belt_rope_cincture', materials: ['witchwood', 'cured_leather', 'bone'] },
    { name: 'пояс с клыками', gender: 'm', iconId: 'belt_bone_fangs', materials: ['bone', 'blood_bronze', 'cured_leather'] },
    { name: 'аметистовый пояс', gender: 'm', iconId: 'belt_amethyst_buckle', materials: ['obsidian', 'infernal_gold', 'blood_bronze'] },
    { name: 'пояс алхимика с фиалами', gender: 'm', iconId: 'belt_alchemist_vials', materials: ['cured_leather', 'spectral_jade', 'blood_bronze'] },
    { name: 'меховой пояс вожака', gender: 'm', iconId: 'belt_wolf_fur', materials: ['cured_leather', 'bone', 'dark_steel'] },
    { name: 'филигранный цепной пояс', gender: 'm', iconId: 'belt_filigree_chains', materials: ['silver_ash', 'obsidian', 'spectral_jade'] },
  ],
  ring: [
    { name: 'кованый перстень-печатка', gender: 'm', iconId: 'ring_iron_signet', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'плетёное кожаное кольцо', gender: 'n', iconId: 'ring_braided_leather', materials: ['cured_leather', 'witchwood'] },
    { name: 'кольцо алого узла', gender: 'n', iconId: 'ring_crimson_cord', materials: ['blood_bronze', 'cured_leather'] },
    { name: 'кольцо Змея', gender: 'n', iconId: 'ring_serpent_coil', materials: ['blood_bronze', 'infernal_gold', 'rusty_iron'] },
    { name: 'резное костяное кольцо', gender: 'n', iconId: 'ring_carved_bone', materials: ['bone', 'witchwood'] },
    { name: 'кольцо живой лозы', gender: 'n', iconId: 'ring_thorn_twig', materials: ['witchwood', 'spectral_jade'] },
    { name: 'сапфировый перстень', gender: 'm', iconId: 'ring_sapphire_silver', materials: ['silver_ash', 'obsidian', 'spectral_jade'] },
    { name: 'кольцо лунного серпа', gender: 'n', iconId: 'ring_crescent_moon', materials: ['silver_ash', 'dark_steel'] },
    { name: 'когтистый перстень с рубином', gender: 'm', iconId: 'ring_claw_ruby', materials: ['infernal_gold', 'blood_bronze'] },
    { name: 'гранёный перстень Бездны', gender: 'm', iconId: 'ring_obsidian_facet', materials: ['obsidian', 'dark_steel'] },
    { name: 'потёртый перстень-печатка', gender: 'm', iconId: 'ring2_scratched_signet', materials: ['rusty_iron', 'dark_steel'] },
    { name: 'толстое кожаное кольцо', gender: 'n', iconId: 'ring2_thick_leather', materials: ['cured_leather', 'witchwood'] },
    { name: 'витое алое кольцо', gender: 'n', iconId: 'ring2_crimson_silk', materials: ['blood_bronze', 'cured_leather'] },
    { name: 'кольцо кобры', gender: 'n', iconId: 'ring2_bronze_cobra', materials: ['blood_bronze', 'infernal_gold'] },
    { name: 'резное костяное кольцо узоров', gender: 'n', iconId: 'ring2_floral_bone', materials: ['bone', 'silver_ash'] },
    { name: 'кольцо живого побега', gender: 'n', iconId: 'ring2_leaf_vine', materials: ['witchwood', 'spectral_jade'] },
    { name: 'перстень с осколком сапфира', gender: 'm', iconId: 'ring2_crystal_silver', materials: ['silver_ash', 'obsidian', 'spectral_jade'] },
    { name: 'узорчатое кольцо луны', gender: 'n', iconId: 'ring2_ornate_crescent', materials: ['silver_ash', 'dark_steel'] },
    { name: 'перстень с кровавым рубином', gender: 'm', iconId: 'ring2_talon_ruby', materials: ['infernal_gold', 'blood_bronze'] },
    { name: 'гладкое обсидиановое кольцо', gender: 'n', iconId: 'ring2_obsidian_band', materials: ['obsidian', 'dark_steel'] },
  ],
  amulet: [
    { name: 'амулет рунного молота', gender: 'm', iconId: 'amulet_rune_hammer', materials: ['rusty_iron', 'dark_steel', 'silver_ash'] },
    { name: 'кожаный оберег-кисет', gender: 'm', iconId: 'amulet_leather_pouch', materials: ['cured_leather', 'witchwood'] },
    { name: 'вышитый алый талисман', gender: 'm', iconId: 'amulet_crimson_banner', materials: ['blood_bronze', 'bone', 'cured_leather'] },
    { name: 'медальон лика Солнца', gender: 'm', iconId: 'amulet_sun_medallion', materials: ['infernal_gold', 'blood_bronze'] },
    { name: 'резной олений оберег', gender: 'm', iconId: 'amulet_stag_wood', materials: ['witchwood', 'cured_leather'] },
    { name: 'клык древнего зверя', gender: 'm', iconId: 'amulet_ivory_fang', materials: ['bone', 'blood_bronze'] },
    { name: 'подвеска лазурного кристалла', gender: 'f', iconId: 'amulet_sapphire_crystal', materials: ['spectral_jade', 'obsidian', 'silver_ash'] },
    { name: 'серебряный полумесяц', gender: 'm', iconId: 'amulet_silver_crescent', materials: ['silver_ash', 'dark_steel'] },
    { name: 'янтарный скарабей', gender: 'm', iconId: 'amulet_amber_scarab', materials: ['infernal_gold', 'blood_bronze', 'bone'] },
    { name: 'тотем чёрного ворона', gender: 'm', iconId: 'amulet_raven_totem', materials: ['obsidian', 'dark_steel', 'spectral_jade'] },
  ],
};

const SUFFIXES: string[] = [
  'Гибели',
  'Ярости',
  'Вампира',
  'Стража',
  'Тьмы',
  'Возмездия',
  'Бездны',
  'Склепа',
  'Пепла',
];

const FLAVORS: Record<ItemRarity, string[]> = {
  common: ['Грубая, но надёжная вещь из мрачных кузниц нижних ярусов.'],
  magic: ['Тёмные руны слабо тлеют на поверхности этого материала.'],
  rare: ['Выковано мастерами ордена Пепла из редкой породы и проклятой руды.'],
  legendary: ['Древняя реликвия Кровавого Предела, источающая неугасимое сияние.'],
};

export const RARITY_META: Record<
  ItemRarity,
  { label: string; color: string; border: string; bg: string; glowHex: number }
> = {
  common: {
    label: 'Обычный',
    color: '#e2e8f0',
    border: 'rgba(148, 163, 184, 0.35)',
    bg: 'rgba(30, 32, 40, 0.75)',
    glowHex: 0xcbd5e1,
  },
  magic: {
    label: 'Магический',
    color: '#60a5fa',
    border: 'rgba(59, 130, 246, 0.55)',
    bg: 'rgba(23, 37, 84, 0.45)',
    glowHex: 0x3b82f6,
  },
  rare: {
    label: 'Редкий',
    color: '#facc15',
    border: 'rgba(234, 179, 8, 0.65)',
    bg: 'rgba(66, 32, 6, 0.5)',
    glowHex: 0xeab308,
  },
  legendary: {
    label: 'Легендарный',
    color: '#fb923c',
    border: 'rgba(249, 115, 22, 0.85)',
    bg: 'rgba(67, 20, 7, 0.65)',
    glowHex: 0xf97316,
  },
};

export const SLOT_LABELS: Record<ItemSlot, string> = {
  weapon: 'Оружие',
  helmet: 'Шлем',
  armor: 'Кираса',
  greaves: 'Поножи',
  boots: 'Сапоги',
  belt: 'Пояс',
  ring: 'Кольцо',
  amulet: 'Амулет',
};

export const EQUIP_SLOT_LABELS: Record<EquipSlotKey, string> = {
  weapon: 'Оружие',
  helmet: 'Шлем',
  armor: 'Кираса',
  greaves: 'Поножи',
  boots: 'Сапоги',
  belt: 'Пояс',
  ring1: 'Кольцо I',
  ring2: 'Кольцо II',
  amulet: 'Амулет',
};

let nextItemId = 100;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const RARITY_ORDER: Record<ItemRarity, number> = {
  common: 0,
  magic: 1,
  rare: 2,
  legendary: 3,
};

function pickMaterialForRarity(candidates: ItemMaterialId[], rarity: ItemRarity): ItemMaterialId {
  const rank = RARITY_ORDER[rarity];
  const valid = candidates.filter((m) => {
    const minR = MATERIAL_META[m].minRarity;
    return !minR || RARITY_ORDER[minR] <= rank;
  });
  const pool = valid.length > 0 ? valid : candidates;
  if (rarity === 'rare' || rarity === 'legendary') {
    const high = pool.filter((m) => MATERIAL_META[m].minRarity);
    if (high.length > 0 && Math.random() < 0.78) return pick(high);
  }
  return pick(pool);
}

export function rollRarity(floor: number, guaranteedRareOrBetter = false): ItemRarity {
  const r = Math.random();
  const legBonus = Math.min(0.18, floor * 0.025);
  const rareBonus = Math.min(0.28, floor * 0.04);

  if (r < 0.07 + legBonus) return 'legendary';
  if (r < 0.28 + legBonus + rareBonus) return 'rare';
  if (guaranteedRareOrBetter) return 'rare';
  if (r < 0.68) return 'magic';
  return 'common';
}

export function generateLootItem(
  floor: number,
  heroClass: HeroClassId,
  forcedRarity?: ItemRarity,
  forcedSlot?: ItemSlot
): LootItem {
  const rarity = forcedRarity ?? rollRarity(floor);
  const slots: ItemSlot[] = ['weapon', 'helmet', 'armor', 'greaves', 'boots', 'belt', 'ring', 'amulet'];
  const slot = forcedSlot ?? pick(slots);
  const level = Math.max(1, floor + Math.floor(Math.random() * 2));

  const mult =
    rarity === 'legendary' ? 2.25 : rarity === 'rare' ? 1.65 : rarity === 'magic' ? 1.25 : 1.0;
  const scale = (1 + (level - 1) * 0.28) * mult;

  const stats: ItemStats = {};
  const isCaster = heroClass === 'mage' || heroClass === 'necromancer';

  if (slot === 'weapon') {
    if (isCaster) {
      stats.magicDamage = Math.round((10 + Math.random() * 7) * scale);
      stats.damage = Math.round((2 + Math.random() * 2) * scale);
    } else {
      stats.damage = Math.round((8 + Math.random() * 6) * scale);
      if (rarity === 'rare' || rarity === 'legendary') {
        stats.magicDamage = Math.round((3 + Math.random() * 3) * scale);
      }
    }
    if (rarity !== 'common') {
      stats.critChance = Math.round((2 + Math.random() * 5) * (mult * 0.8));
    }
    if (rarity === 'rare' || rarity === 'legendary' || heroClass === 'necromancer') {
      stats.lifeSteal = Math.round(
        (heroClass === 'necromancer' ? 3 : 2) + Math.random() * (rarity === 'legendary' ? 5 : 3)
      );
    }
  } else if (slot === 'helmet') {
    stats.armor = Math.round((4 + Math.random() * 3.5) * scale);
    stats.maxHp = Math.round((14 + Math.random() * 12) * scale);
    if (rarity !== 'common') {
      if (isCaster) stats.magicDamage = Math.round((3 + Math.random() * 3) * scale);
      else stats.critChance = Math.round((2 + Math.random() * 3) * mult * 0.7);
    }
  } else if (slot === 'armor') {
    stats.armor = Math.round((6 + Math.random() * 5) * scale);
    stats.maxHp = Math.round((22 + Math.random() * 18) * scale);
    if (rarity === 'legendary') {
      stats.damage = isCaster ? undefined : Math.round(4 * scale);
      stats.magicDamage = isCaster ? Math.round(5 * scale) : undefined;
    }
  } else if (slot === 'greaves') {
    stats.armor = Math.round((4.5 + Math.random() * 3.5) * scale);
    stats.maxHp = Math.round((16 + Math.random() * 12) * scale);
    if (rarity !== 'common') {
      stats.moveSpeed = Math.round(2 + Math.random() * 3 * mult * 0.55);
    }
  } else if (slot === 'boots') {
    stats.moveSpeed = Math.round(5 + Math.random() * 5 * (mult * 0.65));
    stats.armor = Math.round((3 + Math.random() * 3) * scale);
    if (rarity === 'rare' || rarity === 'legendary') {
      stats.critChance = Math.round(2 + Math.random() * 4);
    }
  } else if (slot === 'belt') {
    stats.maxHp = Math.round((15 + Math.random() * 12) * scale);
    stats.armor = Math.round((3 + Math.random() * 2.5) * scale);
    if (rarity !== 'common') {
      stats.lifeSteal = Math.round(1 + Math.random() * (rarity === 'legendary' ? 4 : 2));
    }
  } else if (slot === 'ring') {
    stats.critChance = Math.round((3 + Math.random() * 5) * (mult * 0.75));
    if (isCaster) {
      stats.magicDamage = Math.round((5 + Math.random() * 4) * scale);
    } else {
      stats.damage = Math.round((4 + Math.random() * 4) * scale);
    }
    if (rarity !== 'common') {
      stats.lifeSteal = Math.round(1 + Math.random() * 3);
    }
  } else {
    stats.maxHp = Math.round((18 + Math.random() * 16) * scale);
    stats.moveSpeed = Math.round(3 + Math.random() * 5 * (mult * 0.6));
    if (rarity === 'rare' || rarity === 'legendary') {
      if (isCaster) {
        stats.magicDamage = Math.round((6 + Math.random() * 4) * scale);
      } else {
        stats.damage = Math.round((5 + Math.random() * 4) * scale);
      }
    }
  }

  const baseSpec = slot === 'weapon' ? pick(WEAPON_BASES[heroClass]) : pick(SLOT_BASES[slot]);
  const material = pickMaterialForRarity(baseSpec.materials, rarity);
  const matSpec = MATERIAL_META[material];
  const suffix = rarity === 'rare' || rarity === 'legendary' ? ` ${pick(SUFFIXES)}` : '';
  const name = `${matSpec.adj[baseSpec.gender]} ${baseSpec.name}${suffix}`;

  const value = Math.round(
    (18 + level * 12) *
      (rarity === 'legendary' ? 5.5 : rarity === 'rare' ? 3 : rarity === 'magic' ? 1.8 : 1)
  );

  return {
    id: `item_${++nextItemId}_${Date.now().toString(36)}`,
    name,
    slot,
    rarity,
    material,
    iconId: baseSpec.iconId,
    level,
    stats,
    value,
    flavor: `${matSpec.label}. ${pick(FLAVORS[rarity])}`,
  };
}

export function createStarterWeapon(heroClass: HeroClassId): LootItem {
  const specs: Record<
    HeroClassId,
    { name: string; material: ItemMaterialId; iconId: ItemIconId; stats: ItemStats; rarity: ItemRarity }
  > = {
    warrior: {
      name: 'Ржавый рыцарский палаш',
      material: 'rusty_iron',
      iconId: 'wpn_lion_broadsword',
      stats: { damage: 6 },
      rarity: 'common',
    },
    rogue: {
      name: 'Воронёный охотничий стилет',
      material: 'dark_steel',
      iconId: 'wpn_ruby_dagger',
      stats: { damage: 6 },
      rarity: 'common',
    },
    mage: {
      name: 'Чёрноясневый посох Дуба',
      material: 'witchwood',
      iconId: 'wpn_oak_staff',
      stats: { magicDamage: 9, damage: 2 },
      rarity: 'magic',
    },
    necromancer: {
      name: 'Костяная булава Жатвы',
      material: 'bone',
      iconId: 'wpn_skull_mace',
      stats: { magicDamage: 8, damage: 2, lifeSteal: 4 },
      rarity: 'magic',
    },
  };
  const s = specs[heroClass];
  return {
    id: `starter_${heroClass}`,
    name: s.name,
    slot: 'weapon',
    rarity: s.rarity,
    material: s.material,
    iconId: s.iconId,
    level: 1,
    stats: s.stats,
    value: 14,
    flavor: `${MATERIAL_META[s.material].label}. Верное оружие, с которым вы спустились в Кровавый Предел.`,
  };
}
