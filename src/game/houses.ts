import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type Finish='stone'|'plaster'|'wood'|'roof'|'iron'|'glass'|'soil'|'leaf';
export type HouseSite={x:number,z:number,w:number,d:number,h:number,roof:number,plaster:number,open:boolean,yard?:'left'|'right',smoke?:boolean};
export const houseSites:HouseSite[]=[
  {x:94,z:-98,w:8,d:6,h:3.5,roof:0x9a6750,plaster:0xd6c6a9,open:true,smoke:true},
  {x:82,z:-93,w:8,d:6,h:2.87,roof:0x76818a,plaster:0xc9bba1,open:true,smoke:true},
  {x:106,z:-95,w:8,d:6,h:3.14,roof:0x776a65,plaster:0xccbfaa,open:true,smoke:true},
  {x:84,z:-76,w:8,d:6,h:3.05,roof:0x926f58,plaster:0xd7c5a1,open:false},
  {x:101,z:-73,w:8,d:6,h:3.1,roof:0x6f8373,plaster:0xc5c1a8,open:false},
  {x:109,z:-78,w:7,d:5.7,h:2.7,roof:0x936750,plaster:0xe2cbae,open:false},
  {x:69,z:-95,w:7.5,d:6.5,h:3.0,roof:0x756f66,plaster:0xc2b7a0,open:false,yard:'left',smoke:true},
  {x:80,z:-107,w:7.5,d:6.7,h:3.6,roof:0x8c6655,plaster:0xd3c5a8,open:false,yard:'left'},
  {x:94,z:-112,w:8,d:6.4,h:3.2,roof:0x637b78,plaster:0xcdbea1,open:false},
  {x:103,z:-119,w:6.7,d:5.6,h:2.8,roof:0x8c6854,plaster:0xc7b99d,open:false},
  {x:68,z:-64,w:6.6,d:5.4,h:2.8,roof:0x92755a,plaster:0xc8be9f,open:false},
  {x:84,z:-61,w:8.4,d:6.2,h:3.35,roof:0x7d695b,plaster:0xd9cdb6,open:false,yard:'left',smoke:true},
  {x:99,z:-59,w:7.6,d:5.7,h:3.0,roof:0x657675,plaster:0xcbb998,open:false,yard:'right'},
  {x:114,z:-65,w:7.4,d:6.2,h:3.1,roof:0x906953,plaster:0xd1c1a5,open:false,smoke:true},
  {x:123,z:-77,w:7,d:5.9,h:2.9,roof:0x797363,plaster:0xc0b297,open:false},
  {x:66,z:-79,w:6.5,d:5.7,h:2.65,roof:0x8c6b55,plaster:0xcdbca4,open:false},
];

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

