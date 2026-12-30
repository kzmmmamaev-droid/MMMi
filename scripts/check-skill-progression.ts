import assert from 'node:assert/strict';
import {
  HERO_CLASSES, SKILL_KEYS, initialSkillLevels, canLearnSkill, canUseSkill,
  earnsSkillPoint, skillCooldownSeconds, type HeroClassId, type SkillKey,
} from '../src/game/types';
import { DungeonEngine } from '../src/game/DungeonEngine';
import { createStarterWeapon } from '../src/game/loot';

const classes = ['warrior','rogue','mage','necromancer'] as const;
for(const kind of classes){
  assert.equal(HERO_CLASSES[kind].isRanged,false);
  assert.ok(HERO_CLASSES[kind].attackRange<4);
  const ranks=initialSkillLevels(kind);
  for(const slot of SKILL_KEYS){
    if(!HERO_CLASSES[kind].skills[slot]){assert.equal(ranks[slot],0);continue;}
    assert.equal(ranks[slot],1);
    assert.equal(canUseSkill(kind,slot,1,ranks[slot]),true);
    assert.equal(canLearnSkill(kind,slot,1,ranks[slot],1),true);
    assert.equal(canLearnSkill(kind,slot,1,ranks[slot],0),false);
  }
}
assert.deepEqual(initialSkillLevels('mage'),{skill1:1,skill2:1,skill3:1,skill4:1,skill5:1,skill6:0});
assert.deepEqual(initialSkillLevels('necromancer'),{skill1:1,skill2:1,skill3:1,skill4:0,skill5:1,skill6:1});
assert.deepEqual([1,2,3,4,5,6,7,8,9].filter(earnsSkillPoint),[2,3,4,6,9]);

// Exercise the real combat methods without allocating a browser/WebGL scene.
function engine(kind:HeroClassId,level=1){
  const events:{projectiles:any[][],summons:any[][],cones:any[][],rings:any[][],skeletons:number}={
    projectiles:[],summons:[],cones:[],rings:[],skeletons:0
  };
  const e=Object.assign(Object.create(DungeonEngine.prototype),{
    heroClass:kind,level,skillLevels:initialSkillLevels(kind),skillPoints:5,
    mana:200,attributes:{wisdom:10,strength:10,agility:10,vitality:10},passives:{offense:0,defense:0},
    equipped:{weapon:createStarterWeapon(kind)},cooldowns:{skill1:0,skill2:0,skill3:0,skill4:0,skill5:0,jump:0},
    playerX:0,playerZ:0,playerYaw:0,attackSwingTimer:0,attackCooldown:0,jumpTime:-1,
    attackCombo:0,stealth:0,allies:[],getGroundY:()=>0,faceNearestTarget:()=>null,
    spawnProjectile:(...args:any[])=>events.projectiles.push(args),
    summon:(...args:any[])=>events.summons.push(args),
    spawnAlliedSkeleton:()=>{events.skeletons++;e.allies.push({dead:false});},
    damageEnemiesInCone:(...args:any[])=>events.cones.push(args),
    spawnRingWave:(...args:any[])=>events.rings.push(args),
    spawnParticles:()=>{},spawnSlashArc:()=>{},damageEnemiesInRadius:()=>{},
    damageBarrelsInRadius:()=>{},pushHudSnapshot:()=>{},showBanner:()=>{},triggerShake:()=>{},
  });
  return {e,events};
}
for(const [kind,slot] of [['warrior','skill4'],['rogue','skill4'],['mage','skill3']] as const){
  const {e,events}=engine(kind,1);
  assert.equal(e.skillLevels[slot],1);
  e.triggerSkill(slot);assert.equal(events.summons.length,1);assert.ok(e.mana<200);
  assert.ok(e.attackSwingTimer>0);
  e.upgradeSkill(slot);assert.equal(e.skillLevels[slot],2);assert.equal(e.skillPoints,4);
}
const warrior=engine('warrior').e;
for(const kind of ['mage','necromancer'] as const){
  const {e,events}=engine(kind);
  e.triggerAttack();e.resolveBasicStrike();
  assert.equal(events.projectiles.length,0);
  assert.equal(events.cones.length,1);
  assert.ok(events.cones[0][0]<4);
  assert.ok(e.getTotalDamage()<warrior.getTotalDamage());
  assert.equal(e.mana,200);
  e.attackSwingTimer=0;
  e.triggerSkill('skill1');
  assert.equal(e.skillLevels.skill1,1);assert.equal(events.projectiles.length,1);
  assert.equal(e.mana,170);assert.equal(e.cooldowns.skill1,kind==='mage'?.5:1);assert.ok(e.skillSwing&&e.attackSwingTimer>0);
  assert.ok(skillCooldownSeconds(kind,'skill1',20)<1);
  assert.equal(events.projectiles[0][10],kind==='necromancer'?1:0);
  e.attackSwingTimer=0;e.triggerSkill('skill4');
  assert.equal(events.rings.length,kind==='mage'?1:0); // Harvest removed only for necromancer
  assert.equal(events.projectiles.length,1);
}
const progression=engine('mage').e;
Object.assign(progression,{xp:0,xpToNext:110,skillPoints:0,statPoints:0});
progression.gainXp(110);
assert.equal(progression.level,2);assert.equal(progression.skillPoints,1);
progression.upgradeSkill('skill1');
assert.equal(progression.skillPoints,0);
progression.gainXp(progression.xpToNext);
assert.equal(progression.level,3);assert.equal(progression.skillPoints,1);
progression.gainXp(progression.xpToNext);
assert.equal(progression.level,4);assert.equal(progression.skillPoints,2);
const necro=engine('necromancer');
necro.e.spawnStartingSkeleton();necro.e.spawnStartingSkeleton();
assert.equal(necro.events.skeletons,1);
assert.equal(necro.e.getMaxSkeletons(),1);
assert.equal(necro.e.skillLevels.skill2,1);
console.log('Verified melee, mana/cooldowns, real skill learning and casting gates, level-one companions, starter skeleton and retained caster area spells.');

// Soul Stream is stronger independently of the global damage-growth rate.
// Check the actual cast for all five ranks, including mana and projectile count.
for(let rank=1;rank<=5;rank++){
  const {e,events}=engine('necromancer',12);
  e.skillLevels.skill3=rank;
  const oldRankOneDamage=e.getEffectiveAttackDamage()*1.45;
  e.triggerSkill('skill3');
  assert.equal(events.projectiles.length,5);
  for(const projectile of events.projectiles){
    assert.ok(Math.abs(projectile[5]-oldRankOneDamage*2*(1+.25*(rank-1)))<1e-8);
    assert.equal(projectile[10],1);
  }
  assert.equal(e.mana,165);
  assert.equal(e.cooldowns.skill3,6);
}
console.log('Verified Soul Stream: double first-rank damage, five linear ranks up to four times the original first rank, unchanged mana, cooldown and drain.');
