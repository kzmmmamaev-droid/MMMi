import {MathUtils as M} from 'three';

/** A stride is two alternating beats (left/right or fore/hind pairs).
 * 120 steps/min = one complete cycle/s for an approximately human-sized
 * actor. Larger limbs take slightly longer; small creatures step sooner.
 * If requested speed exceeds natural reach, increase cadence instead of
 * slowing gameplay or forcing an unnatural split/foot slide. */
export function targetCadence(relativeLegLength=1){
  return M.clamp(120/Math.sqrt(Math.max(.45,relativeLegLength)),98,146);
}
export function locomotionCadence(speed:number,maxStride:number,relativeLegLength=1){
  speed=Math.max(0,speed);
  const preferred=targetCadence(relativeLegLength)/120*M.smoothstep(speed,.015,.42);
  const cycles=Math.max(preferred,speed/Math.max(.09,maxStride));
  return {cycles,distance:cycles>.0001?speed/cycles:.09,stepsPerMinute:120*cycles};
}
