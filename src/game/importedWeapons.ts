import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import type {HeroClassId,ItemIconId} from './types';
import {quarterTurnWeapon} from './weaponProportions';

// Each atlas contains four independent, grip-centred meshes from the supplied
// archive. Files 4 and 5 were identical, so there is only one copy.
export const weaponSheets:Partial<Record<ItemIconId,number>>={
  wpn_lion_broadsword:1,wpn_curved_sabre:1,wpn_basket_rapier:1,wpn_heavy_falchion:1,
  wpn_double_battleaxe:2,wpn_sun_warhammer:2,wpn_flanged_mace:2,wpn_triple_flail:2,
  wpn_skull_scythe:3,wpn_spine_club:3,wpn_raven_pick:3,wpn_plague_kris:3,
  wpn_bone_trident:4,wpn_reaper_greatsword:4,wpn_ruby_dagger:4,wpn_rib_halberd:4,
  wpn_storm_trident:6,wpn_sun_scepter:6,wpn_halberd_axe:6,wpn_ember_spear:6,
  wpn_oak_staff:7,wpn_lunar_glaive:7,wpn_sapphire_hammer:7,wpn_flame_blade:7,
};
export const starterWeaponIcon:Record<HeroClassId,ItemIconId>={
  warrior:'wpn_lion_broadsword',rogue:'wpn_ruby_dagger',mage:'wpn_oak_staff',necromancer:'wpn_skull_mace'
};
// Closest authored model for the necromancer's existing starter mace.
// Leave unrelated weapon types procedural rather than showing the wrong silhouette.
export function authoredWeaponIcon(icon:ItemIconId):ItemIconId{return icon==='wpn_skull_mace'?'wpn_spine_club':icon;}
const sheets=new Map<number,Promise<GLTF>>();
function loadSheet(sheet:number){
  let pending=sheets.get(sheet);
  if(!pending){
    pending=(async()=>{
      const res=await fetch('./assets/weapons-v1/sheet-'+sheet+'.glb');
      if(!res.ok)throw Error('Weapon asset HTTP '+res.status);
      return new GLTFLoader().parseAsync(await res.arrayBuffer(),'');
    })().catch(error=>{sheets.delete(sheet);throw error;});
    sheets.set(sheet,pending);
  }
  return pending;
}
export async function loadImportedWeapon(icon:ItemIconId):Promise<T.Group|undefined>{
  const name=authoredWeaponIcon(icon),sheet=weaponSheets[name];
  if(!sheet)return;
  const gltf=await loadSheet(sheet),source=gltf.scene.getObjectByName(name);
  if(!source)throw Error('Missing weapon mesh '+name);
  const group=new T.Group();
  // Own geometry/materials per user instance; preserve the cached shared atlas.
  const instance=source.clone(true);
  instance.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    o.geometry=o.geometry.clone();
    const copy=(m:T.Material)=>{
      const local=m.clone();
      if(local instanceof T.MeshStandardMaterial){
        local.roughness=Math.max(.56,local.roughness);local.metalness=Math.min(.75,local.metalness);
        local.envMapIntensity=.9;
      }
      return local;
    };
    o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
    o.castShadow=true;o.receiveShadow=true;
  });
  group.add(instance);group.userData.gripCenter=[0,0,0];group.userData.gripAxis=[0,0,1];
  group.userData.authoredWeapon=name;quarterTurnWeapon(group);
  return group;
}
