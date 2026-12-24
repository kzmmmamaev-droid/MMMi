import assert from 'node:assert/strict';
import * as T from 'three';
import {CORPSE_LIFETIME,CorpseMotion} from '../src/game/corpseMotion';
import {locomotionCadence,targetCadence} from '../src/game/locomotionCadence';
import {creatureGait} from '../src/game/creatureGait';
import {quadrupedGait} from '../src/game/quadrupedGait';
import type {ArticulatedActor} from '../src/game/models';

const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group(),bar=new T.Group();
const mesh=new T.Mesh(new T.BoxGeometry(.4,1.8,.3),new T.MeshStandardMaterial());
mesh.position.y=.9;root.position.set(6,2,9);root.rotation.y=.72;root.scale.setScalar(1.3);
root.add(bodyGroup,bar);bodyGroup.add(mesh,dummy);
const actor:ArticulatedActor={root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[mesh],hpBarGroup:bar};
const corpse=new CorpseMotion(actor,2,1);
assert.equal(bar.visible,false);
assert.equal(corpse.advance(.58),false);
assert.ok(Math.abs(new T.Box3().setFromObject(root).min.y-2)<.00001);
assert.equal(root.scale.x,1.3);
const frozen=root.quaternion.clone(),pos=root.position.clone();
assert.equal(corpse.advance(19.99),false);
assert.ok(frozen.angleTo(root.quaternion)<1e-6&&pos.distanceTo(root.position)<1e-6);
assert.equal(corpse.advance(.02),true);
assert.equal(CORPSE_LIFETIME,20.58);
assert.equal(targetCadence(1),120);
assert.ok(targetCadence(2)<120&&targetCadence(.6)>120);
assert.equal(locomotionCadence(0,1.4).cycles,0);
assert.ok(Math.abs(locomotionCadence(1,1.4).stepsPerMinute-120)<.001);
for(const speed of [.1,.8,1.3,4,8,12]){
  for(const g of [creatureGait(speed),quadrupedGait(speed,1.2,'wolf'),quadrupedGait(speed,1.66,'bear'),locomotionCadence(speed,2.7)]){
    assert.ok(Math.abs(g.distance*g.cycles-speed)<1e-8);
  }
}
console.log('corpse: ground contact, full scale, stationary 20s; cadence: 120 target, adjusts by size and speed, preserves distance');
