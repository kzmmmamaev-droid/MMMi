import * as T from 'three';
import {createMasonrySurface} from './masonryTextures';
import {terrainSize} from './camp';

// One padded atlas shared by every part of the ground, in five rows:
// grass, moss/grass/stone, forest soil, compacted road, sand/gravel.
export const TERRAIN_TILE_SIZE=384;
export const TERRAIN_GUTTER=16;
export const TERRAIN_VARIANTS=20;
export const TERRAIN_TILE_METERS=2.2;
const slot=TERRAIN_TILE_SIZE+2*TERRAIN_GUTTER;
const atlasWidth=4*slot,atlasHeight=5*slot;
const fragment=`
uniform sampler2D terrainAtlas;
uniform sampler2D terrainControl;
uniform sampler2D soilDetail;
uniform sampler2D pavedMap;
uniform sampler2D cliffMap;
uniform sampler2D cliffAlternate;
varying vec3 vTerrainPoint;
varying float vTerrainSlope;
uniform float terrainReady;
float terrainHash(vec2 p){
  return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
}
float terrainNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.0-2.0*f);
  return mix(mix(terrainHash(i),terrainHash(i+vec2(1,0)),f.x),
             mix(terrainHash(i+vec2(0,1)),terrainHash(i+vec2(1,1)),f.x),f.y);
}
// Mix independent, slowly warped projections. Unlike a repeated fixed tile,
// the blend pattern, scale and orientation have no shared periodic grid.
vec3 irregularStone(sampler2D mainMap,sampler2D alternateMap,vec2 metres,vec2 dx,vec2 dy,float size,float strength){
  vec2 q=metres/size;
  vec2 warp=vec2(terrainNoise(q*.76+13.7),terrainNoise(q*.69-27.4))-.5;
  vec2 a=q+warp*strength;
  mat2 rotate=mat2(.819152,.573576,-.573576,.819152);
  vec2 b=rotate*q*.83+vec2(.31,.67)-warp*strength*.72;
  float patches=terrainNoise(q*.46+31.7)+.27*(terrainNoise(q*1.17-11.4)-.5);
  float mask=smoothstep(.35,.68,patches);
  // Explicit gradients permit cheap branches on surfaces without stone.
  vec3 primary=textureGrad(mainMap,a,dx/size,dy/size).rgb;
  vec3 secondary=textureGrad(alternateMap,b,rotate*dx*(.83/size),rotate*dy*(.83/size)).rgb;
  float tint=.83+.30*terrainNoise(q*.19+2.4);
  return mix(primary,secondary,mask)*tint;
}
// Gradients are taken before fract: wrapping never creates a false coarse
// mip at a tile edge. Padded neighbouring texels keep small mip levels clean.
vec3 groundTile(float id,vec2 metres){
  vec2 st=metres/${TERRAIN_TILE_METERS.toFixed(2)}+vec2(id*.317,id*.571);
  vec2 texSize=vec2(${atlasWidth.toFixed(1)},${atlasHeight.toFixed(1)});
  vec2 tile=vec2(mod(id,4.0),4.0-floor(id/4.0));
  vec2 uv=(tile*${slot.toFixed(1)}+vec2(${TERRAIN_GUTTER.toFixed(1)})+
    fract(st)*${TERRAIN_TILE_SIZE.toFixed(1)})/texSize;
  vec2 dx=dFdx(st)*${TERRAIN_TILE_SIZE.toFixed(1)},dy=dFdy(st)*${TERRAIN_TILE_SIZE.toFixed(1)};
  dx*=min(1.0,12.0/max(length(dx),.001));
  dy*=min(1.0,12.0/max(length(dy),.001));
  return textureGrad(terrainAtlas,uv,dx/texSize,dy/texSize).rgb;
}
vec3 groundRange(float index,vec2 metres){
  float a=floor(index),b=min(19.0,a+1.0);
  return mix(groundTile(a,metres),groundTile(b,metres),smoothstep(.0,1.0,fract(index)));
}
`;

