import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {NpcMotion,npcBones} from '../src/game/npcMotion';
import {prepareNpcMaterials} from '../src/game/npcMaterials';

(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
(globalThis as any).ProgressEvent=class {};
const loader=new GLTFLoader();
const v=()=>new T.Vector3();
for(let id=0;id<6;id++){
  let gltf;
  if(id===5){
    const base=new URL('../public/assets/peasant/',import.meta.url);
    const json=JSON.parse(await readFile(new URL('peasant.gltf',base),'utf8'));
    for(const b of json.buffers)b.uri='data:application/octet-stream;base64,'+(await readFile(new URL(b.uri,base))).toString('base64');
    gltf=await loader.parseAsync(JSON.stringify(json),'');
  }else{
    const raw=gunzipSync(Buffer.concat(await Promise.all([0,1,2].map(i=>readFile(new URL('../public/assets/npcs/npc-'+id+'-'+i+'.bin',import.meta.url))))));
    gltf=await loader.parseAsync(Uint8Array.from(raw).buffer,'');
  }
  const model=gltf.scene,anchor=new T.Group();anchor.rotation.y=.72;anchor.scale.setScalar(.94);anchor.add(model);anchor.updateMatrixWorld(true);
  const mesh=model.getObjectsByProperty('isSkinnedMesh',true)[0] as T.SkinnedMesh;
  const bones=npcBones(model),idle=id===5?gltf.animations.find(a=>a.name==='Idle')!:gltf.animations.at(-1)!;
  const mixer=new T.AnimationMixer(model);mixer.clipAction(idle).play();mixer.update(0);
  prepareNpcMaterials(model,id);
  const pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv.clone(),color=(mesh.material as T.MeshStandardMaterial).map;
  const originalKnee=new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bones.get('ShinL')!)].clone().invert());
  const motion=new NpcMotion(model,anchor,.4,id<5?id:undefined);
  const correctedKnee=new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bones.get('ShinL')!)].clone().invert());
  assert.ok(correctedKnee.y-originalKnee.y>.08,'knee raised to anatomical position');
  assert.equal((mesh.material as T.MeshStandardMaterial).map,color);
  assert.deepEqual(mesh.geometry.attributes.uv.array,uv.array);
  const weights=mesh.geometry.attributes.skinWeight,inds=mesh.geometry.attributes.skinIndex;
  const names=mesh.skeleton.bones.map(b=>b.name.replace(/[._]/g,''));
  let clothCount=0,crossed=0;
  for(let i=0;i<pos.count;i++){
    let sum=0;
    for(let k=0;k<4;k++){
      const w=weights.getComponent(i,k),name=names[inds.getComponent(i,k)];sum+=w;
      if(w>.02&&name?.startsWith('NpcCloth'))clothCount++;
      if(w>.02&&pos.getY(i)<.09&&Math.abs(pos.getX(i))>.035&&name?.endsWith(pos.getX(i)>0?'R':'L'))crossed++;
    }
    assert.ok(Math.abs(sum-1)<.00001);
  }
  assert.equal(crossed,0,'feet not attached to opposite leg');
  if(id===1||id===2||id===4)assert.ok(clothCount>100);
  if(id===1||id===4)assert.equal((mesh.material as T.MeshStandardMaterial).metalness,0);
  const lengths=new Map<string,number>(),kneeFlex:number[]=[];
  let minFoot=Infinity,maxFoot=-Infinity;
  for(let frame=0;frame<100;frame++){
    motion.reset();mixer.update(.04);motion.update(.04,frame<12||frame>85?0:.04);
    anchor.updateMatrixWorld(true);mesh.skeleton.update();
    for(const side of ['L','R']){
      const hip=anchor.worldToLocal(bones.get('Thigh'+side)!.getWorldPosition(v())),knee=anchor.worldToLocal(bones.get('Shin'+side)!.getWorldPosition(v())),ankle=anchor.worldToLocal(bones.get('Foot'+side)!.getWorldPosition(v()));
      const a=hip.distanceTo(knee),b=knee.distanceTo(ankle);
      if(!lengths.has(side))lengths.set(side,a+b);
      assert.ok(Math.abs(a+b-lengths.get(side)!)<.00005);
      const flex=Math.PI-knee.clone().sub(hip).negate().angleTo(ankle.clone().sub(knee));
      assert.ok(Number.isFinite(flex)&&flex>=0&&flex<1.8);
      kneeFlex.push(flex);
      assert.ok(Math.abs(ankle.x-(side==='L'?1:-1)*Math.abs(ankle.x))<.0001,'feet on own side');
      minFoot=Math.min(minFoot,ankle.y);maxFoot=Math.max(maxFoot,ankle.y);
      // The forward-facing knee must stay in the sagittal plane, not twist sideways.
      const mid=hip.clone().lerp(ankle,a/(a+b));
      assert.ok(knee.z>=mid.z-.035,'knee bends forward');
    }
    for(let i=0;i<pos.count;i+=151)assert.ok(mesh.getVertexPosition(i,v()).toArray().every(Number.isFinite));
  }
  assert.ok(maxFoot-minFoot>.035,'swing foot lifts');
  console.log('NPC',id,'corrected knee',correctedKnee.y.toFixed(3),'cloth weights',clothCount,'ankle range',minFoot.toFixed(3),maxFoot.toFixed(3),'max flex',Math.max(...kneeFlex).toFixed(2));
}
