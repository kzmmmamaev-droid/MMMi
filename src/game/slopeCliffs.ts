import {village,villageRadius,bellPath,villageRoads,branch,belfry,templeHalfWidth,templeHalfDepth,graveyard} from './camp';
import {houseAccessRoads,houseSites} from './houses';
import {houseTerraces} from './ravenwoodTerrain';
import type {Cliff} from './forestCliffs';
const roads=[bellPath,...villageRoads,...houseAccessRoads,branch];
function roadDistance(x:number,z:number){
  let d=Infinity;
  for(const path of roads)for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[u,v]=path[i],dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    d=Math.min(d,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return d;
}
export function slopeCliffs(grade:(x:number,z:number)=>number):Cliff[]{
  const threshold=Math.tan(60*Math.PI/180),rocks:Cliff[]=[];
  // Place rocks directly on the very steep faces, away from access routes
  // and yards; embed them rather than creating a second barrier on the path.
  for(let u=village.x-villageRadius;u<village.x+villageRadius;u+=1.3)
    for(let v=village.z-villageRadius;v<village.z+villageRadius;v+=1.3){
      const x=u+.48*Math.sin(u*19.7+v*13.4),z=v+.48*Math.cos(u*11.3-v*29.1);
      if(grade(x,z)<threshold||Math.hypot(x-village.x,z-village.z)>villageRadius)continue;
      if(roadDistance(x,z)<4.4||houseTerraces.some(t=>x>t.minX-1&&x<t.maxX+1&&z>t.minZ-1&&z<t.maxZ+1))continue;
      if(houseSites.some(t=>t.open&&Math.hypot(x-t.x,z-t.z)<7))continue;
      if(Math.abs(x-belfry.x)<templeHalfWidth+2&&Math.abs(z-belfry.z)<templeHalfDepth+2)continue;
      if(Math.abs(x-graveyard.x)<graveyard.halfWidth+2&&Math.abs(z-graveyard.z)<graveyard.halfDepth+2)continue;
      if(rocks.some(r=>Math.hypot(x-r.x,z-r.z)<3.5))continue;
      const n=(Math.sin(x*37.81+z*17.9)*43758.5)%1,random=n<0?n+1:n,s=1.6+random*1.1;
      rocks.push({id:random<.5?'rock3':'rock4',x,z,w:s*1.2,h:s*1.35,d:s*1.05,yaw:random*Math.PI*2,cluster:16});
    }
  return rocks;
}
