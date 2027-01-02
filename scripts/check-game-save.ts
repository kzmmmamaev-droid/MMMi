import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {readGameSave,writeGameSave,readSaveSlots,SAVE_SLOT_COUNT,validateSave,readSettings,writeSettings} from '../src/game/gameSave';
import {trails} from '../src/game/camp';
import {createStarterWeapon} from '../src/game/loot';

const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)}});
const proto=DungeonEngine.prototype as any;
const attrs={strength:23,agility:12,vitality:16,wisdom:17};
const gear={weapon:createStarterWeapon('warrior'),helmet:null,armor:null,greaves:null,shield:null,boots:null,belt:null,ring1:null,ring2:null,amulet:null};
const engine=Object.assign(Object.create(proto),{
 heroClass:'warrior',level:9,xp:650,xpToNext:880,gold:400,potions:2,kills:37,statPoints:4,skillPoints:2,
 attributes:attrs,skillLevels:{skill1:1,skill2:2,skill3:1,skill4:2,skill5:0},passives:{offense:1,defense:2},
 inventory:[createStarterWeapon('warrior')],equipped:gear,hp:195,mana:55,huntStart:32,bellStage:4,tribalBossReadyAt:{goblin:Date.now()+1200000},tribalQuestProgress:{orc:'active',goblin:'return'},catacombsCleared:true,
 cellarWallRevealed:true,expedition:'return',route:trails[0],floor:2,playerX:2,playerZ:5,playerYaw:1,
 floorVisits:new Map(),enemies:[{floorSpawnIndex:4,dead:false,hp:12},{floorSpawnIndex:6,dead:true,hp:0}],
 totalFloorEnemies:4,portalOpen:false,chests:[{id:2,opened:true,locked:false}],altars:[{id:3,used:true}],barrels:[{destroyed:true}],
 drops:[{id:'coin',kind:'gold',amount:3,x:1,z:2,age:1,group:new T.Group()}],allies:[{kind:'bear',dead:false,hp:55}],
 cooldowns:{skill1:1,skill2:0,skill3:0,skill4:6,skill5:0,jump:0},potionCooldown:.3,
 warriorShieldTimer:12,warriorFuryTimer:50,warriorFuryPower:2,rogueCritTimer:0,stealth:0,
 cameraMode:'third_person',cameraAzimuth:.3,cameraTilt:-.2,cameraZoom:1.2
});
const data=engine.createGameSave();
assert(validateSave(data));assert.equal(data.floorVisits.length,1);assert.deepEqual(data.floorVisits[0][1].enemies,[[4,12]]);
assert.deepEqual(data.floorVisits[0][1].chests,[[2,{opened:true,locked:false}]]);
assert(!('group' in data.floorVisits[0][1].drops[0]));
writeGameSave(data);const saved=readGameSave()!;assert.deepEqual(saved,data);assert.notEqual(saved.inventory,engine.inventory);
const restored=Object.assign(Object.create(proto),{
 heroClass:'warrior',allies:[],camera:{position:new T.Vector3()},
 getMaxHp:()=>500,getMaxMana:()=>200,loadFloor(this:any,n:number){this.floor=n;assert.equal(this.level,9);assert.equal(this.floorVisits.get(trails[0].title+':2').enemies.get(4),12);},
 findSafeSpawnPosition:(x:number,z:number)=>[x,z],summon(this:any,kind:string,rank:number){assert.equal(kind,'bear');assert.equal(rank,2);this.allies.push({kind,maxHp:300,hp:300});},
 updateHeroMovement(){},updateCamera(){},showBanner(){}
});
restored.restoreGame(structuredClone(saved));assert.equal(restored.floor,2);assert.equal(restored.level,9);assert.equal(restored.hp,195);assert.equal(restored.mana,55);assert.equal(restored.gold,400);assert.equal(restored.bellStage,4);assert.equal(restored.allies[0].hp,55);assert.equal(restored.playerZ,5);assert.equal(restored.cooldowns.skill4,6);assert.equal(restored.warriorFuryTimer,50);assert.equal(restored.warriorFuryPower,2);
assert.deepEqual(restored.tribalBossReadyAt,saved.tribalBossReadyAt);
assert.deepEqual(restored.tribalQuestProgress,saved.tribalQuests);
assert(!validateSave({...saved,tribalQuests:{orc:'invalid',goblin:'active'}}));
assert(validateSave({...saved,bellStage:-1}));assert(!validateSave({...saved,tribalBossReadyAt:{goblin:-1}}));
const {tribalBossReadyAt:unused,tribalQuests:unused2,...legacySave}=saved;assert(validateSave(legacySave));
restored.restoreGame(structuredClone(legacySave));assert.deepEqual(restored.tribalQuestProgress,{orc:'available',goblin:'available'});
assert(!validateSave({...saved,heroClass:'invalid'}));assert(!validateSave({...saved,floor:99}));
writeSettings({muted:true,cameraMode:'isometric'});assert.deepEqual(readSettings(),{muted:true,cameraMode:'isometric'});
console.log('Save roundtrip: character, loot, equipment, quest state, dungeon progress, companion, cooldowns and position restored.');
assert.equal(readSaveSlots().length,SAVE_SLOT_COUNT);
assert.deepEqual(readSaveSlots(),[data,null,null,null,null]);
writeGameSave({...data,gold:700},2);
assert.equal(readGameSave(2)?.gold,700);
assert.deepEqual(readGameSave(0),data);
writeGameSave({...data,gold:800},2);
assert.equal(readSaveSlots()[2]?.gold,800);
assert.equal(readGameSave(5),null);
assert.throws(()=>writeGameSave(data,-1));
console.log('Five independent save slots, legacy save retained, slot overwrite verified.');
assert.equal(restored.skillLevels.skill6,0);
restored.heroClass='necromancer';restored.allies=[];
const oldNecro={...saved,heroClass:'necromancer',allies:[]};
assert(validateSave(oldNecro));restored.restoreGame(structuredClone(oldNecro));
assert.equal(restored.skillLevels.skill6,1);
assert.equal(restored.skillLevels.skill4,0);assert.equal(restored.cooldowns.skill4,0);assert.equal(restored.skillPoints,saved.skillPoints+saved.skillLevels.skill4-1);
assert.equal(restored.cooldowns.skill6,0);
const upgradedNecro={...oldNecro,skillLevels:{...saved.skillLevels,skill6:4},cooldowns:{...saved.cooldowns,skill6:8}};
assert(validateSave(upgradedNecro));restored.restoreGame(structuredClone(upgradedNecro));
assert.equal(restored.skillLevels.skill6,4);assert.equal(restored.cooldowns.skill6,8);
console.log('Legacy necromancer gets Plague at rank one; upgraded Plague and cooldown survive loading.');

const migrated={...upgradedNecro,skillLevels:{...upgradedNecro.skillLevels,skill4:0},skillPoints:restored.skillPoints};
restored.restoreGame(structuredClone(migrated));
assert.equal(restored.skillPoints,migrated.skillPoints);
console.log('Removed Harvest ranks refunded only once.');
