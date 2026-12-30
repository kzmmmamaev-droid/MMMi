import assert from 'node:assert/strict';
import {advancePlague,startPlague,plagueDamage,plagueDamageRange,plagueRadius,type PlagueTarget} from '../src/game/plague';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {initialSkillLevels,HERO_CLASSES} from '../src/game/types';
import * as T from 'three';
const make=(id:number,x:number,hp=10000):PlagueTarget=>({id,x,z:0,dead:false,hp});
const a=make(1,0),b=make(2,3.8),c=make(3,7.6),wall=make(4,-2),far=make(5,30);
const enemies=[a,b,c,wall,far];
const ticks=new Map<number,number>(),infected:number[]=[];
const tick=(e:PlagueTarget,d:number)=>{assert(d>=30&&d<=40);ticks.set(e.id,(ticks.get(e.id)??0)+1);e.hp-=d;};
const step=(dt:number)=>advancePlague(enemies,dt,(_,e)=>e!==wall,e=>infected.push(e.id),tick,()=>.5);
assert(startPlague(a,1));assert(!startPlague(a,5));step(.5);assert(!b.plague);
step(.5);assert(b.plague);assert.equal((b as PlagueTarget).plague?.remaining,15);assert(!c.plague);assert.equal(ticks.get(a.id),1);assert(!ticks.has(b.id));
step(1);assert(c.plague);assert.equal(ticks.get(b.id),1);
for(let i=0;i<150;i++)step(.1);
for(const e of [a,b,c]){assert.equal(ticks.get(e.id),15);assert.equal(e.hp,10000-15*35);assert(!e.plague);}
assert.deepEqual(infected,[2,3]);assert(!ticks.has(wall.id)&&!ticks.has(far.id));
assert.equal(plagueDamage(()=>0),30);assert.equal(plagueDamage(()=>.999),40);assert.equal(plagueRadius(5),6);
const weak=make(10,0,20),neighbour=make(11,2);startPlague(weak,1);
advancePlague([weak,neighbour],1,()=>true,()=>{},(e,d)=>{e.hp-=d;if(e.hp<=0)e.dead=true;});
assert(weak.dead&&neighbour.plague);assert(!weak.plague);
assert.equal(initialSkillLevels('necromancer').skill6,1);
assert.equal(initialSkillLevels('mage').skill6,0);
const e:any=Object.assign(Object.create(DungeonEngine.prototype),{
 heroClass:'necromancer',level:1,skillLevels:initialSkillLevels('necromancer'),mana:160,
 attributes:{wisdom:10},cooldowns:{skill6:0},attackSwingTimer:0,jumpTime:-1,
 playerX:0,playerZ:0,playerYaw:0,enemies:[make(15,4)],hasLineOfSight:()=>true,
 getEffectiveAttackDamage:()=>18,getGroundY:()=>0,spawnParticles(){},spawnRingWave(){},pushHudSnapshot(){},showBanner(){},
 getCritChance:()=>100,getCritDamageMult:()=>10,emitFloatingText(){},camera:{quaternion:new T.Quaternion()},
});
e.enemies[0].actor={}; e.enemies[0].armor=10000;
e.triggerSkill('skill6');
assert(e.enemies[0].plague);assert.equal(e.mana,160-HERO_CLASSES.necromancer.skills.skill6!.mana);assert.equal(e.cooldowns.skill6,12);assert(e.attackSwingTimer>0);
const old=e.enemies[0].hp;e.updatePlague(1);assert(old-e.enemies[0].hp>=30&&old-e.enemies[0].hp<=40);
e.cooldowns.skill6=0;e.attackSwingTimer=0;const mana=e.mana;e.triggerSkill('skill6');assert.equal(e.mana,mana);
console.log('Plague: 15 ticks, 30–40 damage, armor and critical immunity, spreading and chaining, line of sight, no stacking, cast cost and cooldown.');

assert.deepEqual(plagueDamageRange(1),{min:30,max:40});
assert.deepEqual(plagueDamageRange(10),{min:93,max:124});
assert.deepEqual(plagueDamageRange(20),{min:208,max:277});
const highA=make(21,0),highB=make(22,3);
assert(startPlague(highA,1,20));
const highHits:number[]=[];
advancePlague([highA,highB],1,()=>true,()=>{},(_,d)=>highHits.push(d),()=>0);
advancePlague([highA,highB],1,()=>true,()=>{},(_,d)=>highHits.push(d),()=>.999);
assert.deepEqual(highHits,[208,277,277]);
assert.equal(HERO_CLASSES.necromancer.skills.skill4,undefined);
assert.equal(initialSkillLevels('necromancer').skill4,0);
console.log('Level scaling inherited by contagious enemies; Harvest removed.');
