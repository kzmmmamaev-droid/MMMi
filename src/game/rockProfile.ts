import * as T from 'three';

/** Sculpt the upper half of the source mesh into a gently flattened crown.
 * Preserve the original footprint, UVs and authored normal seams. The
 * exponential shoulder has no sharp crease or protruding spike. */
const shoulder=.48,softness=.18;
const crownMax=shoulder+softness*(1-Math.exp(-(1-shoulder)/softness));
export function crownProfile(y:number){
  const upper=Math.max(0,y-shoulder);
  return {y:(y<=shoulder?y:shoulder+softness*(1-Math.exp(-upper/softness)))/crownMax,
    derivative:(y<=shoulder?1:Math.exp(-upper/softness))/crownMax};
}
export function roundRockCrown(geometry:T.BufferGeometry){
  const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal');
  for(let i=0;i<p.count;i++){
    const profile=crownProfile(p.getY(i));
    p.setY(i,profile.y);
    // Inverse transpose of the local vertical deformation, not a fresh
    // normal average across duplicated UV vertices.
    if(n){const x=n.getX(i),y=n.getY(i)/profile.derivative,z=n.getZ(i),len=Math.hypot(x,y,z)||1;n.setXYZ(i,x/len,y/len,z/len);}
  }
  p.needsUpdate=true;if(n)n.needsUpdate=true;else geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
}
