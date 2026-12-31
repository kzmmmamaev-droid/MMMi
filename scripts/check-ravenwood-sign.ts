import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {settlementAssets} from '../src/game/settlementAssets';
import {signLetteringGeometry,RAVENWOOD_SIGN} from '../src/game/ravenwoodSign';
const b=gunzipSync(Buffer.concat(Array.from({length:settlementAssets.sign},(_,i)=>readFileSync('public/assets/settlement-v1/sign-'+i+'.bin'))));
const n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),bin=b.subarray(28+n);
const read=(k:number,Type:any)=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView];return new Type(Uint8Array.from(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)).buffer)};
const geo=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(read(0,Float32Array),3)).setAttribute('normal',new T.BufferAttribute(read(1,Float32Array),3)).setIndex(new T.BufferAttribute(read(3,Uint16Array),1));
geo.computeBoundingBox();const bounds=geo.boundingBox!,center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3());
geo.translate(-center.x,-bounds.min.y,-center.z);geo.scale(1/size.x,1/size.y,1/size.z);
const letters=signLetteringGeometry(geo),p=letters.attributes.position,uv=letters.attributes.uv;
assert(p.count>100);assert(p.count===uv.count);assert.equal(RAVENWOOD_SIGN.title,'Ravenwood');
let covered=0;
for(let a=1;a<10;a++)for(let b=1;b<10;b++){
 const x=a/10,y=b/10;
 for(let i=0;i<uv.count;i+=3){
  const u=new T.Vector2(uv.getX(i),uv.getY(i)),v=new T.Vector2(uv.getX(i+1),uv.getY(i+1)),w=new T.Vector2(uv.getX(i+2),uv.getY(i+2));
  if(new T.Triangle(new T.Vector3(u.x,u.y,0),new T.Vector3(v.x,v.y,0),new T.Vector3(w.x,w.y,0)).containsPoint(new T.Vector3(x,y,0))){covered++;break;}
 }
}
assert(covered>=76,'front lettering area matches supplied wooden board: '+covered);
assert(Math.cos(RAVENWOOD_SIGN.yaw)>0&&Math.sin(RAVENWOOD_SIGN.yaw)>0);
console.log('Packed original sign, projected front lettering coverage '+covered+'/81, proper arrow orientation.');
geo.dispose();letters.dispose();
