import assert from 'node:assert/strict';
import { MagicVfx, makeMagicMasks } from '../src/game/magicVfx';

const texture=makeMagicMasks(64);
const pixels=texture.image.data as Uint8Array;
for(let i=0;i<64;i++)for(let channel=0;channel<4;channel++){
  for(const [x,y] of [[i,0],[i,63],[0,i],[63,i]])assert.equal(pixels[(y*64+x)*4+channel],0);
}
assert.ok(pixels[(32*64+32)*4]>180);
texture.dispose();

const fx=new MagicVfx();
assert.equal(fx.root.material.depthWrite,false);
assert.equal(fx.root.material.transparent,true);
const a={x:0,y:1,z:0}, b={x:3,y:1,z:0};
const carry=fx.trail(a,b,25,0,0xff8844,0,true);
assert.ok(carry>=0&&carry<.21);
fx.bolt(b,25,0,0xff8844,.1,true);
fx.update(.016);
assert.ok(fx.root.geometry.instanceCount>=18);
const bodyCount=fx.root.geometry.instanceCount;
fx.beginFrame();fx.update(.03);
assert.ok(fx.root.geometry.instanceCount<bodyCount);
fx.update(1);
assert.equal(fx.root.geometry.instanceCount,0);
for(let i=0;i<100;i++)fx.burst(0,1,0,0x2dd4bf,60,4);
for(let i=0;i<200;i++)fx.bolt(b,20,0,0xc084fc,.2,true);
fx.update(.01);
assert.equal(fx.root.geometry.instanceCount,2080);
fx.reset();assert.equal(fx.root.visible,false);assert.equal(fx.root.geometry.instanceCount,0);
fx.dispose();
console.log('Verified transparent texture borders, distance-based trail, expiry, instance cap and reset.');
