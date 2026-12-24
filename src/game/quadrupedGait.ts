import {MathUtils as M} from 'three';

export type Quadruped='wolf'|'bear';
export const isQuadruped=(kind:string):kind is Quadruped=>kind==='wolf'||kind==='bear';
type Side='L'|'R';
type Foot='HL'|'HR'|'FL'|'FR';
type Offsets=Record<Foot,number>;
const walk:Offsets={HL:0,HR:.5,FL:.25,FR:.75};
const trot:Offsets={HL:0,HR:.5,FL:.5,FR:0};
const runningWalk:Offsets={HL:0,HR:.5,FL:.20,FR:.70};
// Wolf: rotary gallop -- left hind, right hind, right fore, left fore.
// Bear: transverse gallop -- left hind, right hind, left fore, right fore.
const rotary:Offsets={HL:0,HR:.13,FL:.53,FR:.38};
const transverse:Offsets={HL:0,HR:.16,FL:.34,FR:.50};
const blendPhase=(a:number,b:number,w:number)=>a+(M.euclideanModulo(b-a+.5,1)-.5)*w;

/** Dimensionless stride length is measured in the animal's standing heights.
 * Footfall phases follow the actual limb order rather than four sine waves.
 * Wolves trot at intermediate speed; bears use a running walk before canter.
 * References: Shine et al. 2015 doi:10.1242/jeb.121806; Biancardi & Minetti
 * 2012 (rotary/transverse gallop); J Anat 2023 doi:10.1111/joa.13955.
 */
export function quadrupedProfile(kind:Quadruped,travel:number){
  const t=M.clamp(travel,0,1),bear=kind==='bear';
  const active=M.smoothstep(t,0,.115);
  const mid=M.smoothstep(t,.13,bear?.40:.35);
  const gallop=M.smoothstep(t,bear?.43:.47,bear?.78:.76);
  const stride=M.lerp(M.lerp(.14,bear?.66:.73,active),bear?1.00:1.24,mid);
  const distance=M.lerp(stride,bear?1.72:2.40,gallop);
  const duty=M.lerp(M.lerp(.68,bear?.57:.48,mid),bear?.30:.225,gallop);
  const offsets={} as Offsets;
  const intermediate=bear?runningWalk:trot,fast=bear?transverse:rotary;
  for(const key of Object.keys(walk) as Foot[]){
    offsets[key]=M.euclideanModulo(blendPhase(blendPhase(walk[key],intermediate[key],mid),fast[key],gallop),1);
  }
  return {kind,active,mid,gallop,distance,duty,offsets};
}
export function quadrupedGait(speed:number,height:number,kind:Quadruped){
  height=Math.max(.35,height);
  const travel=M.clamp(Math.max(0,speed)/height/(kind==='wolf'?4.8:3.0),0,1);
  const profile=quadrupedProfile(kind,travel);
  return {...profile,travel,distance:Math.max(.09,height*profile.distance)};
}

/** Stance: backwards at exactly one stride per cycle, cancelling the root's
 * forward speed. Swing: lift, fold and reach with matched horizontal tangents. */
export function quadrupedFoot(profile:ReturnType<typeof quadrupedProfile>,phase:number,front:boolean,side:Side,height:number){
  const key=(front?'F':'H')+side as Foot;
  const q=M.euclideanModulo(phase-profile.offsets[key],1),duty=profile.duty;
  const stance=q<duty,u=stance?q/duty:(q-duty)/(1-duty);
  const stride=profile.distance*height,reach=stride*duty*.5;
  let z=reach*(1-2*u),lift=0;
  let pitch=0;
  const bear=profile.kind==='bear',pitchScale=bear?.58:1;
  if(stance){
    pitch=pitchScale*(.28*M.smoothstep(u,.65,1)-.12*(1-M.smoothstep(u,0,.18)));
  }else{
    // Cubic Hermite with the same backward tangent as the planted foot at
    // both boundaries. This makes toe-off / touchdown continuous.
    const u2=u*u,u3=u2*u,tangent=-stride*(1-duty);
    z=(2*u3-3*u2+1)*-reach+(u3-2*u2+u)*tangent+(-2*u3+3*u2)*reach+(u3-u2)*tangent;
    const arc=Math.sin(Math.PI*u);
    const amplitude=M.lerp(M.lerp(.07,.135,profile.mid),bear?.19:.25,profile.gallop);
    lift=height*amplitude*arc*arc*(front?1:bear?1.04:1.14);
    pitch=pitchScale*(M.lerp(.28,-.12,M.smoothstep(u,0,1))+.30*arc*(1-u));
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
  const bob=(bear?.021:.025)*Math.cos(phase*Math.PI*4)*active;
  const y=height*(-.045*active-(bear?.045:.06)*gallop+bob)+flight*.75;
  return {airborne,gather,y,flight,pitch:(bear?.07:.105)*gallop*Math.sin(phase*Math.PI*2),
    roll:(bear?.038:.017)*Math.sin(phase*Math.PI*2)*active*(1-.65*gallop)};
}

// Shared analytic solution for the procedural (non-skinned) fallbacks.
// Elbows point backwards; rear knees point forwards.
export function solveQuadrupedLeg(y:number,z:number,a:number,b:number,front:boolean){
  const d=M.clamp(Math.hypot(y,z),Math.abs(a-b)+.002,a+b-.002);
  const k=d/Math.max(.0001,Math.hypot(y,z));y*=k;z*=k;
  const ny=y/d,nz=z/d,along=(a*a+d*d-b*b)/(2*d);
  const bend=Math.sqrt(Math.max(0,a*a-along*along))*(front?1:-1);
  const ky=ny*along-nz*bend,kz=nz*along+ny*bend;
  const upper=Math.atan2(-kz,-ky),lower=Math.atan2(-(z-kz),-(y-ky));
  return {upper,lower:lower-upper,paw:-lower};
}
