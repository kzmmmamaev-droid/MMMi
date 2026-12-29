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

export const ROGUE_CRIT_SECONDS=300;
export const ROGUE_CRIT_BONUS=30;
export const ROGUE_CRIT_MULTIPLIER=3;
// Level damage increases while preserving the original starting damage.
export function heroLevelDamage(level:number):number{
  const n=Math.max(0,level-1);return 6*n+.38*n*n;
}
// The armor spread is independent of player level: old enemies stay weak.
export function monsterArmor(baseHp:number,danger:number,frontier:number,floor:number,elite:boolean,boss:boolean):number{
  return Math.round(Math.max(0,(floor?Math.max(0,baseHp-35)*.27:Math.max(0,baseHp-35)*.08*danger)+
    180*danger*danger+80*frontier+Math.max(0,floor-1)*32+(elite?38:0)+(boss?105:0)));
}
export function armoredDamage(raw:number,armor:number):number{
  return Math.max(1,Math.round(raw*100/(100+Math.max(0,armor))));
}
