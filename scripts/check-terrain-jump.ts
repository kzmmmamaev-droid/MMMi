import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
import {JUMP_HEIGHT,JUMP_FLIGHT,stepFlight,JUMP_VELOCITY} from '../src/game/heroJump';
import {slopeTravelBlocked} from '../src/game/terrainSlopes';
const mock=(height:(x:number,z:number)=>number,grade:(x:number,z:number)=>number)=>Object.assign(Object.create(DungeonEngine.prototype),{
 floor:0,forest:{height,grade},playerX:0,playerZ:0,playerYaw:Math.PI,cameraAzimuth:0,cameraMode:'third_person',
 moveInputX:0,moveInputY:0,joyInputX:0,joyInputY:0,attackSwingTimer:0,strikePending:false,swingDuration:.36,jumpTime:-1,
 heroActor:{root:new T.Group()},motion:{update(){}},cooldowns:{jump:0},pushHudSnapshot(){},spawnParticles(){},
 playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},
 getGroundY:height,getMoveSpeed:()=>5,constrainToArena(){return false;},camPos:new T.Vector3(0,5,10),camLook:new T.Vector3()
});
assert(JUMP_HEIGHT>.78*1.5&&JUMP_HEIGHT<.78*2);
assert(Math.abs(stepFlight({y:0,v:JUMP_VELOCITY},JUMP_FLIGHT/2).y-JUMP_HEIGHT)<1e-8);
const flat=mock(()=>0,()=>0);flat.setJoystickVector(0,-1);flat.triggerJump();
let max=0;for(let i=0;i<60;i++){flat.updateHeroMovement(1/60,i/60);max=Math.max(max,flat.heroActor.root.position.y);}
assert(max>1.3&&flat.playerZ<-4.9);assert.equal(flat.airFlight,null);
const descent=mock((x,z)=>z<-.5?-6:0,()=>3);
descent.setJoystickVector(0,-1);descent.triggerJump();let duration=0;
for(let i=0;i<180;i++){descent.updateHeroMovement(1/60,i/60);if(descent.airFlight)duration+=1/60;}
assert(duration>JUMP_FLIGHT&&descent.playerZ<-14);assert.equal(descent.heroActor.root.position.y,-6);
const rise=(x:number,z:number)=>Math.min(1.05,Math.max(0,-z-.55)*1.6);
const uphill=mock(rise,()=>1.6);uphill.setJoystickVector(0,-1);uphill.triggerJump();
for(let i=0;i<80;i++)uphill.updateHeroMovement(1/60,i/60);
assert(uphill.playerZ<-2&&Math.abs(uphill.heroActor.root.position.y-1.05)<.01,'can land on uphill shelf');
assert(!slopeTravelBlocked(()=>Math.tan(50*Math.PI/180),0,0,1,0,.72,x=>x*Math.tan(50*Math.PI/180)));
console.log('Joystick + jump, 1.365m apex, uphill landing, 6m drop, and 50° walking verified.');
