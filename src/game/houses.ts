import * as T from 'three';
import {villageRoads,bellPath} from './camp';
import {createSettlementModels,type Placement} from './settlementModels';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createMasonrySurface,masonryWorldMeters,type MasonryId} from './masonryTextures';

type Finish=`concept-${HouseStyle}`|'stone'|'cutStone'|'rubble'|'ashlar'|'limestone'|'slate'|'plaster'|'wood'|'roof'|'thatch'|'iron'|'glass'|'soil'|'leaf';
export type HouseStyle='timber'|'stone'|'thatch'|'hall'|'jetty'|'barn';
export type HouseSite={x:number,z:number,w:number,d:number,h:number,roof:number,plaster:number,open:boolean,style:HouseStyle,turn?:0|1|2|3,yard?:'left'|'right'|'back',smoke?:boolean};
const cottage=(x:number,z:number,w:number,d:number,h:number,style:HouseStyle,turn:0|1|2|3=0,yard?:HouseSite['yard'],smoke=false):HouseSite=>{
  const roof=style==='thatch'?0x9b8657:style==='stone'?0x687779:style==='barn'?0x705347:style==='jetty'?0x866357:0x887061;
  return {x,z,w,d,h,style,turn,yard,smoke,open:false,roof,plaster:style==='stone'?0x918a7f:style==='thatch'?0xc9b48d:0xc9bca1};
};
export const HOUSE_SCALE=1.15;
export const houseSites:HouseSite[]=([
  // Existing quest and shop doorways remain at exactly their original positions.
  {x:94,z:-98,w:8,d:6,h:3.5,roof:0x9a6750,plaster:0xd6c6a9,open:true,style:'timber',smoke:true},
  {x:82,z:-93,w:8,d:6,h:2.87,roof:0x76818a,plaster:0xc9bba1,open:true,style:'jetty',smoke:true},
  {x:106,z:-95,w:8,d:6,h:3.14,roof:0x776a65,plaster:0xccbfaa,open:true,style:'stone',smoke:true},
  cottage(65.6,-91,7.3,6.4,3.05,'jetty',1,'back'),
  cottage(107.3,-40.4,7.2,7.1,3.1,'barn',2,'back'),
  cottage(120,-99.2,5.6,6,2.7,'thatch',0,'back'),
  cottage(47.4,-97.9,7.2,8.6,3,'stone',2,'back',true),
  cottage(81,-132.8,8.8,9.3,3.4,'hall',0,'back',true),
  cottage(95,-141.9,7.8,6.5,3.2,'jetty',2,'back'),
  cottage(104,-115,5.8,5.5,2.8,'thatch',1,'back'),
  cottage(37.9,-66,5.1,6.2,2.75,'thatch',3,'back'),
  cottage(77.7,-40.7,7.2,8.2,3.35,'stone',2,'back'),
  cottage(119.7,-41.8,6.2,7.4,3,'barn',2,'back',true),
  cottage(153.2,-73.8,8.5,6.9,3.15,'jetty',1,'back'),
  cottage(174.3,-59.6,6.4,6.6,2.9,'stone',1,'back'),
  cottage(59,-42.8,5.8,6,2.65,'timber',2,'back'),
  // New outer lanes: smaller crofts, wide farm halls and irregularly oriented homes.
  cottage(39,-123.3,6.6,8.3,2.65,'thatch',0,'back',true),
  cottage(82.3,-22,6.3,7.8,2.95,'stone',1,'back'),
  cottage(94,-6.1,7.8,12.3,3.6,'barn',2,'back'),
  cottage(107,-10.3,6.1,7,2.7,'thatch',2,'back'),
  cottage(121,-9.9,8.1,7.8,3.4,'jetty',2,'back'),
  cottage(160,-26.3,6.4,9.5,3.1,'hall',2,'back',true),
  cottage(58,-118.2,7.3,8.1,2.8,'barn',0,'back',true),
  cottage(107.4,-161.1,5.8,6.6,2.8,'thatch',0,'back'),
  cottage(95,-164.4,7.6,10.5,3.05,'hall',0,'back'),
  cottage(82.1,-162.3,5.5,7,2.75,'thatch',0,'back'),
  cottage(52,-142.2,6.8,7.3,3,'stone',1,'back',true),
  cottage(190,-112,8.7,12.8,3.5,'hall',1,'back'),
  cottage(69.2,-158.9,6.5,7.5,3.15,'jetty',0,'back'),
  cottage(193,-137,5.7,6.3,2.7,'thatch',1,'back'),
  cottage(135.7,-83.3,5.1,4.6,2.6,'timber',2,'back'),
] satisfies HouseSite[]).map(s=>({...s,w:s.w*HOUSE_SCALE,d:s.d*HOUSE_SCALE,h:s.h*HOUSE_SCALE}));

