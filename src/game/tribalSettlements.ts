import * as T from 'three';
import {createSettlementModels,type Placement} from './settlementModels';
import type {SettlementAsset} from './settlementAssets';
import {tribalLayouts} from './tribalLayout';
import {createTribalHouseLoader} from './tribalHouseLoader';
import {stakeSurface,timberIds,wildVariant,type WildSurfaceId,type WildSurfaces} from './wildMaterials';

// Imported houses with independently batched palisades, gates and props.
export function buildTribalSettlements(root:T.Group,height:(x:number,z:number)=>number,shade:(x:number,z:number,r:number)=>void,occlusion:(meshes:T.Mesh[])=>void=()=>{},surfaces?:WildSurfaces){
  const box=new T.BoxGeometry(), log=new T.CylinderGeometry(.5,.53,1,7), cone=new T.ConeGeometry(.5,1,7), stone=new T.DodecahedronGeometry(.5);
  // UV metres are approximated per repeated structural piece instead of
  // squeezing one image over a complete 30-metre fence segment.
  function uvScale(g:T.BufferGeometry,u:number,v:number){
    const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*u,uv.getY(i)*v);
    return g;
  }
  function beamUV(axis:'x'|'z'){
    const geo=new T.BoxGeometry(),p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv;
    for(let i=0;i<uv.count;i++){
      const along=axis==='x'?p.getX(i):p.getZ(i),across=Math.abs(n.getY(i))>.5?(axis==='x'?p.getZ(i):p.getX(i)):p.getY(i);
      uv.setXY(i,(across+.5)*.37,(along+.5)*2.45);
    }
    return geo;
  }
  const geos={box,log,cone,stone,stake:uvScale(log.clone(),1.45,3.1),cap:uvScale(cone.clone(),1.45,.62),
    railX:beamUV('x'),railZ:beamUV('z'),base:uvScale(box.clone(),1.24,.49)};
  const mat=new T.MeshStandardMaterial({roughness:.96});
  const light=new T.MeshBasicMaterial();
  const obj=new T.Object3D();
  const loader=createTribalHouseLoader(),props=createSettlementModels();
  const groups:T.Group[]=[];
  const loadHouses:(()=>void)[]=[];
  let disposed=false;
  const flames:T.Mesh[]=[];
  for(const layout of tribalLayouts){
    const {v,houses,fences,towers,fire,gap}=layout;
    const goblin=v.id==='goblin',group=new T.Group();groups.push(group);root.add(group);
    const timber=goblin?0x66503c:0x49332b,beam=goblin?0x3c382b:0x302725,roof=goblin?0x657044:0x633f31;
    const batches=new Map<string,{geo:T.BufferGeometry;glow:boolean;surface?:WildSurfaceId;items:{matrix:T.Matrix4;color:T.Color}[]}>();
    function part(shape:keyof typeof geos,color:number,x:number,y:number,z:number,w:number,h:number,d:number,spin=0,tilt=0,glow=false,surface?:WildSurfaceId){
      obj.position.set(x,height(x,z)+y,z);obj.rotation.set(0,spin,tilt,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
      const key=shape+glow+':'+(surface??'plain');
      if(!batches.has(key))batches.set(key,{geo:geos[shape],glow,surface,items:[]});
      const tint=new T.Color(color);if(surface&&surfaces)tint.lerp(new T.Color(0xffffff),.78);
      batches.get(key)!.items.push({matrix:obj.matrix.clone(),color:tint});
    }
    function banner(x:number,z:number,y:number,spin:number){
      part('box',beam,x,y+.55,z,.10,1.65,.12,spin);
      part('box',v.color,x,y-.1,z,.9,1.35,.055,spin);
      const ox=Math.sin(spin)*.04,oz=Math.cos(spin)*.04;
      for(const s of [-1,1])part('box',goblin?0x273b25:0x351e1e,x+ox,y+.08+s*.16,z+oz,.51,.08,.075,spin,s*.65);
    }
    const pendingHouses:{h:typeof houses[number],fallback:T.Group}[]=[];
    function flush(parent:T.Group){
      for(const {geo,glow,surface,items} of batches.values()){
        const mesh=new T.InstancedMesh(geo,glow?light:surface&&surfaces?surfaces.material(surface):mat,items.length);
        items.forEach((item,i)=>{mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,item.color);});
        mesh.castShadow=!glow;mesh.receiveShadow=!glow;mesh.computeBoundingSphere();parent.add(mesh);
      }
      batches.clear();
    }
    for(const h of houses){
      const {x,z,w,d,front}=h,y=Math.min(h.height*.56,goblin?2.45:3.9);
      const frontZ=z+front*(d/2+.055);
      part('box',goblin?0x514839:0x68655b,x,.19,z,w+.14,.38,d+.14);
      part('box',timber,x,y/2+.16,z,w,y,d);
      // Individual planks and framing, with wide structural beams.
      for(let j=0;j<Math.ceil(w/.44);j++){
        const px=x-w/2+.22+j*.44;if(px>x+w/2-.05)continue;
        for(const s of [-1,1])part('box',j%3===0?beam:timber,px,y/2+.17,z+s*d/2,.055,y,.08);
      }
      for(const s of [-1,1])for(const q of [-1,1])
        part('log',beam,x+s*w/2,y/2+.19,z+q*d/2,.29,y+.4,.29);
      for(const s of [-1,1]){
        part('box',beam,x,y+.06,z+s*d/2,w+.3,.23,.26);
        part('box',beam,x+s*w/2,y+.06,z,.26,.23,d+.25);
      }
      // A dark recessed-looking doorway, framed lintel and warm shutters.
      const doorW=goblin?1.12:1.55,doorH=goblin?1.78:2.27;
      part('box',0x201c1a,x,doorH/2+.19,frontZ,doorW,doorH,.07);
      for(const s of [-1,1]){
        part('box',beam,x+s*(doorW/2+.06),doorH/2+.19,frontZ,.16,doorH+.12,.19);
        part('box',0x25231d,x+s*w*.31,y*.63,frontZ,.67,.67,.09);
        part('box',0xc18a44,x+s*w*.31,y*.63,frontZ+front*.055,.39,.39,.027,0,0,true);
        part('box',beam,x+s*w*.31,y*.63,frontZ+front*.08,.05,.69,.10);
      }
      part('box',beam,x,doorH+.25,frontZ,doorW+.3,.17,.22);
      part('box',0x76604a,x,.12,frontZ+front*.26,doorW+.38,.24,.62);
      if(goblin){
        part('cone',roof,x,y+.98,z,w+1.23,1.85,d+1.23,.12);
        part('cone',0x464e31,x,y+1.65,z,w*.55,1.05,d*.55,.12);
        part('log',beam,x,y+2.18,z,.14,.56,.14);
      }else{
        const run=w/2+.5,rise=h.chief?2.45:1.72,ang=Math.atan2(rise,run);
        for(const s of [-1,1]){
          part('box',roof,x+s*run/2,y+rise/2+.24,z,Math.hypot(run,rise),.22,d+1.12,0,-s*ang);
          for(let k=0;k<Math.ceil(d/.65);k++){
            const zz=z-d/2-.35+k*.65;
            part('box',k%2?0x50342b:0x765040,x+s*run/2,y+rise/2+.36,zz,Math.hypot(run,rise)+.04,.10,.10,0,-s*ang);
          }
          // Fill triangular gable ends with horizontal timber courses.
          for(let k=0;k<Math.ceil(rise/.27);k++){
            const a=k*.27,ww=w*(1-a/rise);
            if(ww>0)part('box',timber,x,y+a+.21,z+s*d/2,ww,.28,.18);
          }
        }
        part('box',beam,x,y+rise+.29,z,.25,.23,d+1.28);
        if(h.chief)banner(x,z+front*(d/2+.23),y+.65,front>0?0:Math.PI);
      }
      shade(x,z,Math.max(w,d)*.7);
      const fallback=new T.Group();fallback.name='House loading placeholder';group.add(fallback);flush(fallback);
      pendingHouses.push({h,fallback});
    }
    // Lazy loading: no house assets compete with the player's starting area.
    // Replace each placeholder only after its complete textured GLTF is ready.
    let started=false;
    loadHouses.push(()=>{
      if(started||disposed)return;started=true;
      for(const {h,fallback} of pendingHouses){
        void loader.mount(h,height(h.x,h.z)).then(({root:house,meshes})=>{
          if(disposed)return;
          group.add(house);house.updateWorldMatrix(true,true);occlusion(meshes);
          fallback.removeFromParent();
          fallback.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();});
        }).catch(e=>{if(!disposed)console.warn('Keeping tribal house placeholder',h.model,e);});
      }
    });
    // Palisades: rough bark remains on some goblin stakes, while orc poles
    // are predominantly hewn timber. The sharpened cap is exposed wood.
    const fenceFallback=new T.Group();group.add(fenceFallback);
    const fenceModels=new Map<SettlementAsset,Placement[]>();
    for(const f of fences){
      const dx=f.x2-f.x1,dz=f.z2-f.z1,len=Math.hypot(dx,dz),n=Math.ceil(len/.60);
      const count=Math.ceil(len/(goblin?3.5:4.4)),yaw=Math.atan2(-dz,dx);
      for(let j=0;j<count;j++){
        const t=(j+.5)/count,x=f.x1+dx*t,z=f.z1+dz*t;
        const id: SettlementAsset=j%7===0?'palisade3':goblin?(j%2?'palisade1':'palisade2'):(j%2?'palisade4':'palisade2');
        const list=fenceModels.get(id)??[];list.push({x,y:height(x,z),z,w:len/count+.10,h:goblin?2.9:3.7,d:id==='palisade3'?1.0:.63,yaw});fenceModels.set(id,list);
      }
      const theta=Math.atan2(dx,dz);
      for(let i=0;i<=n;i++){
        const x=f.x1+dx*i/n,z=f.z1+dz*i/n,h=(goblin?2.5:3.3)+.16*Math.sin(i*2.7+f.x1);
        const wood=stakeSurface(goblin,x,z,i),tip=wood.startsWith('timber')?wood:timberIds[wildVariant(x,z,i)];
        part('stake',i%3===0?beam:timber,x,h/2,z,.63,h,.63,0,0,false,wood);
        part('cap',beam,x,h+.27,z,.63,.54,.63,0,0,false,tip);
      }
      // A low rough stone footing is confined to the existing fence footprint;
      // gates remain completely open and walkable.
      const stones=Math.ceil(len/1.26);
      for(let j=0;j<stones;j++){
        const t=(j+.5)/stones,x=f.x1+dx*t,z=f.z1+dz*t;
        const h=goblin?.25+.045*Math.sin(j*2.3):.40+.035*Math.sin(j*2.3);
        const surface=wildVariant(x,z,j)===0?'stone-moss':'stone-rubble';
        part('base',goblin?0x837c68:0x74736d,x,h/2,z,.68,h,len/stones+.025,theta,0,false,surface);
      }
      // Short overlapping individual rails avoid the long stretched texture.
      const rails=Math.ceil(len/2.5);
      for(const y of [.72,goblin?1.9:2.45])for(let j=0;j<rails;j++){
        const t=(j+.5)/rails,x=f.x1+dx*t,z=f.z1+dz*t;
        part('railZ',beam,x,y,z,.28,.24,len/rails+.035,theta,0,false,timberIds[wildVariant(x,z,j)]);
      }
    }
    flush(fenceFallback);
    const importedFence=new T.Group();group.add(importedFence);
    void Promise.all([...fenceModels].map(([id,items])=>props.batch(id,importedFence,items))).then(result=>{
      if(disposed)return;if(result.every(Boolean))fenceFallback.visible=false;else importedFence.visible=false;
    });
    for(const s of [-1,1])for(const axis of [0,1]){
      const x=v.x+(axis?s*v.halfWidth:0),z=v.z+(axis?0:s*v.halfDepth);
      const spin=axis?Math.PI/2:0,top=goblin?3.5:4.7;
      for(const j of [-1,1]){
        const fx=x+(axis?0:j*gap),fz=z+(axis?j*gap:0),wood=timberIds[wildVariant(fx,fz,j)];
        part('stake',beam,fx,top/2,fz,.9,top,.9,0,0,false,wood);
        part('cap',beam,fx,top+.35,fz,.9,.7,.9,0,0,false,wood);
      }
      const width=gap*2+.65,segments=Math.ceil(width/2.45);
      for(let q=0;q<segments;q++){const local=(q+.5)*width/segments-width/2;part('railX',timber,x+Math.cos(spin)*local,top-.12,z-Math.sin(spin)*local,width/segments+.02,.32,.6,spin,0,false,timberIds[q%3]);}
      banner(x,z,top+.1,spin);
    }
    for(const t of towers){
      for(const a of [-1,1])for(const b of [-1,1])part('stake',beam,t.x+a*1.35,2.4,t.z+b*1.35,.4,4.8,.4,0,0,false,timberIds[wildVariant(t.x+a,t.z+b)]);
      part('railX',timber,t.x,4.1,t.z,3.8,.35,3.8,0,0,false,'timber-grey');
      for(const s of [-1,1]){
        part('railX',beam,t.x,4.75,t.z+s*1.8,3.8,1.15,.22,0,0,false,'timber-split');
        part('railZ',beam,t.x+s*1.8,4.75,t.z,.22,1.15,3.8,0,0,false,'timber-oak');
      }
      part('cone',roof,t.x,6.1,t.z,5.1,1.7,5.1,Math.PI/4);
    }
    flush(group);
    const fireFallback=new T.Group();group.add(fireFallback);
    for(let i=0;i<13;i++){
      const a=i*Math.PI*2/13;
      part('stone',0x786f60,fire.x+Math.cos(a)*fire.radius,.18,fire.z+Math.sin(a)*fire.radius,.48,.43,.48,a,0,false,'stone-granite');
    }
    for(let i=0;i<5;i++)part('log',0x4a2d23,fire.x,.17,fire.z,.22,fire.radius*1.4,.22,i*1.3,1.57);
    flush(fireFallback);
    void props.batch('fire',group,[{x:fire.x,y:height(fire.x,fire.z),z:fire.z,w:fire.radius*2.35,h:.58,d:fire.radius*2.35}],fireFallback);
    const flame=new T.Mesh(cone,new T.MeshBasicMaterial({color:0xff9a32,transparent:true,opacity:.9}));
    flame.position.set(fire.x,height(fire.x,fire.z)+.68,fire.z);flame.scale.set(.9,1.4,.9);group.add(flame);flames.push(flame);
    flush(group);
    group.visible=false;
  }
  return {walls:tribalLayouts.flatMap(l=>l.walls),fires:tribalLayouts.map(l=>l.fire),
    update(t:number,x:number,z:number,extra:number){groups.forEach((g,i)=>{
      const v=tribalLayouts[i].v,dist=Math.hypot(x-v.x,z-v.z);
      if(dist<v.clearing+155+extra)loadHouses[i]();
      g.visible=dist<v.clearing+75+extra;
      flames[i].scale.set(.9+.12*Math.sin(t*8),1.4+.22*Math.sin(t*11+i),.9);
    });},
    dispose(){disposed=true;props.dispose();loader.dispose();groups.forEach(g=>g.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();}));flames.forEach(f=>f.material instanceof T.Material&&f.material.dispose());Object.values(geos).forEach(g=>g.dispose());mat.dispose();light.dispose();}
  };
}
