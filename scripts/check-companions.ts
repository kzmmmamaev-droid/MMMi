/** Headless geometry, texture and gait regression check.
 * node --import tsx scripts/check-companions.ts */
import assert from 'node:assert/strict';
import * as T from 'three';
import {writeFileSync} from 'node:fs';
import {buildCompanion, type Companion} from '../src/game/companions';
import {createCompanionSurfaces} from '../src/game/companionTextures';
import type {DungeonTextureSet} from '../src/game/textures';

const maps=createCompanionSurfaces(8);
for(const [kind,map] of Object.entries(maps)){
  const pixels=map.image.data as Uint8Array;
  assert.equal(pixels.length,256*256*4);
  let min=255,max=0;
  for(let i=0;i<pixels.length;i+=4){min=Math.min(pixels[i],min);max=Math.max(pixels[i],max);}
  assert.ok(max-min>18,kind+' detail missing');
  assert.equal(map.wrapS,T.RepeatWrapping);assert.ok(map.generateMipmaps);
}
const neutral=new T.DataTexture(new Uint8Array([220,220,220,255]),1,1);
neutral.colorSpace=T.SRGBColorSpace;
const textures={companionSurfaces:maps,contactShadow:neutral,warriorLeatherColor:neutral,
  boneColor:neutral,boneBump:neutral,metalColor:neutral,metalBump:neutral,clothColor:neutral,clothBump:neutral} as unknown as DungeonTextureSet;
for(const kind of ['bear','wolf','spirit'] as Companion[]){
  const {actor,animate}=buildCompanion(kind,textures);
  let verts=0,meshes=0, minY=Infinity, maxY=-Infinity;
  actor.bodyGroup.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    meshes++;verts+=o.geometry.getAttribute('position').count;
    for(const attr of ['position','normal','uv','color']){
      const a=o.geometry.getAttribute(attr);assert.ok(a,kind+' missing '+attr);
      for(const value of a.array)assert.ok(Number.isFinite(value),kind+' nonfinite '+attr);
    }
    assert.ok(o.material instanceof T.MeshStandardMaterial,kind+' not lit');
  });
  assert.ok(verts>10000,kind+' missing detail');
  for(let i=0;i<96;i++){
    animate(i/30,i/96*Math.PI*4, i<12?0:1, (i%32)/32);
    actor.root.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(actor.bodyGroup,true);
    minY=Math.min(minY,bounds.min.y);maxY=Math.max(maxY,bounds.max.y);
    assert.ok(bounds.min.y>-.11,kind+' intersects ground '+bounds.min.y);
    assert.ok(bounds.max.y<2.65,kind+' unexpectedly tall '+bounds.max.y);
  }
  if(process.env.COMPANION_PREVIEW){
    animate(.4,.6,.35,.8);actor.root.updateMatrixWorld(true);
    const frame:unknown[]=[];
    actor.bodyGroup.traverse(o=>{
      if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return;
      const pos=o.geometry.getAttribute('position'),normal=o.geometry.getAttribute('normal'),color=o.geometry.getAttribute('color'),uv=o.geometry.getAttribute('uv');
      const p:number[]=[],n:number[]=[],c:number[]=[],u:number[]=[];
      const normMatrix=new T.Matrix3().getNormalMatrix(o.matrixWorld);
      for(let i=0;i<pos.count;i++){
        p.push(...new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).toArray());
        n.push(...new T.Vector3().fromBufferAttribute(normal,i).applyMatrix3(normMatrix).normalize().toArray());
        c.push(color.getX(i),color.getY(i),color.getZ(i));u.push(uv.getX(i),uv.getY(i));
      }
      const mapName=Object.entries(maps).find(([,v])=>v===o.material.map)?.[0]??null;
      frame.push({p,n,c,u,mapName});
    });
    writeFileSync('/tmp/companion-'+kind+'.json',JSON.stringify(frame));
  }
  console.log(kind,meshes,'batched meshes',verts,'vertices', 'vertical bounds',minY.toFixed(3),maxY.toFixed(3));
}
if(process.env.COMPANION_PREVIEW)for(const [name,map] of Object.entries(maps))writeFileSync('/tmp/'+name+'.rgba',map.image.data as Uint8Array);

// Exercise the actual summon path with the shipped wolf rig, including
// the async replacement of the canine fallback and repeat summon healing.
const {DungeonEngine}=await import('../src/game/DungeonEngine');
const {HERO_CLASSES}=await import('../src/game/types');
const {familiars}=await import('../src/game/companions');
const {readFile}=await import('node:fs/promises');
assert.equal(HERO_CLASSES.rogue.skills.skill4?.name,'Лесной волк');
assert.equal(familiars.wolf.name,'Волк');
assert.equal(familiars.wolf.hp,88);
assert.equal(familiars.wolf.speed,8.5);
const nativeFetch=globalThis.fetch;
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async(blob:Blob)=>{
  const raw=new Uint8Array(await blob.arrayBuffer());
  assert.equal(raw[0],0xff);assert.equal(raw[1],0xd8);
  return {width:1024,height:1024,close(){}};
};
const requested:string[]=[];
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/monsters-v3/wolf/'))return nativeFetch(input,init);
  requested.push(input);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
const scene=new T.Group();
const engine=Object.assign(Object.create(DungeonEngine.prototype),{
  textures,allies:[],level:1,playerYaw:0,nextEntityId:1,
  getEffectiveAttackDamage:()=>20,
  placeAlly(a:any){scene.add(a.actor.root);},
  spawnParticles(){},spawnRingWave(){},
});
try{
  engine.summon('wolf',1);
  assert.equal(engine.allies.length,1);
  const a=engine.allies[0];
  assert.equal(a.kind,'wolf');
  assert.equal(a.maxHp,103);
  assert.equal(a.speed,8.5);
  for(let i=0;i<200&&a.actor.bodyGroup.visible;i++)await new Promise(r=>setTimeout(r,20));
  assert.equal(a.actor.bodyGroup.visible,false,'Wolf asset did not replace fallback');
  assert.equal(requested.length,4,'Unexpected wolf asset requests');
  const skin=a.actor.hitMeshes.find((m:T.Mesh)=>m instanceof T.SkinnedMesh) as T.SkinnedMesh|undefined;
  assert.ok(skin,'Wolf must use a skinned model');
  assert.ok((skin.material as T.MeshStandardMaterial).map,'Wolf missing original texture');
  a.animate(.2,0,0,1);
  const rest=skin.skeleton.bones.map(b=>b.quaternion.clone());
  a.animate(.6,Math.PI/2,1,1);
  assert.ok(skin.skeleton.bones.some((b,i)=>b.quaternion.angleTo(rest[i])>.001),'Wolf gait not animated');
  a.hp=1;engine.summon('wolf',1);
  assert.equal(engine.allies.length,1,'Repeat summon duplicated wolf');
  assert.equal(a.hp,a.maxHp);
  a.visualDispose();
  console.log('Rogue wolf: actual textured model, animation, unchanged stats and healing verified.');
}finally{
  globalThis.fetch=nativeFetch;
}
