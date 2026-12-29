import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {forestSheltered} from '../src/game/forestEncounters';
import {residents} from '../src/game/camp';

const proto=DungeonEngine.prototype as any;
const hunter=residents.find(n=>n.id==='hunter')!;
for(const floor of [0,2]){
  const calls:string[]=[];
  const inventory=[{id:'rare-sword'}],equipped={weapon:{id:'sword'}},attributes={strength:20};
  const floorVisits=new Map([['old-floor',{enemies:3}]]);
  const ally={id:1,dead:false},deadAlly={id:2,dead:true};
  const drops=[{id:'loot'}],enemies=[{id:7,hp:3}];
  const e=Object.assign(Object.create(proto),{
    isDead:true,floor,level:12,xp:470,xpToNext:930,gold:127,inventory,equipped,attributes,
    skillLevels:{skill1:3},skillPoints:4,statPoints:7,passives:{offense:2},potions:2,kills:50,
    huntStart:11,bellStage:4,catacombsCleared:true,cellarWallRevealed:true,expedition:'return',floorVisits,
    hp:0,mana:9,stealth:0,playerX:400,playerZ:400,projectiles:[{}],slashes:[],particles:[],allies:[ally,deadAlly],drops,enemies,
    attackHeld:true,moveInputX:1,moveInputY:1,jumpTime:2,strikePending:true,attackSwingTimer:.4,
    cooldowns:{skill1:1},
    camera:{position:new T.Vector3()},
    forest:{update:()=>calls.push('forest')},
    magicVfx:{reset:()=>calls.push('magic reset')},
    saveFloorVisit(){calls.push('save');this.floorVisits.set('current-floor',{enemies:1});},
    loadFloor(n:number){calls.push('load '+n);this.floor=n;this.enemies=[];this.drops=[];},
    restartGame(){assert.fail('death called restartGame');},
    setStealth(n:number){this.stealth=n;},
    findSafeSpawnPosition(x:number,z:number){return [x,z];},
    getMaxHp:()=>500,getMaxMana:()=>250,
    placeAlly(a:any){assert.equal(a,ally);calls.push('ally');},
    spawnStartingSkeleton:()=>calls.push('skeleton'),
    updateHeroMovement:()=>calls.push('pose'),updateCamera:()=>calls.push('camera'),
    showBanner:()=>calls.push('banner'),
    callbacks:{onRespawn:()=>calls.push('respawn')},
    pushHudSnapshot(){assert.equal(this.isDead,false);calls.push('hud');}
  });
  proto.respawnAtCamp.call(e,100);
  assert.equal(e.floor,0);assert.equal(e.hp,500);assert.equal(e.mana,250);assert.equal(e.isDead,false);
  assert.equal(e.invulnTimer,3);assert.equal(e.attackHeld,false);assert.equal(e.jumpTime,-1);
  assert.equal(e.projectiles.length,0);assert.equal(e.moveInputX,0);assert.equal(e.moveInputY,0);
  assert(e.level===12&&e.xp===470&&e.xpToNext===930&&e.gold===127&&e.kills===50&&e.potions===2);
  assert.equal(e.inventory,inventory);assert.equal(e.equipped,equipped);assert.equal(e.attributes,attributes);
  assert.equal(e.skillLevels.skill1,3);assert.equal(e.skillPoints,4);assert.equal(e.statPoints,7);
  assert.equal(e.bellStage,4);assert.equal(e.huntStart,11);assert.equal(e.expedition,'return');
  assert(e.catacombsCleared&&e.cellarWallRevealed&&e.floorVisits===floorVisits);
  assert(Math.hypot(e.playerX-hunter.x,e.playerZ-hunter.z)<3);
  assert(forestSheltered(e.playerX,e.playerZ));assert.equal(e.cooldowns.skill1,1);
  if(floor)assert.deepEqual(calls.slice(0,2),['save','load 0']);
  else {assert(!calls.includes('save'));assert(!calls.includes('load 0'));assert.equal(e.drops,drops);assert.equal(e.enemies,enemies);}
  assert.deepEqual(calls.slice(-2),['respawn','hud']);
  const before=calls.length;proto.respawnAtCamp.call(e,100);assert.equal(calls.length,before);
  console.log(floor?'Dungeon death: floor saved, character returns to hunter':'Forest death: world and character progress preserved');
}
