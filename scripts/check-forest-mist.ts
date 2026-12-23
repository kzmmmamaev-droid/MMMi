import assert from 'node:assert/strict';
import {mistCloud,mistVisibility,sampleMist} from '../src/game/forestMist';
const t=80,r=39,world=390;
const before=sampleMist(0,0,t,r,world);
const after=sampleMist(7,3,t,r,world);
const byKey=new Map(before.map(c=>[c.key,c]));
let overlap=0;
for(const c of after){
  const prev=byKey.get(c.key);
  if(!prev)continue;
  assert.equal(c.x,prev.x);
  assert.equal(c.z,prev.z);
  overlap++;
}
assert(overlap>=20);
const c=mistCloud(4,-3,t),next=mistCloud(4,-3,t+1);
assert(Math.hypot(next.x-c.x,next.z-c.z)<.2);
assert.equal(mistVisibility(r,r),0);
assert.equal(mistVisibility(r-12,r),1);
assert(mistVisibility(r-3,r)<mistVisibility(r-6,r));
assert(sampleMist(0,0,t,62.4,world).length<130);
console.log('Mist is world-anchored, slowly drifting, distance-faded; shared clouds:',overlap);
