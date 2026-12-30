import * as T from 'three';

type Point=readonly [number,number,number];
type Profile={hip:Point,knee:Point,ankle:Point,hem?:number,apron?:boolean};
// Measured in each supplied mesh's bind space. L is positive X in these rigs.
// The original five models all shared a low hip and identical knee/ankle.
const profiles:Profile[]=[
  {hip:[.135,.91,.008],knee:[.15,.50,-.012],ankle:[.165,.125,-.041]},
  {hip:[.115,.94,.015],knee:[.12,.52,-.014],ankle:[.12,.115,-.027],hem:.19},
  {hip:[.15,.93,.012],knee:[.188,.51,.015],ankle:[.208,.133,-.025],hem:.52,apron:true},
  {hip:[.125,.91,.004],knee:[.145,.50,-.015],ankle:[.16,.121,-.035]},
  {hip:[.12,.95,.00],knee:[.13,.53,-.01],ankle:[.135,.105,-.027],hem:.125},
  {hip:[.14,.91,.005],knee:[.17,.50,-.013],ankle:[.18,.124,-.035]},
];
type Leg={thigh:T.Bone,shin:T.Bone,foot:T.Bone,ankle:T.Vector3,footRotation:T.Quaternion,thighRest:T.Quaternion,shinRest:T.Quaternion};
type Correction={bone:T.Bone,source:T.Bone,rest:T.Quaternion};
const M=T.MathUtils;
const v=()=>new T.Vector3();
const point=(p:Point,sign:number)=>new T.Vector3(sign*p[0],p[1],p[2]);
const clean=(s:string)=>s.replace(/[._]/g,'');

