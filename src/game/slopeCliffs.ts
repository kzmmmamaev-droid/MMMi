import {village,villageRadius,bellPath,villageRoads,branch,belfry,templeHalfWidth,templeHalfDepth,templeHillSlope,templeHillMargin,graveyard} from './camp';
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
  for(let u=village.x-villageRadius;u<Math.max(village.x+villageRadius,belfry.x+templeHalfWidth+templeHillMargin+templeHillSlope);u+=1.3)
    for(let v=village.z-villageRadius;v<village.z+villageRadius;v+=1.3){
      const x=u+.48*Math.sin(u*19.7+v*13.4),z=v+.48*Math.cos(u*11.3-v*29.1);
      if(grade(x,z)<threshold||(Math.hypot(x-village.x,z-village.z)>villageRadius&&Math.hypot(x-belfry.x,z-belfry.z)>templeHillSlope+templeHillMargin+templeHalfDepth))continue;
      const n=(Math.sin(x*37.81+z*17.9)*43758.5)%1,random=n<0?n+1:n,s=3.6+random*1.8;
      const w=s*1.35,d=s*.82,h=s*1.35,extent=Math.hypot(w,d)/2;
      if(roadDistance(x,z)<3.2||rocks.some(r=>Math.hypot(x-r.x,z-r.z)<(Math.max(r.w,r.d)+w)*.34))continue;
      if(houseSites.some(t=>t.open&&Math.hypot(x-t.x,z-t.z)<7+extent))continue;
      if(Math.abs(x-belfry.x)<templeHalfWidth+extent&&Math.abs(z-belfry.z)<templeHalfDepth+extent)continue;
      if(Math.abs(x-graveyard.x)<graveyard.halfWidth+extent&&Math.abs(z-graveyard.z)<graveyard.halfDepth+extent)continue;
      // Rotate the narrow face into the hillside, keeping the complete
      // oriented footprint off roads and fenced yards.
      for(let k=0;k<8;k++){
        const yaw=random*Math.PI*2+k*Math.PI/8,cos=Math.cos(yaw),sin=Math.sin(yaw);
        let clear=true;
        for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
          const a=i*w/2,b=j*d/2,px=x+a*cos+b*sin,pz=z-a*sin+b*cos;
          if(roadDistance(px,pz)<2.05||houseTerraces.some(t=>px>t.minX+1&&px<t.maxX-1&&pz>t.minZ+1&&pz<t.maxZ-1))clear=false;
        }
        if(!clear)continue;
        rocks.push({id:random<.5?'rock3':'rock4',x,z,w,h,d,yaw,cluster:16});break;
      }
    }
  return rocks;
}

/** Sample the complete rotated footprint. The lowest corner is below the
 * terrain even on the downhill side, while the crown remains visible. */
export function embeddedCliff(c:Cliff,height:(x:number,z:number)=>number){
  const cos=Math.cos(c.yaw),sin=Math.sin(c.yaw);
  let low=Infinity;
  for(let i=0;i<=32;i++)for(let j=0;j<=32;j++){
    const u=(i/32-.5)*c.w,v=(j/32-.5)*c.d;
    low=Math.min(low,height(c.x+u*cos+v*sin,c.z-u*sin+v*cos));
  }
  const y=low-.9,h=Math.max(c.h,height(c.x,c.z)-y+c.h*.33);
  return {...c,y,h};
}
