import {MathUtils as M} from 'three';
export type SlashDirection=-1|1;
export type MeleeFrame={progress:number,direction:SlashDirection};
export type MeleeClock={duration:number,elapsed:number,direction:SlashDirection,targetId?:number};
export const MELEE_CONTACT=.43;
export function randomAttackSide(roll=Math.random()):SlashDirection{return roll<.5?-1:1;}
export function nextSlashDirection(previous:SlashDirection,roll=Math.random()):SlashDirection {
  return roll<.73?(previous===1?-1:1):previous;
}
export function advanceMelee(clock:MeleeClock,dt:number){
  const before=clock.elapsed/clock.duration;
  clock.elapsed=Math.min(clock.duration,clock.elapsed+dt);
  return before<MELEE_CONTACT&&clock.elapsed/clock.duration>=MELEE_CONTACT;
}
export function meleeFrame(clock:MeleeClock):MeleeFrame{return {progress:clock.elapsed/clock.duration,direction:clock.direction};}
export function swordArc(progress:number,direction:SlashDirection){
  const p=M.clamp(progress,0,1);
  // Load to one side, cross the target at contact, follow through, recover.
  const travel=M.smoothstep(p,.17,.69);
  const weight=M.smoothstep(p,0,.17)*(1-M.smoothstep(p,.72,1));
  return {
    weight,
    handAngle:direction*M.lerp(1.28,-1.23,travel),
    bladeAngle:direction*M.lerp(1.58,-1.52,travel),
    bodyTurn:direction*M.lerp(.70,-.70,travel)*weight,
    handHeight:M.lerp(.14,-.17,travel),
    bladePitch:M.lerp(-.28,.19,travel),
  };
}
export function pawSwipePose(progress:number,direction:SlashDirection){
  const p=M.clamp(progress,0,1);
  const load=M.smoothstep(p,0,.14)*(1-M.smoothstep(p,.14,.29));
  const lunge=M.smoothstep(p,.14,.32)*(1-M.smoothstep(p,.50,.92));
  const lift=M.smoothstep(p,.13,.32)*(1-M.smoothstep(p,.45,.72));
  const reach=M.smoothstep(p,.24,MELEE_CONTACT)*(1-M.smoothstep(p,.55,.88));
  return {weight:M.smoothstep(p,0,.12)*(1-M.smoothstep(p,.86,1)),
    direction,forward:.15*lunge-.045*load,bodyY:-.04*load+.024*lunge,
    pitch:-.075*load+.14*lunge,roll:direction*.10*lift,
    reach:.30*reach,lift:.20*lift,spread:.045*lift,pawPitch:-.20*reach+.12*lift};
}

// Spider pounce: crouch, spring forward, bite at the shared contact frame,
// then land. Travel is monotonic; the spider stays where it lands.
export function spiderBitePose(progress:number){
  const p=M.clamp(progress,0,1);
  const load=M.smoothstep(p,0,.15)*(1-M.smoothstep(p,.15,.28));
  const leap=M.smoothstep(p,.15,.32)*(1-M.smoothstep(p,.43,.70));
  const bite=M.smoothstep(p,.28,MELEE_CONTACT)*(1-M.smoothstep(p,.49,.72));
  return {travel:M.smoothstep(p,.15,MELEE_CONTACT),load,leap,bite,
    weight:M.smoothstep(p,0,.14)*(1-M.smoothstep(p,.74,1)),
    lift:.20*leap,pitch:-.19*load-.14*leap+.35*bite};
}
