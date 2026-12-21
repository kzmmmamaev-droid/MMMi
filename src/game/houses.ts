import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createMasonrySurface,masonryWorldMeters,type MasonryId} from './masonryTextures';

type Finish='stone'|'cutStone'|'rubble'|'ashlar'|'limestone'|'slate'|'plaster'|'wood'|'roof'|'thatch'|'iron'|'glass'|'soil'|'leaf';
export type HouseStyle='timber'|'stone'|'thatch'|'hall'|'jetty'|'barn';
export type HouseSite={x:number,z:number,w:number,d:number,h:number,roof:number,plaster:number,open:boolean,style:HouseStyle,turn?:0|1|2|3,yard?:'left'|'right'|'back',smoke?:boolean};
const cottage=(x:number,z:number,w:number,d:number,h:number,style:HouseStyle,turn:0|1|2|3=0,yard?:HouseSite['yard'],smoke=false):HouseSite=>{
  const roof=style==='thatch'?0x9b8657:style==='stone'?0x687779:style==='barn'?0x705347:style==='jetty'?0x866357:0x887061;
  return {x,z,w,d,h,style,turn,yard,smoke,open:false,roof,plaster:style==='stone'?0x918a7f:style==='thatch'?0xc9b48d:0xc9bca1};
};
export const houseSites:HouseSite[]=[
  // Existing quest and shop doorways remain at exactly their original positions.
  {x:94,z:-98,w:8,d:6,h:3.5,roof:0x9a6750,plaster:0xd6c6a9,open:true,style:'hall',smoke:true},
  {x:82,z:-93,w:8,d:6,h:2.87,roof:0x76818a,plaster:0xc9bba1,open:true,style:'jetty',smoke:true},
  {x:106,z:-95,w:8,d:6,h:3.14,roof:0x776a65,plaster:0xccbfaa,open:true,style:'stone',smoke:true},
  cottage(84,-76,7.3,6.4,3.05,'jetty',2),
  cottage(101,-73,7.2,7.1,3.1,'hall',2),
  cottage(110,-78,5.6,6.0,2.7,'thatch',1),
  cottage(66,-97,7.2,8.6,3.0,'stone',1,'back',true),
  cottage(81,-113,8.8,9.3,3.4,'hall',0,undefined,true),
  cottage(95,-114,7.8,6.5,3.2,'jetty',2),
  cottage(105,-122,5.8,5.5,2.8,'thatch',2),
  cottage(58,-70,5.1,6.2,2.75,'thatch',1),
  cottage(81,-59,7.2,8.2,3.35,'stone',2),
  cottage(102,-59,6.2,7.4,3.0,'timber',2,undefined,true),
  cottage(115,-62,8.5,6.9,3.15,'jetty',2),
  cottage(129,-78,6.4,6.6,2.9,'stone',3),
  cottage(64,-85,5.8,6.0,2.65,'timber',1),
  // New outer lanes: smaller crofts, wide farm halls and irregularly oriented homes.
  cottage(46,-90,6.6,8.3,2.65,'thatch',1,'back',true),
  cottage(48,-67,6.3,7.8,2.95,'stone',1,'back'),
  cottage(51.5,-37,7.8,12.3,3.6,'barn',1),
  cottage(71,-43,6.1,7.0,2.7,'thatch',0,'left'),
  cottage(84,-39,8.1,7.8,3.4,'jetty',0),
  cottage(103,-40,6.4,9.5,3.1,'hall',0,'right',true),
  cottage(124,-40,7.3,8.1,2.8,'stone',0,undefined,true),
  cottage(139,-39,5.8,6.6,2.8,'thatch',3),
  cottage(146,-83,7.6,10.5,3.05,'hall',3,'back'),
  cottage(139,-100,5.5,7.0,2.75,'thatch',3),
  cottage(57,-120,6.8,7.3,3.0,'stone',1,'back',true),
  cottage(70,-129,8.7,12.8,3.5,'hall',0),
  cottage(87,-132,6.5,7.5,3.15,'jetty',0,'left'),
  cottage(99,-137,5.7,6.3,2.7,'thatch',0),
  cottage(128,-62,5.1,4.6,2.6,'timber',3),
];