export function housePoint(s:HouseSite,x:number,z:number){
  const turn=s.turn??0,dx=x-s.x,dz=z-s.z;
  return turn===1?{x:s.x+dz,z:s.z-dx}:turn===2?{x:s.x-dx,z:s.z-dz}:turn===3?{x:s.x-dz,z:s.z+dx}:{x,z};
}
export function housePlot(s:HouseSite){
  const w=s.w/(s.open?1:HOUSE_SCALE),d=s.d/(s.open?1:HOUSE_SCALE);
  return {left:-w/2-(s.open?0:2.1),right:w/2+(s.open?0:2.1),back:-d/2-(s.open?0:6.5),front:d/2+(s.open?0:2.5)};
}
export function houseYard(s:HouseSite){
  if(!s.yard)return null;
  const back=s.yard==='back',q=s.yard==='left'?-1:1;
  const w=s.w/HOUSE_SCALE,d=s.d/HOUSE_SCALE;
  const width=back?w+1.6:7.8,depth=back?5.3:d+2.1;
  return {x:back?s.x:s.x+q*(w/2+.75+width/2),z:back?s.z-d/2-.75-depth/2:s.z,w:width,d:depth,back,q};
}

// Short visible paths from each open gate to its nearest public lane.
export const houseAccessRoads=houseSites.filter(s=>!s.open).map(s=>{
  const gate=housePoint(s,s.x,s.z+housePlot(s).front),front=housePoint(s,s.x,s.z+Math.min(s.d/2+.5,housePlot(s).front-.5));
  let nearest={...gate},distance=Infinity;
  for(const road of [...villageRoads,bellPath])for(let i=1;i<road.length;i++){
    const [x,z]=road[i-1],[u,v]=road[i],dx=u-x,dz=v-z;
    const t=T.MathUtils.clamp(((gate.x-x)*dx+(gate.z-z)*dz)/(dx*dx+dz*dz),0,1);
    const q={x:x+t*dx,z:z+t*dz},d=Math.hypot(q.x-gate.x,q.z-gate.z);
    if(d<distance){nearest=q;distance=d;}
  }
  return [[front.x,front.z],[gate.x,gate.z],[nearest.x,nearest.z]];
});

function tile(kind:Finish){
  const n=256,c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d')!;
  const im=ctx.createImageData(n,n);
  const hash=(x:number,y:number)=>{const a=Math.sin(x*127.1+y*311.7+71.03)*43758.5453;return a-Math.floor(a);};
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let r=0,g=0,b=0;
    const grain=(hash(x,y)-.5)*16+5*Math.sin(x*.31)*Math.cos(y*.28);
    if(kind==='stone'||kind==='roof'){
      const cols=kind==='stone'?4:7,rows=kind==='stone'?5:8;
      const row=Math.floor(y/n*rows),fy=y/n*rows-row;
      const u=x/n*cols+(row%2)*.5,col=Math.floor(u),fx=u-col;
      const edge=Math.min(fx,1-fx,fy,1-fy),seed=hash(T.MathUtils.euclideanModulo(col,cols),row);
      const mortar=T.MathUtils.smoothstep(edge,.025,.075);
      const shadow=kind==='roof'?(1-T.MathUtils.smoothstep(fy,.025,.20))*45:0;
      const l=T.MathUtils.lerp(92,185+seed*35+grain-shadow,mortar);
      r=l;g=l*.96;b=l*.89;
    }else if(kind==='thatch'){
      const u=x/n*47+Math.sin(y*.025)*.18;
      const straw=Math.pow(.5+.5*Math.cos(u*Math.PI*2),5);
      const bundle=Math.sin(x*.72+Math.sin(y*.12))*10;
      const shadow=20*Math.pow(.5+.5*Math.cos(y/n*Math.PI*2*5),8);
      const l=156+grain+23*straw+bundle-shadow;
      r=l;g=l*.90;b=l*.65;
    }else if(kind==='wood'){
      const course=x/n*5,fx=course-Math.floor(course);
      const striation=Math.sin(x*.56+3*Math.sin(y*.037))+Math.cos(x*1.72+Math.sin(y*.08)*3);
      const l=(fx<.025||fx>.975?75:157+14*striation+hash(Math.floor(course),0)*30+grain);
      r=l;g=l*.85;b=l*.71;
    }else if(kind==='plaster'){
      const mottled=12*Math.sin(x*.07+y*.04)*Math.cos(y*.083-x*.04)+grain;
      r=222+mottled;g=218+mottled;b=203+mottled;
    }else if(kind==='glass'){r=61+grain;g=77+grain;b=74+grain;}
    else if(kind==='soil'){r=124+grain;g=105+grain;b=77+grain;}
    else if(kind==='leaf'){r=118+grain;g=154+grain;b=85+grain;}
    else {r=130+grain;g=134+grain;b=138+grain;}
    im.data.set([r,g,b,255],(y*n+x)*4);
  }
  ctx.putImageData(im,0,0);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;
  return t;
}

