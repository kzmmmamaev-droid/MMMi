import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { belfry, templeScale, templeHalfWidth, templeHalfDepth } from './camp';

// The imported model has no UVs. Project in model metres after applying the
// exporter transforms, so adjacent faces share the same masonry courses.
export const templeFootprint = { minX: belfry.x-templeHalfWidth, maxX: belfry.x+templeHalfWidth, minZ: belfry.z-templeHalfDepth, maxZ: belfry.z+templeHalfDepth };

// A large, periodic atlas of individual masonry courses, not a crop of
// the same three stones. Dark sandstone has fine sediment, granular pits,
// staggered chipped edges and subtly different mineral pigment per block.
function surfaceTiles(roof:boolean) {
  const size=1024, color=new Uint8Array(size*size*4),relief=new Uint8Array(color.length);
  const cols=roof?23:17,rows=roof?24:26;
  const wrap=(v:number,n:number)=>((v%n)+n)%n;
  const hash=(x:number,y:number)=>{
    let n=(Math.imul(x,374761393)+Math.imul(y,668265263)+1442695041)|0;
    n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;
  };
  const fract=(n:number)=>n-Math.floor(n);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const v=y/size*rows,row=Math.floor(v),fy=fract(v);
    const shift=roof?(row%2)*.5:row%2*.5+(hash(0,row)-.5)*.24;
    const u=x/size*cols+shift,col=Math.floor(u),fx=fract(u);
    const seed=hash(wrap(col,cols),row),accent=hash(wrap(col+41,cols),row+13);
    const n=hash(x,y)-.5,coarse=hash(x>>2,y>>2)-.5;
    const chipped=(hash(x>>3,y>>3)-.5)*.038;
    const edge=Math.min(fx,1-fx,fy,1-fy),joint=roof?Math.min(fx,1-fx)<.018:edge<.027+chipped;
    const bevel=T.MathUtils.smoothstep(edge,.024,.098);
    const layers=Math.sin(y*.57+3*Math.sin(x*.024+y*.018))*2.2;
    const grit=n*12+coarse*7+layers+2.6*Math.sin(x*.23+y*.09);
    const lap=roof?1-T.MathUtils.smoothstep(fy,.025,.21):0;
    const ridge=roof?Math.sin(Math.PI*fx)*7:0;
    const stone=joint?22+grit*.38:(roof?63:51)+(seed-.5)*(roof?21:24)+grit+bevel*13-lap*24+ridge;
    const mineral=(accent-.5)*8;
    const tint=roof?[stone+3,stone+1,stone-2]:[stone+mineral+2,stone+mineral*.42,stone-2-mineral*.55];
    const h=joint?35:95+bevel*55+grit*.65+(roof?ridge*3-lap*24:0);
    const i=(y*size+x)*4;
    color[i]=tint[0];color[i+1]=tint[1];color[i+2]=tint[2];color[i+3]=255;
    relief[i]=relief[i+1]=relief[i+2]=h;relief[i+3]=255;
  }
  return {map:surfaceTexture(color,size,true),bumpMap:surfaceTexture(relief,size)};
}
function surfaceTexture(pixels:Uint8Array,size:number,srgb=false){
  const t=new T.DataTexture(pixels,size,size);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.anisotropy=8;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
  return t;
}
function timberSurface(){
  const size=256,color=new Uint8Array(size*size*4),relief=new Uint8Array(color.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*Math.PI*2,t=y/size*Math.PI*2;
    const knot=.12*Math.sin(t*2+u*3)+.032*Math.sin(t*6-u*5);
    const vein=Math.pow(.5+.5*Math.cos((u+knot)*19),6);
    const split=Math.pow(.5+.5*Math.cos((u+knot*.45)*5),22);
    const grain=8*Math.sin(u*48+t*2)+5*Math.sin(u*74-t*7);
    const light=75-27*vein-14*split+grain+7*Math.sin(t+u*2);
    const i=(y*size+x)*4;color[i]=light*1.14;color[i+1]=light*.83;color[i+2]=light*.62;color[i+3]=255;
    relief[i]=relief[i+1]=relief[i+2]=110-38*vein-22*split+grain;relief[i+3]=255;
  }
  return {map:surfaceTexture(color,size,true),bumpMap:surfaceTexture(relief,size)};
}

