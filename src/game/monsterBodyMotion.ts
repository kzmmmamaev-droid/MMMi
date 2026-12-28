import * as T from 'three';
import type {GLTF} from 'three/addons/loaders/GLTFLoader.js';
const M=T.MathUtils,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
type ArmFix={name:string,dy:number,dz:number};
// The ghoul mesh is exported with long arms extended horizontally. Its
// original pivots are below the mesh cross-section (especially the elbow).
// Move the bind pivots and matching translation tracks together, so the
// unposed mesh is unchanged while rotation happens inside the joints.
export function correctGhoulRig(gltf:GLTF){
  const scene=gltf.scene;scene.updateMatrixWorld(true);
  const bones=new Map<string,T.Bone>(),skins=new Set<T.Skeleton>(),geometries=new Map<T.BufferGeometry,T.Skeleton>();
  scene.traverse(o=>{if(o instanceof T.Bone)bones.set(o.name,o);
    if(o instanceof T.SkinnedMesh){skins.add(o.skeleton);geometries.set(o.geometry,o.skeleton);}});
  const fixes:ArmFix[]=[];
  for(const side of ['L','R'])fixes.push({name:'UpperArm'+side,dy:.055,dz:0},{name:'Forearm'+side,dy:.080,dz:0},{name:'Hand'+side,dy:.080,dz:.055});
  const targets=new Map(fixes.map(f=>{
    const bone=bones.get(f.name)!;
    return [f.name,bone.getWorldPosition(V()).add(new T.Vector3(0,f.dy,f.dz))];
  }));
  for(const f of fixes){
    const bone=bones.get(f.name)!;
    const previous=bone.position.clone();
    bone.position.copy(bone.parent!.worldToLocal(targets.get(f.name)!));
    bone.updateWorldMatrix(true,true);
    const delta=bone.position.clone().sub(previous);
    for(const clip of gltf.animations)for(const track of clip.tracks)if(track.name===f.name+'.position'){
      for(let i=0;i<track.values.length;i+=3){track.values[i]+=delta.x;track.values[i+1]+=delta.y;track.values[i+2]+=delta.z;}
    }
    for(const skin of skins){
      const index=skin.bones.indexOf(bone);
      if(index>=0)skin.boneInverses[index].multiply(new T.Matrix4().makeTranslation(0,-f.dy,-f.dz));
    }
  }
  // Remove neck influence from the outer shoulder and blend the upper arm
  // smoothly into the chest. Keep central torso, face and distal arm intact.
  for(const [g,skin] of geometries){
    const pos=g.getAttribute('position'),ix=g.getAttribute('skinIndex'),wt=g.getAttribute('skinWeight');
    const chest=skin.bones.findIndex(b=>b.name==='Chest'),left=skin.bones.findIndex(b=>b.name==='UpperArmL'),right=skin.bones.findIndex(b=>b.name==='UpperArmR');
    for(let i=0;i<pos.count;i++){
      const x=Math.abs(pos.getX(i)),y=pos.getY(i),z=pos.getZ(i);
      const blend=M.smoothstep(x,.12,.19)*(1-M.smoothstep(x,.31,.40))*M.smoothstep(y,.70,.78)*(1-M.smoothstep(y,.88,.94))*(1-M.smoothstep(z,.08,.15));
      if(blend<.001)continue;
      const arm=pos.getX(i)>0?left:right;
      const armWeight=M.smoothstep(x,.155,.265);
      const weights=new Map<number,number>();
      for(let j=0;j<4;j++)weights.set(ix.getComponent(i,j),(weights.get(ix.getComponent(i,j))??0)+wt.getComponent(i,j)*(1-blend));
      weights.set(arm,(weights.get(arm)??0)+armWeight*blend);
      weights.set(chest,(weights.get(chest)??0)+(1-armWeight)*blend);
      const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=top.reduce((s,p)=>s+p[1],0);
      for(let j=0;j<4;j++){ix.setComponent(i,j,top[j]?.[0]??0);wt.setComponent(i,j,(top[j]?.[1]??0)/sum);}
    }
    ix.needsUpdate=true;wt.needsUpdate=true;
  }
  scene.updateMatrixWorld(true);
}

// An additive layer atop the imported clips; rotations are expressed in the
// creature's model axes rather than the arbitrarily oriented exported bones.
export class MonsterBodyMotion {
  private bones=new Map<string,T.Bone>();
  private previous=new Map<T.Bone,T.Quaternion>();
  private readonly modelQ=Q();
  constructor(private model:T.Group,private kind:string){
    model.traverse(o=>{if(o instanceof T.Bone)this.bones.set(o.name,o);});
  }
  restore(){for(const [b,q] of this.previous)b.quaternion.copy(q);this.previous.clear();}
  private rotate(name:string,x:number,y:number,z:number){
    const bone=this.bones.get(name);if(!bone||Math.abs(x)+Math.abs(y)+Math.abs(z)<.00001)return;
    if(!this.previous.has(bone))this.previous.set(bone,bone.quaternion.clone());
    const parent=bone.parent!.getWorldQuaternion(Q());
    const delta=this.modelQ.clone().multiply(Q().setFromEuler(new T.Euler(x,y,z,'YXZ'))).multiply(this.modelQ.clone().invert());
    bone.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
    bone.updateWorldMatrix(true,false);
  }
  apply(time:number,phase:number,travel:number,action:number){
    const heavy=this.kind==='orc'||this.kind==='demon';
    const idle=(1-M.smoothstep(travel,0,.16))*(1-action);
    const walk=heavy?M.smoothstep(travel,0,.65)*(1-action):0;
    this.model.getWorldQuaternion(this.modelQ);
    const breath=Math.sin(time*2.15),sway=Math.sin(time*.83);
    // Standing animation: breathing, tiny weight shifts and head motion.
    const chest=this.bones.has('Chest')?'Chest':this.bones.has('Body')?'Body':'Spine';
    this.rotate(chest,.025*breath*idle,.045*sway*idle,.018*Math.sin(time*1.1)*idle);
    this.rotate('Head',.025*Math.sin(time*1.55+.7)*idle,.055*Math.sin(time*.91)*idle,-.016*sway*idle);
    this.rotate('Tail',.025*breath*idle,.05*sway*idle,0);
    for(const side of ['L','R'] as const){
      const sign=side==='L'?1:-1;
      this.rotate('UpperArm'+side,.035*Math.sin(time*1.8+sign)*idle,0,sign*.018*breath*idle);
      this.rotate('Forearm'+side,.025*Math.sin(time*1.6+sign)*idle,0,0);
    }
    if(walk>.001){
      const step=Math.sin(phase),roll=Math.cos(phase);
      // Counter-rotate the chest around the planted legs, with arm swing
      // opposite the same-side foot. Do not disturb foot IK or root speed.
      this.rotate('Chest',.035*Math.cos(phase*2)*walk,-.19*step*walk,.095*roll*walk);
      this.rotate('Head',-.025*Math.cos(phase*2)*walk,.095*step*walk,-.060*roll*walk);
      for(const side of ['L','R'] as const){
        const sign=side==='L'?1:-1;
        this.rotate('UpperArm'+side,-sign*.43*step*walk,0,sign*.07*walk);
        this.rotate('Forearm'+side,-.07*(1+sign*step)*walk,0,0);
      }
    }
  }
}
