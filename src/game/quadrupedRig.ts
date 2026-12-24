import * as T from 'three';
import {quadrupedProfile,quadrupedBody,quadrupedFoot,type Quadruped} from './quadrupedGait';
import {pawSwipePose,type MeleeFrame} from './heroCombatPose';
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),X=new T.Vector3(1,0,0),M=T.MathUtils;
type BonePose={bone:T.Bone,restP:T.Vector3,restQ:T.Quaternion,clipP:T.Vector3,clipQ:T.Quaternion};
type Leg={front:boolean,side:'L'|'R',upper:T.Bone,lower:T.Bone,paw:T.Bone,restP:T.Vector3,restQ:T.Quaternion,soleOffset:T.Vector3};
type Contact={mesh:T.SkinnedMesh,index:number};

/** Apply a species-specific gait to the actual imported armature. No changes
 * to the glTF mesh, textures, bind weights or original attack/hurt clips. */
export class QuadrupedRig {
  private readonly poses:BonePose[];
  private readonly legs:Leg[]=[];
  private readonly bones=new Map<string,T.Bone>();
  private readonly baseQ=Q();
  private readonly worldScale=V();
  private readonly axis=V();
  private readonly from=V();
  private readonly to=V();
  private readonly current=Q();
  private readonly desired=Q();
  private readonly rotation=Q();
  constructor(private model:T.Group, private kind:Quadruped,private height:number, skins:Iterable<T.Skeleton>,contacts:Contact[]){
    model.updateWorldMatrix(true,false);model.updateMatrixWorld(true);
    for(const skin of skins)for(const b of skin.bones)this.bones.set(b.name,b);
    this.poses=[...this.bones.values()].map(bone=>({bone,restP:bone.position.clone(),restQ:bone.quaternion.clone(),clipP:bone.position.clone(),clipQ:bone.quaternion.clone()}));
    const inv=model.getWorldQuaternion(Q()).invert();
    for(const front of [true,false])for(const side of ['L','R'] as const){
      const prefix=front?'Front':'Hind';
      const upper=this.bones.get(prefix+'Upper'+side),lower=this.bones.get(prefix+'Lower'+side),paw=this.bones.get(prefix+'Paw'+side);
      if(!upper||!lower||!paw)throw Error('Missing quadruped leg rig');
      const restP=model.worldToLocal(paw.getWorldPosition(V())),restQ=inv.clone().multiply(paw.getWorldQuaternion(Q()));
      const sole=V();let n=0;
      for(const c of contacts){
        const index=c.mesh.geometry.getAttribute('skinIndex'),weights=c.mesh.geometry.getAttribute('skinWeight');
        let weight=0;
        for(let j=0;j<4;j++)if(c.mesh.skeleton.bones[index.getComponent(c.index,j)]===paw)weight+=weights.getComponent(c.index,j);
        if(weight<.2)continue;
        const p=c.mesh.getVertexPosition(c.index,V()).applyMatrix4(c.mesh.matrixWorld);
        sole.add(model.worldToLocal(p));n++;
      }
      if(n)sole.multiplyScalar(1/n);else sole.set(restP.x,0,restP.z+.08*height);
      this.legs.push({front,side,upper,lower,paw,restP,restQ,soleOffset:sole.sub(restP)});
    }
  }
  restoreClip(){
    for(const p of this.poses){p.bone.position.copy(p.clipP);p.bone.quaternion.copy(p.clipQ);}
  }
  private rotate(name:string,angle:number){
    const bone=this.bones.get(name);if(bone)bone.quaternion.premultiply(this.rotation.setFromAxisAngle(X,angle));
  }
  private aim(bone:T.Bone,child:T.Bone,target:T.Vector3){
    const pos=bone.getWorldPosition(this.axis);
    this.from.copy(child.getWorldPosition(this.from)).sub(pos).normalize();
    this.to.copy(target).sub(pos).normalize();
    this.current.copy(bone.getWorldQuaternion(this.current)).premultiply(this.rotation.setFromUnitVectors(this.from,this.to));
    bone.quaternion.copy(bone.parent!.getWorldQuaternion(this.desired).invert().multiply(this.current));
    bone.updateWorldMatrix(true,true);
  }
  apply(time:number,phaseRad:number,travel:number,weight:number,strideRatio?:number,strike?:MeleeFrame){
    // Remember mixer pose BEFORE procedural edits, even when idle.
    for(const p of this.poses){p.clipP.copy(p.bone.position);p.clipQ.copy(p.bone.quaternion);}
    const swipe=strike?pawSwipePose(strike.progress,strike.direction):undefined;
    const profile=quadrupedProfile(this.kind,travel*(1-(swipe?.weight??0)),strideRatio),w=Math.max(profile.active*M.clamp(weight,0,1),swipe?.weight??0);
    if(w<.001)return false;
    const phase=M.euclideanModulo(phaseRad/(Math.PI*2),1),bear=this.kind==='bear';
    const body=quadrupedBody(profile,phase,this.height),r=profile.gallop,g=body.gather;
    for(const p of this.poses){p.bone.position.copy(p.restP);p.bone.quaternion.copy(p.restQ);}
    const pelvis=this.bones.get('Pelvis')!;
    pelvis.position.y+=body.y+(swipe?.bodyY??0)*this.height;
    pelvis.position.z+=(swipe?.forward??0)*this.height;
    pelvis.position.z+=(bear?.045*body.transfer:.028*g*r)*this.height;
    pelvis.quaternion.premultiply(new T.Quaternion().setFromEuler(new T.Euler(body.pitch-(bear?.025:.095)*g*r+(swipe?.pitch??0),0,body.roll+(swipe?.roll??0),'YXZ')));
    // Flex and extend the lumbar spine at different amplitudes. Ursids keep
    // a more flexed, stable back rather than using a cheetah-like spinal arc.
    this.rotate('Spine',(bear?.07:.21)*g*r);
    this.rotate('Chest',(bear?.025:.11)*g*r-body.pitch*(bear?.22:.48));
    this.rotate('Neck',-(bear?.04:.13)*g*r-body.pitch*.35);
    this.rotate('Head',-.06*Math.sin(phase*Math.PI*2)*profile.active-(bear?.035:.055)*g*r);
    this.rotate('Tail',(bear?.025:.12)*g*r);
    const tail=this.bones.get('Tail');
    if(tail)tail.quaternion.multiply(Q().setFromAxisAngle(new T.Vector3(0,0,1),Math.sin(time*2.7+phase*6.28)*(bear?.035:.10)));
    this.model.updateWorldMatrix(true,true);
    this.model.getWorldQuaternion(this.baseQ);
    const scale=this.model.getWorldScale(this.worldScale).y;
    for(const leg of this.legs){
      const step=quadrupedFoot(profile,phase,leg.front,leg.side,this.height);
      const attacking=swipe&&leg.front&&leg.side===(swipe.direction===-1?'L':'R');
      const pitch=Q().setFromAxisAngle(X,step.pitch+(attacking?swipe.pawPitch:0));
      // The paw rolls about its sole; use the actual sole offset to avoid
      // planting the ankle rather than the bottom of the paw.
      const target=leg.restP.clone().add(leg.soleOffset).sub(leg.soleOffset.clone().applyQuaternion(pitch));
      target.z+=step.z+(attacking?swipe.reach*this.height:0);target.y+=step.lift+(attacking?swipe.lift*this.height:0);
      if(attacking)target.x+=(leg.side==='L'?1:-1)*swipe.spread*this.height;
      // Subtle outward placement in the broad bear gait, never crossed paws.
      target.x+=(leg.side==='L'?1:-1)*(bear?.035:.029)*this.height*profile.active;
      this.model.localToWorld(target);
      const hip=leg.upper.getWorldPosition(V()),knee=leg.lower.getWorldPosition(V()),paw=leg.paw.getWorldPosition(V());
      const a=hip.distanceTo(knee),b=knee.distanceTo(paw);
      // Keep the ankle below the shoulder/hip. In the previous gallop the
      // rear paw approached its hip so closely that the knee flipped into the
      // flank. Clamp in the animal's local upright frame, not world yaw.
      if(!bear){
        const localTarget=this.model.worldToLocal(target.clone()),localHip=this.model.worldToLocal(hip.clone());
        localTarget.y=Math.min(localTarget.y,localHip.y-(a+b)/scale*(attacking?.28:.52));
        localTarget.x=(leg.side==='L'?1:-1)*Math.max(Math.abs(localTarget.x),Math.abs(localHip.x)*.97);
        this.model.localToWorld(localTarget);target.copy(localTarget);
      }
      const direction=target.clone().sub(hip);
      // Keep an actual knee bend at maximum extension: a nearly straight
      // two-bone triangle makes small target changes look like knee snaps.
      const bendMin=bear?.27:.34;
      const maxLen=Math.min(a+b-.008*scale,Math.sqrt(a*a+b*b+2*a*b*Math.cos(bendMin)));
      const maxBend=bear?2.36:leg.front?1.75:1.86;
      const minLen=Math.max(Math.abs(a-b)+.022*scale,Math.sqrt(a*a+b*b+2*a*b*Math.cos(maxBend)));
      const length=M.clamp(direction.length(),minLen,maxLen);
      direction.normalize();target.copy(hip).addScaledVector(direction,length);
      const pole=new T.Vector3((leg.side==='L'?1:-1)*(bear?.11:.20),0,leg.front?-1:1).applyQuaternion(this.baseQ);
      pole.addScaledVector(direction,-pole.dot(direction));
      if(pole.lengthSq()<1e-6)pole.set(1,0,0);
      pole.normalize();
      const along=(a*a+length*length-b*b)/(2*length);
      const joint=hip.clone().addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
      this.aim(leg.upper,leg.lower,joint);this.aim(leg.lower,leg.paw,target);
      const pawWorld=this.baseQ.clone().multiply(pitch).multiply(leg.restQ);
      leg.paw.quaternion.copy(leg.paw.parent!.getWorldQuaternion(Q()).invert().multiply(pawWorld));
      leg.paw.updateWorldMatrix(true,true);
    }
    for(const p of this.poses){
      p.bone.position.lerp(p.clipP,1-w);
      p.bone.quaternion.slerp(p.clipQ,1-w);
    }
    this.model.updateWorldMatrix(true,true);
    return body.airborne&&w>.8;
  }
}