function archTexture(image:HTMLImageElement,crop:[number,number,number,number],door=false){
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const ctx=canvas.getContext('2d')!;
  ctx.save();ctx.beginPath();
  ctx.moveTo(64,2);ctx.bezierCurveTo(29,31,5,71,5,116);
  ctx.lineTo(5,door?254:241);ctx.lineTo(0,door?254:249);
  ctx.lineTo(128,door?254:249);ctx.lineTo(123,door?254:241);
  ctx.lineTo(123,116);ctx.bezierCurveTo(123,71,99,31,64,2);
  ctx.closePath();ctx.clip();ctx.drawImage(image,...crop,0,0,128,256);ctx.restore();
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function decorateTemple(root:T.Group,image:HTMLImageElement){
  const window=archTexture(image,[1299,298,54,119]);
  const door=archTexture(image,[1144,344,103,125],true);
  const windowMaterial=new T.MeshStandardMaterial({map:window,roughness:.84,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const doorMaterial=new T.MeshStandardMaterial({map:door,roughness:.94,alphaTest:.35,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const add=(x:number,y:number,z:number,angle:number,w:number,h:number,isDoor=false)=>{
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),isDoor?doorMaterial:windowMaterial);
    mesh.position.set(x,y,z);mesh.rotation.y=angle;mesh.receiveShadow=true;root.add(mesh);
  };
  // The actual wall planes of the GLB: the long nave steps out at the transept.
  add(0,2.1,5.235,0,2.2,3.35,true);
  add(0,2.8,-5.235,Math.PI,1.3,2.65);
  add(1.86,2.1,2.35,Math.PI/2,1.95,3.35,true);
  for(const sign of [-1,1]){
    const angle=sign*Math.PI/2;
    add(sign*3.34,2.8,-2.05,angle,1.25,2.65);
    add(sign*1.86,2.8,4.2,angle,.95,2.5);
    if(sign<0)add(sign*1.86,2.8,1.4,angle,1.1,2.65);
  }
  return ()=>{window.dispose();door.dispose();windowMaterial.dispose();doorMaterial.dispose();};
}

// Keep real stone courses at close range. At a distance reduce their fine
// contrast and bump derivatives while breaking up the repeat with spatially
// stable, low-frequency colour variation rather than screen-space noise.
function stabilizeSurface(material:T.MeshStandardMaterial,roof:boolean){
  const mean={value:new T.Color(roof?0x413f3c:0x393834)};
  material.onBeforeCompile=shader=>{
    shader.uniforms.templeMean=mean;
    shader.uniforms.templeStone={value:roof?0:1};
    shader.vertexShader='varying vec3 vTemplePosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvTemplePosition = position;');
    shader.fragmentShader=`varying vec3 vTemplePosition;
      uniform vec3 templeMean;
      uniform float templeStone;
      float templeHash(vec3 p){
        return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
      }
      float templeNoise(vec3 p){
        vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(templeHash(i),templeHash(i+vec3(1,0,0)),f.x),
                       mix(templeHash(i+vec3(0,1,0)),templeHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(templeHash(i+vec3(0,0,1)),templeHash(i+vec3(1,0,1)),f.x),
                       mix(templeHash(i+vec3(0,1,1)),templeHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float templeDistance=length(vViewPosition);
        float templeFar=smoothstep(18.0,65.0,templeDistance);
        float weather=templeNoise(vTemplePosition*2.35);
        float broadWeather=templeNoise(vTemplePosition*.48+vec3(7.0));
        // Rain streaks are narrow in the facade plane and long vertically.
        // Object-coordinate noise never restarts at a UV tile boundary.
        vec3 streakPos=vTemplePosition*vec3(13.0,.62,13.0);
        float runs=templeNoise(streakPos+vec3(4.0,12.0,5.0));
        float patch=templeNoise(vTemplePosition*vec3(.75,.35,.75)+vec3(21.0));
        float damp=smoothstep(.57,.84,runs)*smoothstep(.34,.68,patch);
        float mineral=smoothstep(.78,.93,runs)*smoothstep(.60,.83,patch);
        diffuseColor.rgb=mix(diffuseColor.rgb,templeMean*diffuse,templeFar*.30);
        diffuseColor.rgb*=.80+.19*weather+.30*broadWeather;
        diffuseColor.rgb*=1.0-templeStone*damp*.42;
        diffuseColor.rgb+=templeStone*mineral*vec3(.022,.019,.014);
      `).replace('#include <normal_fragment_maps>',
        T.ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd(), faceDirection',
          'dHdxy_fwd() * (1.0 - smoothstep(13.0, 48.0, length(vViewPosition))), faceDirection'));
  };
  material.customProgramCacheKey=()=> 'temple-weathered-v2-'+(roof?'roof':'stone');
  return mean;
}

