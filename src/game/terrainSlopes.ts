export const MAX_WALKABLE_GRADE=Math.tan(50*Math.PI/180);
export const steepGrade=(grade:number)=>grade>MAX_WALKABLE_GRADE+1e-6;
type Grade=(x:number,z:number)=>number;
export function slopeFootprint(grade:Grade,x:number,z:number,r=.0){
  let max=grade(x,z);
  if(r>0)for(let i=0;i<8;i++){
    const a=i*Math.PI/4;max=Math.max(max,grade(x+Math.cos(a)*r,z+Math.sin(a)*r));
  }
  return max;
}
/** Traverse along the actual slope, not a blocking ring around it. Descents
 * and traverses are always possible; uphill grades above 50° need a jump.
 * An airborne hero may clear any rise below their absolute foot height. */
export function slopeTravelBlocked(grade:Grade,x:number,z:number,nx:number,nz:number,r:number,height?:Grade,airY?:number){
  const d=Math.hypot(nx-x,nz-z);
  if(d<1e-7)return false;
  const steps=Math.max(1,Math.ceil(d/.15));
  let prev=height?.(x,z)??0;
  for(let i=1;i<=steps;i++){
    const t=i/steps,u=x+(nx-x)*t,v=z+(nz-z)*t;
    if(height){
      const next=height(u,v),rise=next-prev;
      if(rise>1e-5){
        if(airY!==undefined){
          if(next>airY+.035)return true;
        }else if(steepGrade(grade(u,v))&&rise/(d/steps)>MAX_WALKABLE_GRADE+1e-5)return true;
      }
      prev=next;
    }else if(steepGrade(slopeFootprint(grade,u,v,r)))return true;
  }
  return false;
}
