import {slopeCliffs,embeddedCliff} from './slopeCliffs';
import {forestCliffs,cliffSolids,rockBlocked} from './forestCliffs';
import {houseAccessRoads} from './houses';
import {createSettlementModels} from './settlementModels';
import {forestTerrain,woodland} from './woodland';
import {texturedTerrain} from './terrainMaterials';
import {sampleMist} from './forestMist';
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

import {buildVillage} from './village';
import {buildTribalSettlements} from './tribalSettlements';
import {buildNpc} from './npcModels';
import {createSightlineOcclusion} from './occlusion';
import {createMasonrySurface,STONE_DETAIL_METERS} from './masonryTextures';
import {createWildSurfaces} from './wildMaterials';
import {highRoad,branch,bellPath,terrainSize,village,villageRadius,villageRoads,belfry,templeClearingRadius,camp,forestRadius,residents,trails,graveyard,tribalVillages,tribalRoads,inTribalClearing} from './camp';
const tau = Math.PI * 2;
const V = (x:number,y:number,z:number) => new T.Vector3(x,y,z);

export function createForest() {
  const root = new T.Group();
  const settlementModels=createSettlementModels();
  const wild=createWildSurfaces(),naturalRock=wild.material('stone-granite');
  const sceneryOcclusion=createSightlineOcclusion();
  const vendors = new T.Group();vendors.visible=false;root.add(vendors);
  const vendorSolids:{x:number,z:number,radius:number,jumpTop?:number}[]=[];
  let vendorLayer=false;
  const solids: {x:number,z:number,radius:number,jumpTop?:number}[] = [];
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
  type Section={x:number,z:number,dx:number,dz:number,inv:number,width:number;paved:boolean};
  const roads=new Map<number,Section[]>();
  for(const road of [highRoad,branch,bellPath,...villageRoads,...houseAccessRoads,...tribalRoads,...trails.map(g=>g.road)]){
    for(let i=1;i<road.length;i++){
      const [x,z]=road[i-1],[u,v]=road[i],dx=u-x,dz=v-z;
      const section={x,z,dx,dz,inv:1/(dx*dx+dz*dz),width:road===highRoad?3.05:road===branch?2.35:houseAccessRoads.includes(road)?1.05:villageRoads.includes(road)||road===bellPath?2.1:1.85,paved:road===bellPath||villageRoads.includes(road)&&villageRoads.indexOf(road)<12};
      for(let a=Math.floor((Math.min(x,u)-7)/16);a<=Math.floor((Math.max(x,u)+7)/16);a++)
        for(let b=Math.floor((Math.min(z,v)-7)/16);b<=Math.floor((Math.max(z,v)+7)/16);b++){
          const key=a*256+b;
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
    for(const v of tribalVillages)d=Math.min(d,Math.hypot(x-v.x,z-v.z)-7);
    for(const g of trails)d=Math.min(d,Math.sqrt((x-g.x)**2+(z-g.z-1.6)**2)-3.1);
    for(const g of roads.get(Math.floor(x/16)*256+Math.floor(z/16))??empty){
      const a=x-g.x,b=z-g.z,t=T.MathUtils.clamp((a*g.dx+b*g.dz)*g.inv,0,1);
      d=Math.min(d,Math.sqrt((a-t*g.dx)**2+(b-t*g.dz)**2)-g.width);
    }
    return d+.18*Math.sin(x*3+z)+.13*Math.cos(z*4);
  }
  const res=3072,scale=res/terrainSize;
  const soil=canvas(res,res), pixels=soil.createImageData(res,res);
  const controlRes=res/2,control=canvas(controlRes,controlRes),controlPixels=control.createImageData(controlRes,controlRes);
  for(let i=0;i<res*res;i++){
    const x=((i%res)-res/2)/scale,z=(Math.floor(i/res)-res/2)/scale;
    const n=range(16)+7*Math.cos(x*3+z)*Math.sin(z*4)+6*Math.sin(x*13+z*2)*Math.cos(z*9);
    const dirt=T.MathUtils.clamp(0.72-path(x,z)+range(.17),0,1);
    let settled=1-T.MathUtils.smoothstep(Math.hypot(x-village.x,z-village.z),villageRadius-5,villageRadius+3);
    for(const v of tribalVillages)if(Math.abs(x-v.x)<v.clearing+2&&Math.abs(z-v.z)<v.clearing+2)settled=Math.max(settled,1-T.MathUtils.smoothstep(Math.hypot(x-v.x,z-v.z),v.clearing-9,v.clearing+2));
    pixels.data.set([39+n+83*dirt+24*settled*(1-dirt),64+n+30*dirt+12*settled*(1-dirt),48+n+26*dirt-8*settled*(1-dirt),255],i*4);
    const px=i%res,py=Math.floor(i/res);
    if((px&1)===0&&(py&1)===0){
      const k=((py>>1)*controlRes+(px>>1))*4;
      controlPixels.data[k]=Math.round(dirt*255);controlPixels.data[k+1]=Math.round(settled*255);controlPixels.data[k+3]=255;
      let paved=0;
      for(const g of roads.get(Math.floor(x/16)*256+Math.floor(z/16))??empty)if(g.paved){
        const a=x-g.x,b=z-g.z,t=T.MathUtils.clamp((a*g.dx+b*g.dz)*g.inv,0,1);
        paved=Math.max(paved,1-T.MathUtils.smoothstep(Math.hypot(a-t*g.dx,b-t*g.dz),g.width-.35,g.width+.20));
      }
      controlPixels.data[k+2]=Math.round(paved*255);
    }
  }
  soil.putImageData(pixels,0,0);
  control.putImageData(controlPixels,0,0);
  soil.translate(res/2,res/2);soil.scale(scale,scale);
  for(let i=0;i<220000;i++){
    soil.fillStyle=['#cf8b484a','#1a181982','#c0ab8155','#452b2099'][i%4];
    soil.fillRect(range(forestRadius+3),range(forestRadius+3),rand()*.16,.05);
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
  const mineral=createMasonrySurface('carvedStone');
  const granite=new T.MeshStandardMaterial({map:mineral.map,bumpMap:mineral.bumpMap,bumpScale:.014,roughness:.92});
  let gate:{x:number,z:number,scale:number}|null=null;
  const gableProfile=new T.Shape();
  gableProfile.moveTo(-.5,0);gableProfile.lineTo(.5,0);gableProfile.lineTo(0,1);gableProfile.closePath();
  const gable=new T.ExtrudeGeometry(gableProfile,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const doorProfile=new T.Shape();
  doorProfile.moveTo(-1,0);doorProfile.lineTo(1,0);doorProfile.lineTo(1,1.67);
  doorProfile.absarc(0,1.67,1,0,Math.PI,false);
  doorProfile.lineTo(-1,0);doorProfile.closePath();
  const doorway=new T.ExtrudeGeometry(doorProfile,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const archProfile=new T.Shape();
  archProfile.moveTo(-1.39,0);archProfile.lineTo(-1.04,0);
  archProfile.absarc(0,0,1.04,Math.PI,0,true);
  archProfile.lineTo(1.39,0);archProfile.lineTo(1.39,1.53);
  archProfile.lineTo(-1.39,1.53);archProfile.closePath();
  const spandrel=new T.ExtrudeGeometry(archProfile,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const masonry=new T.BoxGeometry();
  // Small chamfers catch light on actual stone courses without adding
  // individual materials or draw calls for every block.
  const ashlarBlock=new RoundedBoxGeometry(1,1,1,1,.045);
  const shapes={
    stone,boulder,masonry,ashlarBlock,gable,doorway,spandrel,
    log:new T.CylinderGeometry(.34,.55,1,7),
    rock:new T.DodecahedronGeometry(.5),
    box:new T.BoxGeometry(),
    spike:new T.ConeGeometry(.5,1,5),
    grass:new T.ConeGeometry(.5,1,3,1,true),
    gem:new T.OctahedronGeometry(.5),
  };
  type Shape=keyof typeof shapes;
  const batches=new Map<string,{geo:T.BufferGeometry,light:boolean,vendor:boolean,gateKey:string|null,items:[T.Matrix4,T.Color][]}>();
  const {geometries,height,grade}=forestTerrain();
  solids.push(...cliffSolids);
  const slopeRocks=slopeCliffs(grade),allRocks=[...forestCliffs,...slopeRocks];
  // Small collision footprints stay inside the exposed rock cores rather
  // than extending across the surrounding walkable/jumpable slope.
  const slopePlacements=new Map(slopeRocks.map(c=>[c,embeddedCliff(c,height)]));
  solids.push(...slopeRocks.map(c=>({x:c.x,z:c.z,radius:Math.min(c.w,c.d)*.28,jumpTop:slopePlacements.get(c)!.y+slopePlacements.get(c)!.h})));
  for(const id of ['rock3','rock4'] as const)for(let cluster=0;cluster<=16;cluster++){
    const rocks=allRocks.filter(c=>c.id===id&&c.cluster===cluster);
    if(!rocks.length)continue;
    const group=new T.Group(),fallback=new T.Group();root.add(group);group.add(fallback);
    const placements=rocks.map(c=>{
      const placement=c.cluster===16?slopePlacements.get(c)!:{...c,y:height(c.x,c.z)-c.h*.13};
      const {y,h}=placement;
      const mesh=new T.Mesh(boulder,naturalRock);
      boulder.computeBoundingBox();const bounds=boulder.boundingBox!,size=bounds.getSize(new T.Vector3());
      mesh.position.set(c.x,y-bounds.min.y*h/size.y,c.z);mesh.rotation.y=c.yaw;
      mesh.scale.set(c.w/size.x,h/size.y,c.d/size.z);mesh.castShadow=true;mesh.receiveShadow=true;fallback.add(mesh);
      shade(c.x,c.z,Math.max(c.w,c.d)*.65);
      return placement;
    });
    void settlementModels.batch(id,group,placements,fallback);
  }
  const trees=woodland(root,wild);
  const obj=new T.Object3D();
  function add(shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,spin=0,tilt=0,light=false,dir?:T.Vector3){
    if(gate){
      const f=gate.scale;
      x=gate.x+(x-gate.x)*f;z=gate.z+(z-gate.z)*f;
      y*=f;w*=f;h*=f;d*=f;
    }
    obj.position.set(x,y+(gate?height(gate.x,gate.z):height(x,z)),z); obj.rotation.set(0,spin,tilt,'YXZ');
    if(dir)obj.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
    obj.scale.set(w,h,d);obj.updateMatrix();
    // Batch by patch so the GPU skips distant trees, grass and rocks.
    const gateKey=gate?gate.x+','+gate.z:null;
    const k=shape+light+':'+Math.floor(x/16)+':'+Math.floor(z/16)+':'+vendorLayer+':'+gateKey;
    if(!batches.has(k))batches.set(k,{geo:shapes[shape],light,vendor:vendorLayer,gateKey,items:[]});
    const mat=obj.matrix.clone();

    batches.get(k)!.items.push([mat,new T.Color(color)]);
  }
  function limb(a:T.Vector3,b:T.Vector3,w:number,tint=0x43312b){
    const m=a.clone().lerp(b,.5);
    add('log',tint,m.x,m.y,m.z,w,a.distanceTo(b),w,0,0,false,b.clone().sub(a));
  }
  function tree(x:number,z:number,h:number,plant=true,size=1){
    if(plant&&!rockBlocked(x,z,1)){
      trees.add(x,height(x,z),z,h,size);
      shade(x,z,2.4*h/8);
      if(Math.hypot(x,z)<forestRadius+1)solids.push({x,z,radius:h*.056});
    }
    // Preserve the established random sequence even for thinned trees.
    for(let i=0;i<5;i++)rand();
  }
  for(let i=0;i<2240;i++){
    const a=rand()*tau,r=forestRadius+.9+rand()*6;
    tree(Math.sin(a)*r,Math.cos(a)*r,6+rand()*7);
  }
  for(const s of [-1,1]){
    tree(s*6,-8.8,8);tree(s*12.7,-1,9);tree(s*9,6.8,7.2);
  }
  // Sparse seeded jitter, uneven gaps and mature trees among the ordinary ones.
  const cell=12.8, cells=Math.ceil(forestRadius/cell);
  for(let a=-cells;a<=cells;a++)for(let b=-cells;b<=cells;b++){
    const x=a*cell+range(5.5),z=b*cell+range(5.5);
    const base=6+rand()*5,size=rand()<.28?1.5+rand()*.5:1,h=base*size;
    if(rand()<.12||Math.hypot(x,z)>forestRadius-1||inTribalClearing(x,z,2)||path(x,z)<1.9+h*.055||
       Math.hypot(x-village.x,z-village.z)<villageRadius||
       Math.hypot(x-belfry.x,z-belfry.z)<templeClearingRadius||
       Math.hypot(x-graveyard.x,z-graveyard.z)<graveyard.clearing||
       (Math.abs(x)<16&&Math.abs(z)<12)||trails.some(g=>Math.hypot(x-g.x,z-g.z)<9))continue;
    tree(x,z,h,true,size);
  }
  // Stream the small vegetation in deterministic patches rather than allocating
  // hundreds of thousands of off-screen grass blades on startup.
  const undergrowth=new Map<string,T.InstancedMesh[]>();
  const undergrowthSolids=new Map<string,typeof solids>();
  const vegetationMat=new T.MeshStandardMaterial({roughness:1}),gemMat=new T.MeshBasicMaterial();
  let lastPlantX=Infinity,lastPlantZ=Infinity,lastPlantExtra=-1;
  function updateUndergrowth(px:number,pz:number,extra:number){
    if(Math.hypot(px-lastPlantX,pz-lastPlantZ)<5&&Math.abs(lastPlantExtra-extra)<5)return;
    lastPlantX=px;lastPlantZ=pz;lastPlantExtra=extra;
    const radius=58+extra,needed=new Set<string>(),cell=24;
    for(let a=Math.floor((px-radius)/cell);a<=Math.floor((px+radius)/cell);a++)for(let b=Math.floor((pz-radius)/cell);b<=Math.floor((pz+radius)/cell);b++){
      if(Math.hypot((a+.5)*cell-px,(b+.5)*cell-pz)>radius)continue;
      const key=a+','+b;needed.add(key);if(undergrowth.has(key))continue;
      let state=(Math.imul(a,73856093)^Math.imul(b,19349663)^81722)>>>0;
      const random=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
      const objects=new Map<Shape,{m:T.Matrix4;c:T.Color}[]>();
      const rockColliders:typeof solids=[];
      function plant(shape:Shape,c:number,x:number,y:number,z:number,w:number,h:number,d:number,spin=0,tilt=0){
        obj.position.set(x,height(x,z)+y,z);obj.rotation.set(0,spin,tilt);obj.scale.set(w,h,d);obj.updateMatrix();
        if(!objects.has(shape))objects.set(shape,[]);
        objects.get(shape)!.push({m:obj.matrix.clone(),c:new T.Color(c)});
        if((shape==='stone'||shape==='boulder')&&w>=.38&&h>=.20){
          const radius=Math.min(w,d)*.38;
          // Use transformed geometry bounds, including the actual rotation.
          shapes[shape].computeBoundingBox();
          const bounds=shapes[shape].boundingBox!.clone().applyMatrix4(obj.matrix);
          rockColliders.push({x,z,radius,jumpTop:bounds.max.y});
        }
      }
      for(let i=0;i<155;i++){
        const x=(a+random())*cell,z=(b+random())*cell;
        if(rockBlocked(x,z,.5)||Math.hypot(x,z)>forestRadius+3||inTribalClearing(x,z,-2)||Math.hypot(x-village.x,z-village.z)<villageRadius-1||Math.hypot(x-graveyard.x,z-graveyard.z)<graveyard.clearing-1||Math.hypot(x-belfry.x,z-belfry.z)<templeClearingRadius-1)continue;
        if(trails.some(g=>Math.abs(x-g.x)<5.2&&z>g.z-7.5&&z<g.z+3.8))continue;
        if(path(x,z)<0){if(random()<.18)plant('stone',0x9b9383,x,.01,z,.3,.07,.23,random()*6);continue;}
        if(i%11===0){const w=.15+random()**3*1.4;plant(w>.8?'boulder':'stone',i%2?0x788079:0x827971,x,.07,z,w,w*(.5+.54*random()),w*(.65+.65*random()),x,random()-.5);}
        if(i%68===0)for(let j=0;j<4;j++){
          const mx=x+(random()-.5)*.9,mz=z+(random()-.5)*.9,h=.14+random()*.24;
          plant('log',0xc2be9a,mx,h/2,mz,.08,h,.08);
          plant('gem',x<0?0x37bea2:0x9861ce,mx,h,mz,h,h*.55,h,0,.2);
        }
        for(let j=0;j<2;j++)plant('grass',j?0x32523b:0x536d35,x,.12,z,.1,.17+random()*.47,.065,x+j*2,.53);
      }
      const meshes:T.InstancedMesh[]=[];
      for(const [shape,items] of objects){
        const mesh=new T.InstancedMesh(shapes[shape],shape==='stone'||shape==='boulder'?naturalRock:shape==='gem'?gemMat:vegetationMat,items.length);
        items.forEach(({m,c},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,shape==='stone'||shape==='boulder'?c.clone().lerp(new T.Color(0xffffff),.70):c);});
        mesh.receiveShadow=true;mesh.castShadow=shape==='boulder';mesh.computeBoundingSphere();
        root.add(mesh);meshes.push(mesh);
      }
      undergrowth.set(key,meshes);undergrowthSolids.set(key,rockColliders);
    }
    for(const [key,meshes] of undergrowth)if(!needed.has(key)){for(const mesh of meshes){root.remove(mesh);mesh.dispose();}undergrowth.delete(key);undergrowthSolids.delete(key);}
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
    gate={x,z,scale:1.22*(floor===1?.88:floor===3?1.04:1.16)};
    const f=gate.scale,mine=floor===3,ruin=floor===4;
    const wall=mine?0x4c4947:ruin?0x666a55:0x74706b;
    const trim=mine?0x756c61:ruin?0x868674:0x9a9287;
    const roof=mine?0x403e3a:ruin?0x454b42:0x4c4a4b;
    const brick=(u:number,v:number,w:number)=>new T.Color(wall).multiplyScalar(.86+.24*(.5+.5*Math.sin(u*19.1+v*7.9+w*23.4))).getHex();
    // A real mausoleum/tunnel house, not a freestanding portal. The front
    // faces the trail (+Z); the recessed doorway remains at the old waypoint.
    const block=(c:number,xx:number,yy:number,zz:number,w:number,h:number,d:number,tilt=0)=>
      add(w<1.4&&d<1.4&&h>=.2&&h<.9?'ashlarBlock':'masonry',c,x+xx,yy,z+zz,w,h,d,0,tilt);
    shade(x,z-1.6*f,5.5*f);
    block(trim,0,.14,-1.7,5.35,.32,4.7);
    block(wall,0,.39,-1.65,5.05,.23,4.45);
    // Collision circles cover the actual masonry footprint, leaving the
    // approach, steps and the entrance interaction unobstructed.
    for(const xx of [-1.4,0,1.4])for(const zz of [-2.9,-1.6])
      solids.push({x:x+xx*f,z:z+zz*f,radius:1.05*f});
    for(const xx of [-1.72,1.72])solids.push({x:x+xx*f,z:z+.03*f,radius:.85*f});
    // Side and rear walls: staggered granite courses and dark mortar joints.
    for(let row=0;row<8;row++){
      const y=.53+row*.36;
      for(const sign of [-1,1]){
        for(let j=0;j<6;j++){
          const zz=-3.74+j*.70+(row%2?.13:0);
          block(brick(sign,row,j),sign*2.35,y,zz,.52,.345,.68);
        }
        // Front wings flank the recessed archway.
        for(let j=0;j<2;j++)block(brick(sign,row,j+7),sign*(1.59+j*.59),y,.08,.57,.345,.58);
      }
      for(let j=0;j<7;j++)block(brick(j,row,13),-2.22+j*.74,y,-3.96,.72,.345,.50);
    }
    // A lintel / cornice across the complete front and side walls.
    block(wall,0,3.40,.08,4.95,.26,.62);
    add('spandrel',wall,x,2.02,z+.08,1,1,.62);
    block(trim,0,3.48,-1.83,5.22,.19,4.78);
    block(wall,0,3.62,-1.83,4.99,.16,4.53);
    // Dark inner masonry and a recessed, rounded entrance opening.
    add('doorway',0x090b0c,x,.35,z-.55,1.15,1,.20);
    for(const sign of [-1,1]){
      const xx=sign*1.27;
      for(let j=0;j<5;j++)block(j%2?trim:brick(sign,j,4),xx,.41+j*.37,.47,.42,.36,.78);
      // Corner buttresses with carved bases and capstones.
      block(trim,sign*2.34,.31,.40,.73,.32,.82);
      block(wall,sign*2.34,1.56,.40,.60,2.4,.70);
      block(trim,sign*2.34,2.82,.40,.76,.22,.85);
      add('gem',color,x+sign*1.95,1.72,z+.89,.16,.34,.18,0,0,true);
      // Small inset lanterns replace the former giant portal glow.
      block(0x302a27,sign*1.95,1.45,.76,.34,.16,.38);
      glow(x+sign*1.95,1.73,z+.9,1.15,color,.40);
    }
    for(let j=0;j<=12;j++){
      const a=j*Math.PI/12;
      block(j===6?trim:brick(j,6,6),1.27*Math.cos(a),2.02+1.27*Math.sin(a),.45,
        .33,j===6?.51:.43,.80,a-Math.PI/2);
    }
    // Roofs differ by landmark: a slate crypt, low mine vault, and mossy tomb.
    const rise=mine?.77:ruin?1.14:1.60,span=2.68,slope=Math.atan2(rise,span);
    add('gable',wall,x,3.66,z-1.83,5.05,rise,4.53);
    for(const sign of [-1,1]){
      block(roof,sign*span/2,3.68+rise/2,-1.83,Math.hypot(span,rise)+.24,.20,4.91,-sign*slope);
      // Individual overlapping slate courses keep the roof readable even
      // at a distance; all are instanced with the crypt's own fade material.
      for(let r=0;r<5;r++)for(let j=0;j<8;j++){
        const along=(r+.5)/5,xx=sign*span*along,yy=3.78+rise*(1-along);
        const tile=new T.Color(roof).multiplyScalar(.86+.26*(.5+.5*Math.sin(r*12.1+j*23.3))).getHex();
        block(tile,xx,yy,-4.04+j*.64+(r%2?.09:0),Math.hypot(span,rise)/5+.045,.10,.62,-sign*slope);
      }
    }
    block(trim,0,3.85+rise,-1.83,.24,.25,4.99);
    if(mine){
      // Ironbound timbers and a lintel identify the mine mouth.
      for(const sign of [-1,1]){
        add('box',0x5c4331,x+sign*1.59,1.62,z+.89,.27,2.73,.34);
        for(const y of [.65,2.35])add('box',0x3f3c38,x+sign*1.59,y,z+.98,.29,.12,.19);
      }
      add('box',0x684d36,x,3.43,z+.86,3.93,.28,.40);
    }else{
      // Stone crest over the arch and a small cross on the ridgeline.
      add('gem',trim,x,3.54,z+.50,.45,.48,.25);
      block(trim,0,4.15+rise,.23,.20,.78,.22);
      block(trim,0,4.30+rise,.23,.68,.18,.22);
    }
    if(ruin){
      // Moss-covered stone chips and surviving grave markers outside the tomb.
      for(const sign of [-1,1]){
        for(let j=0;j<5;j++)add('rock',j%2?0x596a38:0x4b5943,x+sign*(2.45+.13*j),.18+.28*j,z-.34-j*.52,.42,.28,.40,j);
        const xx=sign*3.1,zz=.74;
        block(0x63685a,xx,.13,zz,.92,.26,.74);
        block(0x777a6b,xx,.71,zz,.62,.92,.24,sign*.08);
        solids.push({x:x+xx*f,z:z+zz*f,radius:.40*f});
      }
    }
    // Broad, weathered steps and a faint interior colour signal.
    for(let j=0;j<4;j++)block(j%2?wall:trim,0,.08+(3-j)*.085,.74+j*.43,2.68-j*.12,.16+(3-j)*.13,.48);
    glow(x,.93,z-.15,1.8,color,.27);
    gate=null;
  }
  // The user's standing villagers replace the procedural seated NPC figures.
  const residentModels:ReturnType<typeof buildNpc>[]=[];
  for(const n of residents){
    vendorLayer=n.id!=='hunter';
    const center=vendorLayer?village:camp;
    const a=vendorLayer?(n.id==='merchant'?.25:-.25):Math.atan2(center.x-n.x,center.z-n.z);
    if(!vendorLayer)shade(n.x,n.z,1.3);
    (vendorLayer?vendorSolids:solids).push({x:n.x,z:n.z,radius:.56});
    residentModels.push(buildNpc(vendorLayer?vendors:root,height,n.x,n.z,
      n.id==='merchant'?1:n.id==='smith'?2:0,a,n.cloth));
    const badge=canvas(384,88);
    badge.fillStyle='#140f0bd9';badge.beginPath();badge.roundRect(2,2,380,84,28);badge.fill();
    badge.strokeStyle='#c39855';badge.lineWidth=3;badge.stroke();
    badge.font='bold 54px Georgia, serif';badge.fillStyle='#ffe2ab';badge.textAlign='center';
    badge.fillText(n.role,192,62);
    const label=new T.Sprite(new T.SpriteMaterial({map:texture(badge),depthWrite:false}));
    label.position.set(n.x,height(n.x,n.z)+2.32,n.z);label.scale.set(2.85,.65,1);
    labels.push(label);(vendorLayer?vendors:root).add(label);
  }
  vendorLayer=false;
  const {x,z}=camp;shade(x,z,2);solids.push({x,z,radius:1.15,jumpTop:height(x,z)+.61});
  const fire={x,y:1.6,z,baseIntensity:25};
  const fireFallback=new T.Group();root.add(fireFallback);
  for(let j=0;j<13;j++){
    const a=j*tau/13;
    const rock=new T.Mesh(shapes.rock,naturalRock);rock.position.set(x+Math.cos(a),.18,z+Math.sin(a));rock.scale.set(.63,.43,.58);fireFallback.add(rock);
    add('rock',j%2?0xff5721:0xdd3010,x+.53*Math.cos(a),.26,z+.53*Math.sin(a),.26,.16,.29,a,0,true);
  }
  void settlementModels.batch('fire',root,[{x,y:height(x,z),z,w:2.8,h:.61,d:2.8}],fireFallback);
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
  // Small communal fires on open ground, clear of the main walkway and quest sites.
  const villageFires=[{x:87,z:-80},{x:119,z:-74},{x:119,z:-110},{x:73,z:-75}];
  for(const p of villageFires){
    const y=height(p.x,p.z);solids.push({...p,radius:1.05,jumpTop:y+.49});shade(p.x,p.z,1.7);
    for(const a of [-.56,.86]){
      const flame=new T.Mesh(sheet,flameMat);flame.position.set(p.x,y+1.23,p.z);flame.scale.setScalar(.78);flame.rotation.y=a;root.add(flame);
    }
    const l=new T.PointLight(0xff9a42,11,7,2);l.position.set(p.x,y+1.0,p.z);root.add(l);
  }
  void settlementModels.batch('fire',root,villageFires.map(p=>({...p,y:height(p.x,p.z),w:2.25,h:.49,d:2.25})));
  const ember=glow(x,1,z,4.8,0xff8225,.7);
  const updateTrees=trees.build();
  const patches:T.InstancedMesh[]=[];
  const gateGroups=new Map<string,T.Mesh[]>();
  for(const {geo,light,vendor,gateKey,items} of batches.values()){
    const natural=geo===stone||geo===boulder||geo===shapes.rock;
    const mesh=new T.InstancedMesh(geo,light?new T.MeshBasicMaterial():natural?naturalRock:(geo===masonry||geo===ashlarBlock||geo===gable||geo===spandrel)?(gateKey?granite.clone():granite):new T.MeshStandardMaterial({roughness:1}),items.length);
    items.forEach(([mat,c],i)=>{

      mesh.setMatrixAt(i,mat);
      const photoStone=!light&&(natural||geo===masonry||geo===ashlarBlock||geo===gable||geo===spandrel);
      mesh.setColorAt(i,photoStone?c.clone().lerp(new T.Color(0xffffff),.56):c);
    });
    mesh.castShadow=geo!==shapes.grass&&!light;mesh.receiveShadow=true;mesh.computeBoundingSphere();patches.push(mesh);(vendor?vendors:root).add(mesh);
    if(gateKey&&!light){if(!gateGroups.has(gateKey))gateGroups.set(gateKey,[]);gateGroups.get(gateKey)!.push(mesh);}
  }
  for(const group of gateGroups.values())sceneryOcclusion.add(group);
  const hamlet=buildVillage(root,height,shade,vendors);
  const tribes=buildTribalSettlements(root,height,shade,sceneryOcclusion.add,wild);solids.push(...tribes.fires.map(f=>({...f,jumpTop:height(f.x,f.z)+.58})));
  const groundSurface=texturedTerrain(texture(soil),new T.CanvasTexture(control.canvas),hamlet.grainMap,naturalRock.map!,wild.material('stone-rubble').map!);
  const groundTiles=geometries.map(geometry=>{const mesh=new T.Mesh(geometry,groundSurface.material);mesh.receiveShadow=true;mesh.visible=false;root.add(mesh);return mesh;});
  const motes=new Float32Array(180*3);
  const attr=new T.BufferAttribute(motes,3);
  const dust=new T.Points(new T.BufferGeometry().setAttribute('position',attr),new T.PointsMaterial({color:0xffdf82, size:.18,map:glowMap,blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  dust.frustumCulled=false;root.add(dust);
  const mist:T.Sprite[]=[];
  function updateMist(t:number,px:number,pz:number,extra:number){
    const clouds=sampleMist(px,pz,t,39+extra*.52,forestRadius);
    for(let i=0;i<clouds.length;i++){
      const c=clouds[i];
      const m=mist[i]??(mist[i]=glow(c.x,.62,c.z,c.width,0x7cc9d5,.13));
      m.position.set(c.x,.62+height(c.x,c.z),c.z);
      m.scale.set(c.width,c.height,1);
      m.material.opacity=.13*c.opacity;
      m.visible=true;
    }
    for(let i=clouds.length;i<mist.length;i++)mist[i].visible=false;
  }
  function update(t:number,px:number,pz:number,camera:T.Vector3,dt:number){
    const extra=Math.min(45,Math.max(0,Math.hypot(camera.x-px,camera.z-pz,camera.y-height(px,pz))-24));
    for(const label of labels)label.visible=Math.hypot(label.position.x-px,label.position.z-pz)<9;
    for(const mesh of patches){
      const sphere=mesh.boundingSphere!;
      const dist=Math.hypot(sphere.center.x-px,sphere.center.z-pz);
      mesh.visible=dist<sphere.radius+(mesh.geometry===shapes.grass?23+extra*.65:42+extra);
    }
    for(const mesh of groundTiles){const sphere=mesh.geometry.boundingSphere!;mesh.visible=Math.hypot(sphere.center.x-px,sphere.center.z-pz)<sphere.radius+115+extra;}
    updateUndergrowth(px,pz,extra);tribes.update(t,px,pz,extra);
    hamlet.update(t,px,pz,dt,camera);
    sceneryOcclusion.update(camera,new T.Vector3(px,height(px,pz),pz),dt);
    for(const npc of residentModels)npc.update(dt,px,pz);
    updateTrees(t,px,pz,camera,dt);
    fire.baseIntensity=25+Math.sin(t*13)*3+Math.sin(t*9)*3;
    ember.material.opacity=fire.baseIntensity/49;
    flameMat.uniforms.time.value=t;
    updateMist(t,px,pz,extra);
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
        const key=a*256+b;
        if(!buckets.has(key))buckets.set(key,[]);
        buckets.get(key)!.push(solid);
      }
  }
  function nearby(x:number,z:number){
    const fixed=buckets.get(Math.floor(x/12)*256+Math.floor(z/12))??noSolids;
    const local=[...fixed];
    // Collision patches have the same lifetime and seed as their rendered rocks.
    for(let a=Math.floor((x-3)/24);a<=Math.floor((x+3)/24);a++)
      for(let b=Math.floor((z-3)/24);b<=Math.floor((z+3)/24);b++)
        for(const r of undergrowthSolids.get(a+','+b)??noSolids)
          if(Math.hypot(x-r.x,z-r.z)<r.radius+3)local.push(r);
    if(vendors.visible&&Math.hypot(x-village.x,z-village.z)<20)
      return [...local,...vendorSolids.filter(s=>Math.hypot(x-s.x,z-s.z)<s.radius+3)];
    return local;
  }
  return {root,hamlet,tribalWalls:tribes.walls,solids,nearby,update,fire,height,grade,dispose(){settlementModels.dispose();for(const npc of residentModels)npc.dispose();hamlet.dispose();tribes.dispose();trees.dispose();wild.dispose();mineral.dispose();groundSurface.dispose();for(const m of mist)m.material.dispose();}};
}

// Steps rise toward the rear wall, terminating in a dark stairwell or a daylight exit.
export function makeStairs(final:boolean, map:T.Texture,bumpMap?:T.Texture) {
  const group=new T.Group();
  const stone=new T.MeshStandardMaterial({color:0xf2e5d6,roughness:.96,map,bumpMap,bumpScale:.015});
  const edge=new T.MeshStandardMaterial({color:0xbdb6a9,map,bumpMap,bumpScale:.012,roughness:.96});
  const lamp=new T.MeshBasicMaterial({color:0x776259});
  const gate=new T.Group();
  function block(x:number,y:number,z:number,w:number,h:number,d:number,material:T.Material,parent=group){
    const geo=new T.BoxGeometry(w,h,d),uv=geo.attributes.uv,n=geo.attributes.normal;
    for(let i=0;i<uv.count;i++){
      const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i));
      uv.setXY(i,uv.getX(i)*(nx>.5?d:w)/STONE_DETAIL_METERS,uv.getY(i)*(ny>.5?d:h)/STONE_DETAIL_METERS);
    }
    const part=new T.Mesh(geo,material);part.position.set(x,y,z);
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
