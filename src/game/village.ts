import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {storySites,villageName,belfry,templeHalfWidth,templeScale,storyCompleteStage,graveyard,village,villageRadius} from './camp';
import {tribalQuests,tribalQuestIds,type QuestResident} from './tribalQuests';
import {buildTemple} from './temple';
import {templeCollisionBoxes} from './templeCollision';
import {buildPeasant} from './peasant';
import {buildNpc,type NpcModel} from './npcModels';
import {createVillagePatrols,patrolPosition,VillageGreetings} from './villagePatrols';
import {createSettlementModels} from './settlementModels';
import {makeHouseKit} from './houses';
import {buildRavenwoodSign} from './ravenwoodSign';
import {buildCemetery} from './cemetery';
import {createSightlineOcclusion} from './occlusion';
import {createMasonrySurface,masonryWorldMeters} from './masonryTextures';

export function buildVillage(root:T.Group,height:(x:number,z:number)=>number,shade:(x:number,z:number,r:number)=>void,vendors:T.Group){
  const walls:{minX:number,maxX:number,minZ:number,maxZ:number,jumpTop?:number}[]=[];
  const district=new T.Group();
  root.add(district);
  const wood=0x513627,oak=0x865937,stone=0x68636a,iron=0x252326,brass=0xc78943;
  const occlusion=createSightlineOcclusion(),models=createSettlementModels();
  // Grain remains for small non-stone props; masonry uses the artist's photos.
  const stonePhoto=createMasonrySurface('roughGray'),solidStone=createMasonrySurface('carvedStone');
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
    const photo=c===stone||c===0x898581?'masonry':null;
    const rgb=new T.Color(c),colors=new Float32Array(g.attributes.position.count*3);
    if(photo)rgb.lerp(new T.Color(0xffffff),.70);
    g.userData.photo=photo;
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    const pos=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal;
    for(let i=0;i<pos.count;i++){
      if(photo){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
        uv.setXY(i,(Math.abs(n.getX(i))>.5?z:x)/masonryWorldMeters('roughGray'),(Math.abs(n.getY(i))>.5?z:y)/masonryWorldMeters('roughGray'));
      }else uv.setXY(i,(pos.getX(i)+pos.getZ(i)*.78)*.24,(pos.getY(i)+pos.getZ(i)*.44)*.48);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3));
    pieces.push(g);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,a=0,spin=0){
    paint(new T.BoxGeometry(w,h,d),c,x,y,z,a,spin);
  }
  function drum(c:number,x:number,y:number,z:number,top:number,base:number,h:number){
    paint(new T.CylinderGeometry(top,base,h,12),c,x,y,z);
  }
  function join(list:T.BufferGeometry[],parent:T.Group,photo?:ReturnType<typeof createMasonrySurface>){
    const geometry=mergeGeometries(list);
    list.forEach(g=>g.dispose());
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,map:photo?.map??grainMap,bumpMap:photo?.bumpMap??null,bumpScale:.018,roughness:.86}));
    mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
  function wall(x:number,z:number,w:number,d:number,jumpHeight?:number){
    walls.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,...(jumpHeight===undefined?{}:{jumpTop:height(x,z)+jumpHeight})});
  }
  const homes=makeHouseKit(district,wall,shade,occlusion.add,height);
  function finishProps(fade=true,parent=district){
    if(!fixed.length)return;
    const all=fixed.splice(0);
    for(const [list,photo] of [[all.filter(g=>!g.userData.photo),undefined],[all.filter(g=>g.userData.photo),stonePhoto]] as const){
      if(!list.length)continue;const mesh=join(list,parent,photo);mesh.castShadow=true;
      if(fade)occlusion.add([mesh]);
    }
  }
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
    sign.position.set(x,y,z);district.add(sign);shopSigns.push(sign);occlusion.add([sign]);
  }
  shopSign(82,-89.19,3.85,'ЛАВКА','shop');
  shopSign(106,-91.19,4.16,'КУЗНИЦА','smith');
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
  wall(83.95,-92.1,2.2,.85);wall(82,-95.54,4.4,.65);finishProps();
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
  wall(106,-97.15,3.25,1.45);wall(104.25,-93.45,.88,.86);wall(108.44,-94.5,1.1,1.1);finishProps();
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
  wall(94,-99,2.65,1.23);finishProps();
  // Well, windlass and bucket.
  const wellFallback=new T.Group();district.add(wellFallback);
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
  const canopy=join(pieces,wellFallback);canopy.castShadow=true;occlusion.add([canopy]);pieces=fixed;
  drum(wood,94,1.22,-85,.42,.31,.57);finishProps(true,wellFallback);
  void models.batch('well',district,[{x:94,y:height(94,-85),z:-85,w:3.05,h:3.7,d:2.55}],wellFallback);
  pieces=[];
  for(let j=-3;j<=3;j++)box(j%2?oak:wood,111+j*.41,.16,-86,.39,.27,2.25);
  for(const s of [-1,1])box(iron,111,.32,-86+s*.78,3.12,.1,.19);
  drum(brass,111,.42,-86,.21,.21,.18);
  const lid=join(pieces,district);
  pieces=[];
  // A stone-lined opening and the first visible descending steps remain
  // after the survivors slide aside the wooden hatch.
  box(0x100d0b,111,.035,-86,2.85,.055,2.22);
  for(const side of [-1,1]){
    box(stone,111+side*1.52,.11,-86,.23,.22,2.6);
    box(stone,111,.11,-86+side*1.22,3.2,.22,.21);
  }
  for(let step=0;step<4;step++)box([0x706459,0x554c44,0x38332e,0x201e1c][step],111,.065,-85.15-step*.46,2.67,.07,.45);
  const cellarOpening=join(pieces,district,solidStone);cellarOpening.visible=false;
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
  const survivors=new T.Group();survivors.name="Ravenwood walkers";survivors.visible=false;district.add(survivors);
  // Spawn the roaming population after all house/prop collision shapes are known.
  const villagers:ReturnType<typeof buildNpc>[]=[];
  // Keep the previously rigged walking peasant next to the well.
  villager(91,-86,0x4a6972,wood);
  const peasantFallback=join(pieces,district);pieces=fixed;
  const greetings=new VillageGreetings(walls);
  const peasant=buildPeasant(district,height,91,-86,peasantFallback,greetings);

  // The user's temple replaces the ruined outdoor bell tower.
  const temple=buildTemple(district,height);
  walls.push(...templeCollisionBoxes);
  for(const z of [-3,0,3])shade(belfry.x,belfry.z+z*templeScale,5*templeScale);
  // Distinct enclosed churchyard behind the cathedral, not markers along the nave.
  const cemetery=buildCemetery(district,height,wall,shade,occlusion.add);
  // The user's actual weathered wooden arrow points toward the village.
  const ravenwoodSign=buildRavenwoodSign(district,height,models);
  wall(32,-40,.32,.32);
  finishProps();
  const mark=new T.Mesh(new T.OctahedronGeometry(.26),new T.MeshBasicMaterial({color:0xffd277}));
  district.add(mark);
  let stage=0;
  const questWalkers:{resident:QuestResident;walker:ReturnType<typeof buildNpc>;label:T.Sprite}[]=[];
  const patrols=createVillagePatrols(walls);
  for(const [i,patrol] of patrols.entries()){
    const [x,z]=patrolPosition(patrol.points,patrol.start);
    const [tx,tz]=patrolPosition(patrol.points,patrol.start+patrol.direction*.18);
    const modelId=(i%5) as NpcModel;
    const cloth=[0x8d492e,0x498c82,0x805242,0x616d40,0x565e75][modelId];
    const walker=buildNpc(survivors,height,x,z,modelId,Math.atan2(tx-x,tz-z),cloth,.90+(i%7)*.015,patrol,greetings);
    villagers.push(walker);
    const id=tribalQuestIds[1-i];
    if(id){
      const resident=tribalQuests[id].npc;
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112;
      const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='#160f08e8';ctx.fillRect(4,4,504,104);ctx.strokeStyle='#c39855';ctx.lineWidth=4;ctx.strokeRect(4,4,504,104);
      ctx.textAlign='center';ctx.fillStyle='#ffe2ab';ctx.font='bold 44px Georgia';ctx.fillText(resident.name,256,47);
      ctx.font='25px Georgia';ctx.fillText(resident.role,256,84);
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
      const label=new T.Sprite(new T.SpriteMaterial({map,depthWrite:false}));label.scale.set(3.35,.74,1);
      label.position.copy(walker.position);label.position.y+=2.15;survivors.add(label);
      questWalkers.push({resident,walker,label});
    }
  }
  const templeRegistered=new Set<T.Mesh>();
  return {walls,mark,grainMap,
    questResidents(){return stage===storyCompleteStage?questWalkers.map(({resident,walker})=>({...resident,x:walker.position.x,z:walker.position.z})):[];},
    setStage(n:number){stage=n;mark.visible=n>=0&&n<storyCompleteStage;
      const complete=n===storyCompleteStage;
      lid.position.z=complete?3.2:0;cellarOpening.visible=complete;
      survivors.visible=complete;peasant.setVisible(complete);vendors.visible=complete;},
    update(t:number,px:number,pz:number,dt:number,camera:T.Vector3){
      district.visible=Math.hypot(px-village.x,pz-village.z)<villageRadius+32||Math.hypot(px-belfry.x,pz-belfry.z)<115||Math.hypot(px-graveyard.x,pz-graveyard.z)<90;
      if(!district.visible)return;
      homes.update(t,stage===storyCompleteStage&&Math.hypot(px-94,pz+85)<90,px,pz,camera);
      if(temple.occlusionRoot.children.length){
        const meshes:T.Mesh[]=[];temple.occlusionRoot.traverse(o=>{if(o instanceof T.Mesh&&!templeRegistered.has(o)){meshes.push(o);templeRegistered.add(o);}});
        for(const mesh of meshes)occlusion.add([mesh]);
      }
      occlusion.update(camera,new T.Vector3(px,height(px,pz),pz),dt);
      peasant.update(dt,px,pz);
      for(const npc of villagers)npc.update(dt,px,pz);
      for(const {walker,label} of questWalkers){
        label.position.copy(walker.position);label.position.y+=2.15;
        label.visible=Math.hypot(px-walker.position.x,pz-walker.position.z)<28;
      }
      const site=storySites[stage];
      if(site){
        mark.position.set(site.x,height(site.x,site.z)+[2.1,2.05,1.9,1.18][stage]+.12*Math.sin(t*3),site.z);
        mark.rotation.y=t*1.6;
      }
    },dispose(){models.dispose();for(const {label} of questWalkers){label.material.map?.dispose();label.material.dispose();}for(const npc of villagers)npc.dispose();peasant.dispose();homes.dispose();temple.dispose();cemetery.dispose();for(const sign of shopSigns){sign.geometry.dispose();const m=sign.material as T.MeshStandardMaterial;m.map?.dispose();m.dispose();}stonePhoto.dispose();solidStone.dispose();grainMap.dispose();ravenwoodSign.dispose();}};
}
