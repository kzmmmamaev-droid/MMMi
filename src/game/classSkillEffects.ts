export const WARRIOR_FURY_SECONDS=300;
export const ROGUE_STUN_SECONDS=1;
export const warriorFuryMultiplier=(rank:number)=>2+Math.min(4,Math.max(0,rank-1))*.25;
// Earliest intersection of a moving projectile with an enemy's hit circle.
export function segmentCircleHit(ax:number,az:number,bx:number,bz:number,cx:number,cz:number,r:number):number|undefined{
  const x=ax-cx,z=az-cz,dx=bx-ax,dz=bz-az,c=x*x+z*z-r*r;
  if(c<=0)return 0;
  const a=dx*dx+dz*dz;if(a<1e-8)return;
  const b=x*dx+z*dz,disc=b*b-a*c;if(disc<0)return;
  const t=(-b-Math.sqrt(disc))/a;
  if(t>=0&&t<=1)return t;
}