export function makeHouseKit(parent:T.Group,wallWorld:(x:number,z:number,w:number,d:number,jumpHeight?:number)=>void,
  shadeWorld:(x:number,z:number,r:number)=>void,occlude:(meshes:T.Mesh[])=>void,height:(x:number,z:number)=>number=()=>0){
  const imported=createSettlementModels();
  const finishes:Finish[]=['cutStone','stone','plaster','wood','iron','soil','leaf'];
  const photoIds:Partial<Record<Finish,MasonryId>>={cutStone:'carvedStone',stone:'roughGray'};
  const photos=new Map<Finish,ReturnType<typeof createMasonrySurface>>();
  const textures={} as Record<Finish,T.Texture>;
  for(const k of finishes){
    const id=photoIds[k];
    if(id){const surface=createMasonrySurface(id);photos.set(k,surface);textures[k]=surface.map;}
    else textures[k]=tile(k);
  }
  // Six artist-owned photo atlases. Fixed-size canvases keep GPU storage
  // stable; a content-hashed embedded backup survives stale Pages caches.
  let disposed=false;
  const atlasTimers=new Set<ReturnType<typeof setTimeout>>();
  let fallback:Promise<Record<string,string>>|undefined;
  const backup=():Promise<Record<string,string>>=>fallback??=import('./houseAtlasFallback').then(m=>m.houseAtlasFallback).catch(():Record<string,string>=>({}));
  for(const style of ['timber','stone','hall','barn','jetty','thatch'] as const){
    const c=document.createElement('canvas');c.width=c.height=1024;
    const ctx=c.getContext('2d')!;ctx.fillStyle='#847763';ctx.fillRect(0,0,1024,1024);
    const tex=new T.CanvasTexture(c);tex.name='house-concept/'+style;
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
    textures[`concept-${style}`]=tex;
    const url='./assets/house-concepts/'+style+'.webp';
    let ready=false,backupStarted=false;
    let timer:ReturnType<typeof setTimeout>|undefined;
    function clearTimer(){if(timer!==undefined){clearTimeout(timer);atlasTimers.delete(timer);timer=undefined;}}
    function load(src:string,onError:()=>void){
      const img=new Image();
      img.onload=()=>{
        if(disposed||ready)return;
        try{
          if(!img.naturalWidth||!img.naturalHeight)throw Error('empty image');
          ctx.drawImage(img,0,0,1024,1024);
          tex.needsUpdate=true;ready=true;clearTimer();
        }catch{onError();}
      };
      img.onerror=()=>{if(!ready&&!disposed)onError();};img.src=src;
    }
    function recover(){
      if(ready||disposed||backupStarted)return;
      backupStarted=true;clearTimer();
      const retry=()=>{if(!ready&&!disposed)load(url+'?retry='+Date.now(),()=>console.warn('House atlas unavailable:',style));};
      void backup().then(images=>{if(ready||disposed)return;const data=images[style];if(data)load(data,retry);else retry();});
    }
    // A cold or partially cached deployment should never leave a facade blank.
    if(typeof window!=='undefined'){timer=setTimeout(recover,3200);atlasTimers.add(timer);}
    load(url+'?v=ravenwood2',recover);
  }
  const materials:T.Material[]=[];
  const smokeTexture=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d')!;
    const g=ctx.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'#e1e2ddcc');g.addColorStop(.38,'#d7dad899');g.addColorStop(1,'#c7cecb00');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    return new T.CanvasTexture(c);
  })();
  const smoke:{x:number,y:number,z:number,sprites:T.Sprite[]}[]=[];
  const units:{x:number,z:number,group:T.Group}[]=[];
  let building:T.Group=parent;
  let batches=new Map<Finish,T.BufferGeometry[]>();
  let current:HouseSite|undefined;
  const world=(x:number,z:number)=>current?housePoint(current,x,z):{x,z};
  function wall(x:number,z:number,w:number,d:number,jumpHeight?:number){
    const p=world(x,z);if((current?.turn??0)%2===1)[w,d]=[d,w];
    wallWorld(p.x,p.z,w,d,jumpHeight);
  }
  function shade(x:number,z:number,r:number){const p=world(x,z);shadeWorld(p.x,p.z,r);}

  function add(g:T.BufferGeometry,kind:Finish,color:number,x:number,y:number,z:number,roll=0,yaw=0,referenceUV=false){
    // Use metre-based projections on every face, including triangular gables.
    if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
    g.rotateZ(roll).rotateY(yaw);
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
    const c=new T.Color(color),colors=new Float32Array(p.count*3);
    if(photos.has(kind))c.lerp(new T.Color(0xffffff),.82);
    const tileSize=kind==='wood'?1.5:kind==='roof'?2.9:kind==='thatch'?2.1:photoIds[kind]?masonryWorldMeters(photoIds[kind]!):2.8;
    for(let i=0;i<p.count;i++){
      c.toArray(colors,i*3);
      const a=p.getX(i),b=p.getY(i),d=p.getZ(i);
      if(referenceUV)continue;
      if(kind==='roof'||kind==='thatch'||kind==='slate'){
        uv.setXY(i,(d+z)/tileSize,(a*Math.cos(roll)+b*Math.sin(roll))/(kind==='slate'?3.7:tileSize));
      }else if(Math.abs(n.getY(i))>.75)uv.setXY(i,(a+x)/tileSize,(d+z)/tileSize);
      else if(Math.abs(n.getX(i))>Math.abs(n.getZ(i)))uv.setXY(i,(d+z)/tileSize,(b+y)/tileSize);
      else uv.setXY(i,(a+x)/tileSize,(b+y)/tileSize);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    const at=world(x,z);if(current?.turn)g.rotateY(current.turn*Math.PI/2);
    g.translate(at.x,y,at.z);
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind)!.push(g);
  }
  function box(k:Finish,c:number,x:number,y:number,z:number,w:number,h:number,d:number,roll=0,yaw=0){
    add(new T.BoxGeometry(w,h,d),k,c,x,y,z,roll,yaw);
  }
  function flush(fade=true){
    const meshes:T.Mesh[]=[];
    for(const [kind,list] of batches){
      const geo=mergeGeometries(list);list.forEach(g=>g.dispose());
      const mat=new T.MeshStandardMaterial({map:textures[kind],bumpMap:kind.startsWith('concept-')?textures[kind]:photos.get(kind)?.bumpMap??null,bumpScale:kind.startsWith('concept-')?.028:kind==='cutStone'||kind==='slate'?.013:.018,vertexColors:true,roughness:kind==='glass'?.62:.93});
      materials.push(mat);const mesh=new T.Mesh(geo,mat);mesh.castShadow=kind!=='soil'&&kind!=='leaf';mesh.receiveShadow=true;building.add(mesh);meshes.push(mesh);
    }
    batches=new Map();
    if(fade)occlude(meshes);
  }
  function house(s:HouseSite,index:number){
    current=s;building=new T.Group();building.name='Ravenwood '+s.style;building.position.y=height(s.x,s.z);parent.add(building);units.push({x:s.x,z:s.z,group:building});
    // Artist sheets are orthographic, not repeating tiling textures. The long
    // facade faces the road; the gables are on the two short ends.
    const {x,z,open,style}=s;
    const wood=0x735b42,stone=0xb3ada1,plaster=0xc9c0ad;
    const k:Finish=`concept-${style}`,thatch=style==='thatch'||style==='timber',jetty=style==='jetty',hall=style==='hall',shed=style==='barn'||jetty;
    const half=s.w/2,depth=open?s.d:Math.min(s.d,s.w*.64),deep=depth/2;
    const front=z+deep,back=z-deep,over=thatch?.43:.34;
    const h=open?s.h:Math.max(2.37,Math.min(s.h,s.w*(style==='thatch'?.34:.41)));
    const mainW=s.w*(shed&&!open?.81:1),mainX=x+(shed&&!open?(jetty?-.095:.095)*s.w:0);
    const upper=jetty?Math.max(1.84,h*.82):0;
    const eave=h+upper,peak=eave+depth*(thatch?.60:.49);
    const slots={facade:[0,0,512,256],side:[512,0,512,384],roof:[0,384,512,256],stone:[512,384,256,256],wood:[768,384,256,256],gable:[0,640,512,384],annex:[512,640,512,384]} as const;
    type Slot=keyof typeof slots;
    type V=[number,number,number];
    type U=[number,number];
    const uvAt=(slot:Slot,u:number,v:number):U=>{
      const [a,b,w,d]=slots[slot];return [(a+2+u*(w-4))/1024,1-(b+2+v*(d-4))/1024];
    };
    function polygon(points:V[],uvs:U[],slot:Slot,color=0xffffff){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(p=>[p[0]-x,p[1],p[2]-z]),3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uvs.flatMap(p=>uvAt(slot,...p)),2));
      g.setIndex(points.length===3?[0,1,2]:[0,1,2,0,2,3]);g.computeVertexNormals();
      add(g,k,color,x,0,z,0,0,true);
    }
    function facade(l:number,r:number,bot:number,top:number,zz:number,slot:Slot='facade',u0=0,u1=1,v0=0,v1=1,face=1){
      const p:V[]=[[l,bot,zz],[r,bot,zz],[r,top,zz],[l,top,zz]],uv:U[]=[[u0,v1],[u1,v1],[u1,v0],[u0,v0]];
      if(face<0){p.reverse();uv.reverse();}polygon(p,uv,slot);
    }
    function side(xx:number,b:number,f:number,bot:number,top:number,sign:number,v0=0,v1=1,slot:Slot='side',u0=0,u1=1){
      const p:V[]=[[xx,bot,f],[xx,bot,b],[xx,top,b],[xx,top,f]];
      const uv:U[]=[[u1,v1],[u0,v1],[u0,v0],[u1,v0]];
      if(sign<0){p.reverse();uv.reverse();}polygon(p,uv,slot);
    }
    function detailBox(slot:Slot,xx:number,yy:number,zz:number,w:number,hh:number,dd:number,yaw=0,roll=0,color=0xffffff){
      const g=new T.BoxGeometry(w,hh,dd);
      const uv=g.getAttribute('uv'); for(let i=0;i<uv.count;i++){const [u,v]=uvAt(slot,uv.getX(i),1-uv.getY(i));uv.setXY(i,u,v);}
      add(g,k,color,xx,yy,zz,roll,yaw,true);
    }
    function timber(a:V,b:V,width:number,slot:Slot='wood'){
      const av=new T.Vector3(...a),bv=new T.Vector3(...b),dir=bv.clone().sub(av),mid=av.clone().add(bv).multiplyScalar(.5);
      const g=new T.BoxGeometry(dir.length(),width,width),uv=g.getAttribute('uv');
      for(let i=0;i<uv.count;i++){const [u,v]=uvAt(slot,uv.getX(i),1-uv.getY(i));uv.setXY(i,u,v);}
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),dir.normalize()));
      add(g,k,0xffffff,mid.x,mid.y,mid.z,0,0,true);
    }
    function gable(xx:number,b:number,f:number,base:number,top:number,sign:number){
      const p:V[]=[[xx,base,f],[xx,base,b],[xx,top,(f+b)/2]],uv:U[]=[[1,1],[0,1],[.5,0]];
      if(sign<0){p.reverse();uv.reverse();}polygon(p,uv,'gable');
    }
    function roof(l:number,r:number,b:number,f:number,base:number,top:number,cross=false){
      // A real pitched roof, with thickness at the edge and exposed rafters.
      const mid=(b+f)/2,run=(f-b)/2,hang=over,edge=base-(top-base)*hang/run;
      const left=l-over,right=r+over;
      const transform=(p:V):V=>cross?[mainX+p[2]-z,p[1],z+p[0]-mainX]:p;
      // The two slopes share the same ridge, with opposite-facing winding.
      for(const q of [-1,1]){
        const end=mid+q*(run+hang),p:V[]=[[left,edge,end],[right,edge,end],[right,top,mid],[left,top,mid]];
        const uv:U[]=[[0,1],[1,1],[1,0],[0,0]];
        if(q<0){p.reverse();uv.reverse();}
        if(cross){p.reverse();uv.reverse();}
        polygon(p.map(transform),uv,'roof');
        const thickness=thatch?.30:.13;
        const skirt:V[]=[[left,edge-thickness,end],[right,edge-thickness,end],[right,edge,end],[left,edge,end]];
        const suv:U[]=[[0,.94],[1,.94],[1,1],[0,1]];
        if(q<0){skirt.reverse();suv.reverse();}if(cross){skirt.reverse();suv.reverse();}
        polygon(skirt.map(transform),suv,'roof');
        // Closed underside and end caps: never expose a paper-thin roof
        // when the camera rotates down toward the walls.
        const underside=p.map(v=>[v[0],v[1]-thickness,v[2]] as V).reverse();
        polygon(underside.map(transform),[...uv].reverse(),'roof',0x97918a);
        for(const a of [left,right]){
          const endCap:V[]=[[a,edge-thickness,end],[a,edge,end],[a,top,mid],[a,top-thickness,mid]];
          const endUV:U[]=[[0,1],[.08,1],[.08,0],[0,0]];
          if((a===left)===(q<0)){endCap.reverse();endUV.reverse();}
          if(cross){endCap.reverse();endUV.reverse();}
          polygon(endCap.map(transform),endUV,'roof');
          if(!thatch)timber(transform([a,edge-.09,end]),transform([a,top-.10,mid]),.19);
        }
        // Uneven hanging thatch bundles rather than a perfectly straight plank.
        if(thatch)for(let i=0,n=Math.ceil((right-left)/.24);i<n;i++){
          const a=T.MathUtils.lerp(left,right,i/n),b=T.MathUtils.lerp(left,right,(i+1)/n);
          const drop=.09+.10*(.5+.5*Math.sin(i*12.17));
          const fringe:V[]=[[a,edge-thickness-drop,end],[b,edge-thickness-drop*.65,end],[b,edge-.045,end],[a,edge-.045,end]];
          const fuv:U[]=[[i/n,1],[(i+1)/n,1],[(i+1)/n,.88],[i/n,.88]];
          if(q<0){fringe.reverse();fuv.reverse();}if(cross){fringe.reverse();fuv.reverse();}
          polygon(fringe.map(transform),fuv,'roof');
        }
        if(!thatch)for(let a=l+.20;a<r;a+=.70)timber(transform([a,edge-.11,end]),transform([a,edge+.28,end-q*.57]),.15);
      }
      timber(transform([left,top+.035,mid]),transform([right,top+.035,mid]),thatch?.20:.14,thatch?'wood':'roof');
      // Thin tie-down branches and the rustic ridge pole distinguish the two straw roofs.
      if(thatch)for(let a=l+.32;a<r;a+=1.08)for(const q of [-1,1])timber(transform([a,top+.15,mid]),transform([a+.10,top-.36,mid+q*.43]),.075);
    }
    function lowerBody(l:number,r:number,b:number,f:number,hh:number,slot:Slot='facade',entry=false,topV=0,bottomV=1,sideV=0,sideBottom=1){
      const w=r-l,c=(l+r)/2;
      if(entry){
        // Keep the original 2.24m door opening and internal furniture footprint.
        const door=1.12,uL=.5-door/w,uR=.5+door/w,lintel=Math.min(2.65,hh-.10);
        facade(l,c-door,0,hh,f,slot,0,uL,topV,bottomV);
        facade(c+door,r,0,hh,f,slot,uR,1,topV,bottomV);
        facade(c-door,c+door,lintel,hh,f,slot,uL,uR,topV,topV+(bottomV-topV)*(1-lintel/hh));
        // Interior plaster used to share the exact outer facade plane.
        // Leave a real, 4cm inset from every reference-textured outer face,
        // including the perpendicular faces at the corners. No z-fighting.
        const inset=.045,thickness=.25,offset=inset+thickness/2;
        const inner:Finish=style==='stone'||style==='jetty'?'stone':'plaster';
        const innerColor=inner==='stone'?stone:plaster;
        box(inner,innerColor,c,hh/2,b+offset,w-inset*2,hh,thickness);
        box(inner,innerColor,c,(hh+lintel)/2,f-offset,2*door,hh-lintel,thickness);
        wall(c,b,w,.28);
        for(const q of [-1,1]){
          const xx=c+q*(w/2-.14);
          box(inner,innerColor,c+q*(w/2-offset),hh/2,(b+f)/2,thickness,hh,f-b-2*(inset+thickness));
          const span=w/2-door-inset;
          box(inner,innerColor,c+q*(door+span/2),hh/2,f-offset,span,hh,thickness);
          wall(xx,(b+f)/2,.28,f-b);
          wall(c+q*(w/2+door)/2,f,w/2-door,.28);
          detailBox('wood',c+q*door,lintel/2,f+.05,.15,lintel,.22);
        }
        detailBox('wood',c,lintel+.07,f+.09,2.38,.19,.25);
      }else{
        facade(l,r,0,hh,f,slot,0,1,topV,bottomV);
        wall(c,(b+f)/2,w,f-b);
      }
      facade(l,r,0,hh,b,'side',0,1,sideV,sideBottom,-1);
      side(l,b,f,0,hh,-1,sideV,sideBottom);side(r,b,f,0,hh,1,sideV,sideBottom);
      if(!entry&&slot==='facade'&&style!=='stone'&&style!=='jetty'&&style!=='barn'){
        const fraction=style==='thatch'?.24:.21,baseHeight=hh*fraction;
        facade(l-.055,r+.055,0,baseHeight,f+.065,slot,0,1,bottomV-(bottomV-topV)*fraction,bottomV);
        facade(l-.055,r+.055,0,baseHeight,b-.065,'side',0,1,sideBottom-(sideBottom-sideV)*fraction,sideBottom,-1);
        side(l-.065,b-.055,f+.055,0,baseHeight,-1,sideBottom-(sideBottom-sideV)*fraction,sideBottom);
        side(r+.065,b-.055,f+.055,0,baseHeight,1,sideBottom-(sideBottom-sideV)*fraction,sideBottom);
      }
    }
    const l=mainX-mainW/2,r=mainX+mainW/2;
    for(const a of [-half*.75,0,half*.75])shade(x+a,z,Math.max(3,deep*.8));
    // Grounded foundations, steps and doorway do not disappear with walls.
    const stepX=hall&&!open?x-s.w*.12:style==='thatch'&&!open?x-s.w*.12:mainX;
    if(style!=='thatch'){
      box('cutStone',stone,stepX,.10,front-(hall&&!open?depth*.26:0)+.16,Math.min(1.8,mainW*.23),.20,.60);
    }
    if(open)box('wood',0x907252,mainX,.035,z,mainW-.3,.07,depth-.3);
    flush(false);

    if(hall&&!open){
      // An actual recessed L-shaped plan; no invisible rectangular wall across the recess.
      const wingW=s.w*.39,wingX=r-wingW/2,mainFront=front-depth*.26,wingBack=back+depth*.45;
      facade(l,r-wingW,0,h,mainFront,'facade');
      facade(l,r,0,h,back,'side',0,1,0,1,-1);
      side(l,back,mainFront,0,h,-1);
      side(r,back,front,0,h,1);
      facade(r-wingW,r,0,h,front,'annex');
      side(r-wingW,mainFront,front,0,h,-1);
      wall((l+r)/2,(back+mainFront)/2,r-l,mainFront-back);
      wall(wingX,(mainFront+front)/2,wingW,front-mainFront);
      const mainTop=h+(mainFront-back)*.50;
      gable(l,back,mainFront,h,mainTop,-1);gable(r,back,mainFront,h,mainTop,1);
      roof(l,r,back,mainFront,h,mainTop);
      const wingPeak=Math.min(mainTop-.05,h+wingW*.58);
      // Front-facing gable and perpendicular roof over the wing.
      polygon([[r-wingW,h,front+.006],[r,h,front+.006],[wingX,wingPeak,front+.006]],[[0,1],[1,1],[.5,0]],'gable');
      // Convert the cross-roof local coordinates around the main origin.
      roof(mainX+wingBack-z,mainX+front-z,z+(r-wingW)-mainX,z+r-mainX,h,wingPeak,true);
    }else{
      const split=jetty?.51:0,sideSplit=jetty?.48:0;
      lowerBody(l,r,back,front,h,'facade',open,split,1,sideSplit,1);
      if(jetty){
        const j=.20,ul=l-j,ur=r+j,ub=back-j,uf=front+j;
        // Jettied upper storey, real projecting floor and visible joist ends.
        facade(ul,ur,h,eave,uf,'facade',0,1,0,split);
        facade(ul,ur,h,eave,ub,'side',0,1,0,sideSplit,-1);
        side(ul,ub,uf,h,eave,-1,0,sideSplit);side(ur,ub,uf,h,eave,1,0,sideSplit);
        detailBox('wood',mainX,h+.015,z,mainW+.48,.19,depth+.48);
        for(const q of [-1,1])for(let a=l+.3;a<r;a+=.65)detailBox('wood',a,h-.13,z+q*(deep+.14),.17,.23,.49);
        gable(ul,ub,uf,eave,peak,-1);gable(ur,ub,uf,eave,peak,1);roof(ul,ur,ub,uf,eave,peak);
      }else{
        gable(l,back,front,h,peak,-1);gable(r,back,front,h,peak,1);roof(l,r,back,front,h,peak);
      }
      // Three-dimensional shutter/lintel relief, sampled from exactly the
      // same facade pixels to avoid double-painted doors and mismatched frames.
      const windows:Record<HouseStyle,[number,number,number,number][]> = {
        timber:[[.12,.34,.08,.56],[.67,.88,.08,.56]],stone:[[.09,.32,.16,.68],[.72,.92,.16,.68]],
        hall:[[.12,.42,.12,.65]],barn:[[.15,.30,.32,.73],[.70,.85,.32,.73]],
        jetty:[[.12,.30,.54,.83],[.70,.89,.54,.83]],thatch:[[.69,.84,.09,.58]]
      };
      for(const [a,b,c,d] of windows[style]){
        // In the two-storey model the source split is not quite halfway.
        const floorMap=(v:number)=>jetty?(v<split?h+upper*(1-v/split):h*(1-(v-split)/(1-split))):h*(1-v);
        facade(l+mainW*a,l+mainW*b,floorMap(d),floorMap(c),front+.045,'facade',a,b,c,d);
      }
      if(style==='stone'){
        // Stone cottage's original timber entrance canopy.
        const porchW=Math.min(2.55,mainW*.29),pd=open?.82:1.04,ph=h*.92;
        for(const q of [-1,1]){
          detailBox('wood',mainX+q*porchW*.43,ph*.50,front+pd,.17,ph,.17);
          detailBox('stone',mainX+q*porchW*.43,.14,front+pd,.29,.28,.28);
          wall(mainX+q*porchW*.43,front+pd,.20,.20);
          timber([mainX+q*porchW*.43,ph*.64,front+pd],[mainX+q*porchW*.20,ph,front+pd],.13);
        }
        const pl=mainX-porchW/2,pr=mainX+porchW/2,pz=front+pd+.20;
        polygon([[pl,ph,pz],[pr,ph,pz],[mainX,ph+.61,pz]],[[0,1],[1,1],[.5,0]],'gable');
        for(const q of [-1,1]){
          const edge=mainX+q*porchW/2,p:V[]=[[edge,ph,pz],[edge,ph,front-.05],[mainX,ph+.65,front-.05],[mainX,ph+.65,pz]];
          const uv:U[]=[[0,1],[1,1],[1,0],[0,0]];
          if(q<0){p.reverse();uv.reverse();}polygon(p,uv,'roof');
          timber([edge,ph,pz],[mainX,ph+.65,pz],.15);
        }
      }
      if(shed&&!open){
        // Tiled lean-to on the low side, with the original stacked timber
        // or boarded shed facade; the footprint is inside the allocated plot.
        const q=jetty?1:-1,inside=q>0?r:l,outside=x+q*half,sl=Math.min(inside,outside),sr=Math.max(inside,outside);
        const sb=back+depth*.22,sf=front-.04,sh=h*.67,high=h*.93;
        lowerBody(sl,sr,sb,sf,sh,'annex');
        const p:V[]=[[sl,q<0?sh:high,sf+.16],[sr,q<0?high:sh,sf+.16],[sr,q<0?high:sh,sb-.15],[sl,q<0?sh:high,sb-.15]];
        polygon(p,[[0,1],[1,1],[1,0],[0,0]],'roof');
        const outerX=outside+q*.015;
        side(outerX,sb,sf,0,sh,q,0,1,'annex');
        timber([sl,q<0?sh:high,sf+.17],[sr,q<0?high:sh,sf+.17],.14);
      }
    }
    const cx=style==='jetty'||style==='timber'?mainX+mainW*.33:mainX-mainW*.35,cz=z-depth*.19,cy=peak+.54;
    if(style!=='thatch'){
      const ch=style==='timber'?.56:.70,base=peak-depth*.38;
      detailBox('stone',cx,(cy+base)/2,cz,ch,cy-base,ch);
      detailBox('stone',cx,cy+.04,cz,ch+.17,.16,ch+.17);
      box('iron',0x393631,cx,cy+.13,cz,ch*.64,.03,ch*.64);
    }
    flush();
    if(s.smoke&&style!=='thatch'){
      const sprites=Array.from({length:6},()=>{
        const sprite=new T.Sprite(new T.SpriteMaterial({map:smokeTexture,color:0xbbc5c7,transparent:true,opacity:.08,depthWrite:false}));
        sprite.visible=false;building.add(sprite);return sprite;
      });
      const p=world(cx,cz);smoke.push({x:p.x,y:cy+.24,z:p.z,sprites});
    }
    const yard=houseYard(s);
    if(yard){
      const {x:center,z:yardZ,w:width,d:depth,back:isBack,q}=yard;
      box('soil',0x99805d,center,.045,yardZ,width,.09,depth);flush(false);
      for(let row=0;row<4;row++){
        const xx=center+(row-1.5)*(width/4.7);
        box('soil',0x98734e,xx,.17,yardZ,width/5.6,.23,depth-1.25);
        for(let j=0;j<9;j++){
          const zz=yardZ-depth*.35+j*depth*.085;
          add(new T.ConeGeometry(.21,.36,5),'leaf',row%2?0x8eaa6b:0x6b9854,xx,.38,zz);
        }
      }
      // Separate pile of cut wood and a trough on the larger crofts.
      const cornerX=center-width*.35,cornerZ=yardZ-depth*.36;
      box('wood',wood,cornerX,.29,cornerZ,1.05,.53,.74);
      box('wood',0x926f48,cornerX,.57,cornerZ,1.20,.12,.87);
      flush();
    }
    if(!s.open){
      // A complete, independently fenced croft, with a walkable open gate
      // on the front side facing its lane. The garden occupies the back.
      const plot=housePlot(s),l=s.x+plot.left,r=s.x+plot.right,n=s.z+plot.back,f=s.z+plot.front;
      const gap=1.35,placements:Placement[]=[],placeholder=new T.Group();
      building.add(placeholder);const fallbackGeo=new T.BoxGeometry(),fallbackMat=new T.MeshStandardMaterial({color:0x735b42,roughness:.95});
      function fence(ax:number,az:number,bx:number,bz:number){
        const len=Math.hypot(bx-ax,bz-az),count=Math.ceil(len/3.2);
        const a=world(ax,az),b=world(bx,bz),yaw=Math.atan2(a.z-b.z,b.x-a.x);
        for(let i=0;i<count;i++){
          const u=(i+.5)/count,p={x:T.MathUtils.lerp(a.x,b.x,u),z:T.MathUtils.lerp(a.z,b.z,u)};
          placements.push({...p,y:0,w:len/count+.035,h:1.25,d:.26,yaw});
          for(const y of [.36,.86]){
            const rail=new T.Mesh(fallbackGeo,fallbackMat);rail.position.set(p.x,y,p.z);rail.rotation.y=yaw;rail.scale.set(len/count,.15,.13);placeholder.add(rail);
          }
          const post=new T.Mesh(fallbackGeo,fallbackMat);post.position.set(p.x,.60,p.z);post.scale.set(.18,1.2,.18);placeholder.add(post);
        }
        wall((ax+bx)/2,(az+bz)/2,Math.max(.26,Math.abs(bx-ax)),Math.max(.26,Math.abs(bz-az)),1.25);
      }
      fence(l,n,r,n);fence(l,n,l,f);fence(r,n,r,f);fence(l,f,s.x-gap,f);fence(s.x+gap,f,r,f);
      void imported.batch('fence',building,placements,placeholder);
      // Open leaf folds into the yard alongside the entry, leaving the full
      // 2.7 m access gap free of collision.
      const p=world(s.x-gap-.10,f-1.10),q=world(s.x-gap-.10,f+.10);
      void imported.batch('gate',building,[{...p,y:0,w:2.4,h:1.55,d:.20,yaw:Math.atan2(p.z-q.z,q.x-p.x)}]);
    }
    current=undefined;building=parent;
  }
  houseSites.forEach(house);
  return {update(t:number,active:boolean,px=0,pz=0,camera?:T.Vector3){
    for(const unit of units){
      // Geometry beyond the fog range need not enter the render list.
      const distance=Math.hypot(unit.x-(camera?.x??px),unit.z-(camera?.z??pz));
      unit.group.visible=distance<108||Math.hypot(unit.x-px,unit.z-pz)<56;
    }
    for(const c of smoke)for(let i=0;i<c.sprites.length;i++){
      const p=c.sprites[i],f=(t*.13+i/c.sprites.length)%1;
      p.visible=active&&Math.hypot(c.x-px,c.z-pz)<62;p.position.set(c.x+f*2.7+Math.sin(f*6+i)*.3,c.y+f*4.6,c.z+f*.9);
      p.scale.setScalar(.7+f*2.3);p.material.opacity=.19*Math.sin(Math.PI*f)*(1-f*.48);
    }
  },dispose(){disposed=true;imported.dispose();for(const timer of atlasTimers)clearTimeout(timer);atlasTimers.clear();for(const [kind,texture] of Object.entries(textures))if(!photos.has(kind as Finish))texture.dispose();for(const photo of photos.values())photo.dispose();smokeTexture.dispose();materials.forEach(m=>m.dispose());smoke.forEach(c=>c.sprites.forEach(s=>s.material.dispose()));}};
}
