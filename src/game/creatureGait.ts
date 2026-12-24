import {MathUtils as M} from 'three';
import {locomotionCadence} from './locomotionCadence';
/** The cycle uses distance actually covered after world collision, NOT desired
 * speed or a boolean isMoving. Short slow steps use a distinct clip. */
export function creatureGait(speed:number,scale=1,skeleton=false,heavy=false,goblin=false,height=1.8*scale){
  scale=Math.max(.35,scale);
  const relative=Math.max(0,speed)/scale;
  const travel=M.clamp(relative/2.5,0,1);
  const active=M.smoothstep(travel,0,.14);
  const full=M.smoothstep(travel,.16,.75);
  const maxStride=height*M.lerp(.70,heavy?1.45:goblin?1.30:skeleton?1.28:1.35,full);
  return {...locomotionCadence(speed,maxStride,height/1.8),travel,active,full};
}
export function normalizedCreatureStride(travel:number){
  const active=M.smoothstep(travel,0,.14),full=M.smoothstep(travel,.16,.75);
  return {active,full,amplitude:active*M.lerp(.34,1,full)};
}
