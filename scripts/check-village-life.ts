/** Check actual Ravenwood collision geometry, quest visibility and shared NPC loads. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {buildVillage} from '../src/game/village';
import {createVillagePatrols,patrolPointClear,patrolPosition,wanderingVillagerCount} from '../src/game/villagePatrols';
import {storyCompleteStage,village} from '../src/game/camp';

const gradient={addColorStop(){}};
(globalThis as any).document={createElement(){
  const c={width:0,height:0,getContext(){return new Proxy({
    canvas:c,createImageData(w:number,h:number){return {data:new Uint8ClampedArray(w*h*4)};},
    createRadialGradient(){return gradient;},createLinearGradient(){return gradient;},measureText(){return {width:5};}
  },{get(target,key){return (target as any)[key]??(()=>{});}});}};
  return c;
}};
(globalThis as any).Image=class {set src(_:string){}};
const loads=new Map<string,number>();
globalThis.fetch=async input=>{
  const path=String(input).replace(/^\.\/assets\//,'public/assets/');
  loads.set(path,(loads.get(path)??0)+1);
  return new Response(readFileSync(path));
};
// No GPU or browser image decoder is needed for animation/skeleton tests.
// The temple and legacy peasant load separately in the real browser.
GLTFLoader.prototype.load=function(){return undefined as any;};
const parse=GLTFLoader.prototype.parseAsync;
GLTFLoader.prototype.parseAsync=function(raw,path){
  const b=Buffer.from(raw as ArrayBuffer),n=b.readUInt32LE(12),doc=JSON.parse(b.toString('utf8',20,20+n));
  delete doc.images;delete doc.textures;
  for(const m of doc.materials){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;delete m.normalTexture;delete m.occlusionTexture;}
  const j=JSON.stringify(doc),p=Buffer.from(j+' '.repeat((4-Buffer.byteLength(j)%4)%4)),h=Buffer.alloc(20),tail=b.subarray(20+n);
  h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(20+p.length+tail.length,8);h.writeUInt32LE(p.length,12);h.write('JSON',16);
  return parse.call(this,Uint8Array.from(Buffer.concat([h,p,tail])).buffer,path);
};
const root=new T.Group(),vendors=new T.Group(),district=buildVillage(root,()=>0,()=>{},vendors);
const people=root.getObjectByName('Ravenwood walkers')!;
assert.ok(people);
const patrols=createVillagePatrols(district.walls);
assert.equal(patrols.length,wanderingVillagerCount-1);
assert.equal(people.children.length,patrols.length);
for(const [i,p] of patrols.entries()){
  assert.ok(p.length>=7&&p.speed>.7&&p.speed<1.3);
  for(let d=0;d<=p.length;d+=.1){const [x,z]=patrolPosition(p.points,d);assert.ok(patrolPointClear(x,z,district.walls),'unsafe route '+i+' '+[x,z]);}
}
const start=people.children.map(o=>o.position.clone());
assert.ok(Math.min(...start.map(p=>p.x))<70&&Math.max(...start.map(p=>p.x))>144);
assert.ok(Math.min(...start.map(p=>p.z))<-116&&Math.max(...start.map(p=>p.z))>-55);
district.setStage(storyCompleteStage-1);
assert.equal(people.visible,false);assert.equal(vendors.visible,false);
const camera=new T.Vector3(village.x+15,20,village.z+15);
const allReady=()=>people.children.every(o=>{let skin=false;o.traverse(c=>{if(c instanceof T.SkinnedMesh)skin=true;});return skin;});
for(let i=0;i<200&&!allReady();i++)await new Promise(r=>setTimeout(r,20));
assert.ok(allReady(),'NPC assets failed to load');
for(let i=0;i<20;i++)district.update(i/15,village.x,village.z,1/15,camera);
assert.ok(people.children.every((o,i)=>o.position.distanceTo(start[i])<.001),'residents moving before rescue');
district.setStage(storyCompleteStage);
assert.equal(people.visible,true);assert.equal(vendors.visible,true);
const loaded=[...loads.entries()].filter(([k])=>k.includes('/npcs/'));
assert.equal(loaded.length,15);assert.ok(loaded.every(([,n])=>n===1),'duplicate model fetches');
for(let i=0;i<450;i++){
  // The actual village movement and animation controller, with a player at
  // the village center. 30 seconds includes stops, turns and return walks.
  district.update(i/15,village.x,village.z,1/15,camera);
  for(const o of people.children){assert.ok(patrolPointClear(o.position.x,o.position.z,district.walls),'villager hit wall');}
}
const moving=people.children.filter((o,i)=>o.position.distanceTo(start[i])>1).length;
assert.ok(moving>=20,'insufficient roaming population '+moving);
const meshes:T.SkinnedMesh[]=[];
people.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o);});
assert.equal(new Set(meshes.map(m=>m.skeleton)).size,patrols.length);
assert.equal(new Set(meshes.map(m=>m.geometry)).size,patrols.length);
assert.equal(new Set(meshes.map(m=>m.material)).size,5,'materials not shared across NPC types');
console.log(wanderingVillagerCount,'wandering villagers,',moving,'new walkers moved over 1m; quest visibility verified; 5 model loads',patrols.map(p=>Math.round(p.length)));
district.dispose();
