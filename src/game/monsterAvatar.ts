import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import type {ArticulatedActor,BossArchetypeId,EnemyKind} from './models';

import {monsterAssetParts as assets,monsterAssetRevision} from './monsterAssetParts';
import {normalizedCreatureStride} from './creatureGait';
import {isQuadruped} from './quadrupedGait';
import {QuadrupedRig} from './quadrupedRig';
import {HumanoidStrikeRig} from './humanoidStrikeRig';
import {correctGhoulRig,MonsterBodyMotion} from './monsterBodyMotion';
import {spiderBitePose,type MeleeFrame} from './heroCombatPose';
export type Species=keyof typeof assets;
export const monsterCatalog:Record<Species,{name:string,height:number}> = {
  goblin:{name:'Гоблин',height:1.35},wolf:{name:'Волк',height:1.15},
  bear:{name:'Медведь',height:1.36},spider:{name:'Паук',height:.90},
  ghoul:{name:'Гуль',height:1.67},orc:{name:'Орк',height:1.75},
  golem:{name:'Голем',height:1.90},demon:{name:'Демон',height:1.75},
  lich:{name:'Лич',height:1.78},lich2:{name:'Лич-колдун',height:1.78},
};
const enemyModels: Record<EnemyKind,Species> = {
  skeleton:'ghoul',knight:'orc',wraith:'lich',brute:'orc',goblin:'goblin',
  ratman:'goblin',kobold:'lich2',ogre:'orc',spider:'spider',beetle:'spider',
  imp:'demon',wolf:'wolf',bear:'bear',demon:'demon',golem:'golem',
  gargoyle:'golem',sentinel:'orc',mimic:'spider',mushroom:'golem',
  toad:'spider',leshy:'lich2',cultist:'lich',boss:'demon',
};
const bossModels: Record<BossArchetypeId,Species> = {
  bone_reaper:'lich',ash_inquisitor:'lich2',plague_colossus:'ghoul',
  iron_tyrant:'golem',blood_archdemon:'demon',
};
const pending=new Map<Species,Promise<GLTF>>();
const restBounds=new Map<Species,T.Box3>();
const M=T.MathUtils;
export function importedMonsterSpecies(kind:EnemyKind,boss?:BossArchetypeId):Species{
  return kind==='boss'&&boss?bossModels[boss]:enemyModels[kind];
}
function loadMonster(kind:Species):Promise<GLTF>{
  const cached=pending.get(kind);if(cached)return cached;
  async function attempt(retry:boolean){
    const parts=await Promise.all(Array.from({length:assets[kind]},async(_,i)=>{
      const response=await fetch('./assets/monsters-'+monsterAssetRevision(kind)+'/'+kind+'/part-'+i+'.bin',retry?{cache:'reload'}:undefined);
      if(!response.ok)throw Error('Monster asset HTTP '+response.status);
      return response.arrayBuffer();
    }));
    const compressed=new Blob(parts);
    let raw:ArrayBuffer;
    // Some mobile browsers have no native streaming gzip support.
    // The bundled inflater also handles a failed native decode.
    try{
      raw=await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }catch{
      const data=gunzipSync(new Uint8Array(await compressed.arrayBuffer()));
      raw=Uint8Array.from(data).buffer;
    }
    const gltf=await new GLTFLoader().parseAsync(raw,'');
    if(!['Idle','Creep','Walk','Attack','Hurt'].every(n=>gltf.animations.some(c=>c.name===n)))throw Error('Incomplete monster animations');
    if(kind==='ghoul')correctGhoulRig(gltf);
    return gltf;
  }
  const promise=attempt(false).catch(()=>attempt(true)).catch(error=>{pending.delete(kind);throw error;});
  pending.set(kind,promise);return promise;
}
export function preloadMonsterAssets(){return Promise.allSettled((Object.keys(assets) as Species[]).map(loadMonster));}
type Contact={mesh:T.SkinnedMesh,index:number};
// Select actual sole vertices, not a generic bounding box, to keep the feet
// near the ground in the creature's asymmetric source pose.
function soleContacts(mesh:T.SkinnedMesh,kind:Species){
  const pos=mesh.geometry.getAttribute('position'),ix=mesh.geometry.getAttribute('skinIndex'),wt=mesh.geometry.getAttribute('skinWeight');
  const groups=new Map<string,{index:number,y:number}[]>();
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);if(y>.21)continue;
    let name='',weight=0;
    for(let j=0;j<4;j++){
      const n=mesh.skeleton.bones[ix.getComponent(i,j)]?.name??'';
      if(/Foot|Paw|Tip|Hem/.test(n)&&wt.getComponent(i,j)>weight){weight=wt.getComponent(i,j);name=n;}
    }
    if(!name||weight<.2)continue;
    const set=groups.get(name)??[];set.push({index:i,y});groups.set(name,set);
  }
  return [...groups.values()].flatMap(g=>g.sort((a,b)=>a.y-b.y).slice(0,10).map(({index})=>({mesh,index})));
}
export function mountMonsterAvatar(actor:ArticulatedActor,kind:Species,isBoss=false,heightOverride?:number){
  let disposed=false,wrapper:T.Group|undefined,mixer:T.AnimationMixer|undefined;
  const ownedMaterials=new Set<T.Material>(),skins=new Set<T.Skeleton>();
  const actions=new Map<string,T.AnimationAction>(),contacts:Contact[]=[];
  const point=new T.Vector3(),inverse=new T.Matrix4(),local=new T.Matrix4();
  let groundOffset=0,quadRig:QuadrupedRig|undefined,slashRig:HumanoidStrikeRig|undefined;
  let lastStrike:MeleeFrame|undefined,bodyMotion:MonsterBodyMotion|undefined;
  const spiderLegs:{upper:T.Bone,middle?:T.Bone,side:number,front:boolean}[]=[];
  let spiderHead:T.Bone|undefined;
  const spiderClipPose=new Map<T.Bone,T.Quaternion>();
  const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0),turn=new T.Quaternion();
  let lastTime=0,lastPhase=0,lastTravel=0,lastSwing=1,lastHurt=0,lastWindup=0,lastStride:number|undefined;
  function sample(name:string,time:number,weight:number){
    const action=actions.get(name);if(!action)return;
    action.time=M.clamp(time,0,Math.max(0,action.getClip().duration-.0001));
    action.setEffectiveWeight(weight);
  }
  function update(t:number,phase:number,travel:number,swing:number,hurt=0,windup=0,strideRatio?:number,strike?:MeleeFrame){
    lastTime=t;lastPhase=phase;lastTravel=travel;lastSwing=swing;lastHurt=hurt;lastWindup=windup;lastStride=strideRatio;lastStrike=strike;
    if(!wrapper||!mixer)return;
    const walking=M.clamp(strike?0:travel,0,1),{active,full}=normalizedCreatureStride(walking),impact=1-M.clamp(swing,0,1);
    const bite=strike&&kind==='spider'?spiderBitePose(strike.progress):undefined;
    const atk=bite?bite.weight:strike&&(quadRig||slashRig)?0:impact>0?M.smoothstep(impact,0,.24):M.smoothstep(windup,0,.22);
    const pain=M.clamp(hurt,0,1)*.52*(1-atk);
    const base=1-atk-pain;
    const cycle=M.euclideanModulo(phase/(Math.PI*2),1);
    bodyMotion?.restore();quadRig?.restoreClip();slashRig?.restoreClip();
    for(const [bone,q] of spiderClipPose)bone.quaternion.copy(q);
    spiderClipPose.clear();
    sample('Idle',M.euclideanModulo(t,actions.get('Idle')?.getClip().duration??1),quadRig?base:base*(1-active));
    sample('Creep',cycle,quadRig?0:base*active*(1-full));
    sample('Walk',cycle,quadRig?0:base*active*full);
    sample('Attack',bite?.04:impact>0?.5+.499*swing:.375*windup,atk);
    sample('Hurt',.25,pain);
    mixer.update(0);
    const airborne=quadRig?.apply(t,phase,walking,base,strideRatio,strike)??false;
    if(strike)slashRig?.apply(strike);
    wrapper.rotation.x=bite?.pitch??0;
    if(bite){
      for(const {upper,middle,side,front} of spiderLegs){
        spiderClipPose.set(upper,upper.quaternion.clone());
        if(middle)spiderClipPose.set(middle,middle.quaternion.clone());
        // Symmetric reach with the front pair, rear legs propel the leap.
        upper.quaternion.premultiply(turn.setFromAxisAngle(yAxis,-side*(front?.30:.12)*bite.leap));
        upper.quaternion.premultiply(turn.setFromAxisAngle(xAxis,front?-.34*bite.leap+.18*bite.bite:.15*bite.load-.18*bite.leap));
        if(middle)middle.quaternion.multiply(turn.setFromAxisAngle(xAxis,side*(.21*bite.load+.18*bite.leap)));
      }
      if(spiderHead)spiderClipPose.set(spiderHead,spiderHead.quaternion.clone());
      spiderHead?.quaternion.premultiply(turn.setFromAxisAngle(xAxis,-.19*bite.load+.38*bite.bite));
    }
    bodyMotion?.apply(t,phase,walking,Math.max(atk,pain,strike?M.smoothstep(strike.progress,0,.12)*(1-M.smoothstep(strike.progress,.8,1)):0));
    // Keep the contact of the planted lowest paw / hoof on the terrain.
    wrapper.position.y=0;wrapper.updateWorldMatrix(true,false);wrapper.updateMatrixWorld(true);
    inverse.copy(actor.root.matrixWorld).invert();
    let lowest=Infinity,previous:T.SkinnedMesh|undefined;
    for(const c of contacts){
      if(previous!==c.mesh){local.multiplyMatrices(inverse,c.mesh.matrixWorld);previous=c.mesh;}
      c.mesh.getVertexPosition(c.index,point).applyMatrix4(local);
      lowest=Math.min(lowest,point.y);
    }
    const target=Number.isFinite(lowest)?M.clamp(-lowest,airborne?0:-.28,.32):0;
    groundOffset=M.lerp(groundOffset,target,quadRig?.68:.86);
    wrapper.position.y=groundOffset+(bite?.lift??0)*(heightOverride??actor.bodyGroup.scale.x*monsterCatalog[kind].height);
  }
  const ready=loadMonster(kind).then(gltf=>{
    if(disposed)return;
    const model=clone(gltf.scene) as T.Group;
    // The exported inverse bind matrices are in scene coordinates, while
    // the armature node is translated. Update attached skin bind matrices
    // before calculating the actual rest-pose ground level.
    let box=restBounds.get(kind);
    if(!box){model.updateMatrixWorld(true);box=new T.Box3().setFromObject(model,true);restBounds.set(kind,box);}
    const naturalHeight=box.max.y-box.min.y;
    if(!Number.isFinite(naturalHeight)||naturalHeight<.1)throw Error('Invalid imported monster bounds');
    // Maintain existing combat radii, tier variation, forest scale and bars.
    const height=heightOverride??actor.bodyGroup.scale.x*(isBoss?Math.max(1.58,monsterCatalog[kind].height):monsterCatalog[kind].height);
    wrapper=new T.Group();wrapper.scale.setScalar(height/naturalHeight);wrapper.add(model);
    model.position.y=-box.min.y;
    const hitMeshes:T.Mesh[]=[];
    model.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      o.castShadow=true;o.receiveShadow=true;
      if(o instanceof T.SkinnedMesh){
        o.frustumCulled=false;skins.add(o.skeleton);contacts.push(...soleContacts(o,kind));
      }
      const copy=(material:T.Material)=>{
        const local=material.clone();ownedMaterials.add(local);
        if(local instanceof T.MeshStandardMaterial){local.metalness=Math.min(local.metalness,.12);local.roughness=Math.max(local.roughness,.64);local.emissiveIntensity=1;}
        return local;
      };
      o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
      hitMeshes.push(o);
    });
    if(!skins.size)throw Error('Monster has no skin');
    actor.corpseRestPose=new Map();
    for(const skin of skins)for(const bone of skin.bones)actor.corpseRestPose.set(bone,{position:bone.position.clone(),quaternion:bone.quaternion.clone()});
    wrapper.visible=false;actor.root.add(wrapper);
    if(isQuadruped(kind))quadRig=new QuadrupedRig(model,kind,naturalHeight,skins,contacts);
    else if(kind!=='spider')slashRig=new HumanoidStrikeRig(model,undefined,kind==='orc'||kind==='demon');
    else{
      const bones=[...skins][0].bones;
      spiderHead=bones.find(b=>b.name==='Head');
      for(const upper of bones){
        const m=/^Leg(\d+)Upper$/.exec(upper.name);
        if(m)spiderLegs.push({upper,middle:bones.find(b=>b.name==='Leg'+m[1]+'Middle'),side:Math.sign(upper.position.x)||1,front:Number(m[1])%3===0});
      }
    }
    bodyMotion=new MonsterBodyMotion(model,kind);
    mixer=new T.AnimationMixer(model);
    for(const c of gltf.animations){
      const action=mixer.clipAction(c);action.play();action.paused=true;action.setEffectiveWeight(0);actions.set(c.name,action);
    }
    update(lastTime,lastPhase,lastTravel,lastSwing,lastHurt,lastWindup,lastStride,lastStrike);
    // Only hide the procedural fallback once a fully loaded animated mesh exists.
    actor.hitMeshes.splice(0,actor.hitMeshes.length,...hitMeshes);
    if(actor.hpBarGroup?.parent===actor.root)actor.hpBarGroup.position.y=height+.32;
    actor.bodyGroup.visible=false;wrapper.visible=true;return true;
  }).catch(error=>{
    if(!disposed)console.warn('Monster model unavailable; keeping fallback',kind,error);
    wrapper?.removeFromParent();wrapper=undefined;
    for(const mat of ownedMaterials)mat.dispose();for(const skin of skins)skin.dispose();
    ownedMaterials.clear();skins.clear();actions.clear();contacts.length=0;mixer=undefined;quadRig=undefined;slashRig=undefined;return false;
  });
  return {ready,animate:update,dispose(){
    disposed=true;mixer?.stopAllAction();wrapper?.removeFromParent();actor.corpseRestPose=undefined;
    for(const m of ownedMaterials)m.dispose();for(const skin of skins)skin.dispose();
    // Geometry and texture data belong to the shared cached GLTF.
    wrapper=undefined;mixer=undefined;quadRig=undefined;slashRig=undefined;actions.clear();contacts.length=0;
  }};
}
