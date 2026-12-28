import {pawSwipePose,swordArc,spiderBitePose,type MeleeFrame} from './heroCombatPose';
import {MathUtils as M, type Object3D} from 'three';
import {isQuadruped,quadrupedProfile,quadrupedBody,quadrupedFoot,solveQuadrupedLeg} from './quadrupedGait';
import type {ArticulatedActor,EnemyKind,BossArchetypeId} from './models';

export type EnemyMotionState={kind:EnemyKind;boss?:BossArchetypeId;phase:number;travel:number;time:number;windup:number;impact:number;hurt:number;strideRatio?:number;strike?:MeleeFrame};
const tau=2*Math.PI;
function leg(hip:Object3D,knee:Object3D,ankle:Object3D,p:number,w:number,crouch:number,heavy:boolean){
  const cycle=M.euclideanModulo(p/tau,1),stance=heavy?.64:.56;
  const swing=cycle>=stance;
  const u=swing?(cycle-stance)/(1-stance):cycle/stance;
  const l1=Math.abs(knee.position.y),l2=Math.abs(ankle.position.y);
  const reach=(l1+l2)*.38*w;
  const z=reach*(swing?M.lerp(-1,1,M.smoothstep(u,0,1)):1-2*u);
  const lift=swing?Math.sin(u*Math.PI)*(l1+l2)*.20*w:0;
  const y=-l1-l2+crouch+lift;
  const d=M.clamp(Math.hypot(y,z),Math.abs(l1-l2)+.001,l1+l2-.001);
  const bend=Math.PI-Math.acos(M.clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1));
  hip.rotation.x=-Math.atan2(z,-y)-Math.atan2(l2*Math.sin(bend),l1+l2*Math.cos(bend));
  knee.rotation.x=bend;
  ankle.rotation.x=-hip.rotation.x-bend;
}

