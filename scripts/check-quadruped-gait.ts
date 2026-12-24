import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {quadrupedGait,quadrupedProfile,quadrupedFoot,quadrupedBody,type Quadruped} from '../src/game/quadrupedGait';
import {mountMonsterAvatar} from '../src/game/monsterAvatar';
import type {ArticulatedActor} from '../src/game/models';

const native=globalThis.fetch;
(globalThis as any).self=globalThis;
(globalThis as any).createImageBitmap=async()=>({width:1024,height:1024,close(){}});
globalThis.fetch=(async(input:RequestInfo|URL,init?:RequestInit)=>{
  if(typeof input!=='string'||!/^\.\/assets\/monsters-v3\/(bear|wolf)\//.test(input))return native(input,init);
  return new Response(await readFile(new URL('../public/'+input.slice(2),import.meta.url)));
}) as typeof fetch;
function makeActor():ArticulatedActor{
  const root=new T.Group(),bodyGroup=new T.Group(),dummy=new T.Group();
  root.position.set(13,2,7);root.rotation.y=1.2;root.scale.setScalar(.86);
  root.add(bodyGroup);bodyGroup.add(dummy);
  return {root,bodyGroup,leftArm:dummy,rightArm:dummy,leftLeg:dummy,rightLeg:dummy,weaponPivot:dummy,hitMeshes:[]};
}
for(const kind of ['wolf','bear'] as Quadruped[]){
  const p=quadrupedProfile(kind,1);
  assert.ok(p.duty<.35);
  const order=Object.entries(p.offsets).sort((a,b)=>a[1]-b[1]).map(e=>e[0]);
  assert.deepEqual(order,kind==='wolf'?['HL','HR','FR','FL']:['HL','HR','FL','FR']);
  assert.ok(quadrupedProfile(kind,.11).duty>.55);
  const h=kind==='wolf'?1.2:1.66;
  const gait=quadrupedGait(kind==='wolf'?8.5:5.7,h,kind);
  assert.ok(gait.gallop>.95);
  // Foot's horizontal velocity matches root speed during planted part.
  const phase=p.offsets.FL+p.duty*.4;
  const f1=quadrupedFoot(p,phase,true,'L',h),f2=quadrupedFoot(p,phase+.001,true,'L',h);
  assert.ok(f1.stance&&f2.stance&&Math.abs((f2.z-f1.z)/.001+p.distance*h)<p.distance*h*.085);
  assert.ok(quadrupedBody(p,.92,h).airborne);
  const actor=makeActor(),visual=mountMonsterAvatar(actor,kind,false,h);
  assert.equal(await visual.ready,true);
  const mesh=actor.hitMeshes.find(o=>o instanceof T.SkinnedMesh) as T.SkinnedMesh;
  assert.ok(mesh);
  const positions=mesh.geometry.attributes.position,skinIndex=mesh.geometry.attributes.skinIndex,skinWeight=mesh.geometry.attributes.skinWeight;
  const soleGroups=new Map<string,number[]>();
  for(let i=0;i<positions.count;i++){
    if(positions.getY(i)>.16)continue;
    let name='',weight=.2;
    for(let k=0;k<4;k++){
      const n=mesh.skeleton.bones[skinIndex.getComponent(i,k)]?.name;
      if(n?.includes('Paw')&&skinWeight.getComponent(i,k)>weight){name=n;weight=skinWeight.getComponent(i,k);}
    }
    if(!name)continue;const list=soleGroups.get(name)??[];list.push(i);soleGroups.set(name,list);
  }
  assert.equal(soleGroups.size,4);
  for(const list of soleGroups.values())list.sort((a,b)=>positions.getY(a)-positions.getY(b)).splice(25);
  let min=Infinity,flightMax=0,plantError=0,maxTravel=0,maxFold=0,kneeIntoBody=0,previous:T.Quaternion[]|undefined;
  const pawZ=new Map<string,{min:number,max:number}>();
  for(const speed of [.15,.40,.65,1]){
    for(let i=0;i<120;i++){
      const phase=i/120;
      visual.animate(i/60,phase*Math.PI*2,speed,1);
      actor.root.updateMatrixWorld(true);
      const matrix=actor.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      const posed=mesh.skeleton.bones.map(b=>b.quaternion.clone());
      if(kind==='wolf'&&speed>=.4){
        for(const limb of ['Front','Hind'])for(const side of ['L','R']){
          const bone=(part:string)=>mesh.skeleton.bones.find(b=>b.name===limb+part+side)!;
          const local=(b:T.Bone)=>actor.root.worldToLocal(b.getWorldPosition(new T.Vector3()));
          const hip=local(bone('Upper')),knee=local(bone('Lower')),paw=local(bone('Paw'));
          const fold=180-knee.clone().sub(hip).angleTo(knee.clone().sub(paw))*180/Math.PI;
          maxFold=Math.max(maxFold,fold);
          kneeIntoBody=Math.max(kneeIntoBody,knee.y-hip.y);
          assert.ok(Math.sign(paw.x)===Math.sign(hip.x),'wolf paw crossed body midline');
        }
      }
      if(previous&&i>0&&speed===1)for(let k=0;k<posed.length;k++)maxTravel=Math.max(maxTravel,posed[k].angleTo(previous[k]));
      previous=posed;
      let bottom=Infinity;
      for(const [name,list] of soleGroups){
        let low=Infinity,z=0;
        for(const v of list){
          const pt=mesh.getVertexPosition(v,new T.Vector3()).applyMatrix4(matrix);
          assert.ok(pt.toArray().every(Number.isFinite));
          low=Math.min(low,pt.y);z+=pt.z/list.length;
        }
        bottom=Math.min(bottom,low);
        if(speed===1){
          const range=pawZ.get(name)??{min:Infinity,max:-Infinity};
          range.min=Math.min(range.min,z);range.max=Math.max(range.max,z);pawZ.set(name,range);
          const step=quadrupedFoot(p,phase,name.startsWith('Front'),name.endsWith('L')?'L':'R',h);
          if(step.stance)plantError=Math.max(plantError,Math.abs(low));
        }
      }
      min=Math.min(min,bottom);
      if(speed===1&&quadrupedBody(p,phase,h).airborne)flightMax=Math.max(flightMax,bottom);
    }
  }
  if(kind==='wolf'){assert.ok(maxFold<112,'wolf knee over-flexes '+maxFold);assert.ok(kneeIntoBody<.025,'wolf knee folds into torso '+kneeIntoBody);console.log('wolf max knee flexion',maxFold.toFixed(1),'deg; max knee rise above hip',kneeIntoBody.toFixed(3));}
  assert.ok(min>-.12,kind+' paws sink '+min);
  assert.ok(flightMax>.018,kind+' is never airborne '+flightMax);
  assert.ok(plantError<.21,kind+' stance above terrain '+plantError);
  assert.ok(maxTravel<1.10,kind+' discontinuous leg rotation '+maxTravel);
  assert.ok([...pawZ.values()].every(r=>r.max-r.min>.25),kind+' shuffles');
  console.log(kind,'footfall',order.join('-'),'min sole',min.toFixed(3),'flight',flightMax.toFixed(3),'stance error',plantError.toFixed(3),'max frame rotation',maxTravel.toFixed(3), 'paw excursion',[...pawZ.values()].map(r=>(r.max-r.min).toFixed(2)).join(', '));
  visual.dispose();
}
globalThis.fetch=native;
