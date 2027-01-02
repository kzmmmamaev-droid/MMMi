import {freshTribalQuests,tribalQuests,questForOffer,creditTribalQuest,claimTribalQuest,type TribalQuestProgress} from './tribalQuests';
import {tribalLayouts} from './tribalLayout';
import type {GameSave,SavedFloor} from './gameSave';
import {mountElementalAvatar} from './elementalAvatar';
import {WARRIOR_FURY_SECONDS,ROGUE_STUN_SECONDS,ROGUE_CRIT_SECONDS,ROGUE_CRIT_BONUS,ROGUE_CRIT_MULTIPLIER,heroLevelDamage,monsterArmor,armoredDamage,warriorFuryMultiplier,segmentCircleHit} from './classSkillEffects';
import { MagicVfx } from './magicVfx';
import {nextSlashDirection,randomAttackSide,advanceMelee,meleeFrame,spiderBitePose,MELEE_CONTACT,type MeleeClock,type MeleeFrame,type SlashDirection} from './heroCombatPose';
import {damageGrowth,damageRankMultiplier} from './damageGrowth';
import {mountHeroAvatar} from './heroAvatar';
import {animateEnemyPose} from './enemyMotion';
import {mountSummonedSkeleton} from './summonedSkeleton';
import {importedMonsterSpecies,mountMonsterAvatar,preloadMonsterAssets,monsterCatalog} from './monsterAvatar';
import {storySites,bellReward,village,belfry,templeEntrance,templeClearingRadius,villageName,storyBossName,storyCombatStage,storyCompleteStage,graveyard,villageRadius} from './camp';
import type {PassiveKey} from './types';
import {type Companion,buildCompanion,familiars} from './companions';
import {companionLeash,findCompanionLanding,shouldReturnToHero,companionFollowBand,shouldCatchUp,companionRoamPoint} from './companionFollow';
import {creatureGait,normalizedCreatureStride} from './creatureGait';
import {isQuadruped,quadrupedGait} from './quadrupedGait';
import {CORPSE_LIFETIME,CorpseMotion,corpseVariant} from './corpseMotion';
import { SceneLighting } from './lighting';
import {HeroMotion} from './heroMotion';
import {findJumpSupport} from './jumpSupport';
import {advanceJump,jumpPose,JUMP_TAKEOFF,JUMP_FLIGHT,JUMP_VELOCITY,JUMP_HEIGHT,JUMP_GRAVITY,stepFlight,type AirFlight} from './heroJump';
import {slopeTravelBlocked,steepGrade} from './terrainSlopes';
import {joystickSteering} from './joystickSteering';
import {advancePlague,startPlague,plagueDamageRange,plagueRadius,PLAGUE_COLOR,PLAGUE_RANGE,type PlagueState} from './plague';
import {camp,forestRadius,tribalVillageAt,trails,cellar,cellarExit,cellarRoute,residents,hunt,expeditionReward,offers,type Offer,type Resident} from './camp';
import {createForest,makeStairs} from './forest';
import {forestDanger,forestFrontier,forestEncounters,forestSheltered,forestSpawnAllowed} from './forestEncounters';
import {ForestSpawnQueue} from './forestSpawnQueue';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArchwaySpec,
  BossTier,
  DUNGEON_HALF,
  EnemySpawnSpec,
  getFloorBlueprint,
  WallRectSpec,
} from './dungeonLayouts';
import { createStarterWeapon, generateLootItem, RARITY_META, treasureRarity, equipmentDropChance } from './loot';
import {
  ArticulatedActor,
  BossArchetypeId,
  buildAlliedSkeletonModel,
  buildArchway,
  buildBarrelProp,
  buildEnemyModel,
  buildGothicPillar,
  buildHeroModel,
  buildPartitionWall,
  buildWallTorchSconce,
  EnemyKind,
  scaleBoxUVs,
} from './models';
import {
  AltarRig,
  AltarStyle,
  buildAltarProp,
  buildBrokenPlanksProp,
  buildCornerAgingProp,
  buildFurnitureProp,
  buildRubbleProp,
  buildTableProp,
  buildTreasureChest,
  ChestRig,
} from './props';
import {
  applyCustomMapTransform,
  computeCustomMapWallTorches,
  disposeObject3D,
  ENVIRONMENT_PRESETS,
  LoadedCustomMap,
  loadEnvironmentTexture,
  parseCustomMapAsset,
  sampleLoadedMapHeight,
} from './mapLoader';
import { soundEngine } from './sound';
import { createDungeonTextures,dungeonFloorTileMeters, DungeonTextureSet } from './textures';
import {DUNGEON_WALL_TILE_METERS} from './masonryTextures';
import {
  CameraMode,
  CustomMapConfig,
  CustomMapMetrics,
  EnvironmentPresetId,
  EquipSlotKey,
  EquippedGear,
  FloatingDamageEvent,
  HERO_CLASSES,
  HERO_MODEL_SCALE,
  SKILL_KEYS, initialSkillLevels, skillUnlockLevel, canLearnSkill, canUseSkill, earnsSkillPoint, skillCooldownSeconds,
  HeroAttributes,
  HeroClassId,
  HudSnapshot,
  LootItem,
  MinimapDot,
  MinimapWall,
  SkillKey,
  SkillLevels,
} from './types';

// Pre-allocated math helpers (zero GC inside animation loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _wallRay = new THREE.Raycaster();
const _wallOrigin = new THREE.Vector3();
const _wallDir = new THREE.Vector3();
const _hitNormal = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();
const _occRay = new THREE.Raycaster();
const _occTarget = new THREE.Vector3();
const _occDir = new THREE.Vector3();
const _occSide = new THREE.Vector3();
const _OCC_UP = new THREE.Vector3(0, 1, 0);
const _invQuat = new THREE.Quaternion();
const _aimRay = new THREE.Raycaster();
const _aimNdc = new THREE.Vector2();
const _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _aimPoint = new THREE.Vector3();
const _DIAG = Math.SQRT1_2;
const _CARDINAL_DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const _RADIAL_DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [_DIAG, _DIAG],
  [-_DIAG, _DIAG],
  [_DIAG, -_DIAG],
  [-_DIAG, -_DIAG],
];

const ZONE_NAMES = [
  'Склеп Серого Камня',
  'Сланцевые Своды',
  'Базальтовые Копи',
  'Мшистые Руины',
  'Песчаная Гробница',
  'Гранитная Цитадель',
  'Грифельные Чертоги',
  'Известняковый Храм',
  'Багровое Пекло',
  'Обитель Бездны',
  'Погреб Рейвенвуда',
  'Катакомбы · Оссуарий',
  'Катакомбы · Древние гробницы',
];

const BOSS_NAMES = [
  'Малгарот Костяной',
  'Азгатор Пепельный',
  'Владыка Скверны Мордрек',
  'Вельзевул Железный',
  'Архидемон Тёмного Предела',
];

interface MonsterCombatSpec {
  name: string;
  hp: number;
  dmg: number;
  spd: number;
  range: number;
  ranged: boolean;
  cd: number;
  radius: number;
  xp: number;
  heavySlam?: boolean;
  toxicTheme?: boolean;
  projectileColor?: number;
}

const MONSTER_COMBAT_SPECS: Record<EnemyKind, MonsterCombatSpec> = {
  skeleton: { name: 'Гуль-Страж', hp: 84, dmg: 12, spd: 3.9, range: 2.2, ranged: false, cd: 0.48, radius: 0.68, xp: 24 },
  knight: { name: 'Орк-Рыцарь', hp: 162, dmg: 18, spd: 3.5, range: 2.5, ranged: false, cd: 0.56, radius: 0.86, xp: 52, heavySlam: true },
  wraith: { name: 'Лич Бездны', hp: 78, dmg: 14, spd: 4.7, range: 2.2, ranged: false, cd: 0.44, radius: 0.68, xp: 30 },
  brute: { name: 'Орк-Мясник', hp: 205, dmg: 20, spd: 2.9, range: 2.5, ranged: false, cd: 0.64, radius: 0.94, xp: 56, heavySlam: true, toxicTheme: true },
  goblin: { name: 'Гоблин-Мародёр', hp: 62, dmg: 10, spd: 4.8, range: 1.9, ranged: false, cd: 0.38, radius: 0.6, xp: 20 },
  ratman: { name: 'Гоблин-Алхимик', hp: 68, dmg: 12, spd: 4.1, range: 9.8, ranged: true, cd: 0.64, radius: 0.64, xp: 26, projectileColor: 0x22c55e },
  kobold: { name: 'Лич-Шаман', hp: 70, dmg: 13, spd: 3.7, range: 10.2, ranged: true, cd: 0.62, radius: 0.64, xp: 28, projectileColor: 0xf97316 },
  ogre: { name: 'Орк-Громила', hp: 230, dmg: 22, spd: 2.8, range: 2.6, ranged: false, cd: 0.68, radius: 0.96, xp: 62, heavySlam: true },
  spider: { name: 'Пещерный Паук', hp: 66, dmg: 11, spd: 5.2, range: 1.95, ranged: false, cd: 0.36, radius: 0.72, xp: 22 },
  beetle: { name: 'Панцирный Паук', hp: 145, dmg: 15, spd: 3.4, range: 2.15, ranged: false, cd: 0.54, radius: 0.84, xp: 42 },
  imp: { name: 'Малый Демон', hp: 56, dmg: 10, spd: 5.4, range: 1.9, ranged: false, cd: 0.36, radius: 0.62, xp: 20 },
  wolf: { name: 'Лютый Волк', hp: 78, dmg: 13, spd: 5.5, range: 2.05, ranged: false, cd: 0.4, radius: 0.7, xp: 26 },
  bear: { name: 'Лютый Медведь', hp: 148, dmg: 16, spd: 4.1, range: 2.4, ranged: false, cd: .85, radius: .96, xp: 40 },
  demon: { name: 'Рогатый Демон', hp: 226, dmg: 22, spd: 3.8, range: 2.55, ranged: false, cd: .8, radius: .94, xp: 64, heavySlam: true },
  golem: { name: 'Мшистый Голем', hp: 245, dmg: 21, spd: 2.6, range: 2.6, ranged: false, cd: 0.7, radius: 0.98, xp: 66, heavySlam: true, toxicTheme: true },
  gargoyle: { name: 'Каменный Страж', hp: 148, dmg: 17, spd: 4.1, range: 2.35, ranged: false, cd: 0.52, radius: 0.82, xp: 46, heavySlam: true },
  sentinel: { name: 'Орк-Страж', hp: 138, dmg: 16, spd: 3.6, range: 2.7, ranged: false, cd: 0.54, radius: 0.78, xp: 44, heavySlam: true },
  mimic: { name: 'Паук-Засадник', hp: 152, dmg: 19, spd: 3.8, range: 2.15, ranged: false, cd: 0.5, radius: 0.76, xp: 48 },
  mushroom: { name: 'Мшистый Громила', hp: 175, dmg: 18, spd: 2.9, range: 2.4, ranged: false, cd: 0.62, radius: 0.88, xp: 50, heavySlam: true, toxicTheme: true },
  toad: { name: 'Болотный Паук', hp: 112, dmg: 14, spd: 3.6, range: 2.3, ranged: false, cd: 0.52, radius: 0.78, xp: 34, toxicTheme: true },
  leshy: { name: 'Лич Древнего Леса', hp: 135, dmg: 15, spd: 3.3, range: 10.0, ranged: true, cd: 0.66, radius: 0.8, xp: 44, projectileColor: 0x84cc16 },
  cultist: { name: 'Лич-Культист', hp: 76, dmg: 14, spd: 3.4, range: 10.6, ranged: true, cd: 0.6, radius: 0.7, xp: 32, projectileColor: 0xf59e0b },
  boss: { name: 'Повелитель Бездны', hp: 1680, dmg: 26, spd: 7.6, range: 3.5, ranged: false, cd: 0.62, radius: 1.45, xp: 160, heavySlam: true },
};

interface ObstacleCircle {
  x: number;
  z: number;
  radius: number;
  jumpTop?:number;
}

interface WallBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  jumpTop?:number;
}

interface OcclusionMaterialState {
  mat: THREE.Material;
  origOpacity: number;
  origTransparent: boolean;
  origDepthWrite: boolean;
  wasFading: boolean;
}

interface OcclusionUnit {
  meshes: THREE.Mesh[];
  materials: OcclusionMaterialState[];
  fadeFactor: number;
  occlusionDistance: number;
  isMergedCutaway: boolean;
}

interface DestructibleBarrel {
  id: number;
  x: number;
  z: number;
  radius: number;
  mesh: THREE.Group;
  destroyed: boolean;
}

interface TorchSpot {
  x: number;
  y: number;
  z: number;
  baseIntensity: number;
}

interface ChestEntity {
  id: number;
  x: number;
  z: number;
  locked: boolean;
  opened: boolean;
  openProgress: number;
  rig: ChestRig;
}

interface AltarEntity {
  id: number;
  x: number;
  z: number;
  style: AltarStyle;
  name: string;
  used: boolean;
  rig: AltarRig;
}

interface EnemyEntity {
  tribalBoss?:EnemySpawnSpec["tribalBoss"];
  plague?:PlagueState;
  floorSpawnIndex?:number;
  patrol:{x:number,z:number,walk:boolean,timer:number,heading:number};
  id: number;
  kind: EnemyKind;
  name: string;
  actor: ArticulatedActor;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  damage: number;
  speed: number;
  attackRange: number;
  isRanged: boolean;
  heavySlam: boolean;
  toxicTheme: boolean;
  projectileColor: number;
  attackCooldown: number;
  attackTimer: number;
  windupTimer: number;
  windupDuration: number;
  isWindingUp: boolean;
  hitFlashTimer: number;
  stunTimer: number;
  slowTimer: number;
  alertTimer: number;
  walkPhase: number;
  baseScale: number;
  attackAnimTimer: number;
  meleeSwing?:MeleeClock;
  attackDirection?:SlashDirection;
  moveBlend: number;
  telegraphRing: THREE.Mesh | null;
  xpValue: number;
  isElite: boolean;
  isBoss: boolean;
  isMiniBoss: boolean;
  bossTier?: BossTier;
  bossArchetype?: BossArchetypeId;
  visual?: ReturnType<typeof mountSummonedSkeleton> | ReturnType<typeof mountMonsterAvatar>;
  linkedChestId?: number;
  dead: boolean;
  deathTimer: number;
  corpse?:CorpseMotion;
  quadrupedStride?:number;
}

interface AllyEntity {
  meleeSwing?:MeleeClock;
  effectTimer?:number;
  kind?:Companion;
  animate?:ReturnType<typeof buildCompanion>['animate'];
  visualDispose?:()=>void;
  stride?:number;
  quadrupedStride?:number;
  returning?:boolean;
  followStall?:number;
  recallRetry?:number;
  catchingUp?:boolean;
  roamTimer?:number;
  roamGoal?:{x:number,z:number}|null;
  id: number;
  actor: ArticulatedActor;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  hitFlashTimer: number;
  walkPhase: number;
  orbitAngle: number;
  dead: boolean;
  deathTimer: number;
}

interface ProjectileEntity {
  explosionRadius?:number;
  bloodDrain?:boolean;
  returnHeal?:number;
  trailColor: number;
  age: number;
  trailCarry: number;
  energetic: boolean;
  drainPct: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  fromPlayer: boolean;
  piercing: boolean;
  hitIds: Set<number>;
  radius: number;
}

interface SlashVfx {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  expandSpeed: number;
  spinSpeed: number;
}

interface ParticleVfx {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface WorldLootDrop {
  id: string;
  kind: 'gold' | 'orb' | 'item';
  x: number;
  z: number;
  amount: number;
  item?: LootItem;
  group: THREE.Group;
  beam?: THREE.Mesh;
  age: number;
}

interface FloorVisit {
  enemies:Map<number,number>;
  total:number;
  portalOpen:boolean;
  chests:Map<number,{opened:boolean,locked:boolean}>;
  altars:Set<number>;
  barrels:Set<number>;
  drops:Omit<WorldLootDrop,'group'|'beam'>[];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingDamage: (evt: FloatingDamageEvent) => void;
  onRespawn?: () => void;
}

export class DungeonEngine {
  private container: HTMLElement;
  private heroClass: HeroClassId;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: DungeonTextureSet;
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();

  // Lighting & environment
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private playerLight!: THREE.PointLight;
  private defaultEnvTexture: THREE.Texture | null = null;
  private customEnvTexture: THREE.Texture | null = null;
  private envPreset: EnvironmentPresetId = 'crypt';
  private customMapConfig: CustomMapConfig | null = null;
  private loadedCustomMap: LoadedCustomMap | null = null;
  private flameMeshes: THREE.Mesh[] = [];
  private lighting!: SceneLighting;
  private groundForLight = (x:number,z:number) => this.getGroundY(x,z);
  private torchSpots: TorchSpot[] = [];
  private customTorchGroup = new THREE.Group();
  private customFlameMeshes: THREE.Mesh[] = [];
  private customTorchSpots: TorchSpot[] = [];
  private torchLightPool: THREE.PointLight[] = [];
  private nearestTorchIndices: number[] = [];
  private nearestTorchDists: number[] = [];
  private proceduralOccludables: THREE.Mesh[] = [];
  private proceduralOcclusionUnits: OcclusionUnit[] = [];
  private customOcclusionUnits: OcclusionUnit[] = [];
  private levelGroup = new THREE.Group();
  private proceduralGroup = new THREE.Group();
  private customMapGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();
  private lootGroup = new THREE.Group();

  // Hero state
  private heroActor!: ArticulatedActor;
  private playerX = 0;
  private playerZ = 31;
  private allyOwnerLast?:{x:number,z:number};
  private allyOwnerQuiet=0;
  private playerYaw = Math.PI;
  private moveInputX = 0;
  private moveInputY = 0;
  private joyInputX = 0;
  private joyInputY = 0;
  private motion!: HeroMotion;
  private heroAvatar?: ReturnType<typeof mountHeroAvatar>;
  private swingDuration = .36;
  private strikePending = false;
  private skillSwing = false;
  private attackCombo = 0;
  private slashDirection:SlashDirection=1;
  private attackSwingTimer = 0;
  private attackCooldown = 0;
  private jumpTime = -1;
  private airFlight:AirFlight|null=null;
  private perchY:number|null=null;
  private airPreviousY:number|null=null;
  private landingAssistPad=0;
  private invulnTimer = 0;
  private hitFlashTimer = 0;

  // RPG Progression
  private level = 1;
  private xp = 0;
  private xpToNext = 110;
  private gold = 0;
  private potions = 3;
  private maxPotions = 5;
  private potionCooldown = 0;
  private statPoints = 0;
  private skillPoints = 0;
  private skillLevels: SkillLevels = { skill1: 0, skill2: 0, skill3: 0, skill4: 0, skill5: 0, skill6: 0 };
  private kills = 0;
  private attributes: HeroAttributes = {
    strength: 10,
    agility: 10,
    vitality: 10,
    wisdom: 10,
  };
  private equipped: EquippedGear = {
    weapon: null,
    helmet: null,
    armor: null,
    greaves: null,
    shield: null,
    boots: null,
    belt: null,
    ring1: null,
    ring2: null,
    amulet: null,
  };
  private inventory: LootItem[] = [];
  private hp = 200;
  private mana = 100;

  // Skill Cooldowns & Buffs
  private cooldowns = {
    skill1: 0,
    skill2: 0,
    skill3: 0,
    skill4: 0,
    skill5: 0,
    skill6: 0,
    jump: 0,
  };
  private passives:Record<PassiveKey,number>={offense:0,defense:0};
  private stealth=0;
  private veilMaterials=new Map<THREE.Material,Pick<THREE.Material,'opacity'|'transparent'>>();
  private warriorShieldTimer = 0;
  private rogueCritTimer = 0;
  private warriorFuryTimer = 0;
  private warriorFuryPower = 1;
  private warriorShieldGroup: THREE.Group | null = null;
  private warriorShieldUnits: THREE.Group[] = [];

  // Floor & Entities
  private floor = 1;
  private totalFloorEnemies = 0;
  private portalOpen = false;
  private portalPos = new THREE.Vector3(0, 0, -34);
  private stairs: ReturnType<typeof makeStairs> | null = null;
  private cellarLooseWall:THREE.Group|null=null;
  private cellarWallRevealed=false;
  private entryPos:THREE.Vector3|null=null;
  private floorVisits=new Map<string,FloorVisit>();
  private visitKey(floor=this.floor){return this.route.title+':'+floor;}
  private saveFloorVisit(){
    if(!this.floor||this.loadedCustomMap)return;
    this.floorVisits.set(this.visitKey(),{
      enemies:new Map(this.enemies.filter(e=>!e.dead&&e.floorSpawnIndex!==undefined).map(e=>[e.floorSpawnIndex!,e.hp])),
      total:this.totalFloorEnemies,portalOpen:this.portalOpen,
      chests:new Map(this.chests.map(c=>[c.id,{opened:c.opened,locked:c.locked}])),
      altars:new Set(this.altars.filter(a=>a.used).map(a=>a.id)),
      barrels:new Set(this.barrels.flatMap((b,i)=>b.destroyed?[i]:[])),
      drops:this.drops.map(({group,beam,...d})=>d),
    });
  }
  private restoreFloorVisit(visit:FloorVisit){
    this.totalFloorEnemies=visit.total;
    this.portalOpen=this.inCellar?this.cellarWallRevealed:visit.portalOpen;
    if(this.portalOpen)this.stairs?.open();
    for(const c of this.chests){
      const state=visit.chests.get(c.id);if(!state)continue;
      Object.assign(c,state);
      if(c.opened){c.openProgress=1;c.rig.lidPivot.rotation.x=-1.55;(c.rig.sealRing.material as THREE.MeshBasicMaterial).opacity=0;}
    }
    for(const a of this.altars)if(visit.altars.has(a.id)){
      a.used=true;(a.rig.auraRing.material as THREE.MeshBasicMaterial).opacity=.08;
      (a.rig.crystalMesh.material as THREE.MeshStandardMaterial).emissiveIntensity=.2;
    }
    for(const i of visit.barrels){const b=this.barrels[i];if(b){b.destroyed=true;b.mesh.visible=false;}}
    for(const d of visit.drops){
      if(d.kind==='gold')this.spawnGoldDrop(d.x,d.z,d.amount);
      else if(d.kind==='orb')this.spawnOrbDrop(d.x,d.z);
      else if(d.item)this.spawnItemDrop(d.x,d.z,d.item);
      else continue;
      this.drops[this.drops.length-1].age=d.age;
    }
  }
  private forest?: ReturnType<typeof createForest>;
  private route = trails[0];
  private get inCellar(){return this.floor===1&&this.route===cellarRoute&&!this.loadedCustomMap;}
  private get inCatacombs(){return this.floor>0&&this.route===cellarRoute&&!this.loadedCustomMap;}
  private catacombsCleared=false;
  private get difficulty(){return this.floor && !this.loadedCustomMap ? this.route.factor : 1;}
  private get rewardScale(){return 1+Math.max(0,this.difficulty-.88)*(this.floor && !this.loadedCustomMap ? .9 : 0);}
  private savedLight = {fog: ENVIRONMENT_PRESETS.crypt.defaultFog, exposure: ENVIRONMENT_PRESETS.crypt.defaultExposure};
  private obstacles: ObstacleCircle[] = [];
  private wallBoxes: WallBox[] = [];
  private minimapWalls: MinimapWall[] = [];
  private barrels: DestructibleBarrel[] = [];
  private chests: ChestEntity[] = [];
  private altars: AltarEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private allies: AllyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private slashes: SlashVfx[] = [];
  private particles: ParticleVfx[] = [];
  private drops: WorldLootDrop[] = [];
  private nextEntityId = 1;
  private nextDamageId = 1;
  private attackHeld = false;
  private cursorAimActive = false;
  private cursorClientX = 0;
  private cursorClientY = 0;

  // Camera & UX
  private cameraMode: CameraMode = 'third_person';
  private cameraAzimuth = 0;
  private cameraOrbit = 0;
  private cameraTilt = 0;
  private cameraZoom = 1;
  private cameraZoomVisual = 1;
  private cameraFogBase = ENVIRONMENT_PRESETS.crypt.defaultFog;
  private camPos = new THREE.Vector3(0, 10, 40);
  private camLook = new THREE.Vector3(0, 1.2, 28);
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private isDead = false;
  private isPaused = false;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private hudSyncTimer = 0;

  private magicVfx = new MagicVfx();

  constructor(
    container: HTMLElement,
    heroClass: HeroClassId,
    callbacks: EngineCallbacks,
    initialCustomMap?: CustomMapConfig | null,
    initialSave?: GameSave
  ) {
    this.container = container;
    this.heroClass = heroClass;
    this.skillLevels = initialSkillLevels(heroClass);
    this.callbacks = callbacks;

    this.equipped.weapon = createStarterWeapon(heroClass);
    this.hp = this.getMaxHp();
    this.mana = this.getMaxMana();

    this.initThree();
    this.buildHero();
    if(initialSave&&initialSave.heroClass===heroClass)this.restoreGame(initialSave);
    else{this.loadFloor(initialCustomMap?.url ? 1 : 0);this.spawnStartingSkeleton();}

    if (initialCustomMap && (initialCustomMap.url || initialCustomMap.envMapUrl)) {
      this.setEnvironmentSettings(
        initialCustomMap.envPreset,
        initialCustomMap.fogDensity,
        initialCustomMap.exposure
      );
      if (initialCustomMap.url) {
        this.loadCustomMap(initialCustomMap).catch((err) => {
          console.error('Failed to load initial custom map:', err);
          this.showBanner('Не удалось загрузить пользовательскую карту', 3.0);
        });
      } else if (initialCustomMap.envMapUrl && initialCustomMap.envMapExt) {
        this.loadCustomEnvMap(initialCustomMap.envMapUrl, initialCustomMap.envMapExt).catch(() => {});
      }
    }

    this.pushHudSnapshot();

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
    this.startLoop();
  }

  private detectSoftwareWebGL(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareWebGL();
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    const cryptPreset = ENVIRONMENT_PRESETS.crypt;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = cryptPreset.defaultExposure;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.container.innerHTML = '';
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(cryptPreset.bgHex);
    this.cameraFogBase=cryptPreset.defaultFog;
    this.scene.fog = new THREE.FogExp2(cryptPreset.bgHex, this.cameraFogBase);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.defaultEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.defaultEnvTexture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.2, 220);

    this.textures = createDungeonTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.textures.floorColor.repeat.set(1, 1);
    this.textures.floorRoughness.repeat.set(1, 1);
    this.textures.floorBump.repeat.set(1, 1);

