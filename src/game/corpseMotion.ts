import * as T from 'three';
import type {ArticulatedActor} from './models';

const FALL_TIME=.58;
export const CORPSE_LIFETIME=20+FALL_TIME;
export type CorpseVariant=0|1|2|3;
type BodyType='biped'|'quadruped'|'arachnid';
type Terrain=(x:number,z:number)=>number;
type Sample={mesh:T.Mesh,index:number,owner:T.Object3D};
type JointPose={joint:T.Object3D,from:T.Quaternion,to:T.Quaternion,fromP:T.Vector3,toP:T.Vector3};
type RotationLimit={rest:T.Quaternion;axis:T.Vector3;swing:number;twist:number;flex?:{upper:T.Vector3;distal:T.Vector3;max:number};hinge?:{upper:T.Vector3;distal:T.Vector3;normal:T.Vector3;max:number;min:number;lateral:number}};
type Limb={upper:T.Object3D,lower:T.Object3D,end?:T.Object3D,side:number,index:number,type:'arm'|'leg'|'front'|'hind'|'spider'};
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),Y=V(0,1,0),M=T.MathUtils;
export function corpseVariant(roll=Math.random()):CorpseVariant{return M.clamp(Math.floor(roll*4),0,3) as CorpseVariant;}

// Include extremal vertices of each skin-weight group in addition to the
// evenly spaced surface samples. The geometry layout is shared by all clones.
const sampleCache=new WeakMap<T.BufferGeometry,{index:number,bone:number}[]>();
function meshSamples(mesh:T.Mesh){
  const g=mesh.geometry,old=sampleCache.get(g);if(old)return old;
  const pos=g.getAttribute('position'),ix=g.getAttribute('skinIndex'),wt=g.getAttribute('skinWeight');
  const chosen=new Map<number,number>();
  if(!pos)return [];
  const extremes=new Map<number,{value:number,index:number}[]>();
  const step=Math.max(1,Math.floor(pos.count/(ix?1600:80)));
  for(let i=0;i<pos.count;i++){
    let bone=-1;
    if(ix&&wt){let best=-1;for(let j=0;j<4;j++){const w=wt.getComponent(i,j);if(w>best){best=w;bone=ix.getComponent(i,j);}}}
    if(i%step===0)chosen.set(i,bone);
    const list=extremes.get(bone)??Array.from({length:6},()=>({value:-Infinity,index:i}));
    if(!extremes.has(bone))extremes.set(bone,list);
    for(let k=0;k<6;k++){
      const n=pos.getComponent(i,k>>1)*(k%2?1:-1);
      if(n>list[k].value)list[k]={value:n,index:i};
    }
  }
  for(const [bone,list] of extremes)for(const e of list)chosen.set(e.index,bone);
  const samples=[...chosen].map(([index,bone])=>({index,bone}));
  sampleCache.set(g,samples);return samples;
}

/** Kinematic ragdoll-style poses, without a physics engine or stretched
 * bones. Solve whole-body support, then individually place every articulated
 * limb and flatten the weapon. Blend from the last live animation and keep
 * the resulting pose fixed for the existing twenty-second corpse lifetime. */
export class CorpseMotion {
  readonly variant:CorpseVariant;
  private elapsed=0;
  private readonly startQ:T.Quaternion;
  private readonly endQ:T.Quaternion;
  private readonly origin:T.Vector3;
  private readonly scale:T.Vector3;
  private poses:JointPose[]=[];
  private samples:Sample[]=[];
  private movingSamples:Sample[]=[];
  private groups=new Map<T.Object3D,Sample[]>();
  private core:Sample[]=[];
  private meshKey='';
  private readonly p=V();
  private readonly terrain:Terrain;
  private readonly kind:BodyType;
  private readonly flatForward:T.Vector3;
  private readonly flatSide:T.Vector3;
  private normal=Y.clone();
  private long=V();
  private side=V();
  private belly=V();
  private readonly pawRest=new Map<T.Object3D,T.Quaternion>();
  private height=1;
  private fittedAxes=new Map<T.Object3D,T.Vector3>();
  private limits=new Map<T.Object3D,RotationLimit>();

