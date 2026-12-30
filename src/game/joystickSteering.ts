// The virtual stick drives the hero like a steering wheel: horizontal input
// changes heading, vertical input drives along that heading. Keyboard and
// mouse movement remain camera-relative.
const DEAD_ZONE=.12;
export const JOYSTICK_TURN_RATE=2.8;
function axis(v:number){
  if(!Number.isFinite(v))return 0;
  const n=Math.min(1,Math.abs(v));
  return n<=DEAD_ZONE?0:Math.sign(v)*(n-DEAD_ZONE)/(1-DEAD_ZONE);
}
export function joystickSteering(x:number,y:number,yaw:number,dt:number){
  const turn=axis(x),forward=-axis(y);
  // Positive screen X turns right when the third-person camera is behind.
  const yawDelta=-turn*JOYSTICK_TURN_RATE*Math.max(0,dt);
  const heading=yaw+yawDelta;
  return {active:turn!==0||forward!==0,heading,yawDelta,
    x:Math.sin(heading)*forward,z:Math.cos(heading)*forward};
}
