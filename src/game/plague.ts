export const PLAGUE_SECONDS=15;
export const PLAGUE_RANGE=16;
export const PLAGUE_COLOR=0x9aca44;
type Wave={radius:number;level:number;seen:Set<number>};
export type PlagueState={remaining:number;untilTick:number;wave:Wave};
export type PlagueTarget={id:number;x:number;z:number;dead:boolean;hp:number;plague?:PlagueState};
export function plagueRadius(rank:number){return 4+Math.max(0,Math.min(4,rank-1))*.5;}
// Preserve the starting damage, then grow substantially with hero level.
export function plagueDamageRange(level:number){
 const n=Math.max(0,level-1),mult=1+.16*n+.008*n*n;
 return {min:Math.round(30*mult),max:Math.round(40*mult)};
}
export function plagueDamage(random=Math.random,level=1){
 const {min,max}=plagueDamageRange(level);
 return min+Math.min(max-min,Math.floor(Math.max(0,random())*(max-min+1)));
}
function infect(target:PlagueTarget,wave:Wave){
 if(target.dead||target.hp<=0||target.plague||wave.seen.has(target.id))return false;
 wave.seen.add(target.id);
 target.plague={remaining:PLAGUE_SECONDS,untilTick:1,wave};
 return true;
}
export function startPlague(target:PlagueTarget,rank:number,level=1){
 return infect(target,{radius:plagueRadius(rank),level,seen:new Set()});
}
export function advancePlague<T extends PlagueTarget>(enemies:readonly T[],dt:number,canSpread:(a:T,b:T)=>boolean,onInfect:(e:T)=>void,onTick:(e:T,damage:number)=>void,random=Math.random){
 if(dt<=0)return;
 // Newly infected enemies never tick or transmit during the same update.
 const infected=enemies.filter(e=>e.plague&&!e.dead&&e.hp>0);
 for(const e of infected){
  const state=e.plague!;
  const active=Math.min(state.remaining,dt);
  state.remaining=Math.max(0,state.remaining-active);
  state.untilTick-=active;
  while(state.untilTick<=1e-8&&!e.dead&&e.hp>0){
   state.untilTick+=1;
   for(const other of enemies){
    if(other.dead||other.hp<=0||other.plague||state.wave.seen.has(other.id))continue;
    if(Math.hypot(other.x-e.x,other.z-e.z)>state.wave.radius||!canSpread(e,other))continue;
    if(infect(other,state.wave))onInfect(other);
   }
   onTick(e,plagueDamage(random,state.wave.level));
  }
  if(e.dead||e.hp<=0||state.remaining<=1e-8)e.plague=undefined;
 }
}
