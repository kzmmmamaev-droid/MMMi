import * as T from 'three';

const fittedAxes=new WeakMap<T.BufferGeometry,Map<string,T.Vector3>>();
const curledHands=new WeakMap<T.BufferGeometry,Map<string,HandGrip>>();
export type HandGrip={center:T.Vector3,axis:T.Vector3,inward:T.Vector3};

/**
 * Match the anatomical hand frame to the forearm, independent of the
 * rig's original local axes. Thumb points forward with the arms at rest,
 * and up when the forearm swings forward. The broad palm faces the body.
 */
export function alignRelaxedHand(
  hand:T.Bone,forearm:T.Bone,body:T.Quaternion,
  fingerAxis:T.Vector3,thumbAxis:T.Vector3,side:number,gesture=0,
){
  const wrist=hand.getWorldPosition(new T.Vector3());
  const elbow=forearm.getWorldPosition(new T.Vector3());
  const direction=wrist.sub(elbow);
  if(direction.lengthSq()<1e-8)return;
  direction.normalize();
  const lateral=new T.Vector3(1,0,0).applyQuaternion(body);
  const desiredThumb=direction.clone().cross(lateral);
  if(desiredThumb.lengthSq()<.004){
    desiredThumb.set(0,1,0).applyQuaternion(body);
    desiredThumb.addScaledVector(direction,-desiredThumb.dot(direction));
  }
  desiredThumb.normalize().applyAxisAngle(direction,gesture*side);
  const base=new T.Quaternion().setFromUnitVectors(fingerAxis.clone().normalize(),direction);
  const thumb=thumbAxis.clone().applyQuaternion(base);
  thumb.addScaledVector(direction,-thumb.dot(direction)).normalize();
  const angle=Math.atan2(direction.dot(thumb.clone().cross(desiredThumb)),thumb.dot(desiredThumb));
  const world=new T.Quaternion().setFromAxisAngle(direction,angle).multiply(base);
  hand.quaternion.copy(hand.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
  hand.updateWorldMatrix(true,true);
}

/** Estimate the longitudinal palm axis from the actual mesh in bind space.
 * Some villagers' mesh hands were fitted off-axis (especially the apron
 * model); relying solely on the bone's Y axis preserves that sideways bend.
 * Calibrate once at model load, without changing skin weights or bind pose.
 */
export function fittedHandAxis(model:T.Object3D,hand:T.Bone,nominal:T.Vector3,amount:number){
  const points:T.Vector3[]=[];
  let cached:T.Vector3|undefined;
  const geometries:T.BufferGeometry[]=[];
  model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return;
    const joint=o.skeleton.bones.indexOf(hand);
    if(joint<0)return;
    geometries.push(o.geometry);
    const saved=fittedAxes.get(o.geometry)?.get(hand.name);if(saved){cached=saved;return;}
    const pos=o.geometry.getAttribute('position'),indices=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');
    if(!indices||!weights)return;
    for(let i=0;i<pos.count;i++)for(let j=0;j<4;j++){
      if(indices.getComponent(i,j)!==joint||weights.getComponent(i,j)<.72)continue;
      points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[joint]));
      break;
    }
  });
  if(cached)return cached.clone();
  if(points.length<8)return nominal.clone();
  const axis=nominal.clone().normalize();
  const extent=Math.max(...points.map(p=>p.dot(axis)));
  if(extent<.035)return axis;
  const tip=new T.Vector3();let count=0;
  for(const p of points)if(p.dot(axis)>.77*extent){tip.add(p);count++;}
  if(count<4||tip.lengthSq()<1e-8)return axis;
  axis.lerp(tip.normalize(),amount).normalize();
  for(const geo of geometries){
    let map=fittedAxes.get(geo);if(!map){map=new Map();fittedAxes.set(geo,map);}
    map.set(hand.name,axis.clone());
  }
  return axis;
}

/** Curve the original fingers in bind space. These supplied skin rigs have
 * wrist bones but no finger joints. Bend across the palm, preserve wrist
 * weights, UVs and original normals; shared meshes are only changed once. */
