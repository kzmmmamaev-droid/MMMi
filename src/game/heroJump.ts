import {MathUtils as M} from 'three';

/** A short anticipation, a gravity-shaped flight arc and a soft landing.
 * The root is lifted independently of X/Z speed and collision checks.
 * Time is simulated, so pausing or slow frames cannot skip the landing. */
export const JUMP_TAKEOFF=.085;
export const JUMP_FLIGHT=.64;
export const JUMP_LANDING=.13;
export const JUMP_DURATION=JUMP_TAKEOFF+JUMP_FLIGHT+JUMP_LANDING;
export const JUMP_HEIGHT=.78;
export type JumpPose={height:number;weight:number;crouch:number;tuck:number;airborne:boolean};
export const NO_JUMP:JumpPose={height:0,weight:0,crouch:0,tuck:0,airborne:false};
export function jumpPose(elapsed:number):JumpPose{
 if(elapsed<0||elapsed>=JUMP_DURATION)return NO_JUMP;
 if(elapsed<JUMP_TAKEOFF){
  const u=elapsed/JUMP_TAKEOFF;
  return {height:0,weight:M.smoothstep(u,0,.8),crouch:Math.sin(Math.PI*u),tuck:0,airborne:false};
 }
 if(elapsed<JUMP_TAKEOFF+JUMP_FLIGHT){
  const u=(elapsed-JUMP_TAKEOFF)/JUMP_FLIGHT;
  return {height:4*JUMP_HEIGHT*u*(1-u),weight:1,crouch:0,tuck:Math.sin(Math.PI*u),airborne:true};
 }
 const u=(elapsed-JUMP_TAKEOFF-JUMP_FLIGHT)/JUMP_LANDING;
 return {height:0,weight:1-M.smoothstep(u,.12,1),crouch:Math.sin(Math.PI*u),tuck:0,airborne:false};
}
export function advanceJump(elapsed:number,dt:number){
 if(elapsed<0)return -1;
 const next=elapsed+Math.max(0,dt);
 return next>=JUMP_DURATION?-1:next;
}
