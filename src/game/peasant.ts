import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject3D} from './mapLoader';

// A walk loop on the existing fitted skeleton; axes are transformed into
// each bone's posed local space so the lowered arms swing rather than twist.
export function makePeasantWalk(model:T.Group):T.AnimationClip {
  model.updateMatrixWorld(true);
  const duration=1.16,steps=16,times=Array.from({length:steps+1},(_,i)=>i/steps*duration);
  const tracks:T.KeyframeTrack[]=[];
  const axis=new T.Vector3(1,0,0);
  model.traverse(o=>{
    if(!(o instanceof T.Bone))return;
    const name=o.name,sign=name.endsWith('L')?1:-1;
    const base=o.quaternion.clone();
    const localAxis=axis.clone().applyQuaternion(o.getWorldQuaternion(new T.Quaternion()).invert()).normalize();
    const values:number[]=[];
    for(let i=0;i<=steps;i++){
      const phase=i/steps*Math.PI*2;
      const swing=Math.cos(phase)*sign;
      const moving=Math.max(0,Math.sin(phase)*sign);
      let angle=0;
      if(name.startsWith('Thigh'))angle=-25*swing;
      else if(name.startsWith('Shin'))angle=5+32*moving;
      else if(name.startsWith('Foot'))angle=-8-13*moving+4*swing;
      else if(name.startsWith('UpperArm'))angle=19*swing;
      else if(name.startsWith('Forearm'))angle=-8-8*Math.max(0,swing);
      else if(name==='Spine')angle=2;
      else if(name==='Head')angle=-1.5*Math.sin(phase*2);
      const q=base.clone().multiply(new T.Quaternion().setFromAxisAngle(localAxis,T.MathUtils.degToRad(angle)));
      values.push(q.x,q.y,q.z,q.w);
    }
    tracks.push(new T.QuaternionKeyframeTrack(name+'.quaternion',times,values));
  });
  return new T.AnimationClip('Walk',duration,tracks);
}

// This is the user's mesh with a fitted seventeen-bone rig and idle/walk loops.
// The original painted material is kept; the asset is loaded once per forest.
export function buildPeasant(parent:T.Group,height:(x:number,z:number)=>number,x:number,z:number,fallback:T.Mesh){
  const anchor=new T.Group();
  anchor.position.set(x,height(x,z),z);
  anchor.rotation.y=.35;
  anchor.visible=false;
  parent.add(anchor);
  let disposed=false,ready=false,visible=false;
  let model:T.Group|undefined,mixer:T.AnimationMixer|undefined;
  let idleAction:T.AnimationAction|undefined,walkAction:T.AnimationAction|undefined;
  let walking=false,waypoint=0,wait=1.5;
  // Walk around the well and down the open lanes; leave house walls untouched.
  const route:[[number,number],...[number,number][]]=[[x,z],[91,-89.3],[96.5,-90],[99,-87],[97.4,-82.8],[91,-82.5]];
  const setWalking=(value:boolean)=>{
    if(walking===value)return;
    walking=value;
    if(!idleAction||!walkAction)return;
    const next=value?walkAction:idleAction,previous=value?idleAction:walkAction;
    next.reset().play().crossFadeFrom(previous,.22,false);
  };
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
      const walk=makePeasantWalk(model);
      mixer=new T.AnimationMixer(model);
      idleAction=mixer.clipAction(idle).setLoop(T.LoopRepeat,Infinity).play();
      walkAction=mixer.clipAction(walk).setLoop(T.LoopRepeat,Infinity);
      mixer.update(0);
    }
    ready=true;syncVisibility();
  },undefined,error=>console.warn('Peasant model unavailable; keeping village fallback',error));
  return {
    setVisible(value:boolean){visible=value;syncVisibility();},
    update(dt:number,px:number,pz:number){
      if(!anchor.visible||Math.hypot(px-anchor.position.x,pz-anchor.position.z)>=45)return;
      if(wait>0){
        wait=Math.max(0,wait-dt);setWalking(false);
      }else{
        const [tx,tz]=route[waypoint],dx=tx-anchor.position.x,dz=tz-anchor.position.z;
        const distance=Math.hypot(dx,dz);
        if(distance<.08){
          waypoint=(waypoint+1)%route.length;
          wait=waypoint%2===0?1.8:.35;setWalking(false);
        }else if(Math.hypot(px-anchor.position.x,pz-anchor.position.z)<1.15){
          setWalking(false);
        }else{
          const yaw=Math.atan2(dx,dz);
          const turn=Math.atan2(Math.sin(yaw-anchor.rotation.y),Math.cos(yaw-anchor.rotation.y));
          anchor.rotation.y+=T.MathUtils.clamp(turn,-dt*5,dt*5);
          if(Math.abs(turn)>.85){setWalking(false);}
          else{
            setWalking(true);
            const step=Math.min(distance,dt*1.08);
            anchor.position.x+=dx/distance*step;anchor.position.z+=dz/distance*step;
            anchor.position.y=height(anchor.position.x,anchor.position.z);
          }
        }
      }
      mixer?.update(dt);
    },
    dispose(){
      disposed=true;
      mixer?.stopAllAction();
      if(model){mixer?.uncacheRoot(model);disposeObject3D(model);}
      parent.remove(anchor);
    }
  };
}
