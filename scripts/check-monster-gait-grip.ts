/** Check actual exported walk tracks and weapon attachments, not only animation names. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile,readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creatureGait} from '../src/game/creatureGait';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
async function load(kind:string,version:string){
  const dir=new URL('../public/assets/monsters-'+version+'/'+kind+'/',import.meta.url);
  const files=(await readdir(dir)).filter(n=>n.endsWith('.bin')).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  const buf=gunzipSync(Buffer.concat(await Promise.all(files.map(f=>readFile(new URL(f,dir))))));
  const gltf=await new GLTFLoader().parseAsync(Uint8Array.from(buf).buffer,'');
  const bones=new Map<string,T.Bone>();let skin:T.SkinnedMesh|undefined;
  gltf.scene.traverse(o=>{if(o instanceof T.Bone)bones.set(o.name,o);if(o instanceof T.SkinnedMesh)skin=o;});
  assert.ok(skin);
  gltf.scene.updateMatrixWorld(true);
  return {...gltf,bones,skin};
}
function walk(asset:Awaited<ReturnType<typeof load>>){
  const mixer=new T.AnimationMixer(asset.scene),clip=asset.animations.find(c=>c.name==='Walk')!;
  const action=mixer.clipAction(clip).play();action.paused=true;
  return (phase:number)=>{action.time=phase*clip.duration;mixer.update(0);asset.scene.updateMatrixWorld(true);};
}
for(const kind of ['golem','demon','goblin']){
  const stats=[];
  for(const version of kind==='goblin'?['v3','v4']:['v2','v3']){
    const asset=await load(kind,version),height=new T.Box3().setFromObject(asset.scene,true).getSize(new T.Vector3()).y,sample=walk(asset),l=asset.bones.get('FootL')!,r=asset.bones.get('FootR')!;
    let spread=0,min=Infinity,max=-Infinity;
    for(let i=0;i<80;i++){
      sample(i/80);
      const a=l.getWorldPosition(new T.Vector3()),b=r.getWorldPosition(new T.Vector3());
      spread=Math.max(spread,Math.abs(a.z-b.z));min=Math.min(min,a.z);max=Math.max(max,a.z);
    }
    stats.push({spread,span:max-min,height});
  }
  console.log(kind,'foot separation old/new',stats.map(s=>s.spread.toFixed(3)),'travel span',stats.map(s=>s.span.toFixed(3)),'height',stats.map(s=>s.height.toFixed(3)));
  assert.ok(stats[1].spread>stats[0].spread*1.35,kind+' foot reach barely changed');
  const normal=creatureGait(1.8),long=creatureGait(1.8,1,false,kind!=='goblin',kind==='goblin');
  assert.ok(long.distance/normal.distance>=(kind==='goblin'?1.4:2.25)&&long.distance/normal.distance<=3.01);
}
for(const kind of ['wolf','bear']){
 const asset=await load(kind,'v3'),sample=walk(asset);
 const names=['Pelvis','Spine','Chest'];sample(0);
 const start=names.map(n=>asset.bones.get(n)!.quaternion.clone().normalize()),max=names.map(()=>0);
 for(let i=1;i<40;i++){sample(i/40);names.forEach((n,j)=>max[j]=Math.max(max[j],asset.bones.get(n)!.quaternion.clone().normalize().angleTo(start[j])));}
 console.log(kind,'pelvis/spine/chest articulation (degrees)',max.map(a=>T.MathUtils.radToDeg(a).toFixed(2)));
 assert.ok(max.every(a=>a>.025),kind+' torso joint not animated');
}
for(const kind of ['goblin','lich','lich2','orc']){
 const asset=await load(kind,kind==='goblin'?'v4':'v3');
 const weapon=[...asset.bones.values()].find(b=>b.name.startsWith('Weapon'))!;
 assert.ok(weapon?.parent?.name.startsWith('Hand'),kind+' weapon not in hand');
 const bind=weapon.matrix.clone(),joint=asset.skin.skeleton.bones.indexOf(weapon);
 const indices=asset.skin.geometry.getAttribute('skinIndex'),weights=asset.skin.geometry.getAttribute('skinWeight');
 let rigid=0;
 for(let i=0;i<indices.count;i++)for(let j=0;j<4;j++)if(indices.getComponent(i,j)===joint&&weights.getComponent(i,j)>.01){
   assert.ok(weights.getComponent(i,j)>.999,kind+' weapon bends');rigid++;
 }
 assert.ok(rigid>50,kind+' missing weapon geometry');
 for(const clip of asset.animations){
   const mixer=new T.AnimationMixer(asset.scene),action=mixer.clipAction(clip).play();action.paused=true;
   for(let i=0;i<20;i++){action.time=i/20*clip.duration;mixer.update(0);asset.scene.updateMatrixWorld(true);
     assert.ok(weapon.matrix.elements.every((v,j)=>Math.abs(v-bind.elements[j])<.001),kind+' weapon slipped in '+clip.name);}
   mixer.stopAllAction();
 }
 console.log(kind,'rigid weapon in',weapon.parent!.name,rigid,'vertices, all five animations');
}
