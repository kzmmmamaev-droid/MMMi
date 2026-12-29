import {pawSwipePose,type MeleeFrame} from './heroCombatPose';
import * as T from 'three';
import {addShadow,type ArticulatedActor} from './models';
import type {DungeonTextureSet} from './textures';
import {quadrupedProfile,quadrupedFoot,quadrupedBody,solveQuadrupedLeg} from './quadrupedGait';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type Companion='bear'|'wolf'|'spirit';
export const familiars={
  bear:{name:'Медведь',color:0xffb44b,hp:195,speed:5.7,interval:1.28,power:.91,radius:.82,reach:2.1},
  wolf:{name:'Волк',color:0x45ffc6,hp:88,speed:8.5,interval:.56,power:.55,radius:.52,reach:1.83},
  spirit:{name:'Грозовой атронах',color:0xaa91ff,hp:96,speed:6.5,interval:1.05,power:.83,radius:.46,reach:7.5}
};

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const M=T.MathUtils;
type Section=readonly [z:number,y:number,width:number,height:number];

/** Organic, continuous mesh with longitudinal UVs and cross sections shaped
 * after the shoulders, belly, hips and muzzle, rather than stacked primitives. */
function organicBody(sections:readonly Section[],sides=20){
  const n=sections.length,positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<n;i++){
    const [z,y,w,h]=sections[i];
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2;
      positions.push(w*Math.cos(a),y+h*Math.sin(a),z);
      uv.push(j/sides*2,(z-sections[0][0])/(sections[n-1][0]-sections[0][0])*2);
      if(i<n-1&&j<sides){
        const p=i*(sides+1)+j,q=p+sides+1;
        indices.push(p,p+1,q,p+1,q+1,q);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Share the normal across the cylindrical UV seam.
  const normals=geo.getAttribute('normal');
  for(let i=0;i<n;i++){
    const j=i*(sides+1),k=j+sides;
    const a=V().fromBufferAttribute(normals,j).add(V().fromBufferAttribute(normals,k)).normalize();
    normals.setXYZ(j,a.x,a.y,a.z);normals.setXYZ(k,a.x,a.y,a.z);
  }
  return geo;
}

export function buildCompanion(kind:Companion,textures:DungeonTextureSet){
  const cfg=familiars[kind],bear=kind==='bear',spirit=kind==='spirit';
  const root=new T.Group();
  function pivot(parent:T.Group,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  const bodyGroup=pivot(root),head=pivot(bodyGroup,0,bear?1.18:.91,bear?.96:.92);
  const tail=pivot(bodyGroup,0,bear?1.03:.78,bear?-.92:-.91);
  const joints:T.Group[]=[];
  const legs:{upper:T.Group,lower:T.Group,paw:T.Group,upperLen:number,lowerLen:number,front:boolean,side:number,height:number}[]=[];
  const hitMeshes:T.Mesh[]=[];
  const batch=new Map<T.Group,Map<T.Material,T.BufferGeometry[]>>();
  const maps=textures.companionSurfaces;
  const fur=new T.MeshStandardMaterial({vertexColors:true,map:bear?maps.bearColor:maps.wolfColor,
    bumpMap:bear?maps.bearBump:maps.wolfBump,bumpScale:bear?.032:.025,roughness:bear?.92:.9});
  const skin=new T.MeshStandardMaterial({vertexColors:true,map:textures.warriorLeatherColor,roughness:.71});
  const horn=new T.MeshStandardMaterial({vertexColors:true,map:textures.boneColor,bumpMap:textures.boneBump,bumpScale:.013,roughness:.64});
  const cloth=new T.MeshStandardMaterial({vertexColors:true,map:textures.clothColor,bumpMap:textures.clothBump,bumpScale:.032,roughness:.97,side:T.DoubleSide});
  const metal=new T.MeshStandardMaterial({vertexColors:true,map:textures.metalColor,bumpMap:textures.metalBump,bumpScale:.018,roughness:.51,metalness:.65});
  const eye=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,emissive:spirit?0xa9d2ff:bear?0x50300d:0x735026,emissiveIntensity:spirit?2.1:.35});
  const arc=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,emissive:0x637bff,emissiveIntensity:1.7});
  function put(g:T.Group,geo:T.BufferGeometry,mat:T.Material,color:number,pos=V(),scale=V(1,1,1),rotation=new T.Euler()){
    if(geo.index){const prior=geo;geo=geo.toNonIndexed();prior.dispose();}
    geo.applyMatrix4(new T.Matrix4().compose(pos,new T.Quaternion().setFromEuler(rotation),scale));
    const tint=new T.Color(color),tints=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<geo.attributes.position.count;i++)tint.toArray(tints,i*3);
    geo.setAttribute('color',new T.BufferAttribute(tints,3));
    if(!batch.has(g))batch.set(g,new Map());
    const set=batch.get(g)!;if(!set.has(mat))set.set(mat,[]);set.get(mat)!.push(geo);
  }
  function ell(g:T.Group,mat:T.Material,c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,detail=14){
    put(g,new T.SphereGeometry(1,detail,Math.max(6,Math.round(detail*.65))),mat,c,V(x,y,z),V(w,h,d),new T.Euler(angle,0,0));
  }
  function tube(g:T.Group,mat:T.Material,c:number,pts:T.Vector3[],r:number,segments=12){
    put(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts),segments,r,7,false),mat,c);
  }
  function cone(g:T.Group,mat:T.Material,c:number,a:T.Vector3,b:T.Vector3,r:number,end=0){
    const dir=b.clone().sub(a);
    const geo=new T.CylinderGeometry(end,r,dir.length(),8);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.normalize()));
    put(g,geo,mat,c,a.clone().lerp(b,.5));
  }
  function torus(g:T.Group,mat:T.Material,c:number,x:number,y:number,z:number,r:number,t:number,rotation=new T.Euler()){
    put(g,new T.TorusGeometry(r,t,6,24),mat,c,V(x,y,z),V(1,1,1),rotation);
  }
  const jaw=pivot(head,0,-.12,.24);
  if(spirit){
    // Wind-torn textile silhouette, folded hem and a weathered metal storm mask.
    head.position.set(0,1.63,.02);
    const profile=[V(.08,0),V(.23,.05),V(.40,.28),V(.43,.58),V(.35,.91),V(.25,1.14),V(.14,1.30)];
    const robe=new T.LatheGeometry(profile.map(p=>new T.Vector2(p.x,p.y)),22);
    const pos=robe.getAttribute('position');
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=Math.atan2(z,x);
      const folds=1+.09*Math.sin(a*7)+.035*Math.cos(a*11);
      pos.setXYZ(i,x*folds,y+.09*Math.sin(a*5)*Math.max(0,1-y/.55),z*folds);
    }
    robe.computeVertexNormals();put(bodyGroup,robe,cloth,0x737080,V(0,.27,0));
    // Dark inner robe and restrained bright runes around its belt and chest.
    ell(bodyGroup,cloth,0x5c536c,0,1.20,0,.39,.39,.25);
    for(const s of [-1,1]){
      tube(bodyGroup,metal,0x9b8b63,[V(s*.28,1.40,.13),V(s*.20,1.19,.25),V(s*.12,.97,.32),V(s*.21,.80,.34)],.021);
      ell(bodyGroup,metal,0x766a8e,s*.37,1.42,.005,.23,.14,.27,.15);
      for(let j=0;j<3;j++)ell(bodyGroup,metal,0xc0ad83,s*(.30+j*.058),1.43+j*.012,.20,.027,.025,.02);
      const upper=pivot(bodyGroup,s*.39,1.39,0);joints.push(upper);
      ell(upper,cloth,0x908699,s*.15,-.15,0,.18,.27,.17,-s*.08);
      ell(upper,cloth,0x77718b,s*.21,-.37,.055,.14,.23,.14,-.27);
      ell(upper,metal,0x7e7695,s*.21,-.43,.10,.145,.105,.15);
      ell(upper,horn,0xcdc6e8,s*.22,-.54,.18,.092,.13,.076,-.3);
      for(let j=0;j<4;j++)cone(upper,horn,0xd4d8f5,V(s*.22+(j-1.5)*.043,-.60,.19),V(s*.22+(j-1.5)*.04,-.69,.25),.025,.009);
      joints.push(pivot(bodyGroup));
    }
    ell(head,cloth,0x625a73,0,.065,-.09,.37,.49,.35);
    ell(head,skin,0x353142,0,.01,.237,.285,.35,.17);
    // Sculpted mask: brow ridge, cheekbone plates, narrow eyes and nose bridge.
    ell(head,metal,0x858796,0,.12,.31,.205,.235,.087);
    ell(head,metal,0x797b89,0,-.15,.30,.15,.15,.086);
    for(const s of [-1,1]){
      ell(head,metal,0x96939e,s*.145,-.03,.34,.070,.135,.047,-.18);
      ell(head,skin,0x171421,s*.101,.075,.391,.079,.028,.021);
      ell(head,eye,0xdce9ff,s*.101,.081,.407,.049,.012,.009);
      tube(head,metal,0xb2a47f,[V(s*.04,.29,.26),V(s*.28,.23,.22),V(s*.31,-.02,.16),V(s*.24,-.26,.15)],.024);
    }
    ell(head,metal,0xd7d1d6,0,-.006,.39,.032,.082,.043);
    torus(bodyGroup,metal,0x938569,0,1.07,0,.33,.045,new T.Euler(Math.PI/2,0,0));
    ell(bodyGroup,arc,0xa8c1ff,0,1.07,.30,.087,.13,.078);
    // A few suspended shards, not a featureless glowing ball.
    tail.position.set(0,.54,0);
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2;
      cone(tail,arc,0x8eabf8,V(.52*Math.cos(a),.04,.52*Math.sin(a)),V(.46*Math.cos(a),-.19,.46*Math.sin(a)),.044,.004);
    }
  }else{
    const main=bear?0xa88b72:0xd9d7d0,back=bear?0x80644c:0x96948f,under=bear?0xcbb7a1:0xf4eee1;
    // Wide bear shoulders and heavier hindquarters, or the long, muscular
    // canine body with deep chest, thick rising neck and tucked belly.
    const sections:Section[]=bear?[
      [-1.12,1.00,.035,.07],[-1.02,1.00,.32,.39],[-.83,1.03,.53,.49],[-.48,1.02,.61,.53],
      [-.10,1.03,.65,.56],[.28,1.12,.68,.65],[.54,1.19,.70,.70],[.77,1.20,.57,.53],[1.00,1.19,.37,.36],[1.15,1.19,.05,.06]
    ]:[
      [-1.06,.79,.025,.05],[-.96,.79,.18,.24],[-.75,.79,.32,.32],[-.47,.79,.27,.25],
      [-.13,.81,.26,.23],[.24,.83,.33,.34],[.56,.87,.38,.42],[.79,.93,.32,.37],[.98,.95,.25,.27],[1.10,.95,.025,.035]
    ];
    put(bodyGroup,organicBody(sections,26),fur,main);
    // Small smooth muscle contours and a lighter chest, blended into the torso.
    ell(bodyGroup,fur,under,0,bear?.99:.72,bear?.64:.63,bear?.49:.27,bear?.46:.28,bear?.42:.34);
    for(const s of [-1,1]){
      ell(bodyGroup,fur,main,s*(bear?.38:.19),bear?1.1:.80,.47,bear?.29:.18,bear?.46:.28,bear?.47:.31);
      ell(bodyGroup,fur,main,s*(bear?.34:.18),bear?1.02:.78,-.63,bear?.29:.18,bear?.38:.28,bear?.34:.27);
    }
    // Skull and muzzle are sculpted as one organic head shape.
    const skull:Section[]=bear?[
      [-.33,.02,.04,.05],[-.25,.04,.34,.30],[-.04,.045,.48,.43],[.17,.04,.46,.39],
      [.33,.005,.37,.28],[.48,-.07,.28,.20],[.64,-.10,.23,.17],[.74,-.08,.12,.09],[.78,-.08,.025,.025]
    ]:[
      [-.30,.04,.025,.035],[-.22,.05,.22,.24],[-.04,.065,.285,.28],[.15,.04,.26,.24],
      [.29,-.012,.195,.16],[.43,-.048,.145,.12],[.57,-.06,.125,.095],[.66,-.057,.03,.035]
    ];
    put(head,organicBody(skull,24),fur,main);
    const muzzleZ=bear?.59:.49;
    for(const s of [-1,1]){
      ell(head,fur,bear?0xeed4b3:0xeee7d9,s*(bear?.115:.072),-.095,muzzleZ,bear?.175:.108,bear?.15:.092,bear?.19:.161);
      // Round bear ears; wolves have tall, tapered ears with dark interiors.
      const ex=s*(bear?.32:.185),ey=bear?.36:.235,ez=-.055;
      if(bear){
        ell(head,fur,back,ex,ey,ez+.07,.17,.17,.096,0,18);
        ell(head,skin,0x9c7658,ex,ey+.012,ez+.129,.105,.105,.024,0,14);
      }else{
        cone(head,fur,main,V(ex,ey,ez),V(ex+s*.07,ey+.285,ez+.025),.127,.005);
        cone(head,skin,0x63544b,V(ex,ey+.047,ez+.071),V(ex+s*.054,ey+.238,ez+.039),.069,.003);
      }
      // Dark socket, colored iris, pupil, and a small realistic eyelight.
      const xx=s*(bear?.266:.185),yy=bear?.12:.111,zz=bear?.36:.244;
      ell(head,skin,0x28221e,xx,yy,zz,bear?.070:.075,.045,.030);
      ell(head,eye,bear?0xbe8d43:0xd1a757,xx,yy,zz+.021,bear?.033:.043,bear?.024:.025,.014,0,16);
      ell(head,skin,0x111016,xx,yy,zz+.032,bear?.012:.012,bear?.019:.022,.006);
      ell(head,eye,0xf5ebd6,xx-s*.010,yy+.011,zz+.038,.006,.006,.004,0,8);
      ell(head,fur,back,xx,yy+.068,zz-.025,bear?.088:.091,.031,.042);
    }
    // Nose, divided muzzle, working lower jaw, teeth and whisker pores.
    ell(head,skin,bear?0x302721:0x282728,0,-.055,bear?.775:.66,bear?.15:.115,.066,.059,0,18);
    for(const s of [-1,1]){
      ell(head,skin,0x100f12,s*.071,-.06,bear?.822:.704,.032,.018,.014);
      for(let j=0;j<4;j++)ell(head,skin,0x3c3030,s*((bear?.105:.09)+j*.028),-.10-j*.013,muzzleZ+.12-j*.018,.011,.011,.01,0,8);
    }
    const jf=bear?.42:.35;
    ell(jaw,fur,under,0,-.055,jf,bear?.22:.16,bear?.108:.079,bear?.22:.211);
    ell(jaw,skin,0x31201e,0,.012,jf,bear?.18:.125,.027,bear?.18:.187);
    for(const s of [-1,1])cone(jaw,horn,0xe6d5aa,V(s*(bear?.13:.10),.011,jf+(bear?.11:.17)),V(s*(bear?.13:.10),bear?.09:.075,jf+(bear?.105:.165)),.025,.004);
    // Four independently articulated legs with paws, toe pads and claws.
    for(const s of [-1,1])for(const front of [true,false]){
      const height=bear?(front?1.08:.96):(front?.82:.76),z=front?(bear?.60:.58):(bear?-.70:-.73);
      const hipX=s*(bear?(front?.40:.39):(front?.235:.225));
      const pawY=bear?.12:.085,upperLen=(height-pawY)*.52+.036,lowerLen=(height-pawY)*.48+.034;
      const upper=pivot(bodyGroup,hipX,height,z),lower=pivot(upper,0,-upperLen,0),paw=pivot(lower,0,-lowerLen,0);
      joints.push(upper);legs.push({upper,lower,paw,upperLen,lowerLen,front,side:s,height});
      const width=bear?.245:.145;
      ell(upper,fur,main,0,-upperLen*.34,0,width,(upperLen*.68),width*(front?1.04:1.32),front?.05:-.16);
      ell(lower,fur,back,0,-lowerLen*.40,0,width*.67,lowerLen*.59,width*.73);
      ell(paw,fur,back,0,0,bear?.065:.052,bear?.21:.128,bear?.125:.088,bear?.26:.18);
      for(let j=0;j<4;j++){
        const xx=(j-1.5)*(bear?.088:.051);
        ell(paw,fur,main,xx,-.01,bear?.24:.163,bear?.058:.036,bear?.075:.045,bear?.084:.057);
        cone(paw,horn,bear?0x9b8973:0x77716c,V(xx,-.026,bear?.294:.197),V(xx,-.049,bear?.367:.235),bear?.025:.014,.002);
      }
      ell(paw,skin,0x5c4645,0,-pawY*.77,.048,bear?.13:.091,.025,bear?.12:.081);
    }
    if(bear)ell(tail,fur,back,0,.01,-.19,.19,.16,.25,-.2,16);
    else{
      // Bushy hanging wolf tail with a dark tip, rather than a cat's long raised tail.
      put(tail,organicBody([
        [-.92,-.42,.012,.019],[-.79,-.39,.075,.084],[-.60,-.32,.118,.126],
        [-.42,-.22,.136,.14],[-.24,-.11,.12,.13],[-.08,-.035,.10,.118],
        [.04,.015,.075,.08]
      ],18),fur,back);
    }
  }

  for(const [joint,materials] of batch)for(const [mat,geometries] of materials){
    const merged=mergeGeometries(geometries);
    geometries.forEach(g=>g.dispose());
    if(!merged)throw Error('Companion geometry attributes differ');
    const mesh=new T.Mesh(merged,mat);
    mesh.castShadow=mat!==arc&&mat!==eye;mesh.receiveShadow=mat!==arc; joint.add(mesh);
    if(mat!==arc&&mat!==eye)hitMeshes.push(mesh);
  }
  // Release unused materials (the geometry groups above own the others).
  const used=new Set<T.Material>();for(const m of batch.values())for(const k of m.keys())used.add(k);
  for(const mat of [fur,skin,horn,cloth,metal,eye,arc])if(!used.has(mat))mat.dispose();
  addShadow(root,textures.contactShadow,bear?1.42:1.03);
  const ring=new T.Mesh(new T.RingGeometry(cfg.radius+.16,cfg.radius+.21,32),
    new T.MeshBasicMaterial({transparent:true,opacity:.46,color:cfg.color,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.045;root.add(ring);
  const bar=pivot(root,0,spirit?2.43:bear?2.08:1.55,0),hpBarGroup=pivot(bar);
  const bg=new T.Mesh(new T.PlaneGeometry(1.35,.098),new T.MeshBasicMaterial({color:0x120f18}));
  const hpBarFill=new T.Mesh(new T.PlaneGeometry(1.3,.064).translate(.65,0,0),new T.MeshBasicMaterial({color:cfg.color}));
  hpBarFill.position.set(-.65,0,.008);hpBarGroup.add(bg,hpBarFill);hpBarGroup.visible=false;
  const [leftArm,leftLeg,rightArm,rightLeg]=joints;
  const actor:ArticulatedActor={root,bodyGroup,leftArm,leftLeg,rightArm,rightLeg,weaponPivot:head,hitMeshes,hpBarFill,hpBarGroup};
  function animate(t:number,phase:number,travel:number,swing:number,strideRatio?:number,strike?:MeleeFrame){
    const bite=Math.sin(Math.PI*M.clamp(swing,0,1));
    if(spirit){
      bodyGroup.position.y=.075*Math.sin(t*2.7);bodyGroup.rotation.x=.12*bite;
      bodyGroup.rotation.z=.025*Math.sin(t*1.6);head.rotation.y=.12*Math.sin(t*1.7);
      tail.rotation.y=t*.66;
      const phase=strike?.progress??1;
      const throwAngle=phase<.22?.65*M.smoothstep(phase,0,.22):phase<.46?M.lerp(.65,-1.55,M.smoothstep(phase,.22,.46)):-1.55*(1-M.smoothstep(phase,.46,1));
      leftArm.rotation.set(-.20-.16*bite+.1*Math.sin(t*2),.08,.04);rightArm.rotation.set(-.20+throwAngle,-.08,-.04);
      leftLeg.rotation.set(0,0,0);rightLeg.rotation.set(0,0,0);
    }else{
      const swipe=strike?pawSwipePose(strike.progress,strike.direction):undefined;
      const profile=quadrupedProfile(bear?'bear':'wolf',travel*(1-(swipe?.weight??0)),strideRatio);
      const height=bear?1.66:1.20,cycle=M.euclideanModulo(phase/(Math.PI*2),1);
      const body=quadrupedBody(profile,cycle,height);
      bodyGroup.position.y=body.y+.009*Math.sin(t*2.5)*(1-profile.active);
      bodyGroup.position.y+=(swipe?.bodyY??0)*height;
      bodyGroup.position.z=(swipe?.forward??0)*height;
      bodyGroup.rotation.z=body.roll+(swipe?.roll??0);
      bodyGroup.rotation.x=body.pitch+(swipe?.pitch??0);
      // The fallback follows the same footfall sequence as the imported skin.
      for(const leg of legs){
        const step=quadrupedFoot(profile,cycle,leg.front,leg.side<0?'R':'L',height);
        const hitting=swipe&&leg.front&&leg.side===(swipe.direction===-1?1:-1);
        const y=(bear?.12:.085)-leg.height-bodyGroup.position.y+step.lift+leg.upper.position.z*bodyGroup.rotation.x+(hitting?swipe.lift*height:0);
        const angles=solveQuadrupedLeg(y,step.z-bodyGroup.position.z+(hitting?swipe.reach*height:0),leg.upperLen,leg.lowerLen,leg.front);
        leg.upper.rotation.set(angles.upper,0,0);
        leg.lower.rotation.set(angles.lower,0,0);
        leg.paw.rotation.set(angles.paw+step.pitch-bodyGroup.rotation.x+(hitting?swipe.pawPitch:0),0,0);
      }
      head.rotation.x=-body.pitch*.6+.045*body.gather*profile.gallop+.17*bite;
      head.position.z=(bear?.96:.92)+.14*bite;
      jaw.rotation.x=.32*bite;
      tail.rotation.y=(bear?.16:.26)*Math.sin(t*2.2+phase*.14);
      tail.rotation.x=bear?0:.045*Math.sin(t*1.8);
    }
  }
  animate(0,0,0,1);
  return {actor,animate};
}
