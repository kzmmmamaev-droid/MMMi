/** Verify the shipped, textured GLBs and real gameplay replacement path.
 * Run with: node --import tsx scripts/check-monster-assets.ts
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {mountMonsterAvatar,preloadMonsterAssets,importedMonsterSpecies,monsterCatalog,type Species} from '../src/game/monsterAvatar';
import type {ArticulatedActor} from '../src/game/models';

const nativeFetch=globalThis.fetch;
const requests=new Map<string,number>();
// Exercise mobile gzip fallback and reload-on-failure, without needing WebGL.
(globalThis as any).self=globalThis;
(globalThis as any).DecompressionStream=undefined;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!/^\.\/assets\/monsters-v[234]\//.test(input))return nativeFetch(input,init);
  requests.set(input,(requests.get(input)??0)+1);
  if(input.endsWith('golem/part-0.bin')&&requests.get(input)===1)return new Response('temporary failure',{status:503});
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
(globalThis as any).createImageBitmap=async(blob:Blob)=>{
  const raw=new Uint8Array(await blob.arrayBuffer());
  assert.equal(raw[0],0xff);assert.equal(raw[1],0xd8);
  return {width:1024,height:1024,close(){}};
};
function actor(scale:number,nested=false):ArticulatedActor{
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group(),hpBarGroup=new T.Group();
  root.position.set(13,2,7);root.rotation.y=1.2;root.scale.setScalar(.86);
  root.add(bodyGroup);bodyGroup.add(dummy);bodyGroup.scale.setScalar(scale);
  if(nested){const pivot=new T.Group();pivot.position.y=2.08;root.add(pivot);pivot.add(hpBarGroup);}
  else root.add(hpBarGroup);
  return {root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[],hpBarGroup};
}
const preloaded=await preloadMonsterAssets();
assert.ok(preloaded.every(r=>r.status==='fulfilled'),'preload or gzip fallback failed');
assert.equal(requests.get('./assets/monsters-v3/golem/part-0.bin'),2,'failed part was not retried');
assert.equal(importedMonsterSpecies('boss','blood_archdemon'),'demon');
for(const kind of Object.keys(monsterCatalog) as Species[]){
  const scale=1.1;
  const a=actor(scale),b=actor(scale,kind==='bear');
  const first=mountMonsterAvatar(a,kind),second=mountMonsterAvatar(b,kind,false,kind==='bear'?1.66:undefined);
  assert.equal(await first.ready,true);assert.equal(await second.ready,true);
  assert.equal(a.bodyGroup.visible,false);assert.equal(b.bodyGroup.visible,false);
  const skin=a.hitMeshes[0],other=b.hitMeshes[0];
  assert.ok(skin instanceof T.SkinnedMesh&&other instanceof T.SkinnedMesh,kind+' did not replace fallback with skinned model');
  assert.equal(skin.geometry,other.geometry);assert.notEqual(skin.skeleton,other.skeleton);assert.notEqual(skin.material,other.material);
  assert.ok((skin.material as T.MeshStandardMaterial).map,kind+' missing texture');
  if(kind==='bear')assert.equal(b.hpBarGroup!.position.y,0,'companion health bar shifted twice');
  const rest=skin.skeleton.bones.map(b=>b.quaternion.clone());
  first.animate(.6,Math.PI/2,1,1);
  assert.ok(skin.skeleton.bones.some((b,i)=>b.quaternion.angleTo(rest[i])>.001),kind+' failed motion');
  const posed=skin.skeleton.bones.map(b=>b.quaternion.clone());
  second.animate(.6,0,0,1);
  assert.ok(skin.skeleton.bones.every((b,i)=>b.quaternion.clone().normalize().angleTo(posed[i].clone().normalize())<.0001),kind+' animation leaked between instances');
  let low=Infinity,high=-Infinity;
  for(const [phase,w,swing,hurt,wind] of [[0,0,1,0,0],[1.6,1,1,0,0],[0,0,1,0,.9],[0,0,0,0,0],[0,0,1,.8,0]]){
    for(let i=0;i<5;i++)first.animate(.7,phase,w,swing,hurt,wind);
    a.root.updateMatrixWorld(true);
    let min=Infinity,max=-Infinity;
    const pos=new T.Vector3(),matrix=new T.Matrix4().copy(a.root.matrixWorld).invert().multiply(skin.matrixWorld);
    for(let i=0;i<skin.geometry.getAttribute('position').count;i++){
      skin.getVertexPosition(i,pos).applyMatrix4(matrix);
      assert.ok(Number.isFinite(pos.y));
      if(!['goblin','lich','lich2','orc'].includes(kind))min=Math.min(min,pos.y);
      else if(skin.geometry.getAttribute('position').getY(i)<.12)min=Math.min(min,pos.y);
      max=Math.max(max,pos.y);
    }
    low=Math.min(low,min);high=Math.max(high,max);
    assert.ok(Math.abs(min)<.18,kind+' ground contact outside tolerance '+min);
  }
  console.log(kind,'textured skin mounted:',skin.skeleton.bones.length,'bones, feet min',low.toFixed(3),'height max',high.toFixed(3));
  second.dispose();assert.equal(a.hitMeshes[0],skin);
  first.dispose();
}
globalThis.fetch=nativeFetch;
console.log('All ten imported avatars, cached independent instances and mobile retry/decode passed.');
