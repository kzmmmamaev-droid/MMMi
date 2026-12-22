/** Deterministic geometry, village access and all weapon proportions checks. */
import * as T from 'three';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {houseSites,housePoint,houseYard,makeHouseKit} from '../src/game/houses';
import {buildCemetery,graves,graveyardGateWidth} from '../src/game/cemetery';
import {villageRoads,bellPath,branch,belfry,templeHalfWidth,templeHalfDepth,graveyard,village,villageRadius,storySites,residents} from '../src/game/camp';
import {forestSpawnAllowed,forestSheltered} from '../src/game/forestEncounters';
import {forestTerrain,templeHill} from '../src/game/woodland';
import {templeHillHeight,templeEntrance} from '../src/game/camp';
import {weaponLimits,weaponDimensions,sizeHeldParts} from '../src/game/weaponProportions';
import {buildEquippedWeaponGroup} from '../src/game/equipmentVisuals';
import {createStarterWeapon} from '../src/game/loot';
import type {ItemIconId} from '../src/game/types';
import type {DungeonTextureSet} from '../src/game/textures';

type Rect={x:number,z:number,w:number,d:number,id?:number,kind?:string};
function transform(s:typeof houseSites[number],x:number,z:number,w:number,d:number){
  const p=housePoint(s,x,z);if((s.turn??0)%2)[w,d]=[d,w];return {...p,w,d};
}
function overlaps(a:Rect,b:Rect,gap=0){return Math.abs(a.x-b.x)<(a.w+b.w)/2+gap&&Math.abs(a.z-b.z)<(a.d+b.d)/2+gap;}
const footprints:Rect[]=houseSites.flatMap((s,id)=>{
  const result=[{id,kind:'house',...transform(s,s.x,s.z,s.w+1,s.d+1)}];
  const y=houseYard(s);if(y)result.push({id,kind:'yard',...transform(s,y.x,y.z,y.w,y.d)});
  return result;
});
assert.ok(houseSites.length>=29);
assert.ok(new Set(houseSites.map(s=>s.style)).size>=6);
assert.equal(houseSites.filter(s=>s.open).length,3);
const church:Rect={...belfry,w:templeHalfWidth*2,d:templeHalfDepth*2};
const cemetery:Rect={x:graveyard.x,z:graveyard.z,w:graveyard.halfWidth*2,d:graveyard.halfDepth*2};
for(const [i,a] of footprints.entries()){
  assert.ok(!overlaps(a,church,.2)&&!overlaps(a,cemetery,.2),'house intersects holy grounds '+JSON.stringify(a));
  for(const b of footprints.slice(i+1))if(a.id!==b.id)assert.ok(!overlaps(a,b,.12),'overlap '+JSON.stringify([a,b]));
  for(const dx of [-1,1])for(const dz of [-1,1]){
    assert.ok(Math.hypot(a.x+dx*a.w/2-village.x,a.z+dz*a.d/2-village.z)<villageRadius+1,'plot beyond clearing');
  }
  for(const [roadIndex,road] of [...villageRoads,bellPath,branch].entries()){
    // The short approach to the diary's original doorway intentionally ends inside its foundation.
    if(a.id===0&&roadIndex===3)continue;
    for(let j=1;j<road.length;j++)for(let k=0;k<=20;k++){
      const t=k/20,x=T.MathUtils.lerp(road[j-1][0],road[j][0],t),z=T.MathUtils.lerp(road[j-1][1],road[j][1],t);
      assert.ok(Math.abs(a.x-x)>=a.w/2||Math.abs(a.z-z)>=a.d/2,'lane blocked '+a.id+' '+roadIndex);
    }
  }
}
// The raised temple is fully supported by the same rendered terrain mesh,
 // every building plot remains flat, and the approach only climbs a gentle slope.
