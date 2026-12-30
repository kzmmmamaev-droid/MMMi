import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {barkIds,timberIds,stoneIds,createWildSurfaces,wildSurfaceIds,stakeSurface} from '../src/game/wildMaterials';
import {buildTribalSettlements} from '../src/game/tribalSettlements';
import {tribalLayouts} from '../src/game/tribalLayout';
import {woodland,TREE_BARK_UV_REPEAT} from '../src/game/woodland';
import {chooseSkeletonWeapon,skeletonWeaponIcons,mountSummonedSkeleton} from '../src/game/summonedSkeleton';
import type {ArticulatedActor} from '../src/game/models';

for(const name of wildSurfaceIds){
  const bytes=await readFile(new URL('../public/assets/wild-materials-v1/'+name+'.webp',import.meta.url));
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');
  assert.ok(bytes.length>10000,name+' texture missing detail');
}
const surfaces=createWildSurfaces(),scene=new T.Group();
const settlement=buildTribalSettlements(scene,()=>0,()=>{},()=>{},surfaces);
const materials=new Set<T.Material>();
scene.traverse(o=>{if(o instanceof T.InstancedMesh&&o.material instanceof T.Material)materials.add(o.material);});
for(const id of wildSurfaceIds){
  const mat=surfaces.material(id);
  assert.ok(mat.map&&mat.bumpMap&&mat.map.wrapS===T.RepeatWrapping);
  assert.ok(materials.has(mat),id+' unused by village meshes');
}
for(const {v,clear} of tribalLayouts)for(const s of [-1,1]){
  assert.ok(clear(v.x+s*v.halfWidth,v.z,.8),'east/west gate blocked');
  assert.ok(clear(v.x,v.z+s*v.halfDepth,.8),'north/south gate blocked');
}
for(const goblin of [false,true]){
  const choices=new Set(Array.from({length:100},(_,i)=>stakeSurface(goblin,i*.63,4,i)));
  assert.ok([...barkIds,...timberIds].every(x=>choices.has(x)));
}

// Verify all three forest silhouettes use distinct detailed maps in each
// near/far/transparent batch; no WebGL renderer is needed for this test.
const oldDocument=globalThis.document;
(globalThis as any).document={createElement:()=>{
  const canvas:any={width:512,height:512};
  const context:any=new Proxy({canvas,
    createImageData:(w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
    getImageData:(x:number,y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)})
  },{get(t,p){return Reflect.get(t,p)??(()=>{});}});
  canvas.getContext=()=>context;return canvas;
}};
assert.equal(TREE_BARK_UV_REPEAT,3);
const forestRoot=new T.Group(),trees=woodland(forestRoot,surfaces);
for(let i=0;i<50;i++)trees.add(i*.45,0,Math.sin(i)*5,8,1);
const update=trees.build();update(0,0,0,new T.Vector3(0,6,9),1);
for(const id of barkIds){
  const map=surfaces.material(id).map;let batches=0,hasVisible=false;
  forestRoot.traverse(o=>{if(o instanceof T.InstancedMesh&&o.material instanceof T.MeshStandardMaterial&&o.material.map===map){batches++;hasVisible||=o.count>0;
    const uv=o.geometry.getAttribute('uv');
    assert.ok(Math.abs((uv.getX(12)-uv.getX(0))-3)<1e-5,id+' tree trunk tiles three times around the circumference');}});
  assert.equal(batches,3*(id===barkIds[0]?3:2),id+' missing near/far/veil material');
  assert.ok(hasVisible);
}
trees.dispose();settlement.dispose();surfaces.dispose();(globalThis as any).document=oldDocument;
console.log('Nine WebP texture files, all nine fence/settlement materials, all three forest bark materials and open gates verified.');

const native=globalThis.fetch;
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!/^\.\/assets\/(weapons-v1|summoned-skeleton)\//.test(input))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
assert.deepEqual([.02,.27,.52,.77].map(x=>chooseSkeletonWeapon(()=>x)),[...skeletonWeaponIcons]);
for(const id of skeletonWeaponIcons){
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group(),pivot=new T.Group();
  root.add(bodyGroup);bodyGroup.add(dummy,pivot);pivot.add(new T.Group());
  const actor:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:pivot,hitMeshes:[]};
  const pose=mountSummonedSkeleton(actor,false,undefined,id);
  const held=()=>{let found:T.Object3D|undefined;root.traverse(o=>{if(o.userData.authoredWeapon===id)found=o;});return found;};
  for(let i=0;i<200&&(bodyGroup.visible||!held());i++)await new Promise(r=>setTimeout(r,15));
  assert.equal(bodyGroup.visible,false,'original skeleton not loaded');
  assert.ok(held(),id+' absent');assert.equal(pose.weaponIcon,id);
  let hand:T.Bone|undefined;root.traverse(o=>{if(o instanceof T.Bone&&o.name.replace(/[._]/g,'')==='HandR')hand=o;});
  assert.ok(hand);
  for(let i=0;i<24;i++){
    pose.animate(i/60,i/24*2*Math.PI,i%2?.6:1,1-i/24);
    root.updateMatrixWorld(true);
    assert.ok(held()!.getWorldPosition(new T.Vector3()).distanceTo(hand.getWorldPosition(new T.Vector3()))<.20,id+' slipped from grip');
  }
  pose.dispose();
}
globalThis.fetch=native;
console.log('All four randomly selectable authored weapons load and follow the real skeleton hand in motion.');
