import * as T from 'three';
import {addShadow,type ArticulatedActor} from './models';
import type {DungeonTextureSet} from './textures';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type Companion='bear'|'panther'|'spirit';
export const familiars={
  bear:{name:'Медведь',color:0xffb44b,hp:195,speed:5.7,interval:1.28,power:.91,radius:.82,reach:2.1},
  panther:{name:'Пантера',color:0x45ffc6,hp:88,speed:8.5,interval:.56,power:.55,radius:.52,reach:1.83},
  spirit:{name:'Дух',color:0xaa91ff,hp:96,speed:6.5,interval:1.05,power:.83,radius:.46,reach:7.5}
};

export function buildCompanion(kind:Companion,textures:DungeonTextureSet){
  const cfg=familiars[kind],bear=kind==='bear',spirit=kind==='spirit';
  const root=new T.Group();
  function pivot(parent:T.Group,x:number,y:number,z:number){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const bodyGroup=pivot(root,0,0,0),head=pivot(bodyGroup,0,bear?1.14:.8,bear?.96:.92);
  const tail=pivot(bodyGroup,0,bear?.92:.72,-.83);
  const joints:T.Group[]=[];
  const base=new T.IcosahedronGeometry(1,0),round=new T.IcosahedronGeometry(1,1);
  const parts=new Map<T.Group,T.BufferGeometry[][]>();
  const hitMeshes:T.Mesh[]=[];
  const solid=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.83});
  const light=new T.MeshBasicMaterial({vertexColors:true});
  // Bake all fixed shapes of a joint into one coloured mesh per surface type.
  function part(g:T.Group,color:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,lit=false,smooth=false){
    const geo=(smooth?round:base).clone().scale(w,h,d).rotateX(angle).translate(x,y,z);
    const count=geo.attributes.position.count,c=new T.Color(color),tints=new Float32Array(count*3);
    for(let i=0;i<count;i++)c.toArray(tints,i*3);
    geo.setAttribute('color',new T.BufferAttribute(tints,3));
    if(!parts.has(g))parts.set(g,[[],[]]);
    parts.get(g)![lit?1:0].push(geo);
  }
  addShadow(root,textures.contactShadow,bear?1.42:1.03);
  const ring=new T.Mesh(new T.RingGeometry(cfg.radius+.16,cfg.radius+.21,32),
    new T.MeshBasicMaterial({transparent:true,opacity:.65,color:cfg.color,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.045;root.add(ring);
  const fur=bear?0x70432a:0x121322,dark=bear?0x402619:0x080a13;
  if(spirit){
    head.position.set(0,1.34,0);
    part(head,0x7754bb,0,0,0,.49,.59,.46,0,false,true);
    part(head,0xdac7ff,0,0,.34,.23,.33,.2,0,true);
    part(bodyGroup,0x44326f,0,.81,0,.34,.52,.33);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      part(tail,i%2?0xb297ff:0x8963e8,.64*Math.cos(a),.18*Math.sin(a*2),.64*Math.sin(a),.1,.24,.1,0,true);
    }
    for(const s of [-1,1]){
      const arm=pivot(bodyGroup,s*.37,1.2,0);joints.push(arm);
      part(arm,0x58447e,s*.18,-.21,0,.22,.35,.23);
      part(arm,0xacb8ff,s*.21,-.51,.19,.16,.2,.17,0,true);
      part(head,0xd3a35c,s*.27,.42,.02,.1,.38,.15,-.4);
      joints.push(pivot(bodyGroup,0,0,0));
    }
  }else{
    const y=bear?.99:.74;
    part(bodyGroup,fur,0,y,0,bear?.69:.38,bear?.67:.36,1.12,0,false,true);
    part(bodyGroup,bear?0x885436:0x212433,0,y+.11,.46,bear?.74:.42,bear?.78:.41,.66,0,false,true);
    part(head,fur,0,.04,.16,bear?.54:.36,bear?.5:.34,bear?.51:.38,0,false,true);
    part(head,bear?0xc09465:0x393845,0,-.09,.53,bear?.32:.23,.2,.28);
    part(head,0x141119,0,-.005,.744,.142,.086,.093);
    part(head,bear?0xb77829:0x305953,0,-.08,-.13,bear?.59:.397,bear?.53:.4,.16);
    for(const s of [-1,1]){
      part(head,dark,s*(bear?.34:.24),bear?.41:.33,.12,bear?.185:.117,.18,.12);
      part(head,cfg.color,s*(bear?.248:.156),.113,bear?.536:.473,.064,.043,.058,0,true);
      part(head,0xffe6bb,s*.125,-.224,.627,.035,.092,.032);
      for(const front of [true,false]){
        const leg=pivot(bodyGroup,s*(bear?.39:.226),y,front?.66:-.68);
        joints.push(leg);
        part(leg,fur,0,-y*.32,0,bear?.29:.174,y*.53,bear?.35:.26,front?.12:-.22);
        part(leg,dark,0,-y*.7,-.034,bear?.212:.115,y*.32,bear?.23:.12,-.16);
        part(leg,dark,0,.12-y,.074,bear?.236:.143,.145,.269);
      }
    }
    if(!bear){
      let y=0,z=0;
      for(let j=0;j<7;j++){
        const angle=.13*j-.12;
        y+=.18*Math.sin(angle);z-=.18*Math.cos(angle);
        part(tail,dark,0,y,z,.082,.08,.173,angle);
      }
    }else part(tail,dark,0,0,-.22,.19,.19,.19);
  }
  for(const [joint,batches] of parts)for(const [i,batch] of batches.entries()){
    if(!batch.length)continue;
    const mesh=new T.Mesh(mergeGeometries(batch)!,i?light:solid);
    joint.add(mesh);if(!i){mesh.castShadow=true;mesh.receiveShadow=true;hitMeshes.push(mesh);}
    batch.forEach(g=>g.dispose());
  }
  base.dispose();round.dispose();
  const bar=pivot(root,0,spirit?2.36:bear?2.08:1.55,0);
  const hpBarGroup=pivot(bar,0,0,0);
  const bg=new T.Mesh(new T.PlaneGeometry(1.35,.098),new T.MeshBasicMaterial({color:0x120f18}));
  const hpBarFill=new T.Mesh(new T.PlaneGeometry(1.3,.064).translate(.65,0,0),new T.MeshBasicMaterial({color:cfg.color}));
  hpBarFill.position.set(-.65,0,.008);hpBarGroup.add(bg,hpBarFill);hpBarGroup.visible=false;
  const [leftArm,leftLeg,rightArm,rightLeg]=joints;
  const actor:ArticulatedActor={root,bodyGroup,leftArm,leftLeg,rightArm,rightLeg,weaponPivot:head,hitMeshes,hpBarFill,hpBarGroup};
  function animate(t:number,phase:number,travel:number,swing:number){
    const bite=Math.sin(Math.PI*swing);
    if(spirit){
      bodyGroup.position.y=.12*Math.sin(t*3);
      head.rotation.y=.23*Math.sin(t*2);
      tail.position.set(0,1.31,0);tail.rotation.y=t*1.76;
      leftArm.rotation.x=rightArm.rotation.x=-.35-bite*1.28;
      bodyGroup.rotation.x=.21*bite;
    }else{
      const gait=Math.sin(phase)*travel*(bear?.48:.73);
      leftArm.rotation.x=rightLeg.rotation.x=gait;
      rightArm.rotation.x=leftLeg.rotation.x=-gait;
      bodyGroup.position.y=.055*Math.abs(gait)+.018*Math.sin(t*3);
      bodyGroup.rotation.z=.048*gait;
      head.rotation.x=.085*Math.cos(phase)*travel+.32*bite;
      head.position.z=(bear?.96:.92)+.24*bite;
      tail.rotation.y=.45*Math.sin(t*3+phase*.18);
    }
  }
  return {actor,animate};
}
