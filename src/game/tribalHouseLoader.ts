import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {tribalHouseAssets,type TribalHouseId} from './tribalHouseAssets';
import type {TribalHut} from './tribalLayout';

type Template={scene:T.Group,bounds:T.Box3};
export function createTribalHouseLoader(){
  const cache=new Map<TribalHouseId,Promise<Template>>();
  const templates=new Set<Template>(),materials=new Set<T.Material>();
  let disposed=false;
  async function fetchTemplate(id:TribalHouseId,retry=false):Promise<Template>{
    const buffers=await Promise.all(Array.from({length:tribalHouseAssets[id].parts},async(_,i)=>{
      const url='./assets/tribal-houses-v1/'+id+'/part-'+i+'.bin';
      const response=await fetch(url,retry?{cache:'reload'}:undefined);
      if(!response.ok)throw Error('Tribal house HTTP '+response.status+': '+url);
      return response.arrayBuffer();
    }));
    const compressed=new Blob(buffers);
    let raw:ArrayBuffer;
    try{raw=await new Response(compressed.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
    catch{raw=Uint8Array.from(gunzipSync(new Uint8Array(await compressed.arrayBuffer()))).buffer;}
    const {scene}=await new GLTFLoader().parseAsync(raw,'');
    scene.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(scene,true),scale=bounds.getSize(new T.Vector3());
    if(!scale.toArray().every(n=>Number.isFinite(n)&&n>.01))throw Error('Invalid house bounds '+id);
    let textured=false;
    scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m instanceof T.MeshStandardMaterial){
          textured||=!!m.map;
          // Real wood, straw and stone should not look like polished metal.
          m.metalness=.055;m.roughness=1;
          if(m.map)m.map.anisotropy=4;
        }
      }
    });
    if(!textured)throw Error('House texture missing '+id);
    const template={scene,bounds};
    if(disposed){disposeTemplate(template);throw Error('House loader disposed');}
    templates.add(template);return template;
  }
  function load(id:TribalHouseId){
    const old=cache.get(id);if(old)return old;
    const next=fetchTemplate(id).catch(e=>{if(disposed)throw e;return fetchTemplate(id,true);}).catch(e=>{cache.delete(id);throw e;});
    cache.set(id,next);return next;
  }
  async function mount(h:TribalHut,ground:number){
    const {scene,bounds}=await load(h.model);
    if(disposed)throw Error('House loader disposed');
    const root=new T.Group(),model=scene.clone(true);
    const center=bounds.getCenter(new T.Vector3());
    model.position.set(-center.x,-bounds.min.y,-center.z);
    const meshes:T.Mesh[]=[];
    model.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const clone=(m:T.Material)=>{const unique=m.clone();materials.add(unique);return unique;};
      o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);
      o.castShadow=true;o.receiveShadow=true;meshes.push(o);
    });
    root.name='Tribal house '+h.model;root.add(model);root.scale.setScalar(h.scale);
    root.rotation.y=h.front>0?0:Math.PI;root.position.set(h.x,ground-.025,h.z);
    root.updateMatrixWorld(true);
    return {root,meshes};
  }
  function disposeTemplate({scene}:Template){
    const geos=new Set<T.BufferGeometry>(),mats=new Set<T.Material>(),textures=new Set<T.Texture>();
    scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      geos.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        mats.add(m);
        for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v);
      }
    });
    geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
  }
  return {mount,dispose(){disposed=true;materials.forEach(m=>m.dispose());templates.forEach(disposeTemplate);materials.clear();templates.clear();cache.clear();}};
}
