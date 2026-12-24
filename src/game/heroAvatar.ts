import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {ArticulatedActor} from './models';
import {HERO_HEIGHT,HERO_MODEL_SCALE,type HeroClassId,type LootItem} from './types';
import {buildEquippedWeaponGroup,disposeChildVisualGroup} from './equipmentVisuals';
import {loadImportedWeapon,starterWeaponIcon,authoredWeaponIcon,weaponSheets} from './importedWeapons';
import type {DungeonTextureSet} from './textures';
import {npcBones} from './npcMotion';
import {alignRelaxedHand,fittedHandAxis,curveHand,type HandGrip} from './handPose';
import {swordArc,type SlashDirection} from './heroCombatPose';
import {bindHeroLegs,aimLegJoint,type HeroLegBinding} from './heroLegRig';
import {runSpring} from './runSpring';
import {locomotionCadence} from './locomotionCadence';
import {NO_JUMP,type JumpPose} from './heroJump';

const M=T.MathUtils;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const quat=()=>new T.Quaternion();
const riggedAssets:Record<HeroClassId,number>={warrior:3,rogue:3,mage:3,necromancer:3};
const isCaster=(kind:HeroClassId)=>kind==='mage'||kind==='necromancer';

// Original running cycle, based on the sagittal sequence of loading,
// push-off, early heel recovery, knee drive, and terminal swing.
// Interpolate key poses with continuous tangents instead of sinusoidal marching.
function curve(keys:readonly (readonly [number,number])[],t:number,startTangent?:number,endTangent?:number){
  const u=M.clamp(t,0,1);
  let i=0;while(i<keys.length-2&&u>keys[i+1][0])i++;
  const [a,y]=keys[i],[b,z]=keys[i+1];
  const p=(u-a)/(b-a);
  const m0=i===0?(startTangent??(z-y)/(b-a)):(z-keys[i-1][1])/(b-keys[i-1][0]);
  const m1=i===keys.length-2?(endTangent??(z-y)/(b-a)):(keys[i+2][1]-y)/(keys[i+2][0]-a);
  return (2*p**3-3*p*p+1)*y+(p**3-2*p*p+p)*(b-a)*m0+(-2*p**3+3*p*p)*z+(p**3-p*p)*(b-a)*m1;
}
const recoveryZ=[[0,-1],[.12,-1.08],[.38,-.49],[.63,.61],[.88,1.08],[1,1]] as const;
// Knee flexion is measured from a straight leg (0 degrees). Absorb impact,
// extend through push-off, recover the heel, and then extend into landing.
const stanceKnee=[[0,24],[.24,39],[.45,46],[.66,35],[.85,23],[1,21]] as const;
const swingKnee=[[0,21],[.16,60],[.38,99],[.53,95],[.72,65],[.90,29],[1,24]] as const;
const recoveryPitch=[[0,.63],[.18,.76],[.43,.30],[.66,-.02],[.87,-.20],[1,-.16]] as const;
const stancePitch=[[0,-.16],[.24,-.02],[.48,.02],[.76,.25],[1,.63]] as const;
const runStyles={
  warrior:{stride:2.46,stance:.35,lean:.24,arm:.38,elbow:1.03,fastStride:.40},
  rogue:{stride:2.63,stance:.34,lean:.28,arm:.36,elbow:1.09,fastStride:.42},
  mage:{stride:2.39,stance:.35,lean:.23,arm:.36,elbow:1.02,fastStride:.40},
  necromancer:{stride:2.42,stance:.35,lean:.24,arm:.37,elbow:1.04,fastStride:.40},
};

