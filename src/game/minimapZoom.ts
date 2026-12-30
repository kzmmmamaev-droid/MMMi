export const MINIMAP_MAX_ZOOM={forest:32,dungeon:5} as const;
export type MapZone=keyof typeof MINIMAP_MAX_ZOOM;
export const clampMapZoom=(zoom:number,zone:MapZone)=>Math.min(MINIMAP_MAX_ZOOM[zone],Math.max(1,Number.isFinite(zoom)?zoom:1));
export function minimapView(zoom:number,x:number,z:number){
  const half=1.08/Math.max(1,zoom),limit=1.08-half;
  const cx=Math.max(-limit,Math.min(limit,x)),cz=Math.max(-limit,Math.min(limit,z));
  return {x:cx-half,z:cz-half,size:half*2};
}
export function minimapWheelFactor(delta:number,mode:number){return Math.exp(-Math.max(-240,Math.min(240,delta*(mode===1?16:mode===2?120:1)))*.0028);}
export function minimapDragFactor(deltaY:number){return Math.exp(-Math.max(-80,Math.min(80,deltaY))*.022);}
