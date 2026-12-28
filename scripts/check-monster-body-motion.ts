import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mountMonsterAvatar,monsterCatalog,type Species} from '../src/game/monsterAvatar';
import {correctGhoulRig} from '../src/game/monsterBodyMotion';
import type {ArticulatedActor} from '../src/game/models';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const native=globalThis.fetch;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/'))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
const raw=gunzipSync(Buffer.concat(await Promise.all(Array.from({length:4},(_,i)=>readFile(new URL('../public/assets/monsters-v2/ghoul/part-'+i+'.bin',import.meta.url))))));
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
let mesh!:T.SkinnedMesh;gltf.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)mesh=o;});
gltf.scene.updateMatrixWorld(true);
const vertex=(i:number)=>mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld);
const before=Array.from({length:mesh.geometry.getAttribute('position').count},(_,i)=>vertex(i));
correctGhoulRig(gltf);gltf.scene.updateMatrixWorld(true);
const maxError=Math.max(...before.map((p,i)=>p.distanceTo(vertex(i))));
assert.ok(maxError<.0005,'rest mesh changed '+maxError);
const weight=mesh.geometry.getAttribute('skinWeight');
for(let i=0;i<weight.count;i++)assert.ok(Math.abs(weight.getX(i)+weight.getY(i)+weight.getZ(i)+weight.getW(i)-1)<.0001);
const bone=(name:string)=>mesh.skeleton.bones.find(b=>b.name===name)!;
for(const side of ['L','R'])assert.ok(bone('UpperArm'+side).getWorldPosition(new T.Vector3()).y>.81,'shoulder pivot remains below mesh');
for(const kind of Object.keys(monsterCatalog) as Species[]){
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();root.add(bodyGroup);bodyGroup.add(dummy);
  const a:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
  const v=mountMonsterAvatar(a,kind);assert.equal(await v.ready,true);
  const skin=a.hitMeshes.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const b=(name:string)=>skin.skeleton.bones.find(b=>b.name===name)!;
  v.animate(1.40,0,0,1);const initial=skin.skeleton.bones.map(b=>b.quaternion.clone());
  v.animate(1.77,0,0,1);assert.ok(skin.skeleton.bones.some((b,i)=>b.quaternion.angleTo(initial[i])>.005),kind+' idle frozen');
  if(kind==='orc'||kind==='demon'){
    const p=(n:string)=>b(n).getWorldPosition(new T.Vector3());
    v.animate(0,Math.PI/2,1,1);root.updateMatrixWorld(true);const l=p('HandL'),r=p('HandR');
    v.animate(0,Math.PI*1.5,1,1);root.updateMatrixWorld(true);
    assert.ok(l.z-p('HandL').z>.35&&p('HandR').z-r.z>.35,kind+' insufficient arm swing');
    console.log(kind,'arm travel',l.z-p('HandL').z,p('HandR').z-r.z);
  }
  v.dispose();
}
globalThis.fetch=native;
console.log('All ten idle motions, heavy arm swings, corrected ghoul bind pose and weights verified.');
