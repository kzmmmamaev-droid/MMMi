import * as T from 'three';

// These are the two artist-supplied 5×2 reference sheets already shipped
// with the game. Keep them shared by all environments instead of copying
// individual bitmaps or generating another procedural masonry pattern.
const sheets = {
  paving: './assets/aistudio/6c0f5f32-1dde-4f7c-bda5-1d71e31b4da7_380e4e99.jpg',
  walls: './assets/aistudio/0550f29f-37dc-4ed1-89ab-958bd73647ca_b1c5abcb.jpg',
} as const;
const paving = ['flagstone','darkAshlar','cobbleWall','crackedStone','herringbone','rubblePaving','darkCobble','sandstone','mossPaving','mixedBrick'] as const;
const walls = ['roughGray','layeredBrown','darkRubble','mossWall','goldSandstone','blueGranite','layeredGray','limestone','redStone','fieldstone'] as const;
export type MasonryId = typeof paving[number] | typeof walls[number] | 'carvedStone';
export const MASONRY_TILE_SIZE = 384;
export const DUNGEON_WALL_TILE_METERS = 2.25;
export const TEMPLE_STONE_TILE_METERS = 2.55;

type Sheet = keyof typeof sheets;
export function masonryCrop(id:MasonryId):{sheet:Sheet;rect:[number,number,number,number]} {
  // Solid stone for individual sculpted blocks, not miniature courses
  // printed onto every gravestone or every brick of the crypt.
  if(id==='carvedStone') return {sheet:'walls',rect:[.080,.019,.040,.100]};
  const a=paving.indexOf(id as typeof paving[number]);
  const b=a<0?walls.indexOf(id as typeof walls[number]):a;
  const col=b%5,row=Math.floor(b/5);
  // Exclude the neighbouring swatch and its thin divider.
  const insetX=.0014,insetY=.0035;
  return {sheet:a>=0?'paving':'walls',rect:[col/5+insetX,row/2+insetY,1/5-2*insetX,1/2-2*insetY]};
}

export interface MasonryPixels {size:number;color:Uint8Array;bump:Uint8Array;roughness:Uint8Array;}

// Only change a narrow strip at the perimeter. The centre of each stone
// stays intact, unlike a half-cell crossfade that doubles stone joints.
export function makePeriodic(source:Uint8Array,size:number,band=Math.max(2,Math.round(size*.035))){
  const result=new Uint8Array(source);
  const smooth=(n:number)=>n*n*(3-2*n);
  for(let axis=0;axis<2;axis++){
    for(let along=0;along<size;along++){
      for(let edge=0;edge<band;edge++){
        const a=axis===0?(along*size+edge)*4:(edge*size+along)*4;
        const b=axis===0?(along*size+size-1-edge)*4:((size-1-edge)*size+along)*4;
        const factor=.5*(1-smooth(edge/band));
        for(let c=0;c<3;c++){
          const left=result[a+c],right=result[b+c];
          result[a+c]=Math.round(left+(right-left)*factor);
          result[b+c]=Math.round(right+(left-right)*factor);
        }
      }
    }
  }
  return result;
}

export function bakeMasonry(source:Uint8Array,size:number):MasonryPixels {
  const color=makePeriodic(source,size),bump=new Uint8Array(color.length),roughness=new Uint8Array(color.length);
  for(let i=0;i<color.length;i+=4){
    const l=.299*color[i]+.587*color[i+1]+.114*color[i+2];
    // Modest photo-derived microrelief, deeper mortar and matte stone.
    const h=Math.round(Math.max(22,Math.min(235,128+(l-105)*1.45)));
    const r=Math.round(238-h*.23);
    bump.set([h,h,h,255],i);roughness.set([r,r,r,255],i);
  }
  return {size,color,bump,roughness};
}

