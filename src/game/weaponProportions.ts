import * as T from 'three';
import type {ItemIconId} from './types';

// Limits in unscaled character metres. The existing uniform hero scale
// applies equally to weapons and bodies; damage/reach are unchanged.
export const weaponLimits:Partial<Record<ItemIconId,readonly [number,number]>>={
  wpn_lion_broadsword:[1.07,.32],wpn_curved_sabre:[1.00,.30],wpn_basket_rapier:[1.12,.29],
  wpn_heavy_falchion:[1.02,.31],wpn_ruby_dagger:[.49,.18],wpn_plague_kris:[.51,.19],
  wpn_reaper_greatsword:[1.48,.38],wpn_flame_blade:[1.17,.32],
  wpn_double_battleaxe:[1.15,.46],wpn_sun_warhammer:[1.02,.32],wpn_sapphire_hammer:[1.10,.36],
  wpn_flanged_mace:[.84,.26],wpn_skull_mace:[.88,.28],wpn_spine_club:[1.06,.31],
  wpn_sun_scepter:[1.12,.28],wpn_triple_flail:[1.12,.43],wpn_soul_censer:[1.0,.38],
  wpn_halberd_axe:[2.0,.43],wpn_rib_halberd:[1.92,.42],wpn_lunar_glaive:[1.94,.39],
  wpn_skull_scythe:[1.60,.65],wpn_frost_sickle:[.91,.37],wpn_raven_pick:[1.04,.34],
  wpn_bone_trident:[1.94,.40],wpn_storm_trident:[2.0,.43],wpn_ember_spear:[1.95,.35],
  wpn_oak_staff:[1.78,.40],wpn_void_twinblade:[1.70,.45],
  wpn_skeletal_claw:[.42,.25],wpn_rose_gauntlet:[.38,.25],
};

export function weaponDimensions(group:T.Object3D,axis:T.Vector3,center:T.Vector3){
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert();
  const along=axis.clone().normalize(),p=new T.Vector3(),radial=new T.Vector3();
  let min=Infinity,max=-Infinity,radius=0;
  group.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const pos=o.geometry.getAttribute('position');
    const matrix=inverse.clone().multiply(o.matrixWorld);
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(matrix).sub(center);
      const n=p.dot(along);min=Math.min(min,n);max=Math.max(max,n);
      radius=Math.max(radius,radial.copy(p).addScaledVector(along,-n).length());
    }
  });
  return {length:max-min,width:radius*2,min,max};
}

// Reduce length and excessive head width independently: a broad axe or
// scythe must not turn into a tiny toy just because its head is oversized.
// Bake the transverse correction about the shaft's actual axis, then scale
// around its grip so it cannot slide away from the curled fingers.
export function sizeWeapon(group:T.Group,limit:readonly [number,number],center=new T.Vector3(),axis=new T.Vector3(0,0,1)){
  const dims=weaponDimensions(group,axis,center);
  if(!Number.isFinite(dims.length)||dims.length<.001)return 1;
  const scale=Math.min(1,limit[0]/dims.length);
  const transverse=Math.min(1,limit[1]/Math.max(.001,dims.width*scale));
  if(transverse<.999){
    const a=axis.clone().normalize(),t=transverse,k=1-t;
    const radial=new T.Matrix4().set(
      t+k*a.x*a.x,k*a.x*a.y,k*a.x*a.z,0,
      k*a.y*a.x,t+k*a.y*a.y,k*a.y*a.z,0,
      k*a.z*a.x,k*a.z*a.y,t+k*a.z*a.z,0,
      0,0,0,1);
    radial.premultiply(new T.Matrix4().makeTranslation(center.x,center.y,center.z))
      .multiply(new T.Matrix4().makeTranslation(-center.x,-center.y,-center.z));
    group.updateMatrixWorld(true);
    const inverse=group.matrixWorld.clone().invert();
    group.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const toGroup=inverse.clone().multiply(o.matrixWorld);
      const local=toGroup.clone().invert().multiply(radial).multiply(toGroup);
      o.geometry=o.geometry.clone().applyMatrix4(local);
    });
  }
  group.scale.setScalar(scale);
  group.position.copy(center).multiplyScalar(1-scale);
  group.userData.visualScale=scale;
  group.userData.gripCenter=center.toArray();
  group.userData.gripAxis=axis.toArray();
  group.userData.visualDimensions={length:dims.length*scale,width:dims.width*scale*transverse};
  return scale;
}

// Procedural monsters already have animated weapon pivots. Scale the geometry
// beneath that pivot, never the pivot's anatomical position or motion.
export function sizeHeldParts(pivot:T.Object3D,limit:readonly [number,number]){
  if(!pivot.children.length)return;
  const contents=new T.Group();
  for(const part of [...pivot.children])contents.add(part);
  pivot.add(contents);
  sizeWeapon(contents,limit);quarterTurnWeapon(contents);
}

// Turn the blade edge by a quarter turn around the actual grip axis.
// Roll only its visual contents, leaving the hand socket, grip metadata,
// scale and animation coordinate frame untouched.
export function quarterTurnWeapon(group:T.Group,center=new T.Vector3().fromArray(group.userData.gripCenter??[0,0,0]),axis=new T.Vector3().fromArray(group.userData.gripAxis??[0,0,1])){
  if(group.userData.gripQuarterTurn)return;
  const roll=new T.Group();
  roll.name='EdgeAlignedWeapon';
  roll.quaternion.setFromAxisAngle(axis.clone().normalize(),Math.PI/2);
  roll.position.copy(center).sub(center.clone().applyQuaternion(roll.quaternion));
  for(const part of [...group.children])roll.add(part);
  group.add(roll);
  group.userData.gripQuarterTurn=true;
}
