import assert from 'node:assert/strict';
import * as T from 'three';
import {crownProfile,roundRockCrown} from '../src/game/rockProfile';
assert.equal(crownProfile(0).y,0);assert.equal(crownProfile(1).y,1);
assert(crownProfile(1).y-crownProfile(.85).y<.045,'the highest tips are strongly compressed');
for(let i=0;i<100;i++){assert(crownProfile(i/100).y<crownProfile((i+1)/100).y);assert(crownProfile(i/100).derivative>0);}
const geo=new T.BoxGeometry(1,1,1,6,6,6).translate(0,.5,0);
const before=geo.attributes.position.clone(),uv=geo.attributes.uv.clone();roundRockCrown(geo);
assert.equal(geo.boundingBox!.min.y,0);assert.equal(geo.boundingBox!.max.y,1);
for(let i=0;i<before.count;i++){
  assert.equal(geo.attributes.position.getX(i),before.getX(i));assert.equal(geo.attributes.position.getZ(i),before.getZ(i));
  assert.equal(geo.attributes.uv.getX(i),uv.getX(i));assert.equal(geo.attributes.uv.getY(i),uv.getY(i));
  const n=geo.attributes.normal;assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);
}
geo.dispose();
console.log('Rounded crown: compressed sharp tips, original footprint, UVs and unit normals retained.');
