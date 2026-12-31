import {MathUtils as M} from 'three';
import {camp,branch,bellPath,belfry,graveyard,templeHalfWidth,templeHalfDepth,templeHillHeight,templeHillMargin,templeHillSlope,village,villageRadius,villageRoads} from './camp';
import {houseSites,housePoint,houseAccessRoads} from './houses';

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
  if(group.some(t=>t.site.x===120&&t.site.z===-99.2))y=1.15;
  if(group.some(t=>t.site.x===135.7&&t.site.z===-83.3))y=5.2;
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

/** Grade walking corridors on the same samples as the actual terrain mesh.
 * Limit both cardinal edges so even the diagonal gradient of a rendered
 * triangle stays below 30 degrees. Keep foundations anchored. */
export function gradeVillageRoads(heights:Float32Array,n:number,size:number){
  const step=size/n,stride=n+1,origin=-size/2;
  const mask=new Uint8Array(heights.length),fixed=new Uint8Array(heights.length),nodes:number[]=[];
  const roads=[bellPath,...villageRoads,...houseAccessRoads,branch];
  // Flat pads remain exact; outside the built footprint the grade may change.
  const foundations=[market,cellarPad,cemetery,
    rectangle(belfry.x,belfry.z+2.7,templeHalfWidth+1.6,templeHalfDepth+4.4,templeHillHeight,0),
    ...houseTerraces];
  for(const t of foundations){
    const l=Math.max(0,Math.ceil((t.minX-origin)/step)),r=Math.min(n,Math.floor((t.maxX-origin)/step));
    const a=Math.max(0,Math.ceil((t.minZ-origin)/step)),b=Math.min(n,Math.floor((t.maxZ-origin)/step));
    for(let j=a;j<=b;j++)for(let i=l;i<=r;i++)fixed[j*stride+i]=1;
  }
  for(const road of roads)for(let k=1;k<road.length;k++){
    const [x,z]=road[k-1],[u,v]=road[k],dx=u-x,dz=v-z,len2=dx*dx+dz*dz;
    if(len2<.00001)continue;
    const width=road===bellPath?5.0:4.2;
    const l=Math.max(1,Math.floor((Math.min(x,u)-width-origin)/step)),r=Math.min(n-1,Math.ceil((Math.max(x,u)+width-origin)/step));
    const a=Math.max(1,Math.floor((Math.min(z,v)-width-origin)/step)),b=Math.min(n-1,Math.ceil((Math.max(z,v)+width-origin)/step));
    for(let j=a;j<=b;j++)for(let i=l;i<=r;i++){
      const tx=origin+i*step,tz=origin+j*step,t=M.clamp(((tx-x)*dx+(tz-z)*dz)/len2,0,1);
      const idx=j*stride+i;if(mask[idx]||Math.hypot(tx-x-t*dx,tz-z-t*dz)>width)continue;
      mask[idx]=1;nodes.push(idx);
    }
  }
  // Opposite sweeps converge rapidly on the small road subgraph. Locked
  // nodes never move; the other ground is deliberately not flattened.
  const limit=step*.385;
  for(let pass=0;pass<150;pass++){
    let maxChange=0;
    for(let t=0;t<nodes.length;t++){
      const a=nodes[pass%2?t:nodes.length-1-t];
      for(const b of [a-1,a+1,a-stride,a+stride]){
        if(!mask[b]||fixed[a]&&fixed[b])continue;
        const delta=heights[b]-heights[a],over=Math.abs(delta)-limit;
        if(over<=.00001)continue;
        const move=Math.sign(delta)*over;
        if(fixed[a])heights[b]-=move;
        else if(fixed[b])heights[a]+=move;
        else{heights[a]+=move*.5;heights[b]-=move*.5;}
        maxChange=Math.max(maxChange,over);
      }
    }
    if(maxChange<.0001)break;
  }
  // The cathedral's longer switchback climbs along the west shoulder. Give
  // its paved lane a continuous longitudinal grade, with a flat last turn.
  // The adjacent farm access remains a separate, lower lane.
  const elevations=[0,0,.35,1.15,3.8,8.5,10.45,13.4,15,15,15,15];
  for(const idx of nodes){
    if(fixed[idx])continue;
    const x=origin+(idx%stride)*step,z=origin+Math.floor(idx/stride)*step;
    let dist=Infinity,y=0;
    for(let i=1;i<bellPath.length;i++){
      const [a,b]=bellPath[i-1],[u,v]=bellPath[i],dx=u-a,dz=v-b;
      const t=M.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(x-a-dx*t,z-b-dz*t);
      if(d<dist){dist=d;y=M.lerp(elevations[i-1],elevations[i],t);}
    }
    const w=1-M.smoothstep(dist,2.4,5.0);
    heights[idx]=M.lerp(heights[idx],y,w);
  }
}
