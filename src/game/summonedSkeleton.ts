import {HumanoidStrikeRig} from './humanoidStrikeRig';
import type {MeleeFrame} from './heroCombatPose';
import {sizeWeapon,quarterTurnWeapon} from './weaponProportions';
import {loadImportedWeapon} from './importedWeapons';
import type {ItemIconId} from './types';
import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {normalizedCreatureStride} from './creatureGait';
import type {ArticulatedActor} from './models';
import type {DungeonTextureSet} from './textures';
import {npcBones} from './npcMotion';
import {alignRelaxedHand,fittedHandAxis,curveHand,type HandGrip} from './handPose';

// Share the uploaded model's immutable mesh and textures, but each summon gets
// independent bones and materials so its movement and damage flashes are local.
let assetPromise:Promise<GLTF>|undefined;
function loadSkeleton(){
  if(!assetPromise){
    assetPromise=(async()=>{
      const parts=await Promise.all([0,1,2,3].map(async i=>{
        const res=await fetch('./assets/summoned-skeleton/part-'+i+'.bin');
        if(!res.ok)throw Error('Skeleton asset HTTP '+res.status);
        return res.arrayBuffer();
      }));
      const compressed=new Blob(parts);let raw:ArrayBuffer;
      try{raw=await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
      catch{raw=Uint8Array.from(gunzipSync(new Uint8Array(await compressed.arrayBuffer()))).buffer;}
      return new GLTFLoader().parseAsync(raw,'');
    })().catch(error=>{assetPromise=undefined;throw error;});
  }
  return assetPromise;
}
type Joint={bone:T.Bone,base:T.Quaternion,x:T.Vector3,y:T.Vector3,z:T.Vector3};
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);

