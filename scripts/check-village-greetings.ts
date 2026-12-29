import assert from 'node:assert/strict';
import {VillageGreeting,VillageGreetings,createVillagePatrols,patrolPointClear,patrolPosition} from '../src/game/villagePatrols';

const shared=new VillageGreetings([]);
const a=new VillageGreeting(shared,0),b=new VillageGreeting(shared,0);
let x=0,z=0,yaw=0,stopped=0,closest=Infinity,sawApproach=false,returned=false;
for(let frame=0;frame<180;frame++){
  const out=a.update(.1,x,z,yaw,0,3.2,1.1);
  if(out){
    x=out.x;z=out.z;yaw=out.yaw;
    closest=Math.min(closest,Math.hypot(x,z-3.2));
    if(z>.3)sawApproach=true;
    if(sawApproach&&z>1.3&&out.moved===0)stopped+=.1;
    // The second villager must not start a competing visit.
    if(Math.hypot(x,z)>.03){b.cancel();assert.equal(b.update(.1,2,1,0,0,3.2,1),undefined);}
  }else if(sawApproach&&Math.hypot(x,z)<.03){returned=true;break;}
}
assert.ok(sawApproach&&returned&&stopped>=2&&closest>=1.25&&closest<1.6);
assert.equal(a.update(.1,x,z,yaw,0,3.2,1.1),undefined,'no immediate repeated visit');
const blocked=new VillageGreeting(new VillageGreetings([{minX:-.3,maxX:.3,minZ:1,maxZ:1.2}]),0);
assert.equal(blocked.update(4,0,0,0,0,3.2,1),undefined,'no greeting through wall');
const paths=createVillagePatrols([]);
assert.equal(paths.length,24);
assert.ok(paths.every(p=>p.points.every(([x,z])=>patrolPointClear(x,z,[]))));
assert.ok(paths.every(p=>Math.hypot(...patrolPosition(p.points,p.start))>0));
console.log('Verified staggered greeting, safe approach, pause, return, cooldown and wall rejection.');
