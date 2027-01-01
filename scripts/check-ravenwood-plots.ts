import assert from 'node:assert/strict';
import {houseSites,housePoint,housePlot,houseAccessRoads} from '../src/game/houses';
import {highRoad,branch,bellPath,villageRoads} from '../src/game/camp';
const homes=houseSites.filter(s=>!s.open);
const plots=homes.map(s=>{
 const plot=housePlot(s);const pts=[plot.left,plot.right].flatMap(x=>[plot.back,plot.front].map(z=>housePoint(s,s.x+x,s.z+z)));
 return {minX:Math.min(...pts.map(p=>p.x)),maxX:Math.max(...pts.map(p=>p.x)),minZ:Math.min(...pts.map(p=>p.z)),maxZ:Math.max(...pts.map(p=>p.z)),s};
});
for(const [i,a] of plots.entries()){
 for(const b of plots.slice(i+1))assert(a.maxX<=b.minX||b.maxX<=a.minX||a.maxZ<=b.minZ||b.maxZ<=a.minZ,`overlap ${a.s.x},${a.s.z} / ${b.s.x},${b.s.z}`);
 for(const road of [highRoad,branch,bellPath,...villageRoads])for(let j=1;j<road.length;j++){
  const [x,z]=road[j-1],[u,v]=road[j];const n=Math.ceil(Math.hypot(u-x,v-z)*4);
  for(let k=0;k<=n;k++){const px=x+(u-x)*k/n,pz=z+(v-z)*k/n;assert(!(px>a.minX-1.6&&px<a.maxX+1.6&&pz>a.minZ-1.6&&pz<a.maxZ+1.6),`road blocked by plot ${a.s.x},${a.s.z} at ${px},${pz}`);}
 }
 const access=houseAccessRoads[i];assert(Math.hypot(access[1][0]-access[2][0],access[1][1]-access[2][1])<13,'gate too far from street');
}
console.log(homes.length,'non-overlapping gated plots; roads and access clear');
