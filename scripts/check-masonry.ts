import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {bakeMasonry,createMasonrySurface,DUNGEON_MASONRY_THEMES,masonryCrop,dungeonMasonryTheme,writeMasonry} from '../src/game/masonryTextures';
import * as T from 'three';
const n=64,source=new Uint8Array(n*n*4);
for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=(y*n+x)*4;source.set([(x*7+y*13)%256,(x*3+y*17)%256,(x*5+y)%256,255],i);
}
const baked=bakeMasonry(source,n);
for(const channel of [baked.color,baked.bump,baked.roughness]){
  for(let i=0;i<n;i++)for(let c=0;c<4;c++){
    assert.equal(channel[(i*n)*4+c],channel[(i*n+n-1)*4+c]);
    assert.equal(channel[i*4+c],channel[((n-1)*n+i)*4+c]);
  }
}
for(let y=8;y<n-8;y++)for(let x=8;x<n-8;x++){
  const i=(y*n+x)*4;assert.deepEqual(baked.color.slice(i,i+4),source.slice(i,i+4),'stone detail lost');
}
for(const [wall,floor,meters] of DUNGEON_MASONRY_THEMES){
  assert.ok(meters>=2&&meters<=2.5);
  for(const id of [wall,floor]){
    const [x,y,w,h]=masonryCrop(id).rect;assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1);
  }
}
assert.equal(new Set(DUNGEON_MASONRY_THEMES.slice(0,10).map(t=>t[0])).size,10);
assert.equal(new Set(DUNGEON_MASONRY_THEMES.slice(0,10).map(t=>t[1])).size,10);
assert.equal(dungeonMasonryTheme(11)[0],'fieldstone');
assert.ok(existsSync('public/assets/aistudio/6c0f5f32-1dde-4f7c-bda5-1d71e31b4da7_380e4e99.jpg'));
assert.ok(existsSync('public/assets/aistudio/0550f29f-37dc-4ed1-89ab-958bd73647ca_b1c5abcb.jpg'));
const photo=createMasonrySurface('darkAshlar');
writeMasonry(photo.map,baked,'color');writeMasonry(photo.bumpMap,baked,'bump');
assert.ok(photo.map instanceof T.DataTexture&&photo.map.flipY&&photo.map.generateMipmaps);
assert.equal(photo.map.colorSpace,T.SRGBColorSpace);assert.equal(photo.bumpMap.colorSpace,T.NoColorSpace);
assert.equal(photo.map.image.width,n);assert.equal(photo.map.image.data,baked.color);
photo.dispose();
console.log('Photo atlas assignments, continuous boundaries, preserved interiors, aligned color/bump maps, and mipmaps verified.');
