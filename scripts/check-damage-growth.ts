import assert from 'node:assert/strict';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {damageGrowth,damageRankMultiplier,damageItemMultiplier} from '../src/game/damageGrowth';
import {HERO_CLASSES,type HeroClassId} from '../src/game/types';
import {createStarterWeapon,generateLootItem} from '../src/game/loot';

for(const heroClass of Object.keys(HERO_CLASSES) as HeroClassId[]){
  const caster=HERO_CLASSES[heroClass].isRanged;
  const state={heroClass,level:1,attributes:{strength:10,agility:10,wisdom:10,vitality:10},
    equipped:{weapon:createStarterWeapon(heroClass)},passives:{offense:0,defense:0},
    skillLevels:{skill1:1,skill2:1,skill3:1,skill4:1}};
  const mock=state as unknown as DungeonEngine;
  const get=()=>caster?DungeonEngine.prototype.getTotalMagicDamage.call(mock):DungeonEngine.prototype.getTotalDamage.call(mock);
  const base=get(),weapon=state.equipped.weapon.stats;
  assert.equal(base,Math.round((caster?HERO_CLASSES[heroClass].baseDamage*.9:HERO_CLASSES[heroClass].baseDamage)+(caster?weapon.magicDamage??0:weapon.damage??0)));
  state.level=10;
  const gained=get()-base;
  assert.ok(Math.abs(gained-(9*(caster?3.6:3.5))/3)<=1,heroClass+' growth wrong');
  state.attributes={strength:19,agility:19,wisdom:19,vitality:10};
  const attrGain=get()-base-gained;
  assert.ok(Math.abs(attrGain-9*(caster?2.6:2.2)/3)<=1,heroClass+' attribute gain wrong');
  console.log(heroClass,'starting damage',base,'level 10',base+gained,'nine offensive stat points',attrGain);
  const oldRandom=Math.random;Math.random=()=>.5;
  try{
    const first=generateLootItem(1,heroClass,'common','weapon');
    const later=generateLootItem(10,heroClass,'common','weapon');
    const stat=caster?'magicDamage':'damage';
    assert.ok(Math.abs((later.stats[stat]??0)-(first.stats[stat]??0)*damageItemMultiplier(10,1))<2.0);
    assert.ok((later.stats[stat]??0)>(first.stats[stat]??0));
  }finally{Math.random=oldRandom;}
}
assert.equal(damageGrowth(30),10);
assert.equal(damageRankMultiplier(1,.22),1);
assert.ok(Math.abs(damageRankMultiplier(4,.22)-1.22)<1e-8);
assert.ok(Math.abs(damageItemMultiplier(10,1.5)-1.5-(9*.23*1.5)/3)<1e-8);
