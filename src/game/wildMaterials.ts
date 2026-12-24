import * as T from 'three';
import {makePeriodic} from './masonryTextures';

export const barkIds=['bark-pine','bark-oak','bark-ash'] as const;
export const timberIds=['timber-oak','timber-grey','timber-split'] as const;
export const stoneIds=['stone-granite','stone-moss','stone-rubble'] as const;
export type WildSurfaceId=typeof barkIds[number]|typeof timberIds[number]|typeof stoneIds[number];
export const wildSurfaceIds=[...barkIds,...timberIds,...stoneIds] as const;
const fallback:Record<WildSurfaceId,number>={
 'bark-pine':0x5c5145,'bark-oak':0x6c5140,'bark-ash':0x777368,
 'timber-oak':0x715946,'timber-grey':0x807367,'timber-split':0x70503a,
 'stone-granite':0x73736e,'stone-moss':0x686b55,'stone-rubble':0x888077,
};

// Stable allocations let instanced and transparent clones share these maps:
// no reallocation, missing texture, or white flash while the image loads.
function texture(size:number,hex:number,color:boolean){
  const rgb=[hex>>16&255,hex>>8&255,hex&255];
  const bytes=new Uint8Array(size*size*4);
  for(let i=0;i<bytes.length;i+=4){bytes[i]=rgb[0];bytes[i+1]=rgb[1];bytes[i+2]=rgb[2];bytes[i+3]=255;}
  const t=new T.DataTexture(bytes,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return t;
}
function copyImage(t:T.DataTexture,source:CanvasImageSource,bump=false){
  if(typeof document==='undefined')return;
  const n=t.image.width,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
  ctx.drawImage(source,0,0,n,n);
  const rgba=makePeriodic(new Uint8Array(ctx.getImageData(0,0,n,n).data),n),dst=t.image.data as Uint8Array;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),j=4*((n-1-y)*n+x);
    if(bump){
      const h=T.MathUtils.clamp(128+(rgba[i]*.299+rgba[i+1]*.587+rgba[i+2]*.114-125)*.90,30,225);
      dst[j]=dst[j+1]=dst[j+2]=h;
    }else{dst[j]=rgba[i];dst[j+1]=rgba[i+1];dst[j+2]=rgba[i+2];}
    dst[j+3]=255;
  }
  t.needsUpdate=true;
}

export function wildVariant(x:number,z:number,salt=0){
  let h=(Math.imul(Math.round(x*137),73856093)^Math.imul(Math.round(z*137),19349663)^Math.imul(salt+1,83492791))>>>0;
  h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;return h%3;
}
export function stakeSurface(goblin:boolean,x:number,z:number,index:number):WildSurfaceId{
  const v=wildVariant(x,z,index);
  return (goblin?(index%5<2):(index%7===0))?barkIds[v]:timberIds[v];
}
export function createWildSurfaces(){
  let disposed=false;
  const entries=new Map<WildSurfaceId,{map:T.DataTexture;bumpMap:T.DataTexture;material:T.MeshStandardMaterial;loaded:boolean}>();
  for(const id of wildSurfaceIds){
    const map=texture(512,fallback[id],true),bumpMap=texture(256,0x808080,false);
    const material=new T.MeshStandardMaterial({map,bumpMap,roughness:.94,
      bumpScale:id.startsWith('bark')?.075:id.startsWith('timber')?.028:.035});
    const entry={map,bumpMap,material,loaded:false};entries.set(id,entry);
    if(typeof Image!=='undefined'&&typeof document!=='undefined'){
      const image=new Image();
      image.onload=()=>{
        if(disposed)return;
        copyImage(map,image);copyImage(bumpMap,image,true);entry.loaded=true;
      };
      image.onerror=()=>{if(!disposed)console.warn('Forest material unavailable, keeping fallback:',id);};
      image.src='./assets/wild-materials-v1/'+id+'.webp';
    }
  }
  return {
    material(id:WildSurfaceId){return entries.get(id)!.material;},
    fallbackBark(source:CanvasImageSource){
      for(const id of barkIds){const e=entries.get(id)!;if(!e.loaded){copyImage(e.map,source);copyImage(e.bumpMap,source,true);}}
    },
    dispose(){disposed=true;for(const {material,map,bumpMap} of entries.values()){material.dispose();map.dispose();bumpMap.dispose();}entries.clear();}
  };
}
export type WildSurfaces=ReturnType<typeof createWildSurfaces>;