export function textureTemple(model:T.Object3D) {
  const root=new T.Group();
  const stone=surfaceTiles(false), tiles=surfaceTiles(true), timber=timberSurface();
  const materials=[
    new T.MeshStandardMaterial({...stone,roughness:.96,bumpScale:.025}),
    new T.MeshStandardMaterial({...tiles,roughness:.87,bumpScale:.018}),
    new T.MeshStandardMaterial({color:0x89613a,metalness:.65,roughness:.52}),
    new T.MeshStandardMaterial({...timber,roughness:.96,bumpScale:.035}),
  ];
  stabilizeSurface(materials[0],false);stabilizeSurface(materials[1],true);
  model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model), center=bounds.getCenter(new T.Vector3());
  model.traverse(o=>{
    if(!(o instanceof T.Mesh))return;
    const source=o.geometry.clone().applyMatrix4(o.matrixWorld);
    const geo=source.index?source.toNonIndexed():source;
    if(geo!==source)source.dispose();
    geo.translate(-center.x,-bounds.min.y,-center.z);
    const p=geo.attributes.position, uv=new Float32Array(p.count*2);
    const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3(), n=new T.Vector3(),
      u=new T.Vector3(), v=new T.Vector3(), up=new T.Vector3(0,1,0), q=new T.Vector3();
    geo.clearGroups();
    let last=-1, start=0;
    for(let i=0;i<p.count;i+=3){
      a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1);c.fromBufferAttribute(p,i+2);
      n.crossVectors(b.sub(a),c.sub(a)).normalize();
      const slope=Math.abs(n.y)>.15&&Math.abs(n.y)<.96;
      const isRoof=o.name==='Rectangle004'||((o.name==='Line001'||o.name==='Object001')&&slope);
      // Box001 includes the masonry tower and the four open-belfry
      // supports. Only the vertical faces beside the bell become timber.
      const minY=Math.min(p.getY(i),p.getY(i+1),p.getY(i+2));
      const maxY=Math.max(p.getY(i),p.getY(i+1),p.getY(i+2));
      const isPost=o.name==='Box001'&&Math.abs(n.y)<.2&&minY>9.25&&maxY<10.75&&maxY-minY>1.3;
      const mat=o.name==='Line002'?2:isRoof?1:isPost?3:0;
      if(mat!==last){
        if(last>=0)geo.addGroup(start,i-start,last);
        start=i;last=mat;
      }
      if(Math.abs(n.y)>.96){
        u.set(1,0,0);v.set(0,0,1);
      }else{
        u.crossVectors(up,n).normalize();
        if(u.x<-.001||(Math.abs(u.x)<.001&&u.z<0))u.negate();
        if(isRoof){
          v.crossVectors(n,u).normalize();if(v.y<0)v.negate();
        }else v.copy(up);
      }
      for(let j=i;j<i+3;j++){
        q.fromBufferAttribute(p,j);
        uv[j*2]=q.dot(u)*templeScale/(isPost?.86:isRoof?7.2:10.7);
        uv[j*2+1]=q.dot(v)*templeScale/(isPost?4.1:isRoof?6.7:10.4);
      }
    }
    if(last>=0)geo.addGroup(start,p.count-start,last);
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    const mesh=new T.Mesh(geo,materials);
    mesh.name=o.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  });
  let disposeDecoration:(()=>void)|undefined;
  return {root,applyReference(image:HTMLImageElement){
    // Retain original stained glass and doors, but never replace the large
    // weathered atlases with the tiny repetitive image crops.
    if(!disposeDecoration)disposeDecoration=decorateTemple(root,image);
  },dispose(){
    disposeDecoration?.();
    root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    materials.forEach(m=>m.dispose());
    [stone.map,stone.bumpMap,tiles.map,tiles.bumpMap,timber.map,timber.bumpMap].forEach(t=>t.dispose());
  }};
}

export function buildTemple(parent:T.Group,height:(x:number,z:number)=>number){
  const anchor=new T.Group();
  anchor.position.set(belfry.x,height(belfry.x,belfry.z),belfry.z);anchor.scale.setScalar(templeScale);parent.add(anchor);
  let disposed=false, temple:ReturnType<typeof textureTemple>|undefined;
  new GLTFLoader().load('./assets/temple.glb',gltf=>{
    if(!disposed){
      temple=textureTemple(gltf.scene);anchor.add(temple.root);
      const reference=new Image();
      reference.onload=()=>{if(!disposed)temple?.applyReference(reference);};
      reference.onerror=()=>console.warn('Temple reference texture unavailable; using fallback material');
      reference.src='./assets/temple-reference.webp';
    }
    gltf.scene.traverse(o=>{
      if(o instanceof T.Mesh){
        o.geometry.dispose();
        (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());
      }
    });
  },undefined,error=>console.error('Temple model could not be loaded',error));
  return {occlusionRoot:anchor,dispose(){disposed=true;temple?.dispose();parent.remove(anchor);}};
}
