import {bellPath,residents,storySites,villageRoads} from './camp';

type Point=readonly [number,number];
export type PatrolWall={minX:number;maxX:number;minZ:number;maxZ:number};
export type VillagePatrol={points:Point[];length:number;start:number;direction:1|-1;speed:number;pause:number};
export const wanderingVillagerCount=25;
const clearance=.72;
const reserved=[...storySites.filter((_,i)=>i!==2),...residents.filter(n=>n.id!=='hunter')];
export function patrolPointClear(x:number,z:number,walls:PatrolWall[]){
  return !walls.some(w=>x>w.minX-clearance&&x<w.maxX+clearance&&z>w.minZ-clearance&&z<w.maxZ+clearance)
    &&!reserved.some(p=>Math.hypot(x-p.x,z-p.z)<1.9);
}
export function patrolPosition(points:readonly Point[],distance:number){
  let remaining=Math.max(0,distance);
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[tx,tz]=points[i],length=Math.hypot(tx-x,tz-z);
    if(remaining<=length||i===points.length-1){
      const f=Math.min(1,remaining/Math.max(.00001,length));
      return [x+(tx-x)*f,z+(tz-z)*f] as const;
    }
    remaining-=length;
  }
  return points[0];
}
/** Divide the actual village roads into collision-free patrol corridors.
 * Use two pedestrian lanes, never route through houses, fences, the well,
 * or the quest's cellar hatch. Even the outer streets receive inhabitants. */
export function createVillagePatrols(walls:PatrolWall[],count=wanderingVillagerCount-1):VillagePatrol[]{
  const routes:{points:Point[];length:number;street:number;lane:number}[]=[];
  for(const [street,road] of [...villageRoads,bellPath].entries()){
    for(const lane of [-1,1]){
      let points:Point[]=[];
      const finish=()=>{
        let length=0;for(let i=1;i<points.length;i++)length+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
        if(length>=7)routes.push({points,length,street,lane});
        points=[];
      };
      for(let i=1;i<road.length;i++){
        const [x,z]=road[i-1],[tx,tz]=road[i],dx=tx-x,dz=tz-z,d=Math.hypot(dx,dz),steps=Math.ceil(d/.42);
        if(d<.01)continue;
        // A modest offset separates opposite pedestrian streams.
        for(let j=0;j<=steps;j++){
          const px=x+dx*j/steps-dz/d*.54*lane,pz=z+dz*j/steps+dx/d*.54*lane;
          const prev=points.at(-1);
          const safe=patrolPointClear(px,pz,walls)&&(!prev||Math.hypot(px-prev[0],pz-prev[1])<1.6&&patrolPointClear((px+prev[0])/2,(pz+prev[1])/2,walls));
          if(!safe){finish();if(!patrolPointClear(px,pz,walls))continue;}
          const last=points.at(-1);
          if(!last||Math.hypot(px-last[0],pz-last[1])>.06)points.push([px,pz]);
        }
      }
      finish();
    }
  }
  // Alternate streets instead of clustering everybody on the longest road.
  const byStreet=new Map<number,typeof routes>();
  for(const route of routes){const list=byStreet.get(route.street)??[];list.push(route);byStreet.set(route.street,list);}
  for(const list of byStreet.values())list.sort((a,b)=>b.length-a.length||a.lane-b.lane);
  const chosen:typeof routes=[];
  for(let pass=0;chosen.length<count;pass++){
    let added=0;
    for(const list of byStreet.values()){
      if(chosen.length>=count)break;
      if(list[pass]){chosen.push(list[pass]);added++;}
    }
    if(!added)break;
  }
  if(!chosen.length)return [];
  while(chosen.length<count)chosen.push(routes[chosen.length%routes.length]);
  return chosen.map((r,i)=>{
    const start=r.length*(.16+.68*((i*.61803398875+.19)%1));
    return {points:r.points,length:r.length,start,direction:r.lane===-1?1:-1,speed:.82+(i%7)*.055,pause:(i%4)*.43};
  });
}

// A village shares one greeting slot, so the hero is never surrounded by
// everyone at once. Visitors leave and return to exactly their route point.
export class VillageGreetings {
  private active?:VillageGreeting;
  constructor(private walls:PatrolWall[]){}
  claim(greeting:VillageGreeting){
    if(this.active&&this.active!==greeting)return false;
    this.active=greeting;return true;
  }
  release(greeting:VillageGreeting){if(this.active===greeting)this.active=undefined;}
  clear(a:Point,b:Point){
    const steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25));
    for(let i=0;i<=steps;i++){
      const t=i/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
      if(!patrolPointClear(x,z,this.walls))return false;
    }
    return true;
  }
}
export class VillageGreeting {
  private stage:'route'|'approach'|'pause'|'return'='route';
  private origin:Point=[0,0];
  private goal:Point=[0,0];
  private clock=0;
  private cooldown:number;
  constructor(private shared:VillageGreetings,seed:number){
    this.cooldown=2+Math.abs(seed%8);
  }
  cancel(){this.shared.release(this);this.stage='route';}
  update(dt:number,x:number,z:number,yaw:number,px:number,pz:number,speed:number){
    this.cooldown=Math.max(0,this.cooldown-dt);
    const dist=Math.hypot(px-x,pz-z);
    if(this.stage==='route'){
      if(this.cooldown>0||dist<1.6||dist>3.9)return;
      // Only a short, collision-free detour; no chasing across the village.
      const reach=Math.min(2,dist-1.45),goal:Point=[x+(px-x)/dist*reach,z+(pz-z)/dist*reach];
      if(!this.shared.clear([x,z],goal)||!this.shared.claim(this)){this.cooldown=2;return;}
      this.origin=[x,z];this.goal=goal;this.stage='approach';this.clock=5;
    }
    const turn=(tx:number,tz:number)=>{
      const a=Math.atan2(tx-x,tz-z)-yaw;
      const d=Math.atan2(Math.sin(a),Math.cos(a));
      yaw+=Math.max(-dt*4,Math.min(dt*4,d));return Math.abs(d)<.48;
    };
    const result=(moved=0)=>({x,z,yaw,moved});
    if(this.stage==='approach'){
      this.clock-=dt;
      if(dist>5.5||this.clock<=0){this.stage='return';return result();}
      if(dist<=1.45||Math.hypot(this.goal[0]-x,this.goal[1]-z)<.07){this.stage='pause';this.clock=2.2;return result();}
    }
    if(this.stage==='pause'){
      this.clock-=dt;
      if(dist>.25)turn(px,pz);
      if(this.clock<=0||dist>4.5)this.stage='return';
      return result();
    }
    const target=this.stage==='return'?this.origin:this.goal;
    const dx=target[0]-x,dz=target[1]-z,d=Math.hypot(dx,dz);
    if(d<.025&&this.stage==='return'){
      this.cancel();this.cooldown=22;return {x:target[0],z:target[1],yaw,moved:d};
    }
    if(d<.025)return result();
    if(turn(...target)){
      const step=Math.min(d,speed*dt),nx=x+dx/d*step,nz=z+dz/d*step;
      // Returning along the same route is safe even if the hero moves.
      // Stop an approach before walking into the player.
      if(this.stage==='approach'&&Math.hypot(px-nx,pz-nz)<1.25){
        this.stage='pause';this.clock=2.2;return result();
      }
      if(this.stage==='return'&&Math.hypot(px-nx,pz-nz)<.95)return result();
      x=nx;z=nz;return result(step);
    }
    return result();
  }
}