export function bindNpcLegs(model:T.Group,bones:Map<string,T.Bone>,id=5){
  const profile=profiles[id]??profiles[5];
  const hips=bones.get('Hips');
  const legs=new Map<string,Leg>(),positions=new Map<T.Bone,T.Vector3>();
  const corrections:Correction[]=[],clothBones:{bone:T.Bone,sign:number}[]=[];
  const meshes=model.getObjectsByProperty('isSkinnedMesh',true) as T.SkinnedMesh[];
  if(!hips||!meshes.length)return;
  // All current NPC assets contain a single skinned mesh in model metres.
  const source=meshes[0].skeleton;
  const bind=(bone:T.Bone)=>source.boneInverses[source.bones.indexOf(bone)].clone().invert();
  const nextBones=[...source.bones],inverses=source.boneInverses.map(m=>m.clone());
  const ids=new Map<string,number>();
  for(const [side,sign] of [['L',1],['R',-1]] as const){
    const thigh=bones.get('Thigh'+side),shin=bones.get('Shin'+side),foot=bones.get('Foot'+side);
    if(!thigh||!shin||!foot)continue;
    let parentBind=bind(hips);
    const rest:T.Quaternion[]=[];
    for(const [bone,p] of [[thigh,profile.hip],[shin,profile.knee],[foot,profile.ankle]] as const){
      const world=bind(bone);world.setPosition(point(p,sign));
      const local=parentBind.clone().invert().multiply(world);
      const q=new T.Quaternion(),offset=v();local.decompose(offset,q,v());
      positions.set(bone,offset);rest.push(q);
      inverses[source.bones.indexOf(bone)]=world.clone().invert();
      parentBind=world;
    }
    const footRotation=new T.Quaternion().setFromRotationMatrix(parentBind);
    legs.set(side,{thigh,shin,foot,ankle:point(profile.ankle,sign),footRotation,thighRest:rest[0],shinRest:rest[1]});
    for(const [parent,joint,name,restQ] of [[thigh,shin,'Knee',rest[1]],[shin,foot,'Ankle',rest[2]]] as const){
      const helper=new T.Bone();helper.name='Npc'+name+'Volume'+side;
      helper.position.copy(positions.get(joint)!);helper.quaternion.copy(restQ);parent.add(helper);
      ids.set(name+side,nextBones.length);nextBones.push(helper);
      inverses.push(inverses[source.bones.indexOf(joint)].clone());
      corrections.push({bone:helper,source:joint,rest:restQ});
    }
    if(profile.hem!==undefined){
      // A garment has its own support, not weights running down to the
      // opposite foot. Both panels share the waist pivot and blend at seams.
      const helper=new T.Bone();helper.name='NpcCloth'+side;
      const world=new T.Matrix4().makeTranslation(0,profile.hip[1]+.065,0);
      bind(hips).invert().multiply(world).decompose(helper.position,helper.quaternion,helper.scale);
      hips.add(helper);ids.set('Cloth'+side,nextBones.length);nextBones.push(helper);inverses.push(world.invert());
      clothBones.push({bone:helper,sign});
    }
  }
  if(legs.size!==2)return;
  const newSkeleton=new T.Skeleton(nextBones,inverses);
  const hipIndex=nextBones.indexOf(hips),index=(name:string)=>nextBones.findIndex(b=>clean(b.name)===name);
  for(const mesh of meshes){
    if(mesh.skeleton!==source)continue;
    const geo=mesh.geometry,pos=geo.getAttribute('position'),ix=geo.getAttribute('skinIndex'),wt=geo.getAttribute('skinWeight');
    const indices=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const lower=1-M.smoothstep(y,profile.hip[1]+.025,profile.hip[1]+.16);
      const map=new Map<number,number>();
      const add=(j:number,w:number)=>{if(j>=0&&w>1e-8)map.set(j,(map.get(j)??0)+w);};
      for(let j=0;j<4;j++)add(ix.getComponent(i,j),wt.getComponent(i,j)*(1-lower));
      if(lower>0){
        const hip=M.smoothstep(y,profile.hip[1]-.12,profile.hip[1]+.07);
        let garment=0;
        if(profile.hem!==undefined){
          if(profile.apron){
            // The smith still has separate trousers behind the leather apron.
            garment=Math.max(M.smoothstep(z,.075,.14),M.smoothstep(-z,.075,.135))*M.smoothstep(y,profile.hem-.13,profile.hem-.035);
          }else{
            // The shoes under the long skirt keep their own ankle weights.
            // At the hem, fabric away from the narrow shoe columns belongs to cloth.
            const shoeX=(Math.abs(x)-profile.ankle[0])/.066;
            const shoeZ=(z-(profile.ankle[2]+.035))/.085;
            const outside=M.smoothstep(Math.hypot(shoeX,shoeZ),.65,1.35);
            const skirt=M.smoothstep(y,profile.hem-.07,profile.hem-.025);
            garment=Math.max(M.smoothstep(y,.125,.176),outside*skirt*M.smoothstep(y,.09,.13));
          }
        }
        const lateral=M.smoothstep(x,-.045,.045),clothSide=M.smoothstep(x,-.24,.24);
        add(hipIndex,lower*hip);
        const mass=lower*(1-hip);
        for(const [side,s,c] of [['L',lateral,clothSide],['R',1-lateral,1-clothSide]] as const){
          add(ids.get('Cloth'+side)??-1,mass*garment*c);
          const limb=mass*(1-garment)*s;
          const knee=M.smoothstep(y,profile.knee[1]-.095,profile.knee[1]+.105);
          let ankle=M.smoothstep(y,profile.ankle[1]-.042,profile.ankle[1]+.077);
          if(z>profile.ankle[2]+.075&&y<profile.ankle[1]+.045)ankle*=M.smoothstep(y,profile.ankle[1]-.03,profile.ankle[1]+.045);
          const hinge=(upper:number,middle:number,below:number,a:number,w:number)=>{
            const correction=(lateral>.001&&lateral<.999||garment>.001)?0:1;
            add(upper,w*(correction*a*a+(1-correction)*a));add(middle,w*correction*2*a*(1-a));add(below,w*(correction*(1-a)*(1-a)+(1-correction)*(1-a)));
          };
          if(ankle<.999)hinge(index('Shin'+side),ids.get('Ankle'+side)!,index('Foot'+side),ankle,limb);
          else hinge(index('Thigh'+side),ids.get('Knee'+side)!,index('Shin'+side),knee,limb);
        }
      }
      const top=[...map].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,4),sum=top.reduce((s,j)=>s+j[1],0)||1;
      for(let j=0;j<4;j++){indices[i*4+j]=top[j]?.[0]??hipIndex;weights[i*4+j]=(top[j]?.[1]??0)/sum;}
    }
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    mesh.bind(newSkeleton,mesh.bindMatrix.clone());
  }
  source.dispose();
  return {legs,profile,prepare(){
    for(const [bone,pos] of positions)bone.position.copy(pos);
    for(const leg of legs.values()){leg.thigh.quaternion.copy(leg.thighRest);leg.shin.quaternion.copy(leg.shinRest);}
  },update(stride:number,w:number){
    for(const c of corrections)c.bone.quaternion.copy(c.rest).slerp(c.source.quaternion,.5);
    for(const c of clothBones){
      const phase=stride+(c.sign<0?Math.PI:0);
      // The garment gently follows the leading leg but remains connected at
      // the waist. No ankle movement ever directly drives the hem.
      c.bone.quaternion.setFromEuler(new T.Euler(-Math.cos(phase)*w*(profile.apron?.15:.25),0,c.sign*.025*Math.sin(phase)*w));
    }
  }};
}

/** Aim the original +Y leg axis while preserving its lateral hinge frame.
 * Shortest-arc rotation alone can twist knees sideways during pelvic sway. */
export function aimNpcLeg(bone:T.Bone,child:T.Bone,target:T.Vector3,lateral:T.Vector3,rest:T.Quaternion){
  const restDir=child.position.clone().normalize();
  const restLateral=new T.Vector3(1,0,0).applyQuaternion(rest.clone().invert());
  const frame=(dir:T.Vector3,axis:T.Vector3)=>{
    const y=dir.clone().normalize(),x=axis.clone().addScaledVector(y,-axis.dot(y)).normalize(),z=x.clone().cross(y).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  };
  const dir=target.clone().sub(bone.getWorldPosition(v())).normalize();
  const world=frame(dir,lateral).multiply(frame(restDir,restLateral).invert());
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  bone.updateWorldMatrix(true,true);
}
