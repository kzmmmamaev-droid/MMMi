/** Run the real ally update loop headlessly, for all four summon types. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {companionLeash,findCompanionLanding} from '../src/game/companionFollow';
import {familiars,type Companion} from '../src/game/companions';

const proto=DungeonEngine.prototype as any;
const mock=()=>Object.assign(Object.create(proto),{
  floor:1,playerX:0,playerZ:0,playerYaw:0,levelGroup:new T.Group(),
  allies:[],enemies:[],barrels:[],obstacles:[],wallBoxes:[],
  camera:new T.PerspectiveCamera(),getArenaHalf:()=>200,getGroundY:()=>0,
  getMoveSpeed:()=>9,spawnParticles(){},applyDamageToEnemy(){throw Error('distant target attacked during recall');},
});
function ally(kind:Companion|undefined,id:number,x:number,z:number){
  const cfg=kind?familiars[kind]:{radius:.68,speed:5.6,reach:2.15,interval:.88};
  const joint=()=>new T.Group();
  return {id,kind,x,z,radius:cfg.radius,speed:cfg.speed,attackRange:cfg.reach,
    yaw:0,hp:37,maxHp:100,attackTimer:0,attackCooldown:cfg.interval,hitFlashTimer:0,
    walkPhase:0,orbitAngle:id*.95,dead:false,deathTimer:0,
    actor:{root:joint(),bodyGroup:joint(),leftLeg:joint(),rightLeg:joint(),leftArm:joint(),rightArm:joint(),hitMeshes:[]}};
}
const h=mock();
const kinds=[undefined,undefined,'bear','panther','spirit'] as (Companion|undefined)[];
h.allies=kinds.map((k,i)=>ally(k,i+1,36+i*3,0));
for(const a of h.allies)h.levelGroup.add(a.actor.root);
h.wallBoxes=[{minX:1,minZ:-4,maxX:4,maxZ:4}];
h.obstacles=[{x:-2.6,z:0,radius:1}];
h.enemies=[{x:36,z:0,radius:1,dead:false}];
h.updateAllies(.05,1);
for(const a of h.allies){
  assert.ok(Math.hypot(a.x,a.z)<=5.5+1e-6,'distant ally not recalled');
  assert.equal(a.hp,37,'recall restored HP');
  assert.ok(!h.isPointInsideWall(a.x,a.z,a.radius),'recalled into wall');
  assert.ok(h.hasLineOfSight(0,0,a.x,a.z));
  assert.ok(a.actor.root.position.distanceTo(new T.Vector3(a.x,0,a.z))<1e-6);
  for(const other of h.allies)if(a!==other)assert.ok(Math.hypot(a.x-other.x,a.z-other.z)>=a.radius+other.radius-1e-6,'overlapping landing');
}
console.log('All five allies recalled together, no collisions, unchanged HP.');

// A close skeleton that has been separated by a wall is recovered even
// before it reaches the hard distance limit.
const stuck=mock(),s=ally(undefined,1,7,0);
stuck.allies=[s];stuck.levelGroup.add(s.actor.root);
stuck.wallBoxes=[{minX:2,minZ:-20,maxX:5,maxZ:20}];
for(let step=0;step<40;step++)stuck.updateAllies(.05,step*.05);
assert.ok(s.x<2-s.radius,'stuck skeleton did not return across wall');
assert.ok(Math.hypot(s.x,s.z)<5.5);

// The owner's running speed can exceed the old skeleton/bear speeds.
for(const speed of [9,19.2,22.5,27]){
 const run=mock(),a=ally(undefined,3,-4,0);run.getArenaHalf=()=>1000;run.getMoveSpeed=()=>speed;run.allies=[a];run.levelGroup.add(a.actor.root);
 let recalled=0;
 const recall=run.recallAlly.bind(run);run.recallAlly=(ally:any)=>{recalled++;return recall(ally);};
 for(let f=0;f<250;f++){run.playerX+=speed*.05;run.updateAllies(.05,f*.05);assert.ok(Math.abs(run.playerX-a.x)<companionLeash.recallAt);}
 assert.ok(Math.abs(run.playerX-a.x)<companionLeash.returnAt);
 assert.equal(recalled,0,'unobstructed companion had to teleport at speed '+speed);
}
assert.equal(findCompanionLanding({x:0,z:0},0,()=>false),null);
console.log('Wall recovery and fast-running owner tests passed.');

// A small owner movement and a turn do not drag an ally along, then when
// the hero stops each idle timer starts a separate short wander.
const loose=mock(),pet=ally('bear',5,-3.1,0),guard=ally(undefined,2,2.7,0);
loose.allies=[pet,guard];loose.allies.forEach((v:any)=>loose.levelGroup.add(v.actor.root));
const before=[pet.x,pet.z,guard.x,guard.z];
for(let step=0;step<20;step++){loose.playerYaw+=.2;loose.playerX+=.035;loose.updateAllies(.05,step*.05);}
assert.deepEqual([pet.x,pet.z,guard.x,guard.z],before,'small owner movement or rotation dragged a companion');
let petWalk=0,guardWalk=0;
for(let step=0;step<240;step++){
  const p=[pet.x,pet.z],g=[guard.x,guard.z];
  loose.updateAllies(.05,1+step*.05);
  petWalk+=Math.hypot(pet.x-p[0],pet.z-p[1]);guardWalk+=Math.hypot(guard.x-g[0],guard.z-g[1]);
  assert.ok(Math.hypot(pet.x-loose.playerX,pet.z-loose.playerZ)<6.5);
  assert.ok(Math.hypot(guard.x-loose.playerX,guard.z-loose.playerZ)<6.5);
}
assert.ok(petWalk>.5&&guardWalk>.5,'companions did not wander independently');
assert.ok(pet.walkPhase!==guard.walkPhase,'companions moved in lockstep');
console.log('Loose follow, independent idle movement and no yaw lockstep passed.');
