/** A gentle flight phase between consecutive foot contacts, in world metres.
 * The rise is continuous at both ends and grows with actual running speed.
 * The gameplay root and camera target remain on the terrain.
 */
export function runSpring(phase:number,stance:number,pace:number,fast:number):number{
  const step=((phase*2)%1+1)%1;
  const release=2*stance;
  if(step<=release||release>=1)return 0;
  const u=(step-release)/(1-release);
  const height=.018*pace+.052*fast;
  return height*Math.sin(Math.PI*u)**2;
}
