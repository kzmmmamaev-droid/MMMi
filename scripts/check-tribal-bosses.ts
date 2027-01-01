import assert from 'node:assert/strict';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {tribalLayouts} from '../src/game/tribalLayout';
const now=Date.now();
for(const {boss} of tribalLayouts){
  const id=boss.tribalBoss!;
  const engine=Object.assign(Object.create(DungeonEngine.prototype),{
    floor:0,tribalBossReadyAt:{[id]:now+1200000},enemies:[],playerX:boss.x,playerZ:boss.z,totalFloorEnemies:0,
    spawnEnemyFromSpec(this:any,spec:any){this.enemies.push({tribalBoss:spec.tribalBoss,dead:false});}
  });
  engine.updateTribalBosses(now+1199999);assert.equal(engine.enemies.length,0);
  engine.updateTribalBosses(now+1200000);assert.equal(engine.enemies.length,1);
  engine.updateTribalBosses(now+1200001);assert.equal(engine.enemies.length,1);
  engine.enemies[0].dead=true;engine.tribalBossReadyAt[id]=now+2400000;
  engine.updateTribalBosses(now+2399999);assert.equal(engine.enemies.length,1);
  engine.updateTribalBosses(now+2400000);assert.equal(engine.enemies.length,2);
}
console.log('Tribal bosses: independent 20-minute respawn deadlines, no duplicate living chiefs.');
