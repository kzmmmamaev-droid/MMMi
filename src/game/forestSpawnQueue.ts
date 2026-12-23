import type {EnemySpawnSpec} from './dungeonLayouts';

/** Spatial lazy load: exploration needs only a few nearby monster descriptors,
 * not a scan of thousands of off-screen spawns every frame. */
export class ForestSpawnQueue {
  private buckets=new Map<string,EnemySpawnSpec[]>();
  private count=0;
  private cell=32;
  get length(){return this.count;}
  private key(x:number,z:number){return `${x},${z}`;}
  push(spec:EnemySpawnSpec){
    const key=this.key(Math.floor(spec.x/this.cell),Math.floor(spec.z/this.cell));
    const bucket=this.buckets.get(key)??[];bucket.push(spec);this.buckets.set(key,bucket);this.count++;
  }
  reset(specs:EnemySpawnSpec[]=[]){this.buckets.clear();this.count=0;for(const spec of specs)this.push(spec);}
  takeNear(x:number,z:number,radius:number,budget:number){
    const near:{spec:EnemySpawnSpec;key:string;d2:number}[]=[];
    for(let i=Math.floor((x-radius)/this.cell);i<=Math.floor((x+radius)/this.cell);i++)
      for(let j=Math.floor((z-radius)/this.cell);j<=Math.floor((z+radius)/this.cell);j++){
        const key=this.key(i,j),bucket=this.buckets.get(key);
        if(!bucket)continue;
        for(const spec of bucket){const d2=(spec.x-x)**2+(spec.z-z)**2;if(d2<=radius*radius)near.push({spec,key,d2});}
      }
    near.sort((a,b)=>a.d2-b.d2);
    const chosen=near.slice(0,budget);
    for(const {key,spec} of chosen){
      const bucket=this.buckets.get(key)!;bucket.splice(bucket.indexOf(spec),1);this.count--;
      if(!bucket.length)this.buckets.delete(key);
    }
    return chosen.map(o=>o.spec);
  }
}
