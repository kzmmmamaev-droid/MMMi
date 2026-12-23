import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {advanceJump,jumpPose,JUMP_DURATION,JUMP_HEIGHT,JUMP_TAKEOFF,JUMP_FLIGHT} from '../src/game/heroJump';
import {HeroAvatarPose,heroScaleForModel} from '../src/game/heroAvatar';
import {combinedMovement,mouseTransition} from '../src/game/mouseMovement';
import {HERO_CLASSES,type HeroClassId} from '../src/game/types';

const buttons=(prev:number,next:number,press=false)=>mouseTransition(prev,next,press);
assert.deepEqual(buttons(0,2,true),{buttons:2,run:false,orbit:true,startAttack:false,stopAttack:false});
assert.deepEqual(buttons(2,3,true),{buttons:3,run:true,orbit:true,startAttack:false,stopAttack:true});
assert.ok(buttons(3,2).orbit&&!buttons(3,2).run);
assert.ok(!buttons(3,1).orbit&&!buttons(3,1).startAttack&&!buttons(3,1).run);
assert.ok(buttons(0,1,true).startAttack);
assert.ok(buttons(1,3,true).stopAttack&&!buttons(1,3,true).startAttack);
assert.ok(buttons(1,0).stopAttack);
const keys=new Set(['KeyA','KeyS']),joy={x:0,y:0};
assert.deepEqual(combinedMovement(keys,joy,3),{x:-1,y:-1});
assert.deepEqual(combinedMovement(new Set(),joy,2),{x:0,y:0});
assert.deepEqual(combinedMovement(keys,joy,0),{x:-1,y:1});
assert.deepEqual(combinedMovement(new Set(),{x:.4,y:.6},0),{x:.4,y:.6});
assert.equal(jumpPose(JUMP_TAKEOFF+JUMP_FLIGHT/2).height,JUMP_HEIGHT);
assert.equal(advanceJump(JUMP_DURATION-.01,.02),-1);
const mock=(moving:boolean,wall=false)=>Object.assign(Object.create(DungeonEngine.prototype),{
 heroClass:'warrior',isDead:false,isPaused:false,jumpTime:-1,invulnTimer:0,cooldowns:{jump:0},
 attackSwingTimer:0,strikePending:false,attackCooldown:0,attackHeld:false,cursorAimActive:false,swingDuration:.36,
 moveInputX:0,moveInputY:moving?-1:0,playerX:0,playerZ:0,playerYaw:Math.PI,
 heroActor:{root:new T.Group()},playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},
 getGroundY:(_x:number,z:number)=>Math.sin(z)*.12,getMoveSpeed:()=>6.4,
 movementInWorld:(x:number,z:number)=>({x,z}),constrainToArena:(p:{x:number,z:number})=>{if(wall)p.z=Math.max(-1,p.z);},motion:{update(){}},spawnParticles(){},pushHudSnapshot(){}
});
for(const dt of [1/120,1/30,.05]){
 for(const moving of [false,true])for(const wall of [false,true]){
  const engine=mock(moving,wall);
  engine.triggerJump();assert.equal(engine.jumpTime,0);
  engine.triggerJump();assert.equal(engine.jumpTime,0);
  let max=0,distance=0;
  for(let n=0;n<Math.ceil((JUMP_DURATION+.1)/dt);n++){
   const prev=engine.playerZ;
   engine.updateHeroMovement(dt,n*dt);
   const p=engine.heroActor.root.position;
   max=Math.max(max,p.y-engine.getGroundY(p.x,p.z));
   distance+=Math.abs(p.z-prev);
   assert.ok(Math.abs(p.z-prev)<=6.4*dt+.0001,'jump added a horizontal burst');
   if(wall)assert.ok(p.z>=-1,'jump crossed a wall');
  }
  assert.ok(max>.76&&max<=JUMP_HEIGHT+.0001);
  assert.equal(engine.jumpTime,-1);
  assert.ok(Math.abs(engine.heroActor.root.position.y-engine.getGroundY(engine.playerX,engine.playerZ))<1e-8);
  assert.ok(moving?distance>.9:distance===0);
  engine.triggerJump();assert.equal(engine.jumpTime,-1,'cooldown bypassed');
 }
}
const blocked=mock(false);blocked.attackSwingTimer=.1;blocked.triggerJump();assert.equal(blocked.jumpTime,-1);
blocked.attackSwingTimer=0;blocked.isPaused=true;blocked.triggerJump();assert.equal(blocked.jumpTime,-1);
console.log('Mouse chords, releases, key/joystick movement, jump arc, collision, cooldown and stationary/moving jumps passed.');

// Sample the actual skin of all four hero models through the whole jump,
// including take-off / landing instead of checking only the root height.
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
for(const kind of Object.keys(HERO_CLASSES) as HeroClassId[]){
 const raw=gunzipSync(Buffer.concat([0,1,2].map(i=>readFileSync(new URL('../public/assets/heroes/'+kind+'-'+i+'.bin',import.meta.url)))));
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(raw).buffer,'');
 const root=new T.Group();root.add(scene);root.scale.setScalar(heroScaleForModel(scene));
 const pose=new HeroAvatarPose(scene,kind);
 let skin:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)skin=o;});assert.ok(skin);
 for(const moving of [false,true]){
  const dt=1/120,speed=moving?HERO_CLASSES[kind].baseSpeed:0,vertex=new T.Vector3();
  for(let i=0;i<80;i++)pose.update(dt,i*dt,0,speed*dt,0,1,1,false);
  let least=Infinity,apex=0,flex=0,previous:number|undefined,hipJump=0;
  for(let i=0;i<Math.ceil((JUMP_DURATION+.17)/dt);i++){
   const j=jumpPose(i*dt);
   root.position.y=j.height;root.updateMatrixWorld(true);
   pose.update(dt,i*dt,0,speed*dt,0,1,1,false,0,j);
   root.updateMatrixWorld(true);skin.skeleton.update();
   let lowest=Infinity;
   for(let v=0;v<skin.geometry.getAttribute('position').count;v+=3){
    skin.getVertexPosition(v,vertex).applyMatrix4(skin.matrixWorld);
    assert.ok(vertex.toArray().every(Number.isFinite));
    lowest=Math.min(lowest,vertex.y);
   }
   least=Math.min(least,lowest);
   if(j.height>.76)apex=Math.max(apex,lowest);
   const p=pose.bone('Hips').getWorldPosition(new T.Vector3()).y;
   if(previous!==undefined)hipJump=Math.max(hipJump,Math.abs(p-previous));previous=p;
   const hip=pose.bone('ThighR').getWorldPosition(new T.Vector3()),knee=pose.bone('ShinR').getWorldPosition(new T.Vector3()),foot=pose.bone('FootR').getWorldPosition(new T.Vector3());
   if(j.tuck>.9)flex=Math.max(flex,Math.PI-hip.sub(knee).angleTo(foot.sub(knee)));
  }
  console.log(kind,moving?'running jump':'standing jump','lowest sole',least.toFixed(3),'apex sole',apex.toFixed(3),'knee flex',T.MathUtils.radToDeg(flex).toFixed(1),'hip delta',hipJump.toFixed(3));
  assert.ok(least>-.13,kind+' feet clip into ground');
  assert.ok(apex>.72,kind+' no visible airborne foot clearance');
  assert.ok(flex>.45,kind+' knees stay stiff in the air');
  assert.ok(hipJump<.12,kind+' jump pose snaps');
 }
}