const terrain=forestTerrain();
assert.ok(Math.abs(terrain.height(belfry.x,belfry.z)-templeHillHeight)<.001);
for(const dx of [-templeHalfWidth,0,templeHalfWidth])for(const dz of [-templeHalfDepth,0,templeHalfDepth]){
  assert.ok(Math.abs(terrain.height(belfry.x+dx,belfry.z+dz)-templeHillHeight)<.005,'temple foundation unsupported');
}
for(const a of footprints){
  assert.ok(!overlaps(a,church,7),'house too near temple '+a.id);
  for(const dx of [-a.w/2,0,a.w/2])for(const dz of [-a.d/2,0,a.d/2]){
    assert.ok(terrain.height(a.x+dx,a.z+dz)<.03,'house/yard on hill '+a.id);
  }
}
assert.ok(Math.abs(terrain.height(templeEntrance.x,templeEntrance.z)-templeHillHeight)<.02);
let maxGrade=0;
for(let d=0;d<32;d+=.25)maxGrade=Math.max(maxGrade,Math.abs(terrain.height(belfry.x,belfry.z+d+.25)-terrain.height(belfry.x,belfry.z+d))/.25);
assert.ok(maxGrade<.36,'hill approach too steep '+maxGrade);
assert.ok(templeHill(graveyard.x,graveyard.z+graveyard.halfDepth)===0);
terrain.geometry.dispose();
console.log('Temple hill',templeHillHeight,'m; approach max grade',maxGrade.toFixed(2));
assert.ok(graves.length>=25&&new Set(graves.map(g=>g.style)).size>=6);
for(const g of graves)assert.ok(!forestSpawnAllowed(g.x,g.z)&&forestSheltered(g.x,g.z));

// Headless CanvasTexture stand-ins (the CPU geometry and texture arrays are
// still built by the production kit; no browser decoding is needed here).
const grad={addColorStop(){}};
(globalThis as any).document={createElement(){const c={width:0,height:0,getContext(){return {
  canvas:c,createImageData(w:number,h:number){return {data:new Uint8ClampedArray(w*h*4)};},
  putImageData(){},createRadialGradient(){return grad;},fillRect(){},beginPath(){},arc(){},fill(){},
};}};return c;}};
(globalThis as any).Image=class {set src(_:string){}};
const root=new T.Group(),barriers:Rect[]=[];
const wall=(x:number,z:number,w:number,d:number)=>barriers.push({x,z,w,d});
const houses=makeHouseKit(root,wall,()=>{},()=>{});
const grave=buildCemetery(root,()=>0,wall,()=>{},()=>{});
assert.ok(!barriers.some(b=>Math.abs(b.x-graveyard.x)<b.w/2+.5&&Math.abs(b.z-(graveyard.z+graveyard.halfDepth))<b.d/2+.5),'gate not traversable');
assert.ok(graveyardGateWidth>3);
for(const site of [...storySites,...residents])assert.ok(!barriers.some(b=>Math.abs(b.x-site.x)<b.w/2&&Math.abs(b.z-site.z)<b.d/2),'quest/NPC blocked '+JSON.stringify(site));
// Each site uses the matching artist atlas, including the three intact quest
// entrances. The L-cottages have a genuine navigable recess at the front.
for(const [i,s] of houseSites.entries()){
  const group=root.children[i];
  const refs=group.children.filter(o=>o instanceof T.Mesh&&((o.material as T.MeshStandardMaterial).map?.name===`house-concept/${s.style}`));
  assert.ok(refs.length>0,'missing reference facade '+i);
  assert.ok(existsSync(new URL(`../public/assets/house-concepts/${s.style}.webp`,import.meta.url)));
  for(const o of refs as T.Mesh[]){
    const uv=o.geometry.getAttribute('uv');
    for(let n=0;n<uv.count;n++)assert.ok(uv.getX(n)>=0&&uv.getX(n)<=1&&uv.getY(n)>=0&&uv.getY(n)<=1,'atlas UV outside image');
  }
  const blocked=(x:number,z:number)=>{
    const p=housePoint(s,x,z);
    return barriers.some(b=>Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2);
  };
  if(s.open){
    assert.ok(!blocked(s.x,s.z+s.d/2),'quest doorway blocked '+i);
    assert.ok(!blocked(s.x,s.z),'quest interior blocked '+i);
  }
  if(s.style==='hall'&&!s.open){
    const d=Math.min(s.d,s.w*.64);
    assert.ok(!blocked(s.x-s.w*.25,s.z+d*.40),'L-shaped recess blocked '+i);
    assert.ok(blocked(s.x+s.w*.3,s.z+d*.40),'L-shaped wing not solid '+i);
  }
}
// The three enterable homes must expose the artist facade from every
// exterior direction, NOT a coplanar plaster/stone interior surface.
root.updateMatrixWorld(true);
for(const [i,s] of houseSites.entries())if(s.open){
  const g=root.children[i];
  const atlas=`house-concept/${s.style}`;
  for(const [side,x,z,dx,dz] of [
    ['front',s.x-2.85,s.z+s.d/2+1,0,-1],
    ['back',s.x,s.z-s.d/2-1,0,1],
    ['left',s.x-s.w/2-1,s.z,-1,0],
    ['right',s.x+s.w/2+1,s.z,1,0],
  ] as const){
    const dir=new T.Vector3(side==='left'?1:side==='right'?-1:dx,0,dz);
    const ray=new T.Raycaster(new T.Vector3(x,1.35,z),dir,0,2);
    const hits=ray.intersectObjects(g.children.filter(o=>o instanceof T.Mesh),false);
    assert.ok(hits.length,`no ${side} wall ${s.style}`);
    const first=hits[0].object as T.Mesh;
    assert.equal((first.material as T.MeshStandardMaterial).map?.name,atlas,`wrong outer wall ${s.style}/${side}`);
    assert.ok(hits.every(hit=>(hit.object as T.Mesh).material===first.material||Math.abs(hit.distance-hits[0].distance)>.02),`coplanar wall ${s.style}/${side}`);
  }
}
console.log('All 12 exterior walls of the three enterable homes use their reference atlas.');
let vertices=0,meshes=0;
root.traverse(o=>{
  if(!(o instanceof T.Mesh))return;
  meshes++;const p=o.geometry.getAttribute('position');vertices+=p.count;
  for(const attr of ['position','normal','uv','color']){
    const a=o.geometry.getAttribute(attr);assert.ok(a,attr+' missing');assert.ok(Array.from(a.array).every(Number.isFinite));
  }
});
assert.ok(meshes>100&&vertices>30000&&meshes<900,'village batch count '+meshes);
console.log('Ravenwood',houseSites.length,'homes,',graves.length,'graves,',footprints.filter(a=>a.kind==='yard').length,'large yards,',meshes,'batched meshes,',vertices,'vertices');
houses.dispose();grave.dispose();

