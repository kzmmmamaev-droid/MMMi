import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {ArticulatedActor} from './models';
import type {HeroClassId} from './types';
import {npcBones} from './npcMotion';

const M=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const quat=()=>new T.Quaternion();
const riggedAssets:Record<HeroClassId,number>={warrior:3,rogue:3,mage:3,necromancer:3};
const isCaster=(kind:HeroClassId)=>kind==='mage'||kind==='necromancer';

// All characters use the original authored mesh/material, with independent
// skin weights and a shared 17-joint naming convention.
export class HeroAvatarPose {
  private bones:Map<string,T.Bone>;
  private rest=new Map<string,T.Vector3>();
  private phase=0;
  private move=0;
  private forward=1;
  private side=0;
  private death=0;
  constructor(private model:T.Group,private kind:HeroClassId){
    this.bones=npcBones(model);
    for(const [name,bone] of this.bones)this.rest.set(name,bone.position.clone());
    if(this.bones.size!==17)throw new Error('Hero rig is incomplete');
  }
  bone(name:string){return this.bones.get(name)!;}
  private reset(){
    for(const [name,b] of this.bones){b.position.copy(this.rest.get(name)!);b.quaternion.identity();}
  }
  private rotate(name:string,x=0,y=0,z=0){this.bone(name).rotation.set(x,y,z,'YXZ');}
  private aim(bone:T.Bone,child:T.Bone,target:T.Vector3){
    const from=child.getWorldPosition(v()).sub(bone.getWorldPosition(v())).normalize();
    const to=target.clone().sub(bone.getWorldPosition(v())).normalize();
    const world=bone.getWorldQuaternion(quat()).premultiply(quat().setFromUnitVectors(from,to));
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(quat()).invert().multiply(world));
    bone.updateWorldMatrix(true,true);
  }
  update(dt:number,time:number,dx:number,dz:number,yaw:number,progress:number,combo:number,skill:boolean,hurt=0,dash=false,dead=false){
    const caster=isCaster(this.kind),rogue=this.kind==='rogue';
    const speed=Math.hypot(dx,dz)/Math.max(dt,.001);
    const pace=M.smoothstep(speed,0,6);
    this.move=M.damp(this.move,dead?0:Math.min(1,speed/2),14,dt);
    const w=this.move;
    const stride=M.lerp(.97,rogue?1.98:caster?1.57:1.75,pace);
    this.phase=M.euclideanModulo(this.phase+Math.min(speed,10)*dt/stride,1);
    if(speed>.05){const dist=Math.hypot(dx,dz);this.forward=M.damp(this.forward,(dx*Math.sin(yaw)+dz*Math.cos(yaw))/dist,18,dt);this.side=M.damp(this.side,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/dist,18,dt);}
    const cycle=this.phase*Math.PI*2;
    const walk=Math.sin(cycle)*w,breath=Math.sin(time*2.15);
    const p=M.clamp(progress,0,1);
    const prep=M.smoothstep(p,0,.19)*(1-M.smoothstep(p,.22,.43));
    const contact=M.smoothstep(p,.19,.43)*(1-M.smoothstep(p,.44,.94));
    const follow=M.smoothstep(p,.42,.64)*(1-M.smoothstep(p,.65,1));
    const power=skill?1.13:1;
    const sweep=(prep-follow*.9)*(combo===0?-1:1)*power;
    this.reset();
    this.model.rotation.x=0;this.model.position.y=0;
    // Neutral relaxed arms are always present, even while the game is paused.
    const crouch=.027+w*(.035+.035*Math.abs(Math.cos(cycle)))+.043*contact+ (dash?.06:0)+.025*hurt;
    const hips=this.bone('Hips');hips.position.y-=crouch;
    this.rotate('Hips',.04*w,0,.027*walk);
    this.rotate('Spine',.04*w+.018*breath+.10*contact-.06*prep-.10*hurt,.07*walk-.10*sweep);
    this.rotate('Chest',.05*w+.13*contact-.07*prep, -.13*walk+(caster?.23:.65)*sweep-.11*contact,.035*walk-.07*sweep);
    this.rotate('Neck',-.04*w-.1*contact);
    this.rotate('Head',-.03*w+.015*breath+.08*hurt,.055*Math.sin(time*.82)*(1-contact)+.07*walk);
    // Each foot is solved against a ground-relative target, with an independent
    // swing phase. Robes use blended skin weights with a shorter step.
    this.model.updateWorldMatrix(true,true);
    const rootQ=this.model.getWorldQuaternion(quat());
    for(const [i,label] of ['L','R'].entries()){
      const sign=i===0?-1:1;
      const thigh=this.bone('Thigh'+label),shin=this.bone('Shin'+label),foot=this.bone('Foot'+label);
      const hip=thigh.getWorldPosition(v()),knee=shin.getWorldPosition(v()),ankle=foot.getWorldPosition(v());
      const a=hip.distanceTo(knee),b=knee.distanceTo(ankle);
      const phase=M.euclideanModulo(this.phase+i*.5,1);
      const stance=M.lerp(.59,.43,pace),swing=phase>stance;
      const u=swing?(phase-stance)/(1-stance):phase/stance;
      const reach=Math.min(caster?.23:.32,stride*stance*.48);
      const track=w*reach*(swing?M.lerp(-1,1,M.smoothstep(u,0,1)):1-2*u);
      const lift=swing?Math.sin(u*Math.PI)**1.4*w*(caster?.105:rogue?.20:.155):0;
      const restAnkle=this.rest.get('Hips')!.clone().add(this.rest.get('Thigh'+label)!).add(this.rest.get('Shin'+label)!).add(this.rest.get('Foot'+label)!);
      restAnkle.x+=track*this.side+sign*.035*contact;
      restAnkle.z+=track*this.forward+sign*(.063*prep-.07*contact)*(1-w);
      restAnkle.y+=lift;
      const target=this.model.localToWorld(restAnkle);
      const dir=target.clone().sub(hip),len=M.clamp(dir.length(),Math.abs(a-b)+.002,a+b-.002);
      dir.normalize();target.copy(hip).addScaledVector(dir,len);
      const bend=v(0,0,1).applyQuaternion(rootQ);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
      const along=(a*a+len*len-b*b)/(2*len);
      const mid=hip.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
      this.aim(thigh,shin,mid);this.aim(shin,foot,target);
      const q=rootQ.clone().multiply(quat().setFromAxisAngle(v(1,0,0),swing?-.14*Math.sin(Math.PI*u)*w:0));
      foot.quaternion.copy(foot.parent!.getWorldQuaternion(quat()).invert().multiply(q));
      // Shoulder Z lowers the original T-pose; the forearm flexes on its
      // own anatomical axis, never by rotating the whole rigid arm.
      const attackArm=rogue&&combo===0?i===0:i===1;
      const pump=sign*walk*(rogue?.68:caster?.33:.47);
      let pitch=.06+pump+.15*w,spread=1.38-.12*w,flex=.22+.48*w;
      let twist=0;
      if(caster){
        pitch-= (attackArm?.95:.65)*contact+.48*prep;
        flex+=.62*prep-.12*contact;spread-=.18*prep+.12*contact;twist=sign*.12*prep;
      }else if(attackArm){
        pitch+=.64*prep-1.42*contact-.24*follow;
        flex+=.78*prep-.16*contact;spread-=.35*prep+.23*contact;
        twist=-sign*(.6*prep-.55*contact);
      }else{
        pitch-=.35*contact;flex+=.35*contact;
      }
      if(dash){pitch+=.56;flex+=.26;spread-=.16;}
      this.rotate('UpperArm'+label,pitch,twist,-sign*spread);
      this.rotate('Forearm'+label,0,-sign*flex,sign*.08*contact);
      this.rotate('Hand'+label,0,sign*.1*contact,0);
    }
    this.death=M.damp(this.death,dead?1:0,dead?6:20,dt);
    this.model.rotation.x=this.death*1.52;
    this.model.position.y=this.death*.12;
    this.model.updateWorldMatrix(true,true);
  }
}