    this.hemiLight = new THREE.HemisphereLight(
      cryptPreset.hemiSky,
      cryptPreset.hemiGround,
      cryptPreset.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(cryptPreset.keyColor, cryptPreset.keyIntensity);
    this.keyLight.position.set(16, 26, 14);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 17;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    this.keyLight.shadow.camera.updateProjectionMatrix();
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(cryptPreset.rimColor, cryptPreset.rimIntensity);
    this.rimLight.position.set(-14, 12, -20);
    this.scene.add(this.rimLight);

    this.playerLight = new THREE.PointLight(0xffa663, 2.55, 12.5, 1.45);
    this.playerLight.position.set(0, 3.2, 0);
    this.scene.add(this.playerLight);

    const poolSize = this.isSoftwareGl || matchMedia('(pointer: coarse)').matches ? 6 : 8;
    this.torchLightPool = [];
    this.nearestTorchIndices = new Array(poolSize).fill(-1);
    this.nearestTorchDists = new Array(poolSize).fill(Infinity);
    for (let i = 0; i < poolSize; i++) {
      const tl = new THREE.PointLight(0xff8432, 0, 23, 1.35);
      tl.castShadow = false;
      this.scene.add(tl);
      this.torchLightPool.push(tl);
    }

    this.scene.add(
      this.customMapGroup,
      this.proceduralGroup,
      this.levelGroup,
      this.vfxGroup,
      this.magicVfx.root,
      this.lootGroup
    );

    this.lighting = new SceneLighting(this.renderer,this.scene,this.keyLight,this.torchLightPool[0],this.isSoftwareGl);
    this.buildWarriorShieldEffect();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildWarriorShieldEffect(): void {
    const root = new THREE.Group();
    root.visible = false;

    const shieldMat = new THREE.MeshStandardMaterial({
      map: this.textures.shieldColor,
      alphaMap: this.textures.shieldAlpha,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.28,
      metalness: 0.68,
      emissive: 0xd97706,
      emissiveIntensity: 0.38,
    });

    const halfWidth = 0.42;
    const height = 0.98;
    const tiltRad = THREE.MathUtils.degToRad(7.5); // +/-7.5 deg = 15 deg dihedral angle between 2 polygons
    const orbitRadius = 1.36;

    this.warriorShieldUnits = [];
    for (let i = 0; i < 3; i++) {
      const unit = new THREE.Group();
      const angle = (i * Math.PI * 2) / 3;
      unit.position.set(Math.sin(angle) * orbitRadius, 1.2, Math.cos(angle) * orbitRadius);
      unit.rotation.y = angle;

      // Left rectangular polygon (UV u in [0, 0.5]) angled -7.5 deg
      const leftGeo = new THREE.PlaneGeometry(halfWidth, height);
      const leftUv = leftGeo.attributes.uv as THREE.BufferAttribute;
      for (let v = 0; v < leftUv.count; v++) {
        leftUv.setX(v, leftUv.getX(v) * 0.5);
      }
      leftUv.needsUpdate = true;
      leftGeo.translate(-halfWidth * 0.5, 0, 0);
      const leftMesh = new THREE.Mesh(leftGeo, shieldMat);
      leftMesh.rotation.y = -tiltRad;

      // Right rectangular polygon (UV u in [0.5, 1.0]) angled +7.5 deg -> 15 deg between polygons
      const rightGeo = new THREE.PlaneGeometry(halfWidth, height);
      const rightUv = rightGeo.attributes.uv as THREE.BufferAttribute;
      for (let v = 0; v < rightUv.count; v++) {
        rightUv.setX(v, 0.5 + rightUv.getX(v) * 0.5);
      }
      rightUv.needsUpdate = true;
      rightGeo.translate(halfWidth * 0.5, 0, 0);
      const rightMesh = new THREE.Mesh(rightGeo, shieldMat);
      rightMesh.rotation.y = tiltRad;

      unit.add(leftMesh, rightMesh);
      root.add(unit);
      this.warriorShieldUnits.push(unit);
    }

    this.warriorShieldGroup = root;
    this.scene.add(root);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private handleContextRestored = (): void => {
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.lighting.resize();
    this.lastTime = performance.now();
    this.startLoop();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.lighting.resize();
  };

  private buildHero(): void {
    this.heroActor = buildHeroModel(this.heroClass, this.textures);
    this.heroActor.root.scale.setScalar(HERO_MODEL_SCALE);
    this.motion = new HeroMotion(this.heroActor,this.heroClass);
    this.scene.add(this.heroActor.root);
    this.heroAvatar=mountHeroAvatar(this.heroActor,this.heroClass,()=>{const remaining=this.stealth;if(remaining){this.setStealth(0);this.setStealth(remaining);}},this.textures);
    this.heroAvatar.setWeapon(this.equipped.weapon);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private nearTrail() {
    return this.floor === 0 ? trails.find(g => this.playerZ>=g.z && Math.hypot(g.x-this.playerX,g.z-this.playerZ)<5.4) : undefined;
  }

  private pendingForestSpawns = new ForestSpawnQueue();
  private lastTribalVillage:string|null=null;
  private forestRespawns: {spec:EnemySpawnSpec;readyAt:number}[] = [];
  private forestRespawnClock=0;
  private tribalQuestProgress:TribalQuestProgress=freshTribalQuests();
  private tribalBossReadyAt:Partial<Record<"goblin"|"orc",number>>={};
  private updateTribalBosses(now=Date.now()){
    if(this.floor)return;
    for(const {boss} of tribalLayouts){
      const id=boss.tribalBoss!;
      if((this.tribalBossReadyAt[id]??0)>now||this.enemies.some(e=>!e.dead&&e.tribalBoss===id)||Math.hypot(boss.x-this.playerX,boss.z-this.playerZ)>75)continue;
      this.spawnEnemyFromSpec(boss,1,1);this.totalFloorEnemies++;
    }
  }
  private nextForestRespawn=0;

  private updateForestRespawns(dt:number):void {
    if(this.floor)return;
    this.forestRespawnClock+=dt;
    if(this.forestRespawnClock<this.nextForestRespawn)return;
    const now=this.forestRespawnClock;
    for(let i=0;i<this.forestRespawns.length;i++){
      const entry=this.forestRespawns[i];
      if(entry.readyAt>now)continue;
      const distance=Math.hypot(entry.spec.x-this.playerX,entry.spec.z-this.playerZ);
      // Avoid appearance within the player's immediate view/attack range.
      if(distance<24||distance>45)continue;
      const before=this.enemies.length;
      this.spawnEnemyFromSpec(entry.spec,1,1);
      if(this.enemies.length>before){
        this.forestRespawns.splice(i,1);
        this.nextForestRespawn=now+5;
      }else entry.readyAt=now+15;
      break;
    }
  }

  private spawnNearbyForestEnemies(budget=3):void {
    if(this.floor || !this.pendingForestSpawns.length)return;
    for(const spec of this.pendingForestSpawns.takeNear(this.playerX,this.playerZ,45,budget)){
      const before=this.enemies.length;
      this.spawnEnemyFromSpec(spec,1,1);
      if(this.enemies.length===before)this.totalFloorEnemies--;
    }
  }

  private loadFloor(floorNum: number, returning = false): void {
    const visit=floorNum?this.floorVisits.get(this.visitKey(floorNum)):undefined;
    this.entryPos=null;
    this.jumpTime = -1;this.airFlight=null;this.perchY=null;
    this.attackSwingTimer = 0;
    this.strikePending = false;
    this.attackCooldown = 0;
    this.skillSwing = false;
    this.attackHeld = false;
    this.stairs = null;
    this.cellarLooseWall=null;
    if (this.forest?.root.visible) {
      this.forest.root.visible = false;
      this.setEnvironmentSettings(this.envPreset, this.savedLight.fog,this.savedLight.exposure);
    }
    this.floor = floorNum;
    this.portalOpen = false;
    this.obstacles = [];
    this.wallBoxes = [];
    this.minimapWalls = [];
    this.barrels = [];
    this.chests = [];
    this.altars = [];
    this.enemies.forEach(e=>e.visual?.dispose());
    this.enemies = [];
    this.pendingForestSpawns.reset();this.lastTribalVillage=null;
    this.forestRespawns=[];
    this.forestRespawnClock=0;
    this.nextForestRespawn=0;
    this.setStealth(0);
    for(const ally of this.allies)if(ally.dead)ally.visualDispose?.();
    this.allies=this.allies.filter(a=>!a.dead);
    for(const a of this.allies)a.actor.root.removeFromParent();
    this.projectiles = [];
    this.magicVfx.reset();
    this.slashes = [];
    this.particles = [];
    this.drops = [];
    this.flameMeshes = [];
    this.torchSpots = [];
    this.proceduralOccludables = [];
    this.proceduralOcclusionUnits = [];

    // Release GPU buffers for the previous floor while keeping shared texture maps.
    for(const group of [this.proceduralGroup,this.levelGroup,this.vfxGroup,this.lootGroup]){
      group.traverse(part=>{
        if (!(part instanceof THREE.Mesh)) return;
        part.geometry.dispose();
        for(const m of Array.isArray(part.material)?part.material:[part.material])m.dispose();
      });
    }
    this.clearGroup(this.proceduralGroup);
    this.clearGroup(this.levelGroup);
    this.clearGroup(this.vfxGroup);
    this.clearGroup(this.lootGroup);

    if (floorNum === 0) {
      if (!this.forest) {
        this.forest = createForest();
        this.scene.add(this.forest.root);
      }
      this.savedLight = {fog:this.cameraFogBase,exposure:this.renderer.toneMappingExposure};
      this.forest.root.visible = true;
      this.torchSpots.push(this.forest.fire);
      this.obstacles = [...this.forest.solids];
      this.wallBoxes.push(...this.forest.hamlet.walls,...this.forest.tribalWalls);
      this.forest.hamlet.setStage(this.bellStage);
      this.totalFloorEnemies = 0;
      this.scene.background = new THREE.Color(0x243d48);
      this.cameraFogBase=.029;
      this.scene.fog = new THREE.FogExp2(0x254655,this.cameraFogBase);
      this.hemiLight.color.setHex(0xbde2ff);
      this.hemiLight.groundColor.setHex(0x58412b);
      this.hemiLight.intensity = .83;
      this.keyLight.color.setHex(0xabcfff);
      this.keyLight.intensity = 1.21;
      this.rimLight.color.setHex(0x6bbfee);
      this.rimLight.intensity = .89;
      this.playerX = returning ? this.route.x : .7;
      this.playerZ = returning ? this.route.z+3.1 : 5.6;
      void preloadMonsterAssets();
      this.pendingForestSpawns.reset(forestEncounters());
      this.totalFloorEnemies=this.pendingForestSpawns.length;
      this.spawnNearbyForestEnemies(12);
      if(this.bellStage===storyCombatStage){this.spawnStoryMonster();this.totalFloorEnemies++;}
      this.playerYaw = returning ? 0 : Math.PI;
      this.heroActor.root.position.set(this.playerX,this.getGroundY(this.playerX,this.playerZ),this.playerZ);
      this.heroActor.root.rotation.y = this.playerYaw;
      for(const a of this.allies)this.placeAlly(a);
      this.updateCamera(1);
      this.showBanner(returning ? (this.route===cellarRoute ? (this.catacombsCleared?'Катакомбы исследованы · Рейвенвуд':'Вы снова в Рейвенвуде') : 'Вы снова в лесу · '+this.route.title) : 'Лагерь у трёх троп · Подойдите к следопыту', 3.2);
      return;
    }
    const plan = this.route.plans[floorNum-1];
    const bp = getFloorBlueprint(plan);
    this.textures.applyFloorTheme(plan);
    const arenaHalf = this.getArenaHalf();
    const coordScale = arenaHalf / DUNGEON_HALF;

    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.floorColor,
      roughnessMap: this.textures.floorRoughness,
      bumpMap: this.textures.floorBump,
      bumpScale: 0.018,
      roughness: 0.96,
      metalness: 0,
    });

    const tileMeters=dungeonFloorTileMeters(plan);
    if (bp.walkableRects.length > 0) {
      // Exact segmented room-and-corridor floor meshes with seamless world-space UVs
      for (const rect of bp.walkableRects) {
        const w = rect.x2 - rect.x1;
        const d = rect.z2 - rect.z1;
        const cx = (rect.x1 + rect.x2) * 0.5;
        const cz = (rect.z1 + rect.z2) * 0.5;

        const floorGeo = new THREE.PlaneGeometry(w, d);
        const uv = floorGeo.attributes.uv;
        if (uv) {
          for (let i = 0; i < uv.count; i++) {
            const wx = rect.x1 + uv.getX(i) * w;
            const wz = rect.z2 - uv.getY(i) * d;
            uv.setXY(i, wx / tileMeters, -wz / tileMeters);
          }
          uv.needsUpdate = true;
        }
        const floorMesh = new THREE.Mesh(floorGeo, floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(cx, 0, cz);
        floorMesh.receiveShadow = true;
        this.proceduralGroup.add(floorMesh);

        this.minimapWalls.push({
          x: cx / DUNGEON_HALF,
          z: cz / DUNGEON_HALF,
          w: w / DUNGEON_HALF,
          d: d / DUNGEON_HALF,
          kind: 'floor',
        });
      }
    } else {
      const floorGeo = new THREE.PlaneGeometry(DUNGEON_HALF * 2 + 16, DUNGEON_HALF * 2 + 16);
      const floorUv = floorGeo.attributes.uv;
      if (floorUv) {
        for (let i = 0; i < floorUv.count; i++) {
          floorUv.setXY(i, (floorUv.getX(i)-.5)*(DUNGEON_HALF*2+16)/tileMeters, (floorUv.getY(i)-.5)*(DUNGEON_HALF*2+16)/tileMeters);
        }
        floorUv.needsUpdate = true;
      }
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.receiveShadow = true;
      this.proceduralGroup.add(floorMesh);

      const wallMat = new THREE.MeshStandardMaterial({
        map: this.textures.wallColor,
        bumpMap: this.textures.wallBump,
        bumpScale: 0.018,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0,
      });
      const wallLen = DUNGEON_HALF * 2 + 4;
      const outerSpecs: [number, number, number, number, number][] = [
        [0, -DUNGEON_HALF - 1.2, wallLen, 2.4, 5.2],
        [0, DUNGEON_HALF + 1.2, wallLen, 2.4, 2.5],
        [-DUNGEON_HALF - 1.2, 0, 2.4, wallLen, 5.2],
        [DUNGEON_HALF + 1.2, 0, 2.4, wallLen, 5.2],
      ];
      for (const [wx, wz, ww, wd, wh] of outerSpecs) {
        const wallGeo = new THREE.BoxGeometry(ww, wh, wd);
        scaleBoxUVs(wallGeo, ww, wh, wd, DUNGEON_WALL_TILE_METERS);
        const wall = new THREE.Mesh(wallGeo, wallMat.clone());
        wall.position.set(wx, wh / 2, wz);
        wall.receiveShadow = true;
        wall.castShadow = true;
        this.proceduralGroup.add(wall);
        this.registerProceduralOcclusionGroup([wall]);
      }
    }

    // Interior wall-mounted iron torches facing into walkable rooms & corridors
    for (let i = 0; i < bp.torches.length; i++) {
      const t = bp.torches[i];
      const { group: sconce, flameMesh } = buildWallTorchSconce();
      sconce.position.set(t.x, 1.72, t.z);
      sconce.rotation.y = t.rotY;
      this.proceduralGroup.add(sconce);
      this.flameMeshes.push(flameMesh);
      this.torchSpots.push({ x: t.lx, y: 2.27, z: t.lz, baseIntensity: 6.1 });
    }

    // Solid Room/Corridor Walls & Passable Stone Archways
    const useBuiltinWallDetails = bp.torches.length === 0;
    for (const w of bp.walls) {
      if(this.inCellar&&w.z < -10&&w.w>10){
        // The breakaway stones sit flush between the rest of the masonry.
        // Match UVs across all three sections and keep the upper wall intact.
        const opening=2.8,sideWidth=(w.w-opening)/2;
        for(const sign of [-1,1])this.addPartitionWall({...w,x:w.x+sign*(opening+sideWidth)/2,w:sideWidth},false,4.8);
        this.addPartitionWall({...w,w:opening},false,2.4,2.4);
        const panel=this.addPartitionWall({...w,w:opening},false,2.4,0,false);
        this.cellarLooseWall=panel;panel.visible=!this.cellarWallRevealed;
        const crackMat=new THREE.MeshBasicMaterial({color:0x211c18});
        const crack=(points:number[][],width:number)=>{
          const path=new THREE.CurvePath<THREE.Vector3>();
          for(let i=1;i<points.length;i++){
            const vertex=(p:number[])=>new THREE.Vector3(p[0],p[1],w.d/2+.011);
            path.add(new THREE.LineCurve3(vertex(points[i-1]),vertex(points[i])));
          }
          panel.add(new THREE.Mesh(new THREE.TubeGeometry(path,points.length*3,width,4,false),crackMat));
        };
        crack([[-.8,2.4],[-.65,1.98],[-.83,1.68],[-.44,1.44],[-.46,1.03],[-.12,.78],[-.23,.39],[.05,0]],.018);
        crack([[-.46,1.03],[-.81,.92],[-1.02,.58]],.011);
        crack([[.95,2.4],[.83,1.9],[1.0,1.63],[.72,1.19],[.77,.68],[1.06,.35],[.91,0]],.015);
        const shadow=new THREE.Mesh(new THREE.PlaneGeometry(opening,2.4),new THREE.MeshBasicMaterial({color:0x100e0d}));
        shadow.position.set(w.x,1.2,w.z-w.d/2-.08);this.proceduralGroup.add(shadow);
      }else this.addPartitionWall(w,useBuiltinWallDetails,this.inCellar?4.8:2.4);
    }
    for (const a of bp.archways) {
      this.addArchway(a);
    }

    // Floor Rune Circles in Chambers
    for (const r of bp.runes) {
      const rune = new THREE.Mesh(
        new THREE.PlaneGeometry(r.size, r.size),
        new THREE.MeshBasicMaterial({
          map: this.textures.runeCircle,
          color: r.color,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      );
      rune.rotation.x = -Math.PI / 2;
      rune.position.set(r.x, 0.03, r.z);
      this.proceduralGroup.add(rune);
    }

    // Gothic Pillars with flickering braziers
    for (let i = 0; i < bp.pillars.length; i++) {
      const [px, pz] = bp.pillars[i];
      const { group, flameMesh } = buildGothicPillar(
        this.textures.wallColor,
        true,
        this.textures.wallBump
      );
      group.position.set(px, 0, pz);
      this.proceduralGroup.add(group);
      this.obstacles.push({ x: px, z: pz, radius: 1.2 });
      if (flameMesh) this.flameMeshes.push(flameMesh);
      const pillarMeshes = group.children.filter(
        (c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && c !== flameMesh
      );
      this.registerProceduralOcclusionGroup(pillarMeshes);
      this.torchSpots.push({ x: px, y: 3.15, z: pz + 1.1, baseIntensity: 6.0 });
    }

    this.proceduralGroup.visible = !this.loadedCustomMap;

    // Destructible Barrel Clusters
    for (const [bxRaw, bzRaw] of bp.barrels) {
      const bx = bxRaw * coordScale;
      const bz = bzRaw * coordScale;
      const mesh = buildBarrelProp(this.textures);
      mesh.position.set(bx, this.getGroundY(bx, bz), bz);
      this.levelGroup.add(mesh);
      this.registerSolidPropOcclusion(mesh);
      this.barrels.push({
        id: this.nextEntityId++,
        x: bx,
        z: bz,
        radius: 0.6,
        mesh,
        destroyed: false,
      });
    }

    // Treasure Chests in Mini-Boss Chambers
    for (const ch of bp.chests) {
      const cx = ch.x * coordScale;
      const cz = ch.z * coordScale;
      const rig = buildTreasureChest(this.textures);
      rig.group.position.set(cx, this.getGroundY(cx, cz), cz);
      rig.group.rotation.y = ch.rotY;
      this.levelGroup.add(rig.group);
      this.registerSolidPropOcclusion(rig.group);
      this.obstacles.push({ x: cx, z: cz, radius: 0.78 });
      this.chests.push({
        id: ch.id,
        x: cx,
        z: cz,
        locked: true,
        opened: false,
        openProgress: 0,
        rig,
      });
    }

    // Interactive Dark Altars
    for (const al of bp.altars) {
      const ax = al.x * coordScale;
      const az = al.z * coordScale;
      const rig = buildAltarProp(this.textures, al.style);
      rig.group.position.set(ax, this.getGroundY(ax, az), az);
      rig.group.rotation.y = al.rotY;
      this.levelGroup.add(rig.group);
      this.registerSolidPropOcclusion(rig.group);
      this.obstacles.push({ x: ax, z: az, radius: 1.05 });
      this.altars.push({
        id: al.id,
        x: ax,
        z: az,
        style: al.style,
        name: al.name,
        used: false,
        rig,
      });
    }

    // Tables (intact & broken)
    for (let i = 0; i < bp.tables.length; i++) {
      const t = bp.tables[i];
      const tx = t.x * coordScale;
      const tz = t.z * coordScale;
      const tableMesh = buildTableProp(this.textures, t.broken, floorNum * 131 + i);
      tableMesh.position.set(tx, this.getGroundY(tx, tz), tz);
      tableMesh.rotation.y = t.rotY;
      this.levelGroup.add(tableMesh);
      this.registerSolidPropOcclusion(tableMesh);
      this.obstacles.push({ x: tx, z: tz, radius: 0.85 });
    }

    // Dungeon Furniture (benches, racks, shelves, sarcophagi)
    for (const f of bp.furniture) {
      const fx = f.x * coordScale;
      const fz = f.z * coordScale;
      const fMesh = buildFurnitureProp(this.textures, f.kind);
      fMesh.position.set(fx, this.getGroundY(fx, fz), fz);
      fMesh.rotation.y = f.rotY;
      this.levelGroup.add(fMesh);
      this.registerSolidPropOcclusion(fMesh);
      this.obstacles.push({ x: fx, z: fz, radius: f.kind === 'sarcophagus' ? 0.96 : 0.72 });
    }

    // Scattered Rocks & Rubble Clusters
    for (let i = 0; i < bp.rubble.length; i++) {
      const rb = bp.rubble[i];
      const rx = rb.x * coordScale;
      const rz = rb.z * coordScale;
      const rMesh = buildRubbleProp(this.textures, floorNum * 257 + i);
      const sc = rb.scale ?? 1;
      rMesh.scale.setScalar(sc);
      rMesh.position.set(rx, this.getGroundY(rx, rz), rz);
      rMesh.rotation.y = rb.rotY;
      this.levelGroup.add(rMesh);
      this.registerSolidPropOcclusion(rMesh);
      this.obstacles.push({ x: rx, z: rz, radius: 0.5 * sc });
    }

    // Broken Floorboards / Planks (walkable clutter, no obstacle collider)
    for (let i = 0; i < bp.planks.length; i++) {
      const pl = bp.planks[i];
      const px = pl.x * coordScale;
      const pz = pl.z * coordScale;
      const pMesh = buildBrokenPlanksProp(this.textures, floorNum * 389 + i);
      pMesh.scale.setScalar(pl.scale ?? 1);
      pMesh.position.set(px, this.getGroundY(px, pz), pz);
      pMesh.rotation.y = pl.rotY;
      this.levelGroup.add(pMesh);
    }

    // Corner Aging Elements (cobwebs, moss, ferns, lichen, vines in real wall/pillar/arch corners)
    for (const cw of bp.cobwebs) {
      const cwx = cw.x * coordScale;
      const cwz = cw.z * coordScale;
      const cwMesh = buildCornerAgingProp(this.textures, {
        kind: cw.kind ?? 'web',
        variant: cw.variant ?? 0,
        width: cw.width,
        height: cw.height,
        inwardX: cw.inwardX ?? 1,
        inwardZ: cw.inwardZ ?? 1,
        mode: cw.mode ?? 'wall_corner',
      });
      const baseY = this.getGroundY(cwx, cwz);
      const mountY = cw.mode === 'arch' ? 2.7 : cw.mode === 'pillar' ? 2.38 : 2.38;
      cwMesh.position.set(cwx, baseY + mountY, cwz);
      this.proceduralGroup.add(cwMesh);
    }

    const ptx = bp.portalPos[0] * coordScale;
    const ptz = bp.portalPos[1] * coordScale;
    this.portalPos.set(ptx, this.getGroundY(ptx, ptz), ptz);
    if(this.inCellar){
      this.portalOpen=this.cellarWallRevealed;
      if(this.cellarWallRevealed)this.addCellarRubble();
    }else{
      this.stairs = makeStairs(floorNum === this.route.plans.length,this.textures.stoneDetailColor,this.textures.stoneDetailBump);
      this.stairs.group.position.copy(this.portalPos);
      this.levelGroup.add(this.stairs.group);
      this.registerSolidPropOcclusion(this.stairs.group);
      this.obstacles.push({x:ptx,z:ptz,radius:1.9});
    }

    // An unlocked ascending staircase in the entrance room, never tied to a boss.
    const entry=this.inCellar?cellarExit:this.chooseEntryStairs(bp,coordScale);
    this.entryPos=new THREE.Vector3(entry.x,this.getGroundY(entry.x,entry.z),entry.z);
    const exit=makeStairs(true,this.textures.stoneDetailColor,this.textures.stoneDetailBump);
    exit.open();exit.group.position.copy(this.entryPos);
    exit.group.rotation.y='yaw' in entry?Number(entry.yaw):Math.PI;
    exit.group.scale.setScalar(.68);this.levelGroup.add(exit.group);
    this.registerSolidPropOcclusion(exit.group);
    this.obstacles.push({x:entry.x,z:entry.z,radius:1.65});

    // Place Player safely left-of-center at South Entrance facing North (-Z)
    const [spawnX, spawnZ] = this.findSafeSpawnPosition(
      returning ? ptx : bp.playerSpawn[0] * coordScale,
      returning ? ptz+2.9 : bp.playerSpawn[1] * coordScale
    );
    this.playerX = spawnX;
    this.playerZ = spawnZ;
    this.playerYaw = Math.PI;
    this.heroActor.root.position.set(this.playerX, this.getGroundY(this.playerX, this.playerZ), this.playerZ);
    this.heroActor.root.rotation.y = this.playerYaw;
    for(const a of this.allies)this.placeAlly(a);
    this.updateCamera(1.0);

    // Spawn Enemies, Mini-Bosses & Main Boss from procedural room-and-corridor blueprint
    for (const [index,s] of bp.spawns.entries()) {
      if(visit&&!visit.enemies.has(index))continue;
      const before=this.enemies.length;
      this.spawnEnemyFromSpec(s, coordScale, floorNum);
      if(this.enemies.length>before){
        const e=this.enemies[this.enemies.length-1];e.floorSpawnIndex=index;
        if(visit)e.hp=Math.min(e.maxHp,visit.enemies.get(index)!);
      }
    }
    this.totalFloorEnemies = this.enemies.length;
    if(visit)this.restoreFloorVisit(visit);

    const zoneName = this.customMapConfig
      ? this.customMapConfig.name
      : ZONE_NAMES[plan-1];
    this.showBanner(this.inCellar ? (this.cellarWallRevealed?'Погреб · Проход в катакомбы открыт':'Погреб · Осмотрите дальнюю стену') : this.inCatacombs ? `Этаж ${floorNum-1}/2 · ${zoneName}` : `Этаж ${floorNum}/3 · ${zoneName}`, 3.0);
  }

  private chooseEntryStairs(bp:ReturnType<typeof getFloorBlueprint>,scale:number){
    const [sx,sz]=bp.playerSpawn.map(v=>v*scale);
    for(const distance of [3.7,4.5,3.2,5.4])for(const [dx,dz] of [[0,1],[1,0],[-1,0],[0,-1]]){
      const x=sx+dx*distance,z=sz+dz*distance;
      if(this.isPointInsideWall(x,z,1.65))continue;
      if(this.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+1.6))continue;
      if(this.barrels.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+1.6))continue;
      if(bp.walkableRects.length&&!bp.walkableRects.some(r=>x/scale>=r.x1&&x/scale<=r.x2&&z/scale>=r.z1&&z/scale<=r.z2))continue;
      return {x,z,yaw:Math.atan2(-dx,-dz)};
    }
    const [x,z]=this.findSafeSpawnPosition(sx,sz+3.5);
    return {x,z,yaw:Math.atan2(sx-x,sz-z)};
  }

  private addCellarRubble(){
    for(const [x,z,scale] of [[-.95,-9.6,.55],[1.05,-9.65,.48],[-.55,-9.45,.3]]){
      const rubble=buildRubbleProp(this.textures,Math.round((x+2)*101));
      rubble.position.set(x,0,z);rubble.scale.setScalar(scale);this.levelGroup.add(rubble);
    }
  }

  private entryAction(){
    if(!this.floor||!this.entryPos||Math.hypot(this.playerX-this.entryPos.x,this.playerZ-this.entryPos.z)>=3.9)return null;
    return this.floor===1?(this.inCellar?'Подняться в деревню':'Выйти из склепа'):(this.inCatacombs&&this.floor===2?'Вернуться в погреб':'Вернуться на предыдущий этаж');
  }

  private goBackFloor(){
    if(!this.entryAction()||this.isDead||this.isPaused)return;
    this.saveFloorVisit();
    if(this.loadedCustomMap)this.clearCustomMap();
    this.loadFloor(this.floor-1,true);
    this.pushHudSnapshot();
  }

  private revealCellarWall(){
    if(!this.inCellar||this.cellarWallRevealed)return;
    this.cellarWallRevealed=true;this.portalOpen=true;
    if(this.cellarLooseWall)this.cellarLooseWall.visible=false;
    this.addCellarRubble();
    this.spawnParticles(this.portalPos.x,1.15,this.portalPos.z-1.6,0x948779,28,4);
    soundEngine.playHit(false);
    this.showBanner('Кладка осыпалась · За стеной проход в катакомбы',3.3);
    this.pushHudSnapshot();
  }

  private addPartitionWall(w: WallRectSpec, withBuiltinDetails = true,height=2.4,baseY=0,cap=true): THREE.Group {
    const { group, flameMeshes, torchLocalPositions } = buildPartitionWall(
      w.w,
      w.d,
      this.textures.wallColor,
      this.textures.wallBump,
      withBuiltinDetails,height,cap
    );
    group.position.set(w.x,baseY,w.z);
    if(this.inCellar){
      const mesh=group.children[0] as THREE.Mesh;
      const geo=mesh.geometry,uv=geo.attributes.uv,n=geo.attributes.normal,p=geo.attributes.position;
      for(let i=0;i<uv.count;i++){
        const wx=p.getX(i)+w.x,wy=p.getY(i)+height/2+baseY,wz=p.getZ(i)+w.z;
        uv.setXY(i,Math.abs(n.getX(i))>.5?wz/DUNGEON_WALL_TILE_METERS:wx/DUNGEON_WALL_TILE_METERS,Math.abs(n.getY(i))>.5?wz/DUNGEON_WALL_TILE_METERS:wy/DUNGEON_WALL_TILE_METERS);
      }
      uv.needsUpdate=true;
    }
    this.proceduralGroup.add(group);
    this.flameMeshes.push(...flameMeshes);
    const flameSet = new Set<THREE.Object3D>(flameMeshes);
    const wallMeshes: THREE.Mesh[] = [];
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !flameSet.has(mesh) && !(mesh.parent && flameSet.has(mesh.parent))) {
        wallMeshes.push(mesh);
      }
    });
    this.registerProceduralOcclusionGroup(wallMeshes);

    for (let t = 0; t < torchLocalPositions.length; t++) {
      const lp = torchLocalPositions[t];
      this.torchSpots.push({
        x: w.x + lp.x,
        y: lp.y,
        z: w.z + lp.z,
        baseIntensity: 5.9,
      });
    }

    this.wallBoxes.push({
      minX: w.x - w.w / 2,
      maxX: w.x + w.w / 2,
      minZ: w.z - w.d / 2,
      maxZ: w.z + w.d / 2,
    });
    this.minimapWalls.push({
      x: w.x / DUNGEON_HALF,
      z: w.z / DUNGEON_HALF,
      w: w.w / DUNGEON_HALF,
      d: w.d / DUNGEON_HALF,
      kind: 'wall',
    });
    return group;
  }

