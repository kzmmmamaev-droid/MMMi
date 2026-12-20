/** Run from the repository root: node --import tsx scripts/check-npc-shoulders.ts */
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {NpcMotion,npcBones} from '../src/game/npcMotion';
import {fittedHandAxis} from '../src/game/handPose';
function pack(doc:any,tail:Buffer){
 const j=JSON.stringify(doc),p=Buffer.from(j+' '.repeat((4-Buffer.byteLength(j)%4)%4)),h=Buffer.alloc(20);
 h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(20+p.length+tail.length,8);h.writeUInt32LE(p.length,12);h.write('JSON',16);
 return Uint8Array.from(Buffer.concat([h,p,tail])).buffer;
}
function geometryOnly(raw:Buffer){
 const n=raw.readUInt32LE(12),doc=JSON.parse(raw.toString('utf8',20,20+n));
 delete doc.images;delete doc.textures;
 for(const m of doc.materials){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;delete m.normalTexture;delete m.occlusionTexture;}
 return pack(doc,raw.subarray(20+n));
}
function peasantGlb(){
 const dir='public/assets/peasant/',doc=JSON.parse(readFileSync(dir+'peasant.gltf','utf8')),chunks:Buffer[]=[];let off=0;const offsets:number[]=[];
 for(const b of doc.buffers){const buf=readFileSync(dir+b.uri);offsets.push(off);chunks.push(buf);off+=buf.length;const pad=(4-off%4)%4;chunks.push(Buffer.alloc(pad));off+=pad;}
 for(const view of doc.bufferViews){view.byteOffset=(view.byteOffset??0)+offsets[view.buffer];view.buffer=0;}
 doc.buffers=[{byteLength:off}];
 const h=Buffer.alloc(8);h.writeUInt32LE(off);h.write('BIN\0',4);return Buffer.from(pack(doc,Buffer.concat([h,...chunks])));
}
function report(mesh:T.SkinnedMesh,model:T.Group){
 model.updateWorldMatrix(true,true);mesh.skeleton.update();
 const pos=mesh.geometry.getAttribute('position'),pts:number[]=[];const v=new T.Vector3();
 for(let i=0;i<pos.count;i++) {mesh.getVertexPosition(i,v);if(![v.x,v.y,v.z].every(Number.isFinite))throw Error('Nonfinite vertex');pts.push(v.x,v.y,v.z);}
 return pts;
}
for(const id of ['0','1','2','3','4','peasant']){
 const raw=id==='peasant'?peasantGlb():gunzipSync(Buffer.concat([0,1,2].map(n=>readFileSync('public/assets/npcs/npc-'+id+'-'+n+'.bin'))));
 const gltf=await new GLTFLoader().parseAsync(geometryOnly(raw),'');
 const model=gltf.scene;let mesh!:T.SkinnedMesh;model.traverse(o=>{if(o instanceof T.SkinnedMesh)mesh=o;});
 const anchor=new T.Group();anchor.add(model);const mixer=new T.AnimationMixer(model),idle=gltf.animations.at(-1)!;mixer.clipAction(idle).play();mixer.update(.22);
 const old=report(mesh,model);
 const motion=new NpcMotion(model,anchor,1);
 const joints=npcBones(model);
 const axes=['L','R'].map(side=>fittedHandAxis(model,joints.get('Hand'+side)!,new T.Vector3(0,1,0),.8));
 let maxWristError=0;
 function checkHands(){
   for(const [i,side] of ['L','R'].entries()){
     const hand=joints.get('Hand'+side)!,forearm=joints.get('Forearm'+side)!;
     const dir=hand.getWorldPosition(new T.Vector3()).sub(forearm.getWorldPosition(new T.Vector3())).normalize();
     const q=hand.getWorldQuaternion(new T.Quaternion());
     maxWristError=Math.max(maxWristError,T.MathUtils.radToDeg(axes[i].clone().applyQuaternion(q).angleTo(dir)));
     const thumb=new T.Vector3(i===0?1:-1,0,0).applyQuaternion(q);
     thumb.addScaledVector(dir,-thumb.dot(dir)).normalize();
     if(thumb.dot(dir.clone().cross(new T.Vector3(1,0,0)).normalize())<.96)throw Error('Twisted thumb '+id+' '+side);
   }
 }
 motion.update(0,0);
 const fixed=report(mesh,model);checkHands();
 let changed=0,helperWeight=0,corrected=0,maxDelta=0;
 const index=mesh.geometry.getAttribute('skinIndex'),weights=mesh.geometry.getAttribute('skinWeight');
 for(let i=0;i<index.count;i++){
   let total=0,localHelperWeight=0;for(let j=0;j<4;j++){const w=weights.getComponent(i,j);total+=w;if(index.getComponent(i,j)>=17)localHelperWeight+=w;}
   helperWeight+=localHelperWeight;if(localHelperWeight>.001)corrected++;
   if(Math.abs(total-1)>.0001)throw Error('Bad skin weights '+id+' '+total);
   const d=Math.hypot(old[i*3]-fixed[i*3],old[i*3+1]-fixed[i*3+1],old[i*3+2]-fixed[i*3+2]);if(d>.002)changed++;maxDelta=Math.max(maxDelta,d);
 }
 if(mesh.skeleton.bones.length!==19||changed<10||corrected<10||helperWeight<=0)throw Error('Shoulder correction not applied '+id);
 // Exercise the real procedural controller during idle and walking.
 for(let i=0;i<90;i++){motion.reset();mixer.update(1/60);motion.update(1/60,id==='peasant'?.94/60:0);if(i%15===0){report(mesh,model);checkHands();}}
 if(maxWristError>1)throw Error('Misaligned hand '+id+' '+maxWristError);
 console.log(id,'wrist error',maxWristError.toFixed(2),mesh.skeleton.bones.length,'bones',corrected,'vertices using volume bones, max pose delta',maxDelta.toFixed(3),'helper weight',helperWeight.toFixed(1));
}
