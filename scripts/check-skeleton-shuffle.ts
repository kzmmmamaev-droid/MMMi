import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {npcBones} from '../src/game/npcMotion';
import {SummonedSkeletonPose} from '../src/game/summonedSkeleton';
import {creatureGait} from '../src/game/creatureGait';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const raw=gunzipSync(Buffer.concat(await Promise.all([0,1,2,3].map(i=>readFile(new URL('../public/assets/summoned-skeleton/part-'+i+'.bin',import.meta.url))))));
const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
const root=new T.Group();root.add(gltf.scene);
const mixer=new T.AnimationMixer(gltf.scene);mixer.clipAction(gltf.animations.find(c=>c.name==='Idle')??gltf.animations[0]).play();mixer.update(0);
const p=new SummonedSkeletonPose(gltf.scene,root);const bones=npcBones(gltf.scene);
for(const speed of [0,.12,.6,1.3,4.2,8]){
 const {travel,distance}=creatureGait(speed,1,true);
 if(speed===.12)assert.ok(speed/distance<1.6,'too many tiny steps at a crawl');let phase=0;
 let min=Infinity,max=-Infinity,spread=0,range=0;
 let prev=new T.Vector3(),last=new T.Vector3();
 for(let i=0;i<120;i++){
  phase+=speed/30/distance*2*Math.PI;
  p.update(i/30,phase,travel,1);
  root.updateMatrixWorld(true);
  const a=bones.get('FootL')!.getWorldPosition(new T.Vector3());
  const b=bones.get('FootR')!.getWorldPosition(new T.Vector3());
  min=Math.min(min,a.y,b.y);max=Math.max(max,a.y,b.y);
  spread=Math.max(spread,Math.abs(a.z-b.z));
  const knee=bones.get('ShinL')!.getWorldPosition(new T.Vector3());
  if(i)range+=knee.distanceTo(prev)+a.distanceTo(last);prev.copy(knee);last.copy(a);
  assert.ok(a.toArray().concat(b.toArray()).every(Number.isFinite));
 }
 assert.ok(range>.005,'skeleton froze at '+speed);
 assert.ok(max-min<.7,'foot overshoot');
 console.log('Skeleton speed',speed,'stride spread',spread.toFixed(3),'foot range',min.toFixed(3),max.toFixed(3),'motion',range.toFixed(3));
}
