import * as T from 'three';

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
  model.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return;
    const joint=o.skeleton.bones.indexOf(hand);
    if(joint<0)return;
    const pos=o.geometry.getAttribute('position'),indices=o.geometry.getAttribute('skinIndex'),weights=o.geometry.getAttribute('skinWeight');
    if(!indices||!weights)return;
    for(let i=0;i<pos.count;i++)for(let j=0;j<4;j++){
      if(indices.getComponent(i,j)!==joint||weights.getComponent(i,j)<.72)continue;
      points.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[joint]));
      break;
    }
  });
  if(points.length<8)return nominal.clone();
  const axis=nominal.clone().normalize();
  const extent=Math.max(...points.map(p=>p.dot(axis)));
  if(extent<.035)return axis;
  const tip=new T.Vector3();let count=0;
  for(const p of points)if(p.dot(axis)>.77*extent){tip.add(p);count++;}
  if(count<4||tip.lengthSq()<1e-8)return axis;
  return axis.lerp(tip.normalize(),amount).normalize();
}
