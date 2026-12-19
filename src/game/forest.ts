import {forestTerrain,woodland} from './woodland';
import * as T from 'three';

import {buildVillage} from './village';
import {highRoad,branch,bellPath,terrainSize,village,belfry,templeClearingRadius,camp,forestRadius,residents,trails} from './camp';
const tau = Math.PI * 2;
const V = (x:number,y:number,z:number) => new T.Vector3(x,y,z);

export function createForest() {
  const root = new T.Group();
  const vendors = new T.Group();vendors.visible=false;root.add(vendors);
  const vendorSolids:{x:number,z:number,radius:number}[]=[];
  let vendorLayer=false;
  const solids: {x:number,z:number,radius:number}[] = [];
  let seed = 375;
  const rand = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
  const range = (n:number) => (rand()*2-1)*n;
  const canvas = (w:number,h:number) => {
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    return c.getContext('2d')!;
  };
  const texture=(ctx:CanvasRenderingContext2D)=>{
    const map=new T.CanvasTexture(ctx.canvas); map.colorSpace=T.SRGBColorSpace;return map;
  };
  // Paint forked tracks and moss in world coordinates, shared with the undergrowth mask.
  // Index nearby road sections once rather than testing every segment per texel.
  type Section={x:number,z:number,dx:number,dz:number,inv:number,width:number};
  const roads=new Map<number,Section[]>();
  for(const road of [highRoad,branch,bellPath,...trails.map(g=>g.road)]){
    for(let i=1;i<road.length;i++){
      const [x,z]=road[i-1],[u,v]=road[i],dx=u-x,dz=v-z;
      const section={x,z,dx,dz,inv:1/(dx*dx+dz*dz),width:road===highRoad?2.45:road===branch?1.7:1.26};
      for(let a=Math.floor((Math.min(x,u)-7)/16);a<=Math.floor((Math.max(x,u)+7)/16);a++)
        for(let b=Math.floor((Math.min(z,v)-7)/16);b<=Math.floor((Math.max(z,v)+7)/16);b++){
          const key=a*100+b;
          if(!roads.has(key))roads.set(key,[]);
          roads.get(key)!.push(section);
        }
    }
  }
  const empty:Section[]=[];
  function path(x:number,z:number){
    const radius=Math.sqrt(x*x+(z-2)**2);
    let d=Math.min(radius-5.3,Math.abs(radius-42+1.4*Math.sin(x*.18))-.96,
      Math.sqrt((x-village.x)**2+(z-village.z)**2)-8,Math.sqrt((x-belfry.x)**2+(z-belfry.z)**2)-(templeClearingRadius-4));
    if(radius<64)for(const g of trails)d=Math.min(d,Math.sqrt((x-g.x)**2+(z-g.z-1.6)**2)-2.5);
    for(const g of roads.get(Math.floor(x/16)*100+Math.floor(z/16))??empty){
      const a=x-g.x,b=z-g.z,t=T.MathUtils.clamp((a*g.dx+b*g.dz)*g.inv,0,1);
      d=Math.min(d,Math.sqrt((a-t*g.dx)**2+(b-t*g.dz)**2)-g.width);
    }
    return d+.18*Math.sin(x*3+z)+.13*Math.cos(z*4);
  }
  const res=2048,scale=res/terrainSize;
  const soil=canvas(res,res), pixels=soil.createImageData(res,res);
  for(let i=0;i<res*res;i++){
    const x=((i%res)-res/2)/scale,z=(Math.floor(i/res)-res/2)/scale;
    const n=range(16)+7*Math.cos(x*3+z)*Math.sin(z*4)+6*Math.sin(x*13+z*2)*Math.cos(z*9);
    const dirt=T.MathUtils.clamp(0.55-path(x,z)+range(.42),0,1);
    pixels.data.set([39+n+83*dirt,64+n+30*dirt,48+n+26*dirt,255],i*4);
  }
  soil.putImageData(pixels,0,0);
  soil.translate(res/2,res/2);soil.scale(scale,scale);
  for(let i=0;i<110000;i++){
    soil.fillStyle=['#cf8b484a','#1a181982','#c0ab8155','#452b2099'][i%4];
    soil.fillRect(range(198),range(198),rand()*.16,.05);
  }
  function shade(x:number,z:number,r:number){
    const g=soil.createRadialGradient(x,z,0,x,z,r);
    g.addColorStop(0,'#000508ed');g.addColorStop(1,'#02060800');
    soil.fillStyle=g;soil.fillRect(x-r,z-r,2*r,2*r);
  }
  // Distort by position, not vertex index, so UV seams never split the rock.
  function rockShape(detail:number){
    const geo=new T.IcosahedronGeometry(.5,detail);
    const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
      const r=1+.17*Math.sin(7*a-5*c+3*b)+.115*Math.cos(8*b+3*c);
      pos.setXYZ(i,a*r+b*.18,Math.max(-.34,Math.min(.4+a*.12,b*r)),c*r+a*.17);
    }
    geo.computeVertexNormals();
    return geo;
  }
  const stone=rockShape(0),boulder=rockShape(1);
  const grain=canvas(256,256);
  const pixelsStone=grain.createImageData(256,256);
  let seedStone=831;
  const noise=()=> (seedStone=(Math.imul(seedStone,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<65536;i++){
    const x=(i%256)*tau/256,y=(i>>8)*tau/256;
    const vein=x*3+y*2+.72*Math.sin(x*5-y*3)+.33*Math.cos(y*11);
    const value=169+22*Math.cos(x*3+y)+17*Math.sin(vein*4)+13*Math.cos(x*27+y*13)
      +63*noise()+32*Math.pow(Math.max(0,Math.sin(vein)),28);
    pixelsStone.data.set([value,value,value-5,255],i*4);
  }
  grain.putImageData(pixelsStone,0,0);
  const mineral=texture(grain);
  mineral.wrapS=mineral.wrapT=T.RepeatWrapping;
  const granite=new T.MeshStandardMaterial({map:mineral,roughness:.92});
  let gate:{x:number,z:number,scale:number}|null=null;
  const shapes={
    stone,boulder,
    log:new T.CylinderGeometry(.34,.55,1,7),
    rock:new T.DodecahedronGeometry(.5),
    box:new T.BoxGeometry(),
    spike:new T.ConeGeometry(.5,1,5),
    grass:new T.ConeGeometry(.5,1,3,1,true),
    gem:new T.OctahedronGeometry(.5),
  };
  type Shape=keyof typeof shapes;
  const batches=new Map<string,{geo:T.BufferGeometry,light:boolean,vendor:boolean,items:[T.Matrix4,T.Color][]}>();
  const {geometry,height}=forestTerrain();
  const trees=woodland(root);
  const obj=new T.Object3D();
  function add(shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,spin=0,tilt=0,light=false,dir?:T.Vector3){
    if(gate){
      const f=gate.scale;
      x=gate.x+(x-gate.x)*f;z=gate.z+(z-gate.z)*f;
      y*=f;w*=f;h*=f;d*=f;
    }
    obj.position.set(x,y+height(x,z),z); obj.rotation.set(0,spin,tilt,'YXZ');
    if(dir)obj.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
    obj.scale.set(w,h,d);obj.updateMatrix();
    // Batch by patch so the GPU skips distant trees, grass and rocks.
    const k=shape+light+':'+Math.floor(x/16)+':'+Math.floor(z/16)+':'+vendorLayer;
    if(!batches.has(k))batches.set(k,{geo:shapes[shape],light,vendor:vendorLayer,items:[]});
    const mat=obj.matrix.clone();

    batches.get(k)!.items.push([mat,new T.Color(color)]);
  }
  function limb(a:T.Vector3,b:T.Vector3,w:number,tint=0x43312b){
    const m=a.clone().lerp(b,.5);
    add('log',tint,m.x,m.y,m.z,w,a.distanceTo(b),w,0,0,false,b.clone().sub(a));
  }
  function tree(x:number,z:number,h:number,plant=true){
    if(plant){
      trees.add(x,height(x,z),z,h);
      shade(x,z,2.4);
      if(Math.hypot(x,z)<forestRadius+1)solids.push({x,z,radius:h*.056});
    }
    // Preserve the established random sequence even for thinned trees.
    for(let i=0;i<5;i++)rand();
  }
  for(let i=0;i<580;i++){
    const a=rand()*tau,r=forestRadius+.9+rand()*6;
    tree(Math.sin(a)*r,Math.cos(a)*r,6+rand()*7);
  }
  for(const s of [-1,1]){
    tree(s*6,-8.8,8);tree(s*12.7,-1,9);tree(s*9,6.8,7.2);
  }
  // Retain a quarter of the original jittered cells (half of the previous density),
  // with the forest boundary, camp trees and other scenery unchanged.
  for(let a=-36;a<=36;a++)for(let b=-36;b<=36;b++){
    const x=a*5.45+range(1.48),z=b*5.45+range(1.48);
    if(x*x+z*z>194*194||path(x,z)<1.9||Math.hypot(x-94,z+85)<21||
       Math.hypot(x-belfry.x,z-belfry.z)<templeClearingRadius||Math.hypot(x-111,z+86)<6||
       (Math.abs(x)<16&&Math.abs(z)<12)||trails.some(g=>Math.hypot(x-g.x,z-g.z)<6))continue;
    tree(x,z,6+rand()*5,(a&1)===0&&(b&1)===0);
  }
  for(let i=0;i<92000;i++){
    const x=range(198),z=range(198);
    if(x*x+z*z>198*198||Math.hypot(x-94,z+85)<20)continue;
    const d=path(x,z);
    if(d<0){
      if(rand()<.18)add('stone',0x9b9383,x,.01,z,.3,.07,.23,range(3));
      continue;
    }
    if(i%11===0){
      const w=.15+rand()**3*1.4;
      add(w>.8?'boulder':'stone',i%2?0x788079:0x827971,x,.07,z,w,w*(.5+.54*noise()),w*(.65+.65*noise()),x,range(.5));shade(x,z,w);
    }
    if(i%68===0){
      for(let j=0;j<4;j++){
        const mx=x+range(.45),mz=z+range(.45),h=.14+rand()*.24;
        add('log',0xc2be9a,mx,h/2,mz,.08,h,.08);
        add('rock',x<0?0x37bea2:0x9861ce,mx,h,mz,h,h*.55,h,0,.2,true);
      }
    }
    for(let j=0;j<3;j++)add('grass',[0x536d35,0x32523b,0x718041][j],x,.12,z,.1,.17+rand()*.47,.065,x+j*2,.53);
  }
  const halo=canvas(128,128), grad=halo.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff');grad.addColorStop(.24,'#ffffff77');grad.addColorStop(1,'#ffffff00');
  halo.fillStyle=grad;halo.fillRect(0,0,128,128);
  const glowMap=texture(halo);
  function glow(x:number,y:number,z:number,r:number,color:number,opacity:number){
    const sp=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,opacity,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
    if(gate){
      x=gate.x+(x-gate.x)*gate.scale;z=gate.z+(z-gate.z)*gate.scale;
      y*=gate.scale;r*=gate.scale;
    }
    sp.position.set(x,y,z);sp.scale.set(r,r,1);root.add(sp);return sp;
  }
  const labels:T.Sprite[]=[];
  for(const g of trails){
    const {x,z,color,floor}=g;
    gate={x,z,scale:floor===1?.88:floor===3?1.04:1.16};
    shade(x,z,4.5*gate.scale);
    solids.push({x,z:z-.85*gate.scale,radius:1.75*gate.scale});
    for(const s of [-1,1]){
      const px=x+s*1.65;
      for(let i=0;i<5;i++){
        add('box',i%2?0x56545b:0x756e65,px,i*.55+.27,z,.89,.53,1.26,range(.07));
        if(floor===4)add('rock',0x3f703e,px+range(.35),i*.5+.5,z+.52,.8,.67,.47);
      }
      if(floor===3){
        add('box',0x633f25,x+s*1.26,1.45,z+.68,.33,3,.37,0,s*.08);
        for(let i=0;i<6;i++)add('boulder',0x75706f,px+s*(1+rand()),.45,z+range(1),2,1.7,1.8);
        add('box',0x65594c,x+s*.59,.05,z+2,.095,.1,4);
      }
      add('gem',color,px,1.75,z+.75,.32,.78,.32,0,0,true);
      glow(px,1.75,z+.8,1.9,color,.72);
    }
    if(floor===3){
      add('box',0x845d39,x,3,z+.5,4.5,.57,1.3);
      for(let j=0;j<6;j++)add('box',0x563e33,x,.02,z+j*.65,1.8,.08,.23);
    }else{
      for(let j=0;j<=12;j++){
        const a=j*Math.PI/12;
        add('box',j===6?0xa9a294:0x706966,x+1.65*Math.cos(a),2.68+1.65*Math.sin(a),z,.43,j===6?1.24:.9,1.32,0,a-Math.PI/2);
      }
    }
    add('box',0x080813,x,1.39,z,2.61,2.8,.5);
    if(floor!==3)add('log',0x080813,x,2.6,z,3.06,.48,3.06,0,0,false,V(0,0,1));
    glow(x,1.05,z+.36,3.5,color,.63);
    if(floor!==3){
      for(let i=0;i<5;i++){
        add('box',0x584f4a,x,(5-i)*.075,z+.5+i*.38,2.4,.15,.4);
      }
    }
    gate=null;
  }
  // Seated figures use the same instanced geometry as the woods.
  for(const n of residents){
    vendorLayer=n.id!=='hunter';
    const center=vendorLayer?village:camp;
    const a=Math.atan2(center.x-n.x,center.z-n.z),cs=Math.cos(a),sn=Math.sin(a);
    const point=(u:number,y:number,v:number)=>V(n.x+u*cs+v*sn,y,n.z+v*cs-u*sn);
    function part(shape:Shape,c:number,u:number,y:number,v:number,w:number,h:number,d:number){
      const p=point(u,y,v);add(shape,c,p.x,y,p.z,w,h,d,a);
    }
    const skin=0xd69969, boot=0x34241e,smith=n.id==='smith',hunter=n.id==='hunter';
    if(!vendorLayer)shade(n.x,n.z,1.3);
    (vendorLayer?vendorSolids:solids).push({x:n.x,z:n.z,radius:.56});
    limb(point(-.73,.26,0),point(.73,.26,0),.62,0x563925);
    part('log',n.cloth,0,.91,0,smith?.9:.73,.9,.66);
    part('rock',n.cloth,0,1.25,0,smith?1.06:.86,.56,.64);
    part('log',boot,0,.82,0,.83,.14,.67);
    part('box',0xedb253,0,.82,.33,.15,.12,.07);
    part('rock',skin,0,1.58,.08,.56,.64,.54);
    part('rock',hunter?0x344829:smith?0x572a20:0x55231a,0,1.7,-.02,.68,.67,.61);
    if(hunter)part('spike',0x465b34,0,1.98,-.12,.69,.48,.64);
    if(!smith)part('log',0xd1a253,0,1.79,0,.68,.08,.68);
    if(smith)part('box',0x522d22,0,1.1,.29,.45,.51,.07);
    if(n.id!=='merchant')part('rock',hunter?0xaaa18b:0x77371e,0,1.4,.28,.46,.5,.31);
    for(const s of [-1,1]){
      part('box',0x241815,s*.102,1.62,.322,.061,.045,.04);
      const knee=point(s*.32,.56,.53),elbow=point(s*.49,.89,.24);
      limb(point(s*.16,.58,.02),knee,.32,0x39333b);
      limb(knee,point(s*.35,.14,.61),.27,boot);
      part('box',boot,s*.35,.12,.69,.235,.2,.39);
      limb(point(s*.34,1.29,0),elbow,smith?.36:.29,smith?skin:n.cloth);
      limb(elbow,point(s*.26,.76,.53),.23,smith?boot:n.cloth);
      part('rock',skin,s*.24,.76,.55,.21,.23,.22);
    }
    if(smith){
      limb(point(-.36,.74,.57),point(.55,.78,.57),.085);
      part('box',0x798692,.51,.8,.57,.27,.39,.25);
    }else if(hunter){
      part('box',0xe8c98c,0,.8,.56,.49,.034,.32);
      for(const s of [-1,1])part('log',0xffda92,s*.25,.82,.56,.08,.42,.08);
    }else part('rock',0xc58a41,0,.78,.51,.36,.33,.32);
    // Profile details also read from the side of the fire.
    const brass=0xcb9345;
    part('rock',skin,0,1.55,.34,.105,.14,.12);
    for(const s of [-1,1]){
      part('rock',skin,s*.235,1.56,.075,.103,.155,.095);
      part('box',0x372622,s*.104,1.681,.31,.114,.028,.045);
      part('rock',brass,s*.27,.9,.21,.08,.08,.09);
      part('box',0x83583d,s*.35,.27,.61,.255,.077,.245);
      limb(point(s*.36,.82,.39),point(s*.32,.8,.44),.242,brass);
    }
    if(hunter){
      part('rock',0x35432b,0,1.19,-.22,.93,.87,.46);
      part('rock',0x425539,0,1.32,.04,1.13,.37,.67);
      part('rock',brass,.22,1.35,.32,.14,.14,.1);
      limb(point(-.34,.73,-.37),point(.39,1.71,-.39),.28,0x684528);
      for(let j=0;j<3;j++){
        const end=point(.53+j*.07,1.98-j*.065,-.39);
        limb(point(.34,1.61,-.39),end,.033,0xb89c68);
        part('rock',0xe8c999,.53+j*.07,1.98-j*.065,-.39,.068,.14,.061);
      }
      part('box',0xa94526,0,.823,.56,.11,.015,.1);
    }else if(smith){
      part('rock',0x495565,-.41,1.3,0,.53,.45,.65);
      part('rock',0x87919b,-.41,1.37,0,.51,.34,.65);
      for(const s of [-1,1]){
        limb(point(s*.16,1.14,.32),point(s*.29,1.4,.05),.09,0x512d1a);
        part('rock',brass,s*.16,1.15,.33,.06,.06,.08);
        part('rock',0x572f20,s*.1,1.32,.285,.18,.39,.2);
      }
      part('box',0x39251c,0,.7,.25,.64,.34,.16);
      part('box',0xb7bdbe,.51,.99,.57,.29,.07,.29);
    }else{
      part('rock',0x1d515b,0,1.25,0,1.04,.37,.8);
      part('gem',0x5fe3cb,0,1.22,.4,.16,.24,.1);
      for(const s of [-1,1]){
        part('gem',brass,s*.27,1.46,.13,.07,.18,.07);
        for(let j=0;j<5;j++)part('rock',j===4?brass:0x592c21,s*(.259+.037*Math.sin(j)),1.64-j*.107,-.09,.183,.199,.19);
      }
      part('rock',0x623821,.33,.82,-.02,.37,.38,.28);
      part('log',0x724625,0,.95,.51,.17,.12,.17);
      part('rock',brass,0,.893,.674,.12,.12,.04);
    }
    const badge=canvas(384,88);
    badge.fillStyle='#140f0bd9';badge.beginPath();badge.roundRect(2,2,380,84,28);badge.fill();
    badge.strokeStyle='#c39855';badge.lineWidth=3;badge.stroke();
    badge.font='bold 54px Georgia, serif';badge.fillStyle='#ffe2ab';badge.textAlign='center';
    badge.fillText(n.role,192,62);
    const label=new T.Sprite(new T.SpriteMaterial({map:texture(badge),depthWrite:false}));
    label.position.set(n.x,n.id==='hunter'?2.98:2.52,n.z);label.scale.set(2.85,.65,1);
    labels.push(label);(vendorLayer?vendors:root).add(label);
  }
  vendorLayer=true;
  for(const s of [-1,1]){
    const npc=residents.find(n=>n.id===(s<0?'merchant':'smith'))!;
    const cx=npc.x+s*2.7,cz=npc.z-2,benchZ=cz+2.48,cloth=s<0?0x28645e:0x873828;
    vendorSolids.push({x:cx,z:cz,radius:1.42});
    for(const side of [-1,1]){
      add('box',cloth,cx+side*.77,1.18,cz,.09,2.87,3.3,0,side*.57);
      limb(V(cx+side*1.56,0,cz+1.66),V(cx,2.47,cz+1.66),.12,0xc79962);
      add('box',0xd7ac66,cx+side*.77,1.18,cz+1.58,.11,2.9,.12,0,side*.57);
    }
    limb(V(cx,2.39,cz-1.82),V(cx,2.39,cz+1.93),.13);
    add('box',0x322827,cx,.6,cz-.85,1.5,1.2,.6);
    add('log',0x553623,cx,.35,benchZ,1.03,.72,1.03);
    vendorSolids.push({x:cx,z:benchZ,radius:.48});
    if(s>0){
      add('box',0x464657,cx,.84,benchZ,.55,.46,.49);
      add('box',0x85909c,cx,1.11,benchZ,1.19,.21,.51);
      limb(V(cx+.85,1.1,benchZ),V(cx+.53,1.1,benchZ),.32,0x85909c);
    }else for(let j=0;j<3;j++){
      add('rock',[0xda3431,0x42cbb2,0xec992f][j],cx+j*.26-.26,.87,benchZ,.26,.33,.26,0,0,true);
      add('log',0xc09a64,cx+j*.26-.26,1.05,benchZ,.11,.14,.11);
    }
  }
  vendorLayer=false;
  const {x,z}=camp;shade(x,z,2);solids.push({x,z,radius:.8});
  const fire={x,y:1.6,z,baseIntensity:25};
  for(let j=0;j<13;j++){
    const a=j*tau/13;
    add('rock',0x70635b,x+Math.cos(a),.12,z+Math.sin(a),.63,.43,.58,a);
    limb(V(x+Math.cos(a)*.87,.13,z+Math.sin(a)*.87),V(x,.58,z),.22,0x442322);
    add('rock',j%2?0xff5721:0xdd3010,x+.53*Math.cos(a),.26,z+.53*Math.sin(a),.26,.16,.29,a,0,true);
  }
  // Two crossed sheets with separate scrolling tongues, hot cores and a translucent fringe.
  const flameMat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{time:{value:0}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time;
    void main(){
      float y=v.y,t=time*4.;
      float x=(v.x-.5)*2.+y*(.13*sin(8.*y-t)+.1*sin(14.*y-t*1.6));
      float f=-1.;
      for(int i=-2;i<=2;i++){
        float k=float(i);
        float h=.77-.16*abs(k)+.11*sin(t*1.6+4.*k)+.07*sin(t*2.7+k);
        float u=x-k*.25*(1.-y)+.085*sin(k*7.+y*11.-t);
        f=max(f,1.-abs(u)*3.9-pow(y/h,1.45));
      }
      vec3 c=mix(vec3(1.,.092,.005),vec3(1.7,1.08,.24),smoothstep(.15,.83,f));
      gl_FragColor=vec4(c,smoothstep(-.25,.43,f)*smoothstep(0.,.09,y)*(1.-smoothstep(.8,1.,y))*(1.-smoothstep(.39,.5,abs(v.x-.5)))*.85);
    }`
  });
  const sheet=new T.PlaneGeometry(2.12,2.34);
  for(const a of [-.56,.86]){
    const flame=new T.Mesh(sheet,flameMat);flame.position.set(x,1.43,z);
    flame.rotation.y=a;root.add(flame);
  }
  const ember=glow(x,1,z,4.8,0xff8225,.7);
  const updateTrees=trees.build();
  const patches:T.InstancedMesh[]=[];
  for(const {geo,light,vendor,items} of batches.values()){
    const mesh=new T.InstancedMesh(geo,(geo===stone||geo===boulder)?granite:light?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:1}),items.length);
    items.forEach(([mat,c],i)=>{

      mesh.setMatrixAt(i,mat);mesh.setColorAt(i,c);
    });
    mesh.castShadow=geo!==shapes.grass&&!light;mesh.receiveShadow=true;mesh.computeBoundingSphere();patches.push(mesh);(vendor?vendors:root).add(mesh);
  }
  const hamlet=buildVillage(root,height,shade,vendors);
  const ground=new T.Mesh(geometry,new T.MeshStandardMaterial({map:texture(soil)}));
  ground.material.onBeforeCompile=shader=>{
    shader.uniforms.soilDetail={value:hamlet.grainMap};
    shader.fragmentShader='uniform sampler2D soilDetail;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb*=.35+.78*texture2D(soilDetail,vMapUv*90.).r;
    `);
  };
  ground.receiveShadow=true;root.add(ground);
  const motes=new Float32Array(180*3);
  const attr=new T.BufferAttribute(motes,3);
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',attr),new T.PointsMaterial({color:0xffdf82, size:.18,map:glowMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  dust.frustumCulled=false;root.add(dust);
  const mist=Array.from({length:30},(_,i)=>glow(range(52),.62,range(52),9,0x7cc9d5,.13));
  function update(t:number,px:number,pz:number,camera:T.Vector3,dt:number){
    const extra=Math.min(45,Math.max(0,Math.hypot(camera.x-px,camera.z-pz,camera.y-height(px,pz))-24));
    for(const label of labels)label.visible=Math.hypot(label.position.x-px,label.position.z-pz)<9;
    for(const mesh of patches){
      const sphere=mesh.boundingSphere!;
      const dist=Math.hypot(sphere.center.x-px,sphere.center.z-pz);
      mesh.visible=dist<sphere.radius+(mesh.geometry===shapes.grass?23+extra*.65:42+extra);
    }
    hamlet.update(t,px,pz,dt);
    updateTrees(t,px,pz,camera,dt);
    fire.baseIntensity=25+Math.sin(t*13)*3+Math.sin(t*9)*3;
    ember.material.opacity=fire.baseIntensity/49;
    flameMat.uniforms.time.value=t;
    mist.forEach((m,i)=>{m.position.x=px+23*Math.sin(i*41+t*.04);m.position.z=pz+18*Math.sin(i*7+t*.055);m.position.y=.62+height(m.position.x,m.position.z);m.scale.y=1.6;});
    for(let i=0;i<180;i++){
      const phase=t*(.43+.03*(i%7))+i*31.618;
      if(i<32)attr.setXYZ(i,x+.44*Math.sin(phase*3),.6+3*(phase%1),z+.43*Math.cos(i));
      else {
        const mx=px+T.MathUtils.euclideanModulo(i*37.41-px,44)-22+Math.cos(phase);
        const mz=pz+T.MathUtils.euclideanModulo(i*i*13.53-pz,44)-22+Math.sin(phase);
        attr.setXYZ(i,mx,height(mx,mz)+1.25+.94*Math.sin(phase*2),mz);
      }
    }
    attr.needsUpdate=true;
  }
  // Populate overlapping buckets once. Each actor only tests solids in its own cell.
  const buckets=new Map<number,typeof solids>();
  const noSolids:typeof solids=[];
  for(const solid of solids){
    const r=solid.radius+2.5;
    for(let a=Math.floor((solid.x-r)/12);a<=Math.floor((solid.x+r)/12);a++)
      for(let b=Math.floor((solid.z-r)/12);b<=Math.floor((solid.z+r)/12);b++){
        const key=a*100+b;
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key)!.push(solid);
      }
  }
  function nearby(x:number,z:number){
    const local=buckets.get(Math.floor(x/12)*100+Math.floor(z/12))??noSolids;
    if(vendors.visible&&Math.hypot(x-village.x,z-village.z)<20)
      return [...local,...vendorSolids.filter(s=>Math.hypot(x-s.x,z-s.z)<s.radius+3)];
    return local;
  }
  return {root,hamlet,solids,nearby,update,fire,height,dispose(){hamlet.dispose();trees.dispose();mineral.dispose();ground.material.map?.dispose();}};
}