const sheetCache=new Map<Sheet,Promise<HTMLImageElement>>();
const tileCache=new Map<MasonryId,Promise<MasonryPixels>>();
const readyTiles=new Map<MasonryId,MasonryPixels>();
function sheetImage(name:Sheet){
  let pending=sheetCache.get(name);
  if(!pending){
    pending=new Promise<HTMLImageElement>((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=()=>reject(new Error('Could not load '+sheets[name]));
      img.src=sheets[name];
    });
    sheetCache.set(name,pending);
  }
  return pending;
}
export function readyMasonry(id:MasonryId){return readyTiles.get(id);}
export function loadMasonry(id:MasonryId):Promise<MasonryPixels|undefined>{
  if(typeof Image==='undefined'||typeof document==='undefined')return Promise.resolve(undefined);
  let pending=tileCache.get(id);
  if(!pending){
    const {sheet,rect}=masonryCrop(id);
    pending=sheetImage(sheet).then(img=>{
      const size=MASONRY_TILE_SIZE,canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
      const [x,y,w,h]=rect;
      ctx.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,w*img.naturalWidth,h*img.naturalHeight,0,0,size,size);
      const tile=bakeMasonry(new Uint8Array(ctx.getImageData(0,0,size,size).data),size);
      readyTiles.set(id,tile);
      return tile;
    });
    tileCache.set(id,pending);
  }
  return pending.catch(error=>{console.warn('Masonry photo unavailable; retaining fallback',id,error);return undefined;});
}

export function writeMasonry(texture:T.Texture,pixels:MasonryPixels,channel:'color'|'bump'|'roughness'){
  if(texture instanceof T.DataTexture){
    // Share immutable pixel data between textures, not GPU texture objects
    // owned by different scene lifetimes.
    texture.image={data:pixels[channel],width:pixels.size,height:pixels.size};
    texture.flipY=true;
  }else if(texture instanceof T.CanvasTexture){
    const canvas=texture.image as HTMLCanvasElement;
    // Keep the existing canvas alive because the dungeon engine owns it.
    if(canvas.width!==pixels.size||canvas.height!==pixels.size)canvas.width=canvas.height=pixels.size;
    const ctx=canvas.getContext('2d')!,im=ctx.createImageData(pixels.size,pixels.size);
    im.data.set(pixels[channel]);ctx.putImageData(im,0,0);
  }
  texture.needsUpdate=true;
}

function placeholder(color:boolean,shade:number){
  const t=new T.DataTexture(new Uint8Array([shade,shade,shade,255]),1,1);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return t;
}

export function createMasonrySurface(id:MasonryId,fallback?:{map:T.Texture;bumpMap:T.Texture},shade=125){
  const map=fallback?.map??placeholder(true,shade),bumpMap=fallback?.bumpMap??placeholder(false,128);
  map.name='Photo masonry: '+id;bumpMap.name='Photo relief: '+id;
  let alive=true;
  const apply=(tile:MasonryPixels|undefined)=>{
    if(alive&&tile){writeMasonry(map,tile,'color');writeMasonry(bumpMap,tile,'bump');}
  };
  const existing=readyMasonry(id);
  if(existing)apply(existing);else void loadMasonry(id).then(apply);
  return {map,bumpMap,dispose(){alive=false;map.dispose();bumpMap.dispose();}};
}

export const DUNGEON_MASONRY_THEMES:readonly (readonly [MasonryId,MasonryId,number])[]=[
  ['roughGray','flagstone',2.1],['layeredBrown','mixedBrick',2.4],
  ['darkRubble','cobbleWall',2.2],['mossWall','mossPaving',2.0],
  ['goldSandstone','sandstone',2.2],['blueGranite','darkAshlar',2.2],
  ['layeredGray','herringbone',2.25],['limestone','crackedStone',2.0],
  ['redStone','rubblePaving',2.4],['fieldstone','darkCobble',2.1],
  // Village cellar, then the two increasingly ancient catacomb levels.
  ['fieldstone','flagstone',2.0],['mossWall','darkCobble',2.1],['darkRubble','herringbone',2.2],
];
export function dungeonMasonryTheme(plan:number){
  return DUNGEON_MASONRY_THEMES[((plan-1)%DUNGEON_MASONRY_THEMES.length+DUNGEON_MASONRY_THEMES.length)%DUNGEON_MASONRY_THEMES.length];
}
