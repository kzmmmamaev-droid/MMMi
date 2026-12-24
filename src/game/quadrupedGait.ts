import {MathUtils as M} from 'three';
import {locomotionCadence} from './locomotionCadence';

export type Quadruped='wolf'|'bear';
export const isQuadruped=(kind:string):kind is Quadruped=>kind==='wolf'||kind==='bear';
type Side='L'|'R';
type Foot='HL'|'HR'|'FL'|'FR';
type Offsets=Record<Foot,number>;
const walk:Offsets={HL:0,HR:.5,FL:.25,FR:.75};
const trot:Offsets={HL:0,HR:.5,FL:.5,FR:0};
// Bears load the hind pair then the front pair, with a staggered canter.
const runningWalk:Offsets={HL:0,HR:.38,FL:.26,FR:.64};
const rotary:Offsets={HL:0,HR:.14,FL:.56,FR:.40};
const transverse:Offsets={HL:0,HR:.14,FL:.40,FR:.54};
const blendPhase=(a:number,b:number,w:number)=>a+(M.euclideanModulo(b-a+.5,1)-.5)*w;

/** Dimensionless maximum stride length is measured in standing heights.
 * The actual step length is derived from world travel and natural cadence.
 * Wolf rotary gallop, bear transverse gallop and heavy weight transfer. */
export function quadrupedProfile(kind:Quadruped,travel:number,strideRatio?:number){
  const t=M.clamp(travel,0,1),bear=kind==='bear';
  const active=M.smoothstep(t,0,.115);
  const mid=M.smoothstep(t,.12,bear?.40:.35);
  const gallop=M.smoothstep(t,bear?.37:.43,bear?.77:.76);
  const stride=M.lerp(M.lerp(.14,bear?.74:.81,active),bear?1.22:1.55,mid);
  const maxDistance=M.lerp(stride,bear?2.16:2.86,gallop);
  const distance=M.clamp(strideRatio??maxDistance,.035,maxDistance);
  const duty=M.lerp(M.lerp(.66,bear?.56:.49,mid),bear?.27:.23,gallop);
  const offsets={} as Offsets;
  const intermediate=bear?runningWalk:trot,fast=bear?transverse:rotary;
  for(const key of Object.keys(walk) as Foot[]){
    offsets[key]=M.euclideanModulo(blendPhase(blendPhase(walk[key],intermediate[key],mid),fast[key],gallop),1);
  }
  return {kind,active,mid,gallop,distance,maxDistance,duty,offsets};
}
export function quadrupedGait(speed:number,height:number,kind:Quadruped){
  height=Math.max(.35,height);
  const travel=M.clamp(Math.max(0,speed)/height/(kind==='wolf'?4.8:3.0),0,1);
  const profile=quadrupedProfile(kind,travel);
  const cadence=locomotionCadence(speed,height*profile.maxDistance,height/1.26);
  const strideRatio=cadence.distance/height;
  return {...profile,...cadence,travel,strideRatio};
}
const smoother=(u:number)=>u*u*u*(10+u*(-15+6*u));
// Ease just the outer 7% of the stance to remove the toe-off velocity
// discontinuity, then travel almost linearly through loaded contact.
function groundProgress(u:number){
  const edge=.07,normal=1-edge;
  if(u<edge)return u*u/(2*edge*normal);
  if(u>1-edge)return 1-(1-u)*(1-u)/(2*edge*normal);
  return (u-edge*.5)/normal;
}

/** No Hermite overshoot: previously a paw first shot backwards, passed the
 * IK limit, then snapped forward. Both swing endpoints now have zero
 * velocity and acceleration is rounded to a continuous contact transition. */
export function quadrupedFoot(profile:ReturnType<typeof quadrupedProfile>,phase:number,front:boolean,side:Side,height:number){
  const key=(front?'F':'H')+side as Foot;
  const q=M.euclideanModulo(phase-profile.offsets[key],1),duty=profile.duty;
  const stance=q<duty,u=stance?q/duty:(q-duty)/(1-duty);
  const stride=profile.distance*height,reach=stride*duty*.5;
  let z=reach*(1-2*groundProgress(u)),lift=0;
  let pitch=0;
  const bear=profile.kind==='bear',pitchScale=bear?.48:.76;
  if(stance){
    pitch=pitchScale*(.25*smoother(M.clamp((u-.62)/.38,0,1))-.12*(1-smoother(M.clamp(u/.22,0,1))));
  }else{
    z=reach*(2*smoother(u)-1);
    const arc=Math.sin(Math.PI*u);
    const amplitude=M.lerp(M.lerp(.06,.12,profile.mid),bear?.19:.152,profile.gallop);
    lift=height*amplitude*arc*arc*(front?1:1.03);
    pitch=pitchScale*(M.lerp(.25,-.12,smoother(u))+.22*arc*arc*(1-u));
  }
  return {stance,u,z:z*profile.active,lift:lift*profile.active,pitch:pitch*profile.active};
}
export function quadrupedBody(profile:ReturnType<typeof quadrupedProfile>,phase:number,height:number){
  const {kind,active,gallop}=profile,bear=kind==='bear';
  const gather=Math.cos(2*Math.PI*(phase-.92));
  const feet=[quadrupedFoot(profile,phase,true,'L',height),quadrupedFoot(profile,phase,true,'R',height),
    quadrupedFoot(profile,phase,false,'L',height),quadrupedFoot(profile,phase,false,'R',height)];
  const airborne=feet.every(f=>!f.stance)&&active>.9;
  const flight=airborne?Math.min(...feet.map(f=>f.lift)):0;
  const load=(f:typeof feet[number])=>f.stance?Math.sin(Math.PI*f.u)**2:0;
  const front=(load(feet[0])+load(feet[1]))*.5,hind=(load(feet[2])+load(feet[3]))*.5;
  const transfer=front-hind;
  // Large ursids shift the centre of mass between shoulder and haunches.
  // Positive pitch compresses the forequarters as the front paws land.
  const rock=bear?(M.lerp(.06,.205,gallop)*transfer+.047*gallop*Math.cos(2*Math.PI*(phase-.63)))*active:
    .075*gallop*Math.sin(phase*Math.PI*2);
  const bob=(bear?.019:.018)*Math.cos(phase*Math.PI*4)*active;
  const y=height*(-(bear?.063:.028)*active-(bear?.045:.044)*gallop+bob-(bear?.027:.012)*(front+hind))+flight*(bear?.80:.65);
  return {airborne,gather,y,flight,pitch:rock,transfer,
    roll:(bear?.042:.014)*Math.sin(phase*Math.PI*2)*active*(1-.65*gallop)};
}

// Shared analytic solution for the procedural (non-skinned) fallbacks.
// Elbows point backwards; rear knees point forwards.
export function solveQuadrupedLeg(y:number,z:number,a:number,b:number,front:boolean){
  const max=Math.sqrt(a*a+b*b+2*a*b*Math.cos(.26));
  const min=Math.sqrt(a*a+b*b+2*a*b*Math.cos(1.92));
  const d=M.clamp(Math.hypot(y,z),min,Math.max(min+.001,max));
  const k=d/Math.max(.0001,Math.hypot(y,z));y*=k;z*=k;
  const ny=y/d,nz=z/d,along=(a*a+d*d-b*b)/(2*d);
  const bend=Math.sqrt(Math.max(0,a*a-along*along))*(front?1:-1);
  const ky=ny*along-nz*bend,kz=nz*along+ny*bend;
  const upper=Math.atan2(-kz,-ky),lower=Math.atan2(-(z-kz),-(y-ky));
  return {upper,lower:lower-upper,paw:-lower};
}