export function texturedTerrain(soil:T.Texture,control:T.Texture,detail:T.Texture,cliff:T.Texture,alternate:T.Texture){
  const paving=createMasonrySurface('darkCobble');
  const ready={value:0};
  let disposed=false;
  const atlas=new T.TextureLoader().load('./assets/terrain/ground-atlas.webp',
    ()=>{if(disposed)atlas.dispose();else ready.value=1;},
    undefined,()=>{ready.value=0;});
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.minFilter=T.LinearMipmapLinearFilter;atlas.magFilter=T.LinearFilter;
  atlas.anisotropy=4;
  control.colorSpace=T.NoColorSpace;control.minFilter=T.LinearMipmapLinearFilter;
  control.magFilter=T.LinearFilter;
  const material=new T.MeshStandardMaterial({map:soil,roughness:.96});
  material.onBeforeCompile=shader=>{
    shader.uniforms.terrainAtlas={value:atlas};
    shader.uniforms.terrainControl={value:control};
    shader.uniforms.soilDetail={value:detail};
    shader.uniforms.pavedMap={value:paving.map};
    shader.uniforms.terrainReady=ready;
    shader.uniforms.cliffMap={value:cliff};
    shader.uniforms.cliffAlternate={value:alternate};
    shader.vertexShader='varying vec3 vTerrainPoint;\nvarying float vTerrainSlope;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvTerrainPoint=position;\nvTerrainSlope=acos(clamp(normal.y,0.0,1.0));');
    shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 baked=diffuseColor.rgb;
      if(terrainReady>.5){
        vec2 metres=vMapUv*${terrainSize.toFixed(1)};
        vec3 controls=texture2D(terrainControl,vMapUv).rgb;
        float road=controls.r,settled=controls.g;
        // Irregular metre-scale variation, with independent longer-scale
        // changes around paths and on the shoulders of the village.
        float n=terrainNoise(metres*.12)+.28*(terrainNoise(metres*.39+17.0)-.5);
        n=clamp(n*1.25-.125,0.0,1.0);
        float terrainIndex=clamp(pow(n,1.55)*11.0+settled*1.7,0.0,11.0);
        float r=terrainNoise(metres*.077+39.0)+.20*(terrainNoise(metres*.22+11.0)-.5);
        float roadIndex=12.0+7.0*clamp(r*1.5-.25,0.0,1.0);
        // Keep derivative sampling outside spatially divergent branches.
        vec3 naturalColor=groundRange(terrainIndex,metres);
        vec3 roadColor=groundRange(roadIndex,metres);
        vec3 surface=mix(naturalColor,roadColor*1.14,smoothstep(.02,.85,road));
        float paverMask=smoothstep(.15,.80,controls.b);
        vec2 mapDx=dFdx(metres),mapDy=dFdy(metres);
        if(paverMask>.002){
          vec3 pavers=irregularStone(pavedMap,pavedMap,metres,mapDx,mapDy,2.8,.12);
          surface=mix(surface,pavers*1.12,paverMask);
        }
        // Retain the authored contact shadows and the overall forest palette.
        vec3 grassBase=mix(vec3(39.,64.,48.),vec3(63.,76.,40.),settled);
        vec3 reference=pow(mix(grassBase,vec3(122.,94.,74.),road)/255.,vec3(2.2));
        float shade=clamp(dot(baked,vec3(.2126,.7152,.0722))/max(.015,dot(reference,vec3(.2126,.7152,.0722))),.22,1.42);
        diffuseColor.rgb=surface*mix(.52,1.0,shade)*.92;
        // At long range the underlying landscape still carries its low
        // frequency color and shadows; avoid shimmering across mip levels.
        float footprint=max(length(dFdx(metres)),length(dFdy(metres)));
        diffuseColor.rgb=mix(diffuseColor.rgb,baked,smoothstep(.30,1.35,footprint)*.68);
      }else{
        diffuseColor.rgb=baked*(.35+.78*texture2D(soilDetail,vMapUv*174.).r);
      }
      // World-space triplanar stone keeps steep faces from stretching.
      vec3 worldDx=dFdx(vTerrainPoint),worldDy=dFdy(vTerrainPoint);
      vec3 cliffNormal=abs(normalize(cross(worldDx,worldDy)));
      // Interpolated vertex slope avoids visible triangle edges. Irregular
      // multi-scale noise feathers the stone/soil/road boundary in metres.
      float edgeNoise=(terrainNoise(vTerrainPoint.xz*.58)-.5)*.24+
        (terrainNoise(vTerrainPoint.xz*1.8+23.)-.5)*.095;
      float stoneMask=smoothstep(.43,.98,vTerrainSlope+edgeNoise);
      vec3 cliffControls=texture2D(terrainControl,vMapUv).rgb;
      float pavement=smoothstep(.18,.88,cliffControls.b);
      stoneMask*=1.0-.82*pavement*(1.0-smoothstep(.84,1.15,vTerrainSlope));
      if(stoneMask>.002){
        vec3 weights=pow(cliffNormal,vec3(3.0));
        weights/=max(dot(weights,vec3(1.0)),.0001);
        vec3 stone=vec3(0.0);float sum=0.0;
        if(weights.x>.012){stone+=irregularStone(cliffMap,cliffAlternate,vTerrainPoint.zy,worldDx.zy,worldDy.zy,2.5,.36)*weights.x;sum+=weights.x;}
        if(weights.y>.012){stone+=irregularStone(cliffMap,cliffAlternate,vTerrainPoint.xz,worldDx.xz,worldDy.xz,2.5,.36)*weights.y;sum+=weights.y;}
        if(weights.z>.012){stone+=irregularStone(cliffMap,cliffAlternate,vTerrainPoint.xy,worldDx.xy,worldDy.xy,2.5,.36)*weights.z;sum+=weights.z;}
        diffuseColor.rgb=mix(diffuseColor.rgb,stone*.86/max(sum,.001),stoneMask);
      }
    `);
  };
  material.customProgramCacheKey=()=> 'ground-atlas-v5';
  return {material,dispose(){disposed=true;paving.dispose();atlas.dispose();control.dispose();soil.dispose();material.dispose();}};
}
