import * as T from 'three';
import type {HeroClassId} from './types';

const M=T.MathUtils;
type JointPoint=readonly [number,number,number];
// Measured in each original mesh's bind space (metres). In particular the
// rogue's kneecaps are behind and inward of the old generic joint locations.
const profiles:Record<HeroClassId,{hip:JointPoint,knee:JointPoint,ankle:JointPoint,kneeBlend:number,ankleBlend:number,cloth:boolean}>={
  rogue:{hip:[.118,.885,.007],knee:[.139,.505,-.042],ankle:[.158,.136,-.035],kneeBlend:.105,ankleBlend:.074,cloth:false},
  warrior:{hip:[.146,.935,.010],knee:[.169,.535,-.037],ankle:[.194,.153,-.041],kneeBlend:.121,ankleBlend:.088,cloth:false},
  mage:{hip:[.132,.945,.012],knee:[.151,.527,-.025],ankle:[.155,.132,-.023],kneeBlend:.124,ankleBlend:.078,cloth:true},
  necromancer:{hip:[.127,.945,.014],knee:[.158,.530,-.027],ankle:[.190,.139,-.030],kneeBlend:.127,ankleBlend:.082,cloth:true},
};
type Support={bone:T.Bone,source:T.Bone};
export type HeroLegBinding={update:()=>void,sole:{toe:number,heel:number,lane:number}};

function v(){return new T.Vector3();}
function smooth(y:number,lo:number,hi:number){return M.smoothstep(y,lo,hi);}

/** Shift the bind pivots without modifying the authored vertex positions.
 * Half-angle corrective joints preserve the knee/ankle's volume when bent,
 * instead of averaging two distant rigid transforms directly. */
