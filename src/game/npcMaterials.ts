import * as T from 'three';

/** Preserve the painted clothing and facial atlas. Cloth isn't metal, and
 * the shared baked metal/roughness channel makes the dresses look polished.
 * Mipmaps and anisotropic filtering retain detail at grazing angles. */
export function prepareNpcMaterials(model:T.Object3D,modelId?:number){
  model.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    o.castShadow=true;o.receiveShadow=true;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(!(m instanceof T.MeshStandardMaterial))continue;
      m.metalness=Math.min(m.metalness,.12);
      m.roughness=Math.max(m.roughness,.85);
      if(modelId===1||modelId===4){
        m.metalness=0;m.roughness=.96;
        m.metalnessMap=null;m.roughnessMap=null;
      }
      for(const map of [m.map,m.normalMap,m.roughnessMap]){
        if(!map)continue;
        map.anisotropy=Math.max(map.anisotropy,8);
        map.needsUpdate=true;
      }
      m.needsUpdate=true;
    }
  });
}
