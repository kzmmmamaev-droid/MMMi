import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {templeCollisionBoxes,templeFoundationOutline} from '../src/game/templeCollision';
import {belfry,templeScale,templeHalfWidth,templeHalfDepth} from '../src/game/camp';
const glb=readFileSync(new URL('../public/assets/temple.glb',import.meta.url));
const scene=(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')).scene;
scene.updateMatrixWorld(true);
const bb=new T.Box3().setFromObject(scene),center=bb.getCenter(new T.Vector3());
const foundation=scene.getObjectByName('Rectangle003') as T.Mesh;
assert.ok(foundation?.isMesh);
const geo=foundation.geometry.clone().applyMatrix4(foundation.matrixWorld);
geo.translate(-center.x,-bb.min.y,-center.z);
const p=geo.attributes.position;
const outline=templeFoundationOutline;
for(const [x,z] of outline){
  let nearest=Infinity;
  for(let i=0;i<p.count;i++)nearest=Math.min(nearest,Math.hypot(p.getX(i)-x,p.getZ(i)-z));
  assert.ok(nearest<.002,'Collision outline no longer matches foundation: '+[x,z]);
}
const collides=(x:number,z:number,r=0)=>{
  const wx=belfry.x+x*templeScale,wz=belfry.z+z*templeScale;
  return templeCollisionBoxes.some(b=>Math.hypot(wx-T.MathUtils.clamp(wx,b.minX,b.maxX),wz-T.MathUtils.clamp(wz,b.minZ,b.maxZ))<=r);
};
for(const [x,z] of [[0,0],[3.3,-1],[-3.3,-1],[0,5.3],[0,-5.3]])assert.ok(collides(x,z),'wall should be solid');
for(const [x,z] of [[3.3,4],[-3.3,4],[3.3,-5],[-3.3,-5],[2.7,2],[-2.7,2]])assert.ok(!collides(x,z,.45),'invisible box in recessed approach');
function polyContains(x:number,z:number){
  let inside=false;
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const [xi,zi]=outline[i],[xj,zj]=outline[j];
    if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;
  }
  return inside;
}
let checked=0;
for(let z=-5.45;z<5.45;z+=.035)for(let x=-3.55;x<3.55;x+=.035){
  let distance=Infinity;
  for(let i=0;i<outline.length;i++){
    const [a,b]=outline[i],[c,d]=outline[(i+1)%outline.length],dx=c-a,dz=d-b;
    const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    distance=Math.min(distance,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  if(distance>.042){assert.equal(collides(x,z),polyContains(x,z),'footprint mismatch '+[x,z]);checked++;}
}
const area=templeCollisionBoxes.reduce((sum,b)=>sum+(b.maxX-b.minX)*(b.maxZ-b.minZ),0);
const previous=4*templeHalfWidth*templeHalfDepth;
assert.ok(area<previous*.8,'collision still blocks too much ground');
console.log('Foundation matches GLB; checked',checked,'points;',templeCollisionBoxes.length,'rectangles, old collision',previous.toFixed(1),'new',area.toFixed(1),'m². All recessed approaches pass.');
geo.dispose();
