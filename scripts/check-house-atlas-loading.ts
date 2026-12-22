/** Simulate a stale/missing image request, then the successful retry. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {makeHouseKit} from '../src/game/houses';
const grad={addColorStop(){}};
const attempts=new Map<string,number>(),drawn=new Set<string>();
(globalThis as any).document={createElement(){
  const c={width:0,height:0,getContext(){return {
    canvas:c,createImageData(w:number,h:number){return {data:new Uint8ClampedArray(w*h*4)};},
    putImageData(){},createRadialGradient(){return grad;},fillRect(){},
    drawImage(img:{src:string}){if(img.src.includes('house-concepts/'))drawn.add(img.src.split('?')[0]);},
  };}};return c;
}};
(globalThis as any).Image=class{
  onload?:()=>void;onerror?:()=>void;naturalWidth=1024;naturalHeight=1024;
  private url='';
  get src(){return this.url;}
  set src(value:string){
    this.url=value;
    if(!value.includes('house-concepts/'))return;
    const key=value.split('?')[0],count=(attempts.get(key)??0)+1;attempts.set(key,count);
    setTimeout(()=>count===1?this.onerror?.():this.onload?.(),0);
  }
};
const root=new T.Group();
const kit=makeHouseKit(root,()=>{},()=>{},()=>{});
const atlases=new Set<T.Texture>();
root.traverse(o=>{if(o instanceof T.Mesh){
  const map=(o.material as T.MeshStandardMaterial).map;
  if(map?.name.startsWith('house-concept/'))atlases.add(map);
}});
assert.equal(atlases.size,6);
for(let check=0;check<50&&drawn.size<6;check++)await new Promise(r=>setTimeout(r,10));
assert.equal(drawn.size,6,'failed images not recovered');
assert.ok([...attempts.values()].every(n=>n===2));
assert.ok([...atlases].every(t=>t.version>=2),'GPU texture update not marked');
kit.dispose();
console.log('All six reference images recovered after simulated failed initial downloads.');
