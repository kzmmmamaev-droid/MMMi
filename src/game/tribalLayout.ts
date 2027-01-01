import {tribalVillages,type TribalVillage} from './camp';
import type {EnemySpawnSpec} from './dungeonLayouts';
import type {EnemyKind} from './models';
import {tribalHouseAssets,type TribalHouseId} from './tribalHouseAssets';

type Rect={minX:number;maxX:number;minZ:number;maxZ:number};
export type TribalHut={x:number;z:number;w:number;d:number;height:number;chief:boolean;front:number;model:TribalHouseId;scale:number};
export type FenceSegment={x1:number;z1:number;x2:number;z2:number};
export type TribalGuard={x:number;z:number;kind:EnemyKind;elite:boolean};

export function tribalLayout(v:TribalVillage){
  const goblin=v.id==='goblin',houses:TribalHut[]=[],fences:FenceSegment[]=[];
  const hw=v.halfWidth,hd=v.halfDepth,gap=goblin?3.5:9.4,scaleVillage=goblin?1:2;
  const rect=(x:number,z:number,w:number,d:number):Rect=>({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  const styles:TribalHouseId[]=goblin?[1,3,7,10,5,7,3,1,10,5,1,3]:[2,4,8,9,6,2,4,9,6,4,2,4];
  function house(x:number,z:number,maxW:number,maxD:number,chief:boolean,front:number){
    const model=styles[houses.length],asset=tribalHouseAssets[model];
    // All imported meshes retain their original proportions. The long orc
    // hall takes a slightly deeper lot rather than being vertically stretched.
    const d=model===9?Math.max(maxD,10.1):maxD;
    const scale=Math.min(maxW/asset.size[0],d/asset.size[2])*scaleVillage;
    x=v.x+(x-v.x)*scaleVillage;z=v.z+(z-v.z)*scaleVillage;
    houses.push({x,z,w:asset.size[0]*scale,d:asset.size[2]*scale,
      height:asset.size[1]*scale,chief,front,model,scale});
  }
  for(const s of [-1,1])for(const x of (goblin?[-16,-7,7,16]:[-23,-11,11,23])){
    const chief=!goblin&&s===-1&&x===11;
    house(v.x+x,v.z+s*(goblin?14:17),goblin?4.8+(Math.abs(x)%3)*.17:chief?10:7.7,
      goblin?5.1:chief?10.3:8.5,chief,-s);
  }
  for(const s of [-1,1])for(const j of [-1,1]){
    house(v.x+s*(goblin?18:25),v.z+j*(goblin?6.5:7),goblin?4.2:6.4,goblin?4.4:5.7,false,-j);
  }
  // Irregular perimeter follows four segmented arcs between the open
  // cardinal gates. Adjacent walls meet, but the four gate gaps stay open.
  const corners=goblin?[[.90,.84],[.93,-.86],[-.91,-.90],[-.95,.81]]:
    [[.93,.89],[.86,-.94],[-.89,-.91],[-.96,.85]];
  const paths=[
    [[gap,hd],[hw*.50,hd*1.04],[corners[0][0]*hw,corners[0][1]*hd],[hw*1.04,hd*.39],[hw,gap]],
    [[hw,-gap],[hw*1.025,-hd*.42],[corners[1][0]*hw,corners[1][1]*hd],[hw*.40,-hd*1.02],[gap,-hd]],
    [[-gap,-hd],[-hw*.45,-hd*1.035],[corners[2][0]*hw,corners[2][1]*hd],[-hw*1.03,-hd*.38],[-hw,-gap]],
    [[-hw,gap],[-hw*1.01,hd*.45],[corners[3][0]*hw,corners[3][1]*hd],[-hw*.44,hd*1.04],[-gap,hd]],
  ];
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i];fences.push({x1:v.x+a,z1:v.z+b,x2:v.x+c,z2:v.z+d});
  }
  const fire={x:v.x+(goblin?5:6),z:v.z+(goblin?5:6),radius:goblin?1.2:1.55};
  const towers=goblin?[]:corners.map(([x,z])=>({x:v.x+x*hw*.94,z:v.z+z*hd*.94,w:3.4,d:3.4}));
  const walls:Rect[]=[
    // The roof does not define the collision footprint. Each row represents
    // a lower-mesh silhouette slice; rotation also mirrors the strips.
    ...houses.flatMap(h=>tribalHouseAssets[h.model].slices.map(([a,b,c,d])=>{
      const xs=[a,b].map(n=>n*h.scale*h.front+h.x),zs=[c,d].map(n=>n*h.scale*h.front+h.z);
      return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
    })),
    ...fences.flatMap(f=>{
      const dx=f.x2-f.x1,dz=f.z2-f.z1,n=Math.ceil(Math.hypot(dx,dz)/.65);
      return Array.from({length:n},(_,i)=>rect(f.x1+dx*(i+.5)/n,f.z1+dz*(i+.5)/n,Math.abs(dx)/n+.78,Math.abs(dz)/n+.78));
    }),
    ...towers.map(t=>rect(t.x,t.z,t.w,t.d)),
  ];
  const clear=(x:number,z:number,pad=1.2)=>!walls.some(r=>x>r.minX-pad&&x<r.maxX+pad&&z>r.minZ-pad&&z<r.maxZ+pad)&&Math.hypot(x-fire.x,z-fire.z)>fire.radius+pad;
  // Patrol starting points lie in the central square, lanes and entrances,
  // never inside a building. They use the normal game's wandering AI.
  const points:number[][]=[];
  for(const x of (goblin?[-19,-13,-7,0,7,13,19]:[-27,-20,-13,-6,0,6,13,20,27]))points.push([x,0]);
  for(const z of (goblin?[-18,-12,-6,6,12,18]:[-22,-15,-7,7,15,22]))points.push([0,z]);
  for(const s of [-1,1])for(const j of [-1,1])points.push([s*(goblin?9:15),j*(goblin?7:7)]);
  const kinds:EnemyKind[]=goblin?['goblin','goblin','ratman','goblin','goblin']:['sentinel','knight','brute','knight','ogre'];
  const guards:TribalGuard[]=points.map(([x,z])=>[x*scaleVillage,z*scaleVillage]).filter(([x,z])=>clear(v.x+x,v.z+z,1.35)).map(([x,z],i)=>({
    x:v.x+x,z:v.z+z,kind:kinds[i%kinds.length],elite:!goblin&&i%7===0
  }));
  const boss:EnemySpawnSpec={x:v.x,z:v.z,kind:goblin?'goblin':'ogre',boss:true,tribalBoss:v.id,
    bossTitle:goblin?'Король гоблинов':'Вождь орков'};
  // Keep the central arena reserved for its chief.
  return {v,houses,fences,towers,walls,fire,guards:guards.filter(g=>Math.hypot(g.x-boss.x,g.z-boss.z)>4),clear,gap,boss};
}
export const tribalLayouts=tribalVillages.map(tribalLayout);
