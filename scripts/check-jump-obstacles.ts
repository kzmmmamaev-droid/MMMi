import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
function mock(walls:any[]=[],rocks:any[]=[]){
  return Object.assign(Object.create(DungeonEngine.prototype),{
  floor:0,forest:{height:()=>0,grade:()=>0,nearby:()=>rocks},wallBoxes:walls,barrels:[],obstacles:[],
  playerX:0,playerZ:0,playerYaw:Math.PI,cameraAzimuth:0,cameraMode:'third_person',
  moveInputX:0,moveInputY:0,joyInputX:0,joyInputY:0,attackSwingTimer:0,strikePending:false,swingDuration:.36,jumpTime:-1,
  heroActor:{root:new T.Group()},motion:{update(){}},cooldowns:{jump:0},pushHudSnapshot(){},spawnParticles(){},
  playerLight:{position:new T.Vector3()},keyLight:{position:new T.Vector3(),target:{position:new T.Vector3()}},
  getGroundY:()=>0,getMoveSpeed:()=>6.4,camPos:new T.Vector3(0,5,10),camLook:new T.Vector3()
  });
}
const fence=(top?:number)=>({minX:-4,maxX:4,minZ:-2.13,maxZ:-1.87,jumpTop:top});
function run(e:any,jump:boolean,frames=100){e.setJoystickVector(0,-1);if(jump)e.triggerJump();for(let i=0;i<frames;i++)e.updateHeroMovement(1/60,i/60);}
for(const top of [1.25,1.835]){
  const walking=mock([fence(top)]);run(walking,false);assert(walking.playerZ>-1.2);
  const jumping=mock([fence(top)]);run(jumping,true);assert(jumping.playerZ<-3.2,'jump over fence '+top+' actual z '+jumping.playerZ);
}
const wall=mock([fence()]);run(wall,true);assert(wall.playerZ>-1.2,'ordinary wall still blocks');
for(const [radius,top] of [[1.15,.61],[.48,.55],[.55,.91]]){
  const rock={x:0,z:-2.3,radius,jumpTop:top};
  const walk=mock([],[rock]);run(walk,false);assert(walk.playerZ>-2.3);
  const jump=mock([],[rock]);run(jump,true);assert(jump.playerZ<-3.6,'jump over rock/fire '+top+' actual z '+jump.playerZ);
}
const perch=mock([],[{x:0,z:-2.3,radius:.65,jumpTop:.6}]);
run(perch,true,22);perch.setJoystickVector(0,0);
for(let i=0;i<80;i++)perch.updateHeroMovement(1/60,i/60);
assert(Math.abs(perch.heroActor.root.position.y-.6)<.01,'land on obstacle');
perch.setJoystickVector(0,-1);for(let i=0;i<90;i++)perch.updateHeroMovement(1/60,i/60);
assert(Math.abs(perch.heroActor.root.position.y)<.01&&perch.playerZ<-4,'step down from rock');
console.log('Ground collisions, both fence heights, fires, rocks, landing on top, descent, and ordinary wall verified.');
