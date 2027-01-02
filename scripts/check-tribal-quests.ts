import assert from 'node:assert/strict';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {freshTribalQuests,tribalQuests,tribalQuestIds,creditTribalQuest} from '../src/game/tribalQuests';
const progress=freshTribalQuests();
const walkers=tribalQuestIds.map((id,i)=>({...tribalQuests[id].npc,x:50+i*10,z:-75}));
const engine=Object.assign(Object.create(DungeonEngine.prototype),{
  floor:0,isPaused:false,isDead:false,bellStage:4,playerX:50,playerZ:-75,gold:0,
  tribalQuestProgress:progress,inventory:[],drops:[],pushHudSnapshot(){},
  entryAction(){return null;},nearbyClue(){return null;},cellarAction(){return null;},
  forest:{hamlet:{questResidents:()=>walkers}}
});
assert.equal(creditTribalQuest(progress,'goblin'),false,'prior kill gives no credit');
assert.equal(engine.pickupNearestLoot().id,'scribe');
assert.equal(engine.campAction('goblinKing'),'Подойдите ближе.');
assert.equal(engine.campAction('orcChief').startsWith('Задание принято'),true);
assert.equal(progress.orc,'active');
assert.equal(engine.campAction('orcChief'),'Задание ещё не выполнено.');
assert.equal(creditTribalQuest(progress,'goblin'),false);
assert.equal(creditTribalQuest(progress,'orc'),true);
assert.equal(creditTribalQuest(progress,'orc'),false);
walkers[0].x=52;engine.playerX=52;
assert.equal(engine.pickupNearestLoot().id,'scribe','interaction follows moving NPC');
assert.ok(engine.campAction('orcChief').includes(tribalQuests.orc.reward.name));
assert.equal(progress.orc,'complete');assert.equal(engine.inventory.length,1);
engine.campAction('orcChief');assert.equal(engine.inventory.length,1);
engine.playerX=60;assert.equal(engine.pickupNearestLoot().id,'carter');
engine.campAction('goblinKing');assert.equal(creditTribalQuest(progress,'goblin'),true);
engine.campAction('goblinKing');assert.equal(progress.goblin,'complete');
assert.deepEqual(engine.inventory.map((i:any)=>i.rarity),['legendary','legendary']);
assert.notEqual(engine.inventory[0],tribalQuests.goblin.reward);
engine.bellStage=0;assert.equal(engine.nearResident(),undefined);
engine.bellStage=4;engine.floor=1;assert.equal(engine.nearResident(),undefined);
console.log('Quest interactions track moving NPCs, require acceptance and matching boss, return unique legendary rewards once.');
