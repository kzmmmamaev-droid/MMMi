import * as T from 'three';
import {swordArc,type MeleeFrame} from './heroCombatPose';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),M=T.MathUtils;
type Pose={bone:T.Bone,q:T.Quaternion};
/** Sweep the actual weapon-bearing limb instead of assuming every mesh holds
 * its weapon on the right. IK preserves upper/lower arm lengths. */
export class HumanoidStrikeRig {
  private bones=new Map<string,T.Bone>();
  private previous:Pose[]=[];
  private gripAxis?:T.Vector3;
  setGripAxis(axis:T.Vector3){this.gripAxis=axis.clone().normalize();}
  constructor(private model:T.Group,private forcedSide?:'L'|'R',private heavy=false){
    model.traverse(o=>{if(o instanceof T.Bone)this.bones.set(o.name,o);});
  }
  restoreClip(){for(const p of this.previous)p.bone.quaternion.copy(p.q);this.previous=[];}
  apply(strike:MeleeFrame){
    const arc=swordArc(strike.progress,strike.direction);
    if(arc.weight<.001)return;
    const side=this.forcedSide??(this.bones.has('WeaponL')?'L':'R');
    const upper=this.bones.get('UpperArm'+side),elbow=this.bones.get('Forearm'+side),hand=this.bones.get('Hand'+side);
    if(!upper||!elbow||!hand)return;
    const chest=this.bones.get('Chest'),hips=this.bones.get('Hips');
    const other=side==='L'?'R':'L',freeArm=this.bones.get('UpperArm'+other),freeElbow=this.bones.get('Forearm'+other);
    if(this.heavy)for(const bone of [freeArm,freeElbow])if(bone)this.previous.push({bone,q:bone.quaternion.clone()});
    for(const bone of [hips,chest,upper,elbow,hand])if(bone)this.previous.push({bone,q:bone.quaternion.clone()});
    const root=this.model.getWorldQuaternion(Q());
    const twist=(bone:T.Bone|undefined,yaw:number,pitch:number)=>{
      if(!bone)return;
      const p=bone.parent!.getWorldQuaternion(Q());
      const delta=root.clone().multiply(Q().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))).multiply(root.clone().invert());
      bone.quaternion.premultiply(p.clone().invert().multiply(delta).multiply(p));bone.updateWorldMatrix(true,true);
    };
    const power=this.heavy?1.26:1;
    twist(hips,arc.bodyTurn*.24*power,0);
    twist(chest,arc.bodyTurn*.76*power,this.heavy?M.lerp(-.13,.21,M.smoothstep(strike.progress,.17,.69))*arc.weight:.06*arc.weight);
    if(this.heavy){
      twist(freeArm,-arc.bodyTurn*.28,.40*arc.weight);
      twist(freeElbow,0,-.18*arc.weight);
    }
    const origin=upper.getWorldPosition(V()),joint=elbow.getWorldPosition(V()),end=hand.getWorldPosition(V());
    const a=origin.distanceTo(joint),b=joint.distanceTo(end);
    if(Math.min(a,b)<1e-5)return;
    const sign=side==='L'?1:-1;
    const angle=arc.handAngle*(this.heavy?1.12:1),reach=(a+b)*(this.heavy?.92:.84);
    const dir=V(Math.sin(angle)*reach,arc.handHeight*(a+b)*(this.heavy?1.3:1),Math.cos(angle)*reach).applyQuaternion(root);
    const length=M.clamp(dir.length(),Math.abs(a-b)+.02*(a+b),.97*(a+b));dir.normalize();
    const target=origin.clone().addScaledVector(dir,length);
    const pole=V(sign*.85,-.68,-.18).applyQuaternion(root);pole.addScaledVector(dir,-pole.dot(dir)).normalize();
    const along=(a*a+length*length-b*b)/(2*length);
    const mid=origin.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
    const aim=(bone:T.Bone,child:T.Bone,goal:T.Vector3)=>{
      const pos=bone.getWorldPosition(V()),from=child.getWorldPosition(V()).sub(pos).normalize(),to=goal.clone().sub(pos).normalize();
      const world=Q().setFromUnitVectors(from,to).multiply(bone.getWorldQuaternion(Q()));
      bone.quaternion.copy(bone.parent!.getWorldQuaternion(Q()).invert().multiply(world));bone.updateWorldMatrix(true,true);
    };
    aim(upper,elbow,mid);aim(elbow,hand,target);
    // The exported Weapon bones point down the weapon's long axis. For
    // external weapons, use the fitted local grip axis instead.
    const weapon=this.bones.get('Weapon'+side);
    const shaft=weapon?V(0,1,0).applyQuaternion(weapon.getWorldQuaternion(Q())):
      this.gripAxis?.clone().applyQuaternion(hand.getWorldQuaternion(Q()));
    if(shaft){
      const desired=V(0,0,1).applyQuaternion(root.clone().multiply(Q().setFromEuler(new T.Euler(arc.bladePitch,arc.bladeAngle,0,'YXZ'))));
      const world=hand.getWorldQuaternion(Q());
      // Roll the forearm about its own axis first, avoiding an extreme wrist
      // bend. Only the remaining angular error is applied to the wrist.
      const fore=hand.getWorldPosition(V()).sub(elbow.getWorldPosition(V())).normalize();
      const f=shaft.clone().addScaledVector(fore,-shaft.dot(fore));
      const g=desired.clone().addScaledVector(fore,-desired.dot(fore));
      if(f.lengthSq()>.01&&g.lengthSq()>.01){
        f.normalize();g.normalize();
        const roll=M.clamp(Math.atan2(fore.dot(f.clone().cross(g)),f.dot(g)),-1.15,1.15);
        const turn=Q().setFromAxisAngle(fore,roll);
        elbow.quaternion.copy(elbow.parent!.getWorldQuaternion(Q()).invert().multiply(turn.clone().multiply(elbow.getWorldQuaternion(Q()))));
        elbow.updateWorldMatrix(true,true);shaft.applyQuaternion(turn);world.premultiply(turn);
      }
      const correction=Q().setFromUnitVectors(shaft.normalize(),desired);
      world.premultiply(Q().rotateTowards(correction,.82));
      hand.quaternion.copy(hand.parent!.getWorldQuaternion(Q()).invert().multiply(world));
    }
    for(const p of this.previous)if(p.bone===upper||p.bone===elbow||p.bone===hand)p.bone.quaternion.copy(p.q.clone().slerp(p.bone.quaternion,arc.weight));
    this.model.updateWorldMatrix(true,true);
  }
}