export function bindHeroLegs(model:T.Group,bones:Map<string,T.Bone>,kind:HeroClassId):HeroLegBinding{
  const p=profiles[kind],oldPositions=new Map<T.Bone,T.Vector3>();
  model.updateWorldMatrix(true,true);
  for(const b of bones.values())oldPositions.set(b,model.worldToLocal(b.getWorldPosition(v())));
  const hips=bones.get('Hips')!,h=oldPositions.get(hips)!;
  const supports:Support[]=[];
  for(const [side,sign] of [['L',-1],['R',1]] as const){
    const thigh=bones.get('Thigh'+side)!,shin=bones.get('Shin'+side)!,foot=bones.get('Foot'+side)!;
    const point=([x,y,z]:JointPoint)=>new T.Vector3(sign*x,y,z);
    const hip=point(p.hip),knee=point(p.knee),ankle=point(p.ankle);
    thigh.position.copy(hip.clone().sub(h));
    shin.position.copy(knee.clone().sub(hip));
    foot.position.copy(ankle.clone().sub(knee));
    for(const [parent,source,name] of [[thigh,shin,'KneeBlend'],[shin,foot,'AnkleBlend']] as const){
      const blend=new T.Bone();blend.name=name+side;
      blend.position.copy(source.position);parent.add(blend);supports.push({bone:blend,source});
    }

  }
  model.updateWorldMatrix(true,true);
  let minZ=Infinity,maxZ=-Infinity;
  // The actual GLBs all have one mesh; this also works with split materials.
  const meshes:T.SkinnedMesh[]=[];
  model.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o);});
  const replacements=new Map<T.Skeleton,T.Skeleton>();
  for(const mesh of meshes){
    const original=mesh.skeleton;
    let replacement=replacements.get(original);
    if(!replacement){
      const nextBones=[...original.bones,...supports.map(s=>s.bone)];
      const invs=original.bones.map((b,i)=>{
        const old=oldPositions.get(b),inv=original.boneInverses[i].clone();
        if(old){
          const delta=model.worldToLocal(b.getWorldPosition(v())).sub(old);
          inv.multiply(new T.Matrix4().makeTranslation(-delta.x,-delta.y,-delta.z));
        }
        return inv;
      });
      // Corrective joints share the respective original hinge's bind origin,
      // but are attached to the parent so they rotate exactly halfway.
      for(const s of supports)invs.push(invs[original.bones.indexOf(s.source)].clone());
      replacement=new T.Skeleton(nextBones,invs);replacements.set(original,replacement);
    }
    const indexOf=(name:string)=>replacement!.bones.findIndex(b=>b.name.replace(/[._]/g,'')===name);
    const hipIndex=indexOf('Hips'),left=['ThighL','KneeBlendL','ShinL','AnkleBlendL','FootL'].map(indexOf);
    const right=['ThighR','KneeBlendR','ShinR','AnkleBlendR','FootR'].map(indexOf);
    const geo=mesh.geometry,pos=geo.getAttribute('position'),ix=geo.getAttribute('skinIndex'),wt=geo.getAttribute('skinWeight');
    const indices=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      if(y<.08&&Math.abs(x)>.035){minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
      const result=new Map<number,number>();
      const add=(id:number,weight:number)=>{if(weight>1e-8&&id>=0)result.set(id,(result.get(id)??0)+weight);};
      // Keep every original upper-body weight. Replace only the legs and
      // gradually blend into the unmodified torso above the hip hinge.
      const influence=1-smooth(y,p.hip[1]+.025,p.hip[1]+.145);
      for(let j=0;j<4;j++)add(ix.getComponent(i,j),wt.getComponent(i,j)*(1-influence));
      if(influence>0){
        const hip=smooth(y,p.hip[1]-.12,p.hip[1]+.075);
        const knee=smooth(y,p.knee[1]-p.kneeBlend,p.knee[1]+p.kneeBlend);
        let ankle=smooth(y,p.ankle[1]-p.ankleBlend*.62,p.ankle[1]+p.ankleBlend);
        // Keep the entire toe box rigid, including the raised boot toe.
        if(z>p.ankle[2]+.065&&y<p.ankle[1]+.043)
          ankle*=smooth(y,p.ankle[1]-.035,p.ankle[1]+.043);
        // Only cloth panels blend across the centreline. Anatomical legs do
        // not inherit motion from the opposite shin/foot.
        const hem=kind==='mage'?.30:.168;
        const cloth=p.cloth?smooth(y,hem-.05,hem+.035):0;
        const lateral=M.lerp(.025,.205,cloth);
        const r=smooth(x,-lateral,lateral);
        add(hipIndex,hip*influence);
        for(const [ids,sideWeight] of [[left,1-r],[right,r]] as const){
          const mass=(1-hip)*influence*sideWeight;
          const chain=(upper:number,middle:number,lower:number,a:number,w:number)=>{
            // The broad centre of a coat must use at most two weights per
            // side; otherwise truncating six influences to four makes seams
            // snap when opposite legs move. Boots retain volume helpers.
            const correction=r>.001&&r<.999&&cloth>.05?0:1-cloth;
            add(lower,w*((1-correction)*(1-a)+correction*(1-a)*(1-a)));
            add(middle,w*correction*2*a*(1-a));
            add(upper,w*((1-correction)*a+correction*a*a));
          };
          // Hinge helpers have the same location as the real joint but
          // half its rotation. The deepest portion of the crease is rigid.
          if(ankle<.999){
            chain(ids[2],ids[3],ids[4],ankle,mass);
          }else{
            chain(ids[0],ids[1],ids[2],knee,mass);
          }
        }
      }
      const top=[...result].sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=top.reduce((s,n)=>s+n[1],0)||1;
      for(let j=0;j<4;j++){indices[i*4+j]=top[j]?.[0]??hipIndex;weights[i*4+j]=(top[j]?.[1]??0)/total;}
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    mesh.bind(replacement,mesh.bindMatrix.clone());
  }
  for(const old of replacements.keys())old.dispose();
  const identity=new T.Quaternion();
  return {update(){for(const s of supports)s.bone.quaternion.copy(identity).slerp(s.source.quaternion,.5);},
    sole:{toe:Number.isFinite(maxZ)?Math.max(.10,maxZ-p.ankle[2]):.24,
      heel:Number.isFinite(minZ)?Math.max(.05,p.ankle[2]-minZ):.1,lane:p.ankle[0]*.89}};
}

/** Transport the lateral hinge axis with the actual anatomical leg plane.
 * Shortest-arc aim alone leaves uncontrolled shin twist as the pelvis turns. */
export function aimLegJoint(bone:T.Bone,child:T.Bone,target:T.Vector3,hinge:T.Vector3){
  const direction=target.clone().sub(bone.getWorldPosition(v())).normalize();
  const frame=(dir:T.Vector3,lateral:T.Vector3)=>{
    const y=dir.clone().negate(),x=lateral.clone().addScaledVector(y,-lateral.dot(y)).normalize();
    const z=x.clone().cross(y).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  };
  const rest=frame(child.position.clone().normalize(),new T.Vector3(1,0,0));
  const world=frame(direction,hinge).multiply(rest.invert());
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  bone.updateWorldMatrix(true,true);
}
