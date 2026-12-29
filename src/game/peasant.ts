import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject3D} from './mapLoader';

import {NpcMotion} from './npcMotion';
import {VillageGreeting,type VillageGreetings} from './villagePatrols';

// This is the user's mesh with a fitted seventeen-bone rig and idle/walk loops.
// The original painted material is kept; the asset is loaded once per forest.
export function buildPeasant(parent:T.Group,height:(x:number,z:number)=>number,x:number,z:number,fallback:T.Mesh,greetings?:VillageGreetings){
  const anchor=new T.Group();
  anchor.position.set(x,height(x,z),z);
  anchor.rotation.y=.35;
  anchor.visible=false;
  parent.add(anchor);
  let disposed=false,ready=false,visible=false;
  let model:T.Group|undefined,mixer:T.AnimationMixer|undefined;
  let motion:NpcMotion|undefined;
  let waypoint=0,wait=1.5;
  const greeting=greetings?new VillageGreeting(greetings,x+z):undefined;
  // Walk around the well and down the open lanes; leave house walls untouched.
  const route:[[number,number],...[number,number][]]=[[x,z],[91,-89.3],[96.5,-90],[99,-87],[97.4,-82.8],[91,-82.5]];
  const syncVisibility=()=>{anchor.visible=visible&&ready;fallback.visible=visible&&!ready;};
  syncVisibility();
  new GLTFLoader().load('./assets/peasant/peasant.gltf',gltf=>{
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
    const idle=gltf.animations.find(a=>a.name==='Idle')??gltf.animations[0];
    if(idle){
      mixer=new T.AnimationMixer(model);
      mixer.clipAction(idle).setLoop(T.LoopRepeat,Infinity).play();
      mixer.update(0);
      motion=new NpcMotion(model,anchor,.4);
    }
    ready=true;syncVisibility();
  },undefined,error=>console.warn('Peasant model unavailable; keeping village fallback',error));
  return {
    setVisible(value:boolean){visible=value;syncVisibility();},
    update(dt:number,px:number,pz:number){
      if(!anchor.visible||Math.hypot(px-anchor.position.x,pz-anchor.position.z)>=45){greeting?.cancel();return;}
      let distanceMoved=0;
      const visit=greeting?.update(dt,anchor.position.x,anchor.position.z,anchor.rotation.y,px,pz,.94);
      if(visit){anchor.position.set(visit.x,height(visit.x,visit.z),visit.z);anchor.rotation.y=visit.yaw;distanceMoved=visit.moved;}
      else if(wait>0){
        wait=Math.max(0,wait-dt);
      }else{
        const [tx,tz]=route[waypoint],dx=tx-anchor.position.x,dz=tz-anchor.position.z;
        const distance=Math.hypot(dx,dz);
        if(distance<.08){
          waypoint=(waypoint+1)%route.length;
          wait=waypoint%2===0?1.8:.35;
        }else if(Math.hypot(px-anchor.position.x,pz-anchor.position.z)>=1.15){
          const yaw=Math.atan2(dx,dz);
          const turn=Math.atan2(Math.sin(yaw-anchor.rotation.y),Math.cos(yaw-anchor.rotation.y));
          anchor.rotation.y+=T.MathUtils.clamp(turn,-dt*4,dt*4);
          if(Math.abs(turn)<.45){
            const step=Math.min(distance,dt*.94);
            anchor.position.x+=dx/distance*step;anchor.position.z+=dz/distance*step;
            anchor.position.y=height(anchor.position.x,anchor.position.z);
            distanceMoved=step;
          }
        }
      }
      motion?.reset();mixer?.update(dt);
      motion?.update(dt,distanceMoved);
    },
    dispose(){
      disposed=true;greeting?.cancel();
      mixer?.stopAllAction();
      if(model){mixer?.uncacheRoot(model);disposeObject3D(model);}
      parent.remove(anchor);
    }
  };
}
