import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {mountElementalAvatar} from '../src/game/elementalAvatar';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {initialSkillLevels,type HeroClassId} from '../src/game/types';
import {warriorFuryMultiplier,segmentCircleHit,WARRIOR_FURY_SECONDS} from '../src/game/classSkillEffects';
import type {ArticulatedActor} from '../src/game/models';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const native=globalThis.fetch;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/'))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();root.add(bodyGroup);bodyGroup.add(dummy);
const actor:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
const visual=mountElementalAvatar(actor);assert.equal(await visual.ready,true);assert.equal(bodyGroup.visible,false);
const mesh=actor.hitMeshes[0],p=mesh.geometry.getAttribute('position');const initial=Float32Array.from(p.array);
visual.animate(.7,1,.5);assert.ok(p.array.some((value,i)=>Math.abs(value-initial[i])>.02));assert.ok(p.array.every(Number.isFinite));
root.updateMatrixWorld(true);assert.ok(new T.Box3().setFromObject(root).getSize(new T.Vector3()).y>1.9);visual.dispose();
const make=(heroClass:HeroClassId)=>{
  const calls:any[][]=[],hits:number[]=[];
  const e=Object.assign(Object.create(DungeonEngine.prototype),{heroClass,level:4,skillLevels:{skill1:1,skill2:1,skill3:1,skill4:1,skill5:1},mana:500,attributes:{wisdom:10,strength:10,agility:10},passives:{offense:0,defense:0},equipped:{},cooldowns:{skill1:0,skill2:0,skill3:0,skill4:0,skill5:0},playerX:0,playerZ:0,playerYaw:0,jumpTime:-1,attackSwingTimer:0,stealth:0,projectiles:[],obstacles:[],floor:1,
    getGroundY:()=>0,getArenaHalf:()=>100,isPointInsideWall:()=>false,hasLineOfSight:()=>true,faceNearestTarget:()=>null,
    spawnRingWave:()=>{},spawnParticles:()=>{},damageBarrelsInRadius:()=>{},showBanner:()=>{},pushHudSnapshot:()=>{},triggerShake:()=>{},
    damageEnemiesInRadius:(...a:any[])=>calls.push(a),applyDamageToEnemy:(target:any)=>hits.push(target.id),
    magicVfx:{beginFrame(){},trail(){return 0;},bolt(){},impact(){},burst(){},arcGlow(){}}});
  return {e,calls,hits};
};
const mage=make('mage');mage.e.triggerSkill('skill2');
assert.equal(mage.e.projectiles.length,1);const fire=mage.e.projectiles[0];assert.ok(fire.explosionRadius>=3.4&&fire.damage>mage.e.getEffectiveAttackDamage()*3);
mage.e.enemies=[{id:1,x:0,z:3,radius:.4},{id:2,x:2,z:3,radius:.4},{id:3,x:0,z:20,radius:.4}];
mage.e.updateProjectiles(.2);assert.equal(mage.e.projectiles.length,0);assert.deepEqual(mage.hits,[1,2]);
const rogue=make('rogue');rogue.e.triggerSkill('skill1');assert.equal(rogue.calls[0][5],1);assert.equal(rogue.calls[0][8],true);
const warrior=make('warrior').e;const base=warrior.getTotalDamage();
for(let rank=1;rank<=5;rank++){
  warrior.skillLevels.skill3=rank;warrior.cooldowns.skill3=0;warrior.attackSwingTimer=0;warrior.triggerSkill('skill3');
  assert.equal(warrior.warriorFuryTimer,WARRIOR_FURY_SECONDS);assert.equal(warrior.getBasicAttackDamage(),Math.round(base*warriorFuryMultiplier(rank)));assert.equal(warrior.getTotalDamage(),base);
}
warrior.warriorFuryTimer=0;assert.equal(warrior.getBasicAttackDamage(),base);
assert.equal(segmentCircleHit(0,0,10,0,5,0,1),.4);
console.log('Verified elemental asset and deformation, one fireball AOE hit per enemy, rogue stun and five warrior fury ranks.');
const precision=make('rogue').e;
const priorChance=precision.getCritChance(),priorMult=precision.getCritDamageMult();
precision.triggerSkill('skill5');assert.equal(precision.rogueCritTimer,300);
assert.equal(precision.getCritChance(),Math.min(100,priorChance+30));
assert.equal(precision.getCritDamageMult(),priorMult*3);
precision.rogueCritTimer=0;assert.equal(precision.getCritDamageMult(),priorMult);
const healer=make('mage').e;
healer.attributes.vitality=10;healer.hp=1;healer.emitFloatingText=()=>{};
healer.triggerSkill('skill5');assert.equal(healer.hp,1+Math.round(healer.getMaxHp()*.25));
assert.equal(mage.e.cooldowns.skill2,1);
const blood=make('necromancer').e;
blood.attributes.vitality=10;blood.hp=50;blood.emitFloatingText=()=>{};
blood.enemies=[{id:1,x:0,z:3,radius:.4,hp:17}];
blood.applyDamageToEnemy=()=>17;
blood.triggerSkill('skill5');assert.equal(blood.projectiles[0].bloodDrain,true);
blood.updateProjectiles(.1);assert.equal(blood.projectiles.length,1);
assert.equal(blood.projectiles[0].returnHeal,17);assert.equal(blood.hp,50);
blood.updateProjectiles(.2);assert.equal(blood.hp,67);assert.equal(blood.projectiles.length,0);
const {heroLevelDamage,monsterArmor,armoredDamage}=await import('../src/game/classSkillEffects');
assert.equal(heroLevelDamage(1),0);assert.ok(heroLevelDamage(15)>120);
const weak=monsterArmor(40,0,0,0,false,false),strong=monsterArmor(180,1,1,0,true,false);
assert.ok(weak<10&&strong>250);
assert.ok(armoredDamage(100,strong)<30);assert.ok(armoredDamage(100,weak)>90);
const necro=make('necromancer').e;
const oldStats=necro.skeletonStats();necro.skillLevels.skill2=5;
const newStats=necro.skeletonStats();assert.ok(newStats.damage>oldStats.damage*2);assert.ok(newStats.maxHp>oldStats.maxHp*2);
console.log('Verified new crit buff, healing, returning blood missile, armor spread, level damage and stronger skeleton upgrades.');
