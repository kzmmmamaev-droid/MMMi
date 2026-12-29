import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {NpcMotion,npcBones} from '../src/game/npcMotion';

(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const bytes=gunzipSync(Buffer.concat(await Promise.all([0,1,2].map(i=>readFile(new URL('../public/assets/npcs/npc-2-'+i+'.bin',import.meta.url))))));
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
const model=gltf.scene,anchor=new T.Group();anchor.rotation.y=.72;anchor.add(model);anchor.updateMatrixWorld(true);
const bones=npcBones(model);
const mesh=model.getObjectsByProperty('isSkinnedMesh',true)[0] as T.SkinnedMesh;
const idle=gltf.animations.at(-1)!;
const mixer=new T.AnimationMixer(model);mixer.clipAction(idle).play();mixer.update(0);
const before=new Map(['L','R'].map(side=>[side,mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(bones.get('Hand'+side)!)].clone()]));
const motion=new NpcMotion(model,anchor,0,2);
for(const side of ['L','R']){
  const j=mesh.skeleton.bones.indexOf(bones.get('Hand'+side)!);
  const old=before.get(side)!.clone().invert(),updated=mesh.skeleton.boneInverses[j].clone().invert();
  assert.ok(new T.Vector3().setFromMatrixPosition(old).distanceTo(new T.Vector3().setFromMatrixPosition(updated))>.13);
}
// Measure the actual deformed palm, not the nominal bone axis.
for(let frame=0;frame<50;frame++){
  motion.reset();mixer.update(.1);motion.update(.1,frame>=25?.10:0);
  anchor.updateMatrixWorld(true);mesh.skeleton.update();
  for(const side of ['L','R']){
    const hand=bones.get('Hand'+side)!,fore=bones.get('Forearm'+side)!;
    const wrist=hand.getWorldPosition(new T.Vector3()),direction=wrist.clone().sub(fore.getWorldPosition(new T.Vector3())).normalize();
    const j=mesh.skeleton.bones.indexOf(hand),pos=mesh.geometry.attributes.position,inds=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
    const toHand=mesh.skeleton.boneInverses[j].clone().multiply(mesh.bindMatrix),center=new T.Vector3();
    let count=0;
    for(let i=0;i<pos.count;i++)for(let k=0;k<4;k++){
      if(inds.getComponent(i,k)!==j||weights.getComponent(i,k)<.9)continue;
      const bind=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(toHand);
      if(bind.y>.04&&bind.y<.08){center.add(mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld));count++;}
      break;
    }
    assert.ok(count>4);
    const palm=center.multiplyScalar(1/count).sub(wrist);
    assert.ok(palm.length()<.10&&palm.length()>.025);
    assert.ok(palm.normalize().dot(direction)>.96,'palm should follow forearm without a wrist kink');
    // Corrected position is a fixed offset, not accumulated over frames.
    const adjusted=hand.position.clone();motion.reset();
    assert.ok(adjusted.distanceTo(hand.position)>.13&&adjusted.distanceTo(hand.position)<.17);
    // Reset restores both hands; reapply pose before measuring the other side.
    motion.update(0);
    anchor.updateMatrixWorld(true);mesh.skeleton.update();
  }
}
console.log('Verified actual blacksmith model: corrected wrist pivots and aligned skinned palms through idle and walking.');
// Walking adds a pelvis twist and an opposing shoulder twist to the idle
// clip. The leg solver still retains the original bone lengths.
let twistSamples=0,minHip=Infinity,maxHip=-Infinity;
for(let frame=0;frame<36;frame++){
  motion.reset();mixer.update(.06);anchor.updateMatrixWorld(true);
  const hips=bones.get('Hips')!,chest=bones.get('Chest')!;
  const beforeH=hips.getWorldQuaternion(new T.Quaternion()),beforeC=chest.getWorldQuaternion(new T.Quaternion());
  const thigh=bones.get('ThighL')!,shin=bones.get('ShinL')!,foot=bones.get('FootL')!;
  const len=thigh.getWorldPosition(new T.Vector3()).distanceTo(shin.getWorldPosition(new T.Vector3()))+
    shin.getWorldPosition(new T.Vector3()).distanceTo(foot.getWorldPosition(new T.Vector3()));
  motion.update(.06,.054);anchor.updateMatrixWorld(true);
  const yawDelta=(b:T.Bone,before:T.Quaternion)=>{
    const q=b.getWorldQuaternion(new T.Quaternion()).multiply(before.clone().invert());
    return new T.Euler().setFromQuaternion(q,'YXZ').y;
  };
  const h=yawDelta(hips,beforeH),c=yawDelta(chest,beforeC);
  minHip=Math.min(minHip,h);maxHip=Math.max(maxHip,h);
  if(Math.abs(h)>.06&&h*c<0)twistSamples++;
  const after=thigh.getWorldPosition(new T.Vector3()).distanceTo(shin.getWorldPosition(new T.Vector3()))+
    shin.getWorldPosition(new T.Vector3()).distanceTo(foot.getWorldPosition(new T.Vector3()));
  assert.ok(Math.abs(after-len)<.00001);
}
assert.ok(minHip<-.08&&maxHip>.08&&twistSamples>8,'hips and shoulders should counter-rotate');
console.log('Verified counter-rotation of pelvis and shoulders and preserved leg lengths.');