// The asset is posed once before construction. Rotations always start from
// that neutral pose, so neither the idle nor the run can revert to a T-pose.
export class SummonedSkeletonPose {
  private slashRig:HumanoidStrikeRig;
  private joints=new Map<string,Joint>();
  private hipsY=0;
  private palmAxes=new Map<string,T.Vector3>();
  private grips=new Map<string,HandGrip>();
  grip(side='R'){return this.grips.get(side);}
  private feet:{bone:T.Bone,contacts:T.Vector3[]}[]=[];
  private q=new T.Quaternion();
  constructor(private model:T.Group,private parent:T.Group){
    this.slashRig=new HumanoidStrikeRig(model,'R');
    model.updateWorldMatrix(true,true);
    const world=model.getWorldQuaternion(new T.Quaternion());
    for(const [name,bone] of npcBones(model)){
      const inv=bone.getWorldQuaternion(new T.Quaternion()).invert();
      const axis=(v:T.Vector3)=>v.clone().applyQuaternion(world).applyQuaternion(inv);
      this.joints.set(name,{bone,base:bone.quaternion.clone(),x:axis(X),y:axis(Y),z:axis(Z)});
    }
    const hips=this.joints.get('Hips');this.hipsY=hips?.bone.position.y??0;
    for(const [side,s] of [['L',1],['R',-1]] as const){
      const hand=this.joints.get('Hand'+side)?.bone;
      if(hand){
        const axis=fittedHandAxis(model,hand,Y,.8);this.palmAxes.set(side,axis);
        this.grips.set(side,curveHand(model,hand,axis,new T.Vector3(s,0,0),s,true));
      }
      const foot=this.joints.get('Foot'+side)?.bone;if(!foot)continue;
      this.feet.push({bone:foot,contacts:[-.01,.105].map(z=>foot.worldToLocal(model.localToWorld(new T.Vector3(s*.125,0,z))))});
    }
    const grip=this.grips.get('R');if(grip)this.slashRig.setGripAxis(grip.axis);
  }
  private rotate(name:string,rx=0,ry=0,rz=0){
    const j=this.joints.get(name);if(!j)return;
    const q=j.bone.quaternion.copy(j.base);
    if(rx)q.multiply(this.q.setFromAxisAngle(j.x,T.MathUtils.degToRad(rx)));
    if(ry)q.multiply(this.q.setFromAxisAngle(j.y,T.MathUtils.degToRad(ry)));
    if(rz)q.multiply(this.q.setFromAxisAngle(j.z,T.MathUtils.degToRad(rz)));
  }
  hand(side='R'){return this.joints.get('Hand'+side)?.bone;}
  update(t:number,phase:number,travel:number,swing:number,hurt=0,windup=0,_strideRatio?:number,strike?:MeleeFrame){
    this.slashRig.restoreClip();
    if(strike){swing=1;windup=0;travel=0;}
    const {active,amplitude:w}=normalizedCreatureStride(T.MathUtils.clamp(travel,0,1)),attack=1-T.MathUtils.smoothstep(swing,0,1);
    const step=Math.sin(phase),other=-step;
    const hips=this.joints.get('Hips');
    const weightShift=Math.sin(t*1.15)*(1-active);
    if(hips)hips.bone.position.y=this.hipsY-.025*w-.012*Math.abs(weightShift);
    this.rotate('Hips',0,0,2.0*step*w+1.6*weightShift);
    this.rotate('Spine',6*w+2*Math.sin(t*1.9)+6*attack-10*hurt-7*windup,0,1.3*Math.sin(t*2.1));
    this.rotate('Chest',2*w,4*step*w+18*attack-24*windup,0);
    this.rotate('Neck',-4*w);
    this.rotate('Head',-3*w+3*Math.sin(t*1.3),7*Math.sin(t*.72)*(1-attack)+9*hurt);
    for(const [side,gait] of [['L',step],['R',other]] as const){
      const cycle=T.MathUtils.euclideanModulo(phase/(Math.PI*2)+(side==='L'?0:.5),1),stance=.62;
      const u=cycle<stance?cycle/stance:(cycle-stance)/(1-stance);
      const forward=cycle<stance?1-2*u:2*T.MathUtils.smoothstep(u,0,1)-1;
      const lift=cycle<stance?0:Math.sin(Math.PI*u);
      const idleBend=Math.max(0,weightShift*(side==='L'?1:-1))*3;
      const thigh=-32*forward*w-2*w*lift;
      const knee=(7+36*lift)*w+idleBend;
      this.rotate('Thigh'+side,thigh);
      this.rotate('Shin'+side,knee);
      this.rotate('Foot'+side,-thigh-knee+4*lift*w);
      if(side==='L'){
        this.rotate('UpperArmL',27*gait*w*(1-attack)+4*Math.sin(t*1.7),0,-5*attack);
        this.rotate('ForearmL',-12-17*w-9*attack);
      }else{
        this.rotate('UpperArmR',(27*gait*w-12)*(1-attack)-78*attack+30*windup,0,7*attack);
        this.rotate('ForearmR',(-23-13*w)*(1-attack)-6*attack);
      }
    }
    this.model.position.y=0;
    this.model.updateWorldMatrix(true,true);
    for(const [side,sign] of [['L',1],['R',-1]] as const){
      const hand=this.hand(side),elbow=this.joints.get('Forearm'+side)?.bone,axis=this.palmAxes.get(side);
      if(hand&&elbow&&axis){
        const body=this.parent.getWorldQuaternion(new T.Quaternion());
        alignRelaxedHand(hand,elbow,body,axis,new T.Vector3(sign,0,0),sign);
        if(side==='R'&&attack>.001){
          const frame=this.grips.get(side);if(!frame)continue;
          const wrist=hand.getWorldQuaternion(new T.Quaternion());
          const shaft=frame.axis.clone().applyQuaternion(wrist);
          const target=Z.clone().applyQuaternion(body);
          const turn=new T.Quaternion().setFromUnitVectors(shaft,target);
          wrist.premultiply(new T.Quaternion().slerp(turn,attack*.68));
          hand.quaternion.copy(hand.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(wrist));
          hand.updateWorldMatrix(true,true);
        }
      }
    }
    if(strike)this.slashRig.apply(strike);
    // Keep the lowest heel/toe near the terrain while the other leg swings.
    let ground=Infinity;
    for(const {bone,contacts} of this.feet)for(const contact of contacts){
      const world=bone.localToWorld(contact.clone());
      ground=Math.min(ground,this.parent.worldToLocal(world).y);
    }
    if(Number.isFinite(ground))this.model.position.y=T.MathUtils.clamp(-ground,-.15,.13);
    this.model.updateWorldMatrix(true,true);
  }
}

