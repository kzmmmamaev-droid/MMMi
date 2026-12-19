import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { belfry } from './camp';

// The imported model has no UVs. Project in model metres after applying the
// exporter transforms, so adjacent faces share the same masonry courses.
export const templeFootprint = { minX: belfry.x-3.60, maxX: belfry.x+3.60, minZ: belfry.z-5.50, maxZ: belfry.z+5.50 };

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
        uv[j*2]=q.dot(u)/(isRoof?1.8:2.4);
        uv[j*2+1]=q.dot(v)/(isRoof?2.16:1.6);
      }
    }
    if(last>=0)geo.addGroup(start,p.count-start,last);
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    const mesh=new T.Mesh(geo,materials);
    mesh.name=o.name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
  });
  return {root,dispose(){
    root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
    materials.forEach(m=>m.dispose());
    [stone.map,stone.bumpMap,tiles.map,tiles.bumpMap].forEach(t=>t.dispose());
  }};
}

export function buildTemple(parent:T.Group,height:(x:number,z:number)=>number){
  const anchor=new T.Group();
  anchor.position.set(belfry.x,height(belfry.x,belfry.z),belfry.z);parent.add(anchor);
  let disposed=false, temple:ReturnType<typeof textureTemple>|undefined;
  new GLTFLoader().load('./assets/temple.glb',gltf=>{
    if(!disposed){
      temple=textureTemple(gltf.scene);anchor.add(temple.root);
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
