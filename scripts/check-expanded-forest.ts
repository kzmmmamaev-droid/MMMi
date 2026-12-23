import assert from 'node:assert/strict';
import * as T from 'three';
import {forestRadius,previousForestRadius,tribalVillages,inTribalClearing} from '../src/game/camp';
import {forestEncounters,forestFrontier,forestSpawnAllowed} from '../src/game/forestEncounters';
import {tribalLayouts} from '../src/game/tribalLayout';
import {buildTribalSettlements} from '../src/game/tribalSettlements';
import {forestTerrain} from '../src/game/woodland';
import {ForestSpawnQueue} from '../src/game/forestSpawnQueue';
import {importedMonsterSpecies} from '../src/game/monsterAvatar';

assert.equal(forestRadius,previousForestRadius*2);
const all=forestEncounters();
assert.ok(all.length>7000&&all.every(m=>forestSpawnAllowed(m.x,m.z)));
for(let i=0;i<8;i++){
  const a=(i+.5)*Math.PI/4;
  assert.ok(all.some(m=>Math.hypot(m.x,m.z)>730&&Math.abs(Math.atan2(Math.sin(Math.atan2(m.z,m.x)-a),Math.cos(Math.atan2(m.z,m.x)-a)))<Math.PI/8));
}
assert.equal(forestFrontier(390,0),0);
assert.ok(forestFrontier(600,0)>forestFrontier(480,0));
assert.equal(forestFrontier(775,0),1);
const terrain=forestTerrain(),root=new T.Group();
const tribes=buildTribalSettlements(root,terrain.height,()=>{});
assert.equal(root.children.length,2);
assert.equal(terrain.geometries.length,400);
for(const l of tribalLayouts){
  const v=l.v;
  assert.ok(Math.hypot(v.x,v.z)>previousForestRadius+v.clearing);
  assert.ok(l.houses.length===12&&l.guards.length>=12);
  for(const g of l.guards){
    assert.ok(l.clear(g.x,g.z,1.3));
    assert.equal(importedMonsterSpecies(g.kind),v.id);
    assert.ok(Math.abs(terrain.height(g.x,g.z))<.001);
  }
  assert.equal(all.filter(m=>Math.hypot(m.x-v.x,m.z-v.z)<v.clearing).length,l.guards.length);
  assert.ok(inTribalClearing(v.x,v.z));
  const inside=(x:number,z:number)=>Math.abs(x-v.x)<=v.halfWidth+6&&Math.abs(z-v.z)<=v.halfDepth+6&&l.clear(x,z,1.1);
  // All four entrances and monster patrol starting points are reachable on a 1m grid.
  const key=(x:number,z:number)=>x+','+z;
  const visited=new Set<string>([key(v.x,v.z)]),queue:number[][]=[[v.x,v.z]];
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i];
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const u=x+a,w=z+b,k=key(u,w);
      if(!visited.has(k)&&inside(u,w)){visited.add(k);queue.push([u,w]);}
    }
  }
  for(const [x,z] of [[v.x+v.halfWidth+4,v.z],[v.x-v.halfWidth-4,v.z],[v.x,v.z+v.halfDepth+4],[v.x,v.z-v.halfDepth-4],...l.guards.map(g=>[g.x,g.z])])assert.ok(visited.has(key(x,z)),v.name+' unreachable '+key(x,z));
  tribes.update(0,v.x,v.z,0);
  assert.ok(root.children[tribalVillages.indexOf(v)].visible);
  assert.ok(root.children[tribalVillages.indexOf(v)].children.length>=4);
  console.log(v.name,l.houses.length,'houses',l.guards.length,'guards',visited.size,'reachable grid points');
}
assert.equal(tribes.walls.length,tribalLayouts.flatMap(l=>l.walls).length);
const tiles=terrain.geometries;
for(let i=0;i<19;i++){
  const a=tiles[i].attributes.position,b=tiles[i+1].attributes.position;
  for(let j=0;j<=40;j++)assert.equal(a.getY(j*41+40),b.getY(j*41));
}
const q=new ForestSpawnQueue();q.reset(all);
const near=q.takeNear(0,0,45,12);assert.equal(near.length,12);assert.equal(q.length,all.length-12);
assert.ok(near.every(m=>Math.hypot(m.x,m.z)<=45));
const next=q.takeNear(0,0,45,12);assert.ok(next.every(m=>!near.includes(m)));
q.push({...near[0],forestHealth:.4});assert.equal(q.length,all.length-near.length-next.length+1);
terrain.dispose();console.log('Expanded terrain, tribal gates, monster species, frontier scaling and spatial queue passed.');