function createSpear(hostile=false,textures?:DungeonTextureSet){
  const group=new T.Group();
  const metal=new T.MeshStandardMaterial({color:0x8c928a,map:textures?.metalColor,bumpMap:textures?.metalBump,bumpScale:.014,metalness:.65,roughness:.53});
  const wood=new T.MeshStandardMaterial({color:0x7d6855,map:textures?.woodColor,bumpMap:textures?.woodBump,bumpScale:.025,roughness:.9});
  const leather=new T.MeshStandardMaterial({color:0x49382d,map:textures?.warriorLeatherColor,roughness:.88});
  const glow=new T.MeshStandardMaterial({color:hostile?0xc36a43:0x67e3cd,emissive:hostile?0x8c291a:0x25a991,emissiveIntensity:1.55,roughness:.45});
  const shaft=new T.Mesh(new T.CylinderGeometry(.027,.031,1.34,12),wood);
  shaft.rotation.x=Math.PI/2;shaft.position.z=.29;
  const shape=new T.Shape();shape.moveTo(-.04,0);shape.lineTo(-.12,.24);shape.lineTo(0,.60);shape.lineTo(.12,.24);shape.lineTo(.04,0);shape.closePath();
  const blade=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.028,bevelEnabled:true,bevelSize:.014,bevelThickness:.012,bevelSegments:1}),metal);
  blade.rotation.x=Math.PI/2;blade.position.z=.91;
  const inset=new T.Mesh(new T.BoxGeometry(.035,.035,.40),glow);inset.position.z=1.15;
  group.add(shaft,blade,inset);
  // Worn grip bindings and forged sockets keep the supplied skeleton's
  // weapon grounded in the same textured materials as the rest of the world.
  const grip=new T.Mesh(new T.CylinderGeometry(.038,.038,.29,12),leather);
  grip.rotation.x=Math.PI/2;grip.position.z=.04;group.add(grip);
  for(const z of [-.35,-.10,.19,.79,.90]){
    const band=new T.Mesh(new T.CylinderGeometry(.041,.041,.045,12),metal);
    band.rotation.x=Math.PI/2;band.position.z=z;group.add(band);
  }
  for(const m of group.children){if(m instanceof T.Mesh){m.castShadow=true;m.receiveShadow=true;}}
  sizeWeapon(group,[1.62,.24],new T.Vector3(0,0,.04));quarterTurnWeapon(group);
  return group;
}

function createShield(){
  const g=new T.Group();
  const iron=new T.MeshStandardMaterial({color:0x62615e,metalness:.65,roughness:.65});
  const red=new T.MeshStandardMaterial({color:0x681b1b,roughness:.87});
  const disk=new T.Mesh(new T.CylinderGeometry(.28,.28,.052,16),red);
  disk.rotation.x=Math.PI/2;
  const rim=new T.Mesh(new T.TorusGeometry(.27,.025,5,16),iron);
  const boss=new T.Mesh(new T.SphereGeometry(.075,8,6),iron);boss.scale.z=.55;boss.position.z=.04;
  const handle=new T.Mesh(new T.CylinderGeometry(.026,.026,.20,8),iron);
  handle.rotation.z=Math.PI/2;handle.position.z=-.09;
  g.add(disk,rim,boss,handle);
  g.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});
  return g;
}

// Four simple, physical weapons from the supplied atlas, selected once per
// summon. The weapon is visual only, so equal summons have identical stats.
export const skeletonWeaponIcons=[
  'wpn_lion_broadsword','wpn_double_battleaxe','wpn_sun_warhammer','wpn_flanged_mace'
] as const satisfies readonly ItemIconId[];
export type SkeletonWeaponIcon=typeof skeletonWeaponIcons[number];
export function chooseSkeletonWeapon(random=Math.random):SkeletonWeaponIcon{
  return skeletonWeaponIcons[Math.min(skeletonWeaponIcons.length-1,Math.max(0,Math.floor(random()*skeletonWeaponIcons.length)))];
}