// The cycle covers a full left + right stride. At higher gear-boosted speeds,
// extend the stride and shorten ground contact before increasing cadence.
export const MAX_HERO_RUN_CYCLES=2.5;
export function heroRunCadence(speed:number,worldStride:number){
  return locomotionCadence(speed,worldStride).cycles;
}
export function heroRunProfile(kind:HeroClassId,speed:number){
  const style=runStyles[kind],normal=kind==='rogue'?7.5:kind==='mage'?6.6:kind==='necromancer'?6.5:6.4;
  const pace=M.smoothstep(speed,0,6.4);
  const fast=M.smoothstep(speed,3.8,normal);
  const over=Math.max(0,speed/normal-1);
  const stride=M.lerp(1.05,style.stride,pace)*(1+style.fastStride*fast)*(1+Math.min(.36,over*.72));
  const stance=M.lerp(.62,style.stance,M.smoothstep(speed,1.4,3.8))-.040*fast-Math.min(.045,over*.10);
  return {pace,fast,stride,stance,reachRatio:M.lerp(.43,kind==='rogue'?.72:.69,fast)};
}

// All characters use the original authored mesh/material, with independent
// skin weights and a shared 17-joint naming convention.
export class HeroAvatarPose {
  private bones:Map<string,T.Bone>;
  private legBinding:HeroLegBinding;
  private rest=new Map<string,T.Vector3>();
  private palmAxes=new Map<string,T.Vector3>();
  private grips=new Map<string,HandGrip>();
  grip(side='R'){return this.grips.get(side)!;}
  private phase=0;
  private move=0;
  private visualSpeed=0;
  private smoothArmLead=0;
  private smoothHipY:number|undefined;
  private forward=1;
  private side=0;
  private death=0;
  private swordGripOffset:T.Quaternion|undefined;
  private swordJoints=new Map<string,T.Quaternion>();
  private swordRecovery=0;
  setSwordGripOffset(q:T.Quaternion){this.swordGripOffset=q.clone();}
  constructor(private model:T.Group,private kind:HeroClassId){
    this.bones=npcBones(model);
    if(this.bones.size!==17)throw new Error('Hero rig is incomplete');
    this.legBinding=bindHeroLegs(model,this.bones,kind);
    for(const [name,bone] of this.bones)this.rest.set(name,bone.position.clone());
    for(const [label,sign] of [['L',-1],['R',1]] as const){
      const hand=this.bone('Hand'+label),axis=fittedHandAxis(model,hand,v(sign,0,0),.55);
      this.palmAxes.set(label,axis);
      this.grips.set(label,curveHand(model,hand,axis,kind==='rogue'?v(0,0,1):v(0,1,0),sign,label==='R'||kind==='rogue'||kind==='necromancer'));
    }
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
  update(dt:number,time:number,dx:number,dz:number,yaw:number,progress:number,combo:number,skill:boolean,hurt=0,jump:JumpPose|false=false,dead=false,slashDirection:SlashDirection=1){
    const flight=jump||NO_JUMP;
    const caster=isCaster(this.kind),rogue=this.kind==='rogue',casting=caster&&skill;
    const speed=Math.hypot(dx,dz)/Math.max(dt,.001);
    const style=runStyles[this.kind];
    const scale=this.model.getWorldScale(v()).y;
    this.visualSpeed=M.damp(this.visualSpeed,Math.min(speed,30),14,dt);
    const {pace,fast,stride:maxStride,stance,reachRatio}=heroRunProfile(this.kind,this.visualSpeed);
    const legLength=this.rest.get('ShinL')!.length()+this.rest.get('FootL')!.length();
    const cadence=locomotionCadence(this.visualSpeed,Math.min(maxStride*1.12,2*legLength*reachRatio/stance)*scale);
    const stride=cadence.distance/scale;
    this.move=M.damp(this.move,dead?0:Math.min(1,speed/1.35),18,dt);
    const w=this.move*(1-flight.weight);
    this.phase=M.euclideanModulo(this.phase+cadence.cycles*dt*(1-flight.weight),1);
    if(speed>.05){const dist=Math.hypot(dx,dz);this.forward=M.damp(this.forward,(dx*Math.sin(yaw)+dz*Math.cos(yaw))/dist,18,dt);this.side=M.damp(this.side,(dx*Math.cos(yaw)-dz*Math.sin(yaw))/dist,18,dt);}
    const cycle=this.phase*Math.PI*2;
    const counter=Math.cos(cycle+.72)*w,support=Math.sin(cycle+.38)*w,breath=Math.sin(time*2.15)*(1-w);
    const p=M.clamp(progress,0,1);
    const prep=M.smoothstep(p,0,.19)*(1-M.smoothstep(p,.22,.43));
    const contact=M.smoothstep(p,.19,.43)*(1-M.smoothstep(p,.44,.94));
    const follow=M.smoothstep(p,.42,.64)*(1-M.smoothstep(p,.65,1));
    const power=skill?1.13:1;
    const sweep=(prep-follow*.9)*(this.kind==='warrior'&&!skill?slashDirection:combo===0?-1:1)*power;
    this.reset();
    this.model.rotation.x=0;this.model.position.y=0;
    // Two flight arcs per stride: body compresses under the support leg,
    // rises at push-off and falls before the next landing.
    const stepPhase=M.euclideanModulo(this.phase*2,1);
    const spring=runSpring(this.phase,stance,pace,fast)*w*(1-.65*contact);
    const hips=this.bone('Hips');
    // Baseline flight arc; the planted-leg constraint below refines the pelvis height.
    const landingWeight=(.5+.5*Math.cos(Math.PI*2*(stepPhase-.08)))**2;
    const landingDrop=fast*w*.016*landingWeight;
    const bounce=-.024-.022*Math.cos(Math.PI*2*(stepPhase-.18));
    hips.position.y+=M.lerp(-.025,bounce,w)-landingDrop-.043*contact-.11*flight.crouch-.025*flight.tuck-.025*hurt;
    // Shift the pelvis towards the loaded leg, with a small opposing ribcage
    // tilt and axial rotation. In particular, do not jump at phase wrap.
    hips.position.x-=.008*support;
    this.rotate('Hips',.055*w+.055*flight.crouch,.042*counter,-.018*support);
    this.rotate('Spine',style.lean*.58*w+.13*flight.crouch+.09*flight.tuck+.018*breath+.10*contact-.06*prep-.10*hurt,-.045*counter-.10*sweep,.012*support);
    this.rotate('Chest',style.lean*.42*w+.08*flight.crouch+.045*flight.tuck+.13*contact-.07*prep,-.09*counter+(casting?.23:.65)*sweep-.11*contact,.018*support-.07*sweep);
    this.rotate('Neck',-.12*w-.11*flight.crouch-.07*flight.tuck-.1*contact);
    this.rotate('Head',-.105*w+.015*breath+.08*hurt,.04*Math.sin(time*.82)*(1-contact)*(1-w)+.06*counter);
    this.model.updateWorldMatrix(true,true);
    const rootQ=this.model.getWorldQuaternion(quat());
    // First establish both ankle goals and support constraints. A planted
    // foot must stay on the ground, so accommodate its knee bend at the pelvis.
    const goals=[];
    let hipCorrection=0,supportWeight=0;
    for(const [i,label] of ['L','R'].entries()){
      const sign=i===0?-1:1;
      const thigh=this.bone('Thigh'+label),shin=this.bone('Shin'+label),foot=this.bone('Foot'+label);
      const hip=thigh.getWorldPosition(v()),knee=shin.getWorldPosition(v()),ankle=foot.getWorldPosition(v());
      const a=hip.distanceTo(knee),b=knee.distanceTo(ankle);
      const phase=M.euclideanModulo(this.phase+i*.5,1);
      const swing=phase>=stance;
      const u=swing?(phase-stance)/(1-stance):phase/stance;
      // Walking has double support; running shortens stance and allows flight.
      // During contact the foot travels backwards at the same rate as the body.
      const reach=Math.min((a+b)/scale*reachRatio,stride*stance*.5);
      // Match the swing tangent to the planted-foot velocity at both ends.
      const tangent=-2*(1-stance)/stance;
      const track=w*reach*(swing?curve(recoveryZ,u,tangent,tangent):1-2*u);
      const pitch=w*curve(swing?recoveryPitch:stancePitch,u,0,0)+.16*flight.tuck;
      const restAnkle=this.rest.get('Hips')!.clone().add(this.rest.get('Thigh'+label)!).add(this.rest.get('Shin'+label)!).add(this.rest.get('Foot'+label)!);
      // Roll from heel to toe, with ankle height compensated for the boot sole.
      const {toe,heel,lane}=this.legBinding.sole;
      const soleOffset=restAnkle.y*(Math.cos(pitch)-1)+(pitch>=0?toe*Math.sin(pitch):-heel*Math.sin(pitch));
      // Feet travel in two narrow, parallel lanes. No forced outward
      // knee/ankle swing when a character is turning into the movement.
      restAnkle.x=M.lerp(restAnkle.x,sign*lane,w)+track*M.clamp(this.side,-.10,.10)+sign*.025*contact;
      restAnkle.z+=track*this.forward+sign*(.035*prep-.04*contact)*(1-w);
      restAnkle.y+=soleOffset;
      // Both feet leave the floor with the root. Tuck one knee slightly
      // higher than the other, then extend the legs before touchdown.
      restAnkle.y+=(sign>0?.19:.14)*flight.tuck;
      restAnkle.z+=(sign>0?.115:-.075)*flight.tuck;
      // Use the real limb lengths of this model, and choose a continuous
      // flexion angle instead of allowing an almost straight IK triangle.
      const cycleFlex=curve(swing?swingKnee:stanceKnee,u,0,0);
      // The heel folds further only at a genuine fast run. At low speed
      // the leg recovers in a smaller arc rather than kicking up to 100°.
      const bendScale=M.lerp(.67,caster?.87:.96,pace);
      const flex=M.degToRad(M.lerp(10,swing?22+(cycleFlex-22)*bendScale:cycleFlex,w));
      const length=Math.sqrt(a*a+b*b+2*a*b*Math.cos(flex));
      const target=this.model.localToWorld(restAnkle.clone());
      const horizontal=Math.hypot(target.x-hip.x,target.z-hip.z);
      const supportFlex=swing?M.degToRad(M.lerp(10,u<.5?21:24,w)):flex;
      const supportLength=Math.sqrt(a*a+b*b+2*a*b*Math.cos(supportFlex));
      const vertical=Math.sqrt(Math.max(0,supportLength*supportLength-horizontal*horizontal));
      const planted=swing?1-M.smoothstep(u,0,.25)+M.smoothstep(u,.75,1):1;
      // Blend the correction to zero during flight, keeping the transition
      // into/out of each foot plant continuous.
      const weight=planted*w;
      hipCorrection+=(target.y+vertical-hip.y)*weight;
      supportWeight+=weight;
      goals.push({sign,thigh,shin,foot,a,b,swing,restAnkle,pitch,length});
    }
    const desiredHipY=hips.position.y+(hipCorrection/Math.max(1,supportWeight)+spring)/scale;
    // The pelvis has inertia; smooth the lift immediately after push-off.
    this.smoothHipY=M.damp(this.smoothHipY??desiredHipY,desiredHipY,M.lerp(72,26,fast),dt);
    hips.position.y=this.smoothHipY;
    this.model.updateWorldMatrix(true,true);
    for(const {sign,thigh,shin,foot,a,b,swing,restAnkle,pitch,length} of goals){
      const hip=thigh.getWorldPosition(v());
      const target=this.model.localToWorld(restAnkle);
      if(swing){
        target.y+=spring;
        // Raise the ankle by the amount needed for heel recovery; never
        // lower it below the rolling sole. The knee then naturally extends
        // forward as the swing progresses.
        const horizontal=Math.hypot(target.x-hip.x,target.z-hip.z);
        const vertical=Math.sqrt(Math.max(0,length*length-horizontal*horizontal));
        target.y=Math.max(target.y,hip.y-vertical);
      }
      const maxFlex=M.degToRad(110);
      const minLength=Math.sqrt(a*a+b*b+2*a*b*Math.cos(maxFlex));
      // Keep a visible bend even during push-off and terminal swing.
      // This also prevents IK from locking the knee if pelvis inertia lags.
      const minFlex=M.degToRad(M.lerp(5,18,w));
      const maxLength=Math.min(a+b-.002*scale,Math.sqrt(a*a+b*b+2*a*b*Math.cos(minFlex)));
      if(!swing&&target.distanceTo(hip)>maxLength){
        const h=Math.hypot(target.x-hip.x,target.z-hip.z);
        const permitted=Math.sqrt(Math.max(0,maxLength**2-(target.y-hip.y)**2));
        if(h>permitted&&h>.0001){
          target.x=hip.x+(target.x-hip.x)*permitted/h;
          target.z=hip.z+(target.z-hip.z)*permitted/h;
        }
      }
      const dir=target.clone().sub(hip),len=M.clamp(dir.length(),minLength,maxLength);
      dir.normalize();target.copy(hip).addScaledVector(dir,len);
      const bend=v(0,0,1).applyQuaternion(rootQ);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
      const along=(a*a+len*len-b*b)/(2*len);
      const mid=hip.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
      const hinge=bend.clone().cross(dir).normalize();
      aimLegJoint(thigh,shin,mid,hinge);aimLegJoint(shin,foot,target,hinge);
      const footTurn=quat().setFromAxisAngle(v(0,1,0),this.side*w*.05+sign*.025);
      const q=rootQ.clone().multiply(footTurn).multiply(quat().setFromAxisAngle(v(1,0,0),pitch));
      foot.quaternion.copy(foot.parent!.getWorldQuaternion(quat()).invert().multiply(q));
    }
    this.legBinding.update();
    // Read the solved thigh positions, not the clock: heel recovery, knee
    // drive and stance use different timing, so a separate sinusoidal arm
    // cycle cannot reliably stay in anatomical opposition.
    this.model.updateWorldMatrix(true,true);
    const forwardAxis=v(0,0,1).applyQuaternion(rootQ);
    const thighLead=(label:string)=>this.bone('Shin'+label).getWorldPosition(v()).sub(
      this.bone('Thigh'+label).getWorldPosition(v())).dot(forwardAxis)/scale;
    // Smooth saturation instead of a hard clamp removes the abrupt stop
    // at the extremes of the swing while preserving the opposite-leg sign.
    const rawLead=Math.tanh((thighLead('L')-thighLead('R'))/.62)*w;
    this.smoothArmLead=M.damp(this.smoothArmLead,rawLead,38,dt);
    // Small amount of damping absorbs sharp IK transitions without letting
    // the arm drift substantially behind the opposite thigh.
    const legLead=M.lerp(rawLead,this.smoothArmLead,.35);
    for(const [i,label] of ['L','R'].entries()){
      const sign=i===0?-1:1;
      // Shoulder Z lowers the T-pose; the opposite shoulder advances with
      // the leading thigh, and the elbow bends around its anatomical axis.
      const attackArm=rogue&&combo===0?i===0:i===1;
      const armDrive=-sign*legLead;
      const pump=armDrive*style.arm*(1+.22*fast);
      let armPitch=M.lerp(.06,-.12,w)+pump,spread=M.lerp(1.38,1.30,w),flex=M.lerp(.22,style.elbow,w)-.075*armDrive;
      let twist=0;
      if(casting){
        armPitch-= (attackArm?.95:.65)*contact+.48*prep;
        flex+=.62*prep-.12*contact;spread-=.18*prep+.12*contact;twist=sign*.12*prep;
      }else if(attackArm&&(this.kind!=='warrior'||skill)){
        armPitch+=.64*prep-1.42*contact-.24*follow;
        flex+=.78*prep-.16*contact;spread-=.35*prep+.23*contact;
        twist=-sign*(.6*prep-.55*contact);
      }else{
        armPitch-=.35*contact;flex+=.35*contact;
      }
      // Anticipation brings arms slightly back; in the air keep the
      // weapon-bearing fists close, elbows folded and arms balancing.
      armPitch+=.24*flight.crouch-.42*flight.tuck;
      flex+=.30*flight.crouch+.50*flight.tuck;
      spread-=.09*flight.tuck;
      this.rotate('UpperArm'+label,armPitch,twist,-sign*spread);
      this.rotate('Forearm'+label,0,-sign*flex,sign*(.08*contact+.035*w));
      // The supplied models have different palm axes in their T-poses:
      // the rogue's thumb lies along Z, the other three along +Y.
      alignRelaxedHand(this.bone('Hand'+label),this.bone('Forearm'+label),rootQ,
        this.palmAxes.get(label)!,this.kind==='rogue'?v(0,0,1):v(0,1,0),sign,
        casting?.23*contact:.12*contact);
    }
    if(this.kind==='warrior'&&!skill&&this.swordGripOffset&&p<1){
      // Guide the right hand along an arc in front of the chest, with an
      // anatomical elbow pole. The sword stays attached to the same grip.
      const arc=swordArc(p,slashDirection);
      const upper=this.bone('UpperArmR'),elbow=this.bone('ForearmR'),hand=this.bone('HandR');
      const baseUpper=upper.quaternion.clone(),baseElbow=elbow.quaternion.clone();
      const shoulder=upper.getWorldPosition(v());
      const a=shoulder.distanceTo(elbow.getWorldPosition(v())),b=elbow.getWorldPosition(v()).distanceTo(hand.getWorldPosition(v()));
      const reach=(a+b)*.70;
      const goal=shoulder.clone().add(v(Math.sin(arc.handAngle)*reach,arc.handHeight*scale,Math.cos(arc.handAngle)*reach).applyQuaternion(rootQ));
      const target=goal;
      const dir=target.clone().sub(shoulder),len=M.clamp(dir.length(),Math.abs(a-b)+.02*scale,a+b-.022*scale);
      dir.normalize();target.copy(shoulder).addScaledVector(dir,len);
      const pole=v(.85,-.56,-.16).applyQuaternion(rootQ);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
      const along=(a*a+len*len-b*b)/(2*len);
      const mid=shoulder.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      this.aim(upper,elbow,mid);this.aim(elbow,hand,target);
      upper.quaternion.copy(baseUpper.slerp(upper.quaternion,arc.weight));
      elbow.quaternion.copy(baseElbow.slerp(elbow.quaternion,arc.weight));
      upper.updateWorldMatrix(true,true);
      alignRelaxedHand(hand,elbow,rootQ,this.palmAxes.get('R')!,v(0,1,0),1);
      const swordWorld=rootQ.clone().multiply(quat().setFromEuler(new T.Euler(arc.bladePitch,arc.bladeAngle,0,'YXZ')));
      const bladeAxis=v(0,0,1).applyQuaternion(swordWorld);
      const desired=swordWorld.multiply(this.swordGripOffset.clone().invert());
      const fore=hand.getWorldPosition(v()).sub(elbow.getWorldPosition(v())).normalize();
      // Choose the roll of the hilt around the blade axis that best aligns
      // the palm with the forearm. This preserves a horizontal/diagonal cut
      // instead of flipping the sword vertically to accommodate the wrist.
      const finger=this.palmAxes.get('R')!.clone().applyQuaternion(desired);
      const fa=finger.clone().addScaledVector(bladeAxis,-finger.dot(bladeAxis)).normalize();
      const fb=fore.clone().addScaledVector(bladeAxis,-fore.dot(bladeAxis)).normalize();
      if(fa.lengthSq()>.01&&fb.lengthSq()>.01){
        desired.premultiply(quat().setFromAxisAngle(bladeAxis,Math.atan2(bladeAxis.dot(fa.clone().cross(fb)),fa.dot(fb))));
      }
      finger.copy(this.palmAxes.get('R')!).applyQuaternion(desired);
      const angle=finger.angleTo(fore);
      if(angle>.56){
        const axis=finger.clone().cross(fore).normalize();
        if(axis.lengthSq()>.01)desired.premultiply(quat().setFromAxisAngle(axis,angle-.56));
      }
      const local=hand.parent!.getWorldQuaternion(quat()).invert().multiply(desired);
      hand.quaternion.slerp(local,arc.weight);
    }
    if(this.kind==='warrior'){
      const active=!skill&&p<1&&!!this.swordGripOffset;
      this.swordRecovery=active?.13:Math.max(0,this.swordRecovery-dt);
      // The shortest quaternion interpolation can change hemisphere near a
      // fully pronated wrist. Cap angular change between actual rendered
      // frames so the sword never teleports during the diagonal arc.
      for(const name of ['UpperArmR','ForearmR','HandR']){
        const bone=this.bone(name),prev=this.swordJoints.get(name);
        if(prev&&(active||this.swordRecovery>0)){
          const rate=name==='HandR'?20:17;
          bone.quaternion.copy(prev.clone().rotateTowards(bone.quaternion,rate*dt));
        }
        this.swordJoints.set(name,bone.quaternion.clone());
      }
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

/** Calibrate the neutral, boot-to-head height without changing body proportions. */
export function heroScaleForModel(model:T.Object3D){
  model.updateWorldMatrix(true,true);
  const height=new T.Box3().setFromObject(model,true).getSize(v()).y;
  return height>.5&&Number.isFinite(height)?HERO_HEIGHT/height:HERO_MODEL_SCALE;
}

export function mountHeroAvatar(actor:ArticulatedActor,kind:HeroClassId,onReady:()=>void,textures:DungeonTextureSet){
  let disposed=false,model:T.Group|undefined,pose:HeroAvatarPose|undefined;
  const weapon=new T.Group();
  const offhand=new T.Group();
  weapon.name='HeldWeapon';offhand.name='OffhandWeapon';
  const offhandParts:{part:T.Object3D,position:T.Vector3,quaternion:T.Quaternion}[]=[];
  let hand:T.Bone|undefined,gripOffset=quat(),neutralGrip=quat(),weaponCenter=v();
  let offhandOffset=quat();
  let selectedKey='',weaponRequest=0,offhandImported:T.Group|undefined;
  const visualContainer=()=>model?.visible?weapon:actor.weaponPivot as T.Group;
  function fitGrip(){
    if(!model||!hand||!pose)return;
    const built=weapon.children[0];
    gripOffset.copy(neutralGrip);
    const axis=new T.Vector3(...(built?.userData.gripAxis??[0,0,1]) as [number,number,number]);
    weaponCenter.set(...(built?.userData.gripCenter??[0,.02,-.06]) as [number,number,number]);
    gripOffset.premultiply(quat().setFromUnitVectors(axis.applyQuaternion(gripOffset),pose.grip().axis));
    if(kind==='warrior')pose.setSwordGripOffset(gripOffset);
  }
  function replaceWeapon(group:T.Group){
    const container=visualContainer();
    disposeChildVisualGroup(container);
    container.add(group);
    if(actor.equipMaterials)actor.equipMaterials.weapon=[];
    actor.weaponAccentMaterials=[];
    fitGrip();positionWeapon();onReady();
  }
  function setWeapon(item:LootItem|null){
    if(disposed)return;
    const icon=item?.iconId??starterWeaponIcon[kind],key=icon+':'+(item?.material??'default');
    if(key===selectedKey)return;
    const first=!selectedKey;selectedKey=key;const request=++weaponRequest;
    const fallback=()=>{
      if(first&&icon===starterWeaponIcon[kind]&&visualContainer().children.length)return;
      const built=buildEquippedWeaponGroup(item,kind,textures);
      replaceWeapon(built.group);
    };
    // Retain the current weapon until the selected atlas is ready, avoiding
    // a procedural flash. Unsupported models keep the existing fallback.
    if(!weaponSheets[authoredWeaponIcon(icon)]){fallback();return;}
    void loadImportedWeapon(icon).then(group=>{
      if(!group)return;
      if(disposed||request!==weaponRequest){disposeChildVisualGroup(group);return;}
      replaceWeapon(group);
    }).catch(error=>{
      if(!disposed&&request===weaponRequest){
        console.warn('Weapon unavailable; using existing visual',icon,error);
        fallback();
      }
    });
  }
  function positionWeapon(){
    if(!model||!hand||!pose)return;
    const grip=hand.localToWorld(pose.grip().center.clone());
    weapon.quaternion.copy(model.getWorldQuaternion(quat()).invert().multiply(hand.getWorldQuaternion(quat())).multiply(gripOffset));
    weapon.position.copy(model.worldToLocal(grip)).sub(weaponCenter.clone().applyQuaternion(weapon.quaternion));
    if(offhand.children.length){
      const left=pose.bone('HandL');
      offhand.position.copy(model.worldToLocal(left.localToWorld(pose.grip('L').center.clone())));
      offhand.quaternion.copy(model.getWorldQuaternion(quat()).invert().multiply(left.getWorldQuaternion(quat())).multiply(offhandOffset));
    }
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
    actor.root.scale.setScalar(heroScaleForModel(model));
    actor.root.add(model);
    actor.root.updateWorldMatrix(true,true);
    pose=new HeroAvatarPose(model,kind);
    pose.update(1/60,0,0,0,0,1,1,false);
    hand=pose.bone('HandR');
    neutralGrip=hand.getWorldQuaternion(quat()).invert().multiply(model.getWorldQuaternion(quat()));
    // Transfer the existing class-specific offhand as well. Keep authored
    // visual offsets relative to the grip instead of to the old forearm.
    const left=pose.bone('HandL');
    offhandOffset=left.getWorldQuaternion(quat()).invert().multiply(model.getWorldQuaternion(quat()));
    offhandOffset.premultiply(quat().setFromUnitVectors(v(0,0,1).applyQuaternion(offhandOffset),pose.grip('L').axis));
    for(const part of actor.offhandVisuals??[]){
      offhandParts.push({part,position:part.position.clone(),quaternion:part.quaternion.clone()});
      offhand.add(part);
      part.position.sub(kind==='rogue'?v(0,-.52,.04):v(-.04,-.5,.1));
    }
    if(offhand.children.length){
      // Offhand dagger/focus should be smaller than the main weapon.
      offhand.scale.setScalar(kind==='rogue'?.74:.80);model.add(offhand);
    }
    // Transfer the current weapon to the rigged palm. Armor, helmet and other
    // gear still do not replace any part of the uploaded character appearance.
    for(const part of [...actor.weaponPivot.children])weapon.add(part);
    model.add(weapon);fitGrip();positionWeapon();
    actor.bodyGroup.visible=false;model.visible=true;onReady();
    if(kind==='rogue'&&offhand.children.length){
      void loadImportedWeapon('wpn_ruby_dagger').then(group=>{
        if(!group)return;
        if(disposed){disposeChildVisualGroup(group);return;}
        for(const entry of offhandParts)entry.part.visible=false;
        offhandImported=group;offhand.add(group);onReady();
      }).catch(()=>{});
    }
  })().catch(error=>{if(!disposed)console.warn('Hero avatar unavailable; using built-in model',error);});
  return {
    get ready(){return !!pose&&!!model?.visible;},
    setWeapon,
    update(dt:number,time:number,dx:number,dz:number,yaw:number,progress:number,combo:number,skill:boolean,hurt=0,jump:JumpPose|false=false,dead=false,slashDirection:SlashDirection=1){
      pose?.update(dt,time,dx,dz,yaw,progress,combo,skill,hurt,jump,dead,slashDirection);positionWeapon();
    },
    dispose(){
      disposed=true;weaponRequest++;
      if(offhandImported){offhandImported.removeFromParent();disposeChildVisualGroup(offhandImported);}
      // The weapon belongs to the old actor and is disposed with it.
      if(model){for(const part of [...weapon.children])actor.weaponPivot.add(part);for(const {part,position,quaternion} of offhandParts){part.visible=true;actor.leftArm.add(part);part.position.copy(position);part.quaternion.copy(quaternion);}offhand.removeFromParent();weapon.removeFromParent();model.removeFromParent();releaseModel(model);}
      model=undefined;pose=undefined;hand=undefined;
    }
  };
}