function releaseModel(model:T.Object3D){
  const textures=new Set<T.Texture>();
  model.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    if(o instanceof T.SkinnedMesh)o.skeleton.dispose();
    o.geometry.dispose();
    for(const mat of Array.isArray(o.material)?o.material:[o.material]){
      for(const value of Object.values(mat))if(value instanceof T.Texture)textures.add(value);
      mat.dispose();
    }
  });
  for(const texture of textures)texture.dispose();
}

export function mountHeroAvatar(actor:ArticulatedActor,kind:HeroClassId,onReady:()=>void){
  let disposed=false,model:T.Group|undefined,pose:HeroAvatarPose|undefined;
  const weapon=new T.Group();
  let hand:T.Bone|undefined,gripOffset=quat();
  function positionWeapon(){
    if(!model||!hand)return;
    const grip=hand.localToWorld(v(.052,0,.008));
    weapon.position.copy(model.worldToLocal(grip));
    weapon.quaternion.copy(model.getWorldQuaternion(quat()).invert().multiply(hand.getWorldQuaternion(quat())).multiply(gripOffset));
  }
  void (async()=>{
    const parts=await Promise.all(Array.from({length:riggedAssets[kind]},async(_,i)=>{
      const response=await fetch('./assets/heroes/'+kind+'-'+i+'.bin');
      if(!response.ok)throw Error('Hero asset HTTP '+response.status);
      return response.arrayBuffer();
    }));
    const raw=await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const gltf=await new GLTFLoader().parseAsync(raw,'');
    if(disposed){releaseModel(gltf.scene);return;}
    model=gltf.scene;model.visible=false;
    model.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;if(o instanceof T.SkinnedMesh)o.frustumCulled=false;}});
    actor.root.add(model);
    pose=new HeroAvatarPose(model,kind);
    pose.update(1/60,0,0,0,0,1,1,false);
    hand=pose.bone('HandR');
    gripOffset=hand.getWorldQuaternion(quat()).invert().multiply(model.getWorldQuaternion(quat()));
    // Keep only the class's standard weapon; armor, helmet and other equipped
    // gear never replace any part of the uploaded appearance.
    for(const part of [...actor.weaponPivot.children])weapon.add(part);
    model.add(weapon);positionWeapon();
    actor.bodyGroup.visible=false;model.visible=true;onReady();
  })().catch(error=>{if(!disposed)console.warn('Hero avatar unavailable; using built-in model',error);});
  return {
    get ready(){return !!pose&&!!model?.visible;},
    update(dt:number,time:number,dx:number,dz:number,yaw:number,progress:number,combo:number,skill:boolean,hurt=0,dash=false,dead=false){
      pose?.update(dt,time,dx,dz,yaw,progress,combo,skill,hurt,dash,dead);positionWeapon();
    },
    dispose(){
      disposed=true;
      // The weapon belongs to the old actor and is disposed with it.
      if(model){for(const part of [...weapon.children])actor.weaponPivot.add(part);weapon.removeFromParent();model.removeFromParent();releaseModel(model);}
      model=undefined;pose=undefined;hand=undefined;
    }
  };
}
