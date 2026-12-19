import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { belfry, templeScale, templeHalfWidth, templeHalfDepth } from './camp';

// The imported model has no UVs. Project in model metres after applying the
// exporter transforms, so adjacent faces share the same masonry courses.
export const templeFootprint = { minX: belfry.x-templeHalfWidth, maxX: belfry.x+templeHalfWidth, minZ: belfry.z-templeHalfDepth, maxZ: belfry.z+templeHalfDepth };

function surfaceTiles(roof: boolean) {
  const size=256, color=new Uint8Array(size*size*4), relief=new Uint8Array(color.length);
  const cols=roof?6:3, rows=roof?6:4;
  const hash=(x:number,y:number)=>{
    const v=Math.sin(x*127.1+y*311.7+17.9)*43758.5453;
    return v-Math.floor(v);
  };
  const wrap=(v:number,n:number)=>((v%n)+n)%n;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const v=y/size*rows, row=Math.floor(v), fy=v-row;
    const u=x/size*cols+(row%2)*.5, col=Math.floor(u), fx=u-col;
    const seed=hash(wrap(col,cols),row), noise=hash(x,y)-.5;
    const edge=Math.min(fx,1-fx,fy,1-fy);
    const seam=roof ? Math.min(fx,1-fx)<.026 : edge<.035+.012*noise;
    const bevel=T.MathUtils.smoothstep(edge,.03,.105);
    const grain=10*noise+4*Math.sin(x*.31)*Math.cos(y*.28)+3*Math.sin(x*.071+y*.085);
    // Slate/clay shingles have overlap shadows and gently raised centres.
    const lap=roof ? 1-T.MathUtils.smoothstep(fy,.025,.19) : 0;
    const ridge=roof ? Math.sin(Math.PI*fx)*9 : 0;
    const light=seam?25+grain*.4:(roof?67:82)+(seed-.5)*(roof?24:29)+grain+bevel*12-lap*32+ridge;
    const moss=roof?0:Math.max(0,Math.sin(x*.078+y*.034)-.67)*12;
    const tint=roof?[light+9,light-5,light-9]:[light-5,light+moss,light+3];
    const h=seam?30:82+bevel*65+(roof?ridge*3-lap*34:0)+noise*12;
    const i=(y*size+x)*4;
    color.set([...tint.map(n=>T.MathUtils.clamp(n,0,255)),255],i);
    relief.set([h,h,h,255],i);
  }
  function texture(pixels:Uint8Array,srgb=false){
    const t=new T.DataTexture(pixels,size,size);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;
    t.anisotropy=4;
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    t.needsUpdate=true;
    return t;
  }
  return {map:texture(color,true),bumpMap:texture(relief)};
}

// Crop the actual surface pixels from the supplied three-view render. The
// orthographic tower roof has straight courses; the larger tower wall gives
// a more detailed sample of the weathered stone.
function referenceSurface(image:HTMLImageElement, crop:[number,number,number,number]){
  const size=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!;
  ctx.drawImage(image,...crop,0,0,size,size);
  const pixels=ctx.getImageData(0,0,size,size), original=new Uint8ClampedArray(pixels.data);
  const margin=9;
  // Blend opposing edges so the repeated image does not show hard joins.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const tx=Math.max(0,1-Math.min(x,size-1-x)/margin)*.5;
    const ty=Math.max(0,1-Math.min(y,size-1-y)/margin)*.5;
    const oppositeX=(y*size+size-1-x)*4,oppositeY=((size-1-y)*size+x)*4;
    const oppositeBoth=((size-1-y)*size+size-1-x)*4;
    for(let k=0;k<3;k++)pixels.data[i+k]=original[i+k]*(1-tx)*(1-ty)+original[oppositeX+k]*tx*(1-ty)+original[oppositeY+k]*(1-tx)*ty+original[oppositeBoth+k]*tx*ty;
  }
  ctx.putImageData(pixels,0,0);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const bumpCanvas=document.createElement('canvas');bumpCanvas.width=bumpCanvas.height=size;
  const bumpCtx=bumpCanvas.getContext('2d')!;
  const bump=bumpCtx.createImageData(size,size);
  for(let i=0;i<pixels.data.length;i+=4){
    const l=pixels.data[i]*.299+pixels.data[i+1]*.587+pixels.data[i+2]*.114;
    const h=T.MathUtils.clamp((l-65)*1.45+128,0,255);
    bump.data.set([h,h,h,255],i);
  }
  bumpCtx.putImageData(bump,0,0);
  const bumpMap=new T.CanvasTexture(bumpCanvas);
  for(const t of [map,bumpMap]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;}
  return {map,bumpMap};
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

export function textureTemple(model:T.Object3D) {
  const root=new T.Group();
  const stone=surfaceTiles(false), tiles=surfaceTiles(true);
  const materials=[
    new T.MeshStandardMaterial({...stone,roughness:.96,bumpScale:.065}),
    new T.MeshStandardMaterial({...tiles,roughness:.87,bumpScale:.045}),
    new T.MeshStandardMaterial({color:0x89613a,metalness:.65,roughness:.52}),
  ];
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
      const mat=o.name==='Line002'?2:isRoof?1:0;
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
        uv[j*2]=q.dot(u)*templeScale/(isRoof?1.8:2.4);
        uv[j*2+1]=q.dot(v)*templeScale/(isRoof?2.16:1.6);
      }
    }
    if(last>=0)geo.addGroup(start,p.count-start,last);
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    const mesh=new T.Mesh(geo,materials);
    mesh.name=o.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  });
  let referenceMaps:ReturnType<typeof referenceSurface>[]=[];
  let disposeDecoration:(()=>void)|undefined;
  return {root,applyReference(image:HTMLImageElement){
    if(referenceMaps.length)return;
    referenceMaps=[referenceSurface(image,[290,401,112,137]),referenceSurface(image,[1050,17,84,96])];
    for(let i=0;i<2;i++){
      materials[i].map=referenceMaps[i].map;materials[i].bumpMap=referenceMaps[i].bumpMap;
      materials[i].bumpScale=i===0?.045:.032;materials[i].needsUpdate=true;
    }
    disposeDecoration=decorateTemple(root,image);
  },dispose(){
    disposeDecoration?.();
    referenceMaps.forEach(t=>{t.map.dispose();t.bumpMap.dispose();});
    root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    materials.forEach(m=>m.dispose());
    [stone.map,stone.bumpMap,tiles.map,tiles.bumpMap].forEach(t=>t.dispose());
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
  return {dispose(){disposed=true;temple?.dispose();parent.remove(anchor);}};
}