// Run actual factory for every weapon icon, including all decorative geometry.
const tex=new T.DataTexture(new Uint8Array([200,200,200,255]),1,1);
const dummy=new Proxy({}, {get(){return tex;}}) as DungeonTextureSet;
for(const [id,max] of Object.entries(weaponLimits)){
  const item={...createStarterWeapon('warrior'),iconId:id as ItemIconId};
  const {group}=buildEquippedWeaponGroup(item,'warrior',dummy);
  const c=new T.Vector3().fromArray(group.userData.gripCenter),axis=new T.Vector3().fromArray(group.userData.gripAxis);
  const dims=weaponDimensions(group,axis,c),scale=group.scale.x;
  assert.ok(scale>0.22&&scale<=1,id+' excessively shrunken '+scale);
  assert.ok(dims.length*scale<=max![0]+1e-6&&dims.width*scale<=max![1]+1e-6,id+' out of proportion');
  const actualGrip=c.clone().multiplyScalar(scale).add(group.position);
  assert.ok(actualGrip.distanceTo(c)<1e-6,id+' grip slipped');
  console.log(id, (dims.length*scale).toFixed(2)+'m', (dims.width*scale).toFixed(2)+'m','scale',scale.toFixed(2));
}
const pivot=new T.Group();pivot.position.set(.5,.7,.9);pivot.add(new T.Mesh(new T.BoxGeometry(.4,.4,3)));
sizeHeldParts(pivot,[1.5,.4]);assert.deepEqual(pivot.position.toArray(),[.5,.7,.9]);
console.log('All weapon sizes constrained without changing wrist anchors.');