export function housePoint(s:HouseSite,x:number,z:number){
  const turn=s.turn??0,dx=x-s.x,dz=z-s.z;
  return turn===1?{x:s.x+dz,z:s.z-dx}:turn===2?{x:s.x-dx,z:s.z-dz}:turn===3?{x:s.x-dz,z:s.z+dx}:{x,z};
}
export function houseYard(s:HouseSite){
  if(!s.yard)return null;
  const back=s.yard==='back',q=s.yard==='left'?-1:1;
  const width=back?s.w+1.6:7.8,depth=back?8.3:s.d+2.1;
  return {x:back?s.x:s.x+q*(s.w/2+.75+width/2),z:back?s.z-s.d/2-.75-depth/2:s.z,w:width,d:depth,back,q};
}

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

export function makeHouseKit(parent:T.Group,wallWorld:(x:number,z:number,w:number,d:number)=>void,
  shadeWorld:(x:number,z:number,r:number)=>void,occlude:(meshes:T.Mesh[])=>void){
  const finishes:Finish[]=['stone','cutStone','rubble','ashlar','limestone','slate','plaster','wood','roof','thatch','iron','glass','soil','leaf'];
  const photoIds:Partial<Record<Finish,MasonryId>>={stone:'roughGray',cutStone:'carvedStone',rubble:'fieldstone',ashlar:'cobbleWall',limestone:'limestone',slate:'templeRoof'};
  const photos=new Map<Finish,ReturnType<typeof createMasonrySurface>>();
  const textures={} as Record<Finish,T.Texture>;
  for(const k of finishes){
    const id=photoIds[k];
    if(id){const surface=createMasonrySurface(id);photos.set(k,surface);textures[k]=surface.map;}
    else textures[k]=tile(k);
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
  function wall(x:number,z:number,w:number,d:number){
    const p=world(x,z);if((current?.turn??0)%2===1)[w,d]=[d,w];
    wallWorld(p.x,p.z,w,d);
  }
  function shade(x:number,z:number,r:number){const p=world(x,z);shadeWorld(p.x,p.z,r);}

  function add(g:T.BufferGeometry,kind:Finish,color:number,x:number,y:number,z:number,roll=0,yaw=0){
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
  function beam(x1:number,y1:number,z:number,x2:number,y2:number,width:number,color=0x59402c){
    box('wood',color,(x1+x2)/2,(y1+y2)/2,z,Math.hypot(x2-x1,y2-y1),width,.18,Math.atan2(y2-y1,x2-x1));
  }
  function flush(fade=true){
    const meshes:T.Mesh[]=[];
    for(const [kind,list] of batches){
      const geo=mergeGeometries(list);list.forEach(g=>g.dispose());
      const mat=new T.MeshStandardMaterial({map:textures[kind],bumpMap:photos.get(kind)?.bumpMap??null,bumpScale:kind==='cutStone'||kind==='slate'?.013:.018,vertexColors:true,roughness:kind==='glass'?.62:.93});
      materials.push(mat);const mesh=new T.Mesh(geo,mat);mesh.castShadow=kind!=='soil'&&kind!=='leaf';mesh.receiveShadow=true;building.add(mesh);meshes.push(mesh);
    }
    batches=new Map();
    if(fade)occlude(meshes);
  }
  function house(s:HouseSite,index:number){
    current=s;building=new T.Group();building.name='Ravenwood '+s.style;parent.add(building);units.push({x:s.x,z:s.z,group:building});
    const {x,z,w,d,h,open,style}=s,half=w/2,deep=d/2,front=z+deep,back=z-deep;
    const masonry=style==='stone',thatch=style==='thatch',jetty=style==='jetty',barn=style==='barn',hall=style==='hall';
    const wood=style==='jetty'?0x5b3827:style==='barn'?0x664a33:0x735239,stone=0x969187,plaster=s.plaster,roof=s.roof;
    const stoneFinishes:Finish[]=['stone','rubble','ashlar','limestone'];
    const fill:Finish=masonry?stoneFinishes[index%stoneFinishes.length]:barn?'wood':'plaster';
    const ridge=half*(thatch?1.00:hall?.82:barn?.80:masonry?.58:.76)+(index%3)*.10, over=thatch?.64:.42;
    const roofType:Finish=thatch?'thatch':masonry?'slate':'roof';
    const eave=h+.25+(jetty?2.05:0);
    const roofHalf=half+(jetty?.40:0),roofDeep=deep+(jetty?.30:0);
    for(const a of [-half*.75,0,half*.75])shade(x+a,z,Math.max(3,deep*.8));
    // Foundation and floor are never part of a cutaway.
    if(open){
      box('wood',0x907252,x,.035,z,w-.3,.07,d-.3);
      box('stone',stone,x,.15,back,w+.32,.3,.38);
      for(const q of [-1,1]){
        box('stone',stone,x+q*half,.15,z,.38,.30,d+.3);
        box('stone',stone,x+q*(half+1.12)/2,.15,front,half-1.12,.30,.38);
      }
    }else box('stone',stone,x,.19,z,w+.32,.38,d+.3);
    box('cutStone',stone,x,.12,front+.42,1.9,.24,.8);
    flush(false);
    // Solid collision for most houses; the three quest/shop buildings have an actual doorway.
    if(!open)wall(x,z,w,d);
    else{
      wall(x,back,w,.28);for(const q of [-1,1]){wall(x+q*(half-.13),z,.28,d);wall(x+q*(half+1.12)/2,front,half-1.12,.28);}
    }
    box(fill,plaster,x,h/2+.12,back,w,h+.24,.28);
    for(const q of [-1,1]){
      box(fill,plaster,x+q*(half-.13),h/2+.12,z,.28,h+.24,d);
      box(fill,plaster,x+q*(half+1.12)/2,h/2+.12,front,half-1.12,h+.24,.28);
      box(masonry?'stone':'wood',masonry?stone:wood,x+q*half,h/2+.24,front,.26,h+.25,.32);
      box(masonry?'stone':'wood',masonry?stone:wood,x+q*half,h/2+.24,back,.26,h+.25,.32);
      box('wood',wood,x+q*1.12,1.52,front+.11,.22,2.50,.24);
      // Side wall structural beams and corner stone piers.
      for(const zz of masonry?[]:hall?[z-deep*.53,z,z+deep*.53,back+.4,front-.4]:[z,back+.4,front-.4]){
        box('wood',wood,x+q*(half+.02),h/2+.24,zz,.21,h,.24);
      }
      box('wood',wood,x+q*(half+.02),h+.18,z,.24,.23,d+.4);
      box('wood',wood,x+q*(half+.02),.58,z,.21,.23,d+.3);
      // Recessed-looking leaded glass with vertical and horizontal muntins.
      for(const zz of barn?[]:hall?[z-deep*.66,z,z+deep*.66]:masonry?[z-deep*.40,z+deep*.40]:[z-deep*.47,z+deep*.44]){
        const xx=x+q*(half+.041);
        box('glass',0xc2baa0,xx,1.9,zz,.08,1.13,1.08);
        for(const k of [-1,1]){
          box('wood',wood,xx+q*.055,1.9,zz+k*.58,.15,1.32,.16);
          box('wood',wood,xx+q*.05,1.9+k*.59,zz,.15,.14,1.25);
        }
        box('wood',wood,xx+q*.075,1.9,zz,.12,1.1,.10);
        box('wood',wood,xx+q*.075,1.90,zz,.12,.10,1.1);
        box('cutStone',stone,xx+q*.11,1.28,zz,.30,.15,1.38);
      }
      const xx=x+q*(half+1.12)/2;
      if(!barn){
      box('glass',0x9b997e,xx,1.93,front+.16,1.12,1.27,.065);
      for(const r of [-1,1]){
        box('wood',wood,xx+r*.61,1.93,front+.21,.16,1.48,.13);
        box('wood',wood,xx,1.93+r*.69,front+.21,1.35,.17,.13);
        if((index+q)%3!==0){
          box('wood',0x8e785b,xx+r*.88,1.93,front+.20,.40,1.27,.12);
          box('wood',wood,xx+r*.88,1.67,front+.29,.42,.09,.08);
        }
      }
      box('wood',wood,xx,1.93,front+.2,.09,1.22,.13);
      box('wood',wood,xx,1.93,front+.2,1.17,.09,.13);
      box('cutStone',stone,xx,1.23,front+.25,1.4,.15,.32);
      }
      // Half-timber diagonal braces in the lower panels and under the eaves.
      if(!masonry&&!barn){
        beam(x+q*1.23,h+.10,front+.17,x+q*(half-.15),h*.67,.17);
        beam(x+q*1.23,.56,front+.17,x+q*(half-.15),1.18,.16);
      }else if(masonry){
        for(let j=0;j<4;j++)box('cutStone',0xada598,x+q*(half-.13),.44+j*.73,front+.15,.52,.33,.32);
      }

    }
    const lintel=2.65;box(fill,plaster,x,(h+.24+lintel)/2,front,2.24,Math.max(.15,h+.24-lintel),.28);
    box('wood',wood,x,2.69,front+.16,2.55,.28,.31);
    box('wood',wood,x,h+.19,front+.14,w+.07,.25,.24);
    box('wood',wood,x,h+.19,back-.14,w+.07,.25,.24);
    box('wood',wood,x,.56,front+.14,w+.09,.21,.24);
    if(!open){
      box('wood',0x87664a,x,barn?1.62:1.48,front+.075,barn?3.5:2.05,barn?2.85:2.30,.17);
      if(barn){
        box('wood',wood,x,1.62,front+.18,.13,2.85,.16);
        for(const q of [-1,1]){box('wood',wood,x+q*1.82,1.62,front+.19,.23,2.98,.25);beam(x+q*.14,.36,front+.21,x+q*1.65,2.81,.16);}
        box('wood',wood,x,3.11,front+.19,3.93,.26,.25);
      }
      for(const yy of [.82,2.15])box('iron',0x645d54,x,yy,front+.18,1.88,.11,.08);
      box('iron',0x493f36,x+.67,1.38,front+.24,.14,.12,.09);
      beam(x-.87,.55,front+.20,x+.85,2.35,.13,0x6d4a30);
    }
    flush();
    if(jetty){
      // Late medieval jettied upper chamber with a projecting floor.
      const upper=1.82,y=h+.31+upper/2;
      box('wood',wood,x,h+.27,z,w+.86,.28,d+.70);
      box('plaster',plaster,x,y,z,w+.68,upper,d+.53);
      for(const face of [-1,1]){
        const zz=z+face*(deep+.29);
        for(const dx of [-half-.24,-half*.48,0,half*.48,half+.24])box('wood',wood,x+dx,y,zz,.19,upper,.23);
        box('wood',wood,x,y+upper/2,zz,w+.73,.22,.21);
        box('wood',wood,x,y-upper/2,zz,w+.73,.20,.21);
        for(const dx of [-half*.48,half*.48]){
          box('glass',0xaaa18b,x+dx,y+.03,zz+face*.12,1.10,1.05,.07);
          for(const sx of [-1,1]){
            box('wood',wood,x+dx+sx*.61,y+.03,zz+face*.15,.12,1.19,.13);
            box('wood',wood,x+dx,y+.03+sx*.59,zz+face*.15,1.35,.13,.13);
          }
          box('wood',wood,x+dx,y+.03,zz+face*.16,.09,1,.12);
          box('wood',wood,x+dx,y+.03,zz+face*.16,1.13,.09,.12);
        }
        for(const q of [-1,1])beam(x+q*half,h-.46,zz,x+q*(half+.18),h+.2,.19);
      }
      for(const q of [-1,1]){
        const xx=x+q*(half+.36);
        for(const zz of [back-.22,z,front+.22])box('wood',wood,xx,y,zz,.20,upper,.22);
        for(const yy of [y-upper/2,y+upper/2])box('wood',wood,xx,yy,z,.22,.18,d+.70);
        box('glass',0xaaa18b,xx+q*.07,y,z,.075,.94,1.12);
        for(const zz of [z-.64,z+.64])box('wood',wood,xx+q*.08,y,zz,.14,1.13,.15);
      }
      flush();
    }
    // Two actual triangular gable end walls, rather than a stack of shrinking boxes.
    const triangle=new T.Shape();triangle.moveTo(-roofHalf,0);triangle.lineTo(roofHalf,0);triangle.lineTo(0,ridge);triangle.closePath();
    for(const zz of [z-roofDeep-.04,z+roofDeep-.04]){
      add(new T.ExtrudeGeometry(triangle,{depth:.20,bevelEnabled:false}),fill,plaster,x,eave,zz);
      box('wood',wood,x,eave+ridge*.48,zz+.23,.20,ridge*.96,.22);
      beam(x-roofHalf,eave+.02,zz+.22,x,eave+ridge,.22);
      beam(x+roofHalf,eave+.02,zz+.22,x,eave+ridge,.22);
      beam(x-roofHalf*.55,eave+.05,zz+.22,x,eave+ridge*.58,.13);
      beam(x+roofHalf*.55,eave+.05,zz+.22,x,eave+ridge*.58,.13);
    }
    const run=roofHalf+over,angle=Math.atan2(ridge,roofHalf),slope=run/Math.cos(angle);
    const peak=eave+ridge;
    for(const q of [-1,1]){
      box(roofType,roof,x+q*run/2,peak-run/2*Math.tan(angle)+.07,z,slope,thatch?.37:.24,roofDeep*2+.95,-q*angle);
      // Raised tile courses provide silhouette and overlap shadows without individual tile meshes.
      for(let j=1;j<=(thatch?4:7);j++){
        const a=run*j/(thatch?5:8);
        box(roofType,roof,x+q*a,peak-a*Math.tan(angle)+.21,z,.12,thatch?.12:.08,roofDeep*2+.93,-q*angle);
      }
      box('wood',wood,x+q*run,peak-run*Math.tan(angle)-.06,z,.27,.25,roofDeep*2+1.0);
    }
    if(thatch){
      add(new T.CylinderGeometry(.31,.31,roofDeep*2+1.0,8).rotateX(Math.PI/2),'thatch',roof,x,peak+.20,z);
      for(const q of [-1,1])box('thatch',roof,x+q*run,peak-run*Math.tan(angle)+.035,z,.45,.36,roofDeep*2+.96);
    }else box(roofType,roof,x,peak+.19,z,.38,.27,roofDeep*2+1.05);
    if(!open&&!jetty&&!barn&&index%3===0){
      const porchD=1.35,porchW=2.85;
      for(const q of [-1,1]){
        box('wood',wood,x+q*1.21,1.38,front+porchD,.16,2.6,.18);
        box('cutStone',stone,x+q*1.21,.17,front+porchD,.36,.33,.36);
      }
      // Shallow lean-to roof, with eave fascia and knee braces.
      add(new T.BoxGeometry(porchW,.19,porchD+1.0).rotateX(.24),roofType,roof,x,2.87,front+porchD*.53);
      box('wood',wood,x,2.60,front+porchD+.27,porchW,.17,.22);
      beam(x-1.21,2.03,front+porchD,x-.70,2.63,.13);
      beam(x+1.21,2.03,front+porchD,x+.70,2.63,.13);
    }
    const cx=x+half*.57,cz=z-deep*.40,cy=peak+.85;
    if(!barn){
      const ch=thatch?.58:.78;
      box('stone',masonry?0x91867b:0x847465,cx,cy-1.35,cz,ch,2.7,ch+.07);
      box('cutStone',0xaaa49a,cx,cy+.05,cz,ch+.22,.21,ch+.24);
      box('iron',0x393631,cx,cy+.17,cz,ch*.69,.06,ch*.69);
    }
    flush();
    if(s.smoke){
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
      // Wattle / timber railing, with a clear entrance on the homeward side.
      function fence(ax:number,az:number,bx:number,bz:number){
        const length=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(-(bz-az),bx-ax),count=Math.ceil(length/.88);
        for(let i=0;i<=count;i++){
          const f=i/count,xx=T.MathUtils.lerp(ax,bx,f),zz=T.MathUtils.lerp(az,bz,f);
          box('wood',wood,xx,.63,zz,.14,1.26,.15);
          add(new T.ConeGeometry(.11,.18,4),'wood',wood,xx,1.35,zz,0,Math.PI/4);
        }
        for(const hh of [.40,.72,1.02])box('wood',0x88684b,(ax+bx)/2,hh,(az+bz)/2,length,.11,.14,0,yaw);
        wall((ax+bx)/2,(az+bz)/2,Math.max(.18,Math.abs(bx-ax)),Math.max(.18,Math.abs(bz-az)));
      }
      const l=center-width/2,r=center+width/2,n=yardZ-depth/2,f=yardZ+depth/2;
      if(isBack){fence(l,n,center-1.10,n);fence(center+1.10,n,r,n);fence(l,n,l,f);fence(r,n,r,f);}
      else{
        const outside=center+q*width/2;
        fence(outside,n,outside,yardZ-1.10);fence(outside,yardZ+1.10,outside,f);
        fence(l,n,r,n);fence(l,f,r,f);
      }
      // Separate pile of cut wood and a trough on the larger crofts.
      const cornerX=center-width*.35,cornerZ=yardZ-depth*.36;
      box('wood',wood,cornerX,.29,cornerZ,1.05,.53,.74);
      box('wood',0x926f48,cornerX,.57,cornerZ,1.20,.12,.87);
      flush();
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
  },dispose(){for(const [kind,texture] of Object.entries(textures))if(!photos.has(kind as Finish))texture.dispose();for(const photo of photos.values())photo.dispose();smokeTexture.dispose();materials.forEach(m=>m.dispose());smoke.forEach(c=>c.sprites.forEach(s=>s.material.dispose()));}};
}
