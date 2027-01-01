import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {loadImportedWeapon,weaponSheets,starterWeaponIcon} from '../src/game/importedWeapons';
import {weaponLimits,weaponDimensions,quarterTurnWeapon} from '../src/game/weaponProportions';
import {HERO_CLASSES} from '../src/game/types';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {mountHeroAvatar} from '../src/game/heroAvatar';
import {createStarterWeapon} from '../src/game/loot';
import type {ArticulatedActor} from '../src/game/models';
import type {DungeonTextureSet} from '../src/game/textures';
import {authoredWeaponIcon} from '../src/game/importedWeapons';
const native=globalThis.fetch;
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1280,height:1280,close(){}});
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!/^\.\/assets\/(weapons-v1|heroes)\//.test(input))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
const icons=Object.keys(weaponSheets) as (keyof typeof weaponSheets)[];
assert.equal(icons.length,24);
const seen=new Set<string>();
for(const icon of icons){
  const g=await loadImportedWeapon(icon);
  assert.ok(g&&g.userData.authoredWeapon===icon);
  const roll=g.children[0];
  assert.equal(roll.name,'EdgeAlignedWeapon');
  assert.ok(new T.Vector3(1,0,0).applyQuaternion(roll.quaternion).distanceTo(new T.Vector3(0,1,0))<1e-6);
  quarterTurnWeapon(g);assert.equal(g.children[0],roll,'roll must not accumulate');
  const dims=weaponDimensions(g,new T.Vector3(0,0,1),new T.Vector3());
  assert.ok(Math.abs(dims.length-weaponLimits[icon]![0])<.015,icon+' length');
  assert.ok(dims.min<0&&dims.max>0,icon+' grip outside geometry');
  let count=0;
  g.traverse(o=>{if(o instanceof T.Mesh){
    count++;assert.ok(o.material instanceof T.MeshStandardMaterial&&o.material.map,icon+' texture missing');
    const p=o.geometry.getAttribute('position');assert.ok(p.count>100);
    const key=p.count+':'+dims.length.toFixed(3)+':'+dims.min.toFixed(3);
    assert.ok(!seen.has(key),icon+' duplicate model');seen.add(key);
  }});
  assert.equal(count,1);
}
for(const kind of Object.keys(starterWeaponIcon) as (keyof typeof starterWeaponIcon)[]){
  assert.ok(await loadImportedWeapon(starterWeaponIcon[kind]));
  assert.equal(HERO_CLASSES[kind].skills.jump.cooldown,0);
  const engine=Object.assign(Object.create(DungeonEngine.prototype),{heroClass:kind,jumpTime:-1,cooldowns:{jump:99},attackSwingTimer:0,pushHudSnapshot:()=>{}});
  engine.triggerJump();assert.equal(engine.jumpTime,0);assert.equal(engine.cooldowns.jump,0);
  engine.jumpTime=.24;engine.triggerJump();assert.equal(engine.jumpTime,.24);
  engine.jumpTime=-1;engine.triggerJump();assert.equal(engine.jumpTime,0);
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group(),pivot=new T.Group();
  root.add(bodyGroup);bodyGroup.add(dummy,pivot);pivot.add(new T.Group());
  const actor:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:pivot,hitMeshes:[]};
  const avatar=mountHeroAvatar(actor,kind,()=>{},{} as DungeonTextureSet);
  const starter=createStarterWeapon(kind);avatar.setWeapon(starter);
  const wait=async(test:()=>boolean)=>{for(let i=0;i<200;i++){if(test())return;await new Promise(r=>setTimeout(r,15));}throw Error('asset timed out '+kind);};
  const held=()=>root.getObjectByName('HeldWeapon');
  await wait(()=>avatar.ready&&held()?.children[0]?.userData.authoredWeapon===authoredWeaponIcon(starter.iconId));
  const hand=()=>{let h:T.Bone|undefined;root.traverse(o=>{if(o instanceof T.Bone&&o.name.replace(/[._]/g,'')==='HandR')h=o;});return h!;};
  for(let i=0;i<12;i++){
    avatar.update(1/60,i/60,.045,.02,0,i/12,0,false);
    root.updateMatrixWorld(true);
    assert.ok(held()!.getWorldPosition(new T.Vector3()).distanceTo(hand().getWorldPosition(new T.Vector3()))<.21,kind+' weapon not in hand');
  }
  avatar.setWeapon({...starter,iconId:'wpn_double_battleaxe'});
  await wait(()=>held()?.children[0]?.userData.authoredWeapon==='wpn_double_battleaxe');
  avatar.dispose();
}
console.log('24 distinct textured weapon meshes, original size limits, all four original hero rigs, weapon swapping and jump with no cooldown verified.');
globalThis.fetch=native;
