import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {tribalLayouts} from '../src/game/tribalLayout';
import {tribalHouseAssets} from '../src/game/tribalHouseAssets';
import {buildTribalSettlements} from '../src/game/tribalSettlements';
const native=globalThis.fetch;
(globalThis as any).self=globalThis;
let images=0;
(globalThis as any).createImageBitmap=async(blob:Blob)=>{
  const raw=new Uint8Array(await blob.arrayBuffer());
  assert.equal(raw[0],0xff);assert.equal(raw[1],0xd8);
  images++;
  return {width:1024,height:1024,close(){}};
};
const requested:string[]=[];
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/tribal-houses-v1/'))return native(input,init);
  requested.push(input);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
const scene=new T.Group(),occ:T.Mesh[][]=[];
const settlement=buildTribalSettlements(scene,()=>.35,()=>{},m=>occ.push(m));
function imported(){
  const houses:T.Group[]=[];scene.traverse(o=>{if(o instanceof T.Group&&o.name.startsWith('Tribal house '))houses.push(o);});return houses;
}
async function waitFor(n:number){
  for(let i=0;i<150&&imported().length<n;i++)await new Promise(r=>setTimeout(r,40));
  assert.equal(imported().length,n);
}
try{
  settlement.update(0,0,0,0);
  assert.equal(requested.length,0,'assets should load only near settlements');
  for(const [index,l] of tribalLayouts.entries()){
    const kinds=l.v.id==='goblin'?[1,3,5,7,10]:[2,4,6,8,9];
    assert.deepEqual([...new Set(l.houses.map(h=>h.model))].sort((a,b)=>a-b),kinds);
    for(const h of l.houses){
      const size=tribalHouseAssets[h.model].size;
      assert.ok(Math.abs(h.height/h.w-size[1]/size[0])<.0001,'preserve house proportions');
      assert.ok(!l.clear(h.x,h.z,0),'house center solid');
      assert.ok(h.height>2);
    }
    for(let i=0;i<l.houses.length;i++)for(let j=i+1;j<l.houses.length;j++){
      const a=l.houses[i],b=l.houses[j];
      assert.ok(Math.abs(a.x-b.x)>(a.w+b.w)/2+.35||Math.abs(a.z-b.z)>(a.d+b.d)/2+.35,'houses too close');
    }
    for(const s of [-1,1]){
      assert.ok(l.clear(l.v.x+s*l.v.halfWidth,l.v.z,.8),'east/west gate');
      assert.ok(l.clear(l.v.x,l.v.z+s*l.v.halfDepth,.8),'north/south gate');
    }
    assert.ok(l.clear(l.boss.x,l.boss.z,1.5));
    assert.equal(l.fences.length,16);assert.ok(l.fences.every(f=>f.x1!==f.x2&&f.z1!==f.z2));
    assert.ok(l.guards.every(g=>l.clear(g.x,g.z,1.35)));
    settlement.update(1,l.v.x,l.v.z,0);await waitFor((index+1)*l.houses.length);
    assert.deepEqual([...new Set(requested.map(u=>Number(u.split('/')[3])))].sort((a,b)=>a-b),index===0?kinds:[1,2,3,4,5,6,7,8,9,10]);
    for(const h of l.houses){
      const root=imported().find(r=>r.position.x===h.x&&r.position.z===h.z)!;assert.ok(root);
      assert.equal(root.rotation.y,h.front>0?0:Math.PI);
      const b=new T.Box3().setFromObject(root,true),s=b.getSize(new T.Vector3());
      assert.ok(Math.abs(s.x-h.w)<.01&&Math.abs(s.y-h.height)<.01&&Math.abs(s.z-h.d)<.01);
      assert.ok(Math.abs(b.min.y-.325)<.002,'house is grounded');
      root.traverse(o=>{if(o instanceof T.Mesh){
        assert.ok(o.material instanceof T.MeshStandardMaterial&&o.material.map);
        assert.ok(o.castShadow&&o.receiveShadow);
        assert.ok(o.geometry.attributes.position.count>1000);
        const p=o.geometry.attributes.position;
        for(const v of p.array)assert.ok(Number.isFinite(v));
      }});
    }
    console.log(l.v.id,l.houses.length,'textured houses, all five styles, clear gates and patrols, exact scale');
  }
  assert.equal(occ.length,24);
  assert.equal(new Set(occ.flat().map(m=>m.material)).size,24,'independent camera transparency');
  assert.equal(images,20,'textures loaded once per style');
  assert.equal(new Set(requested).size,Object.values(tribalHouseAssets).reduce((n,a)=>n+a.parts,0));
  assert.equal(requested.length,new Set(requested).size,'each asset part fetched only once');
  console.log('Both villages mounted correctly, independent occlusion materials, all packaged textures loaded once.');
}finally{settlement.dispose();globalThis.fetch=native;}
