import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {storySites,villageName,belfry,templeHalfWidth,templeScale,storyCompleteStage} from './camp';
import {buildTemple,templeFootprint} from './temple';
import {buildPeasant} from './peasant';
import {buildNpc} from './npcModels';

export function buildVillage(root:T.Group,height:(x:number,z:number)=>number,shade:(x:number,z:number,r:number)=>void,vendors:T.Group){
  const walls:{minX:number,maxX:number,minZ:number,maxZ:number}[]=[];
  const district=new T.Group();
  root.add(district);
  const wood=0x513627,oak=0x865937,stone=0x68636a,iron=0x252326,brass=0xc78943;
  const houses:{x:number,z:number,cover:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>}[]=[];
  // Reuse a single procedural grain tile at the scale of wood and masonry.
  const grain=new Uint8Array(128*128*4);
  for(let i=0;i<grain.length;i+=4){
    const l=183+Math.random()*65+8*Math.sin(i*.012);
    grain.set([l,l,l,255],i);
  }
  const grainMap=new T.DataTexture(grain,128,128);
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping;
  grainMap.magFilter=grainMap.minFilter=T.LinearFilter;
  grainMap.needsUpdate=true;
  const fixed:T.BufferGeometry[]=[];
  let pieces=fixed;
  function paint(g:T.BufferGeometry,c:number,x:number,y:number,z:number,angle=0,spin=0){
    g.rotateZ(angle).rotateY(spin).translate(x,y,z);
    const rgb=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    const pos=g.attributes.position,uv=g.attributes.uv;
    for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+pos.getZ(i)*.78)*.24,(pos.getY(i)+pos.getZ(i)*.44)*.48);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0,spin=0){
    paint(new T.BoxGeometry(w,h,d),c,x,y,z,a,spin);
  }
  function drum(c:number,x:number,y:number,z:number,top:number,base:number,h:number){
    paint(new T.CylinderGeometry(top,base,h,12),c,x,y,z);
  }
  function join(list:T.BufferGeometry[],parent:T.Group){
    const geometry=mergeGeometries(list);
    list.forEach(g=>g.dispose());
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,map:grainMap,roughness:.86}));
    mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  function wall(x:number,z:number,w:number,d:number){
    walls.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});
  }
  const sites=[[94,-98],[82,-93],[106,-95],[84,-76],[101,-73],[109,-78]];
  sites.forEach(([x,z],i)=>{
    const roof=[0x743c2e,0x35444a,0x473e45,0x504139,0x3e4843,0x58312e][i];
    const h=i===0?3.5:2.6+i%3*.27;
    const plaster=i%2?0xa38b70:0xbba084;
    for(const a of [-3,0,3])shade(x+a,z,5.25);
    for(let j=0;j<12;j++){
      const u=x+(j%2?1:-1)*(2.2+(j*.61)%2.6);
      box(j%3?0x495531:stone,u,.17,z+3.45+Math.sin(j)*.42,.51,.22+j%4*.18,.38,.28*j);
    }
    wall(x,z-3,8,.35);
    pieces=[];
    box(plaster,x,h/2,z-3,8,h,.32);
    const back=pieces;pieces=fixed;
    for(let j=0;j<16;j++)box(j%3?oak:wood,x-3.75+j*.5,.04,z,.48,.08,6);
    for(const s of [-1,1]){
      wall(x+s*3.86,z,.35,6);
      wall(x+s*2.65,z+3,2.7,.35);
      box(plaster,x+s*3.86,h/2,z,.32,h,6);
      box(stone,x+s*3.86,.28,z,.48,.52,6);
      for(const q of [-1,1])box(wood,x+s*3.87,h*.5,z+q*2.95,.36,h+.2,.42);
      box(wood,x+s*2,h/2,z-2.78,.24,h,.23);
      box(wood,x+s*2,h*.54,z-2.72,.19,4.1,.19,s*.87);
      box(wood,x+s*2.9,.45,z-1.6,1.3,.8,1.6);
      box(oak,x+s*2.9,.91,z-1.6,1.4,.15,1.74);
    }
    houses.push({x,z:z-7.5,cover:join(back,district)});
    pieces=[];
    for(const s of [-1,1]){
      const u=x+s*2.65;
      box(plaster,u,h/2,z+3,2.7,h,.32);
      box(stone,u,.25,z+3,2.8,.5,.5);
      box(wood,x+s*1.27,h/2,z+3,.27,h,.52);
      box(iron,u,1.7,z+3.18,1.35,1.45,.09);
      for(const q of [-1,1]){
        box(wood,u+q*.69,1.7,z+3.27,.14,1.65,.18);
        box(oak,u,1.7+q*.3,z+3.31,1.83,.21,.14,q*.34);
      }
      for(let j=0;j<7;j++){
        const d=.39+j*.68;
        box(j%3?roof:roof+0x090908,x+s*d,h+2.42-d*.54-j*.015,z,.91,.18,7.36,-s*.49);
      }
      box(wood,x+s*2.19,h+1.15,z+3.62,5.25,.25,.23,-s*.49);
    }
    box(wood,x,h,z+3.26,8.75,.32,.49);
    box(wood,x,h+2.4,z,.45,.28,7.62);
    box(stone,x+2.4,h+1.04,z-1.35,.93,3.8,.96);
    box(iron,x+2.4,h+2.98,z-1.35,1.15,.22,1.18);
    for(let j=0;j<8;j++)box(oak,x,h+.13+j*.27,z+3,8-j,.26,.23);
    const cover=join(pieces,district);houses.push({x,z,cover});
    pieces=fixed;
  });
  // The two western/eastern houses are permanent shops, not separate tents.
  // Their furniture remains in the empty village; services unlock with the NPCs.
  const shopSigns:T.Mesh[]=[];
  function shopSign(x:number,z:number,y:number,title:string,icon:'smith'|'shop'){
    const c=document.createElement('canvas');c.width=512;c.height=144;
    const ctx=c.getContext('2d')!;
    ctx.fillStyle='#32251e';ctx.fillRect(0,0,512,144);
    ctx.strokeStyle='#b88d53';ctx.lineWidth=7;ctx.strokeRect(8,8,496,128);
    ctx.fillStyle='#e4c28b';
    if(icon==='smith'){
      ctx.fillRect(25,49,92,19);ctx.fillRect(46,68,46,25);ctx.fillRect(32,93,76,11);
      ctx.beginPath();ctx.moveTo(20,49);ctx.lineTo(45,76);ctx.lineTo(45,49);ctx.fill();
    }else{
      ctx.beginPath();ctx.moveTo(57,34);ctx.lineTo(87,34);ctx.lineTo(87,53);ctx.bezierCurveTo(121,85,110,110,72,110);ctx.bezierCurveTo(34,110,23,85,57,53);ctx.closePath();ctx.fill();
    }
    ctx.font='bold 54px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(title,305,74,350);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const sign=new T.Mesh(new T.PlaneGeometry(3.2,.9),new T.MeshStandardMaterial({map:tex,roughness:.95}));
    sign.position.set(x,y,z);district.add(sign);shopSigns.push(sign);
  }
  shopSign(82,-89.64,3.35,'ЛАВКА','shop');
  shopSign(106,-91.64,3.62,'КУЗНИЦА','smith');
  // Merchant's shelves with pottery, bottles, parcels and a wooden counter.
  for(const y of [.48,1.12,1.78]){
    box(oak,82,y,-95.54,4.4,.15,.65);
    for(let i=0;i<6;i++){
      const x=80.3+i*.66;
      drum([0x6a4831,0x366a61,0x9b593d,0x5d7452][(i+Math.round(y*10))%4],x,y+.24,-95.56,.14,.22,.33);
      drum(wood,x,y+.45,-95.56,.10,.10,.10);
    }
  }
  for(const x of [79.7,84.3])box(wood,x,1.2,-95.54,.18,2.4,.72);
  box(wood,83.95,.58,-92.1,2.2,1.15,.85);
  box(oak,83.95,1.21,-92.1,2.35,.17,1.03);
  for(let i=0;i<4;i++){box(i%2?0xa38c65:0x71563b,83.18+i*.47,1.39,-92.1,.38,.2,.39);}
  wall(83.95,-92.1,2.2,.85);wall(82,-95.54,4.4,.65);
  // Smith's stone hearth, hot coals, anvil and quenching barrel.
  box(stone,106,.55,-97.15,3.25,1.1,1.45);
  box(iron,106,1.11,-97.15,2.5,.13,1.03);
  for(let i=0;i<12;i++){
    box(i%3?0xa34424:0xe79137,105+(i%6)*.41,1.22,-97.43+Math.floor(i/6)*.52,.35,.13,.43,.12*i);
  }
  for(const s of [-1,1])box(stone,106+s*1.52,1.54,-97.15,.3,1,.95);
  box(stone,106,2.14,-97.43,2.8,.35,.65);
  box(stone,106,2.81,-97.43,1.05,1.4,.77);
  box(wood,104.25,.42,-93.45,.88,.84,.86);
  box(iron,104.25,.92,-93.45,.48,.22,.4);
  box(0x69717a,104.25,1.15,-93.45,1.21,.23,.55);
  box(0x69717a,104.84,1.12,-93.45,.39,.18,.36,0,0.2);
  drum(wood,108.44,.45,-94.5,.53,.47,.9);
  for(const h of [.22,.7])drum(iron,108.44,h,-94.5,.55,.55,.075);
  drum(0x263e43,108.44,.89,-94.5,.44,.44,.045);
  wall(106,-97.15,3.25,1.45);wall(104.25,-93.45,.88,.86);wall(108.44,-94.5,1.1,1.1);
  // Open ledger, brass corners, ink and a candle.
  box(wood,94,.53,-99,2.6,.9,1.23);
  box(oak,94,1,-99,2.82,.15,1.36);
  for(const s of [-1,1]){
    box(0x592320,94+s*.38,1.12,-99,.81,.14,1.07,s*.12);
    box(0xffde96,94+s*.37,1.22,-99,.72,.08,.92,s*.12);
    for(let j=0;j<5;j++)box(wood,94+s*.37,1.27,-99.32+j*.14,.47,.02,.027,s*.12);
  }
  drum(0xffdb9c,95,1.4,-99.3,.11,.14,.7);
  drum(0xff9023,95,1.86,-99.3,.015,.11,.25);
  wall(94,-99,2.65,1.23);
  // Well, windlass and bucket.
  shade(94,-85,3.8);shade(111,-86,2.4);
  wall(94,-85,2.55,2.55);
  for(let j=0;j<14;j++){
    const a=j*Math.PI/7;
    box(j%2?stone:0x898581,94+1.24*Math.sin(a),.57,-85+1.24*Math.cos(a),.56,1.14,.42,0,a);
  }
  drum(0x10232b,94,.87,-85,1.1,1.1,.15);
  pieces=[];
  for(const s of [-1,1]){
    box(wood,94+s*1.29,1.66,-85,.24,3.32,.24);
    box(0x543a31,94+s*.91,3.5,-85,2.14,.18,2.45,-s*.42);
  }
  box(oak,94,2.5,-85,3.48,.24,.25);
  box(oak,94,1.72,-85,.055,1.6,.055);
  const canopy=join(pieces,district);pieces=fixed;
  drum(wood,94,1.22,-85,.42,.31,.57);
  pieces=[];
  for(let j=-3;j<=3;j++)box(j%2?oak:wood,111+j*.41,.16,-86,.39,.27,2.25);
  for(const s of [-1,1])box(iron,111,.32,-86+s*.78,3.12,.1,.19);
  drum(brass,111,.42,-86,.21,.21,.18);
  const lid=join(pieces,district);
  pieces=[];
  function villager(x:number,z:number,cloth:number,hair:number,s=1){
    const y=height(x,z);
    for(const a of [-1,1]){
      box(wood,x+a*.14,y+.32*s,z,.19,.64*s,.26);
      box(cloth,x+a*.34,y+.87*s,z,.18,.72*s,.23,a*.23);
      box(0xe4aa74,x+a*.41,y+.52*s,z,.15,.17,.18);
      box(iron,x+a*.092,y+1.52*s,z+.23,.05,.06,.05);
    }
    drum(cloth,x,y+.83*s,z,.28,.41,.88*s);
    drum(wood,x,y+.77*s,z,.36,.38,.1);
    drum(0xedb580,x,y+1.5*s,z,.24,.21,.44*s);
    drum(hair,x,y+1.72*s,z,.21,.28,.22*s);
    box(hair,x,y+1.48*s,z-.19,.52,.52*s,.2);
  }
  const survivors=new T.Group();survivors.visible=false;district.add(survivors);
  const villagers=[
    buildNpc(survivors,height,112.6,-86.7,1,-.4,0x498c82,.87),
    buildNpc(survivors,height,113.8,-87,4,-.7,0x805242),
    buildNpc(survivors,height,97,-87,0,.9,0x8d492e),
    buildNpc(survivors,height,104,-89,3,.35,0x616d40,.91),
  ];
  // Keep the previously rigged walking peasant next to the well.
  villager(91,-86,0x4a6972,wood);
  const peasantFallback=join(pieces,district);pieces=fixed;
  const peasant=buildPeasant(district,height,91,-86,peasantFallback);

  // The user's temple replaces the ruined outdoor bell tower.
  const temple=buildTemple(district,height);
  walls.push(templeFootprint);
  for(const z of [-3,0,3])shade(belfry.x,belfry.z+z*templeScale,5*templeScale);
  // Keep the grave markers beside the temple.
  for(const s of [-1,1])for(let j=0;j<5;j++){
    const x=belfry.x+s*(templeHalfWidth+1.6+j*1.65),z=belfry.z-3-Math.sin(j*.71)*3;
    box(stone,x,.92,z,.9,1.84,.56,.11*s);
    box(iron,x,1.45,z+.3,.56,.12,.08);
    box(iron,x,1.32,z+.3,.11,.82,.08);
  }
  // Wayside arrow at the junction.
  const y=height(32,-40);
  box(wood,32,y+1.55,-40,.24,3.3,.24);
  box(oak,32,y+2.52,-40,4,.91,.26);
  join(fixed,district);
  const sign=document.createElement('canvas');sign.width=512;sign.height=112;
  const ctx=sign.getContext('2d')!;ctx.fillStyle='#382720';ctx.fillRect(0,0,512,112);
  ctx.font='bold 64px Georgia';ctx.fillStyle='#ffda91';ctx.textAlign='center';ctx.fillText(villageName+'  →',256,80,480);
  const map=new T.CanvasTexture(sign);map.colorSpace=T.SRGBColorSpace;
  const board=new T.Mesh(new T.PlaneGeometry(3.87,.85),new T.MeshBasicMaterial({map}));
  board.position.set(32,y+2.52,-39.85);district.add(board);
  const mark=new T.Mesh(new T.OctahedronGeometry(.26),new T.MeshBasicMaterial({color:0xffd277}));
  district.add(mark);
  let stage=0;
  return {walls,mark,grainMap,setStage(n:number){stage=n;mark.visible=n<storyCompleteStage;
      const complete=n===storyCompleteStage;
      lid.position.x=complete?1.8:0;
      survivors.visible=complete;peasant.setVisible(complete);vendors.visible=complete;},
    update(t:number,px:number,pz:number,dt:number){
      district.visible=Math.hypot(px-88,pz+76)<117;
      if(!district.visible)return;
      peasant.update(dt,px,pz);
      for(const npc of villagers)npc.update(dt,px,pz);
      const site=storySites[stage];
      if(site){
        mark.position.set(site.x,[2.1,2.05,1.9,1.18][stage]+.12*Math.sin(t*3),site.z);
        mark.rotation.y=t*1.6;
      }
      const fade=canopy.material;
      fade.transparent=true;fade.depthWrite=false;
      fade.opacity=T.MathUtils.damp(fade.opacity,Math.abs(px-94)<2.6&&pz<=-85&&pz>-92?.09:1,12,dt);
      for(const {cover,x,z} of houses){
        const d=Math.max(Math.abs(px-x)-4,Math.abs(pz-z+1.2)-5);
        const m=cover.material;
        const alpha=T.MathUtils.damp(m.opacity,T.MathUtils.smoothstep(d,0,2),12,dt);
        m.opacity=alpha<.01?0:alpha>.99?1:alpha;
        cover.visible=m.opacity>0;
        if(m.transparent!==(m.opacity<1)){
          m.transparent=m.opacity<1;m.depthWrite=!m.transparent;m.needsUpdate=true;
        }
      }
    },dispose(){for(const npc of villagers)npc.dispose();peasant.dispose();temple.dispose();for(const sign of shopSigns){sign.geometry.dispose();const m=sign.material as T.MeshStandardMaterial;m.map?.dispose();m.dispose();}grainMap.dispose();map.dispose();}};
}
