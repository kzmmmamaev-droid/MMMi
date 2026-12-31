import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import {roundRockCrown} from './rockProfile';
import {settlementAssets,type SettlementAsset} from './settlementAssets';
export type Placement={x:number,y:number,z:number,w:number,h:number,d:number,yaw?:number};
export function createSettlementModels(){
  const cache=new Map<SettlementAsset,Promise<T.Mesh>>();
  const meshes=new Set<T.Mesh>();let disposed=false;
  async function load(id:SettlementAsset):Promise<T.Mesh>{
    const old=cache.get(id);if(old)return old;
    const pending=(async()=>{
      const parts=await Promise.all(Array.from({length:settlementAssets[id]},async(_,i)=>{
        const res=await fetch('./assets/settlement-v1/'+id+'-'+i+'.bin');if(!res.ok)throw Error('Asset '+id+': '+res.status);return res.arrayBuffer();
      }));
      const bytes=Uint8Array.from(gunzipSync(new Uint8Array(await new Blob(parts).arrayBuffer()))).buffer;
      const {scene}=await new GLTFLoader().parseAsync(bytes,'');scene.updateMatrixWorld(true);
      let source:T.Mesh|undefined;scene.traverse(o=>{if(o instanceof T.Mesh)source=o;});
      if(!source)throw Error('Missing mesh '+id);
      const base=source as T.Mesh;const geometry=base.geometry.clone().applyMatrix4(base.matrixWorld);
      geometry.computeBoundingBox();const b=geometry.boundingBox!,center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
      geometry.translate(-center.x,-b.min.y,-center.z);geometry.scale(1/size.x,1/size.y,1/size.z);
      if(id==='rock3'||id==='rock4')roundRockCrown(geometry);
      geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,base.material);
      mesh.userData.sourceSize=size.clone();
      if(disposed){geometry.dispose();throw Error('Disposed settlement models');}
      meshes.add(mesh);return mesh;
    })();
    cache.set(id,pending);return pending;
  }
  async function batch(id:SettlementAsset,parent:T.Group,items:Placement[],fallback?:T.Object3D){
    if(!items.length)return;
    try{
      const template=await load(id);if(disposed)return;
      const mesh=new T.InstancedMesh(template.geometry,template.material,items.length);
      const o=new T.Object3D();items.forEach((p,i)=>{o.position.set(p.x,p.y,p.z);o.scale.set(p.w,p.h,p.d);o.rotation.y=p.yaw??0;o.updateMatrix();mesh.setMatrixAt(i,o.matrix);});
      mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);
      if(fallback)fallback.visible=false;
      return mesh;
    }catch(e){if(!disposed)console.warn('Settlement model fallback',id,e);}
  }
  return {load,batch,dispose(){disposed=true;for(const m of meshes){m.geometry.dispose();for(const mat of Array.isArray(m.material)?m.material:[m.material]){for(const t of Object.values(mat))if(t instanceof T.Texture)t.dispose();mat.dispose();}}}};
}
