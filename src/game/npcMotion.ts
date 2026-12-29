import * as T from 'three';
import {stabilizeNpcShoulders} from './npcSkin';
import {locomotionCadence} from './locomotionCadence';
import {alignRelaxedHand,fittedHandAxis,curveHand} from './handPose';

// glTF loaders may remove punctuation from joint names.
export function npcBones(model:T.Object3D){
  const bones=new Map<string,T.Bone>();
  model.traverse(o=>{if(o instanceof T.Bone)bones.set(o.name.replace(/[._]/g,''),o);});
  return bones;
}
export class NpcMotion {
  private bones:Map<string,T.Bone>;
  private palmAxes=new Map<string,T.Vector3>();
  private wristOffsets=new Map<string,T.Vector3>();
  private correctShoulders:()=>void;
  private clock:number;
  private stride=0;
  private weight=0;
  private sampled:{bone:T.Bone,position:T.Vector3,quaternion:T.Quaternion}[]=[];
  private axis=new T.Vector3();
  private rotation=new T.Quaternion();
  constructor(private model:T.Group,private anchor:T.Group,seed:number,modelId?:number){
    this.correctShoulders=stabilizeNpcShoulders(model);
    this.bones=npcBones(model);this.clock=seed;
    for(const [side,sign] of [['L',1],['R',-1]] as const){
      const hand=this.bones.get('Hand'+side);if(!hand)continue;
      // The blacksmith's T-pose mesh has an approximately 15 cm lateral
      // displacement from each authored wrist. Rebase the pivot and inverse
      // bind matrix together so wrist rotation cannot swing the whole palm
      // around a point outside the skin. Other supplied villagers are intact.
      if(modelId===2)this.rebaseSmithWrist(side,hand,sign);
      const axis=fittedHandAxis(model,hand,new T.Vector3(0,1,0),modelId===2?1:.8);
      this.palmAxes.set(side,axis);
      curveHand(model,hand,axis,new T.Vector3(sign,0,0),sign,false,true);
    }
  }
  private rebaseSmithWrist(side:string,hand:T.Bone,sign:number){
    const forearm=this.bones.get('Forearm'+side);if(!forearm)return;
    const shift=new T.Vector3(sign*.145,-.035,0);
    this.model.traverse(o=>{
      if(!(o instanceof T.SkinnedMesh))return;
      const j=o.skeleton.bones.indexOf(hand),f=o.skeleton.bones.indexOf(forearm);
      if(j<0||f<0)return;
      const inv=o.skeleton.boneInverses[j];
      const bindLocal=o.skeleton.boneInverses[f].clone().multiply(inv.clone().invert());
      // Convert the bind-space wrist displacement to the forearm's frame.
      this.wristOffsets.set(side,shift.clone().applyQuaternion(new T.Quaternion().setFromRotationMatrix(bindLocal)));
      o.skeleton.boneInverses=o.skeleton.boneInverses.slice();
      o.skeleton.boneInverses[j]=new T.Matrix4().makeTranslation(-shift.x,-shift.y,-shift.z).multiply(inv);
    });
  }
  // Three's mixer skips writes for unchanged channels. Restore the last
  // sampled transforms first, so procedural offsets cannot accumulate.
  reset(){
    for(const {bone,position,quaternion} of this.sampled){bone.position.copy(position);bone.quaternion.copy(quaternion);}
  }
  private rotate(name:string,axis:T.Vector3,angle:number){
    const bone=this.bones.get(name);if(!bone)return;
    const local=this.axis.copy(axis).applyQuaternion(this.anchor.getWorldQuaternion(new T.Quaternion()))
      .applyQuaternion(bone.getWorldQuaternion(new T.Quaternion()).invert());
    bone.quaternion.multiply(this.rotation.setFromAxisAngle(local,T.MathUtils.degToRad(angle)));
    bone.updateMatrixWorld(true);
  }
  private aim(bone:T.Bone,child:T.Bone,target:T.Vector3){
    const origin=bone.getWorldPosition(new T.Vector3());
    const from=child.getWorldPosition(new T.Vector3()).sub(origin).normalize();
    const to=target.clone().sub(origin).normalize();
    const world=bone.getWorldQuaternion(new T.Quaternion());
    world.premultiply(new T.Quaternion().setFromUnitVectors(from,to));
    const parent=bone.parent!.getWorldQuaternion(new T.Quaternion()).invert();
    bone.quaternion.copy(parent.multiply(world));
    bone.updateMatrixWorld(true);
  }
  // Sample the original idle animation before calling this method. All offsets
  // are relative to that sampled pose, never to the T-pose or the previous step.
  update(dt:number,distance=0){
    if(!this.sampled.length)this.sampled=Array.from(this.bones.values(),bone=>({bone,position:bone.position.clone(),quaternion:bone.quaternion.clone()}));
    else for(const pose of this.sampled){pose.position.copy(pose.bone.position);pose.quaternion.copy(pose.bone.quaternion);}
    this.clock+=dt;
    const cadence=locomotionCadence(distance/Math.max(.001,dt),1.15);
    this.stride+=cadence.cycles*dt*Math.PI*2;
    this.weight=T.MathUtils.damp(this.weight,distance>0?1:0,10,dt);
    const w=this.weight,t=this.clock;
    this.model.updateMatrixWorld(true);
    const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
    // Capture the neutral foot positions before moving the pelvis. The
    // gait solver places them independently so hip sway doesn't drag soles.
    const feet=new Map<string,{position:T.Vector3,rotation:T.Quaternion}>();
    for(const side of ['L','R']){
      const foot=this.bones.get('Foot'+side);
      if(foot)feet.set(side,{position:foot.getWorldPosition(new T.Vector3()),rotation:foot.getWorldQuaternion(new T.Quaternion())});
    }
    const hips=this.bones.get('Hips'),sway=Math.sin(this.stride),twist=Math.cos(this.stride);
    if(hips){
      const offset=new T.Vector3(.035*sway*w,(-.045+.018*Math.cos(this.stride*2))*w,0);
      offset.applyQuaternion(this.anchor.getWorldQuaternion(new T.Quaternion()))
        .applyQuaternion(hips.parent!.getWorldQuaternion(new T.Quaternion()).invert());
      hips.position.add(offset);hips.updateMatrixWorld(true);
      this.rotate('Hips',Y,7*twist*w);
      this.rotate('Hips',Z,4.2*sway*w);
    }
    // Shoulders counter-rotate against hips; a mild lateral weight transfer
    // and twice-per-stride rise/fall give an easy, unhurried village gait.
    this.rotate('Spine',Y,-9*twist*w);
    this.rotate('Chest',Y,(this.bones.has('Spine')?-4.5:-13.5)*twist*w);
    this.rotate('Chest',Z,-6*sway*w+(1-w)*1.5*Math.sin(t*.81));
    this.rotate('Spine',X,1.3*Math.sin(t*1.3)+w*(2+1.6*Math.cos(this.stride*2)));
    this.rotate('Head',Y,6*Math.sin(t*.56)+2*Math.sin(t*1.14)+4*twist*w);
    this.rotate('Head',Z,1.8*sway*w);
    for(const [side,sign] of [['L',1],['R',-1]] as const){
      const phase=this.stride+(sign<0?Math.PI:0);
      this.rotate('UpperArm'+side,X,w*17*Math.cos(phase)+(1-w)*2.5*Math.sin(t*.93+sign));
      // A relaxed arm hangs near the ribcage instead of retaining the
      // outward spread of the baked idle. Keep a little walking clearance.
      this.rotate('UpperArm'+side,Z,-sign*(3.5-1.6*w));
      this.rotate('Forearm'+side,X,-3-w*5*Math.max(0,Math.cos(phase))+2*Math.sin(t*.72+sign));
      // NPC rigs use +Y along the fingers and mirrored X for the thumb.
      // Remove the baked wrist twist and align the palm with the forearm.
      const hand=this.bones.get('Hand'+side),forearm=this.bones.get('Forearm'+side);
      if(hand&&forearm){
        const offset=this.wristOffsets.get(side);
        if(offset){hand.position.add(offset);hand.updateMatrixWorld(true);}
        alignRelaxedHand(hand,forearm,this.anchor.getWorldQuaternion(new T.Quaternion()),
          this.palmAxes.get(side)??Y,new T.Vector3(sign,0,0),sign);
      }
    }
    this.correctShoulders();
    if(w<.002)return;
    // Keep feet at terrain level during stance; during swing lift them slightly.
    // The knee is solved analytically in the leg's sagittal plane.
    if(!hips)return;
    for(const [side,offset] of [['L',0],['R',.5]] as const){
      const thigh=this.bones.get('Thigh'+side),shin=this.bones.get('Shin'+side),foot=this.bones.get('Foot'+side);
      if(!thigh||!shin||!foot)continue;
      const hip=thigh.getWorldPosition(new T.Vector3()),knee=shin.getWorldPosition(new T.Vector3()),ankle=foot.getWorldPosition(new T.Vector3());
      const a=hip.distanceTo(knee),b=knee.distanceTo(ankle);
      if(a<.01||b<.01)continue;
      const p=T.MathUtils.euclideanModulo(this.stride/(2*Math.PI)+offset,1);
      const stance=.60,reach=cadence.distance*stance*.5;
      const swing=p>=stance, f=swing?(p-stance)/(1-stance):p/stance;
      const step=swing?T.MathUtils.lerp(-reach,reach,T.MathUtils.smoothstep(f,0,1)):T.MathUtils.lerp(reach,-reach,f);
      const lift=swing?Math.sin(f*Math.PI)*.11:0;
      const q=this.anchor.getWorldQuaternion(new T.Quaternion());
      const neutral=feet.get(side);
      const target=(neutral?.position.clone()??ankle.clone()).add(new T.Vector3((side==='L'?1:-1)*.025*w,lift*w,step*w).applyQuaternion(q));
      const direction=target.clone().sub(hip),length=T.MathUtils.clamp(direction.length(),Math.abs(a-b)+.002,a+b-.002);
      direction.normalize();
      target.copy(hip).addScaledVector(direction,length);
      const bend=new T.Vector3(0,0,1).applyQuaternion(q);
      bend.addScaledVector(direction,-bend.dot(direction)).normalize();
      const along=(a*a+length*length-b*b)/(2*length);
      const middle=hip.clone().addScaledVector(direction,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
      const footWorld=neutral?.rotation??foot.getWorldQuaternion(new T.Quaternion());
      this.aim(thigh,shin,middle);this.aim(shin,foot,target);
      foot.quaternion.copy(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(footWorld));
      foot.updateMatrixWorld(true);
    }
  }
}
