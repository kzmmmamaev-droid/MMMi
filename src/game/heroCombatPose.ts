import {MathUtils as M} from 'three';
export type SlashDirection=-1|1;
// Slightly favour reversing the last stroke, while still allowing repeated
// forehands/backhands. This is purely visual: damage combos remain unchanged.
export function nextSlashDirection(previous:SlashDirection,roll=Math.random()):SlashDirection {
  return roll<.73?(previous===1?-1:1):previous;
}
export function swordArc(progress:number,direction:SlashDirection){
  const p=M.clamp(progress,0,1);
  const travel=M.smoothstep(p,.18,.73);
  return {
    weight:M.smoothstep(p,0,.18)*(1-M.smoothstep(p,.73,1)),
    handAngle:direction*M.lerp(1.03,-.99,travel),
    bladeAngle:direction*M.lerp(1.34,-1.26,travel),
    // A diagonal cut is slightly higher at wind-up, lower in follow-through.
    handHeight:M.lerp(.09,-.19,travel),
    bladePitch:M.lerp(-.24,.18,travel),
  };
}
