/**
 * Headless regression check on the real four skinned hero assets.
 * Run with: node --import tsx scripts/check-hero-run.ts
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HeroAvatarPose,heroScaleForModel,heroRunProfile} from '../src/game/heroAvatar';
import {fittedHandAxis} from '../src/game/handPose';
import {HERO_HEIGHT,type HeroClassId} from '../src/game/types';
import {nextSlashDirection,swordArc,type SlashDirection} from '../src/game/heroCombatPose';

function geometryOnly(kind:HeroClassId):ArrayBuffer {
  const packed=Buffer.concat([0,1,2].map(i=>readFileSync(new URL('../public/assets/heroes/'+kind+'-'+i+'.bin',import.meta.url))));
  const glb=gunzipSync(packed),jsonLength=glb.readUInt32LE(12);
  const doc=JSON.parse(glb.toString('utf8',20,20+jsonLength));
  // Browser image decoding is not needed to test the unchanged skeleton.
  delete doc.images;delete doc.textures;
  for(const material of doc.materials){
    delete material.pbrMetallicRoughness.baseColorTexture;
    delete material.pbrMetallicRoughness.metallicRoughnessTexture;
  }
  const json=JSON.stringify(doc),padded=Buffer.from(json+' '.repeat((4-Buffer.byteLength(json)%4)%4));
  const tail=glb.subarray(20+jsonLength);
  const header=Buffer.alloc(20);
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(20+padded.length+tail.length,8);
  header.writeUInt32LE(padded.length,12);header.write('JSON',16);
  return Uint8Array.from(Buffer.concat([header,padded,tail])).buffer;
}

function correlation(a:number[],b:number[]){
  const ma=a.reduce((s,n)=>s+n,0)/a.length,mb=b.reduce((s,n)=>s+n,0)/b.length;
  let xx=0,xy=0,yy=0;
  for(let i=0;i<a.length;i++){const x=a[i]-ma,y=b[i]-mb;xx+=x*x;xy+=x*y;yy+=y*y;}
  return xy/Math.sqrt(xx*yy);
}

for(const [kind,speed] of Object.entries({warrior:6.4,rogue:7.5,mage:6.6,necromancer:6.5}) as [HeroClassId,number][]){
  const scene=(await new GLTFLoader().parseAsync(geometryOnly(kind),'')).scene;
  const root=new T.Group();
  const heroScale=heroScaleForModel(scene);
  root.add(scene);
  const restHeight=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y;
  root.scale.setScalar(heroScale);
  root.updateMatrixWorld(true);
  const scaledHeight=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y;
  assert.ok(Math.abs(scaledHeight-HERO_HEIGHT)<.0001,kind+' not uniformly scaled');
  console.log(kind,'height',restHeight.toFixed(3),'->',scaledHeight.toFixed(3));
  let skin:T.SkinnedMesh|undefined;
  scene.traverse(o=>{if(o instanceof T.SkinnedMesh)skin=o;});
  assert.ok(skin,kind+' missing skinned mesh');
  const before=skin.geometry.getAttribute('position').clone();
  root.position.set(8,0,-13);root.rotation.y=.72;root.updateMatrixWorld(true);
  const pose=new HeroAvatarPose(scene,kind);
  assert.equal(skin.skeleton.bones.length,21,kind+' knee/ankle blend joints missing');
  root.updateMatrixWorld(true);skin.skeleton.update();
  let bindError=0;
  const bindVertex=new T.Vector3();
  const skinWeights=skin.geometry.getAttribute('skinWeight');
  for(let i=0;i<before.count;i++){
    let sum=0;for(let j=0;j<4;j++)sum+=skinWeights.getComponent(i,j);
    assert.ok(Math.abs(sum-1)<.00001,kind+' unnormalized skin weight');
    if(before.getY(i)>.85)continue; // hand curling is deliberate, legs are not morphed
    skin.getVertexPosition(i,bindVertex);
    bindError=Math.max(bindError,bindVertex.distanceTo(new T.Vector3().fromBufferAttribute(before,i)));
  }
  assert.ok(bindError<.0001,kind+' bind pose mesh shifted '+bindError);
  console.log(kind,'bind pose preserved, max vertex displacement',bindError.toFixed(7));
  root.position.set(0,0,0);root.rotation.y=0;root.updateMatrixWorld(true);
  const fittedLane=pose.bone('FootR').getWorldPosition(new T.Vector3()).x/heroScale*.89*2;
  // Check real mesh edges near the knee and the ankle, rather than only
  // joint angles. A valid skeleton can still produce collapsed skin.
  const legEdges:{a:number,b:number,length:number}[]=[];
  const seenEdges=new Set<string>(),index=skin.geometry.index;
  const get=(i:number)=>index?index.getX(i):i;
  for(let i=0;i<(index?.count??before.count);i+=3)for(const [a0,b0] of [[get(i),get(i+1)],[get(i+1),get(i+2)],[get(i+2),get(i)]]){
    const a=Math.min(a0,b0),b=Math.max(a0,b0),key=a+':'+b;
    if(seenEdges.has(key))continue;seenEdges.add(key);
    const y=(before.getY(a)+before.getY(b))*.5,x=(before.getX(a)+before.getX(b))*.5;
    if(y<.08||y>.84||Math.abs(x)<.035)continue;
    const length=new T.Vector3().fromBufferAttribute(before,a).distanceTo(new T.Vector3().fromBufferAttribute(before,b));
    if(length>.008)legEdges.push({a,b,length});
  }
  const posedPositions=new Float32Array(before.count*3);
  for(const side of ['L','R']){
    const hand=pose.bone('Hand'+side),joint=skin.skeleton.bones.indexOf(hand),frame=pose.grip(side);
    const pos=skin.geometry.getAttribute('position'),ix=skin.geometry.getAttribute('skinIndex'),weights=skin.geometry.getAttribute('skinWeight');
    const bind=skin.skeleton.boneInverses[joint].clone().multiply(skin.bindMatrix);
    let moved=0,maxDelta=0,maxInward=0;
    for(let i=0;i<pos.count;i++){
      let weight=0;for(let j=0;j<4;j++)if(ix.getComponent(i,j)===joint)weight+=weights.getComponent(i,j);
      if(weight<.7)continue;
      const delta=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(bind).sub(new T.Vector3().fromBufferAttribute(before,i).applyMatrix4(bind));
      if(delta.length()>.002)moved++;
      maxDelta=Math.max(maxDelta,delta.length());maxInward=Math.max(maxInward,delta.dot(frame.inward));
    }
    assert.ok(moved>10&&maxInward>.008&&maxDelta<.25,kind+' '+side+' fingers did not curve correctly');
    assert.ok(frame.center.length()>.015&&frame.center.length()<.22,kind+' invalid grip center');
    console.log(kind,side,'curled vertices',moved,'max bend',maxDelta.toFixed(3),'grip',frame.center.toArray().map(n=>n.toFixed(3)).join(','));
  }
  const vertex=new T.Vector3(),vertexCount=skin.geometry.getAttribute('position').count;
  let fullSpeedSpread=0;
  const handAxes=['L','R'].map((side,i)=>fittedHandAxis(scene,pose.bone('Hand'+side),new T.Vector3(i===0?-1:1,0,0),.55));

  for(const rate of [speed,speed*.5]){
    const leg:number[]=[],arm:number[]=[],foot:number[]=[];
    const kneeBins=Array.from({length:10},()=>[] as number[]);
    const deformation:number[]=[];
    let clear=0,opposite=0,maxArmSpeed=0,maxFootSpread=0,minGround=Infinity,maxLaneWidth=0,minLaneWidth=Infinity,minPushOff=Infinity,maxWristError=0,minThumbDot=1;
    let lastArm:T.Quaternion|undefined,lastHip:number|undefined,maxHipStep=0,lastPhase:number|undefined,cycles=0;
    let minLean=Infinity,maxLean=-Infinity,hipMin=Infinity,hipMax=-Infinity,ankleMin=Infinity,ankleMax=-Infinity;
    const pos=(n:string)=>pose.bone(n).getWorldPosition(new T.Vector3()).z/heroScale;
    for(let i=0;i<480;i++){
      pose.update(1/120,i/120,0,rate/120,0,1,1,false);
      if(i<120)continue;
      if(i%4===0){
        skin.skeleton.update();
        for(let n=0;n<vertexCount;n+=5){
          skin.getVertexPosition(n,vertex);
          minGround=Math.min(minGround,skin.localToWorld(vertex).y/heroScale);
        }
      }
      if(rate===speed&&i%24===0){
        skin.skeleton.update();
        for(let n=0;n<vertexCount;n++){skin.getVertexPosition(n,vertex);vertex.toArray(posedPositions,n*3);}
        for(const e of legEdges){
          const a=e.a*3,b=e.b*3;
          deformation.push(Math.hypot(posedPositions[a]-posedPositions[b],posedPositions[a+1]-posedPositions[b+1],posedPositions[a+2]-posedPositions[b+2])/e.length);
        }
      }
      const thigh=pose.bone('ThighL').getWorldPosition(new T.Vector3());
      const knee=pose.bone('ShinL').getWorldPosition(new T.Vector3());
      const ankle=pose.bone('FootL').getWorldPosition(new T.Vector3());
      const flexion=180-T.MathUtils.radToDeg(thigh.sub(knee).angleTo(ankle.sub(knee)));
      // Sample actual joint angles over one stride, not just the input targets.
      kneeBins[Math.floor((pose as unknown as {phase:number}).phase*10)].push(flexion);
      const phase=(pose as unknown as {phase:number}).phase;
      if(lastPhase!==undefined)cycles+=T.MathUtils.euclideanModulo(phase-lastPhase,1);lastPhase=phase;
      const neck=pose.bone('Neck').getWorldPosition(new T.Vector3()),pelvis=pose.bone('Hips').getWorldPosition(new T.Vector3());
      const axis=neck.sub(pelvis);
      const lean=T.MathUtils.radToDeg(Math.atan2(axis.z,axis.y));
      minLean=Math.min(minLean,lean);maxLean=Math.max(maxLean,lean);
      const segment=pose.bone('ShinL').getWorldPosition(new T.Vector3()).sub(pose.bone('ThighL').getWorldPosition(new T.Vector3()));
      const hipAngle=T.MathUtils.radToDeg(Math.atan2(segment.z,-segment.y));
      hipMin=Math.min(hipMin,hipAngle);hipMax=Math.max(hipMax,hipAngle);
      const footAxis=new T.Vector3(0,0,1).applyQuaternion(pose.bone('FootL').getWorldQuaternion(new T.Quaternion()));
      const footPitch=T.MathUtils.radToDeg(Math.atan2(-footAxis.y,footAxis.z));
      ankleMin=Math.min(ankleMin,footPitch);ankleMax=Math.max(ankleMax,footPitch);
      const stance=heroRunProfile(kind,rate).stance;
      if(phase>stance-.04&&phase<stance)minPushOff=Math.min(minPushOff,flexion);
      const left=pose.bone('FootL').getWorldPosition(new T.Vector3()),right=pose.bone('FootR').getWorldPosition(new T.Vector3());
      const laneWidth=(right.x-left.x)/heroScale;
      maxLaneWidth=Math.max(maxLaneWidth,laneWidth);minLaneWidth=Math.min(minLaneWidth,laneWidth);
      for(const [j,label] of ['L','R'].entries()){
        const hand=pose.bone('Hand'+label),forearm=pose.bone('Forearm'+label);
        const dir=hand.getWorldPosition(new T.Vector3()).sub(forearm.getWorldPosition(new T.Vector3())).normalize();
        const q=hand.getWorldQuaternion(new T.Quaternion());
        maxWristError=Math.max(maxWristError,T.MathUtils.radToDeg(handAxes[j].clone().applyQuaternion(q).angleTo(dir)));
        const thumb=(kind==='rogue'?new T.Vector3(0,0,1):new T.Vector3(0,1,0)).applyQuaternion(q);
        thumb.addScaledVector(dir,-thumb.dot(dir)).normalize();
        minThumbDot=Math.min(minThumbDot,thumb.dot(dir.clone().cross(new T.Vector3(1,0,0)).normalize()));
      }
      const hipY=pose.bone('Hips').position.y;
      if(lastHip!==undefined)maxHipStep=Math.max(maxHipStep,Math.abs(hipY-lastHip));
      lastHip=hipY;
      const armQ=pose.bone('UpperArmL').quaternion.clone();
      if(lastArm)maxArmSpeed=Math.max(maxArmSpeed,lastArm.angleTo(armQ)*120);
      lastArm=armQ;
      maxFootSpread=Math.max(maxFootSpread,Math.abs(pos('FootL')-pos('FootR')));
      const kneeDifference=(pos('ShinL')-pos('ThighL'))-(pos('ShinR')-pos('ThighR'));
      const handDifference=(pos('HandL')-pos('UpperArmL'))-(pos('HandR')-pos('UpperArmR'));
      const footDifference=(pos('FootL')-pos('ThighL'))-(pos('FootR')-pos('ThighR'));
      leg.push(kneeDifference);arm.push(handDifference);foot.push(footDifference);
      if(Math.abs(kneeDifference)>.08){clear++;if(kneeDifference*handDifference<0)opposite++;}
    }
    if(deformation.length){
      deformation.sort((a,b)=>a-b);
      const lo=deformation[Math.floor(deformation.length*.01)],hi=deformation[Math.floor(deformation.length*.99)],max=deformation.at(-1)!;
      const robes=kind==='mage'||kind==='necromancer';
      assert.ok(lo>.46&&hi<(robes?2.75:1.75)&&max<(robes?4.6:2.5),kind+' stretched/collapsed leg mesh '+[lo,hi,max]);
      console.log(kind,'skin edge length ratios p01/p99/max',lo.toFixed(3),hi.toFixed(3),max.toFixed(3));
    }
    const flexion=kneeBins.map(bin=>bin.reduce((sum,n)=>sum+n,0)/bin.length);
    console.log(kind,rate,'trunk lean',minLean.toFixed(1),maxLean.toFixed(1),'hip swing',hipMin.toFixed(1),hipMax.toFixed(1),'foot roll',ankleMin.toFixed(1),ankleMax.toFixed(1));
    assert.ok(minLean>8&&maxLean<23,kind+' unnatural trunk lean');
    assert.ok(hipMin<-13&&hipMax>20,kind+' restricted hip movement');
    assert.ok(ankleMin<-7&&ankleMax>27,kind+' no foot rollover');
    assert.ok(kneeBins.flat().every(n=>n>15&&n<111),kind+' hyperextended or overflexed knee');
    assert.ok(minPushOff>=16&&minPushOff<30,kind+' rear leg stays bent at push-off '+minPushOff);
    assert.ok(Math.max(flexion[1],flexion[2])>flexion[0]&&Math.max(flexion[1],flexion[2])>37,kind+' missing stance compression');
    assert.ok(flexion[5]>53&&flexion[6]>(rate===speed?83:69),kind+' missing heel recovery');
    assert.ok(flexion[9]>=19&&flexion[9]<38,kind+' terminal swing does not extend naturally');
    assert.ok(maxLaneWidth<fittedLane+.035&&minLaneWidth>fittedLane-.035,kind+' wide or crossing feet '+minLaneWidth+' '+maxLaneWidth);
    assert.ok(maxWristError<1&&minThumbDot>.97,kind+' twisted wrist '+maxWristError+' '+minThumbDot);
    console.log(kind,'knee flexion by stride decile',flexion.map(Math.round),'minimum',Math.min(...kneeBins.flat()).toFixed(1),'push-off',minPushOff.toFixed(1),'foot lanes',minLaneWidth.toFixed(3),maxLaneWidth.toFixed(3),'wrist error',maxWristError.toFixed(2));
    const score=correlation(leg,arm),footScore=correlation(foot,arm);
    assert.ok(score<-.90,kind+' knee/hand phase correlation: '+score);
    assert.ok(opposite/clear>.98,kind+' contralateral lead mismatch');
    assert.ok(maxHipStep<.030,kind+' discontinuous pelvis motion: '+maxHipStep);
    assert.ok(maxArmSpeed<10,kind+' abrupt shoulder rotation: '+maxArmSpeed);
    assert.ok(minGround>-.035,kind+' model penetrates terrain: '+minGround);
    if(rate===speed){
      fullSpeedSpread=maxFootSpread;
      const stepsPerSecond=2*cycles/(359/120);
      assert.ok(stepsPerSecond<4.8,kind+' fast run cadence too high '+stepsPerSecond);
      assert.ok(maxFootSpread>1.0,kind+' fast stride too narrow '+maxFootSpread);
      console.log(kind,'steps/s',stepsPerSecond.toFixed(2));
    }
    else assert.ok(fullSpeedSpread>maxFootSpread*1.15,kind+' running stride not longer than slow stride');
    console.log(kind,rate.toFixed(2),'knee/hand',score.toFixed(3),'foot/hand',footScore.toFixed(3),'opposite lead',opposite+'/'+clear,'max foot spread',maxFootSpread.toFixed(3),'arm range',(Math.max(...arm)-Math.min(...arm)).toFixed(3),'peak arm speed',maxArmSpeed.toFixed(2),'min ground',minGround.toFixed(3),'max hip jump',maxHipStep.toFixed(4));
  }
  // Gear bonuses can push speed well above the initial class maximum.
  // The added speed should mostly become longer strides, not frantic steps.
  for(const boosted of [speed*1.40,speed*3,speed*3*1.40]){
  let previousPhase:number|undefined,boostCycles=0,boostSpread=0,boostGround=Infinity,boostKneeMin=180,boostKneeMax=0;
  for(let i=0;i<360;i++){
    pose.update(1/120,i/120,0,boosted/120,0,1,1,false);
    if(i<120)continue;
    const phase=(pose as unknown as {phase:number}).phase;
    if(previousPhase!==undefined)boostCycles+=T.MathUtils.euclideanModulo(phase-previousPhase,1);previousPhase=phase;
    const left=pose.bone('FootL').getWorldPosition(new T.Vector3()),right=pose.bone('FootR').getWorldPosition(new T.Vector3());
    boostSpread=Math.max(boostSpread,Math.abs(left.z-right.z)/heroScale);
    for(const side of ['L','R']){
      const hip=pose.bone('Thigh'+side).getWorldPosition(new T.Vector3()),knee=pose.bone('Shin'+side).getWorldPosition(new T.Vector3()),ankle=pose.bone('Foot'+side).getWorldPosition(new T.Vector3());
      const flexion=180-T.MathUtils.radToDeg(hip.sub(knee).angleTo(ankle.sub(knee)));
      boostKneeMin=Math.min(boostKneeMin,flexion);boostKneeMax=Math.max(boostKneeMax,flexion);
    }
    if(i%8===0){skin.skeleton.update();for(let n=0;n<vertexCount;n+=9){skin.getVertexPosition(n,vertex);boostGround=Math.min(boostGround,skin.localToWorld(vertex).y/heroScale);}}
  }
  const boostSteps=2*boostCycles/(239/120);
  assert.ok(boostSteps<5.2&&boostSpread>fullSpeedSpread*.95,kind+' boosted gait too short or too fast '+[boostSteps,boostSpread]);
  assert.ok(boostKneeMin>15&&boostKneeMax<111&&boostGround>-.035,kind+' boosted gait unstable '+[boostKneeMin,boostKneeMax,boostGround]);
  console.log(kind,'boosted speed',boosted.toFixed(2),'steps/s',boostSteps.toFixed(2),'spread',boostSpread.toFixed(3),'ground',boostGround.toFixed(3));
  }
  for(let i=0;i<120;i++){
    const yaw=i*.031,dt=.05;root.rotation.y=yaw;root.updateMatrixWorld(true);
    pose.update(dt,i*dt,Math.sin(yaw)*speed*dt,Math.cos(yaw)*speed*dt,yaw,1,1,false);
    const front=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw));
    for(const side of ['L','R']){
      const hip=pose.bone('Thigh'+side).getWorldPosition(new T.Vector3()),
        knee=pose.bone('Shin'+side).getWorldPosition(new T.Vector3()),
        ankle=pose.bone('Foot'+side).getWorldPosition(new T.Vector3());
      const axis=ankle.clone().sub(hip).normalize();
      const pole=knee.clone().sub(hip);pole.addScaledVector(axis,-pole.dot(axis));
      assert.ok(pole.dot(front)>0,kind+' knee inverted while turning at 20fps');
      const footForward=new T.Vector3(0,0,1).applyQuaternion(pose.bone('Foot'+side).getWorldQuaternion(new T.Quaternion()));
      assert.ok(footForward.dot(front)>.65,kind+' boot twisted while turning');
    }
  }
  root.rotation.y=0;root.updateMatrixWorld(true);
  if(kind==='warrior'&&process.env.HERO_RUN_PREVIEW){
    // Inspect the actual skinned silhouette from the side in six gait phases.
    const frames:unknown[]=[],phases=[.015,.15,.33,.48,.66,.92];
    const indexes=skin.geometry.index?Array.from(skin.geometry.index.array):Array.from({length:vertexCount},(_,i)=>i);
    for(const phase of phases){
      (pose as unknown as {phase:number}).phase=phase;
      // Refine pelvic inertia at a frozen cycle phase for a stable snapshot.
      for(let i=0;i<30;i++){
        (pose as unknown as {phase:number}).phase=phase;
        pose.update(1/120,i/120,0,speed/120,0,1,1,false);
      }
      skin.skeleton.update();
      const p:number[]=[];
      for(let i=0;i<vertexCount;i++){
        skin.getVertexPosition(i,vertex);p.push(...skin.localToWorld(vertex).toArray());
      }
      const joints=Object.fromEntries(['Hips','Spine','Chest','Neck','Head','UpperArmL','ForearmL','HandL','UpperArmR','ForearmR','HandR','ThighL','ShinL','FootL','ThighR','ShinR','FootR'].map(name=>[name,pose.bone(name).getWorldPosition(new T.Vector3()).toArray()]));
      frames.push({phase,p,joints});
    }
    writeFileSync('/tmp/hero-gait-preview.json',JSON.stringify({indexes,frames}));
  }
  if(kind==='warrior'){
    // Same weapon-to-hand orientation as mountHeroAvatar. Test both arcs on
    // the real bones, independently of the damage combo.
    for(let i=0;i<60;i++)pose.update(1/60,i/60,0,0,0,1,1,false);
    const hand=pose.bone('HandR');
    const grip=hand.getWorldQuaternion(new T.Quaternion()).invert().multiply(scene.getWorldQuaternion(new T.Quaternion()));
    grip.premultiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1).applyQuaternion(grip),pose.grip().axis));
    pose.setSwordGripOffset(grip);
    const tip=(p:number,dir:SlashDirection)=>{
      pose.update(1/120,0,0,0,0,p,1,false,0,false,false,dir);
      return hand.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,0,1.32*heroScale).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion()).multiply(grip)));
    };
    for(const dir of [-1,1] as const){
      for(let i=0;i<36;i++)pose.update(1/120,i/120,0,0,0,1,1,false);
      const samples:T.Vector3[]=[];
      let last=tip(0,dir),maxJump=0,maxAt=0;
      for(let i=1;i<=44;i++){
        const point=tip(i/44,dir);
        if([9,13,19,24,32].includes(i))samples.push(point.clone());
        if(last.distanceTo(point)>maxJump){maxJump=last.distanceTo(point);maxAt=i/44;}last=point;
        assert.ok(point.y>.12,'blade hits the ground');
      }
      console.log('sword direction',dir,'tip samples',samples.map(v=>v.toArray().map(n=>Number(n.toFixed(2)))));
      assert.ok(dir*(samples[0].x-samples[4].x)>1.4,'blade did not travel across body');
      assert.ok(samples[2].z>0.6,'blade does not pass in front of warrior at hit');
      assert.ok(samples.every(v=>Number.isFinite(v.length())), 'invalid sword pose');
      console.log('sword peak 120Hz tip step',maxJump.toFixed(3),'at',maxAt.toFixed(2));
      assert.ok(maxJump<.86,'blade path snaps '+maxJump);
    }
    assert.equal(nextSlashDirection(1,.2),-1);
    assert.equal(nextSlashDirection(-1,.2),1);
    assert.equal(nextSlashDirection(1,.9),1);
    assert.equal(swordArc(0,1).weight,0);assert.equal(swordArc(1,1).weight,0);
  }

}
