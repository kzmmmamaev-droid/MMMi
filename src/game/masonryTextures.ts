import * as T from 'three';

// These are the two artist-supplied 5×2 reference sheets already shipped
// with the game. Keep them shared by all environments instead of copying
// individual bitmaps or generating another procedural masonry pattern.
const sheets = {
  paving: './assets/aistudio/6c0f5f32-1dde-4f7c-bda5-1d71e31b4da7_380e4e99.jpg',
  walls: './assets/aistudio/0550f29f-37dc-4ed1-89ab-958bd73647ca_b1c5abcb.jpg',
  roof: './assets/temple-slate.webp',
} as const;
const paving = ['flagstone','darkAshlar','cobbleWall','crackedStone','herringbone','rubblePaving','darkCobble','sandstone','mossPaving','mixedBrick'] as const;
const walls = ['roughGray','layeredBrown','darkRubble','mossWall','goldSandstone','blueGranite','layeredGray','limestone','redStone','fieldstone'] as const;
export type MasonryId = typeof paving[number] | typeof walls[number] | 'carvedStone' | 'templeAshlar' | 'templeRoof';
// Allocate at the FINAL size before the first WebGL upload. WebGL immutable
// texture storage cannot be resized simply by setting needsUpdate.
export const MASONRY_TILE_SIZE = 512;
export const TEMPLE_ATLAS_SIZE = 1024;
export const DUNGEON_WALL_TILE_METERS = 3.0;
export const TEMPLE_STONE_TILE_METERS = 6.0; // 8 courses, ~75 cm per course
export const STONE_DETAIL_METERS = .82;

// Calibrate the actual stone size, not the size of the source image.
// Some swatches contain 3 slab rows, others contain 8+ courses.
const materialMeters:Record<MasonryId,number>={
 flagstone:2.1,darkAshlar:3.55,cobbleWall:3.7,crackedStone:2.2,
 herringbone:2.8,rubblePaving:2.5,darkCobble:2.8,sandstone:2.5,mossPaving:2.25,mixedBrick:2.7,
 roughGray:2.75,layeredBrown:3.5,darkRubble:2.9,mossWall:2.65,goldSandstone:2.75,
 blueGranite:2.7,layeredGray:3.5,limestone:2.75,redStone:2.7,fieldstone:3.05,
 carvedStone:STONE_DETAIL_METERS,templeAshlar:TEMPLE_STONE_TILE_METERS,templeRoof:3.0,
};
export function masonryWorldMeters(id:MasonryId){return materialMeters[id];}
export function masonryResolution(id:MasonryId){return id==='templeAshlar'?TEMPLE_ATLAS_SIZE:MASONRY_TILE_SIZE;}

type Sheet = keyof typeof sheets;
export function masonryCrop(id:MasonryId):{sheet:Sheet;rect:[number,number,number,number]} {
  // Solid stone for individual sculpted blocks, not miniature courses
  // printed onto every gravestone or every brick of the crypt.
  if(id==='templeRoof')return {sheet:'roof',rect:[.003,.003,.994,.994]};
  if(id==='templeAshlar')return masonryCrop('roughGray');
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
export function makePeriodic(source:Uint8Array,size:number,band=Math.max(2,Math.round(size*.018))){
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
    const h=Math.round(Math.max(48,Math.min(213,128+(l-105)*.98)));
    const r=Math.round(245-h*.14);
    bump[i]=bump[i+1]=bump[i+2]=h;bump[i+3]=255;
    roughness[i]=roughness[i+1]=roughness[i+2]=r;roughness[i+3]=255;
  }
  return {size,color,bump,roughness};
}

