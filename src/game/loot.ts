import {damageItemMultiplier} from './damageGrowth';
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
  shield: [
    { name: 'солнечный круглый щит', gender: 'm', iconId: 'shield_sun', materials: ['witchwood'] },
    { name: 'стальной баклер', gender: 'm', iconId: 'shield_buckler', materials: ['dark_steel'] },
    { name: 'щит Цапли', gender: 'm', iconId: 'shield_heron', materials: ['dark_steel'] },
    { name: 'щит Грома', gender: 'm', iconId: 'shield_thunder', materials: ['blood_bronze'] },
    { name: 'башенный щит', gender: 'm', iconId: 'shield_castle', materials: ['witchwood'] },
    { name: 'щит Вепря', gender: 'm', iconId: 'shield_boar', materials: ['cured_leather'] },
    { name: 'плетёный щит', gender: 'm', iconId: 'shield_wicker', materials: ['witchwood'] },
    { name: 'бронзовый щит Спирали', gender: 'm', iconId: 'shield_spiral', materials: ['blood_bronze'] },
    { name: 'щит Алой розы', gender: 'm', iconId: 'shield_rose', materials: ['dark_steel'] },
    { name: 'выемчатый рыцарский щит', gender: 'm', iconId: 'shield_chevron', materials: ['dark_steel'] },
    { name: 'аметистовый витражный щит', gender: 'm', iconId: 'shield_stained_glass', materials: ['obsidian'] },
    { name: 'щит Живого леса', gender: 'm', iconId: 'shield_bark', materials: ['witchwood'] },
    { name: 'вулканический щит', gender: 'm', iconId: 'shield_lava', materials: ['obsidian'] },
    { name: 'щит Лунного серпа', gender: 'm', iconId: 'shield_moon', materials: ['silver_ash'] },
    { name: 'изумрудный щит Скарабея', gender: 'm', iconId: 'shield_beetle', materials: ['spectral_jade'] },
    { name: 'перламутровый щит', gender: 'm', iconId: 'shield_shell', materials: ['bone'] },
    { name: 'ледяной кристальный щит', gender: 'm', iconId: 'shield_ice', materials: ['silver_ash'] },
    { name: 'щит Вороньего крыла', gender: 'm', iconId: 'shield_raven', materials: ['obsidian'] },
    { name: 'фарфоровый щит', gender: 'm', iconId: 'shield_porcelain', materials: ['silver_ash'] },
    { name: 'щит Костяного склепа', gender: 'm', iconId: 'shield_bones', materials: ['bone'] },
  ],
  greaves: [
    { name: 'крылатые латные поножи', gender: 'p', iconId: 'greaves_articulated_steel', materials: ['dark_steel'] },
    { name: 'поножи с кожаными перьями', gender: 'p', iconId: 'greaves_laced_leather', materials: ['cured_leather'] },
    { name: 'клёпаные бригантинные поножи', gender: 'p', iconId: 'greaves_heavy_chainmail', materials: ['dark_steel'] },
    { name: 'бронзовые поножи Овна', gender: 'p', iconId: 'greaves_bronze_scale', materials: ['blood_bronze'] },
    { name: 'стёганые поножи', gender: 'p', iconId: 'greaves_quilted_wraps', materials: ['cured_leather'] },
    { name: 'поножи с шёлковой шнуровкой', gender: 'p', iconId: 'greaves_samurai_lamellar', materials: ['dark_steel'] },
    { name: 'ажурные поножи Розы', gender: 'p', iconId: 'greaves_rose_steel', materials: ['dark_steel'] },
    { name: 'багровые поножи Вепря', gender: 'p', iconId: 'greaves_crimson_lamellar', materials: ['cured_leather'] },
    { name: 'гофрированные серебряные поножи', gender: 'p', iconId: 'greaves_silver_parade', materials: ['silver_ash'] },
    { name: 'плетёные поножи', gender: 'p', iconId: 'greaves_wicker', materials: ['witchwood'] },
    { name: 'аметистовые витражные поножи', gender: 'p', iconId: 'greaves_amethyst_glass', materials: ['obsidian'] },
    { name: 'янтарные листовые поножи', gender: 'p', iconId: 'greaves_amber_leaf', materials: ['witchwood'] },
    { name: 'вулканические поножи', gender: 'p', iconId: 'greaves_lava', materials: ['obsidian'] },
    { name: 'лунные поножи', gender: 'p', iconId: 'greaves_moon', materials: ['silver_ash'] },
    { name: 'поножи из живой коры', gender: 'p', iconId: 'greaves_bark_guards', materials: ['witchwood'] },
    { name: 'перламутровые поножи', gender: 'p', iconId: 'greaves_shell', materials: ['bone'] },
    { name: 'ледяные хрустальные поножи', gender: 'p', iconId: 'greaves_crystal_shards', materials: ['silver_ash'] },
    { name: 'вороньи поножи', gender: 'p', iconId: 'greaves_raven', materials: ['obsidian'] },
    { name: 'фарфоровые поножи', gender: 'p', iconId: 'greaves_porcelain', materials: ['silver_ash'] },
    { name: 'костяные поножи с аметистом', gender: 'p', iconId: 'greaves_ossuary_bones', materials: ['bone'] },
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
    { name: 'сегментные латные сапоги', gender: 'p', iconId: 'boots_segmented', materials: ['dark_steel'] },
    { name: 'шнурованные кожаные сапоги', gender: 'p', iconId: 'boots_laced', materials: ['cured_leather'] },
    { name: 'стёганые сапоги', gender: 'p', iconId: 'boots_quilted', materials: ['cured_leather'] },
    { name: 'бронзовые ламеллярные сапоги', gender: 'p', iconId: 'boots_lamellar', materials: ['blood_bronze'] },
    { name: 'сапоги из коры', gender: 'p', iconId: 'boots_bark', materials: ['witchwood'] },
    { name: 'костяные сапоги', gender: 'p', iconId: 'boots_ossuary', materials: ['bone'] },
    { name: 'кристальные сапоги', gender: 'p', iconId: 'boots_shards', materials: ['obsidian'] },
    { name: 'кольчужные сапоги', gender: 'p', iconId: 'boots_chainmail', materials: ['dark_steel'] },
    { name: 'багровые ламеллярные сапоги', gender: 'p', iconId: 'boots_red_lamellar', materials: ['blood_bronze'] },
    { name: 'парадные серебряные сапоги', gender: 'p', iconId: 'boots_parade', materials: ['silver_ash'] },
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

type Bonus = keyof ItemStats;
const suffixes: Record<Bonus,string[]> = {
  damage:['Ярости','Разорения'], magicDamage:['Бездны','Тайного огня'],
  maxHp:['Стойкости','Медведя'], maxMana:['Лунного колодца','Провидца'],
  armor:['Стража','Крепости'], moveSpeed:['Ветра','Быстрой тени'],
  critChance:['Сокола','Точного удара'], critDamage:['Палача','Возмездия'],
  lifeSteal:['Вампира','Жажды'],
};

// Track only the previous property per slot. A new roll can never repeat it.
const previous = new Map<string,Bonus>();
const pools:Record<ItemSlot,Bonus[]>={
  shield:['armor','maxHp','maxMana'],
  weapon:['critChance','critDamage','moveSpeed','maxMana'],
  helmet:['armor','maxHp','maxMana','critChance'],
  armor:['armor','maxHp','maxMana'],
  greaves:['armor','maxHp','moveSpeed'],
  boots:['moveSpeed','armor','critChance'],
  belt:['maxHp','armor','maxMana','critDamage'],
  ring:['damage','critChance','critDamage','maxMana','maxHp','armor','moveSpeed'],
  amulet:['damage','maxHp','maxMana','moveSpeed','critDamage'],
};

function rollStats(slot:ItemSlot,hero:HeroClassId,rarity:ItemRarity,level:number){
  const rank=RARITY_ORDER[rarity];
  const power:Bonus=hero==='mage'||hero==='necromancer'?'magicDamage':'damage';
  const rarityMultiplier=[1,1.2,1.5,1.95][rank];
  const scale=(1+(level-1)*.23)*rarityMultiplier;
  const attackScale=damageItemMultiplier(level,rarityMultiplier);
  const roll=(base:number,spread:number,mult=scale)=>Math.round((base+Math.random()*spread)*mult);
  const stats:ItemStats={};
  if(slot==='shield') stats.armor=roll(4,3);
  if(slot==='weapon'){
    stats[power]=power==='damage'?roll(7,5,attackScale):roll(9,6,attackScale);
    if(!rank)return {stats,bonus:power};
  }
  const key=hero+':'+slot;
  const last=previous.get(key);
  const choices=pools[slot].map(k=>k==='damage'?power:k).filter(k=>k!==last);
  const canDrain=rank>=2 && last!=='lifeSteal' && (slot==='weapon'||slot==='ring'||slot==='belt');
  const bonus:Bonus=canDrain && Math.random()<.12?'lifeSteal':pick(choices);
  previous.set(key,bonus);
  // Percentages grow slowly with rarity and do not compound with floor level.
  switch(bonus){
    case 'armor': stats.armor=(stats.armor??0)+(slot==='armor'?roll(6,4):roll(3,3)); break;
    case 'maxHp': stats.maxHp=slot==='armor'?roll(21,14):roll(14,10); break;
    case 'maxMana': stats.maxMana=roll(9,6); break;
    case 'damage': stats.damage=roll(4,3,attackScale); break;
    case 'magicDamage': stats.magicDamage=roll(5,3,attackScale); break;
    case 'critChance': stats.critChance=roll(2+rank,2,1); break;
    case 'critDamage': stats.critDamage=roll(5+rank*2,4,1); break;
    case 'moveSpeed': stats.moveSpeed=roll((slot==='boots'?4:2)+rank,2,1); break;
    case 'lifeSteal': stats.lifeSteal=rank===3?1:.5; break;
  }
  return {stats,bonus};
}

const FLAVORS: Record<ItemRarity, string[]> = {
  common: ['Грубая, но надёжная вещь из мрачных кузниц нижних ярусов.'],
  magic: ['Тёмные руны слабо тлеют на поверхности этого материала.'],
  rare: ['Выковано мастерами ордена Пепла из редкой породы и проклятой руды.'],
  legendary: ['Древняя реликвия Тёмного Предела, источающая неугасимое сияние.'],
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
  shield: 'Щит',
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
  shield: 'Щит',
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
  const depth = Math.max(0, floor - 1);
  const legendary = .006 + Math.min(.018, depth * .002);
  const rare = .035 + Math.min(.045, depth * .006);
  if (r < legendary) return 'legendary';
  if (r < legendary + rare || guaranteedRareOrBetter) return 'rare';
  if (r < .25 + Math.min(.10, depth * .012)) return 'magic';
  return 'common';
}

// One roll per treasure source; legendary items are never guaranteed.
export function treasureRarity(source:'boss'|'miniBoss'|'chest'):ItemRarity {
  const r=Math.random();
  const legendary=source==='boss'?.025:source==='miniBoss'?.012:.008;
  const rare=source==='boss'?.22:source==='miniBoss'?.16:.10;
  if(r<legendary)return 'legendary';
  if(r<legendary+rare)return 'rare';
  if(source==='boss'||r<.65)return 'magic';
  return 'common';
}

export function equipmentDropChance(inForest:boolean,elite:boolean,danger=0):number {
  if(inForest)return elite?.10:.025+.012*Math.max(0,Math.min(1,danger));
  return elite?.30:.09;
}

export function generateLootItem(
  floor: number,
  heroClass: HeroClassId,
  forcedRarity?: ItemRarity,
  forcedSlot?: ItemSlot
): LootItem {
  const rarity = forcedRarity ?? rollRarity(floor);
  const slots: ItemSlot[] = ['weapon', 'shield', 'helmet', 'armor', 'greaves', 'boots', 'belt', 'ring', 'amulet'];
  const slot = forcedSlot ?? pick(slots);
  const level = Math.max(1, floor + Math.floor(Math.random() * 2));

  const {stats,bonus}=rollStats(slot,heroClass,rarity,level);
  const baseSpec = slot === 'weapon' ? pick(WEAPON_BASES[heroClass]) : pick(SLOT_BASES[slot]);
  const material = pickMaterialForRarity(baseSpec.materials, rarity);
  const matSpec = MATERIAL_META[material];
  const suffix = rarity !== 'common' || slot !== 'weapon' ? ` ${pick(suffixes[bonus])}` : '';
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
      stats: { damage: 5, magicDamage: 9 },
      rarity: 'magic',
    },
    necromancer: {
      name: 'Костяная булава Жатвы',
      material: 'bone',
      iconId: 'wpn_skull_mace',
      stats: { damage: 5, magicDamage: 8, lifeSteal: .5 },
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
    flavor: `${MATERIAL_META[s.material].label}. Верное оружие, с которым вы спустились в Тёмный Предел.`,
  };
}