  private addArchway(a: ArchwaySpec): void {
    const thickness = a.thickness ?? 1.9;
    const { group, flameMeshes, torchLocalPositions } = buildArchway(
      a.openingWidth,
      thickness,
      this.textures.wallColor,
      this.textures.wallBump
    );
    group.position.set(a.x, 0, a.z);
    if (a.axis === 'z') {
      group.rotation.y = Math.PI / 2;
    }
    this.proceduralGroup.add(group);
    this.flameMeshes.push(...flameMeshes);

    const flameSet = new Set<THREE.Object3D>(flameMeshes);
    const archMeshes: THREE.Mesh[] = [];
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh && !flameSet.has(mesh) && !(mesh.parent && flameSet.has(mesh.parent))) {
        archMeshes.push(mesh);
      }
    });
    this.registerProceduralOcclusionGroup(archMeshes);

    for (let t = 0; t < torchLocalPositions.length; t++) {
      const lp = torchLocalPositions[t];
      const worldX = a.axis === 'z' ? a.x + lp.z : a.x + lp.x;
      const worldZ = a.axis === 'z' ? a.z - lp.x : a.z + lp.z;
      this.torchSpots.push({
        x: worldX,
        y: lp.y,
        z: worldZ,
        baseIntensity: 6.4,
      });
    }

    // Add collision boxes ONLY for the two flanking jamb pillars so central opening is passable
    const jambWidth = 1.3;
    const jambDepth = thickness + 0.28;
    const jambCenterOffset = a.openingWidth * 0.5 + jambWidth * 0.5;
    for (const sign of [-1, 1]) {
      const cx = a.axis === 'x' ? a.x + sign * jambCenterOffset : a.x;
      const cz = a.axis === 'z' ? a.z - sign * jambCenterOffset : a.z;
      const bw = a.axis === 'x' ? jambWidth : jambDepth;
      const bd = a.axis === 'x' ? jambDepth : jambWidth;
      this.wallBoxes.push({
        minX: cx - bw / 2,
        maxX: cx + bw / 2,
        minZ: cz - bd / 2,
        maxZ: cz + bd / 2,
      });
      this.minimapWalls.push({
        x: cx / DUNGEON_HALF,
        z: cz / DUNGEON_HALF,
        w: bw / DUNGEON_HALF,
        d: bd / DUNGEON_HALF,
        kind: 'wall',
      });
    }
    this.minimapWalls.push({
      x: a.x / DUNGEON_HALF,
      z: a.z / DUNGEON_HALF,
      w: (a.axis === 'x' ? a.openingWidth : thickness) / DUNGEON_HALF,
      d: (a.axis === 'x' ? thickness : a.openingWidth) / DUNGEON_HALF,
      kind: 'passage',
    });
  }

  private findWallHit(hits: THREE.Intersection[], maxDist: number): THREE.Intersection | null {
    for (let i = 0; i < hits.length; i++) {
      const hit = hits[i];
      if (hit.distance >= maxDist) break;
      if (hit.face) {
        _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
        _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
        // Ignore walkable horizontal/sloped floor surfaces so only vertical walls/pillars block
        if (_hitNormal.y > 0.55) continue;
      }
      return hit;
    }
    return null;
  }

  private isPointInsideWall(x: number, z: number, pad = 0.6): boolean {
    if (this.loadedCustomMap) {
      if (
        this.customMapConfig?.collisionMode !== 'auto' ||
        this.loadedCustomMap.colliderMeshes.length === 0 ||
        this.loadedCustomMap.triCount > 140000
      ) {
        return false;
      }
      const gy = this.getGroundY(x, z);
      _wallOrigin.set(x, gy + 0.95, z);
      _wallRay.far = pad + 0.05;
      for (const [rx, rz] of _CARDINAL_DIRS) {
        _wallDir.set(rx, 0, rz);
        _wallRay.set(_wallOrigin, _wallDir);
        const hits = _wallRay.intersectObjects(this.loadedCustomMap.colliderMeshes, false);
        if (this.findWallHit(hits, pad)) {
          return true;
        }
      }
      return false;
    }
    for (const wb of this.wallBoxes) {
      if (
        x >= wb.minX - pad &&
        x <= wb.maxX + pad &&
        z >= wb.minZ - pad &&
        z <= wb.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  }

  private isEnemySpotClear(cx: number, cz: number, radius: number): boolean {
    const half = this.getArenaHalf();
    if (Math.abs(cx) > half - 1.5 || Math.abs(cz) > half - 1.5) return false;
    if (!this.floor && !forestSpawnAllowed(cx,cz,radius+.6)) return false;
    if (this.isPointInsideWall(cx, cz, radius + 0.35)) return false;
    if (this.floor && this.getGroundY(cx, cz) > 2.4) return false;
      if(!this.floor&&this.forest?.grade&&steepGrade(this.forest.grade(cx,cz)))return false;

    if (Math.hypot(cx - this.playerX, cz - this.playerZ) < radius + 2.3) return false;
    if (Math.hypot(cx - this.portalPos.x, cz - this.portalPos.z) < radius + 1.4) return false;

    const spawnObstacles=!this.floor&&this.forest?this.forest.nearby(cx,cz):this.obstacles;
    for (const obs of spawnObstacles) {
      if (Math.hypot(cx - obs.x, cz - obs.z) < obs.radius + radius + 0.25) return false;
    }
    for (let i = 0; i < this.barrels.length; i++) {
      const b = this.barrels[i];
      if (!b.destroyed && Math.hypot(cx - b.x, cz - b.z) < b.radius + radius + 0.25) return false;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const other = this.enemies[i];
      if (other.dead) continue;
      if (Math.hypot(cx - other.x, cz - other.z) < other.radius + radius + 0.28) return false;
    }
    return true;
  }

  private findSafeEnemySpawn(preferredX: number, preferredZ: number, radius: number): [number, number] {
    if (this.isEnemySpotClear(preferredX, preferredZ, radius)) {
      return [preferredX, preferredZ];
    }

    const originValid = !this.isPointInsideWall(preferredX, preferredZ, 0.2);
    for (let ring = 0.9; ring <= 8.4; ring += 0.9) {
      for (let step = 0; step < 12; step++) {
        const ang = (step / 12) * Math.PI * 2;
        const cx = preferredX + Math.cos(ang) * ring;
        const cz = preferredZ + Math.sin(ang) * ring;
        if (!this.isEnemySpotClear(cx, cz, radius)) continue;
        if (originValid && !this.hasLineOfSight(preferredX, preferredZ, cx, cz)) continue;
        return [cx, cz];
      }
    }

    const fallback = { x: preferredX, z: preferredZ, radius };
    this.constrainToArena(fallback);
    return [fallback.x, fallback.z];
  }

  private spawnEnemyFromSpec(spec: EnemySpawnSpec, coordScale: number, floorNum: number): void {
    const rawX = spec.x * coordScale;
    const rawZ = spec.z * coordScale;
    const kind = spec.kind;
    const isElite = Boolean(spec.elite);
    const isBoss = Boolean(spec.boss);
    const tribalBoss=spec.tribalBoss;
    const forestScaled=!this.floor&&(!isBoss||!!tribalBoss);
    const isMiniBoss = Boolean(spec.miniBoss);
    const bossTier: BossTier = spec.bossTier ?? 'standard';
    const bossArch: BossArchetypeId | undefined = spec.bossArchetype;

    const tierScaleMult =
      kind === 'boss'
        ? (isMiniBoss ? 0.8 : 1.0) * (bossTier === 'dread' ? 1.1 : bossTier === 'lesser' ? 0.88 : 1.0)
        : 1.0;

    const original = MONSTER_COMBAT_SPECS[kind] ?? MONSTER_COMBAT_SPECS.skeleton;
    const initialDanger = forestScaled ? forestDanger(rawX,rawZ) : 0;
    const entityRadius = Math.min(isBoss ? 1.45 : 1.02, original.radius * tierScaleMult *
      (forestScaled ? (.86+initialDanger*.14)*(tribalBoss?1.55:1) : 1));
    const [x, z] = isBoss && !isMiniBoss
      ? [rawX, rawZ]
      : this.findSafeEnemySpawn(rawX, rawZ, entityRadius);
    // Do not place a fallback forest mob inside a tree, house or protected zone.
    if(!this.floor&&!isBoss&&!this.isEnemySpotClear(x,z,entityRadius))return;
    const danger = forestScaled ? forestDanger(x,z) : 0;
    // Quadratic extra scaling keeps the starting area gentle, but makes deep woods dangerous.
    const deepWoods = danger*danger;
    const frontier=forestScaled?forestFrontier(rawX,rawZ):0;
    const tribe=!this.floor&&!isBoss?tribalVillageAt(rawX,rawZ):undefined;
    const baseStats = this.floor ? original : isBoss&&!tribalBoss ? {
      ...original,hp:630,dmg:16,xp:125,spd:3.85,cd:1.55,range:3.15
    } : {
      ...original,
      hp:Math.round(((kind==='wolf'?38:30)+danger*(58+original.hp*.48)+deepWoods*(150+original.hp*.90))*(1+1.4*frontier)),
      dmg:Math.round(((kind==='wolf'?5:4)+danger*(5+original.dmg*.32)+deepWoods*(10+original.dmg*.65))*(1+.6*frontier)),
      xp:Math.round((9+danger*(7+original.xp*.2)+deepWoods*(12+original.xp*.25))*(1+frontier)),
      cd:1.18-danger*.32, spd:original.spd*(.68+danger*.20),
      radius:entityRadius,
    };

    const actor = buildEnemyModel(
      kind,
      this.textures,
      isElite,
      bossArch,
      tierScaleMult,
      true
    );
    const groundY = this.getGroundY(x, z);
    if(forestScaled) actor.root.scale.setScalar(tribalBoss?1.38:.86);
    actor.root.position.set(x, groundY, z);
    this.levelGroup.add(actor.root);

    const floorScale = 1 + (floorNum - 1) * 0.35;
    const tierHpMult = bossTier === 'dread' ? 1.48 : bossTier === 'lesser' ? 0.72 : 1.0;
    const tierDmgMult = bossTier === 'dread' ? 1.28 : bossTier === 'lesser' ? 0.82 : 1.0;
    const tierSpdMult = bossTier === 'dread' ? 0.94 : bossTier === 'lesser' ? 1.15 : 1.0;
    const miniBossHpMult = isMiniBoss ? 0.36 : 1.0;
    const miniBossDmgMult = isMiniBoss ? 0.72 : 1.0;

    const heavySlam = isBoss || Boolean(baseStats.heavySlam);
    const toxicTheme = Boolean(baseStats.toxicTheme) || bossArch === 'plague_colossus';

    let telegraphRing: THREE.Mesh | null = null;
    if (heavySlam) {
      telegraphRing = new THREE.Mesh(
        new THREE.RingGeometry(0.45, isBoss && !isMiniBoss ? 4.2 : 2.9, 24),
        new THREE.MeshBasicMaterial({
          color: toxicTheme ? 0x22c55e : 0xef4444,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      telegraphRing.rotation.x = -Math.PI / 2;
      telegraphRing.position.set(x, groundY + 0.04, z);
      this.levelGroup.add(telegraphRing);
    }

    const tierPrefix =
      isBoss && bossTier === 'dread' ? 'Свирепый ' : isBoss && bossTier === 'lesser' ? 'Младший ' : '';
    const name = isBoss
      ? spec.bossTitle
        ? `${tierPrefix}${spec.bossTitle}`
        : BOSS_NAMES[(floorNum - 1) % BOSS_NAMES.length]
      : tribe?.id==='orc'?(isElite?'Орк-вождь':'Орк-страж'):tribe?.id==='goblin'?(isElite?'Гоблин-вожак':'Гоблин') : baseStats.name;

    // Heavy species, bosses and elite variants are tougher everywhere;
    // all encounters in the established high-danger forest band are strong.
    // Keep starter enemies, damage, loot and XP unchanged.
    const strong = isBoss || isElite || isMiniBoss || Boolean(original.heavySlam) || (original.hp >= 135 && !(kind==='bear'&&!this.floor&&danger<.22)) ||
      (!this.floor && danger >= .55);
    const strengthHpMult = strong ? (this.floor ? 2 : 3) : 1;
    const maxHp = Math.round(
      baseStats.hp * this.difficulty *
        floorScale *
        (isElite && !isBoss ? 1.25 : 1) *
        (isBoss ? tierHpMult * miniBossHpMult : 1)
    ) * strengthHpMult * (tribalBoss?10:1);
    const dmg = Math.round(
      baseStats.dmg * this.difficulty * (1 + (floorNum - 1) * 0.24) * (isBoss ? tierDmgMult * miniBossDmgMult : 1)
    )*(tribalBoss?3:1);

    const imported=importedMonsterSpecies(kind,bossArch);
    const enemy: EnemyEntity = {
      patrol:{x,z,walk:false,timer:Math.random()*2,heading:0},
      id: this.nextEntityId++,
      kind,tribalBoss,
      bossArchetype:bossArch,
      visual:mountMonsterAvatar(actor,imported,isBoss),
      name,
      actor,
      x,
      z,
      yaw: 0,
      radius: entityRadius,
      hp: Math.max(1,Math.round(maxHp*(spec.forestHealth??1))),
      maxHp,
      armor:monsterArmor(original.hp,danger,frontier,this.floor?floorNum:0,isElite,isBoss),
      damage: dmg,
      speed: baseStats.spd * (isBoss ? tierSpdMult * (isMiniBoss ? 0.85 : 1.0) : 1),
      attackRange: baseStats.range * (isMiniBoss ? 0.85 : 1),
      isRanged: baseStats.ranged,
      heavySlam,
      toxicTheme,
      projectileColor: baseStats.projectileColor ?? 0xa855f7,
      attackCooldown: baseStats.cd,
      attackTimer: Math.random() * 0.2,
      windupTimer: 0,
      windupDuration: !this.floor&&isBoss ? .82 : isBoss ? 0.28 : 0.23,
      isWindingUp: false,
      hitFlashTimer: 0,
      stunTimer: 0,
      slowTimer: 0,
      alertTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      baseScale: actor.bodyGroup.scale.x,
      attackAnimTimer: 0,
      moveBlend: 0,
      telegraphRing,
      xpValue: Math.round(baseStats.xp * this.rewardScale * floorScale * (isMiniBoss ? 0.65 : isBoss ? tierHpMult : 1)),
      isElite,
      isBoss,
      isMiniBoss,
      bossTier,
      linkedChestId: spec.linkedChestId,
      dead: false,
      deathTimer: 0,
    };
    this.constrainToArena(enemy);
    actor.root.position.set(enemy.x, this.getGroundY(enemy.x, enemy.z), enemy.z);
    if(enemy.hp<maxHp&&actor.hpBarGroup&&actor.hpBarFill){actor.hpBarGroup.visible=true;actor.hpBarFill.scale.x=enemy.hp/maxHp;}
    this.enemies.push(enemy);
  }

  // Computed RPG Stats
  public getMaxHp(): number {
    const cls = HERO_CLASSES[this.heroClass];
    let gearHp = 0;
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.maxHp) gearHp += item.stats.maxHp;
    });
    return Math.round(
      cls.baseHp + (this.level - 1) * 22 + (this.attributes.vitality - 10) * 12 + gearHp
    );
  }

  public getMaxMana(): number {
    const cls = HERO_CLASSES[this.heroClass];
    let gearMana=0;
    for(const slot in this.equipped)gearMana+=this.equipped[slot as EquipSlotKey]?.stats.maxMana??0;
    return Math.round(cls.baseMana + gearMana + (this.level - 1) * 8 + (this.attributes.wisdom - 10) * 6);
  }

  public getTotalDamage(): number {
    const cls = HERO_CLASSES[this.heroClass];
    let gearDmg = 0;
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.damage) gearDmg += item.stats.damage;
    });
    const primaryAttr =
      this.heroClass === 'rogue' ? this.attributes.agility : this.attributes.strength;
    return Math.round(
      cls.baseDamage + heroLevelDamage(this.level) + damageGrowth( (primaryAttr - 10) * 2.2 + (this.heroClass==='warrior'?3*this.passives.offense:0)) + gearDmg
    );
  }

  private getBasicAttackDamage():number {
    return Math.round(this.getTotalDamage()*(this.heroClass==='warrior'&&this.warriorFuryTimer>0?this.warriorFuryPower:1));
  }

  public getTotalMagicDamage(): number {
    const cls = HERO_CLASSES[this.heroClass];
    let gearMagic = 0;
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.magicDamage) gearMagic += item.stats.magicDamage;
    });
    if (this.heroClass === 'mage' || this.heroClass === 'necromancer') {
      return Math.round(
        cls.baseDamage * 0.9 +
          heroLevelDamage(this.level) + damageGrowth(
          (this.attributes.wisdom - 10) * 2.6 +
          (this.heroClass==='mage'?3*this.passives.offense:0)) + gearMagic
      );
    }
    return Math.round(gearMagic);
  }

  private getEffectiveAttackDamage(): number {
    if (this.heroClass === 'mage' || this.heroClass === 'necromancer') {
      let gearPhys = 0;
      Object.values(this.equipped).forEach((item) => {
        if (item?.stats.damage) gearPhys += item.stats.damage;
      });
      return this.getTotalMagicDamage() + Math.round(gearPhys * 0.35);
    }
    return this.getTotalDamage();
  }

  public getTotalArmor(): number {
    let armor = 4 + Math.floor((this.attributes.strength - 10) * 0.6);
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.armor) armor += item.stats.armor;
    });
    if(this.heroClass==='warrior')armor+=3*this.passives.defense;
    if (this.warriorShieldTimer > 0) {
      armor *= 3;
    }
    return armor;
  }

  public getCritChance(): number {
    let crit = 10 + damageGrowth((this.attributes.agility - 10) * 0.8);
    if (this.heroClass === 'rogue') {
      crit += 10 + damageGrowth(3*this.passives.offense + (this.level - 1) * 2.2 + (this.skillLevels.skill1 - 1) * 3.5);
    }
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.critChance) crit += item.stats.critChance;
    });
    return Math.min(100,Math.min(80, Math.round(crit))+(this.heroClass==='rogue'&&this.rogueCritTimer>0?ROGUE_CRIT_BONUS:0));
  }

  public getCritDamageMult(): number {
    const classBonus=this.heroClass==='rogue'?damageGrowth((this.level-1)*8+(this.skillLevels.skill2-1)*16):0;
    const gear=Object.values(this.equipped).reduce((sum,item)=>sum+(item?.stats.critDamage??0),0);
    return (185+classBonus+gear)/100*(this.heroClass==='rogue'&&this.rogueCritTimer>0?ROGUE_CRIT_MULTIPLIER:1);
  }

  public getWarriorStunChance(): number {
    if (this.heroClass !== 'warrior') return 0;
    return Math.min(60, Math.round(12 + (this.level - 1) * 2.5 + (this.skillLevels.skill1 - 1) * 5));
  }

  public getMageAoeBonusPct(): number {
    if (this.heroClass !== 'mage') return 0;
    return Math.round((this.level - 1) * 6 + (Math.max(0,this.skillLevels.skill4-1) + Math.max(0,this.skillLevels.skill2-1)) * 10);
  }

  public getMaxSkeletons(): number {
    if (this.heroClass !== 'necromancer') return 0;
    return Math.min(8, 1 + Math.floor((this.level - 1) / 2) + (this.skillLevels.skill2 - 1));
  }

  // All hits share a burst allowance. It replenishes capacity only, never HP.
  private drainBudget = .03;
  private drainRemainder = 0; // 200 units per HP, allowing half-percent item rolls

  private drainLife(damage:number, extra:number):number {
    if(this.isDead || damage<=0)return 0;
    const rate=Math.min(10,this.getLifeSteal()+extra);
    if(rate<=0)return 0;
    const max=this.getMaxHp();
    if(this.hp>=max){this.drainRemainder=0;return 0;}
    const credit=this.drainRemainder+damage*rate*2;
    const healed=Math.min(max-this.hp,Math.floor(credit/200),Math.floor(this.drainBudget*max+1e-8));
    this.drainBudget=Math.max(0,this.drainBudget-healed/max);
    this.hp+=healed;
    this.drainRemainder=this.hp===max?0:credit%200;
    return healed;
  }

  public getLifeSteal(): number {
    let ls = 0;
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.lifeSteal) ls += item.stats.lifeSteal;
    });
    return Math.min(3,ls)+(this.heroClass==='necromancer'?2:0);
  }

  public getMoveSpeed(): number {
    const cls = HERO_CLASSES[this.heroClass];
    let bonusPct = this.heroClass==='rogue'?4*this.passives.defense:0;
    Object.values(this.equipped).forEach((item) => {
      if (item?.stats.moveSpeed) bonusPct += item.stats.moveSpeed;
    });
    return cls.baseSpeed * (1 + bonusPct / 100);
  }

  // Public Imperative Controls
  public setMoveVector(x: number, y: number): void {
    this.moveInputX = THREE.MathUtils.clamp(x, -1, 1);
    this.moveInputY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setJoystickVector(x:number,y:number):void {
    this.joyInputX=THREE.MathUtils.clamp(x,-1,1);
    this.joyInputY=THREE.MathUtils.clamp(y,-1,1);
  }

  public setCursorAim(clientX: number, clientY: number, active?: boolean): void {
    this.cursorClientX = clientX;
    this.cursorClientY = clientY;
    if (active !== undefined) {
      this.cursorAimActive = active;
    }
  }

  public setAttackHeld(held: boolean, fromMouse = false): Resident | undefined {
    if (!held) {
      this.attackHeld = false;
      this.cursorAimActive = false;
      return;
    }
    if(this.isPaused || this.isDead)return;
    const resident=this.nearResident();
    if(resident){
      this.attackHeld=false;
      this.cursorAimActive=false;
      return resident;
    }
    this.cursorAimActive = fromMouse;
    this.attackHeld = true;
    if (this.attackCooldown <= 0) {
      this.triggerAttack();
    }
  }

  private cameraBaseTilt():number {
    return this.cameraMode==='third_person'
      ? this.floor ? Math.atan2(9.4-1.15,10) : Math.atan2(8.3-1.15,12)
      : Math.atan2(17.5-1.15,14.5);
  }

  public rotateCamera(dx: number, dy = 0): void {
    if (this.isPaused || this.isDead) return;
    this.cameraAzimuth -= dx * .006;
    this.cameraTilt = THREE.MathUtils.clamp(this.cameraTilt + dy * .0035, .015-this.cameraBaseTilt(), .32);
  }

  public zoomCamera(multiplier: number): void {
    if (this.isPaused || this.isDead || !Number.isFinite(multiplier) || multiplier <= 0) return;
    this.cameraZoom = THREE.MathUtils.clamp(this.cameraZoom * multiplier, .45, 3);
  }

  private movementInWorld(x: number, z: number) {
    // Use the rendered camera direction, including orbit smoothing.
    const dx = this.camPos.x - this.camLook.x, dz = this.camPos.z - this.camLook.z;
    const length = Math.hypot(dx, dz) || 1;
    const sin = dx / length, cos = dz / length;
    return { x: x * cos + z * sin, z: -x * sin + z * cos };
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.pushHudSnapshot();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused) {
      this.attackHeld = false;
      this.cursorAimActive = false;
    }
    this.pushHudSnapshot();
  }

  private getArenaHalf(): number {
    if (!this.floor) return forestRadius;
    return this.loadedCustomMap ? this.loadedCustomMap.arenaHalf : DUNGEON_HALF;
  }

  private getGroundY(x: number, z: number): number {
    if (!this.floor && this.forest) return this.forest.height(x,z);
    if (!this.loadedCustomMap) return 0;
    return sampleLoadedMapHeight(this.loadedCustomMap, x, z);
  }

  private createOcclusionUnit(meshes: THREE.Mesh[], isMergedCutaway: boolean): OcclusionUnit {
    const seen = new Set<THREE.Material>();
    const materials: OcclusionMaterialState[] = [];
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      const list = Array.isArray(m.material) ? m.material : [m.material];
      for (let j = 0; j < list.length; j++) {
        const mat = list[j];
        if (!mat || seen.has(mat)) continue;
        seen.add(mat);
        materials.push({
          mat,
          origOpacity: mat.opacity,
          origTransparent: mat.transparent,
          origDepthWrite: mat.depthWrite,
          wasFading: false,
        });
      }
    }
    const unit: OcclusionUnit = {
      meshes,
      materials,
      fadeFactor: 1.0,
      occlusionDistance: Infinity,
      isMergedCutaway,
    };
    for (let i = 0; i < meshes.length; i++) {
      meshes[i].userData._occUnit = unit;
    }
    return unit;
  }

  private registerProceduralOcclusionGroup(meshes: THREE.Mesh[]): void {
    if (meshes.length === 0) return;
    const unit = this.createOcclusionUnit(meshes, false);
    this.proceduralOcclusionUnits.push(unit);
    for (let i = 0; i < meshes.length; i++) {
      this.proceduralOccludables.push(meshes[i]);
    }
  }

  private registerSolidPropOcclusion(root:THREE.Object3D):void {
    const meshes:THREE.Mesh[]=[];
    root.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      if(mats.some(m=>m.transparent||m instanceof THREE.MeshBasicMaterial||m instanceof THREE.ShaderMaterial))return;
      meshes.push(o);
    });
    this.registerProceduralOcclusionGroup(meshes);
  }

  private restoreOcclusionUnits(units: OcclusionUnit[]): void {
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      u.fadeFactor = 1.0;
      u.occlusionDistance = Infinity;
      for (let m = 0; m < u.materials.length; m++) {
        const ms = u.materials[m];
        ms.mat.opacity = ms.origOpacity;
        if (ms.wasFading) {
          ms.wasFading = false;
          ms.mat.transparent = ms.origTransparent;
          ms.mat.depthWrite = ms.origDepthWrite;
          ms.mat.needsUpdate = true;
        }
      }
      for (let k = 0; k < u.meshes.length; k++) {
        u.meshes[k].renderOrder = 0;
      }
    }
  }

  private rebuildCustomOcclusionUnits(loaded: LoadedCustomMap): void {
    this.restoreOcclusionUnits(this.customOcclusionUnits);
    this.customOcclusionUnits = [];
    const mergedSet = new Set(loaded.mergedOccludableMeshes);
    for (let i = 0; i < loaded.occludableMeshes.length; i++) {
      const mesh = loaded.occludableMeshes[i];
      const unit = this.createOcclusionUnit([mesh], mergedSet.has(mesh));
      this.customOcclusionUnits.push(unit);
    }
  }

  private rebuildCustomMapTorches(loaded: LoadedCustomMap): void {
    disposeObject3D(this.customTorchGroup);
    this.clearGroup(this.customTorchGroup);
    this.customFlameMeshes = [];
    this.customTorchSpots = [];

    const placements = computeCustomMapWallTorches(loaded, 24);
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      const { group: sconce, flameMesh } = buildWallTorchSconce();
      sconce.position.copy(p.position);
      sconce.rotation.y = Math.atan2(p.normal.x, p.normal.z);
      this.customTorchGroup.add(sconce);
      this.customFlameMeshes.push(flameMesh);

      this.customTorchSpots.push({
        x: p.position.x + p.normal.x * 0.68,
        y: p.position.y + 0.55,
        z: p.position.z + p.normal.z * 0.68,
        baseIntensity: 6.4,
      });
    }

    if (!this.customTorchGroup.parent) {
      this.customMapGroup.add(this.customTorchGroup);
    }
  }

  public async loadCustomMap(config: CustomMapConfig): Promise<CustomMapMetrics> {
    const parsed = await parseCustomMapAsset(
      config.url,
      config.format,
      this.isSoftwareGl,
      this.textures
    );
    applyCustomMapTransform(parsed, config);

    this.restoreOcclusionUnits(this.proceduralOcclusionUnits);
    this.restoreOcclusionUnits(this.customOcclusionUnits);
    disposeObject3D(this.customTorchGroup);
    this.clearGroup(this.customTorchGroup);
    this.customFlameMeshes = [];
    this.customTorchSpots = [];
    this.clearGroup(this.customMapGroup);
    if (this.loadedCustomMap) {
      disposeObject3D(this.loadedCustomMap.root);
    }

    if (!this.floor) this.loadFloor(1);
    this.loadedCustomMap = parsed;
    this.customMapConfig = { ...config };
    this.rebuildCustomOcclusionUnits(parsed);
    this.customMapGroup.add(parsed.root);
    this.rebuildCustomMapTorches(parsed);
    this.proceduralGroup.visible = false;

    this.setEnvironmentSettings(config.envPreset, config.fogDensity, config.exposure);
    if (config.envMapUrl && config.envMapExt) {
      await this.loadCustomEnvMap(config.envMapUrl, config.envMapExt);
    }

    const half = parsed.arenaHalf;
    const [sx, sz] = this.findSafeSpawnPosition(
      -Math.min(6.0, half * 0.16),
      Math.min(20, half * 0.45)
    );
    this.playerX = sx;
    this.playerZ = sz;

    this.regroundActiveEntities(true);
    this.showBanner(`Карта загружена: ${config.name}`, 2.6);
    this.pushHudSnapshot();
    return parsed.metrics;
  }

  public updateCustomMapTransform(
    patch: Partial<
      Pick<CustomMapConfig, 'autoFit' | 'scale' | 'offsetY' | 'rotationDeg' | 'collisionMode'>
    >
  ): CustomMapMetrics | null {
    if (!this.loadedCustomMap || !this.customMapConfig) return null;
    this.customMapConfig = { ...this.customMapConfig, ...patch };
    applyCustomMapTransform(this.loadedCustomMap, this.customMapConfig);
    this.rebuildCustomOcclusionUnits(this.loadedCustomMap);
    this.rebuildCustomMapTorches(this.loadedCustomMap);
    this.regroundActiveEntities(false);
    this.pushHudSnapshot();
    return this.loadedCustomMap.metrics;
  }

  public setEnvironmentSettings(
    presetId: EnvironmentPresetId,
    fogDensity: number,
    exposure: number
  ): void {
    this.envPreset = presetId;
    if (this.customMapConfig) {
      this.customMapConfig.envPreset = presetId;
      this.customMapConfig.fogDensity = fogDensity;
      this.customMapConfig.exposure = exposure;
    }

    const spec = ENVIRONMENT_PRESETS[presetId];
    this.scene.background = new THREE.Color(spec.bgHex);
    this.cameraFogBase=Math.max(0,fogDensity);
    this.scene.fog = new THREE.FogExp2(spec.bgHex, this.cameraFogBase);
    this.scene.environmentIntensity =
      presetId === 'crypt' ? 0.28 : presetId === 'ashen_day' ? 1.0 : 0.52;
    this.hemiLight.color.setHex(spec.hemiSky);
    this.hemiLight.groundColor.setHex(spec.hemiGround);
    this.hemiLight.intensity = spec.hemiIntensity;
    this.keyLight.color.setHex(spec.keyColor);
    this.keyLight.intensity = spec.keyIntensity;
    this.rimLight.color.setHex(spec.rimColor);
    this.rimLight.intensity = spec.rimIntensity;
    this.playerLight.intensity = presetId === 'crypt' ? 2.55 : 3.0;
    this.renderer.toneMappingExposure = exposure;
    this.pushHudSnapshot();
  }

  public async loadCustomEnvMap(url: string, ext: 'hdr' | 'exr'): Promise<void> {
    const tex = await loadEnvironmentTexture(url, ext, this.renderer);
    if (this.customEnvTexture) {
      this.customEnvTexture.dispose();
    }
    this.customEnvTexture = tex;
    this.scene.environment = tex;
  }

  public clearCustomEnvMap(): void {
    if (this.customEnvTexture) {
      this.customEnvTexture.dispose();
      this.customEnvTexture = null;
    }
    this.scene.environment = this.defaultEnvTexture;
  }

  public clearCustomMap(notify=true): void {
    this.restoreOcclusionUnits(this.customOcclusionUnits);
    this.customOcclusionUnits = [];
    disposeObject3D(this.customTorchGroup);
    this.clearGroup(this.customTorchGroup);
    this.customFlameMeshes = [];
    this.customTorchSpots = [];
    this.clearGroup(this.customMapGroup);
    if (this.loadedCustomMap) {
      disposeObject3D(this.loadedCustomMap.root);
      this.loadedCustomMap = null;
    }
    this.customMapConfig = null;
    this.proceduralGroup.visible = true;
    if (!this.floor) return;
    const bp = getFloorBlueprint(this.route.plans[this.floor-1]);
    const [sx, sz] = this.findSafeSpawnPosition(bp.playerSpawn[0], bp.playerSpawn[1]);
    this.playerX = sx;
    this.playerZ = sz;
    this.regroundActiveEntities(true);
    if(notify){this.showBanner('Восстановлена стандартная карта подземелья', 2.4);this.pushHudSnapshot();}
  }

  private findSafeSpawnPosition(preferredX: number, preferredZ: number): [number, number] {
    const half = this.getArenaHalf();
    const isSafe = (cx: number, cz: number): boolean => {
      if (Math.abs(cx) > half - 1.6 || Math.abs(cz) > half - 1.6) return false;
      if (this.isPointInsideWall(cx, cz, 0.95)) return false;
      if (this.floor && this.getGroundY(cx, cz) > 2.4) return false;
      if(!this.floor&&this.forest?.grade&&steepGrade(this.forest.grade(cx,cz)))return false;
      for (let i = 0; i < this.obstacles.length; i++) {
        const obs = this.obstacles[i];
        if (Math.hypot(cx - obs.x, cz - obs.z) < obs.radius + 1.05) return false;
      }
      return true;
    };

    if (isSafe(preferredX, preferredZ)) {
      return [preferredX, preferredZ];
    }

    // Bias search to the left (-X) first so hero never lands in a central wall
    const leftOffsets: [number, number][] = [
      [-2.5, 0],
      [-5.0, 0],
      [-3.5, 3.5],
      [-3.5, -3.5],
      [-7.5, 0],
      [-6.5, 4.0],
      [-6.5, -4.0],
      [-10.0, 0],
      [-9.0, 5.0],
      [-9.0, -5.0],
    ];
    for (let i = 0; i < leftOffsets.length; i++) {
      const cx = preferredX + leftOffsets[i][0];
      const cz = preferredZ + leftOffsets[i][1];
      if (isSafe(cx, cz)) return [cx, cz];
    }

    const angles = [Math.PI, 2.5, -2.5, 2.0, -2.0, Math.PI / 2, -Math.PI / 2, 0.8, -0.8, 0];
    for (let r = 2.5; r <= 24; r += 2.5) {
      for (let a = 0; a < angles.length; a++) {
        const cx = preferredX + Math.cos(angles[a]) * r;
        const cz = preferredZ + Math.sin(angles[a]) * r;
        if (isSafe(cx, cz)) return [cx, cz];
      }
    }

    const fallback = { x: preferredX - 4.0, z: preferredZ, radius: 0.72 };
    this.constrainToArena(fallback, true);
    return [fallback.x, fallback.z];
  }

  public recenterHeroOnMap(): void {
    const half = this.getArenaHalf();
    const [sx, sz] = this.findSafeSpawnPosition(
      -Math.min(6.0, half * 0.16),
      Math.min(18, half * 0.45)
    );
    this.playerX = sx;
    this.playerZ = sz;
    this.jumpTime=-1;this.airFlight=null;this.perchY=null;
    this.heroActor.root.position.set(this.playerX, this.getGroundY(this.playerX, this.playerZ), this.playerZ);
    for (let i = 0; i < this.allies.length; i++) {
      const a = this.allies[i];
      if (a.dead) continue;
      this.placeAlly(a);
    }
    this.updateCamera(1.0);
    this.updateOcclusionTransparency(1.0);
  }

  private regroundActiveEntities(repositionToBounds: boolean): void {
    this.jumpTime=-1;this.airFlight=null;this.perchY=null;
    const half = this.getArenaHalf();
    if (repositionToBounds) {
      const pBox = { x: this.playerX, z: this.playerZ, radius: 0.72 };
      this.constrainToArena(pBox, true);
      this.playerX = pBox.x;
      this.playerZ = pBox.z;
    }
    this.heroActor.root.position.set(
      this.playerX,
      this.getGroundY(this.playerX, this.playerZ),
      this.playerZ
    );

    const ptx = THREE.MathUtils.clamp(this.portalPos.x, -half + 3, half - 3);
    const ptz = THREE.MathUtils.clamp(this.portalPos.z, -half + 3, half - 3);
    this.portalPos.set(ptx, this.getGroundY(ptx, ptz), ptz);
    if (this.stairs) {
      this.stairs.group.position.copy(this.portalPos);
    }

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (repositionToBounds) {
        this.constrainToArena(e);
      }
      const gy = this.getGroundY(e.x, e.z);
      e.actor.root.position.set(e.x, gy, e.z);
      if (e.telegraphRing) e.telegraphRing.position.set(e.x, gy + 0.04, e.z);
    }

    for (const a of this.allies) {
      if (a.dead) continue;
      if (repositionToBounds) {
        this.constrainToArena(a);
      }
      a.actor.root.position.set(a.x, this.getGroundY(a.x, a.z), a.z);
    }

    for (const b of this.barrels) {
      if (b.destroyed) continue;
      b.x = THREE.MathUtils.clamp(b.x, -half + 1.5, half - 1.5);
      b.z = THREE.MathUtils.clamp(b.z, -half + 1.5, half - 1.5);
      b.mesh.position.set(b.x, this.getGroundY(b.x, b.z), b.z);
    }

    for (const d of this.drops) {
      d.x = THREE.MathUtils.clamp(d.x, -half + 1.5, half - 1.5);
      d.z = THREE.MathUtils.clamp(d.z, -half + 1.5, half - 1.5);
      d.group.position.set(d.x, this.getGroundY(d.x, d.z), d.z);
    }
    this.updateCamera(1.0);
    this.updateOcclusionTransparency(1.0);
  }

  private aimTowardCursor(): boolean {
    const canvas = this.renderer?.domElement;
    if (!canvas) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;

    _aimNdc.x = ((this.cursorClientX - rect.left) / rect.width) * 2 - 1;
    _aimNdc.y = -((this.cursorClientY - rect.top) / rect.height) * 2 + 1;
    _aimRay.setFromCamera(_aimNdc, this.camera);

    const groundY = this.getGroundY(this.playerX, this.playerZ);
    _aimPlane.constant = -groundY;
    const hit = _aimRay.ray.intersectPlane(_aimPlane, _aimPoint);
    if (!hit) return false;

    const dx = _aimPoint.x - this.playerX;
    const dz = _aimPoint.z - this.playerZ;
    if (dx * dx + dz * dz < 0.0025) return false;

    this.playerYaw = Math.atan2(dx, dz);
    if (this.heroActor) {
      this.heroActor.root.rotation.y = this.playerYaw;
    }
    return true;
  }

  private faceNearestTarget(maxDist = 11,accept:(e:EnemyEntity)=>boolean=()=>true): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = maxDist;
    for (const e of this.enemies) {
      if (e.dead||!accept(e)) continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < bestDist && this.hasLineOfSight(this.playerX, this.playerZ, e.x, e.z)) {
        bestDist = d;
        best = e;
      }
    }
    if (best) {
      this.playerYaw = Math.atan2(best.x - this.playerX, best.z - this.playerZ);
    }
    return best;
  }

  public triggerAttack(): void {
    if (this.isDead || this.isPaused || this.attackCooldown > 0 || this.attackSwingTimer>0 || this.jumpTime>=0) return;

    if(this.stealth)this.setStealth(0);
    const isCaster = this.heroClass === 'mage' || this.heroClass === 'necromancer';
    this.attackCooldown = isCaster ? .43 : this.heroClass === 'rogue' ? 0.26 : 0.36;
    this.swingDuration=isCaster ? .40 : this.attackCooldown;
    this.attackSwingTimer=this.swingDuration;
    this.strikePending=true;
    this.skillSwing=false;
    this.attackCombo = (this.attackCombo + 1) % 3;
    this.slashDirection=nextSlashDirection(this.slashDirection);

    if (this.cursorAimActive) {
      this.aimTowardCursor();
    } else {
      this.faceNearestTarget(5.2);
    }
  }

  private resolveBasicStrike(): void {
    this.strikePending=false;
    const cls=HERO_CLASSES[this.heroClass];
    const dirX = Math.sin(this.playerYaw);
    const dirZ = Math.cos(this.playerYaw);

    soundEngine.playSwing(this.attackCombo === 2 ? 0.85 : 1.05);

    const py = this.getGroundY(this.playerX, this.playerZ);
    const atkDmg = this.getBasicAttackDamage();
    const slashColor = this.heroClass === 'warrior' ? (this.attackCombo === 2 ? 0xf97316 : 0xfef3c7)
      : this.heroClass === 'rogue' ? 0x34d399 : this.heroClass === 'mage' ? 0xd4c9b9 : 0xc3b7a5;
    this.spawnSlashArc(
      this.playerX + dirX * 1.1, py + 1.1, this.playerZ + dirZ * 1.1,
      this.playerYaw, cls.attackRange * 0.85, slashColor,
      this.slashDirection
    );
    const dmgMult = this.attackCombo === 2 ? 1.35 : 1.0;
    this.damageEnemiesInCone(
      cls.attackRange, Math.PI * 0.72, atkDmg * dmgMult,
      this.attackCombo === 2 ? 2.4 : 1.1, this.heroClass==='necromancer'?1:0
    );
    this.damageBarrelsInRadius(this.playerX + dirX * 1.4, this.playerZ + dirZ * 1.4, 2.2);
  }

  private setStealth(seconds:number){
    this.stealth=seconds;
    if(!seconds){
      for(const [m,props] of this.veilMaterials){
        Object.assign(m,props);
        m.needsUpdate=true;
      }
      this.veilMaterials.clear();
    }else if(!this.veilMaterials.size){
      this.heroActor.root.traverse(node=>{
        if(!(node instanceof THREE.Mesh))return;
        for(const m of Array.isArray(node.material)?node.material:[node.material]){
          if(this.veilMaterials.has(m))continue;
          this.veilMaterials.set(m,{opacity:m.opacity,transparent:m.transparent});
          m.transparent=true;
          m.opacity*=.24;
          m.needsUpdate=true;
        }
      });
    }
  }

  private allyFormationAngle(a:AllyEntity){
    return a.kind?-Math.PI/2-this.playerYaw:a.orbitAngle;
  }

  private findAllyLanding(a:AllyEntity){
    const hero={x:this.playerX,z:this.playerZ},ground=this.getGroundY(hero.x,hero.z);
    const half=this.getArenaHalf(),pad=a.radius+.06;
    return findCompanionLanding(hero,this.allyFormationAngle(a),(x,z)=>{
      if(Math.abs(x)>half-pad||Math.abs(z)>half-pad||(!this.floor&&Math.hypot(x,z)>forestRadius-pad))return false;
      if(this.isPointInsideWall(x,z,pad)||Math.abs(this.getGroundY(x,z)-ground)>1.5)return false;
      if(!this.hasLineOfSight(hero.x,hero.z,x,z))return false;
      const props=!this.floor&&this.forest?this.forest.nearby(x,z):this.obstacles;
      if(props.some(o=>Math.hypot(x-o.x,z-o.z)<o.radius+pad))return false;
      if(this.barrels.some(o=>!o.destroyed&&Math.hypot(x-o.x,z-o.z)<o.radius+pad))return false;
      if(this.enemies.some(o=>!o.dead&&Math.hypot(x-o.x,z-o.z)<o.radius+pad))return false;
      if(this.allies.some(o=>o!==a&&!o.dead&&o.actor.root.parent===this.levelGroup&&Math.hypot(x-o.x,z-o.z)<o.radius+pad))return false;
      return true;
    });
  }

  private placeAlly(a:AllyEntity,allowFallback=true){
    const spot=this.findAllyLanding(a);
    if(!spot&&!allowFallback)return false;
    if(spot){a.x=spot.x;a.z=spot.z;}
    else{
      // Only a new summon / level transition may use the constrained
      // owner position when the room has no free formation slot.
      a.x=this.playerX;a.z=this.playerZ;this.constrainToArena(a);
    }
    a.meleeSwing=undefined;a.returning=false;a.followStall=0;a.recallRetry=0;a.stride=0;a.catchingUp=false;a.roamGoal=null;a.roamTimer=1.2+(a.id%7)*.47;
    a.attackTimer=Math.max(a.attackTimer,.22);
    a.actor.root.position.set(a.x,this.getGroundY(a.x,a.z),a.z);
    a.actor.root.rotation.y=a.yaw=this.playerYaw;
    if(!a.actor.root.parent)this.levelGroup.add(a.actor.root);
    return true;
  }

  private recallAlly(a:AllyEntity){
    if((a.recallRetry??0)>0)return false;
    if(!this.placeAlly(a,false)){a.recallRetry=.45;return false;}
    const color=a.kind?familiars[a.kind].color:0x5eead4;
    this.spawnParticles(a.x,this.getGroundY(a.x,a.z)+.6,a.z,color,5,2.4);
    return true;
  }

  private summon(kind:Companion,rank:number){
    const cfg=familiars[kind];
    const maxHp=Math.round((cfg.hp+15*this.level)*(1+.18*(rank-1)));
    const damage=Math.round(this.getEffectiveAttackDamage()*cfg.power*damageRankMultiplier(rank,.17));
    let a=this.allies.find(a=>!a.dead&&a.kind===kind);
    if(!a){
      a={...buildCompanion(kind,this.textures),kind,id:this.nextEntityId++,x:0,z:0,yaw:this.playerYaw,
        radius:cfg.radius,hp:maxHp,maxHp,damage,speed:cfg.speed,attackRange:cfg.reach,
        attackCooldown:cfg.interval,attackTimer:.25,hitFlashTimer:0,walkPhase:0,orbitAngle:0,
        dead:false,deathTimer:0};
      if(kind==='bear'||kind==='wolf'){
        const fallback=a.animate,visual=mountMonsterAvatar(a.actor,kind,false,kind==='bear'?1.66:1.20);
        let imported=false;
        void visual.ready.then(ready=>{imported=ready===true;});
        a.animate=(t,phase,travel,swing,strideRatio,strike)=>{
          if(!imported)fallback?.(t,phase,travel,swing,strideRatio,strike);
          visual.animate(t,phase,travel,swing,0,0,strideRatio,strike);
        };
        a.visualDispose=visual.dispose;
      }
      if(kind==='spirit'){
        const fallback=a.animate,visual=mountElementalAvatar(a.actor);
        let imported=false;
        void visual.ready.then(ready=>{imported=ready;});
        a.animate=(t,phase,travel,swing,strideRatio,strike)=>{
          if(!imported)fallback?.(t,phase,travel,swing,strideRatio,strike);
          visual.animate(t,travel,strike?.progress??1);
        };
        a.visualDispose=visual.dispose;
      }
      this.allies.push(a);
    }else{
      Object.assign(a,{hp:maxHp,maxHp,damage});
      if(a.actor.hpBarFill)a.actor.hpBarFill.scale.x=1;
    }
    this.placeAlly(a);
    const y=a.actor.root.position.y;
    this.spawnRingWave(a.x,y+.13,a.z,1.8,cfg.color);
    this.spawnParticles(a.x,y+.7,a.z,cfg.color,14,4);
  }

  private spawnStartingSkeleton(): void {
    if(this.heroClass==='necromancer' && !this.allies.some(a=>!a.dead)){
      this.spawnAlliedSkeleton(this.playerX,this.playerZ,this.playerYaw);
    }
  }

  private skeletonStats(){
    const rank=this.skillLevels.skill2;
    return {maxHp:Math.round((105+this.level*30+(this.attributes.wisdom-10)*10)*(1+(rank-1)*.52)),
      damage:Math.max(12,Math.round(this.getEffectiveAttackDamage()*(.65+(this.level-1)*.035+(rank-1)*.32)))};
  }
  private refreshSkeletonStats(){
    if(this.heroClass!=='necromancer')return;
    const stats=this.skeletonStats();
    for(const a of this.allies){
      if(a.dead||a.kind||!a.maxHp)continue;
      if(a.maxHp!==stats.maxHp){a.hp=Math.round(stats.maxHp*a.hp/a.maxHp);a.maxHp=stats.maxHp;}
      a.damage=stats.damage;
      a.speed=5.6+(this.skillLevels.skill2-1)*.25;
    }
  }

  private spawnAlliedSkeleton(x: number, z: number, orbitAngle: number): void {
    const actor = buildAlliedSkeletonModel(this.textures);
    const visual=mountSummonedSkeleton(actor,false,this.textures);
    const body = { x, z, radius: 0.68 };
    this.constrainToArena(body);
    const gy = this.getGroundY(body.x, body.z);
    actor.root.position.set(body.x, gy, body.z);
    this.levelGroup.add(actor.root);

    const skillRank = this.skillLevels.skill2;
    const {maxHp,damage}=this.skeletonStats();
    this.allies.push({
      id: this.nextEntityId++,
      actor,
      animate:(t,phase,travel,swing,strideRatio,strike)=>visual.animate(t,phase,travel,swing,0,0,strideRatio,strike),
      visualDispose:visual.dispose,
      x: body.x,
      z: body.z,
      yaw: this.playerYaw,
      radius: 0.68,
      hp: maxHp,
      maxHp,
      damage,
      speed: 5.6 + (skillRank - 1) * 0.25,
      attackRange: 2.15,
      attackCooldown: 0.88,
      attackTimer: 0.25,
      hitFlashTimer: 0,
      walkPhase: Math.random() * Math.PI * 2,
      orbitAngle,
      dead: false,
      deathTimer: 0,
    });
    const ally=this.allies[this.allies.length-1];
    this.placeAlly(ally);
    const landingY=this.getGroundY(ally.x,ally.z);
    this.spawnRingWave(ally.x, landingY + 0.16, ally.z, 1.9, 0x2dd4bf);
    this.spawnParticles(ally.x, landingY + 0.9, ally.z, 0x5eead4, 14, 4.5);
  }

  public triggerSkill(slot: SkillKey): void {
    if (this.isDead || this.isPaused || this.jumpTime>=0 || (this.skillSwing&&this.attackSwingTimer>0)) return;
    if (this.cooldowns[slot] > 0) return;

    const cls = HERO_CLASSES[this.heroClass];
    const spec = cls.skills[slot];
    if (!spec) return;
    if (!canUseSkill(this.heroClass,slot,this.level,this.skillLevels[slot])) {
      const unlock=skillUnlockLevel(this.heroClass,slot);
      this.showBanner(this.level<unlock?`Умение доступно с ${unlock} уровня`:'Сначала изучите умение в меню персонажа',1.5);
      return;
    }
    if (this.mana < spec.mana) {
      this.showBanner('Недостаточно маны!', 1.2);
      return;
    }

    const plagueTarget=slot==='skill6'?this.faceNearestTarget(PLAGUE_RANGE,e=>!e.plague):null;
    if(slot==='skill6'&&!plagueTarget){this.showBanner('Нет незаражённого врага в радиусе Чумы',1.5);return;}

    // A deliberate skill can interrupt a windup; all skills, including summons
    // and stealth, lock locomotion for their cast/strike animation.
    this.strikePending=false;
    this.swingDuration=.45;
    this.attackSwingTimer=this.swingDuration;
    this.skillSwing=true;
    this.mana -= spec.mana;
    this.cooldowns[slot] = skillCooldownSeconds(this.heroClass,slot,this.attributes.wisdom);
    const baseDmg = this.getEffectiveAttackDamage();
    const skillRank = this.skillLevels[slot];
    const rankDmgMult = damageRankMultiplier(skillRank,.22);
    const mageAoeMult = this.heroClass === 'mage' ? 1 + this.getMageAoeBonusPct() / 100 : 1;
    const mageLevelDmgMult = this.heroClass === 'mage' ? damageRankMultiplier(this.level,.05) : 1;
    const warriorLevelDmgMult = this.heroClass === 'warrior' ? damageRankMultiplier(this.level,.04) : 1;
    const py = this.getGroundY(this.playerX, this.playerZ);

    if(slot==='skill6'&&plagueTarget){
      soundEngine.playSpell('nova');
      if(startPlague(plagueTarget,skillRank,this.level))this.showPlagueInfection(plagueTarget);
      this.spawnParticles(this.playerX,py+1.15,this.playerZ,PLAGUE_COLOR,10,3);
      this.pushHudSnapshot();return;
    }
    if(slot==='skill5'){
      if(this.heroClass==='rogue'){
        this.rogueCritTimer=ROGUE_CRIT_SECONDS;
        soundEngine.playSpell('nova');
        this.spawnRingWave(this.playerX,py+.18,this.playerZ,2.5,0xfacc15);
        this.spawnParticles(this.playerX,py+1,this.playerZ,0xfbbf24,20,4);
        this.showBanner('Смертельная точность · шанс крита +30 п.п., крит ×3 (5 мин.)',2.5);
      }else if(this.heroClass==='mage'){
        soundEngine.playSpell('nova');
        this.healFromSpell(Math.round(this.getMaxHp()*(.25+.05*(skillRank-1))));
        this.spawnRingWave(this.playerX,py+.18,this.playerZ,2.5,0x86efac);
      }else if(this.heroClass==='necromancer'){
        if(this.stealth)this.setStealth(0);
        soundEngine.playSpell('barrage');
        if(this.cursorAimActive)this.aimTowardCursor();else this.faceNearestTarget(16);
        const dx=Math.sin(this.playerYaw),dz=Math.cos(this.playerYaw);
        this.spawnProjectile(this.playerX+dx*.9,py+1.25,this.playerZ+dz*.9,dx*23,dz*23,
          baseDmg*1.35*rankDmgMult,.8,true,false,0xff253f,0,true,undefined,true);
      }
      this.pushHudSnapshot();return;
    }
    if(this.heroClass==='warrior'&&slot==='skill3'){
      this.warriorFuryTimer=WARRIOR_FURY_SECONDS;
      this.warriorFuryPower=warriorFuryMultiplier(skillRank);
      soundEngine.playSpell('nova');
      this.spawnRingWave(this.playerX,py+.18,this.playerZ,3,0xf97316);
      this.spawnParticles(this.playerX,py+1,this.playerZ,0xfbbf24,25,5);
      this.showBanner(`Боевая ярость · обычный урон ×${this.warriorFuryPower} (5 мин.)`,2.5);
      this.pushHudSnapshot();return;
    }
    if(this.heroClass==='mage'&&slot==='skill2'){
      soundEngine.playSpell('barrage');
      if(this.cursorAimActive)this.aimTowardCursor();else this.faceNearestTarget(18);
      const dx=Math.sin(this.playerYaw),dz=Math.cos(this.playerYaw);
      this.spawnProjectile(this.playerX+dx*.9,py+1.25,this.playerZ+dz*.9,dx*19,dz*19,
        baseDmg*4.8*rankDmgMult*mageLevelDmgMult,1.05,true,false,0xff6a16,0,true,3.4*mageAoeMult);
      this.spawnParticles(this.playerX+dx*.9,py+1.25,this.playerZ+dz*.9,0xffa52f,10,3);
      this.pushHudSnapshot();return;
    }
    if(this.heroClass==='rogue'&&slot==='skill2'){
      this.attackHeld=this.strikePending=false;
      this.setStealth(4+.5*(skillRank-1));
      soundEngine.playSpell('nova');
      this.spawnParticles(this.playerX,py+.9,this.playerZ,0x6799ab,14,3);
      this.pushHudSnapshot();
      return;
    }
    if(this.stealth&&(slot==='skill1'||slot==='skill3'))this.setStealth(0);
    if((this.heroClass==='rogue'&&slot==='skill4')||(this.heroClass==='mage'&&slot==='skill3')){
      soundEngine.playSpell('nova');
      this.summon(this.heroClass==='rogue'?'wolf':'spirit',skillRank);
      this.pushHudSnapshot();
      return;
    }
    if(slot==='skill1' && (this.heroClass==='mage'||this.heroClass==='necromancer')){
      soundEngine.playSpell('barrage');
      if(this.cursorAimActive)this.aimTowardCursor();
      else this.faceNearestTarget(16);
      const necro=this.heroClass==='necromancer',speed=necro?21:25;
      const dirX=Math.sin(this.playerYaw),dirZ=Math.cos(this.playerYaw);
      const color=necro?0x2dd4bf:0xc084fc;
      this.spawnProjectile(this.playerX+dirX*.9,py+1.25,this.playerZ+dirZ*.9,
        dirX*speed,dirZ*speed,baseDmg*(necro?1:1.6)*rankDmgMult*mageLevelDmgMult,.72,true,false,color,necro?1:0,true);
      this.spawnParticles(this.playerX+dirX*1.1,py+1.25,this.playerZ+dirZ*1.1,color,4,3);
      this.pushHudSnapshot();
      return;
    }
    if (slot === 'skill1') {
      if (this.heroClass === 'warrior') {
        soundEngine.playSpell('slam');
        const radius = 5.0;
        const stunDur = 2.0 + (skillRank - 1) * 0.3;
        this.spawnRingWave(this.playerX, py + 0.25, this.playerZ, radius, 0xfbbf24);
        this.spawnParticles(this.playerX, py + 1.1, this.playerZ, 0xf59e0b, 24, 7.5);
        this.damageEnemiesInRadius(
          this.playerX,
          this.playerZ,
          radius,
          baseDmg * 1.35 * rankDmgMult * warriorLevelDmgMult,
          2.2,
          stunDur
        );
        this.damageBarrelsInRadius(this.playerX, this.playerZ, radius);
      } else {
        soundEngine.playSpell('nova');
        this.spawnRingWave(this.playerX, py + 0.25, this.playerZ, 4.8, 0x10b981);
        this.spawnParticles(this.playerX, py + 1.1, this.playerZ, 0x10b981, 20, 7);
        this.damageEnemiesInRadius(this.playerX, this.playerZ, 4.8, baseDmg * 1.75 * rankDmgMult, 3.2, ROGUE_STUN_SECONDS,0,0,true);
        this.damageBarrelsInRadius(this.playerX, this.playerZ, 4.8);
      }
      this.triggerShake(0.18, 0.25);
    } else if (slot === 'skill2') {
      if (this.heroClass === 'necromancer') {
        soundEngine.playSpell('nova');
        const aliveAllies = this.allies.filter((a) => !a.dead);
        const maxAllies = this.getMaxSkeletons();
        if (aliveAllies.length < maxAllies) {
          const summonBatch = Math.min(maxAllies - aliveAllies.length, skillRank >= 3 ? 2 : 1);
          for (let s = 0; s < summonBatch; s++) {
            const idx = aliveAllies.length + s;
            const angle = this.playerYaw + (idx * Math.PI * 2) / Math.max(1, maxAllies);
            const sx = this.playerX + Math.cos(angle) * 2.1;
            const sz = this.playerZ + Math.sin(angle) * 2.1;
            this.spawnAlliedSkeleton(sx, sz, angle);
          }
          this.showBanner(`Призваны скелеты-стражи (${aliveAllies.length + summonBatch}/${maxAllies})`, 1.6);
        } else {
          for (const a of aliveAllies) {
            a.hp = a.maxHp;
            if(a.actor.hpBarFill)a.actor.hpBarFill.scale.x=1;
            const ay = this.getGroundY(a.x, a.z);
            this.spawnRingWave(a.x, ay + 0.16, a.z, 2.0, 0x5eead4);
            this.spawnParticles(a.x, ay + 1.0, a.z, 0x2dd4bf, 10, 4);
          }
          this.spawnRingWave(this.playerX, py + 0.2, this.playerZ, 4.0, 0x14b8a6);
          this.showBanner(
            `Лимит скелетов (${aliveAllies.length}/${maxAllies}) — стражи исцелены`,
            1.5
          );
        }
      } else {
        soundEngine.playSpell('slam');
        if (this.cursorAimActive) {
          this.aimTowardCursor();
        } else {
          this.faceNearestTarget(7.5);
        }
        const dirX = Math.sin(this.playerYaw);
        const dirZ = Math.cos(this.playerYaw);
        const impactX = this.playerX + dirX * 2.2;
        const impactZ = this.playerZ + dirZ * 2.2;
        const impactY = this.getGroundY(impactX, impactZ);
        const color =
          this.heroClass === 'warrior' ? 0xf59e0b : 0xa855f7;
        const radius = 5.4 * mageAoeMult;
        const stunDur = this.heroClass === 'warrior' ? 1.5 + (skillRank - 1) * 0.25 : 1.35;
        const dmgVal = baseDmg * 2.35 * rankDmgMult * mageLevelDmgMult * warriorLevelDmgMult;
        this.spawnRingWave(impactX, impactY + 0.2, impactZ, radius, color);
        this.spawnParticles(impactX, impactY + 0.8, impactZ, color, 28, 9);
        this.damageEnemiesInRadius(impactX, impactZ, radius, dmgVal, 5.0, stunDur);
        this.damageBarrelsInRadius(impactX, impactZ, radius);
        this.triggerShake(0.32, 0.42);
      }
    } else if (slot === 'skill3') {
      soundEngine.playSpell('barrage');
      if (this.cursorAimActive) {
        this.aimTowardCursor();
      } else {
        this.faceNearestTarget(14);
      }
      const count=5,spread=.22,speed=19;
      const chaotic=this.heroClass==='necromancer';
      const color=chaotic?0x2dd4bf:this.heroClass==='warrior'?0xf87171:0x34d399;
      const drainPct=chaotic?1:0;
      // Soul Stream doubles its original first-rank damage. Four upgrades
      // raise it by another 100%, without changing other classes' barrage.
      const barrageRankMult = chaotic ? 2 * (1 + .25 * Math.min(4, Math.max(0, skillRank - 1))) : rankDmgMult;
      const projDmg = baseDmg * 1.45 * barrageRankMult * mageLevelDmgMult * warriorLevelDmgMult;
      for (let i = 0; i < count; i++) {
        const angle = this.playerYaw + (i - (count - 1) / 2) * spread;
        const vx = Math.sin(angle) * speed;
        const vz = Math.cos(angle) * speed;
        this.spawnProjectile(
          this.playerX + Math.sin(angle) * 0.9,
          py + 1.2,
          this.playerZ + Math.cos(angle) * 0.9,
          vx,
          vz,
          projDmg,
          0.9,
          true,
          true,
          color,
          drainPct,
          chaotic
        );
      }
    } else if (slot === 'skill4') {
      if(this.heroClass==='mage'){
        soundEngine.playSpell('nova');
        const radius = 6.2 * mageAoeMult;
        this.spawnRingWave(this.playerX, py + 0.25, this.playerZ, radius, 0x38bdf8);
        this.spawnParticles(this.playerX, py + 1.05, this.playerZ, 0xbae6fd, 30, 8);
        this.damageEnemiesInRadius(
          this.playerX,
          this.playerZ,
          radius,
          baseDmg * 1.2 * rankDmgMult * mageLevelDmgMult,
          1.2,
          0,
          0,
          4.5 + (skillRank - 1) * 0.5
        );
        this.damageBarrelsInRadius(this.playerX, this.playerZ, radius);
        this.triggerShake(.18,.25);
      }else if(this.heroClass==='warrior'){
        soundEngine.playSpell('nova');
        const dur = 15.0 + (skillRank - 1) * 2.0;
        this.summon('bear',skillRank);
        this.warriorShieldTimer = dur;
        this.spawnRingWave(this.playerX, py + 0.28, this.playerZ, 3.8, 0xf59e0b);
        this.spawnParticles(this.playerX, py + 1.1, this.playerZ, 0xfbbf24, 24, 6.5);
        this.showBanner(`Медвежья эгида · броня ×3 (${Math.round(dur)} сек.)`, 2.2);
        this.triggerShake(0.14, 0.2);
      }
    }
    this.pushHudSnapshot();
  }

  public triggerJump(): void {
    if(this.isDead||this.isPaused||this.jumpTime>=0||this.attackSwingTimer>0||this.strikePending)return;
    this.cooldowns.jump=0;
    this.jumpTime=0;this.airFlight=null;
    // Keep brief protection at takeoff; another jump is allowed after landing.
    this.invulnTimer=.34;
    soundEngine.playSpell('jump');
    this.pushHudSnapshot();
  }

  public usePotion(fromInventory = false): void {
    if (this.isDead || (this.isPaused && !fromInventory) || this.potions <= 0 || this.potionCooldown > 0) return;
    const maxHp = this.getMaxHp();
    if (this.hp >= maxHp) return;

    this.potions--;
    this.potionCooldown = 2.0;
    const heal = Math.round(maxHp * 0.45);
    this.hp = Math.min(maxHp, this.hp + heal);
    soundEngine.playPotion();
    const py = this.getGroundY(this.playerX, this.playerZ);
    this.spawnParticles(this.playerX, py + 1.0, this.playerZ, 0x22c55e, 18, 4.5);
    this.emitFloatingText(this.playerX, py + 2.2, this.playerZ, `+${heal}`, 'heal');
    this.pushHudSnapshot();
  }

  // 0 diary, 1 key, 2 combat, 3 open the cellar, 4 complete.
  private bellStage=-1;
  private storyPage:number|null=null;

  private spawnStoryMonster(){
    this.spawnEnemyFromSpec({x:templeEntrance.x,z:templeEntrance.z+3.5,kind:'boss',boss:true,
      bossTitle:storyBossName,bossArchetype:'bone_reaper'},1,1);
  }

  private cellarAction(){
    if(!this.floor&&this.bellStage===storyCompleteStage&&Math.hypot(this.playerX-cellar.x,this.playerZ-cellar.z)<3.35)
      return 'Спуститься в погреб';
    if(this.inCellar){
      if(Math.hypot(this.playerX-this.portalPos.x,this.playerZ-this.portalPos.z)<3.45)return this.cellarWallRevealed?'Войти в катакомбы':'Осмотреть трещины в стене';
    }
    return null;
  }

  private nearbyClue(){
    const site=storySites[this.bellStage];
    if(!this.floor&&site?.action&&Math.hypot(site.x-this.playerX,site.z-this.playerZ)<3.35 &&
      (this.bellStage!==0||this.playerZ> -100.6))return site;
  }

  public clickClue(x:number,y:number){
    if(this.isDead||this.isPaused)return false;
    if(this.inCellar&&this.cellarAction()){
      const rect=this.renderer.domElement.getBoundingClientRect();
      const p=new THREE.Vector3(this.portalPos.x,1.3,-10).project(this.camera);
      if(Math.hypot(x-rect.left-(1+p.x)*rect.width/2,y-rect.top-(1-p.y)*rect.height/2)<Math.max(36,rect.height*.12)){
        this.pickupNearestLoot();return true;
      }
    }
    const site=this.nearbyClue();
    if(!site)return false;
    const rect=this.renderer.domElement.getBoundingClientRect();
    const point=new THREE.Vector3(site.x,[1.15,1,2.4,.28][this.bellStage],site.z);
    const mark=this.forest!.hamlet.mark.position.clone();
    for(const v of [point,mark]){
      v.project(this.camera);
      if(Math.hypot(x-rect.left-(1+v.x)*rect.width/2,y-rect.top-(1-v.y)*rect.height/2)<Math.max(32,rect.height*.09)){
        this.readClue();
        return true;
      }
    }
    return false;
  }

  public closeStory(){
    this.storyPage=null;
    this.pushHudSnapshot();
  }

  private readClue(){
    if(this.floor||!storySites[this.bellStage]?.action)return;
    const step=this.bellStage++;
    this.forest!.hamlet.setStage(this.bellStage);
    soundEngine.playCoin();
    if(step===1){
      this.spawnStoryMonster();
      this.totalFloorEnemies++;
    }else if(step===3){
      this.gold+=bellReward;
    }
    this.storyPage=step;
    this.pushHudSnapshot();
  }

  private expedition:HudSnapshot['expedition']='available';
  private huntStart:number|null=null;
  private get huntKills(){
    return this.huntStart===null ? null : Math.min(hunt.goal,this.kills-this.huntStart);
  }
  private nearResident(){
    if(this.floor)return;
    const candidates=[...residents.filter(n=>n.id==='hunter'||this.bellStage===storyCompleteStage),...(this.bellStage===storyCompleteStage?(this.forest?.hamlet.questResidents?.()??[]):[])];
    return candidates.filter(n=>Math.hypot(n.x-this.playerX,n.z-this.playerZ)<1.94).sort((a,b)=>Math.hypot(a.x-this.playerX,a.z-this.playerZ)-Math.hypot(b.x-this.playerX,b.z-this.playerZ))[0];
  }

  public campAction(id:Offer):string {
    const offer=offers[id];
    if(this.isDead || this.nearResident()?.id!==offer.npc)return 'Подойдите ближе.';
    if(this.gold<offer.cost)return 'Не хватает золота.';
    let message='';
    const tribalId=questForOffer(id);
    if(tribalId){
      if(this.bellStage!==storyCompleteStage)return 'Сначала спасите жителей Рейвенвуда.';
      const state=this.tribalQuestProgress[tribalId];
      const quest=tribalQuests[tribalId];
      if(state==='active')return 'Задание ещё не выполнено.';
      if(state==='complete')return quest.thanks;
      if(state==='available'){
        this.tribalQuestProgress[tribalId]='active';
        message='Задание принято · '+quest.title;
      }else{
        const reward=claimTribalQuest(this.tribalQuestProgress,tribalId);
        if(reward){this.inventory.unshift(reward);message=quest.thanks+' Награда: '+reward.name+' · в рюкзаке.';}
      }
    }else if(id==='ravenwood'){
      if(this.bellStage>=0)return this.bellStage===storyCompleteStage?'Ты спас жителей. Благодарю!':'Задание уже принято.';
      this.bellStage=0;this.forest?.hamlet.setStage(0);
      message='Задание принято. Найди дневник в северном доме Рейвенвуда.';
    }else if(id==='expedition'){
      if(this.expedition==='active')return 'Вернись после выхода из подземелья.';
      if(this.expedition==='return'){
        this.expedition='available';
        this.gold+=expeditionReward;
        message='Награда получена · +'+expeditionReward+' золота';
      }else{
        this.expedition='active';
        message='Задание принято. Жду тебя у костра.';
      }
    }else if(id==='quest'){
      if(this.huntStart===null){
        this.huntStart=this.kills;
        message='Задание принято. Удачной охоты!';
      }else if(this.huntKills===hunt.goal){
        this.huntStart=null;
        this.gold+=hunt.reward;
        message='Награда получена · +'+hunt.reward+' золота';
      }else return 'Охота ещё не окончена.';
    }else if(id==='potion'){
      if(this.potions>=this.maxPotions)return 'Пояс заполнен.';
      this.potions++;
      message='Зелье добавлено в пояс.';
    }else if('stats' in offer){
      this.inventory.unshift({id:'watch_'+(++this.nextEntityId),name:offer.title,slot:'ring',
        iconId:offer.icon,material:'dark_steel',rarity:'magic',level:1,
        stats:{...offer.stats},value:18,flavor:'На ободке выгравированы три лесные тропы.'});
      message=offer.title+' · в рюкзаке. Наденьте для получения бонуса.';
    }else{
      const weapon=this.equipped.weapon;
      if(!weapon || weapon.tempered)return 'Нужно надеть незакалённое оружие.';
      const stat=(weapon.stats.magicDamage??0)>(weapon.stats.damage??0)?'magicDamage':'damage';
      this.equipped.weapon={...weapon,tempered:true,name:weapon.name+' ✦',
        stats:{...weapon.stats,[stat]:(weapon.stats[stat]??0)+4}};
      message=stat==='damage'?'Физический урон +4':'Магический урон +4';
    }
    this.gold-=offer.cost;
    this.pushHudSnapshot();
    return message;
  }

  public pickupNearestLoot(): Resident | undefined {
    if (this.isPaused || this.isDead) return;
    if(this.entryAction()){this.goBackFloor();return;}
    if(this.nearbyClue()){this.readClue();return;}
    const action=this.cellarAction();
    if(action){
      if(!this.floor){this.route=cellarRoute;this.loadFloor(1);}
      else if(!this.cellarWallRevealed)this.revealCellarWall();
      else this.descendNextFloor();
      this.pushHudSnapshot();
      return;
    }
    if (!this.floor && !this.drops.some(d=>d.item && Math.hypot(d.x-this.playerX,d.z-this.playerZ)<3.8)) {
      const npc=this.nearResident();
      if(npc)return npc;
      const g = this.nearTrail();
      if (g) {
        this.route = g;
        this.loadFloor(1);
        this.pushHudSnapshot();
      } else if (Math.hypot(camp.x-this.playerX,camp.z-this.playerZ)<3) {
        this.hp=this.getMaxHp();
        this.mana=this.getMaxMana();
        this.showBanner('У костра · Здоровье и мана восстановлены',2);
        this.pushHudSnapshot();
      }
      return;
    }
    let closestIdx = -1;
    let closestDist = 3.8;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (d.kind !== 'item') continue;
      const dist = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }

    if (closestIdx >= 0) {
      const drop = this.drops[closestIdx];
      if (drop.item) {
        this.inventory.unshift(drop.item);
        soundEngine.playLootDrop(drop.item.rarity === 'legendary');
        this.emitFloatingText(drop.x, this.getGroundY(drop.x, drop.z) + 1.5, drop.z, drop.item.name, 'loot');
        this.lootGroup.remove(drop.group);
        this.drops.splice(closestIdx, 1);
        this.pushHudSnapshot();
        return;
      }
    }

    // Check nearby Treasure Chest in mini-boss rooms
    let nearChest: ChestEntity | null = null;
    let nearChestDist = 3.8;
    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
      if (d < nearChestDist) {
        nearChestDist = d;
        nearChest = c;
      }
    }
    if (nearChest) {
      if (nearChest.locked) {
        this.showBanner('Сундук запечатан! Сперва победите хранителя комнаты', 2.2);
        return;
      }
      nearChest.opened = true;
      soundEngine.playLootDrop(true);
      const cy = this.getGroundY(nearChest.x, nearChest.z);
      this.spawnRingWave(nearChest.x, cy + 0.2, nearChest.z, 3.6, 0xfacc15);
      this.spawnParticles(nearChest.x, cy + 0.85, nearChest.z, 0xfbbf24, 24, 6);
      this.spawnGoldDrop(nearChest.x, nearChest.z + 1.1, 45 + this.floor * 25);
      this.spawnOrbDrop(nearChest.x - 1.1, nearChest.z + 0.8);

      if (Math.random() < .75) {
        const item=generateLootItem(this.floor+1,this.heroClass,treasureRarity('chest'));
        this.spawnItemDrop(nearChest.x-1.2,nearChest.z-.5,item);
      }
      this.showBanner('Сундук открыт!',2.4);
      this.pushHudSnapshot();
      return;
    }

    // Check nearby Dark Altar
    let nearAltar: AltarEntity | null = null;
    let nearAltarDist = 3.8;
    for (const a of this.altars) {
      if (a.used) continue;
      const d = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
      if (d < nearAltarDist) {
        nearAltarDist = d;
        nearAltar = a;
      }
    }
    if (nearAltar) {
      nearAltar.used = true;
      (nearAltar.rig.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.08;
      (nearAltar.rig.crystalMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2;
      const ay = this.getGroundY(nearAltar.x, nearAltar.z);
      const healAmt = Math.round(this.getMaxHp() * 0.45);
      const manaAmt = Math.round(this.getMaxMana() * 0.55);
      this.hp = Math.min(this.getMaxHp(), this.hp + healAmt);
      this.mana = Math.min(this.getMaxMana(), this.mana + manaAmt);
      if (nearAltar.style === 'blood') {
        this.potions = Math.min(this.maxPotions, this.potions + 1);
      } else if (nearAltar.style === 'bone') {
        this.gold += 30 + this.floor * 15;
      } else {
        this.cooldowns.skill1 = 0;
        this.cooldowns.skill2 = 0;
        this.cooldowns.skill3 = 0;
        this.cooldowns.skill4 = 0;
        this.cooldowns.skill5 = 0;
        this.cooldowns.skill6 = 0;
      }
      soundEngine.playLevelUp();
      const fxCol = nearAltar.style === 'blood' ? 0xdc2626 : nearAltar.style === 'arcane' ? 0x38bdf8 : 0x2dd4bf;
      this.spawnRingWave(nearAltar.x, ay + 0.25, nearAltar.z, 4.2, fxCol);
      this.spawnParticles(nearAltar.x, ay + 1.3, nearAltar.z, fxCol, 22, 6);
      this.emitFloatingText(this.playerX, this.getGroundY(this.playerX, this.playerZ) + 2.2, this.playerZ, `+${healAmt}`, 'heal');
      this.showBanner(`${nearAltar.name}: силы восстановлены!`, 2.2);
      this.pushHudSnapshot();
      return;
    }

    if (
      !this.inCellar && this.portalOpen &&
      Math.hypot(this.portalPos.x - this.playerX, this.portalPos.z - this.playerZ) < 4.6
    ) {
      this.descendNextFloor();
    }
  }

  public descendNextFloor(): void {
    if (!this.portalOpen || this.isDead || this.isPaused ||
      Math.hypot(this.portalPos.x-this.playerX,this.portalPos.z-this.playerZ)>=4.6) return;
    soundEngine.playLevelUp();
    if(!this.floorVisits.has(this.visitKey(this.floor+1))){
      this.hp = Math.min(this.getMaxHp(), this.hp + Math.round(this.getMaxHp() * 0.35));
      this.mana = this.getMaxMana();
    }
    if (this.floor === this.route.plans.length) {
      for(const f of this.route.plans.keys())this.floorVisits.delete(this.visitKey(f+1));
      if(this.inCatacombs)this.catacombsCleared=true;
      else if(!this.loadedCustomMap && this.expedition==='active')this.expedition='return';
      if (this.loadedCustomMap) this.clearCustomMap();
      this.loadFloor(0,true);
    } else {this.saveFloorVisit();this.loadFloor(this.floor + 1);}
    this.pushHudSnapshot();
  }

  public equipItem(itemId: string, preferredSlot?: EquipSlotKey): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];

    let targetSlot: EquipSlotKey;
    if (item.slot === 'ring') {
      if (preferredSlot === 'ring1' || preferredSlot === 'ring2') {
        targetSlot = preferredSlot;
      } else if (!this.equipped.ring1) {
        targetSlot = 'ring1';
      } else if (!this.equipped.ring2) {
        targetSlot = 'ring2';
      } else {
        targetSlot = this.equipped.ring2.value <= this.equipped.ring1.value ? 'ring2' : 'ring1';
      }
    } else {
      targetSlot = item.slot;
    }

    const current = this.equipped[targetSlot];
    this.equipped[targetSlot] = item;
    this.inventory.splice(idx, 1);
    if (current) {
      this.inventory.unshift(current);
    }
    this.hp = Math.min(this.getMaxHp(), this.hp);
    this.mana = Math.min(this.getMaxMana(), this.mana);
    soundEngine.playCoin();
    this.pushHudSnapshot();
  }

  public unequipSlot(slot: EquipSlotKey): void {
    const current = this.equipped[slot];
    if (!current) return;
    this.equipped[slot] = null;
    this.inventory.unshift(current);
    this.hp = Math.min(this.getMaxHp(), this.hp);
    this.mana = Math.min(this.getMaxMana(), this.mana);
    soundEngine.playCoin();
    this.pushHudSnapshot();
  }

  public salvageItem(itemId: string): void {
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = this.inventory[idx];
    this.gold += item.value;
    this.inventory.splice(idx, 1);
    soundEngine.playCoin();
    this.pushHudSnapshot();
  }

  public spendStatPoint(stat: keyof HeroAttributes): void {
    if (this.statPoints <= 0) return;
    this.statPoints--;
    this.attributes[stat]++;
    if (stat === 'vitality') {
      this.hp = Math.min(this.getMaxHp(), this.hp + 12);
    }
    if (stat === 'wisdom') {
      this.mana = Math.min(this.getMaxMana(), this.mana + 6);
    }
    soundEngine.playCoin();
    this.pushHudSnapshot();
  }

  public learnPassive(key:PassiveKey){
    if(this.skillPoints<=0||this.passives[key]>=3)return;
    this.skillPoints--;
    this.passives[key]++;
    soundEngine.playLevelUp();
    this.pushHudSnapshot();
  }

  public upgradeSkill(slot: SkillKey): void {
    if(!canLearnSkill(this.heroClass,slot,this.level,this.skillLevels[slot],this.skillPoints)) return;
    this.skillPoints--;
    this.skillLevels[slot]++;
    if(slot==='skill2')this.refreshSkeletonStats();
    soundEngine.playLevelUp();
    this.pushHudSnapshot();
  }

  public createGameSave():GameSave {
    if(this.isDead||this.hp<=0||this.loadedCustomMap)throw Error('Сохранение сейчас недоступно');
    this.saveFloorVisit();
    const floorVisits:[string,SavedFloor][]=[...this.floorVisits].map(([key,v])=>[key,{...v,enemies:[...v.enemies],chests:[...v.chests],altars:[...v.altars],barrels:[...v.barrels]}]);
    return structuredClone({
      version:1,savedAt:Date.now(),heroClass:this.heroClass,level:this.level,xp:this.xp,xpToNext:this.xpToNext,gold:this.gold,potions:this.potions,kills:this.kills,
      statPoints:this.statPoints,skillPoints:this.skillPoints,attributes:this.attributes,skillLevels:this.skillLevels,passives:this.passives,
      inventory:this.inventory,equipped:this.equipped,hp:this.hp,mana:this.mana,huntStart:this.huntStart,bellStage:this.bellStage,tribalBossReadyAt:this.tribalBossReadyAt??{},tribalQuests:this.tribalQuestProgress??freshTribalQuests(),
      catacombsCleared:this.catacombsCleared,cellarWallRevealed:this.cellarWallRevealed,expedition:this.expedition,
      routeTitle:this.route.title,floor:this.floor,x:this.playerX,z:this.playerZ,yaw:this.playerYaw,floorVisits,
      forestDrops:this.floor?[]:this.drops.map(({group,beam,...d})=>d),
      allies:this.allies.filter(a=>!a.dead).map(a=>({kind:a.kind??'skeleton',hp:a.hp})),
      cooldowns:this.cooldowns,potionCooldown:this.potionCooldown,
      cameraMode:this.cameraMode,cameraAzimuth:this.cameraAzimuth,cameraTilt:this.cameraTilt,cameraZoom:this.cameraZoom,
      buffs:{shield:this.warriorShieldTimer,fury:this.warriorFuryTimer,furyPower:this.warriorFuryPower,crit:this.rogueCritTimer,stealth:this.stealth},
    } satisfies GameSave);
  }

  private restoreGame(s:GameSave):void {
    this.level=s.level;this.xp=s.xp;this.xpToNext=s.xpToNext;this.gold=s.gold;this.potions=s.potions;this.kills=s.kills;
    this.statPoints=s.statPoints;this.skillPoints=s.skillPoints;this.attributes=s.attributes;this.skillLevels={...initialSkillLevels(s.heroClass),...s.skillLevels};this.passives=s.passives;
    this.inventory=s.inventory;this.equipped=s.equipped;this.huntStart=s.huntStart;this.bellStage=s.bellStage;this.tribalBossReadyAt={...s.tribalBossReadyAt};this.tribalQuestProgress={...freshTribalQuests(),...s.tribalQuests};
    this.catacombsCleared=s.catacombsCleared;this.cellarWallRevealed=s.cellarWallRevealed;this.expedition=s.expedition;
    this.route=[...trails,cellarRoute].find(r=>r.title===s.routeTitle)??trails[0];
    this.floorVisits=new Map(s.floorVisits.map(([key,v])=>[key,{...v,enemies:new Map(v.enemies),chests:new Map(v.chests),altars:new Set(v.altars),barrels:new Set(v.barrels)}]));
    this.hp=Math.min(this.getMaxHp(),Math.max(1,s.hp));this.mana=Math.min(this.getMaxMana(),Math.max(0,s.mana));
    this.cooldowns={skill6:0,...s.cooldowns};this.potionCooldown=s.potionCooldown;
    // Refund only purchased ranks of the removed Harvest skill. Rank 1 was
    // free; zeroing the old slot prevents duplicate refunds on future saves.
    if(this.heroClass==='necromancer'){
      this.skillPoints+=Math.max(0,this.skillLevels.skill4-1);
      this.skillLevels.skill4=0;
      this.cooldowns.skill4=0;
    }
    this.cameraMode=s.cameraMode;this.cameraAzimuth=s.cameraAzimuth;this.cameraTilt=s.cameraTilt;this.cameraZoom=THREE.MathUtils.clamp(s.cameraZoom,.45,3);
    this.loadFloor(s.floor);
    [this.playerX,this.playerZ]=this.findSafeSpawnPosition(s.x,s.z);this.playerYaw=s.yaw;
    if(!this.floor){
      this.spawnNearbyForestEnemies(12);
      for(const d of s.forestDrops){
        if(d.kind==='gold')this.spawnGoldDrop(d.x,d.z,d.amount);
        else if(d.kind==='orb')this.spawnOrbDrop(d.x,d.z);
        else if(d.item)this.spawnItemDrop(d.x,d.z,d.item);
        else continue;
        this.drops[this.drops.length-1].age=d.age;
      }
    }
    const rank=(kind:Companion)=>kind==='bear'?this.skillLevels.skill4:kind==='wolf'?this.skillLevels.skill4:this.skillLevels.skill3;
    for(const a of s.allies){
      if(a.kind==='skeleton'&&this.heroClass==='necromancer')this.spawnAlliedSkeleton(this.playerX,this.playerZ,this.playerYaw);
      else if(a.kind!=='skeleton')this.summon(a.kind,Math.max(1,rank(a.kind)));
      else continue;
      const ally=a.kind==='skeleton'?this.allies.at(-1):this.allies.find(b=>b.kind===a.kind&&!b.dead);
      if(ally)ally.hp=Math.min(ally.maxHp,a.hp);
    }
    this.warriorShieldTimer=s.buffs.shield;this.warriorFuryTimer=s.buffs.fury;this.warriorFuryPower=s.buffs.furyPower;this.rogueCritTimer=s.buffs.crit;
    if(s.buffs.stealth>0)this.setStealth(s.buffs.stealth);
    this.invulnTimer=2;
    this.updateHeroMovement(1,performance.now()*.001);this.updateCamera(1);
    this.forest?.update(performance.now()*.001,this.playerX,this.playerZ,this.camera.position,.05);
    this.showBanner('Игра загружена',3);
  }

  public restartGame(): void {
    this.passives={offense:0,defense:0};
    this.setStealth(0);
    for(const a of this.allies)a.dead=true;
    this.isDead = false;
    this.isPaused = false;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 110;
    this.gold = 0;
    this.potions = 3;
    this.kills = 0;
    this.huntStart=null;
    this.bellStage=-1;this.tribalQuestProgress=freshTribalQuests();this.tribalBossReadyAt={};this.storyPage=null;this.catacombsCleared=false;this.cellarWallRevealed=false;this.floorVisits.clear();this.route=trails[0];
    this.expedition='available';
    this.drainBudget=.03;
    this.drainRemainder=0;
    this.statPoints = 0;
    this.skillPoints = 0;
    this.skillLevels = initialSkillLevels(this.heroClass);
    this.attributes = { strength: 10, agility: 10, vitality: 10, wisdom: 10 };
    this.equipped = {
      weapon: createStarterWeapon(this.heroClass),
      helmet: null,
      armor: null,
      greaves: null,
      shield: null,
      boots: null,
      belt: null,
      ring1: null,
      ring2: null,
      amulet: null,
    };
    this.inventory = [];
    this.hp = this.getMaxHp();
    this.mana = this.getMaxMana();
    this.cooldowns = { skill1: 0, skill2: 0, skill3: 0, skill4: 0, skill5: 0, skill6: 0, jump: 0 };
    this.warriorShieldTimer = 0;
    this.warriorFuryTimer=0;this.warriorFuryPower=1;this.rogueCritTimer=0;
    if (this.warriorShieldGroup) {
      this.warriorShieldGroup.visible = false;
    }
    this.loadFloor(this.loadedCustomMap ? 1 : 0);
    this.spawnStartingSkeleton();
    this.pushHudSnapshot();
  }

  // Combat & VFX Helpers
  private damageEnemiesInCone(
    range: number,
    arcAngle: number,
    rawDmg: number,
    knockback: number,
    extraDrainPct = 0
  ): void {
    const fwdX = Math.sin(this.playerYaw);
    const fwdZ = Math.cos(this.playerYaw);
    const halfCos = Math.cos(arcAngle / 2);

    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist > range + e.radius) continue;
      if (dist > 0.1) {
        const dot = (dx * fwdX + dz * fwdZ) / dist;
        if (dot < halfCos && dist > 1.35) continue;
      }
      if (dist > 0.9 && !this.hasLineOfSight(this.playerX, this.playerZ, e.x, e.z)) {
        continue;
      }
      this.applyDamageToEnemy(e, rawDmg, knockback, 0,extraDrainPct);
    }
  }

  private damageEnemiesInRadius(
    cx: number,
    cz: number,
    radius: number,
    rawDmg: number,
    knockback: number,
    stun: number,
    extraDrainPct = 0,
    slowDuration = 0,
    fullStun=false
  ): void {
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dist = Math.hypot(e.x - cx, e.z - cz);
      if (dist <= radius + e.radius) {
        this.applyDamageToEnemy(e, rawDmg, knockback, stun, extraDrainPct, true, slowDuration,fullStun);
      }
    }
  }

  private applyDamageToEnemy(
    e: EnemyEntity,
    rawDmg: number,
    knockback: number,
    stun: number,
    extraDrainPct = 0,
    allowLifeDrain = true,
    slowDuration = 0,
    fullStun=false,
    plagueTick=false
  ): number {
    if(e.dead||e.hp<=0)return 0;
    const isCrit = !plagueTick && Math.random() * 100 < this.getCritChance();
    const critMult = isCrit ? this.getCritDamageMult() : 1.0;
    const variance = 0.9 + Math.random() * 0.2;
    const dmg = plagueTick ? rawDmg : armoredDamage(rawDmg * variance * critMult,e.armor??0);

    const removedHp=Math.min(e.hp,dmg);
    e.hp -= dmg;
    e.hitFlashTimer = 0.12;
    e.alertTimer = 3.2;

    if (e.actor.hpBarGroup && e.actor.hpBarFill) {
      e.actor.hpBarGroup.visible = true;
      _invQuat.copy(e.actor.root.quaternion).invert();
      e.actor.hpBarGroup.quaternion.multiplyQuaternions(_invQuat, this.camera.quaternion);
      const pct = Math.max(0.01, e.hp / Math.max(1, e.maxHp));
      e.actor.hpBarFill.scale.x = pct;
    }

    let effectiveStun = stun;
    if (effectiveStun <= 0 && this.heroClass === 'warrior') {
      const stunChance = this.getWarriorStunChance();
      if (Math.random() * 100 < stunChance) {
        effectiveStun = 1.25;
      }
    }

    if (effectiveStun > 0) {
      const appliedStun = !fullStun && e.isBoss && !e.isMiniBoss ? effectiveStun * 0.5 : effectiveStun;
      e.stunTimer = Math.max(e.stunTimer, appliedStun);
      e.isWindingUp = false;
      if (e.telegraphRing) (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    if (slowDuration > 0) {
      e.slowTimer = Math.max(e.slowTimer, slowDuration);
    }

    if (knockback > 0) {
      const dx = e.x - this.playerX;
      const dz = e.z - this.playerZ;
      const len = Math.max(0.01, Math.hypot(dx, dz));
      const kbFactor = e.isBoss && !e.isMiniBoss ? 0.22 : e.isMiniBoss || e.kind === 'brute' ? 0.32 : 0.65;
      const oldX=e.x,oldZ=e.z;
      e.x += (dx / len) * knockback * kbFactor;
      e.z += (dz / len) * knockback * kbFactor;
      this.constrainToArena(e);
      if(!this.floor&&!e.isBoss&&!forestSpawnAllowed(e.x,e.z,e.radius+.4)){
        e.x=oldX;e.z=oldZ;
      }
    }

    const ey = this.getGroundY(e.x, e.z);
    if (allowLifeDrain && !plagueTick) {
      const healed=this.drainLife(removedHp,extraDrainPct);
      if(healed>=2){
        this.emitFloatingText(this.playerX,this.getGroundY(this.playerX,this.playerZ)+2.1,
          this.playerZ,`+${healed}`,'heal');
        this.spawnParticles(e.x,ey+1.1,e.z,0x2dd4bf,4,4.2);
      }
    }

    if(!plagueTick)soundEngine.playHit(isCrit);
    this.spawnParticles(e.x, ey + 1.1, e.z, plagueTick ? PLAGUE_COLOR : isCrit ? 0xfbbf24 : 0xdc2626, plagueTick?6:isCrit?12:7, plagueTick?2:5);
    this.emitFloatingText(
      e.x,
      ey + (e.isBoss ? 3.2 : 1.9),
      e.z,
      isCrit ? `${dmg}!` : `${dmg}`,
      plagueTick?'plague':isCrit ? 'crit' : 'normal'
    );
    if (isCrit) this.triggerShake(0.09, 0.14);

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
    return removedHp;
  }

  private killEnemy(e: EnemyEntity): void {
    if(e.dead)return;
    e.dead = true;
    e.plague=undefined;
    e.deathTimer = CORPSE_LIFETIME;
    const ground=this.getGroundY(e.x,e.z),species=importedMonsterSpecies(e.kind,e.bossArchetype);
    e.actor.root.position.set(e.x,ground,e.z);
    // Freeze the last rendered animation and blend it into the selected corpse pose.
    e.meleeSwing=undefined;
    e.corpse=new CorpseMotion(e.actor,ground,corpseVariant(),isQuadruped(species)?'quadruped':species==='spider'?'arachnid':'biped',this.groundForLight);
    if(!this.floor&&e.tribalBoss){
      this.tribalBossReadyAt[e.tribalBoss]=Date.now()+20*60*1000;
      creditTribalQuest(this.tribalQuestProgress,e.tribalBoss);
    }else if(!this.floor&&!e.isBoss&&!e.isMiniBoss){
      this.forestRespawns.push({
        spec:{x:e.patrol.x,z:e.patrol.z,kind:e.kind,elite:e.isElite},
        readyAt:this.forestRespawnClock+60+Math.random()*30,
      });
    }
    this.kills++;
    if(this.huntStart!==null && this.kills-this.huntStart===hunt.goal)this.showBanner("Охота окончена · Вернитесь к Радану",3);
    if (e.telegraphRing) {
      this.levelGroup.remove(e.telegraphRing);
      e.telegraphRing.geometry.dispose();
      (e.telegraphRing.material as THREE.Material).dispose();
      e.telegraphRing=null;
    }
    if (e.actor.hpBarGroup) {
      e.actor.hpBarGroup.visible = false;
    }

    this.gainXp(e.xpValue);
    this.spawnParticles(
      e.x,
      this.getGroundY(e.x, e.z) + 1.0,
      e.z,
      e.isBoss ? 0xf97316 : 0x991b1b,
      e.isBoss ? 36 : 16,
      6.5
    );

    this.spawnGoldDrop(
      e.x,
      e.z,
      Math.round(this.rewardScale * (8 + this.floor * 5) * (this.floor||e.isBoss&&!e.tribalBoss?1:1+forestFrontier(e.patrol.x,e.patrol.z)) * (e.tribalBoss?10:e.isBoss && !e.isMiniBoss ? 8 : e.isMiniBoss ? 4 : e.isElite ? 2 : 1))
    );

    const isMainBoss = e.isBoss && !e.isMiniBoss;
    if(!this.floor&&e.tribalBoss){
      const rank=e.tribalBoss==="orc"?7:5;
      this.spawnItemDrop(e.x-1.2,e.z-.6,generateLootItem(rank,this.heroClass,Math.random()<.20?"legendary":"rare"));
      this.spawnItemDrop(e.x+1.2,e.z+.6,generateLootItem(rank,this.heroClass,Math.random()<.45?"rare":"magic"));
      this.spawnOrbDrop(e.x,e.z+1.2);
      this.showBanner(e.name+" повержен"+(this.tribalQuestProgress[e.tribalBoss]==='return'?" · вернитесь за наградой":""),4);
    }else if(!this.floor&&isMainBoss&&this.bellStage===storyCombatStage){
      this.bellStage=3;
      this.forest!.hamlet.setStage(3);
      this.spawnItemDrop(e.x,e.z+1.6,generateLootItem(3,this.heroClass,'rare'));
      this.storyPage=2;
      this.pushHudSnapshot();
    }else if (isMainBoss) {
      this.spawnOrbDrop(e.x - 1.1, e.z + 0.9);
      this.spawnOrbDrop(e.x + 1.1, e.z + 0.9);

      const reward=generateLootItem(this.floor+1,this.heroClass,treasureRarity('boss'));
      this.spawnItemDrop(e.x-1.2,e.z-.6,reward);
    } else if (e.isMiniBoss) {
      this.spawnOrbDrop(e.x, e.z + 0.9);
      if(Math.random()<.65){
        const reward=generateLootItem(this.floor,this.heroClass,treasureRarity('miniBoss'));
        this.spawnItemDrop(e.x,e.z-.7,reward);
      }

      if (e.linkedChestId !== undefined) {
        const linked = this.chests.find((c) => c.id === e.linkedChestId);
        if (linked && linked.locked) {
          linked.locked = false;
          (linked.rig.sealRing.material as THREE.MeshBasicMaterial).color.setHex(0xfacc15);
          (linked.rig.lockMesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xfacc15);
          this.showBanner('Хранитель повержен! Сундук комнаты разблокирован', 2.6);
        }
      }
    } else {
      if (Math.random() < 0.22) {
        this.spawnOrbDrop(e.x + (Math.random() - 0.5) * 1.4, e.z + (Math.random() - 0.5) * 1.4);
      }
      const dropChance = equipmentDropChance(!this.floor,e.isElite,forestDanger(e.patrol.x,e.patrol.z));
      if (Math.random() < dropChance) {
        const itemLevel=this.floor||1+Math.floor(forestDanger(e.patrol.x,e.patrol.z)*3+forestFrontier(e.patrol.x,e.patrol.z)*3);
        const item = generateLootItem(itemLevel, this.heroClass);
        this.spawnItemDrop(e.x + (Math.random() - 0.5) * 1.3, e.z + (Math.random() - 0.5) * 1.3, item);
      }
    }

    if (!this.floor) return;
    const aliveMainBossExists = this.enemies.some((m) => !m.dead && m.isBoss && !m.isMiniBoss);
    const allDead = this.enemies.every((m) => m.dead);
    if (!this.portalOpen && ((isMainBoss && !aliveMainBossExists) || allDead)) {
      this.portalOpen = true;
      this.stairs?.open();
      soundEngine.playLevelUp();
      this.showBanner(this.floor === this.route.plans.length ? (this.inCatacombs?'Выход в деревню открыт':'Лестница в лес открыта') : 'Лестница на следующий этаж открыта',3.8);
    }
  }

  private damageBarrelsInRadius(cx: number, cz: number, radius: number): void {
    for (const b of this.barrels) {
      if (b.destroyed) continue;
      if (Math.hypot(b.x - cx, b.z - cz) <= radius + b.radius) {
        b.destroyed = true;
        this.levelGroup.remove(b.mesh);
        soundEngine.playHit(false);
        this.spawnParticles(b.x, this.getGroundY(b.x, b.z) + 0.6, b.z, 0x854d0e, 14, 5.5);
        if (Math.random() < 0.65) {
          this.spawnGoldDrop(b.x, b.z, 6 + this.floor * 3);
        } else {
          this.spawnOrbDrop(b.x, b.z);
        }
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.refreshSkeletonStats();
      this.statPoints += 3;
      const earnedSkillPt = earnsSkillPoint(this.level);
      if (earnedSkillPt) {
        this.skillPoints += 1;
      }
      this.xpToNext = Math.round(this.xpToNext * 1.40);
      this.hp = this.getMaxHp();
      this.mana = this.getMaxMana();
      soundEngine.playLevelUp();
      const py = this.getGroundY(this.playerX, this.playerZ);
      this.spawnRingWave(this.playerX, py + 0.2, this.playerZ, 4.5, 0xfacc15);
      this.spawnParticles(this.playerX, py + 1.2, this.playerZ, 0xfacc15, 28, 7);
      this.showBanner(
        earnedSkillPt
          ? `Уровень ${this.level}! +3 хар. и +1 очко умения!`
          : `Уровень ${this.level}! +3 очка характеристик`,
        2.8
      );
    }
  }

  private spawnGoldDrop(x: number, z: number, amount: number): void {
    const group = new THREE.Group();
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x92400e,
        emissiveIntensity: 0.6,
        metalness: 0.9,
        roughness: 0.2,
      })
    );
    coin.position.y = 0.28;
    coin.rotation.x = Math.PI / 2;
    group.add(coin);
    group.position.set(x, this.getGroundY(x, z), z);
    this.lootGroup.add(group);
    this.drops.push({ id: `g_${++this.nextEntityId}`, kind: 'gold', x, z, amount, group, age: 0 });
  }

  private spawnOrbDrop(x: number, z: number): void {
    const group = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      })
    );
    orb.position.y = 0.42;
    group.add(orb);
    group.position.set(x, this.getGroundY(x, z), z);
    this.lootGroup.add(group);
    this.drops.push({ id: `o_${++this.nextEntityId}`, kind: 'orb', x, z, amount: 35, group, age: 0 });
  }

  private spawnItemDrop(x: number, z: number, item: LootItem): void {
    const meta = RARITY_META[item.rarity];
    const group = new THREE.Group();

    const chest = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: meta.glowHex,
        emissive: meta.glowHex,
        emissiveIntensity: 1.4,
        metalness: 0.7,
        roughness: 0.2,
      })
    );
    chest.position.y = 0.48;
    group.add(chest);

    const beamHeight = item.rarity === 'legendary' ? 6.5 : item.rarity === 'rare' ? 4.2 : 2.6;
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.26, beamHeight, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: meta.glowHex,
        transparent: true,
        opacity: item.rarity === 'legendary' ? 0.58 : 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = beamHeight * 0.5;
    group.add(beam);

    group.position.set(x, this.getGroundY(x, z), z);
    this.lootGroup.add(group);
    soundEngine.playLootDrop(item.rarity === 'legendary');

    this.drops.push({ id: item.id, kind: 'item', x, z, amount: 0, item, group, beam, age: 0 });
  }

  private spawnProjectile(
    x: number,
    y: number,
    z: number,
    vx: number,
    vz: number,
    damage: number,
    life: number,
    fromPlayer: boolean,
    piercing: boolean,
    colorHex: number,
    drainPct = 0,
    chaotic = fromPlayer,
    explosionRadius?:number,
    bloodDrain=false
  ): void {
    this.projectiles.push({
      explosionRadius,bloodDrain,
      trailColor: colorHex,
      age: 0,
      trailCarry: 0,
      energetic: chaotic,
      drainPct,
      x,
      y,
      z,
      vx,
      vz,
      damage,
      life,
      fromPlayer,
      piercing,
      hitIds: new Set(),
      radius: explosionRadius?.60:0.45,
    });
  }

  private spawnSlashArc(
    x: number,
    y: number,
    z: number,
    yaw: number,
    radius: number,
    colorHex: number,direction:SlashDirection=1
  ): void {
    const geo = new THREE.RingGeometry(
      radius * 0.45,
      radius,
      16,
      1,
      -Math.PI * 0.42,
      Math.PI * 0.84
    );
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = yaw - Math.PI / 2 + direction*.38;
    this.vfxGroup.add(mesh);
    this.slashes.push({ mesh, life: 0.16, maxLife: 0.16, expandSpeed: 1.8, spinSpeed: -direction*4.8 });
  }

  private spawnRingWave(x: number, y: number, z: number, maxRadius: number, colorHex: number): void {
    const geo = new THREE.RingGeometry(0.35, 0.85, 48);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      alphaMap: this.magicVfx.waveMask,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    this.vfxGroup.add(mesh);
    this.slashes.push({
      mesh,
      life: 0.34,
      maxLife: 0.34,
      expandSpeed: maxRadius * 2.6,
      spinSpeed: 4,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number
  ): void {
    const dusty = colorHex === 0x928779 || colorHex === 0x948779 || colorHex === 0x854d0e ||
      colorHex === 0xdc2626 || colorHex === 0x991b1b;
    this.magicVfx.burst(x,y,z,colorHex,count,speed,dusty);
  }

  private emitFloatingText(
    wx: number,
    wy: number,
    wz: number,
    text: string,
    kind: FloatingDamageEvent['kind']
  ): void {
    _proj.set(wx, wy, wz);
    _proj.project(this.camera);
    if (_proj.z > 1) return;
    const xPct = ((_proj.x + 1) / 2) * 100;
    const yPct = ((-_proj.y + 1) / 2) * 100;
    this.callbacks.onFloatingDamage({
      id: ++this.nextDamageId,
      x: THREE.MathUtils.clamp(xPct, 6, 94),
      y: THREE.MathUtils.clamp(yPct, 8, 86),
      text,
      kind,
    });
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private showBanner(msg: string, duration = 2.2): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  // Physics & Collision: Arena bounds + AABB Partition Walls / Custom Map Colliders
  private constrainToArena(actor: { x: number; z: number; radius: number }, isPlayer = false): boolean {
    if (!this.floor) {
      const r=Math.hypot(actor.x,actor.z);
      if (r>forestRadius-actor.radius) {
        const f=(forestRadius-actor.radius)/r;
        actor.x*=f;actor.z*=f;
      }
    }
    let hitWall = false;
    const limit = this.getArenaHalf() - actor.radius;
    actor.x = THREE.MathUtils.clamp(actor.x, -limit, limit);
    actor.z = THREE.MathUtils.clamp(actor.z, -limit, limit);

    if (this.loadedCustomMap) {
      if (
        this.customMapConfig?.collisionMode === 'auto' &&
        this.loadedCustomMap.colliderMeshes.length > 0 &&
        (isPlayer
          ? this.loadedCustomMap.triCount <= 180000
          : this.loadedCustomMap.triCount <= 90000)
      ) {
        // Slim radius on custom maps lets heroes & monsters pass through narrow arches cleanly
        const effectiveRadius = isPlayer
          ? Math.min(actor.radius, 0.54)
          : Math.min(actor.radius, 0.58);
        const gy = this.getGroundY(actor.x, actor.z);
        _wallOrigin.set(actor.x, gy + 0.95, actor.z);
        _wallRay.far = effectiveRadius + 0.12;
        const dirs = isPlayer ? _RADIAL_DIRS : _CARDINAL_DIRS;
        for (const [rx, rz] of dirs) {
          _wallDir.set(rx, 0, rz);
          _wallRay.set(_wallOrigin, _wallDir);
          const hits = _wallRay.intersectObjects(this.loadedCustomMap.colliderMeshes, false);
          const wallHit = this.findWallHit(hits, effectiveRadius);
          if (wallHit) {
            hitWall = true;
            const push = effectiveRadius - wallHit.distance;
            actor.x -= rx * push;
            actor.z -= rz * push;
            _wallOrigin.set(actor.x, gy + 0.95, actor.z);
          }
        }
      }
      return hitWall;
    }

    // Catch the swept downward crossing before side collisions can eject
    // the hero from the top of a narrow rail or rock.
    if(!this.floor&&isPlayer&&this.airFlight&&this.airFlight.v<=0&&this.airPreviousY!=null){
      const support=this.jumpContact(actor.x,actor.z,this.airPreviousY+.035,this.landingAssistPad);
      if(support&&this.airFlight.y<=support.top+.035){
        this.airFlight={y:support.top,v:0};
        actor.x=support.x;actor.z=support.z;
      }
    }
    if(!this.floor&&isPlayer&&this.perchY!=null&&!this.airFlight&&this.landingAssistPad>0){
      const support=this.jumpContact(actor.x,actor.z,this.perchY+.05,.16);
      if(support&&Math.abs(support.top-this.perchY)<.06){actor.x=support.x;actor.z=support.z;}
    }
    // Low outdoor obstacles have real top elevations, unlike permanent walls.
    const feet=!this.floor&&isPlayer?(this.airFlight?.y??this.perchY??undefined):undefined;
    const clearance=(top:number|undefined)=>feet!==undefined&&top!==undefined&&feet>=top-.025;
    const collisionRadius=(top:number|undefined)=>feet!==undefined&&top!==undefined&&feet>=top-.22?Math.min(actor.radius,.24):actor.radius;
    // Resolve circle vs AABB partition walls
    for (const wb of this.wallBoxes) {
      if(clearance(wb.jumpTop))continue;
      const radius=collisionRadius(wb.jumpTop);
      const closestX = THREE.MathUtils.clamp(actor.x, wb.minX, wb.maxX);
      const closestZ = THREE.MathUtils.clamp(actor.z, wb.minZ, wb.maxZ);
      const dx = actor.x - closestX;
      const dz = actor.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hitWall = true;
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          actor.x += (dx / dist) * overlap;
          actor.z += (dz / dist) * overlap;
        } else {
          // Center inside AABB: push out along nearest edge
          const penLeft = Math.abs(actor.x - wb.minX);
          const penRight = Math.abs(wb.maxX - actor.x);
          const penTop = Math.abs(actor.z - wb.minZ);
          const penBot = Math.abs(wb.maxZ - actor.z);
          const m = Math.min(penLeft, penRight, penTop, penBot);
          if (m === penLeft) actor.x = wb.minX - radius;
          else if (m === penRight) actor.x = wb.maxX + radius;
          else if (m === penTop) actor.z = wb.minZ - radius;
          else actor.z = wb.maxZ + radius;
        }
      }
    }

    // Resolve circle vs Pillar / Furniture / Prop circles
    const localObstacles=!this.floor&&this.forest?this.forest.nearby(actor.x,actor.z):this.obstacles;
    for (const obs of localObstacles) {
      if(clearance(obs.jumpTop))continue;
      const dx = actor.x - obs.x;
      const dz = actor.z - obs.z;
      const minD = obs.radius + collisionRadius(obs.jumpTop);
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        hitWall = true;
        const dist = Math.max(0.001, Math.sqrt(distSq));
        actor.x = obs.x + (distSq<1e-8?1:dx / dist) * minD;
        actor.z = obs.z + (dz / dist) * minD;
      }
    }

    // Resolve circle vs Intact Barrel circles
    for (const b of this.barrels) {
      if (b.destroyed) continue;
      const dx = actor.x - b.x;
      const dz = actor.z - b.z;
      const minD = b.radius + actor.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD) {
        hitWall = true;
        const dist = Math.max(0.001, Math.sqrt(distSq));
        actor.x = b.x + (dx / dist) * minD;
        actor.z = b.z + (dz / dist) * minD;
      }
    }
    return hitWall;
  }

  // At sprint speed a single render frame can cover more than a wall's
  // thickness. Resolve each short increment while retaining the whole
  // requested travel distance in open space.
  private moveActorSafely(actor:{x:number;z:number;radius:number},dx:number,dz:number,isPlayer=false):boolean {
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.28));
    let blocked=false;
    for(let i=0;i<steps;i++){
      const x=actor.x,z=actor.z,nx=x+dx/steps,nz=z+dz/steps;
      const grade=!this.floor?this.forest?.grade:undefined;
      const invalid=(a:number,b:number)=>grade&&slopeTravelBlocked(grade,x,z,a,b,actor.radius,this.forest?.height,isPlayer?(this.airFlight?.y??this.perchY??undefined):undefined);
      if(invalid(nx,nz)){
        blocked=true;
        if(!invalid(nx,z))actor.x=nx;
        else if(!invalid(x,nz))actor.z=nz;
      }else{actor.x=nx;actor.z=nz;}
      blocked=this.constrainToArena(actor,isPlayer)||blocked;
      if(invalid(actor.x,actor.z)){actor.x=x;actor.z=z;blocked=true;}
    }
    return blocked;
  }

  // Main Game Loop
  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      if (!this.isPaused && !this.isDead) this.lighting.sample(now-this.lastTime);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;

      if (!this.isPaused && !this.isDead) {
        this.update(dt, now * 0.001);
      }else if(this.isDead){
        this.respawnAtCamp(now*.001);
      }

      this.lighting.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number): void {
    this.drainBudget=Math.min(.03,this.drainBudget+.02*dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.potionCooldown = Math.max(0, this.potionCooldown - dt);
    this.cooldowns.skill1 = Math.max(0, this.cooldowns.skill1 - dt);
    this.cooldowns.skill2 = Math.max(0, this.cooldowns.skill2 - dt);
    this.cooldowns.skill3 = Math.max(0, this.cooldowns.skill3 - dt);
    this.cooldowns.skill4 = Math.max(0, this.cooldowns.skill4 - dt);
    this.cooldowns.skill5 = Math.max(0, this.cooldowns.skill5 - dt);
    this.cooldowns.skill6 = Math.max(0, this.cooldowns.skill6 - dt);
    this.cooldowns.jump = Math.max(0, this.cooldowns.jump - dt);
    if(this.stealth)this.setStealth(Math.max(0,this.stealth-dt));
    this.warriorShieldTimer = Math.max(0, this.warriorShieldTimer - dt);
    this.warriorFuryTimer=Math.max(0,this.warriorFuryTimer-dt);
    this.rogueCritTimer=Math.max(0,this.rogueCritTimer-dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    this.mana = Math.min(this.getMaxMana(), this.mana + (6.5 + this.attributes.wisdom * 0.3 + (this.heroClass==='mage'?this.passives.defense:0)) * dt);

    if (this.attackHeld && this.attackCooldown <= 0) {
      this.triggerAttack();
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    this.updateHeroMovement(dt, elapsed);
    if(!this.floor){
      const tribe=tribalVillageAt(this.playerX,this.playerZ);
      if(tribe&&this.lastTribalVillage!==tribe.id)this.showBanner(tribe.name,3);
      this.lastTribalVillage=tribe?.id??null;
    }
    this.updateAllies(dt, elapsed);
    this.spawnNearbyForestEnemies();
    this.updateForestRespawns(dt);this.updateTribalBosses();
    if(this.heroClass==='necromancer')this.updatePlague(dt);
    this.updateEnemies(dt, elapsed);
    if(this.isDead){this.respawnAtCamp(elapsed);return;}
    this.updateProjectiles(dt);
    if(this.isDead){this.respawnAtCamp(elapsed);return;}
    this.updateVfx(dt);
    this.updateDrops(dt, elapsed);
    this.updateProps(dt, elapsed);
    this.updateCamera(dt);
    if(!this.floor)this.forest?.update(elapsed,this.playerX,this.playerZ,this.camera.position,dt);
    this.updatePortalAndFlames(elapsed);
    this.updateOcclusionTransparency(dt);

    if (this.warriorShieldGroup) {
      if (this.warriorShieldTimer > 0 && !this.isDead) {
        this.warriorShieldGroup.visible = true;
        const py = this.heroActor
          ? this.heroActor.root.position.y
          : this.getGroundY(this.playerX, this.playerZ);
        this.warriorShieldGroup.position.set(this.playerX, py, this.playerZ);
        this.warriorShieldGroup.rotation.y = elapsed * 2.25;
        for (let i = 0; i < this.warriorShieldUnits.length; i++) {
          this.warriorShieldUnits[i].position.y = 1.2 + Math.sin(elapsed * 4.5 + i * 2.1) * 0.09;
        }
      } else {
        this.warriorShieldGroup.visible = false;
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.055) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private updateOcclusionTransparency(dt: number): void {
    const isCustom = Boolean(this.loadedCustomMap);
    const units = isCustom ? [...this.customOcclusionUnits,...this.proceduralOcclusionUnits] : this.proceduralOcclusionUnits;
    const targetMeshes = this.loadedCustomMap
      ? [...this.loadedCustomMap.occludableMeshes,...this.proceduralOccludables]
      : this.proceduralOccludables;

    if (units.length === 0 || targetMeshes.length === 0) return;

    for (let i = 0; i < units.length; i++) {
      units[i].occlusionDistance = Infinity;
    }

    const playerY = this.getGroundY(this.playerX, this.playerZ)+this.currentJumpHeight();
    _occDir.set(this.playerX, playerY + 1.05 * HERO_MODEL_SCALE, this.playerZ).sub(this.camera.position);
    const camDist = _occDir.length();
    let mergedCutTriggered = false;

    if (camDist >= 0.8) {
      _occSide.crossVectors(_occDir, _OCC_UP);
      if (_occSide.lengthSq() > 0.0001) _occSide.normalize();
      else _occSide.set(1, 0, 0);

      const rayCount = isCustom && (this.loadedCustomMap?.triCount ?? 0) > 90000 ? 3 : 5;
      for (let r = 0; r < rayCount; r++) {
        if (r === 0) _occTarget.set(this.playerX, playerY + 1.05 * HERO_MODEL_SCALE, this.playerZ);
        else if (r === 1) _occTarget.set(this.playerX, playerY + 1.75 * HERO_MODEL_SCALE, this.playerZ);
        else if (r === 2) _occTarget.set(this.playerX, playerY + 0.55 * HERO_MODEL_SCALE, this.playerZ);
        else if (r === 3) {
          _occTarget.set(
            this.playerX - _occSide.x * 0.45 * HERO_MODEL_SCALE,
            playerY + 1.15 * HERO_MODEL_SCALE,
            this.playerZ - _occSide.z * 0.45 * HERO_MODEL_SCALE
          );
        } else {
          _occTarget.set(
            this.playerX + _occSide.x * 0.45 * HERO_MODEL_SCALE,
            playerY + 1.15 * HERO_MODEL_SCALE,
            this.playerZ + _occSide.z * 0.45 * HERO_MODEL_SCALE
          );
        }

        _occDir.copy(_occTarget).sub(this.camera.position);
        const rayDist = _occDir.length();
        if (rayDist <= 0.5) continue;
        _occDir.divideScalar(rayDist);
        _occRay.set(this.camera.position, _occDir);
        _occRay.far = rayDist - 0.35;

        const hits = _occRay.intersectObjects(targetMeshes, false);
        for (let h = 0; h < hits.length; h++) {
          const hit = hits[h];
          let rendered=true, node:THREE.Object3D|null=hit.object;
          while(node){if(!node.visible){rendered=false;break;}if(node===this.scene)break;node=node.parent;}
          if(!rendered||!node)continue;
          // Ignore floor surfaces near/below the hero's feet
          if (hit.point.y <= playerY + 0.25) continue;
          const unit = hit.object.userData._occUnit as OcclusionUnit | undefined;
          if (!unit) continue;
          if (unit.isMergedCutaway) {
            mergedCutTriggered = true;
          } else {
            unit.occlusionDistance = Math.min(unit.occlusionDistance,hit.distance);
          }
        }
      }
    }

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.isMergedCutaway) continue;
      const targetFade = Number.isFinite(u.occlusionDistance) ? .18*THREE.MathUtils.smoothstep(u.occlusionDistance,3.2,6.4) : 1;
      if (u.fadeFactor !== targetFade) {
        u.fadeFactor = THREE.MathUtils.damp(u.fadeFactor, targetFade, 7.5, dt);
        if (Math.abs(u.fadeFactor-targetFade)<.004) {
          u.fadeFactor = targetFade;
        }
        const isFading = u.fadeFactor < 0.985;
        for (let m = 0; m < u.materials.length; m++) {
          const ms = u.materials[m];
          const mat = ms.mat;
          mat.opacity = ms.origOpacity * u.fadeFactor;
          if (isFading !== ms.wasFading) {
            ms.wasFading = isFading;
            mat.transparent = ms.origTransparent || isFading;
            mat.depthWrite = isFading ? false : ms.origDepthWrite;
            mat.needsUpdate = true;
          }
        }
        for (let k = 0; k < u.meshes.length; k++) {
          u.meshes[k].renderOrder = isFading ? 2 : 0;
        }
      }
    }

    if (this.loadedCustomMap) {
      const uni = this.loadedCustomMap.occlusionUniforms;
      uni.uCamPos.value.copy(this.camera.position);
      uni.uHeroPos.value.set(this.playerX, playerY + 1.15 * HERO_MODEL_SCALE, this.playerZ);
      uni.uCutActive.value = THREE.MathUtils.damp(
        uni.uCutActive.value,
        mergedCutTriggered ? 1.0 : 0.0,
        14,
        dt
      );
    }
  }

  private jumpContact(x:number,z:number,maxY:number,pad=0){
    if(this.floor)return;
    return findJumpSupport(this.wallBoxes??[],this.forest?.nearby?.(x,z)??[],x,z,maxY,pad);
  }
  private jumpSurface(x:number,z:number,maxY:number,pad=0):number|undefined{
    return this.jumpContact(x,z,maxY,pad)?.top;
  }
  private currentJumpHeight(){
    const ground=this.getGroundY(this.playerX,this.playerZ),feet=this.airFlight?.y??this.perchY;
    return feet!=null?Math.max(0,feet-ground):jumpPose(this.jumpTime).height;
  }
  private updateHeroMovement(dt: number, elapsed: number): void {
    const oldX=this.playerX,oldZ=this.playerZ;
    const pBox={x:oldX,z:oldZ,radius:.72};
    let moved=false;

    const previousJump=jumpPose(this.jumpTime);
    const wasAirborne=!!this.airFlight;
    const wasTime=this.jumpTime;
    this.airPreviousY=this.airFlight?.y??null;
    // Once the player releases movement, feet can catch the narrow edge.
    // Active movement still allows an intentional jump across or step off.
    this.landingAssistPad=Math.hypot(this.moveInputX??0,this.moveInputY??0)<.08&&Math.hypot(this.joyInputX??0,this.joyInputY??0)<.12?.30:0;
    this.jumpTime=advanceJump(this.jumpTime,dt);
    if(wasTime<0)this.airFlight=null;
    if(!this.floor&&wasTime>=0&&wasTime<JUMP_TAKEOFF&&wasTime+dt>=JUMP_TAKEOFF){
      const base=this.perchY??this.getGroundY(oldX,oldZ);
      // A contextual vault gives a little extra clearance near a high garden
      // or churchyard fence, not over houses or tall defensive palisades.
      const nearby=this.jumpSurface(oldX,oldZ,base+1.9,2.4);
      const apex=Math.max(JUMP_HEIGHT,(nearby??base)-base+.38);
      this.airFlight=stepFlight({y:base,v:Math.max(JUMP_VELOCITY,Math.sqrt(2*JUMP_GRAVITY*apex))},wasTime+dt-JUMP_TAKEOFF);
      this.perchY=null;
    }else if(this.airFlight){
      this.airFlight=stepFlight(this.airFlight,dt);
    }
    if(this.airFlight)this.jumpTime=Math.min(Math.max(JUMP_TAKEOFF,wasTime+dt),JUMP_TAKEOFF+JUMP_FLIGHT-.001);
    // Air movement still resolves physical walls and props.
    if(this.attackSwingTimer<=0&&!this.strikePending) {
      const view=this.movementInWorld(0,-1);
      const steering=joystickSteering(this.joyInputX,this.joyInputY,this.playerYaw,dt,Math.atan2(view.x,view.z));
      const mag = Math.hypot(this.moveInputX, this.moveInputY);
      if(steering.active){
        this.playerYaw=steering.heading;
        // Keep the relative third-person camera angle while steering; the
        // isometric view remains fixed and independent of the hero's heading.
        if(this.cameraMode==='third_person')this.cameraAzimuth+=steering.yawDelta;
        if(Math.hypot(steering.x,steering.z)>0){
          const speed=this.getMoveSpeed();
          this.moveActorSafely(pBox,steering.x*speed*dt,steering.z*speed*dt,true);
          moved=true;
        }
      } else if (mag > 0.08) {
        const {x:nx,z:nz} = this.movementInWorld(this.moveInputX / Math.max(1, mag), this.moveInputY / Math.max(1, mag));
        const speed = this.getMoveSpeed() * Math.min(1, mag);
        this.moveActorSafely(pBox,nx*speed*dt,nz*speed*dt,true);
        this.playerX=pBox.x;this.playerZ=pBox.z;moved=true;
        if (this.attackHeld && this.cursorAimActive) {
          this.aimTowardCursor();
        } else if (!this.strikePending && this.attackSwingTimer<this.swingDuration*.42) {
          const targetYaw = Math.atan2(nx, nz);
          let diff = targetYaw - this.playerYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.playerYaw += diff * Math.min(1, dt * 14);
        }
      }
    }

    if(!moved){
      this.constrainToArena(pBox,true);
      if(!this.floor&&this.forest?.grade&&slopeTravelBlocked(this.forest.grade,oldX,oldZ,pBox.x,pBox.z,pBox.radius,this.forest.height,this.airFlight?.y)){pBox.x=oldX;pBox.z=oldZ;}
    }
    this.playerX = pBox.x;
    this.playerZ = pBox.z;
    const terrainY = this.getGroundY(this.playerX, this.playerZ);
    if(this.perchY!=null&&!this.airFlight){
      const support=this.jumpSurface(pBox.x,pBox.z,this.perchY+.05,this.landingAssistPad>0?.16:0);
      if(support===undefined||support<this.perchY-.06){
        if(this.perchY>terrainY+.05){this.airFlight={y:this.perchY,v:0};this.jumpTime=JUMP_TAKEOFF+JUMP_FLIGHT-.001;}
        this.perchY=null;
      }else this.perchY=Math.max(terrainY,support);
    }
    if(this.airFlight&&this.airFlight.v<=0){
      const top=this.jumpSurface(pBox.x,pBox.z,this.airFlight.y+.035);
      const landing=Math.max(terrainY,top??terrainY);
      if(this.airFlight.y<=landing+.035){
        this.perchY=landing>terrainY+.04?landing:null;
        this.airFlight=null;this.jumpTime=JUMP_TAKEOFF+JUMP_FLIGHT;
      }
    }
    const playerY=Math.max(terrainY,this.perchY??terrainY);
    const jump=jumpPose(this.jumpTime);
    if(this.airFlight){jump.height=Math.max(0,this.airFlight.y-playerY);jump.airborne=true;}
    // Takeoff anticipation on the slope, then real terrain-relative landing.
    this.heroActor.root.position.set(this.playerX, playerY+jump.height, this.playerZ);
    this.heroActor.root.rotation.y = this.playerYaw;
    if((wasAirborne||previousJump.airborne)&&!jump.airborne)this.spawnParticles(this.playerX,playerY+.05,this.playerZ,0x928779,5,1.2);

    this.attackSwingTimer=Math.max(0,this.attackSwingTimer-dt);
    const progress=1-this.attackSwingTimer/this.swingDuration;
    if(this.heroAvatar?.ready)this.heroAvatar.update(dt,elapsed,this.playerX-oldX,this.playerZ-oldZ,this.playerYaw,progress,this.attackCombo,this.skillSwing,THREE.MathUtils.clamp(this.hitFlashTimer/.16,0,1),jump,false,this.slashDirection);
    else this.motion.update(dt,elapsed,this.playerX-oldX,this.playerZ-oldZ,this.playerYaw,progress,this.attackCombo,this.skillSwing,this.slashDirection,jump);
    if(this.strikePending && progress>=MELEE_CONTACT)this.resolveBasicStrike();

    this.playerLight.position.set(this.playerX, playerY + 3.4, this.playerZ);
    this.keyLight.position.set(this.playerX + 14, playerY + 24, this.playerZ + 12);
    this.keyLight.target.position.set(this.playerX, playerY, this.playerZ);
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 0.04) return true;

    if (this.loadedCustomMap) {
      if (
        this.loadedCustomMap.colliderMeshes.length === 0 ||
        this.loadedCustomMap.triCount > 160000
      ) {
        return true;
      }
      const dist = Math.sqrt(lenSq);
      const gy1 = this.getGroundY(x1, z1);
      const gy2 = this.getGroundY(x2, z2);
      _wallOrigin.set(x1, gy1 + 1.1, z1);
      _wallDir.set(dx, gy2 - gy1, dz).normalize();
      _wallRay.set(_wallOrigin, _wallDir);
      _wallRay.far = Math.max(0.1, dist - 0.35);
      const hits = _wallRay.intersectObjects(this.loadedCustomMap.colliderMeshes, false);
      return this.findWallHit(hits, _wallRay.far) === null;
    }

    // Analytical 2D slab test against procedural partition walls & arch jambs
    for (let i = 0; i < this.wallBoxes.length; i++) {
      const wb = this.wallBoxes[i];
      let tMin = 0;
      let tMax = 1;

      if (Math.abs(dx) < 1e-6) {
        if (x1 < wb.minX || x1 > wb.maxX) continue;
      } else {
        const invX = 1 / dx;
        let t1 = (wb.minX - x1) * invX;
        let t2 = (wb.maxX - x1) * invX;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (Math.abs(dz) < 1e-6) {
        if (z1 < wb.minZ || z1 > wb.maxZ) continue;
      } else {
        const invZ = 1 / dz;
        let t1 = (wb.minZ - z1) * invZ;
        let t2 = (wb.maxZ - z1) * invZ;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      if (tMin < tMax) return false;
    }

    // 2D segment vs gothic pillar obstacles
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      const t = THREE.MathUtils.clamp(((obs.x - x1) * dx + (obs.z - z1) * dz) / lenSq, 0, 1);
      const cx = x1 + dx * t - obs.x;
      const cz = z1 + dz * t - obs.z;
      const r = obs.radius * 0.85;
      if (cx * cx + cz * cz < r * r) return false;
    }

    return true;
  }

  private damageAlly(ally: AllyEntity, rawDmg: number): void {
    if (ally.dead) return;
    const dmg = Math.max(2, Math.round(rawDmg*(ally.kind?1:1-.1*this.passives.defense)));
    ally.hp = Math.max(0, ally.hp - dmg);
    ally.hitFlashTimer = 0.14;
    if (ally.actor.hpBarGroup && ally.actor.hpBarFill) {
      ally.actor.hpBarGroup.visible = true;
      _invQuat.copy(ally.actor.root.quaternion).invert();
      ally.actor.hpBarGroup.quaternion.multiplyQuaternions(_invQuat, this.camera.quaternion);
      ally.actor.hpBarFill.scale.x = Math.max(0.01, ally.hp / Math.max(1, ally.maxHp));
    }
    const ay = this.getGroundY(ally.x, ally.z);
    this.spawnParticles(ally.x, ay + 1.0, ally.z, 0x5eead4, 5, 3.8);
    if (ally.hp <= 0) {
      ally.dead = true;
      ally.deathTimer = 0.4;
      if (ally.actor.hpBarGroup) ally.actor.hpBarGroup.visible = false;
      this.spawnParticles(ally.x, ay + 1.0, ally.z, ally.kind==='spirit'?0xafe8ff:0x14b8a6, 16, 5.5);
      if(ally.kind==='spirit'){this.magicVfx.burst(ally.x,ay+1,ally.z,0xaacbff,38,7);this.magicVfx.impact(ally.x,ay+.4,ally.z,0xe0f4ff);}
    }
  }

  private resolveAllyStrike(a:AllyEntity,target:EnemyEntity){
          const dx=target.x-a.x,dz=target.z-a.z;
          const ay = this.getGroundY(a.x, a.z);
          const ty=this.getGroundY(target.x,target.z)+1;
          const color=a.kind?familiars[a.kind].color:0x2dd4bf;
          if(a.kind==='spirit'){
            // Single short-lived arc, relative to the caster.
            const handX=a.x+.45*Math.cos(a.yaw)+.45*Math.sin(a.yaw),handZ=a.z-.45*Math.sin(a.yaw)+.45*Math.cos(a.yaw);
            const path=new THREE.CurvePath<THREE.Vector3>();
            let prev=new THREE.Vector3();
            for(let j=1;j<=8;j++){
              const u=j/8;
              const next=new THREE.Vector3((target.x-handX)*u,(ty-ay-1.55)*u+(j===8?0:.18*Math.sin(j*2.4)),(target.z-handZ)*u);
              path.add(new THREE.LineCurve3(prev,next));
              prev=next;
            }
            const mesh=new THREE.Mesh(new THREE.TubeGeometry(path,24,.046,4,false),
              new THREE.MeshBasicMaterial({color:0xc9bbff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
            mesh.position.set(handX,ay+1.55,handZ);
            this.magicVfx.impact(handX,ay+1.55,handZ,0xe0e7ff);
            const glowSamples=Math.min(32,Math.max(4,Math.ceil(path.getLength()/.24)));
            for(let j=0;j<=glowSamples;j++){
              const pt=path.getPoint(j/glowSamples);
              this.magicVfx.arcGlow(handX+pt.x,ay+1.55+pt.y,handZ+pt.z,0xc9bbff);
            }
            this.vfxGroup.add(mesh);
            this.particles.push({mesh,vx:0,vy:0,vz:0,gravity:0,life:.21,maxLife:.21});
          }
          this.spawnParticles(target.x,ty,target.z,color,5,3.8);
          const power=a.kind?1:1+.10*this.passives.offense;
          this.applyDamageToEnemy(target,a.damage*power,a.kind==='spirit'?0:.75,0,0,false);
  }

  private updateAllies(dt: number, elapsed: number): void {
    this.refreshSkeletonStats();
    const ownerMovement=this.allyOwnerLast?Math.hypot(this.playerX-this.allyOwnerLast.x,this.playerZ-this.allyOwnerLast.z):0;
    this.allyOwnerLast={x:this.playerX,z:this.playerZ};
    this.allyOwnerQuiet=ownerMovement>dt*.12?0:(this.allyOwnerQuiet??0)+dt;
    const ownerQuiet=this.allyOwnerQuiet>.7;
    const catchUpGain=4+Math.min(6,Math.max(0,ownerMovement/Math.max(.001,dt)-8)*.5);
    for (let i = this.allies.length - 1; i >= 0; i--) {
      const a = this.allies[i];
      if (a.dead) {
        a.deathTimer -= dt;
        const p = Math.max(0, a.deathTimer / 0.4);
        a.actor.root.scale.setScalar(p);
        a.actor.root.rotation.x += dt * 2.5;
        if (a.deathTimer <= 0) {
          this.levelGroup.remove(a.actor.root);
          a.visualDispose?.();
          a.actor.root.traverse(node=>{
            if(!(node instanceof THREE.Mesh))return;
            node.geometry.dispose();
            for(const m of Array.isArray(node.material)?node.material:[node.material])m.dispose();
          });
          this.allies.splice(i, 1);
        }
        continue;
      }

      if (a.actor.hpBarGroup && a.actor.hpBarGroup.visible) {
        _invQuat.copy(a.actor.root.quaternion).invert();
        a.actor.hpBarGroup.quaternion.multiplyQuaternions(_invQuat, this.camera.quaternion);
      }

      if (a.hitFlashTimer > 0) {
        a.hitFlashTimer -= dt;
        for (const m of a.actor.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissiveIntensity < 1.5) {
            mat.emissive.setHex(a.hitFlashTimer > 0 ? 0x5eead4 : 0x000000);
          }
        }
      }

      a.attackTimer = Math.max(0, a.attackTimer - dt);

      // Owner takes priority over combat for every ally, including skeletons.
      const distanceFromHero=Math.hypot(a.x-this.playerX,a.z-this.playerZ);
      a.recallRetry=Math.max(0,(a.recallRetry??0)-dt);
      if(distanceFromHero>=companionLeash.recallAt&&this.recallAlly(a))continue;
      const connected=distanceFromHero<=companionLeash.settledAt||
        this.hasLineOfSight(a.x,a.z,this.playerX,this.playerZ);
      a.returning=shouldReturnToHero(distanceFromHero,!!a.returning,connected);

      let target: EnemyEntity | null = null;
      const motionX=a.x,motionZ=a.z;
      const face=(dx:number,dz:number)=>{const target=Math.atan2(dx,dz),turn=target-a.yaw;a.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-11*dt));a.actor.root.rotation.y=a.yaw;};
      let bestDist = a.kind?10:11.5;
      if(!a.returning)for (let k = 0; k < this.enemies.length; k++) {
        const e = this.enemies[k];
        if (e.dead||Math.hypot(e.x-this.playerX,e.z-this.playerZ)>companionLeash.enemyAt) continue;
        const d = Math.hypot(e.x - a.x, e.z - a.z);
        if (d < bestDist && this.hasLineOfSight(a.x, a.z, e.x, e.z)) {
          bestDist = d;
          target = e;
        }
      }

      if(a.returning)a.meleeSwing=undefined;
      if(a.meleeSwing){
        const clock=a.meleeSwing;
        const victim=this.enemies.find(e=>e.id===clock.targetId&&!e.dead);
        if(victim)face(victim.x-a.x,victim.z-a.z);
        if(advanceMelee(clock,dt)&&victim&&Math.hypot(victim.x-a.x,victim.z-a.z)<=a.attackRange+victim.radius*.6+.5&&this.hasLineOfSight(a.x,a.z,victim.x,victim.z))this.resolveAllyStrike(a,victim);
        if(clock.elapsed>=clock.duration)a.meleeSwing=undefined;
      }else if (target) {
        a.followStall=0;a.roamGoal=null;a.catchingUp=false;
        const dx = target.x - a.x;
        const dz = target.z - a.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        face(dx,dz);

        if (dist > a.attackRange + target.radius * 0.6) {
          const nx = dx / dist;
          const nz = dz / dist;
          const prevX = a.x;
          const prevZ = a.z;
          a.x += nx * a.speed * dt;
          a.z += nz * a.speed * dt;
          for (const other of this.allies) {
            if (other === a || other.dead) continue;
            const ox = a.x - other.x;
            const oz = a.z - other.z;
            const minD = a.radius + other.radius;
            const dSq = ox * ox + oz * oz;
            if (dSq < minD * minD && dSq > 0.0001) {
              const d = Math.sqrt(dSq);
              a.x += (ox / d) * (minD - d) * 0.5;
              a.z += (oz / d) * (minD - d) * 0.5;
            }
          }
          const hitWall = this.constrainToArena(a);
          if (hitWall && Math.hypot(a.x - prevX, a.z - prevZ) < a.speed * dt * 0.25) {
            const perpSign = a.id % 2 === 0 ? 1 : -1;
            a.x += -nz * perpSign * a.speed * dt * 0.85;
            a.z += nx * perpSign * a.speed * dt * 0.85;
            this.constrainToArena(a);
          }

        } else if (a.attackTimer <= 0) {
          a.attackTimer = a.attackCooldown;
          a.meleeSwing={duration:Math.min(a.attackCooldown,.46),elapsed:0,direction:randomAttackSide(),targetId:target.id};
        }
      } else {
        // Independent, loose follow: a companion waits inside its own band,
        // catches up in a burst, then stops rather than copying the owner.
        a.catchingUp=!!a.returning||shouldCatchUp(distanceFromHero,!!a.catchingUp,a.id);
        const band=companionFollowBand(a.id);
        if(a.catchingUp||!ownerQuiet)a.roamGoal=null;
        if(!a.catchingUp&&ownerQuiet){
          a.roamTimer=(a.roamTimer??(1+a.id%5*.57))-dt;
          if(!a.roamGoal&&a.roamTimer<=0){
            a.roamTimer=2.8+(a.id%5)*.49;
            a.roamGoal=companionRoamPoint({x:this.playerX,z:this.playerZ},a,a.id,elapsed,(x,z)=>
              !this.isPointInsideWall(x,z,a.radius)&&this.hasLineOfSight(a.x,a.z,x,z)&&
              Math.abs(this.getGroundY(x,z)-this.getGroundY(a.x,a.z))<.7&&
              !this.allies.some(o=>o!==a&&!o.dead&&Math.hypot(x-o.x,z-o.z)<a.radius+o.radius+.25));
          }
        }
        const goal=a.catchingUp?{x:this.playerX,z:this.playerZ}:a.roamGoal;
        const stop=a.catchingUp?band.stop:.15;
        if(goal){
          const dx=goal.x-a.x,dz=goal.z-a.z,dist=Math.hypot(dx,dz);
          if(dist>stop+.035){
            const cap=a.catchingUp?Math.max(a.speed*1.15,this.getMoveSpeed()*1.42):.65+(a.id%4)*.09;
            const facing=Math.cos(Math.atan2(dx,dz)-a.yaw);
            const moveSpd=Math.min(cap,Math.max(.35,(dist-stop)*catchUpGain),Math.max(0,dist-stop)/Math.max(.001,dt))*(a.catchingUp?Math.max(.45,facing):Math.max(0,facing));
            const oldX=a.x,oldZ=a.z;
            face(dx,dz);
            const stepBlocked=this.moveActorSafely(a,dx/dist*moveSpd*dt,dz/dist*moveSpd*dt);
            // Do not circle through another summoned creature.
            for(const other of this.allies){
              if(other===a||other.dead)continue;
              const ox=a.x-other.x,oz=a.z-other.z,d=Math.hypot(ox,oz),minD=a.radius+other.radius;
              if(d>1e-4&&d<minD){a.x+=ox/d*(minD-d);a.z+=oz/d*(minD-d);}
            }
            const hitWall=this.constrainToArena(a)||stepBlocked;
            if(hitWall&&Math.hypot(a.x-oldX,a.z-oldZ)<moveSpd*dt*.30){
              const q=a.id%2===0?1:-1;
              a.x-=dz/dist*moveSpd*dt*.8*q;a.z+=dx/dist*moveSpd*dt*.8*q;
              this.constrainToArena(a);
            }
            const progress=dist-Math.hypot(goal.x-a.x,goal.z-a.z);
            if(a.catchingUp&&distanceFromHero>companionLeash.settledAt&&(!connected||progress<dt*.55)){
              a.followStall=(a.followStall??0)+dt;
            }else a.followStall=Math.max(0,(a.followStall??0)-dt*2);
            if((a.followStall??0)>=companionLeash.stallSeconds&&this.recallAlly(a))continue;
            if(!a.catchingUp&&facing>.75&&progress<dt*.08){a.roamGoal=null;a.roamTimer=1.5;}
          }else{a.roamGoal=null;a.followStall=0;a.catchingUp=false;a.roamTimer=2.2+(a.id%5)*.49;}
        }else a.followStall=0;
      }
      const actualMove=Math.hypot(a.x-motionX,a.z-motionZ);
      const speed=actualMove/Math.max(.001,dt);
      const quad=a.kind&&isQuadruped(a.kind)?quadrupedGait(speed,a.kind==='bear'?1.66:1.20,a.kind):undefined;
      const gait=quad??creatureGait(speed,1,!a.kind);
      if(quad)a.quadrupedStride=THREE.MathUtils.damp(a.quadrupedStride??quad.strideRatio,quad.strideRatio,10,dt);
      a.walkPhase+=gait.cycles*dt*2*Math.PI;
      a.stride=THREE.MathUtils.damp(a.stride??0,gait.travel,14,dt);
      const w=normalizedCreatureStride(a.stride).amplitude,sw=Math.sin(a.walkPhase)*w;
      const damp=(o:THREE.Object3D,value:number)=>{o.rotation.x=THREE.MathUtils.damp(o.rotation.x,value,14,dt);};
      damp(a.actor.leftLeg,sw*.58);damp(a.actor.rightLeg,-sw*.58);
      damp(a.actor.leftArm,-sw*.3);
      const swing=Math.min(1,(a.attackCooldown-a.attackTimer)/.32);
      damp(a.actor.rightArm,sw*.3-(1-swing)*1.35);
      if(!a.kind&&a.actor.leftKnee&&a.actor.rightKnee){
        damp(a.actor.leftKnee,Math.max(0,sw)*.58);
        damp(a.actor.rightKnee,Math.max(0,-sw)*.58);
      }
      a.actor.root.position.set(a.x, this.getGroundY(a.x, a.z), a.z);
      const strike=a.meleeSwing?meleeFrame(a.meleeSwing):undefined;
      if(!a.kind&&strike)animateEnemyPose(a.actor,{kind:'skeleton',phase:a.walkPhase,travel:0,time:elapsed,windup:0,impact:0,hurt:0,strike},dt);
      if(a.kind==='spirit'){
        a.effectTimer=(a.effectTimer??0)-dt;
        if(a.effectTimer<=0){
          a.effectTimer=.085;
          const ang=elapsed*5+a.id, x=a.x+.25*Math.cos(ang), z=a.z+.25*Math.sin(ang),y=a.actor.root.position.y+.26;
          this.magicVfx.arcGlow(x,y,z,0xa3bcff);
          this.magicVfx.burst(x,y,z,0x95c6ff,2,1.3);
        }
      }
      if(a.animate)a.animate(elapsed+a.id*.173,a.walkPhase,a.stride,swing,a.quadrupedStride,strike);
    }
  }

  // Short, staggered walks around the spawn. The combat AI always takes priority.
  private wander(e:EnemyEntity,dt:number,slow:number){
    const p=e.patrol;
    p.timer-=dt;
    if(p.timer<=0){
      p.walk=!p.walk;
      p.timer=p.walk?1.6+Math.random()*1.8:1+Math.random()*2.5;
      const dx=p.x-e.x,dz=p.z-e.z;
      p.heading=dx*dx+dz*dz>3.24?Math.atan2(dx,dz)+(Math.random()-.5)*.8:Math.random()*Math.PI*2;
    }
    if(!p.walk)return false;
    const turn=p.heading-e.yaw;
    e.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-5*dt));
    e.actor.root.rotation.y=e.yaw;
    if(Math.cos(turn)<.55)return false;
    const x=e.x,z=e.z,step=dt*slow*Math.min(.86,e.speed*.34);
    e.x+=Math.sin(e.yaw)*step;
    e.z+=Math.cos(e.yaw)*step;
    const blocked=this.constrainToArena(e) ||
      (!this.floor && !forestSpawnAllowed(e.x,e.z,e.radius+.4)) ||
      this.enemies.some(o=>o!==e&&!o.dead&&(o.x-e.x)**2+(o.z-e.z)**2<(o.radius+e.radius)**2);
    if(blocked){
      e.x=x;e.z=z;p.timer=0;
      return false;
    }
    return true;
  }

  private showPlagueInfection(e:EnemyEntity){
    const y=this.getGroundY(e.x,e.z);
    this.spawnRingWave(e.x,y+.15,e.z,1.3,PLAGUE_COLOR);
    this.spawnParticles(e.x,y+1,e.z,PLAGUE_COLOR,12,2.4);
  }

  private updatePlague(dt:number){
    advancePlague(this.enemies,dt,(a,b)=>this.hasLineOfSight(a.x,a.z,b.x,b.z),
      e=>this.showPlagueInfection(e), (e,damage)=>this.applyDamageToEnemy(e,damage,0,0,0,false,0,false,true));
  }

  private updateEnemies(dt: number, elapsed: number): void {
    for (let i = this.enemies.length - 1; i >= 0 && !this.isDead; i--) {
      const e = this.enemies[i];
      if (e.dead) {
        e.deathTimer -= dt;
        e.corpse?.advance(dt);
        if(!this.floor)e.actor.root.visible=Math.hypot(e.x-this.playerX,e.z-this.playerZ)<42;
        if (e.deathTimer <= 0) {
          e.visual?.dispose();
          this.levelGroup.remove(e.actor.root);
          // Free defeated monster meshes while preserving the shared dungeon textures.
          const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
          e.actor.root.traverse(part=>{
            if(!(part instanceof THREE.Mesh))return;
            geometry.add(part.geometry);
            for(const material of Array.isArray(part.material)?part.material:[part.material])materials.add(material);
          });
          geometry.forEach(g=>g.dispose());
          materials.forEach(m=>m.dispose());
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if(!e.plague&&!this.floor&&!e.isBoss&&!e.isMiniBoss&&Math.hypot(e.x-this.playerX,e.z-this.playerZ)>95&&Math.hypot(e.patrol.x-this.playerX,e.patrol.z-this.playerZ)>60){
        this.pendingForestSpawns.push({x:e.patrol.x,z:e.patrol.z,kind:e.kind,elite:e.isElite,forestHealth:e.hp/e.maxHp});
        if(e.telegraphRing){this.levelGroup.remove(e.telegraphRing);e.telegraphRing.geometry.dispose();(e.telegraphRing.material as THREE.Material).dispose();}
        e.visual?.dispose();this.levelGroup.remove(e.actor.root);
        const geometry=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
        e.actor.root.traverse(part=>{if(part instanceof THREE.Mesh){geometry.add(part.geometry);for(const mat of Array.isArray(part.material)?part.material:[part.material])materials.add(mat);}});
        geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());this.enemies.splice(i,1);continue;
      }
      if (!this.floor) {
        const far = Math.hypot(e.x-this.playerX,e.z-this.playerZ)>31;
        e.actor.root.visible=!far;
        if(far && !e.hitFlashTimer && !e.stunTimer && !e.slowTimer)continue;
      }
      // Billboard overhead HP bar strictly parallel to screen (compensating parent yaw)
      if (e.actor.hpBarGroup && e.actor.hpBarGroup.visible) {
        _invQuat.copy(e.actor.root.quaternion).invert();
        e.actor.hpBarGroup.quaternion.multiplyQuaternions(_invQuat, this.camera.quaternion);
      }

      if (e.slowTimer > 0) {
        e.slowTimer = Math.max(0, e.slowTimer - dt);
      }

      if (e.hitFlashTimer > 0) {
        e.hitFlashTimer -= dt;
        for (const m of e.actor.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissiveIntensity < 1.5) {
            mat.emissive.setHex(
              e.hitFlashTimer > 0
                ? 0xffffff
                : e.stunTimer > 0
                ? 0x5c3d00
                : e.slowTimer > 0
                ? 0x0b5275
                : 0x000000
            );
          }
        }
      } else {
        const statusEmissive =
          e.stunTimer > 0 ? 0x5c3d00 : e.slowTimer > 0 ? 0x0b5275 : 0x000000;
        for (const m of e.actor.hitMeshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat.emissiveIntensity < 1.5 && mat.emissive.getHex() !== statusEmissive) {
            mat.emissive.setHex(statusEmissive);
          }
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        e.meleeSwing=undefined;e.attackAnimTimer=0;
        e.moveBlend=THREE.MathUtils.damp(e.moveBlend,0,16,dt);
        animateEnemyPose(e.actor,{kind:e.kind,boss:e.bossArchetype,phase:e.walkPhase,travel:isQuadruped(e.kind)?e.moveBlend:normalizedCreatureStride(e.moveBlend).amplitude,time:elapsed+e.id*.37,windup:0,impact:0,hurt:.65,strideRatio:e.quadrupedStride},dt);
        e.visual?.animate(elapsed,e.walkPhase,e.moveBlend,1,.65,0,e.quadrupedStride);
        continue;
      }

      const isSlowed = e.slowTimer > 0;
      const slowMoveMul = isSlowed ? 0.25 : 1.0;
      const slowActionMul = isSlowed ? 0.35 : 1.0;

      e.attackTimer = Math.max(0, e.attackTimer - dt * slowActionMul);
      e.attackAnimTimer = Math.max(0, e.attackAnimTimer - dt * slowActionMul);
      e.alertTimer = Math.max(0, e.alertTimer - dt);

      // Target closest visible among hero and allied skeletons (increased aggro radius)
      const aggroRadius = e.isBoss ? 29 : !this.floor ? 15.6 : 23;
      const sightRadius = e.alertTimer > 0 ? aggroRadius + 9 : aggroRadius;

      let targetX = this.playerX;
      let targetZ = this.playerZ;
      let targetAlly: AllyEntity | null = null;
      let dist = Math.hypot(this.playerX - e.x, this.playerZ - e.z);
      let hasTargetLos = this.stealth<=0 &&
        dist <= sightRadius && this.hasLineOfSight(e.x, e.z, this.playerX, this.playerZ);

      for (let k = 0; k < this.allies.length; k++) {
        const al = this.allies[k];
        if (al.dead) continue;
        const ad = Math.hypot(al.x - e.x, al.z - e.z);
        if (
          ad <= sightRadius &&
          (!hasTargetLos || ad < dist + (al.kind==='bear'?3:-.6)) &&
          this.hasLineOfSight(e.x, e.z, al.x, al.z)
        ) {
          dist = ad;
          targetX = al.x;
          targetZ = al.z;
          targetAlly = al;
          hasTargetLos = true;
        }
      }

      const dx = targetX - e.x;
      const dz = targetZ - e.z;
      const sheltered = !this.floor && forestSheltered(targetX,targetZ);
      const canAggro = !sheltered && hasTargetLos && dist <= sightRadius;

      if (canAggro) {
        const desiredYaw = Math.atan2(dx, dz);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - e.yaw), Math.cos(desiredYaw - e.yaw));
        e.yaw += yawDiff * (1 - Math.exp(-11 * dt));
        e.actor.root.rotation.y = e.yaw;
      }

      const motionX=e.x,motionZ=e.z;
      const enemyGroundY = this.getGroundY(e.x, e.z);
      let isChasingMove = false;
      const species=importedMonsterSpecies(e.kind,e.bossArchetype);
      const usesBite=species==='spider'&&!e.isRanged;
      const usesSweep=!usesBite&&!e.isRanged;
      if(e.meleeSwing){
        const clock=e.meleeSwing;
        const victim=clock.targetId===undefined?undefined:this.allies.find(a=>a.id===clock.targetId&&!a.dead);
        const tx=victim?.x??this.playerX,tz=victim?.z??this.playerZ;
        const before=clock.elapsed/clock.duration;
        const contact=advanceMelee(clock,dt*slowActionMul);
        const validTarget=(clock.targetId===undefined?this.stealth<=0:!!victim)&&
          (!!this.floor||!forestSheltered(tx,tz));
        if(usesBite&&validTarget){
          const dx=tx-e.x,dz=tz-e.z,d=Math.hypot(dx,dz);
          if(d>.001&&this.hasLineOfSight(e.x,e.z,tx,tz)){
            e.yaw=Math.atan2(dx,dz);e.actor.root.rotation.y=e.yaw;
            const travel=spiderBitePose(clock.elapsed/clock.duration).travel-spiderBitePose(before).travel;
            const clearance=e.radius+(victim?.radius??.45);
            const step=Math.min(Math.max(0,d-clearance),travel*Math.min(1.35,e.attackRange*.72));
            const prevX=e.x,prevZ=e.z;
            if(step>0){
              this.moveActorSafely(e,dx/d*step,dz/d*step);
              if((!this.floor&&!forestSpawnAllowed(e.x,e.z,e.radius+.4))||
                this.enemies.some(other=>other!==e&&!other.dead&&Math.hypot(e.x-other.x,e.z-other.z)<(e.radius+other.radius)*.85)){
                e.x=prevX;e.z=prevZ;
              }
            }
          }
        }
        if(contact&&(usesBite?validTarget:(clock.targetId===undefined||victim))&&
          Math.hypot(tx-e.x,tz-e.z)<=(usesBite?e.attackRange:e.attackRange+.85)&&this.hasLineOfSight(e.x,e.z,tx,tz)){
          if(victim)this.damageAlly(victim,e.damage);else this.damagePlayer(e.damage);
        }
        if(clock.elapsed>=clock.duration)e.meleeSwing=undefined;
      }else if (e.isWindingUp) {
        e.windupTimer -= dt * slowActionMul;
        if (e.telegraphRing) {
          const mat = e.telegraphRing.material as THREE.MeshBasicMaterial;
          mat.opacity = 0.25 + 0.45 * (1 - Math.max(0, e.windupTimer) / e.windupDuration);
          e.telegraphRing.position.set(e.x, enemyGroundY + 0.05, e.z);
        }
        if (e.windupTimer <= 0) {
          e.isWindingUp = false;
          e.attackTimer = e.attackCooldown;
          e.attackAnimTimer = 0.42;
          if (e.telegraphRing) (e.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;

          const hitRadius = e.isBoss ? 4.2 : 2.9;
          this.spawnRingWave(
            e.x,
            enemyGroundY + 0.18,
            e.z,
            hitRadius,
            e.toxicTheme ? 0x22c55e : 0xef4444
          );
          this.spawnParticles(
            e.x,
            enemyGroundY + 0.8,
            e.z,
            e.toxicTheme ? 0x4ade80 : 0xf97316,
            14,
            5
          );
          const dmgVal = e.damage * (e.isBoss ? 1.45 : 1.25);
          if (Math.hypot(this.playerX - e.x, this.playerZ - e.z) <= hitRadius + 0.6) {
            this.damagePlayer(dmgVal);
          }
          for (const al of this.allies) {
            if (!al.dead && Math.hypot(al.x - e.x, al.z - e.z) <= hitRadius + 0.6) {
              this.damageAlly(al, dmgVal);
            }
          }
          if (e.isBoss) {
            for (let k = 0; k < 6; k++) {
              const a = e.yaw + (k * Math.PI * 2) / 6;
              this.spawnProjectile(
                e.x,
                enemyGroundY + 1.4,
                e.z,
                Math.sin(a) * 11.5,
                Math.cos(a) * 11.5,
                e.damage * 0.85,
                1.9,
                false,
                false,
                0xf97316,
                0,
                true
              );
            }
          }
        }
      } else if (e.isRanged && canAggro && dist <= e.attackRange && e.attackTimer <= 0) {
        // Ranged casters fire themed bolt/flask only with direct LOS
        e.attackTimer = e.attackCooldown;
        e.attackAnimTimer = 0.4;
        const dirX = dx / Math.max(0.01, dist);
        const dirZ = dz / Math.max(0.01, dist);
        this.spawnProjectile(
          e.x + dirX * 0.7,
          enemyGroundY + 1.35,
          e.z + dirZ * 0.7,
          dirX * 12.5,
          dirZ * 12.5,
          e.damage,
          1.7,
          false,
          false,
          e.projectileColor,
          0,
          true
        );
      } else if (canAggro && dist > e.attackRange * (e.isRanged ? .75 : .85)) {
        isChasingMove = true;
        const moveSpeed = e.speed * slowMoveMul;
        const stepDist = moveSpeed * dt;
        const nx = dx / Math.max(0.01, dist);
        const nz = dz / Math.max(0.01, dist);
        const prevX = e.x;
        const prevZ = e.z;
        e.x += nx * stepDist;
        e.z += nz * stepDist;

        for (const other of this.enemies) {
          if (other === e || other.dead) continue;
          const ox = e.x - other.x;
          const oz = e.z - other.z;
          const minD = e.radius + other.radius;
          const dSq = ox * ox + oz * oz;
          if (dSq < minD * minD && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            e.x += (ox / d) * (minD - d) * 0.5;
            e.z += (oz / d) * (minD - d) * 0.5;
          }
        }

        const hitWall = this.constrainToArena(e);
        // Multi-angle obstacle & wall-sliding steering so enemies glide smoothly around doorways, pillars & props
        const progressed = Math.hypot(e.x - prevX, e.z - prevZ);
        if (hitWall && progressed < stepDist * 0.45) {
          const baseBias = e.id % 2 === 0 ? 1 : -1;
          const steerAngles = [0.62, -0.62, 1.18, -1.18, 1.65, -1.65];
          let bestX = e.x;
          let bestZ = e.z;
          let bestScore = -Infinity;
          for (let s = 0; s < steerAngles.length; s++) {
            const ang = steerAngles[s] * baseBias;
            const c = Math.cos(ang);
            const sn = Math.sin(ang);
            const sx = nx * c - nz * sn;
            const sz = nx * sn + nz * c;
            const probe = { x: prevX + sx * stepDist, z: prevZ + sz * stepDist, radius: e.radius };
            this.constrainToArena(probe);
            const moved = Math.hypot(probe.x - prevX, probe.z - prevZ);
            const towardDot = (probe.x - prevX) * nx + (probe.z - prevZ) * nz;
            const score = moved * 1.4 + towardDot * 0.8;
            if (moved > stepDist * 0.3 && score > bestScore) {
              bestScore = score;
              bestX = probe.x;
              bestZ = probe.z;
            }
          }
          if (bestScore > -Infinity) {
            e.x = bestX;
            e.z = bestZ;
          }
        }
        if(!this.floor&&!e.isBoss&&!forestSpawnAllowed(e.x,e.z,e.radius+.4)){
          e.x=prevX;e.z=prevZ;isChasingMove=false;
        }
      } else if (!e.isRanged && canAggro && dist <= e.attackRange + 0.5 && e.attackTimer <= 0) {
        if (e.heavySlam) {
          e.isWindingUp = true;
          e.attackDirection=randomAttackSide();
          e.windupTimer = e.windupDuration;
        } else {
          e.attackTimer = e.attackCooldown;
          e.attackAnimTimer = 0.38;
          if(usesSweep||usesBite){
            e.attackDirection=randomAttackSide();
            const duration=Math.min(e.attackCooldown,usesBite?.52:isQuadruped(species)?.48:.42);
            e.attackAnimTimer=duration;
            e.meleeSwing={duration,elapsed:0,direction:e.attackDirection,targetId:targetAlly?.id};
          }else if(targetAlly)this.damageAlly(targetAlly,e.damage);
          else this.damagePlayer(e.damage);
        }
      }

      const roaming=!canAggro && !isChasingMove && !e.isWindingUp && !e.isBoss &&
        e.attackAnimTimer<=0 && e.alertTimer<=0 && !this.loadedCustomMap &&
        this.wander(e,dt,slowMoveMul);
      const moved=Math.hypot(e.x-motionX,e.z-motionZ);
      const speed=moved/Math.max(.001,dt),scale=e.baseScale*e.actor.root.scale.x;
      const height=scale*monsterCatalog[species].height;
      const quad=isQuadruped(species)?quadrupedGait(speed,height,species):undefined;
      const gait=quad??creatureGait(speed,scale,false,species==='golem'||species==='demon',species==='goblin',height);
      if(quad)e.quadrupedStride=THREE.MathUtils.damp(e.quadrupedStride??quad.strideRatio,quad.strideRatio,10,dt);
      e.moveBlend=THREE.MathUtils.damp(e.moveBlend,gait.travel,14,dt);
      e.walkPhase+=gait.cycles*dt*Math.PI*2;
      const windup=e.isWindingUp?1-Math.max(0,e.windupTimer)/Math.max(.05,e.windupDuration):0;
      const impact=THREE.MathUtils.clamp(e.attackAnimTimer/.38,0,1);
      const hurt=THREE.MathUtils.clamp(e.hitFlashTimer/.14,0,1);
      const strike:MeleeFrame|undefined=e.meleeSwing?meleeFrame(e.meleeSwing):
        usesSweep&&e.heavySlam&&(e.isWindingUp||e.attackAnimTimer>0)?
        {direction:e.attackDirection??1,progress:e.isWindingUp?windup*MELEE_CONTACT:MELEE_CONTACT+(1-MELEE_CONTACT)*(1-THREE.MathUtils.clamp(e.attackAnimTimer/.42,0,1))}:undefined;
      animateEnemyPose(e.actor,{kind:e.kind,boss:e.bossArchetype,phase:e.walkPhase,travel:isQuadruped(species)?e.moveBlend:normalizedCreatureStride(e.moveBlend).amplitude,time:elapsed+e.id*.37,windup,impact,hurt,strideRatio:e.quadrupedStride,strike},dt);
      e.visual?.animate(elapsed+e.id*.37,e.walkPhase,e.moveBlend,1-impact,hurt,windup,e.quadrupedStride,strike);

      e.actor.root.position.set(e.x, this.getGroundY(e.x, e.z), e.z);
    }
  }

  private damagePlayer(rawDmg: number): void {
    if (this.stealth>0 || this.invulnTimer > 0 || this.isDead || (!this.floor && forestSheltered(this.playerX,this.playerZ))) return;
    const armor = this.getTotalArmor();
    const mitigation = 100 / (100 + armor * 2.2);
    const dmg = Math.max(2, Math.round(rawDmg * mitigation));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlashTimer = 0.16;
    this.triggerShake(0.15, 0.2);
    soundEngine.playHit(false);
    this.emitFloatingText(
      this.playerX,
      this.getGroundY(this.playerX, this.playerZ) + 2.2,
      this.playerZ,
      `-${dmg}`,
      'player_hit'
    );

    if (this.hp <= 0) {
      this.setStealth(0);
      this.jumpTime=-1;this.airFlight=null;this.perchY=null;
      this.heroActor.root.position.y=this.getGroundY(this.playerX,this.playerZ);
      // Defer the world transition until combat iteration has ended.
      this.isDead = true;
    }
  }

  // Death is a return to the sanctuary, not a new character or a new run.
  // Never call restartGame here: it deliberately erases progression.
  private respawnAtCamp(elapsed:number):void {
    if(!this.isDead)return;
    if(this.floor){
      this.saveFloorVisit();
      // Leave custom dungeons as well, without leaving their collision mesh active.
      if(this.loadedCustomMap)this.clearCustomMap(false);
      this.loadFloor(0);
    }
    // A forest death keeps its existing enemies, pending respawns and dropped
    // loot. The dungeon path above preserves the floor's progress separately.
    this.projectiles=[];
    this.magicVfx.reset();
    for(const s of this.slashes){
      this.vfxGroup.remove(s.mesh);s.mesh.geometry.dispose();(s.mesh.material as THREE.Material).dispose();
    }
    this.slashes=[];
    for(const p of this.particles){
      this.vfxGroup.remove(p.mesh);
      if(p.mesh.geometry instanceof THREE.TubeGeometry)p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles=[];
    this.setStealth(0);
    this.moveInputX=this.moveInputY=this.joyInputX=this.joyInputY=0;
    this.attackHeld=this.cursorAimActive=this.strikePending=this.skillSwing=false;
    this.attackSwingTimer=this.attackCooldown=0;
    this.jumpTime=-1;this.airFlight=null;this.perchY=null;
    this.hitFlashTimer=this.shakeTimer=this.shakeIntensity=0;
    const hunter=residents.find(n=>n.id==='hunter')!;
    [this.playerX,this.playerZ]=this.findSafeSpawnPosition(hunter.x-1.6,hunter.z+1.45);
    this.playerYaw=Math.atan2(hunter.x-this.playerX,hunter.z-this.playerZ);
    this.allyOwnerLast=undefined;this.allyOwnerQuiet=0;
    this.hp=this.getMaxHp();this.mana=this.getMaxMana();
    this.invulnTimer=3;
    this.isDead=false;
    for(const a of this.allies)if(!a.dead)this.placeAlly(a);
    this.spawnStartingSkeleton();
    // Update the pose, lighting and camera before rendering at the new location.
    this.updateHeroMovement(1,elapsed);
    this.updateCamera(1);
    this.forest?.update(elapsed,this.playerX,this.playerZ,this.camera.position,.05);
    this.showBanner('Радан помог вам оправиться · Весь прогресс сохранён',4);
    this.callbacks.onRespawn?.();
    this.pushHudSnapshot();
  }

  private healFromSpell(amount:number){
    if(this.isDead||amount<=0)return;
    const healed=Math.min(amount,Math.max(0,this.getMaxHp()-this.hp));
    if(healed<=0)return;
    this.hp+=healed;
    const y=this.getGroundY(this.playerX,this.playerZ);
    this.emitFloatingText(this.playerX,y+2.1,this.playerZ,`+${Math.round(healed)}`,'heal');
    this.spawnParticles(this.playerX,y+1,this.playerZ,0x86efac,12,3);
  }

  private updateProjectiles(dt: number): void {
    this.magicVfx.beginFrame();
    for (let i = this.projectiles.length - 1; i >= 0 && !this.isDead; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.age += dt;
      const previous = {x:p.x,y:p.y,z:p.z};
      if(p.returnHeal!==undefined){
        const dx=this.playerX-p.x,dz=this.playerZ-p.z,dist=Math.hypot(dx,dz);
        if(this.isDead||p.life<=0){this.projectiles.splice(i,1);continue;}
        if(dist<=Math.max(.5,dt*26)){
          this.healFromSpell(p.returnHeal);
          this.magicVfx.impact(this.playerX,this.getGroundY(this.playerX,this.playerZ)+1.2,this.playerZ,0xff496a);
          this.projectiles.splice(i,1);continue;
        }
        p.vx=dx/dist*26;p.vz=dz/dist*26;p.x+=p.vx*dt;p.z+=p.vz*dt;
        p.y=this.getGroundY(p.x,p.z)+1.25;
        p.trailCarry=this.magicVfx.trail(previous,p,p.vx,p.vz,p.trailColor,p.trailCarry,true);
        this.magicVfx.bolt(p,p.vx,p.vz,p.trailColor,p.age,true);continue;
      }
      const ground=this.floor?0:this.getGroundY(p.x,p.z);
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if(!this.floor)p.y+=this.getGroundY(p.x,p.z)-ground;
      p.trailCarry = this.magicVfx.trail(previous,p,p.vx,p.vz,p.trailColor,p.trailCarry,p.energetic);

      const arenaHalf = this.getArenaHalf();
      let remove =
        p.life <= 0 ||
        (!this.floor&&!p.fromPlayer&&forestSheltered(p.x,p.z)) ||
        Math.abs(p.x) > arenaHalf ||
        Math.abs(p.z) > arenaHalf ||
        this.isPointInsideWall(p.x, p.z, p.radius * 0.6);

      if (!remove) {
        for (const obs of this.obstacles) {
          if (Math.hypot(p.x - obs.x, p.z - obs.z) < obs.radius + p.radius) {
            remove = true;
            break;
          }
        }
      }

      if (!remove && p.fromPlayer && p.explosionRadius) {
        let first:EnemyEntity|undefined,at=Infinity;
        for(const e of this.enemies){
          if(e.dead)continue;
          const hit=segmentCircleHit(previous.x,previous.z,p.x,p.z,e.x,e.z,e.radius+p.radius);
          if(hit!==undefined&&hit<at&&this.hasLineOfSight(previous.x,previous.z,e.x,e.z)){at=hit;first=e;}
        }
        if(first){
          p.x=THREE.MathUtils.lerp(previous.x,p.x,at);p.z=THREE.MathUtils.lerp(previous.z,p.z,at);
          const gy=this.getGroundY(p.x,p.z),radius=p.explosionRadius;
          this.spawnRingWave(p.x,gy+.15,p.z,radius,0xff7b1f);
          this.spawnParticles(p.x,gy+.8,p.z,0xff8924,36,7);
          this.spawnParticles(p.x,gy+.9,p.z,0xffdd85,24,5);
          this.magicVfx.impact(p.x,gy+.85,p.z,0xffefb0);
          this.magicVfx.burst(p.x,gy+.85,p.z,0xffa126,32,8);
          for(let j=0;j<8;j++){
            const angle=j*Math.PI/4;
            this.magicVfx.arcGlow(p.x+Math.cos(angle)*radius*.32,gy+.7,p.z+Math.sin(angle)*radius*.32,0xffc15e);
          }
          soundEngine.playSpell('slam');this.triggerShake(.23,.30);
          for(const e of this.enemies){
            if(e.dead||Math.hypot(e.x-p.x,e.z-p.z)>radius+e.radius)continue;
            if(e!==first&&!this.hasLineOfSight(p.x,p.z,e.x,e.z))continue;
            this.applyDamageToEnemy(e,p.damage,0,0);
          }
          this.damageBarrelsInRadius(p.x,p.z,radius);remove=true;
        }
      } else if (!remove && p.fromPlayer) {
        this.damageBarrelsInRadius(p.x, p.z, 0.9);
        for (const e of this.enemies) {
          if (e.dead || p.hitIds.has(e.id)) continue;
          if (segmentCircleHit(previous.x,previous.z,p.x,p.z,e.x,e.z,e.radius+p.radius)!==undefined) {
            p.hitIds.add(e.id);
            const removed=this.applyDamageToEnemy(e,p.damage,1.0,0,p.drainPct,!p.bloodDrain);
            if(p.bloodDrain&&removed>0){
              this.projectiles.push({...p,x:e.x,z:e.z,y:this.getGroundY(e.x,e.z)+1.2,
                age:0,life:5,trailCarry:0,hitIds:new Set(),bloodDrain:false,returnHeal:removed});
            }
            if(p.piercing)this.magicVfx.impact(p.x,p.y,p.z,p.trailColor);
            if (!p.piercing) {
              remove = true;
              break;
            }
          }
        }
      } else if (!remove && !p.fromPlayer) {
        if (!this.stealth && Math.hypot(p.x - this.playerX, p.z - this.playerZ) <= 0.8 + p.radius) {
          this.damagePlayer(p.damage);
          remove = true;
        } else {
          for (const al of this.allies) {
            if (!al.dead && Math.hypot(p.x - al.x, p.z - al.z) <= al.radius + p.radius) {
              this.damageAlly(al, p.damage);
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        if(p.life>0)this.magicVfx.impact(p.x,p.y,p.z,p.trailColor);
        this.projectiles.splice(i, 1);
      } else {
        this.magicVfx.bolt(p,p.vx,p.vz,p.trailColor,p.age,p.energetic,!!p.explosionRadius);
      }
    }
  }

  private updateVfx(dt: number): void {
    this.magicVfx.update(dt);
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.life -= dt;
      const ratio = Math.max(0, s.life / s.maxLife);
      s.mesh.scale.addScalar(s.expandSpeed * dt);
      s.mesh.rotation.z += s.spinSpeed * dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.85;
      if (s.life <= 0) {
        this.vfxGroup.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.slashes.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      const floorH = this.getGroundY(pt.mesh.position.x, pt.mesh.position.z);
      pt.mesh.position.y = Math.max(floorH + 0.05, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, pt.life / pt.maxLife);
      if (pt.life <= 0) {
        this.vfxGroup.remove(pt.mesh);
        if(pt.mesh.geometry instanceof THREE.TubeGeometry)pt.mesh.geometry.dispose();
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private updateDrops(dt: number, elapsed: number): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.group.children[0].rotation.y = elapsed * 2.6;
      d.group.children[0].position.y = 0.38 + Math.sin(elapsed * 4 + i) * 0.08;

      const dist = Math.hypot(d.x - this.playerX, d.z - this.playerZ);

      if (d.kind === 'gold' || d.kind === 'orb') {
        if (dist < 4.5) {
          const pull = 12 * dt;
          const dx = this.playerX - d.x;
          const dz = this.playerZ - d.z;
          const len = Math.max(0.01, dist);
          d.x += (dx / len) * pull;
          d.z += (dz / len) * pull;
          d.group.position.set(d.x, this.getGroundY(d.x, d.z), d.z);
        }
        if (dist < 1.1) {
          if (d.kind === 'gold') {
            this.gold += d.amount;
            soundEngine.playCoin();
            this.emitFloatingText(this.playerX, this.getGroundY(this.playerX,this.playerZ)+1.8, this.playerZ, `+${d.amount} з.`, 'gold');
          } else {
            const heal = Math.round(this.getMaxHp() * 0.16);
            this.hp = Math.min(this.getMaxHp(), this.hp + heal);
            if (this.potions < this.maxPotions && Math.random() < 0.35) {
              this.potions++;
            }
            soundEngine.playPotion();
            this.emitFloatingText(this.playerX, this.getGroundY(this.playerX,this.playerZ)+1.9, this.playerZ, `+${heal}`, 'heal');
          }
          this.lootGroup.remove(d.group);
          this.drops.splice(i, 1);
        }
      }
    }
  }

  private updateProps(dt: number, elapsed: number): void {
    for (let i = 0; i < this.chests.length; i++) {
      const c = this.chests[i];
      if (c.opened && c.openProgress < 1) {
        c.openProgress = Math.min(1, c.openProgress + dt * 3.2);
        c.rig.lidPivot.rotation.x = -c.openProgress * 1.55;
        (c.rig.sealRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (1 - c.openProgress));
      } else if (!c.opened) {
        const pulse = 0.45 + Math.sin(elapsed * 4 + i) * 0.16;
        (c.rig.sealRing.material as THREE.MeshBasicMaterial).opacity = c.locked ? pulse * 0.85 : pulse + 0.18;
      }
    }
    for (let i = 0; i < this.altars.length; i++) {
      const a = this.altars[i];
      if (!a.used) {
        a.rig.crystalMesh.rotation.y = elapsed * 1.4 + i;
        (a.rig.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(elapsed * 3.2 + i) * 0.12;
      }
    }
  }

  private updatePortalAndFlames(elapsed: number): void {
    const activeFlames = this.loadedCustomMap ? this.customFlameMeshes : this.flameMeshes;
    const activeSpots = this.loadedCustomMap ? this.customTorchSpots : this.torchSpots;
    for (let i = 0; i < activeFlames.length; i++) {
      const f = activeFlames[i];
      f.scale.y = 0.85 + Math.sin(elapsed * 14 + i * 2.1) * 0.24;
      f.scale.x = 0.9 + Math.cos(elapsed * 11 + i) * 0.12;
    }

    // Assign pooled PointLights to the nearest active torch spots around the hero (zero allocations)
    const poolCount = this.torchLightPool.length;
    for (let p = 0; p < poolCount; p++) {
      this.nearestTorchIndices[p] = -1;
      this.nearestTorchDists[p] = Infinity;
    }

    for (let i = 0; i < activeSpots.length; i++) {
      const sp = activeSpots[i];
      const dx = sp.x - this.playerX;
      const dz = sp.z - this.playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq > 36 * 36) continue;

      if (dSq < this.nearestTorchDists[poolCount - 1]) {
        let insertAt = poolCount - 1;
        while (insertAt > 0 && dSq < this.nearestTorchDists[insertAt - 1]) {
          this.nearestTorchDists[insertAt] = this.nearestTorchDists[insertAt - 1];
          this.nearestTorchIndices[insertAt] = this.nearestTorchIndices[insertAt - 1];
          insertAt--;
        }
        this.nearestTorchDists[insertAt] = dSq;
        this.nearestTorchIndices[insertAt] = i;
      }
    }

    for (let p = 0; p < poolCount; p++) {
      const tl = this.torchLightPool[p];
      const spotIdx = this.nearestTorchIndices[p];
      if (spotIdx < 0) {
        tl.intensity = 0;
        continue;
      }
      const sp = activeSpots[spotIdx];
      const dist = Math.sqrt(this.nearestTorchDists[p]);
      const fade = dist <= 22 ? 1 : Math.max(0, 1 - (dist - 22) / 14);
      const pulse =
        0.92 +
        Math.sin(elapsed * 9.5 + spotIdx * 1.7) * 0.06 +
        Math.cos(elapsed * 15.2 + spotIdx * 2.9) * 0.04;
      tl.position.set(sp.x, sp.y, sp.z);
      tl.color.setHex(this.floor ? 0xff853c : 0xff7822);
      tl.decay = this.floor ? 1.48 : 1.6;
      tl.distance = this.floor ? 14 : 11;
      tl.intensity = sp.baseIntensity * (this.floor ? pulse : 1) * fade;
    }
    this.lighting.updateFire(this.torchLightPool,!this.floor,this.groundForLight,elapsed);
  }

  private updateCamera(dt: number): void {
    const targetOffsetY = !this.floor && this.cameraMode === 'third_person' ? 8.3 : this.cameraMode === 'third_person' ? 9.4 : 17.5;
    const targetOffsetZ = !this.floor && this.cameraMode === 'third_person' ? 12 : this.cameraMode === 'third_person' ? 10.0 : 14.5;
    const targetFov = this.cameraMode === 'third_person' ? 52 : 40;

    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    const playerY = this.getGroundY(this.playerX, this.playerZ)+this.currentJumpHeight()*.18;
    this.cameraOrbit = dt>=.9 ? this.cameraAzimuth : THREE.MathUtils.damp(this.cameraOrbit,this.cameraAzimuth,17,dt);
    const sin=Math.sin(this.cameraOrbit), cos=Math.cos(this.cameraOrbit);
    this.cameraZoomVisual=dt>=.9?this.cameraZoom:THREE.MathUtils.damp(this.cameraZoomVisual,this.cameraZoom,7.5,dt);
    if(this.scene.fog instanceof THREE.FogExp2){
      this.scene.fog.density=this.cameraFogBase/Math.max(1,this.cameraZoomVisual);
    }
    const radius=Math.hypot(targetOffsetY-1.15,targetOffsetZ)*this.cameraZoom;
    // Allow a near-horizontal view at chest height in both camera modes.
    const baseTilt=this.cameraBaseTilt();
    this.cameraTilt=Math.max(.015-baseTilt,this.cameraTilt);
    const tilt=THREE.MathUtils.clamp(baseTilt+this.cameraTilt,.015,1.18);
    const horizontal=radius*Math.cos(tilt), vertical=radius*Math.sin(tilt);
    _v1.set(this.playerX+sin*horizontal,playerY+1.15+vertical,this.playerZ+cos*horizontal);
    // At low angles center the hero instead of looking far past them.
    const lead=(!this.floor ? 4.5 : this.cameraMode === 'third_person' ? 1.8 : 0)*this.cameraZoom*THREE.MathUtils.smoothstep(tilt,.015,.40);
    _v1.y=Math.max(_v1.y,this.getGroundY(_v1.x,_v1.z)+.45);
    _v2.set(this.playerX-sin*lead,playerY+1.15,this.playerZ-cos*lead);

    if (dt >= 0.9) {
      this.camPos.copy(_v1);
      this.camLook.copy(_v2);
    } else {
      this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v1.x, 7.5, dt);
      this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v1.y, 7.5, dt);
      this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _v1.z, 7.5, dt);
      this.camLook.x = THREE.MathUtils.damp(this.camLook.x, _v2.x, 9.5, dt);
      this.camLook.y = THREE.MathUtils.damp(this.camLook.y, _v2.y, 9.5, dt);
      this.camLook.z = THREE.MathUtils.damp(this.camLook.z, _v2.z, 9.5, dt);
    }

    _v3.copy(this.camPos);
    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
      _v3.x += (Math.random() - 0.5) * this.shakeIntensity;
      _v3.y += (Math.random() - 0.5) * this.shakeIntensity;
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    }

    // Orbit smoothing and camera shake must not move the lens underground.
    _v3.y=Math.max(_v3.y,this.getGroundY(_v3.x,_v3.z)+.45);
    this.camera.position.copy(_v3);
    this.camera.lookAt(this.camLook);
  }

  private pushHudSnapshot(): void {
    this.heroAvatar?.setWeapon(this.equipped.weapon);
    const companion=this.allies.find(a=>!a.dead&&a.kind)?.kind;
    const cls = HERO_CLASSES[this.heroClass];

    let nearbyLoot: HudSnapshot['nearbyLoot'] = null;
    let closestLootDist = 3.8;
    for (const d of this.drops) {
      if (d.kind !== 'item' || !d.item) continue;
      const dist = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (dist < closestLootDist) {
        closestLootDist = dist;
        nearbyLoot = {
          id: d.item.id,
          name: d.item.name,
          rarity: d.item.rarity,
          slot: d.item.slot,
        };
      }
    }

    let nearbyChest: HudSnapshot['nearbyChest'] = null;
    if (!nearbyLoot) {
      let bestCDist = 3.8;
      for (const c of this.chests) {
        if (c.opened) continue;
        const d = Math.hypot(c.x - this.playerX, c.z - this.playerZ);
        if (d < bestCDist) {
          bestCDist = d;
          nearbyChest = {
            id: c.id,
            name: c.locked ? 'Запечатанный сундук' : 'Сундук сокровищ',
            locked: c.locked,
          };
        }
      }
    }

    let nearbyAltar: HudSnapshot['nearbyAltar'] = null;
    if (!nearbyLoot && !nearbyChest) {
      let bestADist = 3.8;
      for (const a of this.altars) {
        if (a.used) continue;
        const d = Math.hypot(a.x - this.playerX, a.z - this.playerZ);
        if (d < bestADist) {
          bestADist = d;
          nearbyAltar = { id: a.id, name: a.name };
        }
      }
    }

    const trail = this.nearTrail();
    const nearPortal =
      !this.inCellar && this.portalOpen &&
      Math.hypot(this.portalPos.x - this.playerX, this.portalPos.z - this.playerZ) < 4.6;

    const boss = this.enemies.filter(e=>e.isBoss&&!e.isMiniBoss&&!e.dead&&(!e.tribalBoss||Math.hypot(e.x-this.playerX,e.z-this.playerZ)<90)).sort((a,b)=>Math.hypot(a.x-this.playerX,a.z-this.playerZ)-Math.hypot(b.x-this.playerX,b.z-this.playerZ))[0]??null;

    const arenaHalf = this.getArenaHalf();
    const minimap: MinimapDot[] = [];
    if (!this.floor) {
      for(const g of trails)minimap.push({x:g.x/arenaHalf,z:g.z/arenaHalf,kind:'portal'});
      minimap.push({x:camp.x/arenaHalf,z:camp.z/arenaHalf,kind:'loot'});
      if(this.bellStage===storyCompleteStage)minimap.push({x:cellar.x/arenaHalf,z:cellar.z/arenaHalf,kind:'portal'});
    }
    for (const e of this.enemies) {
      if (e.dead||(!this.floor&&!e.isBoss&&Math.hypot(e.x-this.playerX,e.z-this.playerZ)>38)) continue;
      minimap.push({
        x: e.x / arenaHalf,
        z: e.z / arenaHalf,
        kind: e.isMiniBoss ? 'miniboss' : e.isBoss ? 'boss' : e.isElite ? 'elite' : 'enemy',
      });
    }
    for (const c of this.chests) {
      if (c.opened) continue;
      minimap.push({
        x: c.x / arenaHalf,
        z: c.z / arenaHalf,
        kind: 'chest',
      });
    }
    for (const a of this.allies) {
      if (a.dead) continue;
      minimap.push({
        x: a.x / arenaHalf,
        z: a.z / arenaHalf,
        kind: 'ally',
      });
    }
    for (const d of this.drops) {
      if (d.kind === 'item') {
        minimap.push({ x: d.x / arenaHalf, z: d.z / arenaHalf, kind: 'loot' });
      }
    }
    if(this.floor&&this.entryPos)minimap.push({x:this.entryPos.x/arenaHalf,z:this.entryPos.z/arenaHalf,kind:'exit'});
    if (this.portalOpen) {
      minimap.push({
        x: this.portalPos.x / arenaHalf,
        z: this.portalPos.z / arenaHalf,
        kind: 'portal',
      });
    }

    this.callbacks.onHudUpdate({
      heroClass: this.heroClass,
      hp: Math.round(this.hp),
      maxHp: this.getMaxHp(),
      mana: Math.round(this.mana),
      maxMana: this.getMaxMana(),
      xp: Math.round(this.xp),
      xpToNext: this.xpToNext,
      level: this.level,
      gold: this.gold,
      potions: this.potions,
      maxPotions: this.maxPotions,
      statPoints: this.statPoints,
      skillPoints: this.skillPoints,
      skillLevels: { ...this.skillLevels },
      passives:{...this.passives},stealthRemaining:this.stealth,
      companionName:companion?familiars[companion].name:null,
      attributes: { ...this.attributes },
      totalDamage: this.getBasicAttackDamage(),
      totalMagicDamage: this.getTotalMagicDamage(),
      totalArmor: this.getTotalArmor(),
      critChance: this.getCritChance(),
      critDamageMult: this.getCritDamageMult(),
      stunChance: this.getWarriorStunChance(),
      aoeBonusPct: this.getMageAoeBonusPct(),
      maxSkeletons: this.getMaxSkeletons(),
      lifeSteal: this.getLifeSteal(),
      minionCount: this.allies.filter((a) => !a.dead).length,
      kills: this.kills,
      floorInfo: {
        floor: this.floor,
        zoneName: !this.floor ? (Math.abs(this.playerX-graveyard.x)<graveyard.halfWidth+1&&Math.abs(this.playerZ-graveyard.z)<graveyard.halfDepth+1?'Кладбище Рейвенвуда':
          Math.hypot(this.playerX-belfry.x,this.playerZ-belfry.z)<templeClearingRadius?'Храм':
          Math.hypot(this.playerX-village.x,this.playerZ-village.z)<villageRadius?villageName:'Мрачный лес') : this.customMapConfig
          ? this.customMapConfig.name
          : ZONE_NAMES[this.route.plans[this.floor-1]-1],
        enemiesRemaining: this.enemies.filter((e) => !e.dead).length + (!this.floor?this.pendingForestSpawns.length:0),
        totalEnemies: this.totalFloorEnemies,
        portalOpen: this.portalOpen,
        bossName: boss ? boss.name : null,
        bossHp: boss ? Math.max(0, Math.round(boss.hp)) : 0,
        bossMaxHp: boss ? boss.maxHp : 0,
      },
      cooldowns: [
        ...SKILL_KEYS.flatMap(slot=>{
          const spec=cls.skills[slot];
          return spec?[{
            id:slot,name:spec.name,manaCost:spec.mana,
            cooldown:skillCooldownSeconds(this.heroClass,slot,this.attributes.wisdom),
            remaining:this.cooldowns[slot],keyHint:slot.slice(-1),level:this.skillLevels[slot],
            maxLevel:5,unlockLevel:skillUnlockLevel(this.heroClass,slot),
            desc:slot==='skill6'?(()=>{const {min,max}=plagueDamageRange(this.level);return `15 сек. · ${min}–${max} урона/сек. без учёта брони. Заражает ближайших врагов в радиусе ${plagueRadius(this.skillLevels[slot])} м; не складывается.`;})():spec.desc,
          }]:[];
        }),
        {
          id: 'jump',
          name: cls.skills.jump.name,
          manaCost: 0,
          cooldown: cls.skills.jump.cooldown,
          remaining: this.cooldowns.jump,
          keyHint: 'Space',
          level: 1,
          maxLevel: 1,
          unlockLevel: 1,
          desc: cls.skills.jump.desc,
        },
      ],
      shieldBuffRemaining: this.warriorShieldTimer,
      rogueCritBuffRemaining:this.rogueCritTimer,
      furyBuffRemaining:this.warriorFuryTimer,
      furyDamageMultiplier:this.warriorFuryTimer>0?this.warriorFuryPower:1,
      potionCooldown: this.potionCooldown,
      nearbyLoot,
      nearbyChest,
      nearbyAltar,
      huntKills:this.huntKills,
      bellStage:this.bellStage,storyPage:this.storyPage,catacombsCleared:this.catacombsCleared,inCatacombs:this.inCatacombs,
      expedition:this.expedition,
      tribalQuests:{...this.tribalQuestProgress},
      villageQuestNpcs:(!this.floor&&this.bellStage===storyCompleteStage?this.forest?.hamlet.questResidents?.()??[]:[]),
      canTalk:!!this.nearResident(),
      forestAction: this.entryAction() ?? this.nearbyClue()?.action ?? this.cellarAction() ?? (this.floor || nearbyLoot ? null : this.nearResident()?.name ??
        (trail ? trail.title+' · '+trail.grade : null) ??
        (Math.hypot(camp.x-this.playerX,camp.z-this.playerZ)<3 ? 'Отдохнуть у костра' : null)),
      nearPortal,
      inventory: [...this.inventory],
      equipped: { ...this.equipped },
      minimap,
      minimapWalls: this.loadedCustomMap ? this.loadedCustomMap.minimapWalls : this.minimapWalls,
      playerNormPos: {
        x: this.playerX / arenaHalf,
        z: this.playerZ / arenaHalf,
        yaw: this.playerYaw,
        // SVG map uses X right / Z down. Zero heading points toward -Z.
        cameraHeading: Math.atan2(this.camLook.x-this.camPos.x,this.camPos.z-this.camLook.z),
      },
      cameraMode: this.cameraMode,
      isDead: this.isDead,
      isPaused: this.isPaused,
      bannerMessage: this.bannerMessage,
      customMapName: this.customMapConfig ? this.customMapConfig.name : null,
      envPreset: this.envPreset,
    });
  }

  public dispose(): void {
    this.heroAvatar?.dispose();
    this.enemies.forEach(e=>e.visual?.dispose());
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    const canvas = this.renderer?.domElement;
    if (canvas) {
      canvas.removeEventListener('webglcontextlost', this.handleContextLost);
      canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    }

    for(const ally of this.allies)ally.visualDispose?.();
    this.magicVfx.dispose();
    this.scene?.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) obj.dispose();
      if (obj instanceof THREE.Sprite || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (!Array.isArray(obj.material)) {obj.material.map?.dispose(); obj.material.dispose();}
      }
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });

    this.forest?.dispose();
    this.textures?.dispose();
    this.defaultEnvTexture?.dispose();
    this.customEnvTexture?.dispose();

    this.lighting?.dispose();
    this.renderer?.dispose();
  }
}
