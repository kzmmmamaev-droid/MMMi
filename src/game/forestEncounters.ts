import {rockBlocked} from './forestCliffs';
import { camp, campSafeRadius, bellPath, village, villageRadius, belfry, templeClearingRadius, templeEntrance, trails, forestRadius, graveyard, previousForestRadius, inTribalClearing } from './camp';
import type { EnemySpawnSpec } from './dungeonLayouts';
import type { EnemyKind } from './models';
import {tribalLayouts} from './tribalLayout';

// Keep the encounter courtyard dangerous even though the expanded village
// reaches it. Regular forest spawns cannot occur inside the quest arena.
const templeCourt=(x:number,z:number,padding=0)=>Math.hypot(x-templeEntrance.x,z-(templeEntrance.z+2.5))<12+padding;
// Protect the extended paved approach without making the quest arena safe.
const onTempleApproach=(x:number,z:number,padding=0)=>bellPath.slice(1).some(([u,v],i)=>{
  const [a,b]=bellPath[i],dx=u-a,dz=v-b,t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(x-a-dx*t,z-b-dz*t)<5+padding;
});
// Peaceful zones and dungeon entrances remain navigable even with dense encounters.
export function forestSheltered(x:number,z:number,padding=0):boolean {
  return Math.hypot(x-camp.x,z-camp.z)<campSafeRadius+padding ||
    ((Math.hypot(x-village.x,z-village.z)<villageRadius+padding||onTempleApproach(x,z,padding)) && !templeCourt(x,z)) ||
    Math.hypot(x-graveyard.x,z-graveyard.z)<graveyard.clearing+padding ||
    trails.some(g=>Math.hypot(x-g.x,z-g.z)<9+padding);
}
export function forestSpawnAllowed(x:number,z:number,padding=0):boolean {
  return Math.hypot(x,z)<forestRadius-3-padding &&
    !rockBlocked(x,z,padding) && !forestSheltered(x,z,padding) && !templeCourt(x,z,padding) &&
    Math.hypot(x-belfry.x,z-belfry.z)>templeClearingRadius+padding;
}

// Distance to the nearest sanctuary, measured from its protected boundary.
export function forestDanger(x:number,z:number):number {
  const d=Math.min(Math.hypot(x-camp.x,z-camp.z)-campSafeRadius,Math.hypot(x-village.x,z-village.z)-villageRadius);
  const depth=Math.max(0,d-5);
  return Math.min(1,depth<115 ? depth/155 : 115/155+(depth-115)/510);
}

// A separate progression beyond the old map edge keeps the early game intact.
export function forestFrontier(x:number,z:number):number {
  const t=Math.max(0,Math.min(1,(Math.hypot(x,z)-previousForestRadius)/(forestRadius-previousForestRadius-15)));
  return t*t*(3-2*t);
}
const ordinaryAllowed=(x:number,z:number,padding=0)=>forestSpawnAllowed(x,z,padding)&&!inTribalClearing(x,z,padding+6);
class PointIndex {
  private buckets=new Map<string,[number,number][]>();
  add(x:number,z:number){const k=Math.floor(x/16)+','+Math.floor(z/16);const a=this.buckets.get(k)??[];a.push([x,z]);this.buckets.set(k,a);}
  near(x:number,z:number,r:number){
    for(let a=Math.floor((x-r)/16);a<=Math.floor((x+r)/16);a++)for(let b=Math.floor((z-r)/16);b<=Math.floor((z+r)/16);b++)
      if(this.buckets.get(a+','+b)?.some(([u,v])=>(x-u)**2+(z-v)**2<r*r))return true;
    return false;
  }
}
const starterPacks = [
  [-12,-6], [1,-12], [13,-7], [-23,-8], [-3,-30], [25,-19], [40,-21], [1,-41],
  [-42,15], [20,43], [29,-42],[46,-49],[64,-66],[15,-81],[21,-112],[9,-143],[13,-170],
  [-3,68],[0,96],[4,121],[-9,155],[0,180],[-84,-35],[-114,45],[-77,114],[97,63],[140,-7],
  [-34,6], [33,7], [-24,26], [22,28], [-3,36], [0,18],
] as const;
const low:EnemyKind[]=['spider','goblin','wolf'];
const mid:EnemyKind[]=['wolf','bear','goblin','beetle','toad','ratman','mushroom','spider'];
const frontier:EnemyKind[]=['leshy','golem','demon','ogre','brute','wraith','cultist','knight'];
const high:EnemyKind[]=['leshy','golem','demon','bear','ogre','mushroom','wraith','beetle','cultist','wolf','toad'];

