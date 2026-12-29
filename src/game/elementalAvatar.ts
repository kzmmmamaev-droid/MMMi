import * as T from 'three';
import {GLTFLoader,type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import type {ArticulatedActor} from './models';

let pending:Promise<GLTF>|undefined;
function loadElemental(){
  if(!pending)pending=(async()=>{
    const parts=await Promise.all([0,1,2,3].map(async i=>{
      const response=await fetch('./assets/elemental-v1/part-'+i+'.bin');
      if(!response.ok)throw Error('Elemental asset HTTP '+response.status);
      return response.arrayBuffer();
    }));
    const compressed=new Blob(parts);
    let raw:ArrayBuffer;
    try{raw=await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
    catch{raw=Uint8Array.from(gunzipSync(new Uint8Array(await compressed.arrayBuffer()))).buffer;}
    return new GLTFLoader().parseAsync(raw,'');
  })().catch(error=>{pending=undefined;throw error;});
  return pending;
}
type AnimatedMesh={mesh:T.Mesh,positions:Float32Array,normals:Float32Array,arm:Float32Array,tail:Float32Array};
const M=T.MathUtils;
export function mountElementalAvatar(actor:ArticulatedActor){
  let disposed=false,wrapper:T.Group|undefined;
  const meshes:AnimatedMesh[]=[],materials=new Set<T.Material>();
  function animate(t:number,travel:number,swing:number){
    if(!wrapper)return;
    const phase=M.clamp(swing,0,1);
    const cast=Math.sin(Math.PI*phase);
    const throwAngle=phase<.22?.65*M.smoothstep(phase,0,.22):phase<.46?M.lerp(.65,-1.55,M.smoothstep(phase,.22,.46)):-1.55*(1-M.smoothstep(phase,.46,1));
    wrapper.position.y=.09+.055*Math.sin(t*2.7);
    wrapper.rotation.x=.07*travel+.10*cast;
    wrapper.rotation.z=.055*Math.sin(t*1.6)-.09*cast;
    wrapper.rotation.y=.07*Math.sin(t*1.3)+.19*cast;
    // The supplied mesh is unrigged. Soft vertex masks animate the arms and
    // asymmetric whirlwind, with the torso retaining its original silhouette.
    for(const entry of meshes){
      const p=entry.mesh.geometry.getAttribute('position'),n=entry.mesh.geometry.getAttribute('normal');
      for(let i=0;i<p.count;i++){
        const j=i*3;
        let x=entry.positions[j],y=entry.positions[j+1],z=entry.positions[j+2];
        let nx=entry.normals[j],ny=entry.normals[j+1],nz=entry.normals[j+2];
        const tail=entry.tail[i],arm=entry.arm[i];
        if(tail>.001){
          const angle=tail*(.49*Math.sin(t*2.1+y*3)+.18*Math.sin(t*3.1+y*5));
          const c=Math.cos(angle),s=Math.sin(angle);
          [x,z]=[x*c+z*s,z*c-x*s];[nx,nz]=[nx*c+nz*s,nz*c-nx*s];
          x+=tail*.075*Math.sin(t*3.2+y*6);z+=tail*.06*Math.cos(t*2.8+y*5);
        }
        if(arm>.001){
          const a=arm*(-.14*Math.sin(t*1.8+(x>0?0:1.6))+(x>0?throwAngle:-.24*cast));
          const c=Math.cos(a),s=Math.sin(a),dy=y-.40,dz=z-.015;
          y=.40+dy*c-dz*s;z=.015+dy*s+dz*c;[ny,nz]=[ny*c-nz*s,ny*s+nz*c];
        }
        p.setXYZ(i,x,y,z);n.setXYZ(i,nx,ny,nz);
      }
      p.needsUpdate=n.needsUpdate=true;
    }
  }
  const ready=loadElemental().then(gltf=>{
    if(disposed)return false;
    const model=gltf.scene.clone(true);
    model.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(model,true),height=box.max.y-box.min.y;
    if(!Number.isFinite(height)||height<.1)throw Error('Invalid elemental model');
    wrapper=new T.Group();wrapper.scale.setScalar(2.12/height);
    model.position.y=-box.min.y;wrapper.add(model);
    model.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      o.geometry=o.geometry.clone();
      const p=o.geometry.getAttribute('position'),n=o.geometry.getAttribute('normal');
      const positions=Float32Array.from(p.array),normals=Float32Array.from(n.array);
      const arm=new Float32Array(p.count),tail=new Float32Array(p.count);
      for(let i=0;i<p.count;i++){
        const x=Math.abs(p.getX(i)),y=p.getY(i);
        arm[i]=M.smoothstep(x,.21,.38)*M.smoothstep(y,-.17,-.05)*(1-M.smoothstep(y,.34,.50));
        tail[i]=1-M.smoothstep(y,-.85,-.20);
      }
      const copy=(m:T.Material)=>{const a=m.clone();materials.add(a);
        if(a instanceof T.MeshStandardMaterial){a.metalness=Math.min(a.metalness,.25);a.roughness=Math.max(a.roughness,.70);}
        return a;};
      o.material=Array.isArray(o.material)?o.material.map(copy):copy(o.material);
      o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
      meshes.push({mesh:o,positions,normals,arm,tail});
    });
    if(!meshes.length)throw Error('Missing elemental mesh');
    actor.root.add(wrapper);actor.bodyGroup.visible=false;
    actor.hitMeshes.splice(0,actor.hitMeshes.length,...meshes.map(e=>e.mesh));
    animate(0,0,1);return true;
  }).catch(error=>{console.warn('Elemental unavailable; using fallback',error);return false;});
  return {ready,animate,dispose(){
    disposed=true;wrapper?.removeFromParent();
    for(const e of meshes)e.mesh.geometry.dispose();for(const m of materials)m.dispose();
    meshes.length=0;materials.clear();wrapper=undefined;
  }};
}
