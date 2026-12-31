type Wall={minX:number;maxX:number;minZ:number;maxZ:number;jumpTop?:number};
type Circle={x:number;z:number;radius:number;jumpTop?:number};
export type JumpSupport={x:number;z:number;top:number};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
/** A small foot-contact margin catches the edge of a narrow fence or a
 * boulder. Return an interior contact point so standing still is stable. */
export function findJumpSupport(walls:readonly Wall[],rocks:readonly Circle[],x:number,z:number,maxY:number,pad=0):JumpSupport|undefined{
  let best:JumpSupport|undefined,bestDistance=Infinity;
  function accept(top:number|undefined,px:number,pz:number,dist:number){
    if(top===undefined||top>maxY||dist>pad+1e-6)return;
    if(!best||top>best.top+.015||(Math.abs(top-best.top)<=.015&&dist<bestDistance)){
      best={x:px,z:pz,top};bestDistance=dist;
    }
  }
  for(const w of walls){
    if(w.jumpTop===undefined)continue;
    const px=clamp(x,w.minX,w.maxX),pz=clamp(z,w.minZ,w.maxZ);
    const ix=Math.min(.025,(w.maxX-w.minX)/4),iz=Math.min(.025,(w.maxZ-w.minZ)/4);
    accept(w.jumpTop,clamp(px,w.minX+ix,w.maxX-ix),clamp(pz,w.minZ+iz,w.maxZ-iz),Math.hypot(x-px,z-pz));
  }
  for(const r of rocks){
    if(r.jumpTop===undefined)continue;
    const dx=x-r.x,dz=z-r.z,d=Math.hypot(dx,dz),f=Math.min(1,Math.max(0,r.radius-.035)/Math.max(d,1e-8));
    accept(r.jumpTop,r.x+dx*f,r.z+dz*f,Math.max(0,d-r.radius));
  }
  return best;
}