// A broad eight-course cathedral atlas from the genuine chiseled blocks.
// Vary the horizontal phase and weathering of the stone photo, keeping its
// fissures and mortar. Never draw artificial bricks or enlarge the joints.
export function bakeTempleAshlar(source:MasonryPixels,secondary:MasonryPixels=source){
  const n=source.size,size=n*2,color=new Uint8Array(size*size*4);
  // Actual horizontal mortar locations and one vertical mortar joint per
  // row in the two reference swatches. Cut at joints, not through stones.
  const rowEdges=[[0,.25,.503,.752,1],[0,.237,.476,.718,1]];
  const jointX=[[.165,.496,.332,.518],[.246,.515,.328,.614]];
  const warmTint=[4,1,-2];
  const chosen=[
    [[0,0],[0,2]], [[0,3],[1,1]], [[0,1],[0,0]], [[1,2],[0,3]],
    [[0,2],[0,1]], [[0,0],[1,3]], [[0,3],[0,2]], [[1,0],[0,1]],
  ];
  for(let y=0;y<size;y++){
    const course=Math.min(7,Math.floor(y/size*8)),fy=y/size*8-course;
    const phase=Math.round(n*[.08,.41,.19,.63,.32,.72,.04,.48][course]);
    for(let x=0;x<size;x++){
      const tx=(x+phase)%size,half=Math.floor(tx/n),[swatch,row]=chosen[course][half];
      const pixels=swatch===0?source:secondary,edges=rowEdges[swatch];
      const sx=(tx%n+Math.round(jointX[swatch][row]*n))%n;
      const sy=Math.min(n-1,Math.floor((edges[row]+(edges[row+1]-edges[row])*fy)*n));
      const i=(y*size+x)*4,j=(sy*n+sx)*4;
      const u=x/size*Math.PI*2,v=y/size*Math.PI*2;
      const weather=.94+.055*Math.sin(u*2+Math.cos(v))+.035*Math.cos(v*3-u);
      const luminance=.299*pixels.color[j]+.587*pixels.color[j+1]+.114*pixels.color[j+2];
      for(let c=0;c<3;c++){
        // Neutralize the blue cast of granite to blend into dark ashlar,
        // but preserve its individual crystalline texture and mortar.
        const value=swatch===0?pixels.color[j+c]:luminance*.92+warmTint[c]+(pixels.color[j+c]-luminance)*.25;
        color[i+c]=Math.max(0,Math.min(255,Math.round(value*weather)));
      }
      color[i+3]=255;
    }
  }
  return bakeMasonry(color,size);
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
    if(id==='templeAshlar'){
      // Reuse the decoded photographic tile and retain a consistent size.
      pending=sheetImage('walls').then(async()=>{
        const [tile,granite]=await Promise.all([loadMasonry('roughGray'),loadMasonry('blueGranite')]);
        if(!tile)throw new Error('Cathedral stone unavailable');
        const result=bakeTempleAshlar(tile,granite??tile);readyTiles.set(id,result);return result;
      });
      tileCache.set(id,pending);
      return pending.catch(error=>{console.warn('Cathedral stone unavailable',error);return undefined;});
    }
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

const flippedData=new WeakMap<Uint8Array,Uint8Array>();
function dataRows(source:Uint8Array,size:number){
  let flipped=flippedData.get(source);
  if(!flipped){
    flipped=new Uint8Array(source.length);
    for(let y=0;y<size;y++)flipped.set(source.subarray(y*size*4,(y+1)*size*4),(size-1-y)*size*4);
    flippedData.set(source,flipped);
  }
  return flipped;
}

export function writeMasonry(texture:T.Texture,pixels:MasonryPixels,channel:'color'|'bump'|'roughness'){
  if(texture instanceof T.DataTexture){
    // Share immutable pixel data between textures, not GPU texture objects
    // owned by different scene lifetimes.
    // The data upload has bottom-up rows, unlike a CanvasTexture.
    // Keep flipY and GPU allocation unchanged from the first render.
    if(texture.image.width!==pixels.size||texture.image.height!==pixels.size)texture.dispose();
    texture.image={data:dataRows(pixels[channel],pixels.size),width:pixels.size,height:pixels.size};
    texture.flipY=false;
  }else if(texture instanceof T.CanvasTexture){
    const canvas=texture.image as HTMLCanvasElement;
    // Keep the existing canvas alive because the dungeon engine owns it.
    if(canvas.width!==pixels.size||canvas.height!==pixels.size){
      texture.dispose();canvas.width=canvas.height=pixels.size;
    }
    const ctx=canvas.getContext('2d')!,im=ctx.createImageData(pixels.size,pixels.size);
    im.data.set(pixels[channel]);ctx.putImageData(im,0,0);
  }
  texture.needsUpdate=true;
}

const blankPixels=new Map<string,Uint8Array>();
function placeholder(color:boolean,shade:number,size:number){
  const key=size+':'+shade;
  let pixels=blankPixels.get(key);
  if(!pixels){
    pixels=new Uint8Array(size*size*4);
    for(let i=0;i<pixels.length;i+=4){pixels[i]=pixels[i+1]=pixels[i+2]=shade;pixels[i+3]=255;}
    blankPixels.set(key,pixels);
  }
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return t;
}

export function createMasonrySurface(id:MasonryId,fallback?:{map:T.Texture;bumpMap:T.Texture},shade=125){
  const size=masonryResolution(id);
  const map=fallback?.map??placeholder(true,shade,size),bumpMap=fallback?.bumpMap??placeholder(false,128,size);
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
  ['roughGray','flagstone',2.1],['layeredBrown','mixedBrick',2.7],
  ['darkRubble','cobbleWall',3.1],['mossWall','mossPaving',2.25],
  ['goldSandstone','sandstone',2.5],['blueGranite','darkAshlar',2.8],
  ['layeredGray','herringbone',2.8],['limestone','crackedStone',2.2],
  ['redStone','rubblePaving',2.5],['fieldstone','darkCobble',2.8],
  // Village cellar, then the two increasingly ancient catacomb levels.
  ['fieldstone','flagstone',2.1],['mossWall','darkCobble',2.7],['darkRubble','herringbone',2.8],
];
export function dungeonMasonryTheme(plan:number){
  return DUNGEON_MASONRY_THEMES[((plan-1)%DUNGEON_MASONRY_THEMES.length+DUNGEON_MASONRY_THEMES.length)%DUNGEON_MASONRY_THEMES.length];
}
