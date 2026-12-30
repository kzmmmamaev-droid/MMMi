import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {splitTreeGeometry,prepareTreeGeometry} from '../src/game/importedTrees';

function loadGeometry(id:string){
  const b=gunzipSync(readFileSync(new URL('../public/assets/settlement-v1/'+id+'-0.bin',import.meta.url)));
  const l=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+l).toString()),bin=b.subarray(28+l);
  const read=(i:number,Type:Float32ArrayConstructor|Uint16ArrayConstructor)=>{
    const a=j.accessors[i],v=j.bufferViews[a.bufferView];return new Type(Uint8Array.from(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)).buffer);
  };
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(read(0,Float32Array),3));g.setAttribute('normal',new T.BufferAttribute(read(1,Float32Array),3));g.setIndex(new T.BufferAttribute(read(3,Uint16Array),1));return g;
}
const source=loadGeometry('trees'),pieces=splitTreeGeometry(source);
assert.equal(pieces.length,3);assert.equal(pieces.reduce((a,g)=>a+g.attributes.position.count,0),source.index!.count,'no faces lost');
for(let i=0;i<3;i++){
  const p=pieces[i];p.computeBoundingBox();const b=p.boundingBox!;assert(b.max.x-b.min.x<.65,'only one tree in each mesh');
  if(i)assert(pieces[i-1].boundingBox!.max.x<b.min.x,'no overlapping groups');
}
for(const piece of [...pieces,loadGeometry('bare')]){
  const t=prepareTreeGeometry(piece),b=t.boundingBox!,size=b.getSize(new T.Vector3()),uv=t.getAttribute('uv'),p=t.getAttribute('position');
  assert(Math.abs(b.min.y)<1e-5&&Math.abs(size.y-8.35)<1e-4);assert(size.x<8&&size.z<8,'single tree proportions');
  assert.equal(uv.count,p.count);assert(Array.from(uv.array).every(Number.isFinite));
  let useful=0;for(let i=0;i<uv.count;i+=3){const area=Math.abs((uv.getX(i+1)-uv.getX(i))*(uv.getY(i+2)-uv.getY(i))-(uv.getY(i+1)-uv.getY(i))*(uv.getX(i+2)-uv.getX(i)));if(area>1e-8)useful++;}
  assert(useful>uv.count/3*.99,'UV coverage on all nondegenerate faces');
  console.log('Tree variant',p.count/3,'triangles, bounds',size.toArray().map(x=>x.toFixed(2)).join(' x '),'m, ground aligned, repeating UVs');
}
console.log('All three original trees separated without clipping branches or losing faces; bare tree also remapped.');

// Exercise the real asynchronous loader and woodland instance batches, not
// only the splitting utility. Mock browser image decoding, retain real GLBs.
const oldFetch=globalThis.fetch;
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:512,height:512,close(){}});
(globalThis as any).document={createElement:()=>{
  const canvas:any={width:512,height:512};
  const context:any=new Proxy({canvas,createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),getImageData:(x:number,y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)})},{get(t,p){return Reflect.get(t,p)??(()=>{});}});
  canvas.getContext=()=>context;return canvas;
}};
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input==='string'&&input.startsWith('./assets/settlement-v1/'))return new Response(readFileSync(new URL('../public/'+input.slice(2),import.meta.url)));
  return oldFetch(input,init);
}) as typeof fetch;
const {woodland}=await import('../src/game/woodland');
const {createWildSurfaces,barkIds}=await import('../src/game/wildMaterials');
const surfaces=createWildSurfaces(),root=new T.Group(),forest=woodland(root,surfaces);
for(let i=0;i<350;i++)forest.add((i%19-9)*2,0,(Math.floor(i/19)-9)*2,8,1);
const update=forest.build();
const counts=[...pieces.map(p=>p.attributes.position.count),loadGeometry('bare').index!.count];
const authored=()=>root.children.filter((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh&&counts.includes(o.geometry.attributes.position.count));
for(let i=0;i<100&&authored().length<12;i++)await new Promise(r=>setTimeout(r,20));
update(1,0,0,new T.Vector3(0,6,12),1);
assert.equal(authored().length,12,'near/far/veil batches for each of the four individual trees');
for(const n of counts){
  const batches=authored().filter(o=>o.geometry.attributes.position.count===n);assert.equal(batches.length,3);assert(batches.some(o=>o.count>0),'visible instance');
  for(const batch of batches){const m=batch.material as T.MeshStandardMaterial;assert(barkIds.some(id=>m.map===surfaces.material(id).map&&m.bumpMap===surfaces.material(id).bumpMap),'existing bark maps used');}
}
forest.dispose();surfaces.dispose();globalThis.fetch=oldFetch;
console.log('Real forest loader creates four independent imported shapes with existing bark maps, including camera fade batches.');