// Steps rise toward the rear wall, terminating in a dark stairwell or a daylight exit.
export function makeStairs(final:boolean, map:T.Texture) {
  const group=new T.Group();
  const stone=new T.MeshStandardMaterial({color:0xf2e5d6,roughness:.96,map});
  const edge=new T.MeshStandardMaterial({color:0x998e81,map});
  const lamp=new T.MeshBasicMaterial({color:0x776259});
  const gate=new T.Group();
  const cube=new T.BoxGeometry();
  function block(x:number,y:number,z:number,w:number,h:number,d:number,material:T.Material,parent=group){
    const part=new T.Mesh(cube,material);part.position.set(x,y,z);part.scale.set(w,h,d);
    part.receiveShadow=true;parent.add(part);
  }
  for(let i=0;i<9;i++){
    const h=(i+1)*.21;
    block(0,h/2,1.8-i*.44,3.5,h,.45,stone);
    block(0,h-.045,2.025-i*.44,3.5,.075,.04,edge);
    for(const s of [-1,1])block(s*1.93,(h+.43)/2,1.8-i*.44,.4,h+.43,.45,edge);
  }
  for(const s of [-1,1]){
    block(s*1.85,2,-2, .78,4,.86,stone);
    block(s*1.94,.76,1.97,.64,1.52,.64,edge);
    block(s*1.94,1.63,1.97,.41,.42,.41,lamp);
  }
  block(0,4.2,-2,4.7,.64,1,edge);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++)block(side*1.85,.85*i,-2,.88,.13,1,edge);
    block(side*1.85,3.8,-2,1.01,.26,1.1,stone);
  }
  block(0,2.8,-2,3,2.2,.4,new T.MeshBasicMaterial({color:final?0x45675a:0x09070a}));
  for(let i=-4;i<=4;i++)block(i*.39,1.02,2.14,.085,2,.09,edge,gate);
  block(0,1.22,2.14,3.7,.16,.12,edge,gate);
  group.add(gate);
  return {group,open(){gate.visible=false;lamp.color.setHex(final?0x84ffb3:0xffbd51);}};
}
