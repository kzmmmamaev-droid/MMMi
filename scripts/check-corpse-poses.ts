import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {CorpseMotion,corpseVariant,CORPSE_LIFETIME,type CorpseVariant} from '../src/game/corpseMotion';
import {mountMonsterAvatar,type Species} from '../src/game/monsterAvatar';
import type {ArticulatedActor} from '../src/game/models';
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const native=globalThis.fetch;
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!input.startsWith('./assets/'))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
assert.deepEqual([.001,.25,.5,.75,.999].map(corpseVariant),[0,1,2,3,3]);
function actor():ArticulatedActor{
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();
  root.position.set(6,2,7);root.rotation.y=.72;root.scale.setScalar(1.13);
  root.add(bodyGroup);bodyGroup.add(dummy);
  return {root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
}
const terrain=(x:number,z:number)=>2+.07*(x-6)-.04*(z-7);
for(const kind of ['wolf','bear','spider','goblin','orc','golem','demon','lich','lich2','ghoul'] as Species[]){
  const poses:T.Quaternion[]=[];
  for(const variant of [0,1,2,3] as CorpseVariant[]){
    const a=actor(),visual=mountMonsterAvatar(a,kind);
    assert.equal(await visual.ready,true,kind+' imported asset');
    const mesh=a.hitMeshes.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh;
    visual.animate(.3,1.3,.8,.5,0,0,undefined,{progress:.34,direction:1});
    const bodyType=kind==='wolf'||kind==='bear'?'quadruped':kind==='spider'?'arachnid':'biped';
    const corpse=new CorpseMotion(a,2,variant,bodyType,terrain);
    const originalScale=a.root.scale.clone();
    const boneMap=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));
    for(let i=0;i<35;i++){
      corpse.advance(.58/35);
      for(const b of mesh.skeleton.bones){
        const rest=a.corpseRestPose?.get(b);if(!rest)continue;
        if(/^(Hand|Foot)[LR]$/.test(b.name)){
          assert.ok(b.quaternion.angleTo(rest.quaternion)<1.20,kind+' distal joint over-rotated '+b.name);
        }
      }
      for(const label of ['L','R'])for(const [u,l,e,max] of [
        ['UpperArm','Forearm','Hand',143],['Thigh','Shin','Foot',133],
        ['FrontUpper','FrontLower','FrontPaw',135],['HindUpper','HindLower','HindPaw',135]
      ] as const){
        const upper=boneMap.get(u+label),lower=boneMap.get(l+label),end=boneMap.get(e+label);
        if(!upper||!lower||!end)continue;
        const p=upper.getWorldPosition(new T.Vector3()),q=lower.getWorldPosition(new T.Vector3()),r=end.getWorldPosition(new T.Vector3());
        assert.ok(q.clone().sub(p).angleTo(r.clone().sub(q))*180/Math.PI<max,kind+' joint overfolded '+l+label);
      }
    }
    corpse.advance(.00001);
    a.root.updateMatrixWorld(true);
    const byBone=new Map<string,number>(),pos=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;
    let low=Infinity;
    for(let i=0;i<pos.count;i++){
      const pt=mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld);
      const y=pt.y-terrain(pt.x,pt.z);low=Math.min(low,y);
      let name='',weight=-1;
      for(let j=0;j<4;j++)if(skinWeight.getComponent(i,j)>weight){weight=skinWeight.getComponent(i,j);name=mesh.skeleton.bones[skinIndex.getComponent(i,j)]?.name;}
      byBone.set(name,Math.min(byBone.get(name)??Infinity,y));
    }
    const heights=[...byBone].filter(([n])=>/Head|Hips|Pelvis|Chest|Body|Spine|Foot|Hand|Paw|Tip|Weapon/.test(n));
    const torso=heights.filter(([n])=>/Hips|Pelvis|Chest|Body|Spine/.test(n)),limbs=heights.filter(([n])=>/Foot|Hand|Paw|Tip/.test(n));
    console.log(kind,variant,'min',low.toFixed(3),'core',Math.min(...torso.map(e=>e[1])).toFixed(3),'limbs',limbs.map(([n,v])=>n+':'+v.toFixed(2)).join(' '),'weapon',heights.filter(([n])=>n.includes('Weapon')).map(([n,v])=>v.toFixed(2)));
    assert.ok(low>-.095&&low<.07,kind+' sank or floated');
    assert.ok(Math.min(...torso.map(e=>e[1]))<.19,kind+' torso held up by a limb');
    assert.ok(limbs.every(([,height])=>height<.30),kind+' unsupported extremity');
    assert.ok(heights.filter(([n])=>n.includes('Weapon')).every(([,height])=>height<.18),kind+' hovering weapon');
    if(kind==='wolf'||kind==='bear'){
      const bones=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));
      const n=new T.Vector3(-.07,1,.04).normalize(),project=(v:T.Vector3)=>v.addScaledVector(n,-v.dot(n)).normalize();
      const direction=project(new T.Vector3(0,variant<2?-1:0,variant<2?0:1).applyQuaternion(a.root.quaternion));
      for(const prefix of ['Front','Hind'])for(const label of ['L','R']){
        const upper=bones.get(prefix+'Upper'+label)!,knee=bones.get(prefix+'Lower'+label)!,paw=bones.get(prefix+'Paw'+label)!;
        // Actual authored toe axis in its local rest frame. This tests that
        // all four paws, not only the positions of their joints, face the
        // belly (side pose) or forward (belly-down pose).
        const restQ=new T.Quaternion();
        for(let o:T.Object3D|null=paw;o&&o!==a.root;o=o.parent)
          restQ.premultiply(o instanceof T.Bone?(a.corpseRestPose?.get(o)?.quaternion??o.quaternion):o.quaternion);
        const toe=project(new T.Vector3(0,0,1).applyQuaternion(restQ.invert()).applyQuaternion(paw.getWorldQuaternion(new T.Quaternion())));
        const leg=project(paw.getWorldPosition(new T.Vector3()).sub(upper.getWorldPosition(new T.Vector3())));
        assert.ok(toe.dot(direction)>(variant<2?.98:.89),kind+' paw pointing backwards '+prefix+label);
        assert.ok(leg.dot(direction)>(variant<2?.85:.30),kind+' leg sticking in wrong direction '+prefix+label);
        const a0=upper.getWorldPosition(new T.Vector3()),b0=knee.getWorldPosition(new T.Vector3()),c0=paw.getWorldPosition(new T.Vector3());
        const flex=b0.clone().sub(a0).angleTo(c0.clone().sub(b0))*180/Math.PI;
        assert.ok(flex<135,kind+' joint severely folded '+prefix+label);
      }
    }
    assert.ok(a.root.scale.equals(originalScale),kind+' scale changed');
    assert.ok([...mesh.skeleton.bones].every(b=>b.quaternion.toArray().every(Number.isFinite)));
    const finalQ=a.root.quaternion.clone(),finalPos=a.root.position.clone(),finalBones=mesh.skeleton.bones.map(b=>b.quaternion.clone());
    assert.equal(corpse.advance(19.9),false);assert.equal(corpse.advance(.11),true);
    assert.ok(a.root.position.distanceTo(finalPos)<1e-8&&a.root.quaternion.angleTo(finalQ)<1e-6);
    assert.ok(finalBones.every((q,i)=>q.toArray().every((v,k)=>Math.abs(v-mesh.skeleton.bones[i].quaternion.toArray()[k])<1e-8)));
    assert.ok(poses.every(q=>q.angleTo(finalQ)>.12),kind+' duplicate root poses');poses.push(finalQ);
    visual.dispose();
  }
}
assert.equal(CORPSE_LIFETIME,20.58);
globalThis.fetch=native;
