import type {CameraMode,EquippedGear,HeroAttributes,HeroClassId,HudSnapshot,LootItem,PassiveKey,SkillLevels} from './types';
import type {TribalQuestProgress} from './tribalQuests';
import type {Companion} from './companions';
import {cellarRoute,forestRadius,trails} from './camp';

export type SavedDrop={id:string;kind:'gold'|'orb'|'item';x:number;z:number;amount:number;item?:LootItem;age:number};
export type SavedFloor={enemies:[number,number][];total:number;portalOpen:boolean;chests:[number,{opened:boolean;locked:boolean}][];altars:number[];barrels:number[];drops:SavedDrop[]};
export type GameSave={
  version:1;savedAt:number;heroClass:HeroClassId;
  level:number;xp:number;xpToNext:number;gold:number;potions:number;kills:number;
  statPoints:number;skillPoints:number;attributes:HeroAttributes;skillLevels:Omit<SkillLevels,'skill6'>&Partial<Pick<SkillLevels,'skill6'>>;passives:Record<PassiveKey,number>;
  inventory:LootItem[];equipped:EquippedGear;hp:number;mana:number;
  huntStart:number|null;bellStage:number;tribalQuests?:TribalQuestProgress;tribalBossReadyAt?:Partial<Record<"goblin"|"orc",number>>;catacombsCleared:boolean;cellarWallRevealed:boolean;expedition:HudSnapshot['expedition'];
  routeTitle:string;floor:number;x:number;z:number;yaw:number;floorVisits:[string,SavedFloor][];
  forestDrops:SavedDrop[];allies:{kind:Companion|'skeleton';hp:number}[];
  cooldowns:Record<Exclude<keyof SkillLevels,'skill6'>|'jump',number>&{skill6?:number};potionCooldown:number;
  cameraMode:CameraMode;cameraAzimuth:number;cameraTilt:number;cameraZoom:number;
  buffs:{shield:number;fury:number;furyPower:number;crit:number;stealth:number};
};
const KEY='dark-limit.save.v1';
export const SAVE_SLOT_COUNT=5;
function slotKey(slot:number){
  if(!Number.isInteger(slot)||slot<0||slot>=SAVE_SLOT_COUNT)throw Error('Некорректный слот');
  // Slot 1 is the previous single-slot format: old saves remain available.
  return slot===0?KEY:KEY+'.'+(slot+1);
}
export const SAVE_CLASS_NAMES={warrior:'Воин',rogue:'Вор',mage:'Маг',necromancer:'Некромант'} as const;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const object=(v:unknown):v is Record<string,any>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const numberFields=(v:any,fields:string[])=>object(v)&&fields.every(k=>finite(v[k]));
function validItem(v:any){return object(v)&&typeof v.id==='string'&&typeof v.name==='string'&&typeof v.slot==='string'&&object(v.stats)&&finite(v.value)&&finite(v.level);}
export function validateSave(value:unknown):value is GameSave{
  if(!object(value)||value.version!==1||!Object.hasOwn(SAVE_CLASS_NAMES,value.heroClass))return false;
  const s=value;
  if(!numberFields(s,['savedAt','level','xp','xpToNext','gold','potions','kills','statPoints','skillPoints','hp','mana','bellStage','floor','x','z','yaw','cameraAzimuth','cameraTilt','cameraZoom','potionCooldown']))return false;
  if(s.tribalBossReadyAt!==undefined&&(!object(s.tribalBossReadyAt)||Object.entries(s.tribalBossReadyAt).some(([k,v])=>!['goblin','orc'].includes(k)||!finite(v)||v<0)))return false;
  if(s.tribalQuests!==undefined&&(!object(s.tribalQuests)||Object.keys(s.tribalQuests).length!==2||!['orc','goblin'].every(id=>['available','active','return','complete'].includes(s.tribalQuests[id]))))return false;
  const route=[...trails,cellarRoute].find(r=>r.title===s.routeTitle);
  if(!route||!Number.isInteger(s.floor)||s.floor<0||s.floor>route.plans.length||Math.abs(s.x)>forestRadius||Math.abs(s.z)>forestRadius||s.hp<=0||s.level<1||s.xpToNext<=0||s.bellStage< -1||s.bellStage>4)return false;
  if(!numberFields(s.attributes,['strength','agility','vitality','wisdom'])||!numberFields(s.skillLevels,['skill1','skill2','skill3','skill4','skill5'])||!numberFields(s.passives,['offense','defense'])||!numberFields(s.cooldowns,['skill1','skill2','skill3','skill4','skill5','jump']))return false;
  if((s.skillLevels.skill6!==undefined&&(!Number.isInteger(s.skillLevels.skill6)||s.skillLevels.skill6<0||s.skillLevels.skill6>5))||(s.cooldowns.skill6!==undefined&&(!finite(s.cooldowns.skill6)||s.cooldowns.skill6<0)))return false;
  if(!numberFields(s.buffs,['shield','fury','furyPower','crit','stealth']))return false;
  if(!Array.isArray(s.inventory)||!s.inventory.every(validItem)||!object(s.equipped)||!Object.values(s.equipped).every(i=>i===null||validItem(i)))return false;
  if(!Array.isArray(s.floorVisits)||!s.floorVisits.every((e:any)=>Array.isArray(e)&&typeof e[0]==='string'&&object(e[1])&&['enemies','chests','altars','barrels','drops'].every(k=>Array.isArray(e[1][k]))))return false;
  return Array.isArray(s.forestDrops)&&Array.isArray(s.allies)&&s.allies.every((a:any)=>object(a)&&['skeleton','wolf','bear','spirit'].includes(a.kind)&&finite(a.hp)&&a.hp>0)&&['third_person','isometric'].includes(s.cameraMode);
}
export function readGameSave(slot=0):GameSave|null{
  try{const raw=localStorage.getItem(slotKey(slot));if(!raw)return null;const parsed:unknown=JSON.parse(raw);return validateSave(parsed)?parsed:null;}catch{return null;}
}
export function readSaveSlots(){return Array.from({length:SAVE_SLOT_COUNT},(_,i)=>readGameSave(i));}
export function writeGameSave(save:GameSave,slot=0){
  if(!validateSave(save))throw Error('Некорректное сохранение');
  localStorage.setItem(slotKey(slot),JSON.stringify(save));
}
export type GameSettings={muted:boolean;cameraMode:CameraMode};
const SETTINGS='dark-limit.settings.v1';
export function readSettings():GameSettings{
  try{const s=JSON.parse(localStorage.getItem(SETTINGS)??'null');if(s&&typeof s.muted==='boolean'&&['third_person','isometric'].includes(s.cameraMode))return s;}catch{}
  return {muted:false,cameraMode:'third_person'};
}
export function writeSettings(settings:GameSettings){try{localStorage.setItem(SETTINGS,JSON.stringify(settings));}catch{}}
