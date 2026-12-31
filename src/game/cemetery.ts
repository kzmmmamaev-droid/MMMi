import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {graveyard} from './camp';
import {createMasonrySurface,masonryWorldMeters,STONE_DETAIL_METERS} from './masonryTextures';

type Kind='stone'|'masonry'|'paving'|'moss'|'iron'|'earth';
type Wall=(x:number,z:number,w:number,d:number,jumpHeight?:number)=>void;
const M=T.MathUtils;
export const graveyardGateWidth=4.2;
export const graves:readonly {x:number,z:number,style:number,scale:number,yaw:number}[]=
  Array.from({length:28},(_,i)=>{
    const row=Math.floor(i/7),col=i%7;
    // Keep an axial path from the gate to the memorial. Irregular offsets
    // suggest several generations of burials rather than identical tiles.
    const lane=col<3?[-11.3,-8.2,-4.9][col]:[4.4,7.3,10.2,12.5][col-3];
    return {x:graveyard.x+lane+.18*Math.sin(i*7.7),z:graveyard.z+7.7-row*4.85+.22*Math.sin(i*1.8),
      style:i%7,scale:.82+.28*(.5+.5*Math.sin(i*2.7)),yaw:.09*Math.sin(i*4.9)};
  });

export function buildCemetery(parent:T.Group,height:(x:number,z:number)=>number,wall:Wall,shade:(x:number,z:number,r:number)=>void,occlude:(meshes:T.Mesh[])=>void){
  const root=new T.Group();root.name='Ravenwood churchyard';parent.add(root);
  const stone=createMasonrySurface('carvedStone'),masonry=createMasonrySurface('mossWall'),paving=createMasonrySurface('mossPaving');
  const photos={stone,masonry,paving} as const,materials:T.Material[]=[];
  let batches=new Map<Kind,T.BufferGeometry[]>();
  const gray=0x9a968b,light=0xb1aba0,dark=0x77766f,moss=0x586044,iron=0x302f2b;
  function paint(geo:T.BufferGeometry,kind:Kind,color:number,x:number,y:number,z:number,yaw=0,roll=0,pitch=0){
    if(geo.index){const original=geo;geo=geo.toNonIndexed();original.dispose();}
    geo.rotateX(pitch).rotateZ(roll).rotateY(yaw).translate(x,y+height(x,z),z);
    const p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
    const col=new Float32Array(p.count*3),c=new T.Color(color);
    const textured=kind==='stone'||kind==='masonry'||kind==='paving';
    if(textured)c.lerp(new T.Color(0xffffff),.63);
    const scale=kind==='masonry'?masonryWorldMeters('mossWall'):kind==='paving'?masonryWorldMeters('mossPaving'):STONE_DETAIL_METERS;
    for(let i=0;i<p.count;i++){
      const wx=p.getX(i),wy=p.getY(i),wz=p.getZ(i);
      if(Math.abs(n.getY(i))>.65)uv.setXY(i,wx/scale,wz/scale);
      else if(Math.abs(n.getX(i))>Math.abs(n.getZ(i)))uv.setXY(i,wz/scale,wy/scale);
      else uv.setXY(i,wx/scale,wy/scale);
      const tint=.90+.11*Math.sin(wx*.84+wz*.29)+.025*Math.cos(wy*4+wz);
      col[i*3]=c.r*tint;col[i*3+1]=c.g*tint;col[i*3+2]=c.b*tint;
    }
    geo.setAttribute('color',new T.BufferAttribute(col,3));
    if(!batches.has(kind))batches.set(kind,[]);
    batches.get(kind)!.push(geo);
  }
  function box(k:Kind,c:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,roll=0){
    paint(new T.BoxGeometry(w,h,d),k,c,x,y,z,yaw,roll);
  }
  function cyl(k:Kind,c:number,x:number,y:number,z:number,r1:number,r2:number,h:number,segments=8){
    paint(new T.CylinderGeometry(r1,r2,h,segments),k,c,x,y,z);
  }
  function flush(fade=true){
    const meshes:T.Mesh[]=[];
    for(const [kind,list] of batches){
      const geo=mergeGeometries(list);list.forEach(g=>g.dispose());
      const photo=kind==='stone'||kind==='masonry'||kind==='paving'?photos[kind]:null;
      const material=new T.MeshStandardMaterial({map:photo?.map??null,bumpMap:photo?.bumpMap??null,bumpScale:kind==='stone'?.012:.018,vertexColors:true,roughness:kind==='iron'?.78:.97,metalness:kind==='iron'?.38:0});
      materials.push(material);
      const mesh=new T.Mesh(geo,material);mesh.castShadow=kind!=='earth'&&kind!=='moss'&&kind!=='paving';mesh.receiveShadow=true;root.add(mesh);meshes.push(mesh);
    }
    batches=new Map();
    if(fade&&meshes.length)occlude(meshes);
  }

  const {x:cx,z:cz,halfWidth:hw,halfDepth:hd}=graveyard;
  // Worn paving along the central aisle, branching off the village footpath.
  box('paving',0x93806a,cx,.025,cz,3.55,.05,hd*2-.5);
  box('paving',0x8c7d68,cx,.024,cz,hw*2-.5,.04,1.52);
  flush(false);
  function boundary(ax:number,az:number,bx:number,bz:number){
    const len=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(-(bz-az),bx-ax),mx=(ax+bx)/2,mz=(az+bz)/2;
    box('masonry',dark,mx,.26,mz,len,.52,.62,yaw);
    box('stone',gray,mx,.58,mz,len,.15,.74,yaw);
    const count=Math.ceil(len/.60);
    for(let i=0;i<=count;i++){
      const t=i/count,x=M.lerp(ax,bx,t),z=M.lerp(az,bz,t);
      box('iron',iron,x,1.10,z,.073,1.02,.073);
      paint(new T.ConeGeometry(.087,.25,4),'iron',iron,x,1.71,z,Math.PI/4);
      if(i%6===0){
        box('masonry',gray,x,.70,z,.56,1.40,.56);
        box('stone',light,x,1.44,z,.70,.18,.70);
        paint(new T.ConeGeometry(.43,.23,4),'stone',dark,x,1.64,z,Math.PI/4);
      }
    }
    for(const hh of [.90,1.43])box('iron',iron,mx,hh,mz,len,.065,.09,yaw);
    wall(mx,mz,Math.max(.7,Math.abs(bx-ax)),Math.max(.7,Math.abs(bz-az)),1.835);
    flush();
  }
  boundary(cx-hw,cz-hd,cx+hw,cz-hd);
  boundary(cx-hw,cz-hd,cx-hw,cz+hd);
  boundary(cx+hw,cz-hd,cx+hw,cz+hd);
  boundary(cx-hw,cz+hd,cx-graveyardGateWidth/2,cz+hd);
  boundary(cx+graveyardGateWidth/2,cz+hd,cx+hw,cz+hd);
  // Tall masonry gate pillars and wrought iron arch overhead.
  for(const s of [-1,1]){
    const x=cx+s*(graveyardGateWidth/2);
    box('masonry',dark,x,1.12,cz+hd,.87,2.25,.84);
    box('stone',light,x,2.28,cz+hd,1.03,.22,1.02);
    paint(new T.ConeGeometry(.57,.38,4),'stone',gray,x,2.54,cz+hd,Math.PI/4);
    wall(x,cz+hd,.87,.84);
  }
  const arch=new T.CatmullRomCurve3(Array.from({length:10},(_,i)=>{
    const a=Math.PI-i*Math.PI/9;
    return new T.Vector3(Math.cos(a)*graveyardGateWidth/2,2.23+Math.sin(a)*.95,0);
  }));
  paint(new T.TubeGeometry(arch,16,.061,6,false),'iron',iron,cx,0,cz+hd);
  flush();

  function shapedStone(x:number,y:number,z:number,w:number,h:number,d:number,pointed:boolean,yaw:number,c:number){
    const s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h*.67);
    if(pointed)s.quadraticCurveTo(w*.44,h*.86,0,h),s.quadraticCurveTo(-w*.44,h*.86,-w/2,h*.67);
    else s.quadraticCurveTo(w/2,h,0,h),s.quadraticCurveTo(-w/2,h,-w/2,h*.67);
    s.closePath();
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.038,bevelThickness:.025,bevelSegments:1,curveSegments:6});
    g.translate(0,0,-d/2);paint(g,'stone',c,x,y,z,yaw);
  }
  function cross(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0){
    box('stone',c,x,y+h*.5,z,w*.23,h,d,yaw);
    box('stone',c,x,y+h*.70,z,w,h*.15,d,yaw);
  }
  for(const [index,g] of graves.entries()){
    const {x,z,style,scale:s,yaw}=g;
    const color=new T.Color(gray).multiplyScalar(.78+.36*(.5+.5*Math.sin(index*3.1))).getHex();
    // Burial plot, worn edging slabs and moss. Each group occludes separately.
    box('earth',0x797158,x,.04,z,1.48*s,.08,2.55*s,yaw);
    shade(x,z,1.35*s);
    if(style===4||style===5){
      // Carved chest tomb with stepped lid, recessed panel and recumbent effigy.
      box('stone',dark,x,.14*s,z,1.45*s,.28*s,2.64*s,yaw);
      box('stone',color,x,.50*s,z,1.23*s,.62*s,2.35*s,yaw);
      box('stone',light,x,.84*s,z,1.42*s,.16*s,2.48*s,yaw);
      for(const side of [-1,1])for(const zz of [-.65,0,.65])box('stone',dark,x+side*.62*s,.51*s,z+zz*s,.065,.34*s,.43*s,yaw);
      if(style===5){
        // Recumbent carved effigy: folded hands, face, hood and robe folds.
        paint(new T.SphereGeometry(.31*s,9,7).scale(.82,.54,1.95),'stone',color,x,1.00*s,z+.07*s,yaw);
        paint(new T.SphereGeometry(.20*s,10,8).scale(.8,.60,1.04),'stone',light,x,1.05*s,z-.74*s,yaw);
        box('stone',light,x-.085*s,1.15*s,z-.15*s,.13*s,.10*s,.48*s,yaw,.12);
        box('stone',light,x+.085*s,1.15*s,z-.15*s,.13*s,.10*s,.48*s,yaw,-.12);
        for(let i=0;i<4;i++)box('stone',dark,x+(i-1.5)*.11*s,1.07*s,z+.41*s,.025*s,.045*s,.62*s,yaw);
      }else{
        box('stone',dark,x,.94*s,z,.09*s,.045*s,1.46*s,yaw);
        box('stone',dark,x,.94*s,z-.42*s,.71*s,.045*s,.08*s,yaw);
      }
      wall(x,z,1.43*s,2.47*s);
    }else if(style===2){
      // Medieval cross grave with a tiered stone footing.
      box('stone',dark,x,.12*s,z-.85*s,1.15*s,.24*s,.84*s,yaw);
      box('stone',color,x,.33*s,z-.85*s,.83*s,.25*s,.65*s,yaw);
      cross(x,.45*s,z-.85*s,.92*s,1.45*s,.22*s,light,yaw);
      wall(x,z-.85*s,1.15*s,.84*s);
    }else if(style===3){
      // Flat grave slab with carved cross and a chipped side.
      box('stone',color,x,.15*s,z,1.31*s,.22*s,2.28*s,yaw,.035);
      box('stone',dark,x,.282*s,z,.09*s,.025*s,1.51*s,yaw);
      box('stone',dark,x,.282*s,z-.45*s,.62*s,.025*s,.08*s,yaw);
      for(let j=0;j<4;j++)box('stone',dark,x,.282*s,z+.35*s+j*.18*s,.52*s,.018*s,.034*s,yaw);
    }else{
      const headZ=z-.88*s,w=(style===6?.84:1.01)*s,h=(style===0?1.05:style===1?1.55:1.28)*s;
      box('stone',dark,x,.13*s,headZ,w+.30*s,.26*s,.62*s,yaw);
      shapedStone(x,.23*s,headZ,w,h,.23*s,style===1,yaw,color);
      // Recessed-looking incised cross, border, weathered strokes.
      const face=headZ+.154*s;
      box('stone',dark,x,.23*s+h*.65,face,.068*s,.48*s,.032*s,yaw);
      box('stone',dark,x,.23*s+h*.74,face,.37*s,.065*s,.032*s,yaw);
      for(let line=0;line<3;line++)box('stone',dark,x,.23*s+h*(.38-line*.12),face,.53*s,.035*s,.026*s,yaw);
      for(const q of [-1,1])box('stone',light,x+q*w*.44,.23*s+h*.40,face,.05*s,h*.75,.04*s,yaw);
      wall(x,headZ,w+.21*s,.62*s);
    }
    // Small dank clumps, not brightly coloured ornaments.
    for(let j=0;j<3;j++){
      const dx=x+(j-1)*.39*s,dz=z+.75*s+.14*Math.sin(index+j);
      paint(new T.IcosahedronGeometry(.15*s,0).scale(1.6,.28,.8),'moss',moss,dx,.1*s,dz);
    }
    flush(style!==3);
  }

  // Central memorial at the north end: a modest stone hooded mourner,
  // hands clasped over a tablet. Sculptural silhouette rather than a block.
  const sx=cx,sz=cz-hd+2.25;
  box('stone',dark,sx,.19,sz,2.15,.38,1.72);
  box('stone',gray,sx,.61,sz,1.65,.48,1.24);
  box('stone',light,sx,.90,sz,1.78,.16,1.35);
  cyl('stone',gray,sx,1.49,sz,.30,.62,1.17,10);
  paint(new T.SphereGeometry(.39,10,7).scale(.86,.95,.75),'stone',gray,sx,2.07,sz);
  paint(new T.SphereGeometry(.24,10,8).scale(.78,1.04,.55),'stone',light,sx,2.14,sz+.23);
  paint(new T.SphereGeometry(.32,10,7).scale(.96,1.04,.86),'stone',dark,sx,2.23,sz-.045);
  for(const q of [-1,1]){
    paint(new T.CapsuleGeometry(.115,.47,3,7),'stone',gray,sx+q*.24,1.86,sz+.20,0,q*.61);
    paint(new T.SphereGeometry(.105,7,5).scale(.9,1.25,.85),'stone',light,sx+q*.09,1.65,sz+.45);
    paint(new T.CylinderGeometry(.027,.047,.76,5),'stone',light,sx+q*.27,1.39,sz+.35,0,q*.10);
  }
  box('stone',dark,sx,1.57,sz+.48,.35,.47,.12);
  wall(sx,sz,2.15,1.72);shade(sx,sz,2);
  flush();
  return {root,dispose(){Object.values(photos).forEach(photo=>photo.dispose());materials.forEach(m=>m.dispose());root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});root.removeFromParent();}};
}
