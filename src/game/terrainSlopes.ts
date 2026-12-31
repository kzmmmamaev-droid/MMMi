/** The physical and visual threshold use the same heightfield triangles. */
export const MAX_WALKABLE_GRADE=Math.tan(Math.PI/6);
export const steepGrade=(grade:number)=>grade>MAX_WALKABLE_GRADE+1e-6;
type Grade=(x:number,z:number)=>number;

/** Test the foot area and sweep, independently of jump height. An actor
 * loaded from an old save on a cliff may move towards a less steep area,
 * but cannot enter a cliff from walkable ground. */
export function slopeFootprint(grade:Grade,x:number,z:number,r=.0){
  let max=grade(x,z);
  if(r>0)for(let i=0;i<8;i++){
    const a=i*Math.PI/4;max=Math.max(max,grade(x+Math.cos(a)*r,z+Math.sin(a)*r));
  }
  return max;
}
export function slopeTravelBlocked(grade:Grade,x:number,z:number,nx:number,nz:number,r:number){
  const before=slopeFootprint(grade,x,z,r),d=Math.hypot(nx-x,nz-z);
  if(d<1e-7)return false;
  const steps=Math.max(1,Math.ceil(d/.20));
  for(let i=1;i<=steps;i++){
    const t=i/steps,next=slopeFootprint(grade,x+(nx-x)*t,z+(nz-z)*t,r);
    if(steepGrade(next)&&(!steepGrade(before)||next>before+1e-5))return true;
  }
  return false;
}
