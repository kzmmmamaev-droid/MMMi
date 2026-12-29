import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject3D} from './mapLoader';
import {NpcMotion} from './npcMotion';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {patrolPosition,VillageGreeting,type VillageGreetings,type VillagePatrol} from './villagePatrols';

// Each self-contained GLB is compressed in three pieces to keep individual
// static assets small. Keep the original painted material and fitted rig.
export type NpcModel=0|1|2|3|4;
// The busy village uses the same five painted assets. Parse/decode each
// model only once; each walker gets its own skeleton, animation and skin
// attributes, while GPU materials and textures are shared until the last
// instance is disposed.
type ModelEntry={refs:number;promise:Promise<GLTF>;value?:GLTF};
const npcModels=new Map<NpcModel,ModelEntry>();
function acquireModel(id:NpcModel){
  let entry=npcModels.get(id);
  if(!entry){
    const fresh:ModelEntry={refs:0,promise:(async()=>{
      const chunks=await Promise.all([0,1,2].map(async i=>{
        const response=await fetch('./assets/npcs/npc-'+id+'-'+i+'.bin');
        if(!response.ok)throw new Error('NPC asset HTTP '+response.status);
        return response.arrayBuffer();
      }));
      const raw=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const gltf=await new GLTFLoader().parseAsync(raw,'');
      gltf.scene.traverse(o=>{
        if(!(o instanceof T.Mesh))return;
        o.castShadow=true;o.receiveShadow=true;
        for(const m of Array.isArray(o.material)?o.material:[o.material]){
          if(m instanceof T.MeshStandardMaterial){m.metalness=Math.min(m.metalness,.12);m.roughness=Math.max(m.roughness,.85);}
        }
      });
      return gltf;
    })()};
    entry=fresh;npcModels.set(id,fresh);
    void fresh.promise.then(gltf=>{
      fresh.value=gltf;
      if(fresh.refs===0){disposeObject3D(gltf.scene);gltf.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
    },()=>{if(npcModels.get(id)===fresh)npcModels.delete(id);});
  }
  entry.refs++;
  const current=entry;
  return {promise:current.promise,release(){
    if(--current.refs!==0)return;
    if(npcModels.get(id)===current)npcModels.delete(id);
    if(current.value){disposeObject3D(current.value.scene);current.value.scene.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
  }};
}
export function buildNpc(parent:T.Group,height:(x:number,z:number)=>number,x:number,z:number,modelId:NpcModel,yaw:number,cloth:number,size=1,patrol?:VillagePatrol,greetings?:VillageGreetings){
  const anchor=new T.Group();
  anchor.position.set(x,height(x,z),z);
  anchor.rotation.y=yaw;
  anchor.scale.setScalar(size);
  parent.add(anchor);
  const placeholder=new T.Group();
  const part=(geo:T.BufferGeometry,color:number,px:number,py:number,pz:number)=>{
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.95}));
    mesh.position.set(px,py,pz);mesh.castShadow=true;placeholder.add(mesh);
  };
  part(new T.CylinderGeometry(.24,.34,.8,8),cloth,0,.91,0);
  part(new T.SphereGeometry(.21,8,6),0xd8a17c,0,1.56,0);
  for(const s of [-1,1]){
    part(new T.CylinderGeometry(.10,.12,.58,6),0x554435,s*.15,.30,0);
    part(new T.CylinderGeometry(.08,.095,.64,6),cloth,s*.33,.91,0);
  }
  anchor.add(placeholder);
  let disposed=false,model:T.Group|undefined,mixer:T.AnimationMixer|undefined,motion:NpcMotion|undefined;
  const asset=acquireModel(modelId);
  let progress=patrol?.start??0,direction=patrol?.direction??1,wait=patrol?.pause??0;
  let poseTime=0,moved=0,walkTime=0;
  const greeting=patrol&&greetings?new VillageGreeting(greetings,x*1.7+z*.8):undefined;
  async function load(){
    const gltf=await asset.promise;
    if(disposed)return;
    model=clone(gltf.scene) as T.Group;
    model.traverse(o=>{if(o instanceof T.Mesh)o.geometry=o.geometry.clone();});
    anchor.add(model);
    const idle=gltf.animations.at(-1);
    if(idle){
      mixer=new T.AnimationMixer(model);
      const action=mixer.clipAction(idle).play();
      action.time=(Math.abs(x*1.7+z*.8))%idle.duration;
      mixer.update(0);
      motion=new NpcMotion(model,anchor,Math.abs(x*1.7+z*.8),modelId);
      motion.update(0);
    }
    anchor.remove(placeholder);disposeObject3D(placeholder);
  }
  void load().catch(error=>{if(!disposed)console.warn('NPC model unavailable',modelId,error);});
  return {
    update(dt:number,px:number,pz:number){
      if(!anchor.parent?.visible||!anchor.visible){greeting?.cancel();return;}
      const distance=Math.hypot(px-anchor.position.x,pz-anchor.position.z);
      if(distance>=72){greeting?.cancel();return;}
      // Travel on the actual terrain. NPCs waiting at the endpoints turn
      // back, and pause for the player rather than walking through them.
      if(patrol&&model){
        const visit=greeting?.update(dt,anchor.position.x,anchor.position.z,anchor.rotation.y,px,pz,patrol.speed);
        if(visit){anchor.position.set(visit.x,height(visit.x,visit.z),visit.z);anchor.rotation.y=visit.yaw;moved+=visit.moved;}
        else if(wait>0)wait=Math.max(0,wait-dt);
        else if(distance>1.05){
          const previous=progress;
          const next=T.MathUtils.clamp(progress+direction*patrol.speed*dt,0,patrol.length);
          const [tx,tz]=patrolPosition(patrol.points,next);
          const dx=tx-anchor.position.x,dz=tz-anchor.position.z;
          if(Math.hypot(dx,dz)>.00001){
            const yaw=Math.atan2(dx,dz),turn=Math.atan2(Math.sin(yaw-anchor.rotation.y),Math.cos(yaw-anchor.rotation.y));
            anchor.rotation.y+=T.MathUtils.clamp(turn,-dt*4.5,dt*4.5);
            if(Math.abs(turn)<.53){
              anchor.position.set(tx,height(tx,tz),tz);
              moved+=Math.hypot(dx,dz);progress=next;walkTime+=dt;
            }
          }
          if(progress!==previous&&(progress<=.00001||progress>=patrol.length-.00001)){
            direction=progress<=.00001?1:-1;wait=1.0+((Math.abs(x+z)*.13)%1.6);walkTime=0;
          }else if(walkTime>12+((Math.abs(x-z)*.08)%10)){
            wait=.8+((Math.abs(x+z)*.19)%1.5);walkTime=0;
          }
        }
      }
      // The anchor moves every frame. Distant villagers need fewer skeletal
      // samples, reducing the cost of the fivefold population increase.
      poseTime+=dt;
      if(poseTime>= (distance>38?1/15:distance>20?1/30:0)){
        motion?.reset();mixer?.update(poseTime);motion?.update(poseTime,moved);
        poseTime=0;moved=0;
      }
    },
    dispose(){
      if(disposed)return;
      disposed=true;greeting?.cancel();mixer?.stopAllAction();
      if(model){mixer?.uncacheRoot(model);model.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
      else disposeObject3D(placeholder);
      parent.remove(anchor);asset.release();
    }
  };
}