  constructor(private actor:ArticulatedActor,ground:number,variant:CorpseVariant=corpseVariant(),kind:BodyType|boolean='biped',terrain?:Terrain){
    const root=actor.root;
    this.variant=variant;
    this.kind=typeof kind==='boolean'?(kind?'quadruped':'biped'):kind;
    this.terrain=terrain??(()=>ground);
    this.startQ=root.quaternion.clone();this.endQ=this.startQ.clone();
    this.origin=root.position.clone();this.scale=root.scale.clone();
    this.flatForward=V(0,0,1).applyQuaternion(this.startQ);this.flatSide=V(1,0,0).applyQuaternion(this.startQ);
    const d=.65,x=root.position.x,z=root.position.z;
    this.normal.set(-(this.terrain(x+d,z)-this.terrain(x-d,z))/(2*d),1,-(this.terrain(x,z+d)-this.terrain(x,z-d))/(2*d)).normalize();
    if(actor.hpBarGroup)actor.hpBarGroup.visible=false;
    for(const child of root.children)if(child instanceof T.Mesh&&child.geometry.type==='PlaneGeometry'&&child.material instanceof T.MeshBasicMaterial)child.visible=false;
    this.rebuild();
  }
  private refresh(){this.actor.root.updateWorldMatrix(true,false);this.actor.root.updateMatrixWorld(true);}
  private clearance(s:Sample){
    s.mesh.getVertexPosition(s.index,this.p).applyMatrix4(s.mesh.matrixWorld);
    return this.p.y-this.terrain(this.p.x,this.p.z);
  }
  private bottom(samples:Sample[]){
    let low=Infinity;for(const s of samples)low=Math.min(low,this.clearance(s));return low;
  }
  private settle(samples:Sample[],gap=0){
    const low=this.bottom(samples);
    if(Number.isFinite(low)){this.actor.root.position.y+=gap-low;this.refresh();}
  }
  private plane(v:T.Vector3){
    v.addScaledVector(this.normal,-v.dot(this.normal));
    return v.lengthSq()<1e-8?this.flatForward.clone().addScaledVector(this.normal,-this.flatForward.dot(this.normal)).normalize():v.normalize();
  }
  private constrain(joint:T.Object3D){
    const limit=this.limits.get(joint);if(!limit)return;
    const {rest,axis,hinge}=limit;
    // Local swing/twist decomposition around the anatomical bone axis.
    // The ground solver may rotate a foot, but cannot spin it backwards
    // around its shin or let a wrist fold against the forearm.
    const delta=joint.quaternion.clone().multiply(rest.clone().invert()).normalize();
    if(delta.w<0)delta.set(-delta.x,-delta.y,-delta.z,-delta.w);
    const v=V(delta.x,delta.y,delta.z),dot=v.dot(axis);
    const twist=Q().set(axis.x*dot,axis.y*dot,axis.z*dot,delta.w).normalize();
    const twistAngle=2*Math.atan2(V(twist.x,twist.y,twist.z).dot(axis),twist.w);
    const swing=delta.clone().multiply(twist.clone().invert()).normalize();
    const limitedTwist=Q().setFromAxisAngle(axis,M.clamp(twistAngle,-limit.twist,limit.twist));
    const limitedSwing=Q().rotateTowards(swing,limit.swing);
    joint.quaternion.copy(limitedSwing.multiply(limitedTwist).multiply(rest));
    if(hinge){
      const desired=hinge.distal.clone().applyQuaternion(delta);
      const inPlane=desired.clone().addScaledVector(hinge.normal,-desired.dot(hinge.normal));
      if(inPlane.lengthSq()<1e-8)inPlane.copy(hinge.upper);
      inPlane.normalize();
      const angle=Math.atan2(hinge.normal.dot(hinge.upper.clone().cross(inPlane)),hinge.upper.dot(inPlane));
      const bend=hinge.upper.clone().applyAxisAngle(hinge.normal,M.clamp(angle,hinge.min,hinge.max));
      const lateral=M.clamp(desired.dot(hinge.normal),-hinge.lateral,hinge.lateral);
      bend.multiplyScalar(Math.sqrt(1-lateral*lateral)).addScaledVector(hinge.normal,lateral).normalize();
      joint.quaternion.copy(Q().setFromUnitVectors(hinge.distal,bend).multiply(limitedTwist).multiply(rest));
    }else if(limit.flex){
      const f=limit.flex,desired=f.distal.clone().applyQuaternion(joint.quaternion.clone().multiply(rest.clone().invert())).normalize();
      const angle=f.upper.angleTo(desired);
      if(angle>f.max){
        const q=Q().setFromUnitVectors(f.upper,desired);
        const bend=f.upper.clone().applyQuaternion(Q().rotateTowards(q,f.max));
        joint.quaternion.copy(Q().setFromUnitVectors(f.distal,bend).multiply(limitedTwist).multiply(rest));
      }
    }
  }
  private fitLimits(limbs:Limb[]){
    this.limits.clear();
    const toParent=(v:T.Vector3,j:T.Object3D)=>v.applyQuaternion(j.parent!.getWorldQuaternion(Q()).invert()).normalize();
    const add=(j:T.Object3D,axis:T.Vector3,swing:number,twist:number,hinge?:RotationLimit['hinge'])=>{
      if(!j.parent)return;
      this.limits.set(j,{rest:j.quaternion.clone(),axis:axis.clone(),swing:M.degToRad(swing),twist:M.degToRad(twist),hinge});
    };
    for(const l of limbs){
      const {upper,lower,end,type}=l;if(!lower.parent||!upper.parent)continue;
      const a=upper.getWorldPosition(V()),b=lower.getWorldPosition(V());
      const u=b.clone().sub(a).normalize();
      if(u.lengthSq()<.5)continue;
      add(upper,toParent(u.clone(),upper),type==='arm'?123:type==='leg'?82:type==='spider'?90:105,type==='arm'?75:45);
      if(!end){add(lower,toParent(u.clone(),lower),85,25);continue;}
      const c=end.getWorldPosition(V()),d=c.clone().sub(b).normalize();
      if(d.lengthSq()<.5)continue;
      const uLocal=toParent(u.clone(),lower),dLocal=toParent(d.clone(),lower);
      let normal=uLocal.clone().cross(dLocal);
      // Humanoid elbows flex toward the front of the torso and knees
      // toward the back, even for an almost straight authored T-pose.
      if(type==='arm'||type==='leg'){
        const anatomical=toParent(this.flatForward.clone().multiplyScalar(type==='arm'?1:-1),lower);
        normal=uLocal.clone().cross(anatomical);
      }
      if(normal.lengthSq()<.002)normal=uLocal.clone().cross(toParent(this.flatForward.clone(),lower));
      if(normal.lengthSq()<.002)normal=uLocal.clone().cross(V(1,0,0));
      normal.normalize();
      const hinge=type==='arm'||type==='leg'?{upper:uLocal,distal:dLocal,normal,
        min:M.degToRad(-3),max:M.degToRad(type==='arm'?140:130),lateral:Math.sin(M.degToRad(type==='arm'?14:9))}:undefined;
      add(lower,dLocal,type==='spider'?105:135,type==='spider'?40:type==='arm'?32:22,hinge);
      if(!hinge)this.limits.get(lower)!.flex={upper:uLocal,distal:dLocal,max:M.degToRad(type==='spider'?145:132)};
      // Distal joints have tighter ranges than shoulders. Quadruped paws
      // use the explicit neutral toe/sole frame in orientPaw instead.
      if(end.parent&&type!=='front'&&type!=='hind')add(end,toParent(d.clone(),end),type==='arm'?52:type==='leg'?57:75,type==='arm'?36:type==='leg'?27:35);
    }
  }
  private turn(joint:T.Object3D,from:T.Vector3,to:T.Vector3){
    if(from.lengthSq()<1e-10||to.lengthSq()<1e-10||!joint.parent)return;
    const world=Q().setFromUnitVectors(from.normalize(),to.normalize()).multiply(joint.getWorldQuaternion(Q()));
    joint.quaternion.copy(joint.parent.getWorldQuaternion(Q()).invert().multiply(world));
    this.constrain(joint);
    joint.updateWorldMatrix(true,true);
  }
  private segment(joint:T.Object3D,child:T.Object3D,heading:T.Vector3,childClearance:number){
    const start=joint.getWorldPosition(V()),end=child.getWorldPosition(V()),delta=end.clone().sub(start),len=delta.length();
    if(len<.001)return;
    const horizontal=this.plane(heading.clone());
    // Surface target for the distal joint, not the mesh centre. Retain
    // anatomical segment length and allow upper-side limbs to reach down.
    const predicted=start.clone().addScaledVector(horizontal,len);
    const rise=M.clamp((this.terrain(predicted.x,predicted.z)+childClearance-start.y)/len,-.90,.90);
    this.turn(joint,delta,horizontal.multiplyScalar(Math.sqrt(1-rise*rise)).addScaledVector(this.normal,rise));
  }
  private endHeight(joint:T.Object3D,fallback:number){
    const p=joint.getWorldPosition(V()),samples=this.groups.get(joint)??[];
    const low=this.bottom(samples);
    if(!Number.isFinite(low))return fallback;
    return M.clamp(p.y-this.terrain(p.x,p.z)-low,.012,this.height*.28);
  }
  private flatten(joint:T.Object3D,heading:T.Vector3,axis?:T.Vector3){
    axis=axis??this.fittedAxes.get(joint)??Y;
    const current=axis.clone().applyQuaternion(joint.getWorldQuaternion(Q()));
    this.turn(joint,current,this.plane(heading.clone()));
  }
  private fitAxis(joint:T.Object3D){
    const samples=this.groups.get(joint)??[];if(samples.length<4)return Y.clone();
    const inverse=joint.matrixWorld.clone().invert();
    const pts=samples.map(s=>s.mesh.getVertexPosition(s.index,V()).applyMatrix4(s.mesh.matrixWorld).applyMatrix4(inverse));
    const mean=pts.reduce((a,b)=>a.add(b),V()).multiplyScalar(1/pts.length);
    // Power iteration of the covariance matrix: works on staves, axes,
    // feet, paws, hems and tails regardless of exporter bone-axis choices.
    const delta=pts.map(p=>p.sub(mean));
    let axis=V(.37,.83,.41).normalize();
    for(let i=0;i<10;i++){const next=V();for(const p of delta)next.addScaledVector(p,p.dot(axis));if(next.lengthSq()<1e-10)break;axis=next.normalize();}
    if(axis.dot(mean)<0)axis.negate();
    return axis;
  }
  private correctSurface(joint:T.Object3D,lowerIfFloating=false){
    const samples=this.groups.get(joint)??[];if(!samples.length)return;
    const origin=joint.getWorldPosition(V());let low=Infinity,point=V();
    for(const s of samples){const c=this.clearance(s);if(c<low){low=c;point.copy(this.p);}}
    const tolerance=this.height*.018;
    if(low>=-tolerance&&(!lowerIfFloating||low<this.height*.065))return;
    const radius=point.clone().sub(origin),length=radius.length();
    if(length<this.height*.025)return;
    const h=point.y-origin.y-M.clamp(low-tolerance,-this.height*.20,this.height*.13);
    const vertical=M.clamp(h/length,-.94,.94);
    const desired=this.plane(radius.clone()).multiplyScalar(Math.sqrt(1-vertical*vertical)).addScaledVector(this.normal,vertical);
    const current=radius.normalize(),q=Q().setFromUnitVectors(current,desired);
    this.turn(joint,current,current.clone().applyQuaternion(Q().rotateTowards(q,.48)));
    this.refresh();
  }
  private optimize(joint:T.Object3D,parts:T.Object3D[],wide=false){
    if(!joint.parent)return;
    const groups=parts.map(p=>this.groups.get(p)??[]).filter(g=>g.length);
    if(!groups.length)return;
    const gap=this.height*.018;
    const cost=()=>groups.reduce((sum,g)=>{
      const h=this.bottom(g)-gap;
      return sum+h*h*(h<0?6:1);
    },0);
    const parent=joint.parent.getWorldQuaternion(Q()).invert();
    let best=joint.quaternion.clone(),score=cost();
    if(score<this.height*this.height*.002)return;
    for(const step of wide?[.85,.40,.16]:[.34,.16]){
      const start=best.clone();
      for(const axis of [this.long,this.side,this.normal])for(const sign of [-1,1]){
        joint.quaternion.copy(start).premultiply(Q().setFromAxisAngle(axis.clone().applyQuaternion(parent),sign*step));
        this.constrain(joint);this.refresh();const value=cost();
        if(value<score){score=value;best.copy(joint.quaternion);}
      }
      joint.quaternion.copy(best);this.refresh();
    }
  }
  private get lyingOnSide(){return this.kind==='quadruped'&&this.variant<2;}
  private pawDirection(limb:Limb){
    return this.lyingOnSide?this.belly.clone():
      this.long.clone().addScaledVector(this.side,limb.side*(this.variant===2?.16:.30)).normalize();
  }
  private orientPaw(limb:Limb){
    const paw=limb.end;if(!paw?.parent)return;
    const rest=this.pawRest.get(paw);if(!rest)return;
    // The paw's authored forward/up axes, not its longest mesh dimension.
    // These are shared across the four paws in the original neutral stance.
    const forward=this.plane(this.pawDirection(limb)),right=this.normal.clone().cross(forward).normalize();
    const frame=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(right,this.normal,forward));
    // On their flank the paws rest on an edge, rather than wrenching
    // the wrists/ankles around to lay every sole perfectly flat.
    if(this.lyingOnSide)frame.multiply(Q().setFromAxisAngle(V(0,0,1),this.variant===0?.34:-.34));
    paw.quaternion.copy(paw.parent.getWorldQuaternion(Q()).invert().multiply(frame).multiply(rest));
    this.constrain(paw);paw.updateWorldMatrix(true,true);
  }
  private direction(limb:Limb,distal:boolean){
    const {side,index,type}=limb,v=this.variant,lateral=this.side.clone().multiplyScalar(side);
    if(type==='arm'){
      const spread=[[.88,.50],[.62,1.0],[.94,.72],[.58,.95]][v][side>0?0:1];
      const toward=distal?([.52,-.65,.78,-.32][v]*(side>0?1:-1)):-.70;
      return this.long.clone().multiplyScalar(toward).addScaledVector(lateral,spread);
    }
    if(type==='leg'){
      const spread=distal?([.1,.20,-.28,.33][v])*(side>0?1:.75):[.18,.34,.24,.13][v];
      return this.long.clone().multiplyScalar(-1).addScaledVector(lateral,spread);
    }
    if(type==='spider'){
      const fold=v===1||v===3;
      return lateral.multiplyScalar(distal&&fold?-.60:1).addScaledVector(this.long,(1-index)*.75+(distal?(fold?-.36:.12):0));
    }
    // Side-lying quadrupeds: all paws extend away from the back and
    // toward the ventral side. Elbows and hocks bend differently without
    // reversing the paws or fanning them in opposite directions.
    const front=type==='front';
    if(this.lyingOnSide){
      const offset=front?(distal?-.12:.24):(distal?.16:-.30);
      const difference=limb.side*(distal?.055:.08);
      return this.belly.clone().addScaledVector(this.long,offset+difference).normalize();
    }
    // Belly-down: front paws extend ahead; rear legs open slightly to
    // their own side with flexed hocks and still point forward.
    const tucked=v===3;
    return this.long.clone().multiplyScalar(front?(distal?1:.86):(distal?.78:.30))
      .addScaledVector(lateral,front?(distal?.24:tucked?.38:.58):(distal?.48:tucked?.78:1));

  }
  private limb(limb:Limb){
    const {upper,lower,end,type}=limb,first=this.direction(limb,false),second=this.direction(limb,true);
    const thick=this.height*(type==='spider'?.035:type==='arm'?.055:.075);
    // Initial placement of both joint positions, then use measured skinned
    // surface clearance for the final fit. Three passes converge on offsets
    // for the hand/paw/foot geometry rather than assuming point contacts.
    for(let i=0;i<3;i++){
      const lowerH=i?this.endHeight(lower,thick):thick;
      this.segment(upper,lower,first,lowerH);
      if(end){
        const h=i?this.endHeight(end,thick*.85):thick*.85;
        this.segment(lower,end,second,h);
        if(this.kind==='quadruped'&&(type==='front'||type==='hind'))this.orientPaw(limb);
        else if(end instanceof T.Bone)this.flatten(end,second);
      }else if(lower instanceof T.Bone)this.flatten(lower,second);
      else {
        const axis=V(0,-1,0).applyQuaternion(lower.getWorldQuaternion(Q()));
        this.turn(lower,axis,this.plane(second.clone()));
      }
      this.refresh();
    }
  }
  private settlePawChain(limb:Limb){
    const {upper,lower,end}=limb;if(!end)return;
    const groups=[upper,lower,end].map(j=>this.groups.get(j)??[]);
    if(groups.some(g=>!g.length))return;
    const first=this.direction(limb,false),second=this.direction(limb,true),h=this.height;
    const cost=()=>{
      const gaps=groups.map(g=>this.bottom(g)),a=upper.getWorldPosition(V()),b=lower.getWorldPosition(V()),c=end.getWorldPosition(V());
      const flex=b.sub(a).angleTo(c.sub(lower.getWorldPosition(V())));
      // Penalize penetration heavily, and also avoid an otherwise
      // well-grounded paw being left in the air by a raised knee.
      return gaps.reduce((sum,g,i)=>sum+g*g*(g<0?10:i===2?3:1),0)+Math.max(0,flex-2.25)**2*h*h;
    };
    let best=[upper,lower,end].map(j=>j.quaternion.clone()),score=cost();
    if(score<h*h*.0016)return;
    const knee=this.endHeight(lower,h*.07),paw=this.endHeight(end,h*.055);
    // A small search over the two vertical joint targets. Planar axes
    // are fixed, so the search cannot send any paw out behind the body.
    for(const dy of [-.045,0,.045,.095,.15])for(const dz of [-.045,0,.045]){
      this.segment(upper,lower,first,Math.max(.012,knee+dy*h));
      this.segment(lower,end,second,Math.max(.012,paw+dz*h));
      this.orientPaw(limb);this.refresh();
      const value=cost();
      if(value<score){score=value;best=[upper,lower,end].map(j=>j.quaternion.clone());}
    }
    for(const [i,j] of [upper,lower,end].entries())j.quaternion.copy(best[i]);
    this.refresh();
  }
  private rebuild(){
    const a=this.actor,root=a.root,key=a.hitMeshes.map(m=>m.id).join(',');
    if(key===this.meshKey)return false;
    this.meshKey=key;root.quaternion.copy(this.startQ);root.position.copy(this.origin);root.scale.copy(this.scale);this.refresh();
    const bones=new Map<string,T.Bone>();
    for(const mesh of a.hitMeshes)if(mesh instanceof T.SkinnedMesh)for(const bone of mesh.skeleton.bones)bones.set(bone.name,bone);
    const joints=new Set<T.Object3D>(),limbs:Limb[]=[],loose:{joint:T.Object3D,side:number,isArm:boolean}[]=[];
    const chain=(upper:T.Object3D|undefined,lower:T.Object3D|undefined,end:T.Object3D|undefined,side:number,index:number,type:Limb['type'])=>{
      if(!upper||!lower)return;
      joints.add(upper);joints.add(lower);if(end)joints.add(end);
      limbs.push({upper,lower,end,side,index,type});
    };
    if(bones.size){
      const b=(name:string)=>bones.get(name);
      for(const [label,s] of [['L',1],['R',-1]] as const){
        chain(b('UpperArm'+label),b('Forearm'+label),b('Hand'+label),s,0,'arm');
        chain(b('Thigh'+label),b('Shin'+label),b('Foot'+label),s,0,'leg');
        chain(b('FrontUpper'+label),b('FrontLower'+label),b('FrontPaw'+label),s,0,'front');
        chain(b('HindUpper'+label),b('HindLower'+label),b('HindPaw'+label),s,1,'hind');
      }
      for(const [name,bone] of bones){
        const m=/^Leg(\d+)Upper$/.exec(name);
        if(m){const i=+m[1],x=root.worldToLocal(bone.getWorldPosition(V())).x;chain(bone,b('Leg'+i+'Middle'),b('Leg'+i+'Tip'),Math.sign(x)||1,i%3,'spider');}
      }
    }else{
      chain(a.leftArm,a.leftElbow,undefined,1,0,'arm');chain(a.rightArm,a.rightElbow,undefined,-1,0,'arm');
      chain(a.leftLeg,a.leftKnee,a.leftAnkle,1,0,'leg');chain(a.rightLeg,a.rightKnee,a.rightAnkle,-1,0,'leg');
      for(const l of a.locomotionLegs??[])chain(l.hip,l.knee,l.ankle,l.side,l.index,this.kind==='arachnid'?'spider':l.index===0?'front':'hind');
      for(const [joint,side,isArm] of [[a.leftArm,1,true],[a.rightArm,-1,true],[a.leftLeg,1,false],[a.rightLeg,-1,false]] as const){
        if(!joints.has(joint)){joints.add(joint);loose.push({joint,side,isArm});}
      }
      for(const j of [a.torsoPivot,a.headGroup,a.tailPivot,a.wings?.left,a.wings?.right,a.weaponPivot,a.jawPivot])if(j)joints.add(j);
    }
    // These are independently articulated extras, not part of torso support.
    const extras=[...bones.values()].filter(b=>/^(Weapon|Tail|Hem|Wing)/.test(b.name));
    const torsoBones=[...bones.values()].filter(b=>/^(Hips|Pelvis|Spine|Chest|Neck|Head|Body)$/.test(b.name));
    for(const b of torsoBones)joints.add(b);
    for(const b of extras)joints.add(b);
    this.samples=[];this.groups.clear();
    const own=(mesh:T.Mesh,bone:number)=>{
      if(mesh instanceof T.SkinnedMesh&&mesh.skeleton.bones[bone])return mesh.skeleton.bones[bone];
      for(let o:T.Object3D|null=mesh;o&&o!==root;o=o.parent)if(joints.has(o))return o;
      return a.bodyGroup;
    };
    for(const mesh of a.hitMeshes){
      for(const {index,bone} of meshSamples(mesh)){
        const owner=own(mesh,bone),p={mesh,index,owner};this.samples.push(p);
        const set=this.groups.get(owner)??[];if(!this.groups.has(owner))this.groups.set(owner,set);set.push(p);
      }
      for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(m instanceof T.MeshStandardMaterial&&m.emissiveIntensity<1.5)m.emissive.setHex(0);
    }
    this.movingSamples=this.samples.filter((_,i)=>i%3===0);
    this.core=this.samples.filter(s=>!joints.has(s.owner)||/^(Hips|Pelvis|Spine|Chest|Body)$/.test(s.owner.name)||s.owner===a.torsoPivot);
    if(!this.core.length)this.core=this.samples;
    let lo=Infinity,hi=-Infinity;
    for(const s of this.samples){const c=this.clearance(s);lo=Math.min(lo,c);hi=Math.max(hi,c);}
    this.height=Number.isFinite(hi-lo)?Math.max(.4,hi-lo):1;
    this.fittedAxes.clear();
    for(const j of joints)if(this.groups.has(j))this.fittedAxes.set(j,this.fitAxis(j));
    const neutral=a.corpseRestPose;
    this.poses=[...joints].map(joint=>({joint,from:joint.quaternion.clone(),to:joint.quaternion.clone(),fromP:joint.position.clone(),toP:joint.position.clone()}));
    for(const p of this.poses)if(p.joint instanceof T.Bone){
      const rest=neutral?.get(p.joint);if(rest){p.joint.quaternion.copy(rest.quaternion);p.joint.position.copy(rest.position);}
    }
    this.refresh();
    this.fitLimits(limbs);
    this.pawRest.clear();
    if(this.kind==='quadruped'){
      const inverse=root.getWorldQuaternion(Q()).invert();
      for(const l of limbs)if(l.end&&(l.type==='front'||l.type==='hind'))
        this.pawRest.set(l.end,inverse.clone().multiply(l.end.getWorldQuaternion(Q())));
    }

    // Four stable, species-specific silhouettes; three-quarter side poses
    // rather than a single 90-degree roll. Feet/paws can reach the ground.
    const angle=this.variant,quad=this.kind!=='biped';
    let tilt:T.Quaternion;
    if(!quad){
      const axes=[V(-1,0,0),V(1,0,0),V(-.76,0,.65),V(.76,0,-.65)];
      tilt=Q().setFromAxisAngle(axes[angle].normalize(),Math.PI/2);
    }else{
      const poses=this.kind==='arachnid'?
        [new T.Euler(.07,0,.08),new T.Euler(-.08,0,-.10),new T.Euler(.10,0,.86),new T.Euler(-.12,0,-.86)]:
        [new T.Euler(.035,0,1.50),new T.Euler(-.04,0,-1.50),new T.Euler(.04,0,.035),new T.Euler(-.10,0,-.20)];
      tilt=Q().setFromEuler(poses[angle]);
    }
    this.endQ.copy(Q().setFromUnitVectors(Y,this.normal)).multiply(this.startQ).multiply(tilt);
    root.quaternion.copy(this.endQ);
    this.long=this.plane((quad?V(0,0,1):V(0,1,0)).applyQuaternion(this.endQ));
    this.side=this.plane(this.normal.clone().cross(this.long));
    // Keep anatomical left/right consistent after the torso rolls over.
    if(this.side.dot(this.flatSide)<0)this.side.negate();
    this.belly=this.plane(V(0,-1,0).applyQuaternion(this.endQ));
    this.refresh();
    // Bring the torso into a relaxed plane before working on its limbs.
    // Attack animations may leave the spine strongly twisted or hunched.
    if(!quad){
      for(const [name,child] of [['Hips','Spine'],['Hips','Chest'],['Spine','Chest'],['Chest','Neck'],['Neck','Head']] as const){
        const parent=bones.get(name),next=bones.get(child);
        if(parent&&next&&next.parent===parent){
          const delta=next.getWorldPosition(V()).sub(parent.getWorldPosition(V()));
          this.turn(parent,delta,this.long.clone());
        }
      }
    }
    const head=bones.get('Head');
    // Head follows its neutral neck pose; it is only tilted locally if it penetrates the terrain.
    this.refresh();
    const fitExtras=()=>{
      for(const b of extras){
        if(/^Weapon/.test(b.name)){
          const s=b.name.endsWith('L')?1:-1;
          this.flatten(b,this.long.clone().multiplyScalar(-.5).addScaledVector(this.side,s*.92));
        }else if(/^Tail/.test(b.name)){
          const from=b.quaternion.clone();
          this.flatten(b,this.long.clone().negate().addScaledVector(this.side,angle%2?.30:-.30));
          b.quaternion.copy(from.rotateTowards(b.quaternion,.68));b.updateWorldMatrix(true,true);
        }
        else if(/^Hem/.test(b.name)){/* Robe panels retain their neutral relative orientation. */}
      }
      if(!bones.size&&limbs.some(l=>l.type==='arm')&&a.weaponPivot.parent)this.flatten(a.weaponPivot,this.side.clone().addScaledVector(this.long,-.45));
      this.refresh();
    };
    this.settle(this.core,this.height*.009);
    for(const l of limbs)this.limb(l);
    for(const {joint,side,isArm} of loose)if(this.groups.has(joint)){
      this.flatten(joint,this.long.clone().multiplyScalar(isArm?-.5:-1).addScaledVector(this.side,side*(isArm?.65:.16)));
    }
    fitExtras();
    // Keep the torso anchored, resolving penetrations locally. The previous
    // rigid-body approach would elevate the entire actor on a single elbow
    // or weapon. Corrections are rotations only; bone lengths never change.
    for(let i=0;i<5;i++){
      for(const l of limbs){
        if(this.kind==='quadruped'&&(l.type==='front'||l.type==='hind')){
          // Re-solve only joint elevations, retaining the chosen anatomical
          // headings; generic ground corrections can flip a paw backwards.
          this.limb(l);
        }else{
          this.correctSurface(l.upper);this.correctSurface(l.lower,true);
          if(l.end)this.correctSurface(l.end,true);
        }
      }
      for(const b of extras)if(!/^Tail/.test(b.name)||i<2)this.correctSurface(b,!/^Tail/.test(b.name));
      for(const l of loose)this.correctSurface(l.joint,true);
      if(head&&i<2)this.correctSurface(head,false);
    }
    // Fabric panels can have a large asymmetric skin envelope. Try a
    // few bounded alternative orientations while their torso stays planted.
    for(const b of extras)if(/^Hem/.test(b.name)){
      this.optimize(b,[b],true);
      for(let i=0;i<3;i++){this.correctSurface(b,true);this.optimize(b,[b],true);}
    }
    for(const l of limbs)if(l.end&&this.kind!=='quadruped'){
      const parts=[l.upper,l.lower,l.end],groups=parts.map(p=>this.groups.get(p)??[]).filter(g=>g.length);
      const bottoms=groups.map(g=>this.bottom(g));
      if(bottoms.some(h=>h>this.height*.045||h<-this.height*.025)){
        const penetrating=bottoms.some(h=>h<-this.height*.025);
        this.optimize(l.upper,parts,penetrating);
        this.optimize(l.lower,[l.lower,l.end],penetrating);
        this.optimize(l.end,[l.end]);
        // A second pass can lower the raised limb without forcing the foot
        // or wrist beyond its anatomical limit.
        if(penetrating)this.optimize(l.upper,parts);
      }
    }
    if(this.kind==='quadruped')for(const l of limbs)if(l.type==='front'||l.type==='hind')this.settlePawChain(l);
    // Limb fitting may have moved a hand carrying a disproportionately
    // long weapon. Refit the weapon *after* joint limits, not the wrist.
    for(const b of extras)if(/^Weapon/.test(b.name)){
      const heading=this.long.clone().multiplyScalar(-.5).addScaledVector(this.side,b.name.endsWith('L')?.92:-.92);
      this.flatten(b,heading);this.refresh();
      for(let i=0;i<2;i++){this.correctSurface(b,true);this.optimize(b,[b],true);}
    }
    this.refresh();
    this.settle(this.samples);
    for(const p of this.poses){p.to.copy(p.joint.quaternion);p.toP.copy(p.joint.position);p.joint.quaternion.copy(p.from);p.joint.position.copy(p.fromP);}
    root.quaternion.copy(this.startQ);root.position.copy(this.origin);this.refresh();
    return true;
  }
  advance(dt:number){
    const before=this.elapsed;this.elapsed+=Math.max(0,dt);
    const changed=this.rebuild();
    if(before>=FALL_TIME&&!changed)return this.elapsed>=CORPSE_LIFETIME;
    const root=this.actor.root,u=M.clamp(this.elapsed/FALL_TIME,0,1);
    // Accelerate into the fall, then let limbs settle just after the torso.
    const tilt=M.smoothstep(u,0,.84),relax=M.smoothstep(u,.09,1);
    root.quaternion.copy(this.startQ).slerp(this.endQ,tilt);root.position.copy(this.origin);root.scale.copy(this.scale);
    for(const p of this.poses){p.joint.quaternion.copy(p.from).slerp(p.to,relax);p.joint.position.copy(p.fromP).lerp(p.toP,relax);this.constrain(p.joint);}
    this.refresh();this.settle(u===1?this.samples:this.movingSamples);
    return this.elapsed>=CORPSE_LIFETIME;
  }
}
