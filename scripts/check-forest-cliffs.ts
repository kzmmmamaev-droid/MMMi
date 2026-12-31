import assert from 'node:assert/strict';
import {forestCliffs,cliffSolids,cliffRoadDistance,rockBlocked} from '../src/game/forestCliffs';
import {forestRadius,templeEntrance,belfry} from '../src/game/camp';
import {forestTerrain} from '../src/game/woodland';
import {houseSites,housePoint} from '../src/game/houses';
import {slopeTravelBlocked,slopeFootprint,MAX_WALKABLE_GRADE,steepGrade} from '../src/game/terrainSlopes';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {slopeCliffs,embeddedCliff} from '../src/game/slopeCliffs';
import {existsSync} from 'node:fs';
assert(forestCliffs.length>=25);
assert(new Set(forestCliffs.map(c=>c.id)).size===2);
for(const c of forestCliffs){
  assert(Math.hypot(c.x,c.z)>forestRadius*.66);
  assert(Math.hypot(c.x,c.z)+Math.hypot(c.w,c.d)/2<forestRadius);
  assert(cliffRoadDistance(c.x,c.z)>Math.hypot(c.w,c.d)/2+7);
  assert(rockBlocked(c.x,c.z));
  for(let i=0;i<2;i++)assert(existsSync('public/assets/settlement-v1/'+c.id+'-'+i+'.bin'));
}
assert.equal(cliffSolids.length,forestCliffs.length*3);
const ramp=(x:number)=>Math.max(0,Math.min(x-2,2))*1.6;
const synthetic=(x:number)=>x>=2&&x<=4?1.6:0;
assert(slopeTravelBlocked(synthetic,0,0,6,0,.72,ramp));
assert(!slopeTravelBlocked(synthetic,0,0,1,0,.72,ramp));
assert(!slopeTravelBlocked(synthetic,4,0,1,0,.72,ramp));
assert(!slopeTravelBlocked(synthetic,2,0,2.7,0,.72,ramp,1.3));
assert(slopeTravelBlocked(synthetic,2,0,3.5,0,.72,ramp,1.3));
const actor={x:0,z:0,radius:.72};
const engine=Object.assign(Object.create(DungeonEngine.prototype),{floor:0,forest:{grade:synthetic,height:ramp},constrainToArena:()=>false});
assert(engine.moveActorSafely(actor,6,0,true));
assert(actor.x<2.2,'walking cannot climb the steep face');
engine.airFlight={y:1.3,v:1};engine.moveActorSafely(actor,.7,0,true);
assert(actor.x>2.5,'jump can climb the face');
assert(!steepGrade(Math.tan(Math.PI/4)));
assert(steepGrade(Math.tan(Math.PI/3)));
assert(!steepGrade(MAX_WALKABLE_GRADE));
const terrain=forestTerrain(),step=.5,minX=65,minZ=-155,w=230,h=224;
const blo=houseSites.map(s=>{const pts=[-s.w/2-(s.open?0:2.1),s.w/2+(s.open?0:2.1)].flatMap(x=>[-s.d/2-(s.open?0:6.5),s.d/2+(s.open?0:2.5)].map(z=>housePoint(s,s.x+x,s.z+z)));return {minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minZ:Math.min(...pts.map(p=>p.z)),maxZ:Math.max(...pts.map(p=>p.z))};});
blo.push({minX:belfry.x-9.2,maxX:belfry.x+9.2,minZ:belfry.z-14.1,maxZ:belfry.z+14.1});
const outcrops=slopeCliffs(terrain.grade);
const pass=(x:number,z:number,r=.72)=>!outcrops.some(c=>Math.hypot(x-c.x,z-c.z)<Math.min(c.w,c.d)*.28+r)&&!blo.some(b=>x>b.minX-r&&x<b.maxX+r&&z>b.minZ-r&&z<b.maxZ+r)&&!steepGrade(slopeFootprint(terrain.grade,x,z,r));
const idx=(x:number,z:number)=>Math.round((z-minZ)/step)*w+Math.round((x-minX)/step);
const start=idx(94,-85),goal=idx(templeEntrance.x,templeEntrance.z),seen=new Uint8Array(w*h),q=[start];seen[start]=1;
for(let i=0;i<q.length;i++){const p=q[i],x=p%w,z=Math.floor(p/w);if(p===goal)break;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+a,nz=z+b,k=nz*w+nx;if(nx<0||nx>=w||nz<0||nz>=h||seen[k]||!pass(minX+nx*step,minZ+nz*step))continue;seen[k]=1;q.push(k);}}
assert(seen[goal],'Cathedral accessible from market at full player radius');
let steep=0;
for(let x=95;x<175;x++)for(let z=-145;z<-82;z++)if(steepGrade(terrain.grade(x,z)))steep++;
assert(steep>100);
assert(outcrops.length>=20);assert(outcrops.every(c=>terrain.grade(c.x,c.z)>=Math.tan(Math.PI/3)));
for(const c of outcrops){
  const p=embeddedCliff(c,terrain.height);
  assert(p.h>=4.8&&p.y+p.h>terrain.height(c.x,c.z)+1.55);
  assert(p.y+p.h-terrain.height(c.x,c.z)<c.h+.01);
  for(let i=0;i<=20;i++)for(let j=0;j<=20;j++){
    const u=(i/20-.5)*c.w,v=(j/20-.5)*c.d;
    const floor=terrain.height(c.x+u*Math.cos(c.yaw)+v*Math.sin(c.yaw),c.z-u*Math.sin(c.yaw)+v*Math.cos(c.yaw));
    assert(p.y<floor-.2,'base is buried across footprint');
  }
}
terrain.dispose();
console.log(forestCliffs.length+' imported rocks; '+steep+' steep terrain samples; slope ascent/descent and cathedral route verified; '+outcrops.length+' steep-slope outcrops.');