export function mountSummonedSkeleton(actor:ArticulatedActor,hostile=false,textures?:DungeonTextureSet,selected?:SkeletonWeaponIcon){
  const weaponIcon=hostile?undefined:selected??chooseSkeletonWeapon();
  let imported:T.Group|undefined;
  let disposed=false,model:T.Group|undefined,pose:SummonedSkeletonPose|undefined,spear:T.Group|undefined,shield:T.Group|undefined;
  const materials=new Set<T.Material>(),skins=new Set<T.Skeleton>();
  let grip:T.Bone|undefined,gripOffset=new T.Quaternion(),shieldOffset=new T.Quaternion();
  const q=new T.Quaternion();
  function positionWeapon(){
    if(!model||!spear||!grip)return;
    const frame=pose?.grip();if(!frame)return;
    const world=grip.localToWorld(frame.center.clone());
    spear.position.copy(model.worldToLocal(world));
    spear.quaternion.copy(model.getWorldQuaternion(q).invert().multiply(grip.getWorldQuaternion(new T.Quaternion())).multiply(gripOffset));
    const center=new T.Vector3().fromArray(spear.userData.gripCenter??[0,0,.04]).multiply(spear.scale);
    spear.position.sub(center.applyQuaternion(spear.quaternion));
    const left=pose?.hand('L');
    if(shield&&left){
      const frame=pose?.grip('L');if(!frame)return;
      shield.position.copy(model.worldToLocal(left.localToWorld(frame.center.clone())));
      shield.quaternion.copy(model.getWorldQuaternion(new T.Quaternion()).invert().multiply(left.getWorldQuaternion(new T.Quaternion())).multiply(shieldOffset));
      shield.position.add(new T.Vector3(0,0,.09).applyQuaternion(shield.quaternion));
    }
  }
  function disposeWeapon(owned:T.Group){
    owned.removeFromParent();
    owned.traverse(o=>{if(o instanceof T.Mesh){
      o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();
    }});
  }
  function registerWeapon(group:T.Group){
    group.traverse(o=>{if(o instanceof T.Mesh&&!actor.hitMeshes.includes(o))actor.hitMeshes.push(o);});
  }
  function attachImported(group:T.Group){
    if(model?.visible&&pose&&grip){
      if(spear&&spear!==group){
        const removed=new Set<T.Object3D>();spear.traverse(o=>removed.add(o));
        for(let i=actor.hitMeshes.length-1;i>=0;i--)if(removed.has(actor.hitMeshes[i]))actor.hitMeshes.splice(i,1);
        disposeWeapon(spear);
      }
      spear=group;model.add(group);registerWeapon(group);positionWeapon();
    }else{
      // The procedural fallback also wields the chosen weapon while the
      // animated skeleton is loading (or if its mesh is unavailable).
      for(const o of actor.weaponPivot.children)o.visible=false;
      actor.weaponPivot.add(group);registerWeapon(group);
    }
  }
  if(weaponIcon)void loadImportedWeapon(weaponIcon).then(group=>{
    if(!group)return;
    if(disposed){disposeWeapon(group);return;}
    imported=group;attachImported(group);
  }).catch(error=>{if(!disposed)console.warn('Summon weapon unavailable; retaining spear',weaponIcon,error);});
  void loadSkeleton().then(gltf=>{
    if(disposed)return;
    model=clone(gltf.scene) as T.Group;
    if(hostile)model.scale.setScalar(actor.bodyGroup.scale.x);
    const visibleMeshes:T.Mesh[]=[];
    model.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      // Frustum bounds from the original T-pose are not valid in motion.
      if(o instanceof T.SkinnedMesh){o.frustumCulled=false;skins.add(o.skeleton);}
      o.castShadow=true;o.receiveShadow=true;
      const copy=(m:T.Material)=>{
        const local=m.clone();materials.add(local);
        if(local instanceof T.MeshStandardMaterial){local.metalness=Math.min(local.metalness,.12);local.roughness=Math.max(local.roughness,.85);if(!hostile&&local.map&&!local.normalMap&&!local.bumpMap){local.bumpMap=local.map;local.bumpScale=.009;}}
        return local;
      };
      o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
      visibleMeshes.push(o);
    });
    model.visible=false;actor.root.add(model);
    const idle=gltf.animations.find(a=>a.name==='Idle')??gltf.animations[0];
    if(!idle)throw Error('Skeleton missing neutral pose');
    const mixer=new T.AnimationMixer(model);mixer.clipAction(idle).play();mixer.update(0);
    pose=new SummonedSkeletonPose(model,actor.root);pose.update(0,0,0,1);
    grip=pose.hand();
    if(grip){
      spear=imported??createSpear(hostile,textures);model.add(spear);
      if(hostile){shield=createShield();model.add(shield);shield.traverse(o=>{if(o instanceof T.Mesh)visibleMeshes.push(o);});}
      // The weapon is aligned with the relaxed grip and follows the animated wrist.
      gripOffset=grip.getWorldQuaternion(new T.Quaternion()).invert().multiply(model.getWorldQuaternion(new T.Quaternion()));
      const frame=pose.grip();if(frame)gripOffset.premultiply(new T.Quaternion().setFromUnitVectors(Z.clone().applyQuaternion(gripOffset),frame.axis));
      const left=pose.hand('L');if(left)shieldOffset=left.getWorldQuaternion(new T.Quaternion()).invert().multiply(model.getWorldQuaternion(new T.Quaternion()));
      positionWeapon();
      spear.traverse(o=>{if(o instanceof T.Mesh)visibleMeshes.push(o);});
    }
    actor.hitMeshes.splice(0,actor.hitMeshes.length,...visibleMeshes);
    actor.bodyGroup.visible=false;model.visible=true;
  }).catch(error=>{if(!disposed)console.warn('Summoned skeleton asset unavailable; using built-in model',error);});
  return {
    weaponIcon,
    animate(t:number,phase:number,travel:number,swing:number,hurt=0,windup=0,_strideRatio?:number,strike?:MeleeFrame){
      pose?.update(t,phase,travel,swing,hurt,windup,_strideRatio,strike);positionWeapon();
    },
    dispose(){
      disposed=true;
      for(const owned of new Set([spear,shield,imported]))if(owned)disposeWeapon(owned);
      for(const m of materials)m.dispose();
      for(const skin of skins)skin.dispose();
      model?.removeFromParent();
      model=undefined;pose=undefined;grip=undefined;spear=undefined;shield=undefined;imported=undefined;
    }
  };
}
