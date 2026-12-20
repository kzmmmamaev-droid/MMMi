import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject3D} from './mapLoader';
import {NpcMotion} from './npcMotion';

// Each self-contained GLB is compressed in three pieces to keep individual
// static assets small. Keep the original painted material and fitted rig.
export type NpcModel=0|1|2|3|4;
export function buildNpc(parent:T.Group,height:(x:number,z:number)=>number,x:number,z:number,modelId:NpcModel,yaw:number,cloth:number,size=1){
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
  async function load(){
    const chunks=await Promise.all([0,1,2].map(async i=>{
      const response=await fetch('./assets/npcs/npc-'+modelId+'-'+i+'.bin');
      if(!response.ok)throw new Error('NPC asset HTTP '+response.status);
      return response.arrayBuffer();
    }));
    if(disposed)return;
    const raw=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const gltf=await new GLTFLoader().parseAsync(raw,'');
    if(disposed){disposeObject3D(gltf.scene);return;}
    model=gltf.scene;
    model.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      o.castShadow=true;o.receiveShadow=true;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m instanceof T.MeshStandardMaterial){m.metalness=Math.min(m.metalness,.12);m.roughness=Math.max(m.roughness,.85);}
      }
    });
    anchor.add(model);
    const idle=gltf.animations.at(-1);
    if(idle){
      mixer=new T.AnimationMixer(model);
      const action=mixer.clipAction(idle).play();
      action.time=(Math.abs(x*1.7+z*.8))%idle.duration;
      mixer.update(0);
      motion=new NpcMotion(model,anchor,Math.abs(x*1.7+z*.8));
    }
    anchor.remove(placeholder);disposeObject3D(placeholder);
  }
  void load().catch(error=>{if(!disposed)console.warn('NPC model unavailable',modelId,error);});
  return {
    update(dt:number,px:number,pz:number){
      if(anchor.parent?.visible&&anchor.visible&&Math.hypot(px-x,pz-z)<65){motion?.reset();mixer?.update(dt);motion?.update(dt);}
    },
    dispose(){
      disposed=true;mixer?.stopAllAction();
      if(model){mixer?.uncacheRoot(model);disposeObject3D(model);}
      else disposeObject3D(placeholder);
      parent.remove(anchor);
    }
  };
}