// Seeded jittered grid covers the entire circular forest, including off-road areas.
// Entries are cheap spawn descriptors, not allocated Three.js meshes.
export function forestEncounters():EnemySpawnSpec[] {
  let seed=76213;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const centers:[number,number][] = starterPacks.filter(([x,z])=>forestSpawnAllowed(x,z,3)).map(([x,z])=>[x,z]);
  const originalCount=centers.length;
  const centerIndex=new PointIndex();for(const [x,z] of centers)centerIndex.add(x,z);
  const cells=Math.ceil(forestRadius/32);
  for(let i=-cells;i<=cells;i++)for(let j=-cells;j<=cells;j++){
    const x=i*32+(rand()-.5)*12,z=j*32+(rand()-.5)*12;
    if(!ordinaryAllowed(x,z,5)||centerIndex.near(x,z,17))continue;
    centers.push([x,z]);centerIndex.add(x,z);
  }
  const specs:EnemySpawnSpec[]=[];
  centers.forEach(([x,z],i)=>{
    const d=forestDanger(x,z);
    const f=forestFrontier(x,z),pool=f>.32?frontier:d<.22?low:d<.55?mid:high;
    const count=i>=originalCount&&d>.65&&rand()<.45?3:2;
    const angle=rand()*Math.PI*2;
    for(let n=0;n<count;n++){
      const a=angle+n*Math.PI*2/count,r=1.5+rand()*1.25;
      const sx=x+r*Math.cos(a),sz=z+r*Math.sin(a);
      if(!ordinaryAllowed(sx,sz,1.5))continue;
      specs.push({x:sx,z:sz,kind:pool[Math.floor(rand()*pool.length)],
        elite:d>.60&&rand()<.12+f*.23});
    }
  });
  // Add a second nearby encounter for each original spawn, without placing
  // two enemies on top of one another or inside sanctuary circles.
  const extras:EnemySpawnSpec[]=[];
  const index=new PointIndex();for(const m of specs)index.add(m.x,m.z);
  for(const spec of specs){
    const angle=rand()*Math.PI*2;
    let placed=false;
    for(const radius of [7,10,13,5,16,19]){
      if(placed)break;
      for(let i=0;i<16;i++){
        const a=angle+i*Math.PI/8;
        const x=spec.x+Math.cos(a)*radius,z=spec.z+Math.sin(a)*radius;
        if(!ordinaryAllowed(x,z,1.5))continue;
        if(index.near(x,z,3.8))continue;
        const d=forestDanger(x,z),f=forestFrontier(x,z),pool=f>.32?frontier:d<.22?low:d<.55?mid:high;
        extras.push({x,z,kind:pool[Math.floor(rand()*pool.length)],elite:d>.60&&rand()<.12+f*.23});
        index.add(x,z);placed=true;
        break;
      }
    }
  }
  const all=[...specs,...extras];
  // Put a few of the uploaded creatures on the early exploration routes.
  // Reuse existing encounter slots (no extra crowding or sanctuary spawns).
  // The deep-forest pools still generate the full-strength variants.
  const replaceNearest=(kind:EnemyKind,x:number,z:number,eligible:(m:EnemySpawnSpec)=>boolean)=>{
    const candidate=all.filter(m=>eligible(m)&&forestSpawnAllowed(m.x,m.z,2.4))
      .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];
    if(candidate){candidate.kind=kind;candidate.elite=false;}
  };
  replaceNearest('bear',-5,-31,m=>m.kind==='wolf'&&forestDanger(m.x,m.z)<.22&&Math.hypot(m.x-camp.x,m.z-camp.z)>29);
  replaceNearest('bear',14,39,m=>m.kind==='wolf'&&forestDanger(m.x,m.z)<.22&&Math.hypot(m.x-camp.x,m.z-camp.z)>29);
  replaceNearest('golem',-68,-4,m=>m.kind==='mushroom'&&forestDanger(m.x,m.z)>.28);
  replaceNearest('demon',-83,-33,m=>m.kind==='mushroom'&&forestDanger(m.x,m.z)>.40);
  return [...all,...tribalLayouts.flatMap(l=>l.guards)];
}
