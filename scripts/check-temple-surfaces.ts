/** Check actual imported cathedral materials and dungeon UV scale. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {textureTemple} from '../src/game/temple';
import {dungeonFloorTileMeters} from '../src/game/textures';

const glb=readFileSync(new URL('../public/assets/temple.glb',import.meta.url));
const scene=(await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'')).scene;
const temple=textureTemple(scene);
const meshes=temple.root.children.filter(o=>o instanceof T.Mesh) as T.Mesh[];
const tower=meshes.find(o=>o.name==='Box001')!;
assert.ok(tower);
const materials=tower.material as T.MeshStandardMaterial[];
const [stone,roof,bell,wood]=materials;
assert.ok(stone.map instanceof T.DataTexture&&stone.bumpMap instanceof T.DataTexture);
assert.ok(roof.map instanceof T.DataTexture);
assert.equal(stone.map.image.width,1024);assert.equal(roof.map.image.width,1024);
assert.ok(stone.map.generateMipmaps&&roof.map!.generateMipmaps);
let numPosts=0,stoneTriangles=0;
for(const mesh of meshes){
  const pos=mesh.geometry.getAttribute('position'),uv=mesh.geometry.getAttribute('uv');
  for(const g of mesh.geometry.groups){
    if(g.materialIndex===0)stoneTriangles+=g.count/3;
    if(g.materialIndex!==3)continue;
    assert.equal(mesh.name,'Box001');numPosts+=g.count/3;
    for(let i=g.start;i<g.start+g.count;i++){
      assert.ok(pos.getY(i)>9.25&&pos.getY(i)<10.75);
    }
  }
  assert.ok(Array.from(uv.array).every(Number.isFinite));
  assert.ok(mesh.geometry.getAttribute('color'));
  assert.ok((mesh.material as T.Material[]).every(m=>!m.transparent&&m.opacity===1&&m.onBeforeCompile===T.Material.prototype.onBeforeCompile),'cathedral materials must use standard opaque WebGL shaders');
  assert.equal(mesh.geometry.groups.reduce((n,g)=>n+g.count,0),pos.count,'ungrouped temple faces');
  assert.ok(mesh.geometry.groups.every(g=>g.materialIndex!<4));
}
assert.equal(numPosts,24,'all open belfry support faces should be timber');
assert.ok(stoneTriangles>60);
const pixels=stone.map.image.data as Uint8Array;
let mean=0,lo=255,hi=0;
for(let i=0;i<pixels.length;i+=4){const c=(pixels[i]+pixels[i+1]+pixels[i+2])/3;mean+=c;lo=Math.min(lo,c);hi=Math.max(hi,c);}
mean/=pixels.length/4;
assert.ok(mean>42&&mean<90&&hi-lo>33,'sandstone not charcoal or lacks detail');
assert.ok(wood.map instanceof T.DataTexture&&wood.bumpMap instanceof T.DataTexture);
assert.ok(bell.metalness>.5);
for(let f=1;f<=13;f++){
  const m=dungeonFloorTileMeters(f);
  assert.ok(m>=2&&m<=3.3,'oversized floor texture '+f);
}
console.log('Stone atlas',stone.map.image.width,'mean',mean.toFixed(1),'range',lo.toFixed(1),hi.toFixed(1),'wood faces',numPosts,'floor repeats',Array.from({length:13},(_,i)=>dungeonFloorTileMeters(i+1)));
temple.dispose();
