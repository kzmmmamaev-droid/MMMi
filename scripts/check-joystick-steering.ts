import assert from 'node:assert/strict';
import {joystickSteering,JOYSTICK_TURN_RATE} from '../src/game/joystickSteering';
const epsilon=1e-8,close=(a:number,b:number)=>assert(Math.abs(a-b)<epsilon,`${a} != ${b}`);
const heading=Math.PI;
const right=joystickSteering(1,0,heading,.5);
assert(right.active);close(right.heading,heading-.5*JOYSTICK_TURN_RATE);close(right.x,0);close(right.z,0);
const left=joystickSteering(-1,0,heading,.5);
close(left.heading,heading+.5*JOYSTICK_TURN_RATE);close(left.x,0);close(left.z,0);
const drift=joystickSteering(1,.08,heading,.1);close(drift.x,0);close(drift.z,0);
const forward=joystickSteering(0,-1,right.heading,.1);
close(forward.heading,right.heading);close(forward.x,Math.sin(right.heading));close(forward.z,Math.cos(right.heading));
const back=joystickSteering(0,1,right.heading,.1);close(back.heading,right.heading);close(back.x,-forward.x);close(back.z,-forward.z);
const diagonal=joystickSteering(.707,-.707,heading,.1);
assert(diagonal.x>0&&diagonal.z<0);close(diagonal.x*Math.cos(diagonal.heading)-diagonal.z*Math.sin(diagonal.heading),0);
assert(!joystickSteering(.06,-.06,heading,.1).active);
let h=heading;for(let i=0;i<60;i++)h=joystickSteering(1,0,h,1/60).heading;
close(h,joystickSteering(1,0,heading,1).heading);
console.log('Joystick turns in place, follows new heading, reverses and steers diagonally without strafing.');
import {DungeonEngine} from '../src/game/DungeonEngine';
import * as T from 'three';
const proto=DungeonEngine.prototype as any;
const mock=()=>Object.assign(Object.create(proto),{
 playerX:0,playerZ:0,playerYaw:Math.PI,cameraAzimuth:0,cameraMode:'third_person',
 moveInputX:0,moveInputY:0,joyInputX:0,joyInputY:0,
 attackSwingTimer:0,strikePending:false,swingDuration:.36,jumpTime:-1,
 heroActor:{root:new T.Group()},motion:{update(){}},
 playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},
 getGroundY:()=>0,getMoveSpeed:()=>5,constrainToArena(){},
 moveActorSafely(p:any,x:number,z:number){p.x+=x;p.z+=z;},
 camPos:new T.Vector3(0,5,10),camLook:new T.Vector3()
});
const engine=mock();engine.setJoystickVector(1,0);engine.updateHeroMovement(.1,0);
close(engine.playerX,0);close(engine.playerZ,0);
close(engine.playerYaw,Math.PI-.28);close(engine.cameraAzimuth,-.28);
engine.setJoystickVector(0,-1);engine.updateHeroMovement(.1,.1);
close(engine.playerX,Math.sin(engine.playerYaw)*.5);close(engine.playerZ,Math.cos(engine.playerYaw)*.5);
engine.setJoystickVector(0,0);const pos=[engine.playerX,engine.playerZ];engine.updateHeroMovement(.1,.2);
assert.deepEqual([engine.playerX,engine.playerZ],pos);
const iso=mock();iso.cameraMode='isometric';iso.setJoystickVector(-1,0);iso.updateHeroMovement(.1,0);
close(iso.cameraAzimuth,0);close(iso.playerYaw,Math.PI+.28);
const attack=mock();attack.attackSwingTimer=.3;attack.setJoystickVector(1,-1);attack.updateHeroMovement(.1,0);
close(attack.playerYaw,Math.PI);close(attack.playerX,0);close(attack.playerZ,0);
const keyboard=mock();keyboard.setMoveVector(1,0);keyboard.updateHeroMovement(.1,0);
close(keyboard.playerX,.5);close(keyboard.playerZ,0);
console.log('Engine integration: in-place turning, camera, attack lock, release and untouched keyboard movement.');
