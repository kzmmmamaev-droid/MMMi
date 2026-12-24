import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {advanceMelee,meleeFrame,MELEE_CONTACT,pawSwipePose,randomAttackSide,swordArc,type SlashDirection} from '../src/game/heroCombatPose';
import {mountMonsterAvatar,type Species} from '../src/game/monsterAvatar';
import type {ArticulatedActor} from '../src/game/models';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const native=globalThis.fetch;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/'))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
assert.equal(randomAttackSide(.499999),-1);assert.equal(randomAttackSide(.5),1);
for(const direction of [-1,1] as const){
  const clock={direction,duration:.48,elapsed:0};
  let hits=0;for(let i=0;i<80;i++){if(advanceMelee(clock,.01))hits++;assert.equal(meleeFrame(clock).direction,direction);}
  assert.equal(hits,1);assert.equal(meleeFrame(clock).progress,1);
  assert.ok(pawSwipePose(.32,direction).forward>.10&&pawSwipePose(MELEE_CONTACT,direction).reach>.25);
  assert.equal(pawSwipePose(1,direction).forward,0);
  assert.ok(swordArc(.18,direction).handAngle*direction>1.2&&swordArc(.70,direction).handAngle*direction< -1.2);
}
const actor=():ArticulatedActor=>{
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();
  root.add(bodyGroup);bodyGroup.add(dummy);root.position.set(1,2,-3);root.rotation.y=.72;
  return {root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
};
for(const kind of ['wolf','bear','goblin','orc','golem','demon','lich','lich2','ghoul'] as Species[]){
  const a=actor(),visual=mountMonsterAvatar(a,kind);
  assert.equal(await visual.ready,true,kind+' imported asset');
  const mesh=a.hitMeshes.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  const local=(name:string)=>a.root.worldToLocal(mesh.skeleton.bones.find(b=>b.name===name)!.getWorldPosition(new T.Vector3()));
  for(const direction of [-1,1] as SlashDirection[]){
    visual.animate(0,0,0,1);
    a.root.updateMatrixWorld(true);
    if(kind==='wolf'||kind==='bear'){
      const side=direction===-1?'L':'R',other=side==='L'?'R':'L';
      const initial=local('FrontPaw'+side),support=local('FrontPaw'+other),pelvis=local('Pelvis');
      visual.animate(0,0,0,1,0,0,undefined,{progress:MELEE_CONTACT,direction});
      a.root.updateMatrixWorld(true);
      const paw=local('FrontPaw'+side),planted=local('FrontPaw'+other);
      console.log(kind,side,'paw delta',paw.clone().sub(initial).toArray().map(x=>x.toFixed(3)),'support',planted.clone().sub(support).toArray().map(x=>x.toFixed(3)),'pelvis',local('Pelvis').z-pelvis.z);
      assert.ok(paw.z-initial.z>.12&&paw.y-initial.y>.04,kind+' selected paw extends and lifts');
      assert.ok(Math.abs(planted.z-support.z)<.15,kind+' opposite paw moves too far');
      assert.ok(local('Pelvis').z-pelvis.z>.06,kind+' forward lunge');
      assert.ok(paw.x*initial.x>0,kind+' crosses legs');
    }else{
      const side=mesh.skeleton.bones.some(b=>b.name==='WeaponL')?'L':'R';
      visual.animate(0,0,0,1,0,0,undefined,{progress:.18,direction});
      a.root.updateMatrixWorld(true);const start=local('Hand'+side);
      const weapon=mesh.skeleton.bones.find(b=>b.name==='Weapon'+side);
      const axis=()=>weapon?new T.Vector3(0,1,0).applyQuaternion(weapon.getWorldQuaternion(new T.Quaternion())).applyQuaternion(a.root.getWorldQuaternion(new T.Quaternion()).invert()).toArray().map(x=>x.toFixed(2)):[];
      const firstAxis=axis();
      visual.animate(0,0,0,1,0,0,undefined,{progress:.69,direction});
      a.root.updateMatrixWorld(true);const end=local('Hand'+side);
      if(weapon){const lastAxis=axis();assert.ok(Number(firstAxis[0])*Number(lastAxis[0])<0,kind+' blade did not sweep across');}
      console.log(kind,side,'sweep width',Math.abs(start.x-end.x).toFixed(3));
      assert.ok(Math.abs(start.x-end.x)>.28,kind+' wide weapon-hand sweep');
    }
    for(let i=0;i<=30;i++){
      visual.animate(i/60,0,0,1,0,0,undefined,{progress:i/30,direction});
      a.root.updateMatrixWorld(true);
      for(const b of mesh.skeleton.bones)assert.ok(b.quaternion.toArray().every(Number.isFinite));
    }
  }
  visual.dispose();
}
globalThis.fetch=native;
