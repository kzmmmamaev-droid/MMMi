import {MathUtils as M} from 'three';
import {camp,bellPath,belfry,graveyard,templeHalfWidth,templeHalfDepth,templeHillHeight,templeHillMargin,templeHillSlope,village,villageRadius,villageRoads} from './camp';
import {houseSites,housePoint} from './houses';

type Terrace={minX:number,maxX:number,minZ:number,maxZ:number,y:number,blend:number};
const rectangle=(x:number,z:number,hw:number,hd:number,y:number,blend:number):Terrace=>({minX:x-hw,maxX:x+hw,minZ:z-hd,maxZ:z+hd,y,blend});
function distance(t:Terrace,x:number,z:number){return Math.hypot(Math.max(t.minX-x,0,x-t.maxX),Math.max(t.minZ-z,0,z-t.maxZ));}
function weight(t:Terrace,x:number,z:number){return 1-M.smoothstep(distance(t,x,z),0,t.blend);}
const summit=rectangle(belfry.x,belfry.z,templeHalfWidth+templeHillMargin,templeHalfDepth+templeHillMargin,templeHillHeight,templeHillSlope);
export function templeHill(x:number,z:number){return summit.y*weight(summit,x,z);}
// All pre-existing quest furniture, well, the three open houses and cellar
// hatch use their original zero-height datum in the market square.
const market=rectangle(93.5,-90,19,14,0,15);
const cellarPad=rectangle(111,-84.4,4.2,5.3,0,9);
const cemetery=rectangle(graveyard.x,graveyard.z,graveyard.halfWidth+2.6,graveyard.halfDepth+2.6,11.5,14);
function rolling(x:number,z:number){
  const localX=x-village.x,localZ=z-village.z;
  const edge=1-M.smoothstep(Math.hypot(localX,localZ),villageRadius-16,villageRadius+4);
  return edge*(2.5+2.2*Math.sin(localX*.066+localZ*.026)+1.55*Math.cos(localZ*.087-localX*.031)+.75*Math.sin((localX-localZ)*.14));
}
function base(x:number,z:number){
  const peak=weight(summit,x,z);
  let y=M.lerp(rolling(x,z),summit.y,peak);
  y=M.lerp(y,cemetery.y,weight(cemetery,x,z));
  y=M.lerp(y,market.y,weight(market,x,z));
  return y;
}
// Level the full house, croft and fence perimeter together. The margin covers
// the existing 1.99 m terrain grid so an interpolated triangle cannot cut
// through the foundation at a plot corner.
export const houseTerraces=houseSites.filter(s=>!s.open).map(s=>{
  const pts=[-s.w/2-2.1,s.w/2+2.1].flatMap(x=>[-s.d/2-6.5,s.d/2+2.5].map(z=>housePoint(s,s.x+x,s.z+z)));
  const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minZ=Math.min(...pts.map(p=>p.z)),maxZ=Math.max(...pts.map(p=>p.z));
  const x=(minX+maxX)/2,z=(minZ+maxZ)/2;
  return {...rectangle(x,z,(maxX-minX)/2+2.1,(maxZ-minZ)/2+2.1,base(s.x,s.z),8),site:s};
});
// Adjacent crofts share a terrace if their grading margins touch, avoiding
// discontinuous steps at the boundary between two nearby level yards.
function spacing(a:Terrace,b:Terrace){return Math.hypot(Math.max(a.minX-b.maxX,b.minX-a.maxX,0),Math.max(a.minZ-b.maxZ,b.minZ-a.maxZ,0));}
const pending=new Set(houseTerraces);
while(pending.size){
  const first=pending.values().next().value!,group=[first];pending.delete(first);
  for(const a of group)for(const b of pending)if(spacing(a,b)<.01){pending.delete(b);group.push(b);}
  let y=group.reduce((sum,t)=>sum+t.y,0)/group.length;
  // The neighbouring market lane rises gradually from the square rather than
  // jumping to the hill's natural height in the narrow gaps between plots.
  if(group.some(t=>t.site.x===65.6&&t.site.z===-91))y=1.15;
  if(group.some(t=>t.site.x===120&&t.site.z===-99.2))y=2.65;
  if(group.some(t=>t.site.x===135.7&&t.site.z===-83.3))y=8.0;
  for(const t of group)t.y=y;
}
const terraces=[market,cellarPad,cemetery,summit,...houseTerraces];
function gradedPath(points:number[][],low:number,high:number,startPadding=0,endPadding=0){
  let length=0;
  const segments=points.slice(1).map(([x,z],i)=>{
    const [a,b]=points[i],dx=x-a,dz=z-b,len=Math.hypot(dx,dz),segment={x:a,z:b,dx,dz,len,start:length};length+=len;return segment;
  });
  return (x:number,z:number)=>{
    let d=Infinity,station=0;
    for(const s of segments){const t=M.clamp(((x-s.x)*s.dx+(z-s.z)*s.dz)/(s.len*s.len),0,1),dist=Math.hypot(x-s.x-t*s.dx,z-s.z-t*s.dz);if(dist<d){d=dist;station=s.start+s.len*t;}}
    return {weight:1-M.smoothstep(d,2.1,7),y:M.lerp(low,high,M.smoothstep(station,startPadding,length-endPadding))};
  };
}
const approachGrade=gradedPath(bellPath,0,templeHillHeight,17,8);
// Approach the lower churchyard terrace from the western lanes instead of
// sending the path over the cathedral's steep northwestern shoulder.
const cemeteryGrade=gradedPath(villageRoads[7],.5,cemetery.y,0,3);
export function ravenwoodRelief(x:number,z:number){
  const campFade=M.smoothstep(Math.hypot(x-camp.x,z-camp.z),20,36);
  if(!campFade||Math.hypot(x-village.x,z-village.z)>villageRadius+10)return 0;
  const raw=base(x,z);
  // Inverse distance blend approaches a terrace's exact elevation as its
  // core is approached. No sudden switch from a weighted slope to flat soil.
  let total=0,mix=0,coverage=0;
  for(const t of terraces){
    const d=distance(t,x,z);if(d>=t.blend)continue;
    if(d===0)return t.y;
    const w=1-M.smoothstep(d,0,t.blend);
    const influence=w/Math.max(1e-8,1-w);total+=influence;mix+=influence*t.y;coverage=Math.max(coverage,w);
  }
  const y=total?M.lerp(raw,mix/total,coverage):raw;
  let h=y;
  for(const grade of [cemeteryGrade,approachGrade]){
    const road=grade(x,z);h=M.lerp(h,road.y,road.weight);
  }
  return h*campFade;
}
