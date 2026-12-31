import {forestRadius,highRoad,branch,tribalRoads,trails,inTribalClearing} from './camp';
export type Cliff={id:'rock3'|'rock4';x:number;z:number;w:number;h:number;d:number;yaw:number;cluster:number};
let seed=151938;
const random=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
const roads=[highRoad,branch,...tribalRoads,...trails.map(t=>t.road)];
export function cliffRoadDistance(x:number,z:number){
  let nearest=Infinity;
  for(const road of roads)for(let i=1;i<road.length;i++){
    const [a,b]=road[i-1],[u,v]=road[i],dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
    nearest=Math.min(nearest,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return nearest;
}
export const forestCliffs:Cliff[]=[];
for(let i=0;i<16;i++){
  const a=(i+.18+random()*.55)*Math.PI*2/16,r=forestRadius*(.75+random()*.19);
  const cx=Math.cos(a)*r,cz=Math.sin(a)*r;
  for(let j=0;j<3;j++){
    const id=random()<.5?'rock3':'rock4',s=9+random()*11;
    const w=s*(id==='rock3'?1.189:1.593),h=s*(id==='rock3'?1.439:1.341)*.72,d=s*(id==='rock3'?1.83:1.543);
    const x=cx+(random()-.5)*38,z=cz+(random()-.5)*38,yaw=random()*Math.PI*2;
    const extent=Math.hypot(w,d)/2;
    if(Math.hypot(x,z)+extent>forestRadius-5||cliffRoadDistance(x,z)<extent+8||inTribalClearing(x,z,extent+8)||trails.some(t=>Math.hypot(x-t.x,z-t.z)<extent+12))continue;
    forestCliffs.push({id,x,z,w,h,d,yaw,cluster:i});
  }
}
export const cliffSolids=forestCliffs.flatMap(c=>{
  const radius=Math.min(c.w,c.d)*.43,offset=Math.max(c.w,c.d)/2-radius;
  const x=c.w>c.d?Math.cos(c.yaw):Math.sin(c.yaw),z=c.w>c.d?-Math.sin(c.yaw):Math.cos(c.yaw);
  return [-offset,0,offset].map(t=>({x:c.x+x*t,z:c.z+z*t,radius}));
});
export function rockBlocked(x:number,z:number,padding=0){
  if(Math.hypot(x,z)<forestRadius*.66)return false;
  return cliffSolids.some(c=>Math.hypot(x-c.x,z-c.z)<c.radius+padding);
}
