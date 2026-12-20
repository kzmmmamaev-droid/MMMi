import * as T from 'three';
import {HERO_MODEL_SCALE} from './types';
type Entry={mesh:T.Mesh[],bounds:T.Box3,materials:{mat:T.Material,opacity:number,transparent:boolean,depthWrite:boolean}[],alpha:number};

// Independent environment units: only geometry actually crossing one of the
// camera-to-hero sightlines is faded, not every nearby building.
export function createSightlineOcclusion(){
  const entries:Entry[]=[];
  const raycaster=new T.Raycaster(),ray=raycaster.ray;
  const target=new T.Vector3(),side=new T.Vector3(),direction=new T.Vector3(),hitPoint=new T.Vector3();
  function add(mesh:T.Mesh[]){
    if(!mesh.length)return;
    const mats=new Set<T.Material>();
    const bounds=new T.Box3();
    for(const m of mesh){
      m.updateWorldMatrix(true,false);m.geometry.computeBoundingBox();
      if(m instanceof T.InstancedMesh){m.computeBoundingBox();bounds.union(m.boundingBox!.clone().applyMatrix4(m.matrixWorld));}
      else bounds.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld));
      for(const mat of Array.isArray(m.material)?m.material:[m.material])mats.add(mat);
    }
    entries.push({mesh,bounds,materials:[...mats].map(mat=>({mat,opacity:mat.opacity,transparent:mat.transparent,depthWrite:mat.depthWrite})),alpha:1});
  }
  function update(camera:T.Vector3,hero:T.Vector3,dt:number){
    direction.copy(hero).sub(camera);
    side.crossVectors(direction,new T.Vector3(0,1,0)).normalize().multiplyScalar(.47*HERO_MODEL_SCALE);
    for(const entry of entries){
      let blocked=false;
      // Broad phase in world space prevents expensive mesh checks on distant units.
      if(entry.bounds.distanceToPoint(hero)<camera.distanceTo(hero)+3){
        for(let i=0;i<5;i++){
          target.copy(hero);
          target.y+=(i===0?1.05:i===1?1.72:i===2?.55:1.15)*HERO_MODEL_SCALE;
          if(i===3)target.add(side);if(i===4)target.sub(side);
          direction.copy(target).sub(camera);
          const length=direction.length();
          if(length<.5)continue;
          ray.set(camera,direction.divideScalar(length));
          raycaster.near=.04;raycaster.far=length-.20;
          const boxHit=ray.intersectBox(entry.bounds,hitPoint);
          if(!boxHit||boxHit.distanceTo(camera)>length+.3&&!entry.bounds.containsPoint(camera))continue;
          // Actual triangle hit avoids fading vacant doorways and roof overhangs.
          const hits=raycaster.intersectObjects(entry.mesh,false);
          if(hits.some(h=>h.point.y>hero.y+.18)){blocked=true;break;}
        }
      }
      const next=T.MathUtils.damp(entry.alpha,blocked?.10:1,blocked?15:9,dt);
      const alpha=next>.994?1:next<.105?.10:next;
      if(alpha===entry.alpha)continue;
      entry.alpha=alpha;
      for(const state of entry.materials){
        const m=state.mat,fading=alpha<1;
        m.opacity=state.opacity*alpha;
        if(m.transparent!==(state.transparent||fading)||m.depthWrite!==(state.depthWrite&&!fading)){
          m.transparent=state.transparent||fading;m.depthWrite=state.depthWrite&&!fading;m.needsUpdate=true;
        }
      }
      for(const m of entry.mesh)m.renderOrder=alpha<1?2:0;
    }
  }
  return {add,update};
}
