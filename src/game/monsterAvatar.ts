import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import type {ArticulatedActor,BossArchetypeId,EnemyKind} from './models';

type Species='bear'|'golem'|'demon';
const assets:Record<Species,number>={bear:5,golem:5,demon:5};
const pending=new Map<Species,Promise<GLTF>>();
const restBounds=new Map<Species,T.Box3>();
const M=T.MathUtils;
export function importedMonsterSpecies(kind:EnemyKind,boss?:BossArchetypeId):Species|undefined{
  return kind==='bear'||kind==='golem'||kind==='demon'?kind:boss==='blood_archdemon'?'demon':undefined;
}
function loadMonster(kind:Species):Promise<GLTF>{
  const cached=pending.get(kind);if(cached)return cached;
  async function attempt(retry:boolean){
    const parts=await Promise.all(Array.from({length:assets[kind]},async(_,i)=>{
      const response=await fetch('./assets/monsters/'+kind+'/part-'+i+'.bin',retry?{cache:'reload'}:undefined);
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
    if(!['Idle','Walk','Attack','Hurt'].every(n=>gltf.animations.some(c=>c.name===n)))throw Error('Incomplete monster animations');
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
  const pos=mesh.geometry.getAttribute('position'),groups=new Map<string,{index:number,y:number}[]>();
  const v=new T.Vector3();
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i);
    if(v.y>.20)continue;
    const key=(v.x<0?'R':'L')+(kind==='bear'?(v.z<0?'rear':'front'):'');
    const arr=groups.get(key)??[];arr.push({index:i,y:v.y});groups.set(key,arr);
  }
  return [...groups.values()].flatMap(g=>g.sort((a,b)=>a.y-b.y).slice(0,6).map(({index})=>({mesh,index})));
}
export function mountMonsterAvatar(actor:ArticulatedActor,kind:Species,isBoss=false,heightOverride?:number){
  let disposed=false,wrapper:T.Group|undefined,mixer:T.AnimationMixer|undefined;
  const ownedMaterials=new Set<T.Material>(),skins=new Set<T.Skeleton>();
  const actions=new Map<string,T.AnimationAction>(),contacts:Contact[]=[];
  const point=new T.Vector3(),inverse=new T.Matrix4(),local=new T.Matrix4();
  let groundOffset=0;
  let lastTime=0,lastPhase=0,lastTravel=0,lastSwing=1,lastHurt=0,lastWindup=0;
  function sample(name:string,time:number,weight:number){
    const action=actions.get(name);if(!action)return;
    action.time=M.clamp(time,0,Math.max(0,action.getClip().duration-.0001));
    action.setEffectiveWeight(weight);
  }
  function update(t:number,phase:number,travel:number,swing:number,hurt=0,windup=0){
    lastTime=t;lastPhase=phase;lastTravel=travel;lastSwing=swing;lastHurt=hurt;lastWindup=windup;
    if(!wrapper||!mixer)return;
    const walking=M.clamp(travel,0,1),impact=1-M.clamp(swing,0,1);
    const atk=impact>0?M.smoothstep(impact,0,.24):M.smoothstep(windup,0,.22);
    const pain=M.clamp(hurt,0,1)*.52*(1-atk);
    const base=1-atk-pain;
    sample('Idle',M.euclideanModulo(t,3),base*(1-walking));
    sample('Walk',M.euclideanModulo(phase/(Math.PI*2),1),base*walking);
    sample('Attack',impact>0?.5+.499*swing:.375*windup,atk);
    sample('Hurt',.25,pain);
    mixer.update(0);
    // Keep the contact of the planted lowest paw / hoof on the terrain.
    wrapper.position.y=0;wrapper.updateWorldMatrix(true,false);wrapper.updateMatrixWorld(true);
    inverse.copy(actor.root.matrixWorld).invert();
    let lowest=Infinity,previous:T.SkinnedMesh|undefined;
    for(const c of contacts){
      if(previous!==c.mesh){local.multiplyMatrices(inverse,c.mesh.matrixWorld);previous=c.mesh;}
      c.mesh.getVertexPosition(c.index,point).applyMatrix4(local);
      lowest=Math.min(lowest,point.y);
    }
    const target=Number.isFinite(lowest)?M.clamp(-lowest,-.23,.26):0;
    groundOffset=M.lerp(groundOffset,target,.55);
    wrapper.position.y=groundOffset+(kind==='bear'?.018:.025)*walking*Math.abs(Math.sin(phase));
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
    const height=heightOverride??actor.bodyGroup.scale.x*(kind==='bear'?1.36:kind==='golem'?1.90:isBoss?1.67:1.75);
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
    wrapper.visible=false;actor.root.add(wrapper);
    mixer=new T.AnimationMixer(model);
    for(const c of gltf.animations){
      const action=mixer.clipAction(c);action.play();action.paused=true;action.setEffectiveWeight(0);actions.set(c.name,action);
    }
    update(lastTime,lastPhase,lastTravel,lastSwing,lastHurt,lastWindup);
    // Only hide the procedural fallback once a fully loaded animated mesh exists.
    actor.hitMeshes.splice(0,actor.hitMeshes.length,...hitMeshes);
    if(actor.hpBarGroup?.parent===actor.root)actor.hpBarGroup.position.y=height+.32;
    actor.bodyGroup.visible=false;wrapper.visible=true;return true;
  }).catch(error=>{
    if(!disposed)console.warn('Monster model unavailable; keeping fallback',kind,error);
    wrapper?.removeFromParent();wrapper=undefined;
    for(const mat of ownedMaterials)mat.dispose();for(const skin of skins)skin.dispose();
    ownedMaterials.clear();skins.clear();actions.clear();contacts.length=0;mixer=undefined;return false;
  });
  return {ready,animate:update,dispose(){
    disposed=true;mixer?.stopAllAction();wrapper?.removeFromParent();
    for(const m of ownedMaterials)m.dispose();for(const skin of skins)skin.dispose();
    // Geometry and texture data belong to the shared cached GLTF.
    wrapper=undefined;mixer=undefined;actions.clear();contacts.length=0;
  }};
}