export function animateEnemyPose(a:ArticulatedActor,s:EnemyMotionState,dt:number){
  const {kind,boss,phase:p,time:t}=s,w=M.clamp(s.travel,0,1),wind=M.smoothstep(s.windup,0,1),hit=M.clamp(s.impact,0,1),hurt=s.hurt;
  const heavy=kind==='boss'||['knight','sentinel','brute','ogre','golem','demon','mushroom','leshy'].includes(kind);
  const stride=Math.sin(p)*w, breath=Math.sin(t*2.1);
  const broad=['knight','sentinel','brute','ogre','demon','imp'].includes(kind)||boss==='blood_archdemon';
  const idle=(1-w)*(1-Math.max(wind,hit,s.strike?1:0));
  const groundRig=!!(a.leftKnee&&a.rightKnee&&a.leftAnkle&&a.rightAnkle);
  const flying=kind==='imp'||kind==='wraith';
  const attack=s.strike?0:hit>0?M.smoothstep(hit,0,1):0;
  const anticipation=s.strike?0:wind*(1-attack);
  const settle=(o:Object3D|undefined,axis:'x'|'y'|'z',target:number,rate=15)=>{if(o)o.rotation[axis]=M.damp(o.rotation[axis],target,rate,dt);};
  if(isQuadruped(kind)&&a.locomotionLegs?.length){
    const swipe=s.strike?pawSwipePose(s.strike.progress,s.strike.direction):undefined;
    const phase=M.euclideanModulo(p/tau,1),profile=quadrupedProfile(kind,w*(1-(swipe?.weight??0))*(1-.65*attack)*(1-.5*anticipation),s.strideRatio);
    const height=1.15,body=quadrupedBody(profile,phase,height);
    const pitch=body.pitch+(swipe?.pitch??(-.10*anticipation+.12*attack));
    const y=body.y+(swipe?.bodyY??(-.035*anticipation+.025*attack))*height;
    a.bodyGroup.rotation.set(pitch,0,body.roll+(swipe?.roll??0));
    a.bodyGroup.position.z=(swipe?.forward??0)*height*a.bodyGroup.scale.x;
    a.bodyGroup.position.y=y*a.bodyGroup.scale.x;
    for(const limb of a.locomotionLegs){
      if(!limb.ankle)continue;
      const front=limb.index===0,step=quadrupedFoot(profile,phase,front,limb.side>0?'L':'R',height);
      const hitting=swipe&&front&&limb.side===(swipe.direction===-1?1:-1);
      const angles=solveQuadrupedLeg(.05-limb.hip.position.y-y+step.lift+limb.hip.position.z*pitch+(hitting?swipe.lift*height:0),
        step.z-(swipe?.forward??0)*height+(hitting?swipe.reach*height:0),Math.abs(limb.knee.position.y),Math.abs(limb.ankle.position.y),front);
      limb.hip.rotation.set(angles.upper,0,0);limb.knee.rotation.set(angles.lower,0,0);
      limb.ankle.rotation.set(angles.paw+step.pitch-pitch+(hitting?swipe.pawPitch:0),0,0);
    }
    settle(a.headGroup,'x',.026*breath*idle);
    settle(a.tailPivot,'x',.11*body.gather*profile.gallop+.025*breath*idle);
    settle(a.tailPivot,'y',Math.sin(t*2.7+p)*(kind==='bear'?.07:.18));
    return;
  }
  if(['spider','beetle','mimic','toad'].includes(kind)){
    const bite=s.strike?spiderBitePose(s.strike.progress):undefined;
    a.bodyGroup.rotation.set((bite?.pitch??0)+.035*w*Math.cos(p*2)+.018*breath*idle,0,.012*Math.sin(t*.9)*idle);
    a.bodyGroup.position.y=((bite?.lift??0)-.055*(bite?.load??0)+.02*Math.abs(stride)*(1-(bite?.weight??0)))*a.bodyGroup.scale.x;
    for(const l of a.locomotionLegs??[]){
      const q=p+(l.index%2+(l.side>0?0:1))*Math.PI;
      const front=l.index===0;
      l.hip.rotation.set(0,l.side*(Math.sin(q)*.35*w*(1-(bite?.weight??0))-(front?.35:.12)*(bite?.leap??0)),0);
      l.knee.rotation.z=l.side*(Math.max(0,Math.cos(q))*.32*w*(1-(bite?.weight??0))+.22*(bite?.load??0)+.15*(bite?.leap??0));
    }
    return;
  }
  let bodyY=0,pitch=.10*w,roll=.045*stride,yaw=.09*stride;
  let left=.43*stride,right=-.43*stride,el=.14*w,er=.20*w;
  let lz=0,rz=0;
  if(groundRig&&!flying){
    const crouch=.025+.035*w+.065*anticipation+.06*attack+.035*hurt;
    leg(a.leftLeg,a.leftKnee!,a.leftAnkle!,p,w,crouch,heavy);
    leg(a.rightLeg,a.rightKnee!,a.rightAnkle!,p+Math.PI,w,crouch,heavy);
    bodyY=-crouch*a.bodyGroup.scale.x;
    const armAmp=broad?.74:heavy?.29:.52;
    left=armAmp*stride;right=-armAmp*stride;
    pitch=(heavy?.075:.15)*w+breath*.017;
    roll=(broad?.12:heavy?.07:.035)*stride;
    yaw=(broad?.23:heavy?.07:.13)*stride;
  }else if(flying){
    bodyY=(kind==='imp'?.42:.28)+Math.sin(t*(kind==='imp'?6.5:3.4))*.1;
    pitch=.28*w;
    left=-.27-.18*w;right=-.25-.18*w;
    settle(a.leftLeg,'x',.35*w+.10*Math.sin(t*5));
    settle(a.rightLeg,'x',.35*w-.10*Math.sin(t*5));
  }else if(['wolf','bear','toad','spider','beetle'].includes(kind)){
    const insect=kind==='spider'||kind==='beetle';
    const amp=(kind==='wolf'||kind==='bear')?.55:kind==='toad'?.39:.35;
    left=a.locomotionLegs?0:amp*stride;right=-left;
    settle(a.leftLeg,'x',-left);settle(a.rightLeg,'x',left);
    if(insect&&!a.locomotionLegs){lz=.12*Math.max(0,Math.cos(p))*w;rz=-.12*Math.max(0,-Math.cos(p))*w;}
    bodyY=.025*Math.abs(stride)-.05*anticipation+.04*attack;
    pitch=.065*w*Math.cos(p*2)-.14*anticipation+.15*attack;
    roll=.035*stride;
    if(a.locomotionLegs)for(const l of a.locomotionLegs){
      const q=p+(l.index%2+(l.side>0?0:1))*Math.PI;
      settle(l.hip,insect?'y':'x',Math.sin(q)*amp*w*(insect?l.side:1));
      settle(l.knee,insect?'z':'x',Math.max(0,Math.cos(q))*.32*w*(insect?l.side:1));
    }
  }else{
    settle(a.leftLeg,'x',-.48*stride);settle(a.rightLeg,'x',.48*stride);
    bodyY=.035*Math.abs(stride);
  }
  // An attack reaches its contact pose at the gameplay hit, then recovers.
  // Distinct silhouettes: scythe sweep, spell, overhead smash, shield and claw.
  if(groundRig||flying){
    const cast=boss==='ash_inquisitor'||kind==='cultist'||kind==='wraith';
    const sweep=boss==='bone_reaper'||kind==='skeleton';
    const shield=boss==='iron_tyrant'||kind==='knight'||kind==='sentinel';
    const claw=boss==='blood_archdemon'||kind==='gargoyle';
    const load=anticipation,release=attack;
    right=M.lerp(right,cast?-1.35:sweep?-1.45:-2.12,load);
    left=M.lerp(left,cast?-1.45:claw?-1.65:shield?-.55:-.95,load);
    er+=.65*load;el+=.55*load;
    right=M.lerp(right,cast?-1.23:sweep?-.92:-.30,release);
    left=M.lerp(left,cast?-1.2:claw?-.85:shield?-.72:.15,release);
    er=M.lerp(er,.12,release);el=M.lerp(el,shield?.85:.25,release);
    rz=(sweep?-.72:claw?-.38:-.13)*load+(sweep?.42:0)*release;
    lz=(cast||claw?.4:.16)*load;
    yaw+= (sweep?-.65:-.22)*load+(sweep?.66:.23)*release;
    pitch+=-.20*load+.28*release-.14*hurt;
    roll+=.12*hurt;
  }else{
    left-=.18*attack;right-=.18*attack;
  }
  left+=.035*Math.sin(t*1.6)*idle;right+=.035*Math.sin(t*1.6+1.4)*idle;
  yaw+=.032*Math.sin(t*.8)*idle;pitch+=.022*breath*idle;
  settle(a.leftArm,'x',left);settle(a.rightArm,'x',right);
  settle(a.leftArm,'z',lz);settle(a.rightArm,'z',rz);
  settle(a.leftElbow,'x',-el);settle(a.rightElbow,'x',-er);
  if(s.strike){
    const arc=swordArc(s.strike.progress,s.strike.direction);
    a.rightArm.rotation.x=M.lerp(right,-1.47+arc.handHeight,arc.weight);
    a.rightArm.rotation.y=-arc.handAngle*arc.weight;
    a.rightArm.rotation.z=M.lerp(rz,-.24,arc.weight);
    if(a.rightElbow)a.rightElbow.rotation.x=M.lerp(-er,-.36,arc.weight);
    yaw+=arc.bodyTurn*(broad?1.26:1);
    if(broad){pitch+=M.lerp(-.11,.20,M.smoothstep(s.strike.progress,.17,.69))*arc.weight;a.leftArm.rotation.x=left+.38*arc.weight;}
    if(a.weaponPivot)a.weaponPivot.rotation.y=arc.bladeAngle*.30*arc.weight;
  }else{
    settle(a.rightArm,'y',0);settle(a.weaponPivot,'y',0);
  }
  // Elbows bend forward; knees fold backwards and the ankle counter-rotates.
  settle(a.weaponPivot,'x',.12*stride-.22*anticipation+.20*attack);
  settle(a.headGroup,'x',-pitch*.55+.08*hurt);
  settle(a.headGroup,'y',-yaw*.35+.05*Math.sin(t*1.1));
  const torso=a.torsoPivot??a.bodyGroup;
  settle(torso,'x',pitch);settle(torso,'z',roll);settle(torso,'y',yaw);
  a.bodyGroup.position.y=groundRig&&!flying?bodyY:M.damp(a.bodyGroup.position.y,bodyY,16,dt);
  if(a.wings){
    const flap=Math.sin(t*(kind==='imp'?15:boss?5.2:4.2))*(kind==='imp'?.58:.19+.18*w);
    settle(a.wings.left,'y',flap+.42*anticipation);
    settle(a.wings.right,'y',-flap-.42*anticipation);
  }
  settle(a.cape,'x',.08+.22*w+.055*Math.sin(t*3+p));
  settle(a.tailPivot,'y',Math.sin(t*3+p)*(.16+.22*w));
  settle(a.tailPivot,'x',.12*w+.09*Math.cos(p)*w);
  settle(a.jawPivot,'x',-.12-.22*w-.9*anticipation-.45*attack);
}
