/**
 * Headless regression check on the real four skinned hero assets.
 * Run with: node --import tsx scripts/check-hero-run.ts
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {HeroAvatarPose} from '../src/game/heroAvatar';
import {fittedHandAxis} from '../src/game/handPose';
import {HERO_MODEL_SCALE,type HeroClassId} from '../src/game/types';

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
  root.add(scene);
  const restHeight=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y;
  root.scale.setScalar(HERO_MODEL_SCALE);
  root.updateMatrixWorld(true);
  const scaledHeight=new T.Box3().setFromObject(scene,true).getSize(new T.Vector3()).y;
  assert.ok(Math.abs(scaledHeight/restHeight-1.30)<.0001,kind+' not uniformly scaled');
  console.log(kind,'height',restHeight.toFixed(3),'->',scaledHeight.toFixed(3));
  const pose=new HeroAvatarPose(scene,kind);
  let skin:T.SkinnedMesh|undefined;
  scene.traverse(o=>{if(o instanceof T.SkinnedMesh)skin=o;});
  assert.ok(skin,kind+' missing skinned mesh');
  const vertex=new T.Vector3(),vertexCount=skin.geometry.getAttribute('position').count;
  let fullSpeedSpread=0;
  const handAxes=['L','R'].map((side,i)=>fittedHandAxis(scene,pose.bone('Hand'+side),new T.Vector3(i===0?-1:1,0,0),.55));
  const stanceAtFull=kind==='rogue'?.34:.35;
  for(const rate of [speed,speed*.5]){
    const leg:number[]=[],arm:number[]=[],foot:number[]=[];
    const kneeBins=Array.from({length:10},()=>[] as number[]);
    let clear=0,opposite=0,maxArmSpeed=0,maxFootSpread=0,minGround=Infinity,maxLaneWidth=0,minLaneWidth=Infinity,minPushOff=Infinity,maxWristError=0,minThumbDot=1;
    let lastArm:T.Quaternion|undefined,lastHip:number|undefined,maxHipStep=0;
    const pos=(n:string)=>pose.bone(n).getWorldPosition(new T.Vector3()).z/HERO_MODEL_SCALE;
    for(let i=0;i<480;i++){
      pose.update(1/120,i/120,0,rate/120,0,1,1,false);
      if(i<120)continue;
      if(i%4===0){
        skin.skeleton.update();
        for(let n=0;n<vertexCount;n+=5){
          skin.getVertexPosition(n,vertex);
          minGround=Math.min(minGround,skin.localToWorld(vertex).y/HERO_MODEL_SCALE);
        }
      }
      const thigh=pose.bone('ThighL').getWorldPosition(new T.Vector3());
      const knee=pose.bone('ShinL').getWorldPosition(new T.Vector3());
      const ankle=pose.bone('FootL').getWorldPosition(new T.Vector3());
      const flexion=180-T.MathUtils.radToDeg(thigh.sub(knee).angleTo(ankle.sub(knee)));
      // Sample actual joint angles over one stride, not just the input targets.
      kneeBins[Math.floor((pose as unknown as {phase:number}).phase*10)].push(flexion);
      const phase=(pose as unknown as {phase:number}).phase;
      const stance=rate===speed?stanceAtFull:T.MathUtils.lerp(.38,stanceAtFull,T.MathUtils.smoothstep(rate,0,6.4));
      if(phase>stance-.04&&phase<stance)minPushOff=Math.min(minPushOff,flexion);
      const left=pose.bone('FootL').getWorldPosition(new T.Vector3()),right=pose.bone('FootR').getWorldPosition(new T.Vector3());
      const laneWidth=(right.x-left.x)/HERO_MODEL_SCALE;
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
    const flexion=kneeBins.map(bin=>bin.reduce((sum,n)=>sum+n,0)/bin.length);
    assert.ok(kneeBins.flat().every(n=>n>4&&n<100),kind+' hyperextended or overflexed knee');
    assert.ok(minPushOff<(rate===speed?11:17),kind+' rear leg stays bent at push-off '+minPushOff);
    assert.ok(Math.max(flexion[1],flexion[2])>flexion[0]&&Math.max(flexion[1],flexion[2])>28,kind+' missing stance compression');
    assert.ok(flexion[5]>60&&flexion[6]>80,kind+' missing heel recovery');
    assert.ok(flexion[9]<32,kind+' terminal swing does not extend naturally');
    assert.ok(maxLaneWidth<.28&&minLaneWidth>.17,kind+' wide or crossing feet '+minLaneWidth+' '+maxLaneWidth);
    assert.ok(maxWristError<1&&minThumbDot>.97,kind+' twisted wrist '+maxWristError+' '+minThumbDot);
    console.log(kind,'knee flexion by stride decile',flexion.map(Math.round),'minimum',Math.min(...kneeBins.flat()).toFixed(1),'push-off',minPushOff.toFixed(1),'foot lanes',minLaneWidth.toFixed(3),maxLaneWidth.toFixed(3),'wrist error',maxWristError.toFixed(2));
    const score=correlation(leg,arm),footScore=correlation(foot,arm);
    assert.ok(score<-.90,kind+' knee/hand phase correlation: '+score);
    assert.ok(opposite/clear>.98,kind+' contralateral lead mismatch');
    assert.ok(maxHipStep<.030,kind+' discontinuous pelvis motion: '+maxHipStep);
    assert.ok(maxArmSpeed<10,kind+' abrupt shoulder rotation: '+maxArmSpeed);
    assert.ok(minGround>-.035,kind+' model penetrates terrain: '+minGround);
    if(rate===speed)fullSpeedSpread=maxFootSpread;
    else assert.ok(fullSpeedSpread>maxFootSpread*1.15,kind+' running stride not longer than slow stride');
    console.log(kind,rate.toFixed(2),'knee/hand',score.toFixed(3),'foot/hand',footScore.toFixed(3),'opposite lead',opposite+'/'+clear,'max foot spread',maxFootSpread.toFixed(3),'arm range',(Math.max(...arm)-Math.min(...arm)).toFixed(3),'peak arm speed',maxArmSpeed.toFixed(2),'min ground',minGround.toFixed(3),'max hip jump',maxHipStep.toFixed(4));
  }
}