export function curveHand(model:T.Object3D,hand:T.Bone,fingers:T.Vector3,thumb:T.Vector3,side:number,holding=false):HandGrip{
  const axis=fingers.clone().normalize();
  const across=thumb.clone().addScaledVector(axis,-thumb.dot(axis)).normalize();
  const inward=axis.clone().cross(across).multiplyScalar(side).normalize();
  let grip:HandGrip={center:axis.clone().multiplyScalar(.055).addScaledVector(inward,.025),axis:across,inward};
  model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return;
    const joint=o.skeleton.bones.indexOf(hand);if(joint<0)return;
    const geo=o.geometry;
    const cached=curledHands.get(geo)?.get(hand.name);if(cached){grip=cached;return;}
    const pos=geo.getAttribute('position'),indices=geo.getAttribute('skinIndex'),weights=geo.getAttribute('skinWeight'),normals=geo.getAttribute('normal');
    if(!indices||!weights)return;
    const toHand=o.skeleton.boneInverses[joint].clone().multiply(o.bindMatrix);
    const toMesh=toHand.clone().invert();
    const localNormals=new T.Matrix3().getNormalMatrix(toHand),meshNormals=new T.Matrix3().getNormalMatrix(toMesh);
    const samples:{i:number,p:T.Vector3,w:number,t:number}[]=[];
    for(let i=0;i<pos.count;i++){
      let weight=0;for(let j=0;j<4;j++)if(indices.getComponent(i,j)===joint)weight+=weights.getComponent(i,j);
      if(weight<.42)continue;
      const p=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(toHand);
      samples.push({i,p,w:weight,t:p.dot(axis)});
    }
    const ends=samples.filter(p=>p.w>.75).map(p=>p.t).sort((a,b)=>a-b);
    const length=ends[Math.floor(ends.length*.98)]??0;
    if(length<.025||samples.length<8)return;
    const start=length*(holding?.31:.43),bendLength=length-start,angle=holding?1.48:1.04,R=bendLength/angle;
    const center=new T.Vector3();let count=0;
    for(const {p,t,w} of samples)if(w>.72&&t>length*.28&&t<length*.56){center.add(p);count++;}
    if(count)center.multiplyScalar(1/count);
    else center.copy(axis).multiplyScalar(start);
    center.addScaledVector(axis,start-center.dot(axis));
    // Shaft sits in the hollow created by the curled fingers.
    grip={center:center.clone().addScaledVector(axis,length*.08).addScaledVector(inward,R*.72),axis:across.clone(),inward:inward.clone()};
    const originH=center.dot(inward),bendAxis=axis.clone().cross(inward).normalize();
    const n=new T.Vector3();
    for(const {i,p,w,t} of samples){
      if(t<=start)continue;
      // Preserve the thumb and palm base; gradually curl the distal fingers.
      const influence=T.MathUtils.smoothstep(w,.42,.90);
      const theta=Math.min(angle*1.12,(t-start)/R)*influence;
      const h=p.dot(inward)-originH;
      const at=t-start;
      const curveRadius=at/Math.max(theta,1e-6);
      if(theta<1e-5)continue;
      p.addScaledVector(axis,(curveRadius-h)*Math.sin(theta)-at);
      p.addScaledVector(inward,curveRadius*(1-Math.cos(theta))+h*(Math.cos(theta)-1));
      p.applyMatrix4(toMesh);pos.setXYZ(i,p.x,p.y,p.z);
      if(normals){
        n.fromBufferAttribute(normals,i).applyMatrix3(localNormals).normalize().applyAxisAngle(bendAxis,theta).applyMatrix3(meshNormals).normalize();
        normals.setXYZ(i,n.x,n.y,n.z);
      }
    }
    pos.needsUpdate=true;if(normals)normals.needsUpdate=true;geo.computeBoundingSphere();
    let map=curledHands.get(geo);if(!map){map=new Map();curledHands.set(geo,map);}
    map.set(hand.name,grip);
  });
  return grip;
}
