/** Deterministic map, quest and locomotion regression test. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {camp,campSafeRadius,village,trails,forestRadius,terrainSize,cellar,cellarRoute,cellarExit,storyCompleteStage} from '../src/game/camp';
import {forestDanger,forestEncounters,forestSpawnAllowed,forestSheltered} from '../src/game/forestEncounters';
import {getFloorBlueprint} from '../src/game/dungeonLayouts';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {HERO_CLASSES} from '../src/game/types';

assert.equal(forestRadius,390);
assert.ok(terrainSize>=800);
for(const origin of [camp,village]){
  const distances=trails.map(g=>Math.hypot(g.x-origin.x,g.z-origin.z));
  assert.ok(distances[0]<distances[1]&&distances[1]<distances[2],String(distances));
}
assert.ok(Math.hypot(trails[2].x,trails[2].z)>300);
const spawns=forestEncounters();
assert.ok(spawns.length>1000);
assert.ok(spawns.every(m=>forestSpawnAllowed(m.x,m.z)));
assert.ok(campSafeRadius>=18);
assert.ok(spawns.every(m=>Math.hypot(m.x-camp.x,m.z-camp.z)>=campSafeRadius+1.5));
for(let angle=0;angle<Math.PI*2;angle+=Math.PI/8){
  for(const distance of [0,10,17.9]){
    const x=camp.x+Math.cos(angle)*distance,z=camp.z+Math.sin(angle)*distance;
    assert.ok(forestSheltered(x,z));assert.ok(!forestSpawnAllowed(x,z,.9));
  }
}
console.log('Nearest encounter to camp:',Math.min(...spawns.map(m=>Math.hypot(m.x-camp.x,m.z-camp.z))).toFixed(2));
assert.ok(spawns.some(m=>Math.hypot(m.x,m.z)>350));
assert.ok(forestDanger(-300,-100)>forestDanger(-80,-30));
console.log('Crypt distances from camp:',trails.map(g=>Math.round(Math.hypot(g.x-camp.x,g.z-camp.z))),'forest encounters:',spawns.length);

for(const plan of cellarRoute.plans){
  const bp=getFloorBlueprint(plan);
  // Sample a half-meter grid to verify the walkable paths connect start, portal,
  // and all enemy spawn positions.
  const inside=(x:number,z:number)=>bp.walkableRects.some(r=>x>=r.x1&&x<=r.x2&&z>=r.z1&&z<=r.z2)
    &&!bp.walls.some(w=>Math.abs(x-w.x)<w.w/2&&Math.abs(z-w.z)<w.d/2);
  const pos=(n:number)=>Math.round(n*2);
  const key=(x:number,z:number)=>x+','+z;
  const start=[pos(bp.playerSpawn[0]),pos(bp.playerSpawn[1])];
  const visited=new Set([key(start[0],start[1])]),queue=[start];
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i];
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=x+a,v=z+b,k=key(u,v);
      if(!visited.has(k)&&inside(u/2,v/2)){visited.add(k);queue.push([u,v]);}
    }
  }
  for(const [x,z] of [bp.portalPos,...bp.spawns.map(m=>[m.x,m.z])]){
    assert.ok(visited.has(key(pos(x),pos(z))),bp.id+' unreachable point '+x+','+z);
  }
  assert.equal(bp.spawns.filter(m=>m.boss&&!m.miniBoss).length,plan===11?0:1);
  console.log(bp.id, 'reachable grid points:',visited.size,'enemies:',bp.spawns.length);
}

const proto=DungeonEngine.prototype as any;
const mock=()=>Object.assign(Object.create(proto),{
  heroClass:'mage',isDead:false,isPaused:false,attackCooldown:0,attackSwingTimer:0,
  skillSwing:false,strikePending:false,dashTimer:0,attackHeld:false,cursorAimActive:false,
  playerX:0,playerZ:0,playerYaw:0,moveInputX:1,moveInputY:0,
  attackCombo:0,slashDirection:1,level:1,stealth:0,hitFlashTimer:0,attributes:{wisdom:10},
  mana:170,cooldowns:{skill1:0,skill2:0,skill3:0,skill4:0,dash:0},
  skillLevels:{skill1:1,skill2:1,skill3:1,skill4:1},heroActor:{root:new T.Group()},
  playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},
  motion:{update(){}},getMoveSpeed:()=>5,movementInWorld:(x:number,z:number)=>({x,z}),
  getGroundY:()=>0,constrainToArena(){},faceNearestTarget(){},
  resolveBasicStrike(){this.strikePending=false;},getEffectiveAttackDamage:()=>10,getMageAoeBonusPct:()=>0,
  summon(){},setStealth(value:number){this.stealth=value;},spawnParticles(){},pushHudSnapshot(){},showBanner(){},
});
for(const heroClass of Object.keys(HERO_CLASSES)){
  const h=mock();h.heroClass=heroClass;
  h.triggerAttack();assert.ok(h.attackSwingTimer>0);
  h.updateHeroMovement(.05,0);assert.equal(h.playerX,0);
  h.triggerDash();assert.equal(h.dashTimer,0);
  for(let i=0;i<12;i++)h.updateHeroMovement(.05,i*.05);
  assert.ok(h.playerX>0);
}
for(const [heroClass,slot] of [['mage','skill3'],['rogue','skill2'],['rogue','skill4']]){
  const h=mock();h.heroClass=heroClass;h.mana=HERO_CLASSES[heroClass as keyof typeof HERO_CLASSES].baseMana;
  const pre=h.mana;h.triggerSkill(slot);
  assert.ok(h.mana<pre);assert.ok(h.attackSwingTimer>0);assert.equal(h.skillSwing,true);
  h.updateHeroMovement(.05,0);assert.equal(h.playerX,0);
  for(let i=0;i<12;i++)h.updateHeroMovement(.05,i*.05);
  assert.ok(h.playerX>0);
}
for(const [heroClass,cls] of Object.entries(HERO_CLASSES)){
  const ratios=Object.entries(cls.skills).filter(([id])=>id.startsWith('skill')).map(([,s])=>('mana' in s?s.mana:0)/cls.baseMana);
  assert.ok(ratios.every(r=>r>=.2&&r<=.4));
  console.log(heroClass,'mana costs:',ratios.map(r=>Math.round(r*100)+'%'));
}
const h=mock();
Object.assign(h,{floor:0,route:trails[0],bellStage:storyCompleteStage,playerX:cellar.x,playerZ:cellar.z});
assert.equal(h.cellarAction(),'Спуститься в погреб');
h.bellStage=3;assert.equal(h.cellarAction(),null);h.bellStage=storyCompleteStage;
h.loadFloor=function(f:number){this.floor=f;this.portalPos=new T.Vector3(0,0,-8);};h.pickupNearestLoot();assert.equal(h.floor,1);assert.equal(h.route,cellarRoute);
h.playerX=cellarExit.x;h.playerZ=cellarExit.z;assert.equal(h.cellarAction(),'Подняться в деревню');
h.playerX=0;h.playerZ=-7;assert.equal(h.cellarAction(),'Отодвинуть шатающуюся стену');
Object.assign(h,{portalOpen:true,hp:50,getMaxHp:()=>100,getMaxMana:()=>170});
h.pickupNearestLoot();assert.equal(h.floor,2);
h.descendNextFloor();assert.equal(h.floor,3);
h.descendNextFloor();assert.equal(h.floor,0);assert.equal(h.catacombsCleared,true);
console.log('Quest flow, attack/skill stop, dash exclusion and mana checks passed.');
