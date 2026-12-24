import * as T from 'three';
import {tribalLayouts} from './tribalLayout';
import {createTribalHouseLoader} from './tribalHouseLoader';

// Imported houses with independently batched palisades, gates and props.
export function buildTribalSettlements(root:T.Group,height:(x:number,z:number)=>number,shade:(x:number,z:number,r:number)=>void,occlusion:(meshes:T.Mesh[])=>void=()=>{}){
  const box=new T.BoxGeometry(), log=new T.CylinderGeometry(.5,.53,1,7), cone=new T.ConeGeometry(.5,1,7), stone=new T.DodecahedronGeometry(.5);
  const geos={box,log,cone,stone};
  const mat=new T.MeshStandardMaterial({roughness:.96});
  const light=new T.MeshBasicMaterial();
  const obj=new T.Object3D();
  const loader=createTribalHouseLoader();
  const groups:T.Group[]=[];
  const loadHouses:(()=>void)[]=[];
  let disposed=false;
  const flames:T.Mesh[]=[];
  for(const layout of tribalLayouts){
    const {v,houses,fences,towers,fire,gap}=layout;
    const goblin=v.id==='goblin',group=new T.Group();groups.push(group);root.add(group);
    const timber=goblin?0x66503c:0x49332b,beam=goblin?0x3c382b:0x302725,roof=goblin?0x657044:0x633f31;
    const batches=new Map<string,{geo:T.BufferGeometry;glow:boolean;items:{matrix:T.Matrix4;color:T.Color}[]}>();
    function part(shape:keyof typeof geos,color:number,x:number,y:number,z:number,w:number,h:number,d:number,spin=0,tilt=0,glow=false){
      obj.position.set(x,height(x,z)+y,z);obj.rotation.set(0,spin,tilt,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix();
      const key=shape+glow;
      if(!batches.has(key))batches.set(key,{geo:geos[shape],glow,items:[]});
      batches.get(key)!.items.push({matrix:obj.matrix.clone(),color:new T.Color(color)});
    }
    function banner(x:number,z:number,y:number,spin:number){
      part('box',beam,x,y+.55,z,.10,1.65,.12,spin);
      part('box',v.color,x,y-.1,z,.9,1.35,.055,spin);
      const ox=Math.sin(spin)*.04,oz=Math.cos(spin)*.04;
      for(const s of [-1,1])part('box',goblin?0x273b25:0x351e1e,x+ox,y+.08+s*.16,z+oz,.51,.08,.075,spin,s*.65);
    }
    const pendingHouses:{h:typeof houses[number],fallback:T.Group}[]=[];
    function flush(parent:T.Group){
      for(const {geo,glow,items} of batches.values()){
        const mesh=new T.InstancedMesh(geo,glow?light:mat,items.length);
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
    // Palisade: individually varied stakes and pointed caps, four open gates.
    for(const f of fences){
      const dx=f.x2-f.x1,dz=f.z2-f.z1,len=Math.hypot(dx,dz),n=Math.ceil(len/.60);
      for(let i=0;i<=n;i++){
        const x=f.x1+dx*i/n,z=f.z1+dz*i/n,h=(goblin?2.5:3.3)+.16*Math.sin(i*2.7+f.x1);
        part('log',i%3===0?beam:timber,x,h/2,z,.63,h,.63);
        part('cone',beam,x,h+.27,z,.63,.54,.63);
      }
      const theta=Math.atan2(dx,dz);
      for(const y of [.72,goblin?1.9:2.45])part('box',beam,(f.x1+f.x2)/2,y,(f.z1+f.z2)/2,.28,.24,len,theta);
    }
    for(const s of [-1,1])for(const axis of [0,1]){
      const x=v.x+(axis?s*v.halfWidth:0),z=v.z+(axis?0:s*v.halfDepth);
      const spin=axis?Math.PI/2:0,top=goblin?3.5:4.7;
      for(const j of [-1,1]){
        part('log',beam,x+(axis?0:j*gap),top/2,z+(axis?j*gap:0),.9,top,.9);
        part('cone',beam,x+(axis?0:j*gap),top+.35,z+(axis?j*gap:0),.9,.7,.9);
      }
      part('box',timber,x,top-.12,z,gap*2+.65,.32,.6,spin);
      banner(x,z,top+.1,spin);
    }
    for(const t of towers){
      for(const a of [-1,1])for(const b of [-1,1])part('log',beam,t.x+a*1.35,2.4,t.z+b*1.35,.4,4.8,.4);
      part('box',timber,t.x,4.1,t.z,3.8,.35,3.8);
      for(const s of [-1,1]){
        part('box',beam,t.x,4.75,t.z+s*1.8,3.8,1.15,.22);
        part('box',beam,t.x+s*1.8,4.75,t.z,.22,1.15,3.8);
      }
      part('cone',roof,t.x,6.1,t.z,5.1,1.7,5.1,Math.PI/4);
    }
    for(let i=0;i<13;i++){
      const a=i*Math.PI*2/13;
      part('stone',0x786f60,fire.x+Math.cos(a)*fire.radius,.18,fire.z+Math.sin(a)*fire.radius,.48,.43,.48,a);
    }
    for(let i=0;i<5;i++)part('log',0x4a2d23,fire.x,.17,fire.z,.22,fire.radius*1.4,.22,i*1.3,1.57);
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
    dispose(){disposed=true;loader.dispose();groups.forEach(g=>g.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose();}));flames.forEach(f=>f.material instanceof T.Material&&f.material.dispose());Object.values(geos).forEach(g=>g.dispose());mat.dispose();light.dispose();}
  };
}
