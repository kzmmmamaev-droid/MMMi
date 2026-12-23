import {MathUtils as M} from 'three';
/** The cycle uses distance actually covered after world collision, NOT desired
 * speed or a boolean isMoving. Short slow steps use a distinct clip. */
export function creatureGait(speed:number,scale=1,skeleton=false){
  scale=Math.max(.35,scale);
  const relative=Math.max(0,speed)/scale;
  const travel=M.clamp(relative/2.5,0,1);
  const active=M.smoothstep(travel,0,.14);
  const full=M.smoothstep(travel,.16,.75);
  // The summoned skeleton's measured step spread is wider than that of
  // the imported short-step clips; give it a longer cycle to avoid shuffling
  // frantically even at a crawl.
  const step=skeleton?1.18*active*M.lerp(.34,1,full):.19*active*(1-full)+.76*full;
  const distance=scale*Math.max(.10,step,relative/2.6);
  return {travel,active,full,distance};
}
export function normalizedCreatureStride(travel:number){
  const active=M.smoothstep(travel,0,.14),full=M.smoothstep(travel,.16,.75);
  return {active,full,amplitude:active*M.lerp(.34,1,full)};
}
