import assert from 'node:assert/strict';
import * as T from 'three';
import {DungeonEngine} from '../src/game/DungeonEngine';
function setup(floor:number,mode:string){
  return Object.assign(Object.create(DungeonEngine.prototype),{
    floor,cameraMode:mode,cameraTilt:0,cameraAzimuth:0,cameraOrbit:0,
    cameraZoom:1,cameraZoomVisual:1,cameraFogBase:.01,
    playerX:0,playerZ:0,jumpTime:-1,camPos:new T.Vector3(),camLook:new T.Vector3(),
    camera:new T.PerspectiveCamera(),scene:new T.Scene(),shakeTimer:0,getGroundY:()=>0
  });
}
for(const floor of [0,1])for(const mode of ['third_person','isometric']){
  const e=setup(floor,mode);
  e.updateCamera(1);const original=e.camera.position.y;
  e.rotateCamera(0,-1000);e.updateCamera(1);
  assert.ok(e.camera.position.y<1.6&&e.camera.position.y>1.15);
  assert.ok(e.camera.position.y<original);
  assert.ok(Math.abs(e.camLook.z)<.001);
  e.getGroundY=(x:number,z:number)=>Math.hypot(x,z)>2?4:0;
  e.updateCamera(1);assert.ok(e.camera.position.y>=4.45);
  e.getGroundY=()=>0;e.rotateCamera(0,1000);e.updateCamera(1);
  assert.ok(e.camera.position.y>original);
}
console.log('Verified near-horizontal orbit, both modes, ground clearance, and upward rotation.');
