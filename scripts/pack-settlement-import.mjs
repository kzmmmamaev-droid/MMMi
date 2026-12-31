import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {MeshoptSimplifier,MeshoptEncoder} from 'meshoptimizer';
await Promise.all([MeshoptSimplifier.ready,MeshoptEncoder.ready]);
const path='../settlement-import/ready',out='public/assets/settlement-v1';
fs.mkdirSync(out,{recursive:true});
const defaultIds=['fence','gate','palisade1','palisade2','palisade3','palisade4','well','fire','trees','bare','rock3','rock4','sign'];
const selected=process.argv.slice(2);
const manifest=selected.length?JSON.parse(fs.readFileSync('src/game/settlementAssets.ts','utf8').match(/= (\{[^\n]*\}) as const/)[1]):{};
for(const id of selected.length?selected:defaultIds){
 const b=fs.readFileSync(path+'/'+id+'.glb'),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);
 const read=(k,Type)=>{const a=j.accessors[k],v=j.bufferViews[a.bufferView];return new Type(Uint8Array.from(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)).buffer)};
 const p=read(0,Float32Array),normal=read(1,Float32Array),uv=read(2,Float32Array),ix=Uint32Array.from(read(3,j.accessors[3].componentType===5125?Uint32Array:Uint16Array)),count=p.length/3,attrs=new Float32Array(count*5);
 for(let i=0;i<count;i++){attrs.set(normal.subarray(i*3,i*3+3),i*5);attrs.set(uv.subarray(i*2,i*2+2),i*5+3);}
 const target=id==='fence'||id.startsWith('palisade')?1400:id==='bare'||id==='trees'?2200:id.startsWith('rock')?3000:3500;
 let [indices,error]=MeshoptSimplifier.simplifyWithAttributes(ix,p,3,attrs,5,[.08,.08,.08,.25,.25],null,Math.min(ix.length,target*3),.045,['Prune']);
 let [remap,num]=MeshoptEncoder.reorderMesh(indices,true,true);
 const pp=new Float32Array(num*3),nn=new Float32Array(num*3),tt=new Float32Array(num*2);
 for(let i=0;i<count;i++){let k=remap[i];if(k===0xffffffff)continue;for(let c=0;c<3;c++){pp[k*3+c]=p[i*3+c];nn[k*3+c]=normal[i*3+c];}for(let c=0;c<2;c++)tt[k*2+c]=uv[i*2+c];}
 const buffers=[pp,nn,tt,Uint16Array.from(indices)].map(a=>Buffer.from(a.buffer));buffers.push(fs.readFileSync(path+'/'+id+'.jpg'));
 let bytes=0;j.bufferViews=buffers.map((b,k)=>{let v={buffer:0,byteOffset:bytes,byteLength:b.length};bytes+=(b.length+3)&~3;if(k<3)v.target=34962;else if(k===3)v.target=34963;return v});
 j.accessors.forEach((v,i)=>{v.count=i===3?indices.length:num;});j.accessors[3].componentType=5123;
 j.images=j.images.slice(0,1);j.images[0].mimeType='image/jpeg';j.textures=j.textures.slice(0,1);
 for(const m of j.materials){delete m.pbrMetallicRoughness.metallicRoughnessTexture;m.pbrMetallicRoughness.metallicFactor=0;m.pbrMetallicRoughness.roughnessFactor=.94;}
 j.buffers[0].byteLength=bytes;
 const binary=Buffer.alloc(bytes);buffers.forEach((b,k)=>b.copy(binary,j.bufferViews[k].byteOffset));const jb=Buffer.from(JSON.stringify(j)),json=Buffer.alloc((jb.length+3)&~3,0x20);jb.copy(json);
 const glb=Buffer.alloc(28+json.length+binary.length);glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8);glb.writeUInt32LE(json.length,12);glb.write('JSON',16);json.copy(glb,20);glb.writeUInt32LE(binary.length,20+json.length);glb.write('BIN\0',24+json.length);binary.copy(glb,28+json.length);
 const gz=gzipSync(glb,{level:9});manifest[id]=Math.ceil(gz.length/150000);for(let i=0;i<manifest[id];i++)fs.writeFileSync(out+'/'+id+'-'+i+'.bin',gz.subarray(i*150000,(i+1)*150000));console.log(id,indices.length/3,error.toFixed(5),glb.length);
}

fs.writeFileSync('src/game/settlementAssets.ts','export const settlementAssets = '+JSON.stringify(manifest)+' as const;\nexport type SettlementAsset = keyof typeof settlementAssets;\n');
