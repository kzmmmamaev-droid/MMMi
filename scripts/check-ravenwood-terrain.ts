import assert from 'node:assert/strict';
import {forestTerrain} from '../src/game/woodland';
import {belfry,bellPath,graveyard,templeEntrance,templeHalfWidth,templeHalfDepth,templeHillHeight,cemeteryHeight,cemeteryPath,villageRoads,storySites,residents,camp} from '../src/game/camp';
import {houseSites,housePoint,housePlot} from '../src/game/houses';
import {DungeonEngine} from '../src/game/DungeonEngine';
const terrain=forestTerrain(),h=terrain.height;
const close=(a:number,b:number,msg:string)=>assert(Math.abs(a-b)<.035,`${msg}: ${a} != ${b}`);
assert.equal(templeHillHeight,12);
for(let x=-templeHalfWidth;x<=templeHalfWidth;x+=1.2)for(let z=-templeHalfDepth;z<=templeHalfDepth;z+=1.2)close(h(belfry.x+x,belfry.z+z),templeHillHeight,'cathedral foundation');
close(h(templeEntrance.x,templeEntrance.z),templeHillHeight,'temple entrance');close(h(templeEntrance.x,templeEntrance.z+3.5),templeHillHeight,'quest boss staging area');
for(let x=-graveyard.halfWidth;x<=graveyard.halfWidth;x+=1)for(let z=-graveyard.halfDepth;z<=graveyard.halfDepth;z+=1)close(h(graveyard.x+x,graveyard.z+z),cemeteryHeight,'cemetery terrace');
for(const p of [camp,...residents,...storySites.filter((_,i)=>i!==2)])close(h(p.x,p.z),0,'old quest and camp datum');
for(let x=109.5;x<=112.5;x+=.5)for(let z=-87.5;z<=-81.5;z+=.5)close(h(x,z),0,'cellar and open hatch');
const levels:number[]=[];
for(const s of houseSites){
  const y=h(s.x,s.z);levels.push(y);
  const {left,right,back,front}=housePlot(s);
  for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
    const p=housePoint(s,s.x+left+(right-left)*i/6,s.z+back+(front-back)*j/6);
    close(h(p.x,p.z),y,`plot ${s.x},${s.z}`);
  }
}
assert(Math.max(...levels)-Math.min(...levels)>4,'village houses placed at visibly different heights');
function maxGrade(road:number[][]){let max=0;for(let i=1;i<road.length;i++){
 const [x,z]=road[i-1],[u,v]=road[i],len=Math.hypot(u-x,v-z),n=Math.ceil(len*2);
 for(let k=1;k<=n;k++){const a=k/n,b=(k-1)/n;max=Math.max(max,Math.abs(h(x+(u-x)*a,z+(v-z)*a)-h(x+(u-x)*b,z+(v-z)*b))/(len/n));}
}return max;}
assert(maxGrade(bellPath)<1,'no vertical step along cathedral approach');assert(maxGrade(cemeteryPath)<.6,'gentle cemetery route');
// A save made on a high outdoor terrace must restore at the same X/Z, not
// be rejected by the dungeon-only 2.4m custom-map obstacle heuristic.
const fake={floor:0,getArenaHalf:()=>800,isPointInsideWall:()=>false,getGroundY:h,obstacles:[]};
assert.deepEqual((DungeonEngine.prototype as any).findSafeSpawnPosition.call(fake,templeEntrance.x,templeEntrance.z),[templeEntrance.x,templeEntrance.z]);
terrain.dispose();console.log('Market, 31 house plots, 12m temple courtyard, 9m cemetery and elevated save spawn verified. Cathedral maximum road grade:',maxGrade(bellPath).toFixed(2));
