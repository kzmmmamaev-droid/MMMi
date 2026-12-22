import * as T from 'three';

type Shoulder={upper:T.Bone;helper:T.Bone;rest:T.Quaternion;upperIndex:number;helperIndex:number;chestIndex:number;shoulderX:number;shoulderY:number;inset:number;bindPosition:T.Vector3};
const M=T.MathUtils;
const clean=(name:string)=>name.replace(/[._]/g,'');

/**
 * Preserve the volume of the axilla on the painted NPC meshes without
 * editing their source assets. A linear chest/upper-arm blend loses volume
 * when the T-pose arm rotates down ~80 degrees. A halfway-rotated corrective
 * joint replaces the mixed influences; lower chest vertices stay with chest.
 * The elbow, wrist, head, legs, existing animation tracks and UVs are untouched.
 */
export function stabilizeNpcShoulders(model:T.Group):()=>void{
  const drivers:Shoulder[]=[];
  model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return;
    const mesh=o,skeleton=mesh.skeleton;
    const names=skeleton.bones.map(b=>clean(b.name));
    const chestIndex=names.indexOf('Chest');
    if(chestIndex<0||names.includes('ShoulderVolumeL'))return;
    const position=mesh.geometry.getAttribute('position'),indices=mesh.geometry.getAttribute('skinIndex');
    let weights=mesh.geometry.getAttribute('skinWeight');
    if(!position||!indices||!weights)return;
    // The older wandering peasant uses quantized weights; promote once so
    // redistribution remains normalized even after adding a fifth influence.
    if(weights.normalized||!(weights.array instanceof Float32Array)){
      const precise=new T.Float32BufferAttribute(new Float32Array(position.count*4),4);
      for(let i=0;i<position.count;i++){const a=weights.getX(i),b=weights.getY(i),c=weights.getZ(i),d=weights.getW(i),sum=a+b+c+d||1;precise.setXYZW(i,a/sum,b/sum,c/sum,d/sum);}
      mesh.geometry.setAttribute('skinWeight',precise);weights=precise;
    }
    const boneList=[...skeleton.bones],inverses=[...skeleton.boneInverses];
    const shoulders:Shoulder[]=[];
    for(const label of ['L','R']){
      const upperIndex=names.indexOf('UpperArm'+label);
      if(upperIndex<0)continue;
      const upper=skeleton.bones[upperIndex],chest=skeleton.bones[chestIndex];
      if(upper.parent!==chest)continue;
      // Recover true rest transforms from the inverse bind matrices, not
      // from the already-sampled idle pose.
      const bindWorld=inverses[upperIndex].clone().invert();
      const bindLocal=inverses[chestIndex].clone().multiply(bindWorld);
      const helper=new T.Bone();helper.name='ShoulderVolume'+label;
      bindLocal.decompose(helper.position,helper.quaternion,helper.scale);
      const rest=helper.quaternion.clone();
      const bindPoint=new T.Vector3().setFromMatrixPosition(bindWorld).applyMatrix4(mesh.bindMatrix.clone().invert());
      // Narrow-waisted meshes have a much smaller ribcage than the common
      // T-pose shoulder span. Measure it rather than using the same arm gap.
      const torso:number[]=[];
      for(let i=0;i<position.count;i++){
        const x=position.getX(i),y=position.getY(i);
        if(x*bindPoint.x>0&&Math.abs(x)<Math.abs(bindPoint.x)+.035&&y>bindPoint.y-.205&&y<bindPoint.y-.115)torso.push(Math.abs(x));
      }
      torso.sort((a,b)=>a-b);
      const rib=torso[Math.floor(torso.length*.90)]??Math.abs(bindPoint.x);
      const inset=M.clamp((Math.abs(bindPoint.x)-rib)*.48,.003,.033);
      chest.add(helper);
      const data={upper,helper,rest,upperIndex,helperIndex:boneList.length,chestIndex,shoulderX:bindPoint.x,shoulderY:bindPoint.y,inset,bindPosition:helper.position.clone()};
      boneList.push(helper);inverses.push(inverses[upperIndex].clone());
      shoulders.push(data);drivers.push(data);
    }
    if(!shoulders.length)return;
    // Keep near-duplicate UV seam vertices consistent: the weight function
    // uses rest geometry, not vertex adjacency or texture coordinates.
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i);
      const s=shoulders.find(b=>x*b.shoulderX>0);if(!s)continue;
      if(Math.abs(x)>Math.abs(s.shoulderX)+.20||y<s.shoulderY-.22||y>s.shoulderY+.16)continue;
      const map=new Map<number,number>();
      for(let j=0;j<4;j++){
        const w=weights.getComponent(i,j);
        if(w>1e-6){const k=indices.getComponent(i,j);map.set(k,(map.get(k)??0)+w);}
      }
      let arm=map.get(s.upperIndex)??0,chest=map.get(s.chestIndex)??0;
      if(arm<.001||chest<.001)continue;
      // Under the shoulder pivot, prevent the arm from pulling the side
      // of the ribcage inwards. Leave the actual upper sleeve free to rotate.
      const inner=1-M.smoothstep(Math.abs(x),Math.abs(s.shoulderX)+.012,Math.abs(s.shoulderX)+.090);
      const below=M.smoothstep(s.shoulderY-y,.008,.075);
      const protect=arm*.83*inner*below;
      arm-=protect;chest+=protect;
      // The top/outside of the sleeve follows the deltoid; otherwise the
      // chest weights leave a rigid horizontal shelf where the arm was.
      const outer=M.smoothstep(Math.abs(x),Math.abs(s.shoulderX)-.005,Math.abs(s.shoulderX)+.095);
      const cap=M.smoothstep(y,s.shoulderY-.045,s.shoulderY+.065);
      const transfer=chest*.58*outer*cap;
      arm+=transfer;chest-=transfer;
      const middle=2*Math.min(arm,chest)*.95;
      map.set(s.upperIndex,arm-middle*.5);
      map.set(s.chestIndex,chest-middle*.5);
      map.set(s.helperIndex,middle);
      const pairs=[...map.entries()].filter(([,w])=>w>1e-6).sort((a,b)=>b[1]-a[1]).slice(0,4);
      const total=pairs.reduce((sum,[,w])=>sum+w,0);
      while(pairs.length<4)pairs.push([0,0]);
      indices.setXYZW(i,pairs[0][0],pairs[1][0],pairs[2][0],pairs[3][0]);
      weights.setXYZW(i,pairs[0][1]/total,pairs[1][1]/total,pairs[2][1]/total,pairs[3][1]/total);
    }
    indices.needsUpdate=true;weights.needsUpdate=true;
    mesh.bind(new T.Skeleton(boneList,inverses),mesh.bindMatrix.clone());
    skeleton.dispose();
  });
  const update=()=>{
    for(const s of drivers){
      const fold=M.smoothstep(s.rest.angleTo(s.upper.quaternion),.20,1.30);
      const side=Math.sign(s.shoulderX);
      // Bring the arm in towards the side of the torso while the corrective
      // joint supports the skin at the axillary crease. The authored bind
      // pose stays unchanged, and the compensation fades out in a raised pose.
      s.upper.position.x-=side*s.inset*fold;
      s.helper.position.copy(s.bindPosition);
      s.helper.position.x-=side*s.inset*.48*fold;
      s.helper.quaternion.copy(s.rest).slerp(s.upper.quaternion,.56);
    }
  };
  return update;
}