export function makeHouseKit(parent:T.Group,wall:(x:number,z:number,w:number,d:number)=>void,
  shade:(x:number,z:number,r:number)=>void,occlude:(meshes:T.Mesh[])=>void){
  const finishes:Finish[]=['stone','plaster','wood','roof','iron','glass','soil','leaf'];
  const textures={} as Record<Finish,T.Texture>;for(const k of finishes)textures[k]=tile(k);
  const materials:T.Material[]=[];
  const smokeTexture=(()=>{
    const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d')!;
    const g=ctx.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'#e1e2ddcc');g.addColorStop(.38,'#d7dad899');g.addColorStop(1,'#c7cecb00');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
    return new T.CanvasTexture(c);
  })();
  const smoke:{x:number,y:number,z:number,sprites:T.Sprite[]}[]=[];
  let batches=new Map<Finish,T.BufferGeometry[]>();
  function add(g:T.BufferGeometry,kind:Finish,color:number,x:number,y:number,z:number,roll=0,yaw=0){
    // Use metre-based projections on every face, including triangular gables.
    if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
    g.rotateZ(roll).rotateY(yaw);
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
    const c=new T.Color(color),colors=new Float32Array(p.count*3);
    const tileSize=kind==='wood'?1.5:kind==='roof'?2.9:kind==='stone'?2:2.8;
    for(let i=0;i<p.count;i++){
      c.toArray(colors,i*3);
      const a=p.getX(i),b=p.getY(i),d=p.getZ(i);
      if(kind==='roof'){
        uv.setXY(i,(d+z)/tileSize,(a*Math.cos(roll)+b*Math.sin(roll))/tileSize);
      }else if(Math.abs(n.getY(i))>.75)uv.setXY(i,(a+x)/tileSize,(d+z)/tileSize);
      else if(Math.abs(n.getX(i))>Math.abs(n.getZ(i)))uv.setXY(i,(d+z)/tileSize,(b+y)/tileSize);
      else uv.setXY(i,(a+x)/tileSize,(b+y)/tileSize);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3));g.translate(x,y,z);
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
      const mat=new T.MeshStandardMaterial({map:textures[kind],vertexColors:true,roughness:kind==='glass'?.62:.93});
      materials.push(mat);const mesh=new T.Mesh(geo,mat);mesh.castShadow=kind!=='soil'&&kind!=='leaf';mesh.receiveShadow=true;parent.add(mesh);meshes.push(mesh);
    }
    batches=new Map();
    if(fade)occlude(meshes);
  }
  function house(s:HouseSite,index:number){
    const {x,z,w,d,h,open}=s,half=w/2,deep=d/2,front=z+deep,back=z-deep;
    const wood=0x735239,stone=0x969187,plaster=s.plaster,roof=s.roof;
    const ridge=1.95+(index%4)*.26, over=.45;
    for(const a of [-half*.75,0,half*.75])shade(x+a,z,4.6);
    // Foundation and floor are never part of a cutaway.
    if(open){
      box('wood',0x907252,x,.035,z,w-.3,.07,d-.3);
      box('stone',stone,x,.15,back,w+.32,.3,.38);
      for(const q of [-1,1]){
        box('stone',stone,x+q*half,.15,z,.38,.30,d+.3);
        box('stone',stone,x+q*(half+1.12)/2,.15,front,half-1.12,.30,.38);
      }
    }else box('stone',stone,x,.19,z,w+.32,.38,d+.3);
    box('stone',stone,x,.12,front+.42,1.9,.24,.8);
    flush(false);
    // Solid collision for most houses; the three quest/shop buildings have an actual doorway.
    if(!open)wall(x,z,w,d);
    else{
      wall(x,back,w,.28);for(const q of [-1,1]){wall(x+q*(half-.13),z,.28,d);wall(x+q*(half+1.12)/2,front,half-1.12,.28);}
    }
    box('plaster',plaster,x,h/2+.12,back,w,h+.24,.28);
    for(const q of [-1,1]){
      box('plaster',plaster,x+q*(half-.13),h/2+.12,z,.28,h+.24,d);
      box('plaster',plaster,x+q*(half+1.12)/2,h/2+.12,front,half-1.12,h+.24,.28);
      box('wood',wood,x+q*half,h/2+.24,front,.26,h+.25,.32);
      box('wood',wood,x+q*half,h/2+.24,back,.26,h+.25,.32);
      box('wood',wood,x+q*1.12,1.52,front+.11,.22,2.50,.24);
      // Side wall structural beams and corner stone piers.
      for(const zz of [z,back+.4,front-.4]){
        box('wood',wood,x+q*(half+.02),h/2+.24,zz,.21,h,.24);
      }
      box('wood',wood,x+q*(half+.02),h+.18,z,.24,.23,d+.4);
      box('wood',wood,x+q*(half+.02),.58,z,.21,.23,d+.3);
      // Recessed-looking leaded glass with vertical and horizontal muntins.
      for(const zz of [z-deep*.47,z+deep*.44]){
        const xx=x+q*(half+.041);
        box('glass',0xc2baa0,xx,1.9,zz,.08,1.13,1.08);
        for(const k of [-1,1]){
          box('wood',wood,xx+q*.055,1.9,zz+k*.58,.15,1.32,.16);
          box('wood',wood,xx+q*.05,1.9+k*.59,zz,.15,.14,1.25);
        }
        box('wood',wood,xx+q*.075,1.9,zz,.12,1.1,.10);
        box('wood',wood,xx+q*.075,1.90,zz,.12,.10,1.1);
        box('stone',stone,xx+q*.11,1.28,zz,.30,.15,1.38);
      }
      const xx=x+q*(half+1.12)/2;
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
      box('stone',stone,xx,1.23,front+.25,1.4,.15,.32);
      // Half-timber diagonal braces in the lower panels and under the eaves.
      beam(x+q*1.23,h+.10,front+.17,x+q*(half-.15),h*.67, .17);
      beam(x+q*1.23,.56,front+.17,x+q*(half-.15),1.18,.16);
    }
    const lintel=2.65;box('plaster',plaster,x,(h+.24+lintel)/2,front,2.24,Math.max(.15,h+.24-lintel),.28);
    box('wood',wood,x,2.69,front+.16,2.55,.28,.31);
    box('wood',wood,x,h+.19,front+.14,w+.07,.25,.24);
    box('wood',wood,x,h+.19,back-.14,w+.07,.25,.24);
    box('wood',wood,x,.56,front+.14,w+.09,.21,.24);
    if(!open){
      box('wood',0x87664a,x,1.48,front+.075,2.05,2.30,.17);
      for(const yy of [.82,2.15])box('iron',0x645d54,x,yy,front+.18,1.88,.11,.08);
      box('iron',0x493f36,x+.67,1.38,front+.24,.14,.12,.09);
      beam(x-.87,.55,front+.20,x+.85,2.35,.13,0x6d4a30);
    }
    flush();
    // Two actual triangular gable end walls, rather than a stack of shrinking boxes.
    const triangle=new T.Shape();triangle.moveTo(-half,0);triangle.lineTo(half,0);triangle.lineTo(0,ridge);triangle.closePath();
    for(const zz of [back-.04,front-.04]){
      add(new T.ExtrudeGeometry(triangle,{depth:.20,bevelEnabled:false}),'plaster',plaster,x,h+.25,zz);
      box('wood',wood,x,h+.25+ridge*.48,zz+.23,.20,ridge*.96,.22);
      beam(x-half,h+.27,zz+.22,x,h+.25+ridge,.22);
      beam(x+half,h+.27,zz+.22,x,h+.25+ridge,.22);
      beam(x-half*.55,h+.30,zz+.22,x,h+.25+ridge*.58,.13);
      beam(x+half*.55,h+.30,zz+.22,x,h+.25+ridge*.58,.13);
    }
    const run=half+over,angle=Math.atan2(ridge,half),slope=run/Math.cos(angle);
    const peak=h+.25+ridge;
    for(const q of [-1,1]){
      box('roof',roof,x+q*run/2,peak-run/2*Math.tan(angle)+.07,z,slope,.24,d+.95,-q*angle);
      // Raised tile courses provide silhouette and overlap shadows without individual tile meshes.
      for(let j=1;j<=7;j++){
        const a=run*j/8;
        box('roof',roof,x+q*a,peak-a*Math.tan(angle)+.21,z,.12,.08,d+.93,-q*angle);
      }
      box('wood',wood,x+q*run,peak-run*Math.tan(angle)-.06,z,.27,.25,d+1.0);
    }
    box('roof',roof,x,peak+.19,z,.38,.27,d+1.05);
    const cx=x+half*.57,cz=z-deep*.40,cy=peak+.85;
    box('stone',stone,cx,cy-1.35,cz,.85,2.7,.91);
    box('stone',0xaaa49a,cx,cy+.05,cz,1.04,.23,1.08);
    box('iron',0x393631,cx,cy+.19,cz,.64,.06,.65);
    flush();
    if(s.smoke){
      const sprites=Array.from({length:6},()=>{
        const sprite=new T.Sprite(new T.SpriteMaterial({map:smokeTexture,color:0xbbc5c7,transparent:true,opacity:.08,depthWrite:false}));
        sprite.visible=false;parent.add(sprite);return sprite;
      });
      smoke.push({x:cx,y:cy+.24,z:cz,sprites});
    }
    if(s.yard){
      const q=s.yard==='left'?-1:1,center=x+q*(half+3.0),width=4.8,depth=d+1.6;
      box('soil',0x99805d,center,.045,z,width,.09,depth);flush(false);
      for(let row=0;row<3;row++){
        const xx=center+(row-1)*1.45;
        box('soil',0x98734e,xx,.17,z,.76,.23,depth-.85);
        for(let j=0;j<7;j++){
          const zz=z-depth*.36+j*depth*.12;
          add(new T.ConeGeometry(.21,.36,5),'leaf',row%2?0x8eaa6b:0x6b9854,xx,.38,zz);
        }
      }
      // Three fenced sides, a gap towards the dwelling serves as an entrance.
      function fence(ax:number,az:number,bx:number,bz:number){
        const length=Math.hypot(bx-ax,bz-az),yaw=Math.atan2(-(bz-az),bx-ax),count=Math.ceil(length/.75);
        for(let i=0;i<=count;i++){
          const f=i/count,xx=T.MathUtils.lerp(ax,bx,f),zz=T.MathUtils.lerp(az,bz,f);
          box('wood',wood,xx,.63,zz,.13,1.26,.15);
          add(new T.ConeGeometry(.11,.18,4),'wood',wood,xx,1.35,zz,0,Math.PI/4);
        }
        for(const h of [.46,.91])box('wood',0x88684b,(ax+bx)/2,h,(az+bz)/2,length,.13,.14,0,yaw);
        wall((ax+bx)/2,(az+bz)/2,Math.max(.18,Math.abs(bx-ax)),Math.max(.18,Math.abs(bz-az)));
      }
      fence(center+q*width/2,z-depth/2,center+q*width/2,z+depth/2);
      fence(center-width/2,z-depth/2,center+width/2,z-depth/2);
      fence(center-width/2,z+depth/2,center+width/2,z+depth/2);
      flush();
    }
  }
  houseSites.forEach(house);
  return {update(t:number,active:boolean){
    for(const c of smoke)for(let i=0;i<c.sprites.length;i++){
      const p=c.sprites[i],f=(t*.13+i/c.sprites.length)%1;
      p.visible=active;p.position.set(c.x+f*2.7+Math.sin(f*6+i)*.3,c.y+f*4.6,c.z+f*.9);
      p.scale.setScalar(.7+f*2.3);p.material.opacity=.19*Math.sin(Math.PI*f)*(1-f*.48);
    }
  },dispose(){Object.values(textures).forEach(t=>t.dispose());smokeTexture.dispose();materials.forEach(m=>m.dispose());smoke.forEach(c=>c.sprites.forEach(s=>s.material.dispose()));}};
}
