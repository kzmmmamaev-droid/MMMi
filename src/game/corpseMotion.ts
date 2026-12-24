import * as T from 'three';
import type {ArticulatedActor} from './models';

const FALL_TIME=.58;
export const CORPSE_LIFETIME=20+FALL_TIME;

/** Freeze the defeated actor at its authored scale and settle it onto its
 * side. Sample visible skin/mesh vertices once, so the body remains on the
 * terrain instead of rotating feet-first through the floor. */
export class CorpseMotion {
  private elapsed=0;
  private readonly startQ:T.Quaternion;
  private readonly endQ:T.Quaternion;
  private readonly scale:T.Vector3;
  private points:T.Vector3[]=[];
  private meshKey='';
  private readonly p=new T.Vector3();
  private readonly inverse=new T.Matrix4();
  private readonly local=new T.Matrix4();

  constructor(private actor:ArticulatedActor,private ground:number,side:number,quadruped=false){
    const root=actor.root;
    this.startQ=root.quaternion.clone();this.scale=root.scale.clone();
    this.endQ=this.startQ.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(quadruped?.08:.18,0,(side<0?-1:1)*1.53,'YXZ')));
    if(actor.hpBarGroup)actor.hpBarGroup.visible=false;
    // Contact shadows are ground decals and must not rotate into vertical planes.
    for(const child of root.children)if(child instanceof T.Mesh&&child.geometry.type==='PlaneGeometry'&&child.material instanceof T.MeshBasicMaterial)child.visible=false;
    this.sample();
  }
  private sample(){
    const root=this.actor.root,meshes=this.actor.hitMeshes;
    const key=meshes.map(m=>m.id).join(',');
    if(key===this.meshKey)return false;
    this.meshKey=key;this.points=[];
    root.updateWorldMatrix(true,false);root.updateMatrixWorld(true);
    this.inverse.copy(root.matrixWorld).invert();
    for(const mesh of meshes){
      const attr=mesh.geometry.getAttribute('position');
      if(!attr||!attr.count)continue;
      this.local.multiplyMatrices(this.inverse,mesh.matrixWorld);
      const n=mesh instanceof T.SkinnedMesh?1400:64,step=Math.max(1,Math.floor(attr.count/n));
      for(let i=0;i<attr.count;i+=step){
        const point=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(this.local).multiply(this.scale);
        if(point.toArray().every(Number.isFinite))this.points.push(point);
      }
    }
    // Remove hit flash/status from a corpse while leaving original materials.
    for(const mesh of meshes)for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])
      if(m instanceof T.MeshStandardMaterial&&m.emissiveIntensity<1.5)m.emissive.setHex(0);
    return true;
  }
  advance(dt:number){
    const before=this.elapsed;this.elapsed+=Math.max(0,dt);
    const root=this.actor.root;
    // Imported models can finish loading during the fall. Re-fit one time.
    const changed=this.sample();
    if(before>=FALL_TIME&&!changed)return this.elapsed>=CORPSE_LIFETIME;
    const u=T.MathUtils.clamp(this.elapsed/FALL_TIME,0,1),p=T.MathUtils.smoothstep(u,0,1);
    root.quaternion.copy(this.startQ).slerp(this.endQ,p);
    root.scale.copy(this.scale);
    // Transform only once per fall sample; corpses remain completely still.
    let low=Infinity;
    for(const point of this.points)low=Math.min(low,this.p.copy(point).applyQuaternion(root.quaternion).y);
    const settle=Number.isFinite(low)?Math.max(-.35,-low):0;
    root.position.y=this.ground+T.MathUtils.lerp(0,settle,p);
    return this.elapsed>=CORPSE_LIFETIME;
  }
}
