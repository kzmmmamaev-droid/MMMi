import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {advanceMelee,MELEE_CONTACT,spiderBitePose} from '../src/game/heroCombatPose';
import {mountMonsterAvatar} from '../src/game/monsterAvatar';
import type {ArticulatedActor} from '../src/game/models';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const native=globalThis.fetch;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/'))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
for(const dt of [.01,.05,.19]){
  const clock={duration:.36,elapsed:0,direction:1 as const};
  let hits=0,travel=0;
  while(clock.elapsed<clock.duration){
    const before=spiderBitePose(clock.elapsed/clock.duration).travel;
    if(advanceMelee(clock,dt))hits++;
    const step=spiderBitePose(clock.elapsed/clock.duration).travel-before;
    assert.ok(step>=0);travel+=step;
  }
  assert.equal(hits,1);assert.ok(Math.abs(travel-1)<1e-8);
}
const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();
root.add(bodyGroup);bodyGroup.add(dummy);
const a:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
const visual=mountMonsterAvatar(a,'spider');assert.equal(await visual.ready,true);
const skin=a.hitMeshes.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh;
const head=skin.skeleton.bones.find(b=>b.name==='Head')!;
const upper=skin.skeleton.bones.find(b=>b.name==='Leg0Upper')!;
const pose=(p:number)=>{
  visual.animate(0,0,0,1,0,0,undefined,{progress:p,direction:1});
  root.updateMatrixWorld(true);
  for(const bone of skin.skeleton.bones)assert.ok(bone.quaternion.toArray().every(Number.isFinite));
  return {head:head.getWorldPosition(new T.Vector3()),headQ:head.quaternion.clone(),legQ:upper.quaternion.clone()};
};
const rest=pose(0),spring=pose(.32),bite=pose(MELEE_CONTACT),end=pose(1);
assert.ok(spring.head.y-rest.head.y>.07,'spider lifts off');
assert.ok(bite.headQ.angleTo(rest.headQ)>.15,'head moves into bite');
assert.ok(spring.legQ.angleTo(rest.legQ)>.15,'front leg reaches');
assert.ok(end.headQ.clone().normalize().angleTo(rest.headQ.clone().normalize())<.001,'returns to idle');
for(let i=0;i<60;i++)pose(i/59);
visual.dispose();
console.log('Spider pounce, synchronized single contact, front-leg reach and recovery verified.');
