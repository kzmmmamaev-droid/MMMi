import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {disposeObject3D} from './mapLoader';

// This is the user's mesh with a fitted seventeen-bone rig and an Idle clip.
// The original painted material is kept; the asset is loaded once per forest.
export function buildPeasant(parent:T.Group,height:(x:number,z:number)=>number,x:number,z:number,fallback:T.Mesh){
  const anchor=new T.Group();
  anchor.position.set(x,height(x,z),z);
  anchor.rotation.y=.35;
  anchor.visible=false;
  parent.add(anchor);
  let disposed=false,ready=false,visible=false;
  let model:T.Group|undefined,mixer:T.AnimationMixer|undefined;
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
    }
    ready=true;syncVisibility();
  },undefined,error=>console.warn('Peasant model unavailable; keeping village fallback',error));
  return {
    setVisible(value:boolean){visible=value;syncVisibility();},
    update(dt:number,px:number,pz:number){if(anchor.visible&&Math.hypot(px-x,pz-z)<40)mixer?.update(dt);},
    dispose(){
      disposed=true;
      mixer?.stopAllAction();
      if(model){mixer?.uncacheRoot(model);disposeObject3D(model);}
      parent.remove(anchor);
    }
  };
}
