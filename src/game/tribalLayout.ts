import {tribalVillages,type TribalVillage} from './camp';
import type {EnemyKind} from './models';
import {tribalHouseAssets,type TribalHouseId} from './tribalHouseAssets';

type Rect={minX:number;maxX:number;minZ:number;maxZ:number};
export type TribalHut={x:number;z:number;w:number;d:number;height:number;chief:boolean;front:number;model:TribalHouseId;scale:number};
export type FenceSegment={x1:number;z1:number;x2:number;z2:number};
export type TribalGuard={x:number;z:number;kind:EnemyKind;elite:boolean};

export function tribalLayout(v:TribalVillage){
  const goblin=v.id==='goblin',houses:TribalHut[]=[],fences:FenceSegment[]=[];
  const hw=v.halfWidth,hd=v.halfDepth,gap=goblin?3.5:4.7;
  const rect=(x:number,z:number,w:number,d:number):Rect=>({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  const styles:TribalHouseId[]=goblin?[1,3,7,10,5,7,3,1,10,5,1,3]:[2,4,8,9,6,2,4,9,6,4,2,4];
  function house(x:number,z:number,maxW:number,maxD:number,chief:boolean,front:number){
    const model=styles[houses.length],asset=tribalHouseAssets[model];
    // All imported meshes retain their original proportions. The long orc
    // hall takes a slightly deeper lot rather than being vertically stretched.
    const d=model===9?Math.max(maxD,10.1):maxD;
    const scale=Math.min(maxW/asset.size[0],d/asset.size[2]);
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
  for(const s of [-1,1]){
    // Four actual gates leave 7–9 metres of traversable space.
    for(const side of [-1,1]){
      fences.push({x1:v.x+s*hw,z1:v.z+side*gap,x2:v.x+s*hw,z2:v.z+side*hd});
      fences.push({x1:v.x+side*gap,z1:v.z+s*hd,x2:v.x+side*hw,z2:v.z+s*hd});
    }
  }
  const fire={x:v.x+(goblin?5:6),z:v.z+(goblin?5:6),radius:goblin?1.2:1.55};
  const towers=goblin?[]:[[-hw+2,-hd+2],[hw-2,-hd+2],[-hw+2,hd-2],[hw-2,hd-2]].map(([x,z])=>({x:v.x+x,z:v.z+z,w:3.4,d:3.4}));
  const walls:Rect[]=[
    // The roof does not define the collision footprint. Each row represents
    // a lower-mesh silhouette slice; rotation also mirrors the strips.
    ...houses.flatMap(h=>tribalHouseAssets[h.model].slices.map(([a,b,c,d])=>{
      const xs=[a,b].map(n=>n*h.scale*h.front+h.x),zs=[c,d].map(n=>n*h.scale*h.front+h.z);
      return {minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
    })),
    ...fences.map(f=>rect((f.x1+f.x2)/2,(f.z1+f.z2)/2,Math.max(.7,Math.abs(f.x1-f.x2)+.55),Math.max(.7,Math.abs(f.z1-f.z2)+.55))),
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
  const guards:TribalGuard[]=points.filter(([x,z])=>clear(v.x+x,v.z+z,1.35)).map(([x,z],i)=>({
    x:v.x+x,z:v.z+z,kind:kinds[i%kinds.length],elite:i===Math.floor(points.length/2)||(!goblin&&i%7===0)
  }));
  return {v,houses,fences,towers,walls,fire,guards,clear,gap};
}
export const tribalLayouts=tribalVillages.map(tribalLayout);
