// The fog field is sampled in world-space cells. Moving the viewer changes
// which cells are visible, never the positions of their mist clouds.
export const MIST_CELL=11;
const DRIFT=2.2;
function random(a:number,b:number,s:number){
  let h=(Math.imul(a,374761393)+Math.imul(b,668265263)+Math.imul(s,1274126177))|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^(h>>>16))>>>0)/4294967296;
}
export function mistCloud(a:number,b:number,time:number){
  const phase=random(a,b,3)*Math.PI*2;
  const x=(a+.5)*MIST_CELL+(random(a,b,1)-.5)*6+DRIFT*Math.sin(time*.045+phase);
  const z=(b+.5)*MIST_CELL+(random(a,b,2)-.5)*6+DRIFT*Math.cos(time*.035+phase);
  return {x,z,width:8+random(a,b,4)*4,height:1.35+random(a,b,5)*.5};
}
export function mistVisibility(distance:number,radius:number){
  const v=Math.max(0,Math.min(1,(radius-distance)/12));
  return v*v*(3-2*v);
}
export function sampleMist(px:number,pz:number,time:number,radius:number,worldRadius:number){
  // Include the jitter and wind displacement in the cell search margin.
  const extent=radius+MIST_CELL;
  const visible:{key:string,x:number,z:number,width:number,height:number,opacity:number}[]=[];
  for(let a=Math.floor((px-extent)/MIST_CELL);a<=Math.floor((px+extent)/MIST_CELL);a++){
    for(let b=Math.floor((pz-extent)/MIST_CELL);b<=Math.floor((pz+extent)/MIST_CELL);b++){
      const cloud=mistCloud(a,b,time);
      if(Math.hypot(cloud.x,cloud.z)>worldRadius+8)continue;
      const opacity=mistVisibility(Math.hypot(cloud.x-px,cloud.z-pz),radius);
      if(opacity>0)visible.push({key:a+','+b,...cloud,opacity});
    }
  }
  return visible;
}
