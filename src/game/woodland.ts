import * as T from 'three';
import {createSettlementModels} from './settlementModels';
import {prepareTreeGeometry,splitTreeGeometry} from './importedTrees';
import {barkIds,type WildSurfaces} from './wildMaterials';
import {camp,trails,village,villageRadius,belfry,templeClearingRadius,terrainSize,graveyard,tribalVillages} from './camp';
import {ravenwoodRelief,gradeVillageRoads} from './ravenwoodTerrain';
export {templeHill} from './ravenwoodTerrain';

const tau=Math.PI*2;
const v=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const radial=(a:number,r:number,y:number)=>v(Math.cos(a)*r,y,Math.sin(a)*r);

export function forestTerrain(){
  const size=terrainSize,n=800,step=size/n,tile=40;
  const heights=new Float32Array((n+1)*(n+1));
  const clearings=[camp,...trails,village,belfry,graveyard,...tribalVillages].map(c=>({
    x:c.x,z:c.z,r:'clearing' in c?c.clearing:c===village?villageRadius+2:c===belfry?templeClearingRadius:c===camp?8:9
  }));
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=i*step-size/2,z=j*step-size/2;
    let fade=1;
    for(const c of clearings){
      const dx=x-c.x,dz=z-c.z;if(Math.abs(dx)>c.r+7||Math.abs(dz)>c.r+7)continue;
      fade=Math.min(fade,T.MathUtils.smoothstep(Math.hypot(dx,dz),c.r,c.r+7));
    }
    heights[j*(n+1)+i]=fade*(1.12*Math.sin(.165*x+.06*z)*Math.cos(.153*z)
      +.56*Math.cos(.215*z-.14*x)+.24*Math.sin(.31*x+.32*z))+ravenwoodRelief(x,z);
  }
  gradeVillageRoads(heights,n,size);
  // Retain original ground sampling resolution while rendering only nearby tiles.
  const geometries:T.BufferGeometry[]=[];
  const h=(i:number,j:number)=>heights[Math.max(0,Math.min(n,j))*(n+1)+Math.max(0,Math.min(n,i))];
  for(let j=0;j<n;j+=tile)for(let i=0;i<n;i+=tile){
    const geometry=new T.PlaneGeometry(tile*step,tile*step,tile,tile).rotateX(-Math.PI/2);
    const pos=geometry.attributes.position,uv=geometry.attributes.uv,normal=geometry.attributes.normal;
    for(let b=0;b<=tile;b++)for(let a=0;a<=tile;a++){
      const u=i+a,w=j+b,k=b*(tile+1)+a;
      pos.setXYZ(k,u*step-size/2,h(u,w),w*step-size/2);
      uv.setXY(k,u/n,1-w/n);
      const dx=(h(u+1,w)-h(u-1,w))/(2*step),dz=(h(u,w+1)-h(u,w-1))/(2*step),len=Math.hypot(dx,1,dz);
      normal.setXYZ(k,-dx/len,1/len,-dz/len);
    }
    geometry.computeBoundingSphere();geometries.push(geometry);
  }
  // Interpolate on the same triangle that Three.js draws, including across slopes.
  function height(x:number,z:number){
    const u=T.MathUtils.clamp((x/size+.5)*n,0,n),w=T.MathUtils.clamp((z/size+.5)*n,0,n);
    const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(w)),k=j*(n+1)+i;
    const a=u-i,b=w-j;
    return a+b<=1?heights[k]*(1-a-b)+heights[k+1]*a+heights[k+n+1]*b:
      heights[k+n+2]*(a+b-1)+heights[k+1]*(1-b)+heights[k+n+1]*(1-a);
  }
  function grade(x:number,z:number){
    const u=T.MathUtils.clamp((x/size+.5)*n,0,n),w=T.MathUtils.clamp((z/size+.5)*n,0,n);
    const i=Math.min(n-1,Math.floor(u)),j=Math.min(n-1,Math.floor(w)),k=j*(n+1)+i;
    const a=u-i,b=w-j;
    const dx=a+b<=1?heights[k+1]-heights[k]:heights[k+n+2]-heights[k+n+1];
    const dz=a+b<=1?heights[k+n+1]-heights[k]:heights[k+n+2]-heights[k+1];
    return Math.hypot(dx,dz)/step;
  }
  return {geometries,height,grade,dispose(){for(const geometry of geometries)geometry.dispose();}};
}

function paint(size:number){
  const c=document.createElement('canvas');c.width=c.height=size;
  return c.getContext('2d')!;
}

// Ridged bark, pigment streaks and knots. Both textures wrap around the growing stem.
function barkMaps(rand:()=>number){
  const n=512,c=paint(n),b=paint(n),pixels=c.createImageData(n,n),relief=b.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),u=x*tau/n,t=y*tau/n;
    const a=u+.027*Math.sin(t*2+u*5)+.011*Math.sin(t*5+u*12)+.007*Math.cos(t*9-u*7);
    const groove=Math.pow(.5+.5*Math.cos(a*23+1.6*Math.sin(a*7+t)),6);
    const chips=Math.sin(9*a+3*t)*Math.cos(16*a-5*t)+.55*Math.cos(a*35+t*11);
    const light=104-49*groove+17*chips+9*Math.sin(a*12)+9*Math.cos(52*a+t)+8*Math.sin(91*a-t*3)+rand()*28;
    const moss=Math.max(0,Math.sin(u*4-t)+Math.sin(a*13+t*3)-1.12);
    pixels.data.set([light*.84,light*.66+moss*42,light*.5,255],i);
    relief.data.set([light,light,light,255],i);
  }
  c.putImageData(pixels,0,0);b.putImageData(relief,0,0);
  for(let i=0;i<12;i++){
    const x=25+rand()*452,y=32+rand()*448,w=3+rand()*6;
    for(let k=4;k>0;k--){
      c.beginPath();c.ellipse(x,y,w*k*.4,w*k*.88,.12,0,tau);
      c.strokeStyle=k%2?'#1a120fb0':'#edc69855';c.lineWidth=1.6;c.stroke();
    }
  }
  const map=new T.CanvasTexture(c.canvas),bumpMap=new T.CanvasTexture(b.canvas);
  map.colorSpace=T.SRGBColorSpace;
  for(const tex of [map,bumpMap]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;}
  return {map,bumpMap};
}

// A branch spray on a transparent card. Back leaves are cooler and darker.
function leafMap(rand:()=>number){
  const c=paint(512);
  c.lineCap='round';
  function twig(x:number,y:number,a:number,length:number,depth:number){
    const dx=Math.cos(a)*length,dy=Math.sin(a)*length;
    c.lineWidth=depth*1.65+.9;c.strokeStyle=depth>1?'#574338':'#5b5937';
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.38-5,y+dy*.57,x+dx,y+dy);c.stroke();
    if(depth>0){
      for(let j=0;j<5;j++){
        const f=.24+j*.18;
        twig(x+dx*f,y+dy*f,a+(j===4?0:(j%2?1:-1)*(.51+rand()*.65)),
          length*(.45+rand()*.18),depth-1);
      }
    }else{
      for(let i=0;i<6;i++){
        const f=rand(),r=9+rand()*14;
        c.save();c.translate(x+dx*f,y+dy*f);c.rotate(a+(i%2?1:-1)*rand()*1.8);
        c.fillStyle=['#235146','#356752','#427953','#6a9154','#94ab5d'][Math.floor(rand()*5)];
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(r*.38,-r*.55,r,0);
        c.quadraticCurveTo(r*.5,r*.37,0,0);c.fill();
        c.strokeStyle='#ced88475';c.lineWidth=.9;c.beginPath();c.moveTo(0,0);c.lineTo(r*.82,0);c.stroke();c.restore();
      }
    }
  }
  for(const a of [-.72,.66,-.16,.19])twig(256,510,a-Math.PI/2,Math.abs(a)>.6?122:172,3);
  const tex=new T.CanvasTexture(c.canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}

function geometry(){
  const xyz:number[]=[],uv:number[]=[],indices:number[]=[];
  function vertex(p:T.Vector3,u:number,w:number){
    xyz.push(p.x,p.y,p.z);uv.push(u,w);
  }
  function finish(){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();return geo;
  }
  return {vertex,indices,finish,count:()=>xyz.length/3};
}

export const TREE_BARK_UV_REPEAT=3;
function silhouette(rand:()=>number,kind:number){
  const wood=geometry(),leaf=geometry();
  // Parallel transport along each irregular spine keeps the grain continuous at bends.
  function stem(points:T.Vector3[],radii:number[],sides:number){
    let axis=v(1,0,0),distance=0;
    const offset=rand(),start=wood.count();
    for(let i=0;i<points.length;i++){
      const tangent=points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize();
      if(i===0&&Math.abs(tangent.x)>.9)axis=v(0,0,1);
      axis.addScaledVector(tangent,-axis.dot(tangent)).normalize();
      const binormal=tangent.clone().cross(axis);
      if(i)distance+=points[i].distanceTo(points[i-1]);
      for(let j=0;j<=sides;j++){
        const a=tau*j/sides+.062*i;
        const radius=radii[i]*(1+.12*Math.sin(a*5+i*.32)+.067*Math.cos(a*3));
        const p=points[i].clone().addScaledVector(axis,radius*Math.cos(a)).addScaledVector(binormal,radius*Math.sin(a));
        // Three times as many repetitions: bark details are one third the previous size.
        // UVs belong to trees only; the shared palisade material is unchanged.
        wood.vertex(p,j/sides*TREE_BARK_UV_REPEAT+offset,distance/(sides>8?2.45:1.15)*TREE_BARK_UV_REPEAT);
        if(i&&j){
          const k=start+i*(sides+1)+j;
          wood.indices.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
        }
      }
    }
  }
  function spray(base:T.Vector3,a:number,width:number,length:number,slope:number){
    const side=radial(a+Math.PI/2,width*.5,0);
    const top=base.clone().add(radial(a,length*Math.cos(slope),length*Math.sin(slope)));
    const i=leaf.count();
    leaf.vertex(base.clone().sub(side),0,0);leaf.vertex(base.clone().add(side),1,0);
    leaf.vertex(top.clone().add(side),1,1);leaf.vertex(top.clone().sub(side),0,1);
    leaf.indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  const spine=[-.45,.08,.54,1.42,2.38,3.55,4.7,5.8,6.75,7.65,8.35].map((h,i)=>
    v((i<2?0:.32*Math.sin(i*.88+kind)+h*.07*(kind-1)),h,i<2?0:.28*Math.sin(i*.96)));
  stem(spine,[.97,.83,.62,.48,.44,.38,.32,.26,.18,.11,.025],12);
  for(let j=0;j<6;j++){
    const a=j*tau/6+rand()*.31;
    stem([v(0,1.13,0),radial(a,.57,.34),radial(a+.12,1,.08),radial(a-.14,1.65,-.42)],[.32,.29,.16,.03],5);
  }
  for(let j=0;j<8;j++){
    const a=2.4*j+rand()*.37,k=4+Math.floor(j*.62),p=spine[k];
    const spread=(1.04+rand()*.51)*(kind===1?.83:1);
    const elbow=p.clone().add(radial(a,spread,.58+rand()*.69));
    const fork=elbow.clone().add(radial(a+.26,.63,.24));
    const end=fork.clone().add(radial(a-.29,.46,1.12));
    stem([p,elbow,fork,end],[.224,.139,.092,.02],6);
    const tip=elbow.clone().add(radial(a-1.08,1.33,.68));
    stem([elbow,tip.clone().lerp(elbow,.48).add(v(0,.22,0)),tip],[.11,.062,.015],4);
    spray(elbow,a-1.08,2.5,2.13,.53);
    spray(tip,a-.47,1.63,1.42,.88);
    spray(fork,a+.25,3.55,2.82,.82);
    spray(fork,a-.6,3.24,2.84,1.37);
    if(j>2)spray(end,a+1.6,3.05,2.35,.51);
  }
  for(let i=0;i<5;i++)spray(spine[8],i*tau/5,3.55,3.32,.88);
  return {wood:wood.finish(),leaves:leaf.finish()};
}

export function woodland(root:T.Group,surfaces:WildSurfaces){
  const imported=createSettlementModels();
  const importedGeometries=new Set<T.BufferGeometry>();
  let disposed=false;let changedModels=false;
  let seed=9387;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const bark=barkMaps(rand),canopy=leafMap(rand);
  surfaces.fallbackBark(bark.map.image);
  const trunks=barkIds.map(id=>surfaces.material(id));
  const foliage=new T.MeshLambertMaterial({map:canopy,color:0xd9e6c6,alphaTest:.41,side:T.DoubleSide});
  const time={value:0};
  foliage.onBeforeCompile=shader=>{
    shader.uniforms.windTime=time;
    shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.xz+=vec2(.085,.044)*uv.y*uv.y*sin(windTime*1.37+position.y*1.4+instanceMatrix[3].x);
    `);
  };
  const variants=Array.from({length:5},(_,k)=>silhouette(rand,k%3));
  type Tree={x:number,z:number,m:T.Matrix4,tint:T.Color,wood:number,leaf:number};
  const groups=Array.from({length:7},()=>[] as Tree[]);
  function add(x:number,y:number,z:number,h:number,size=1){
    const choice=rand(),kind=choice<.12?3:choice<.21?4+Math.min(2,Math.floor((choice-.12)/.09*3)):Math.min(2,Math.floor((choice-.21)/.79*3));
    const m=new T.Matrix4().makeRotationY(rand()*tau);
    const r=(.83+rand()*.32)*size;
    m.scale(v(r,h/8.35,r));m.setPosition(x,y,z);
    const tint=new T.Color([0xa3ceaf,0xe6e1ab,0x81b3aa,0xb6d587,0x88aa80][Math.floor(rand()*5)]);
    groups[kind].push({x,z,m,tint,wood:1,leaf:1});
  }
  // Faded objects only test against opaque geometry. A shared depth prepass
  // would erase a second crown whenever two wind-animated branches cross.
  function veil(shape:T.BufferGeometry,source:T.MeshLambertMaterial|T.MeshStandardMaterial,capacity:number){
    const geo=shape.clone();
    const fade=new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('veil',fade);
    const mat=source.clone();
    mat.transparent=true;mat.depthWrite=false;mat.forceSinglePass=true;
    mat.onBeforeCompile=(shader,renderer)=>{
      source.onBeforeCompile(shader,renderer);
      shader.vertexShader='attribute float veil; varying float vVeil;\n'+shader.vertexShader.replace(
        '#include <project_vertex>','vVeil=veil;\n#include <project_vertex>');
      // Alpha-test the leaf texture before fading, otherwise leaves pop out at the cutoff.
      shader.fragmentShader='varying float vVeil;\n'+shader.fragmentShader.replace(
        '#include <opaque_fragment>',`
          #include <opaque_fragment>
          float visibility = vVeil * smoothstep(3.2, 6.4, 1.0/gl_FragCoord.w);
          // A crown is built from several overlapping cards.
          gl_FragColor.a *= ${source===foliage?'1.0-pow(max(0.,1.-visibility),.34)':'visibility'};
        `);
    };
    const color=new T.InstancedMesh(geo,mat,capacity);
    color.instanceMatrix.setUsage(T.DynamicDrawUsage);
    color.renderOrder=source===foliage?51:50;
    color.frustumCulled=false;
    color.count=0;root.add(color);
    return {
      remove(){color.removeFromParent();color.geometry.dispose();mat.dispose();color.dispose();},
      start(){color.count=0;},
      add(item:Tree,alpha:number){
        color.setMatrixAt(color.count,item.m);
        if(source===foliage)color.setColorAt(color.count,item.tint);
        fade.setX(color.count++,alpha);
      },
      finish(){
        if(!color.count)return;
        color.instanceMatrix.clearUpdateRanges();color.instanceMatrix.addUpdateRange(0,color.count*16);
        fade.clearUpdateRanges();fade.addUpdateRange(0,color.count);color.instanceMatrix.needsUpdate=fade.needsUpdate=true;
        if(color.instanceColor){color.instanceColor.clearUpdateRanges();color.instanceColor.addUpdateRange(0,color.count*3);color.instanceColor.needsUpdate=true;}
      }
    };
  }
  function build(){
    // Reuse a single asset load and split, then choose one authored silhouette
    // per placement. The existing tree count and collision locations stay intact.
    let threeTrees:Promise<T.BufferGeometry[]>|undefined;
    function authored(kind:number):Promise<T.BufferGeometry>{
      if(kind===3)return imported.load('bare').then(template=>{
        const size=template.userData.sourceSize as T.Vector3;
        const source=template.geometry.clone().scale(size.x,size.y,size.z);
        const g=prepareTreeGeometry(source);source.dispose();return g;
      });
      threeTrees??=imported.load('trees').then(template=>{
        const size=template.userData.sourceSize as T.Vector3;
        const source=template.geometry.clone().scale(size.x,size.y,size.z);
        const pieces=splitTreeGeometry(source);source.dispose();
        return pieces.map(piece=>{const g=prepareTreeGeometry(piece);piece.dispose();return g;});
      });
      return threeTrees.then(shapes=>shapes[kind-4]);
    }
    // Compact nearby instances into a small number of draws. Only nearby wood enters the shadow passes.
    const cells=groups.map((items,kind)=>{
      const shape=variants[Math.min(kind,4)],trunk=trunks[kind%3];
      const near=new T.InstancedMesh(shape.wood,trunk,items.length);
      const far=new T.InstancedMesh(shape.wood,trunk,items.length);
      const crowns=new T.InstancedMesh(shape.leaves,foliage,items.length);
      near.castShadow=true;near.receiveShadow=true;
      for(const mesh of [near,far,crowns]){
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        mesh.count=0;root.add(mesh);
      }
      const buckets=new Map<string,Tree[]>();
      for(const item of items){const k=Math.floor(item.x/32)+','+Math.floor(item.z/32);const a=buckets.get(k)??[];a.push(item);buckets.set(k,a);}
      const cell={buckets,near,far,crowns,wood:veil(shape.wood,trunk,items.length),leaf:veil(shape.leaves,foliage,items.length),imported:false};
      if(kind>=3&&items.length)void authored(kind).then(g=>{
        if(disposed){g.dispose();return;}
        importedGeometries.add(g);
        near.geometry=far.geometry=g;
        cell.wood.remove();cell.wood=veil(g,trunk,items.length);cell.imported=true;changedModels=true;
      }).catch(e=>console.warn('Tree model fallback',e));
      return cell;
    });
    // Sort transparent trees along the current camera axis, not world north.
    const previousCamera=new T.Vector3(Infinity,0,0);
    let lastX=Infinity,lastZ=Infinity,changing=false;
    return (t:number,px:number,pz:number,camera:T.Vector3,dt:number)=>{
      time.value=t;
      const moved=Math.abs(lastX-px)+Math.abs(lastZ-pz)+previousCamera.distanceTo(camera);
      if(!changing&&!changedModels&&moved<.04)return;
      changedModels=false;
      const snap=moved>20;
      changing=false;lastX=px;lastZ=pz;previousCamera.copy(camera);
      const blend=snap?1:1-Math.exp(-9*dt);
      const distance=Math.hypot(camera.x-px,camera.z-pz)||1;
      const drawRadius=44+Math.min(45,Math.max(0,Math.hypot(distance,camera.y)-24));
      const viewX=(camera.x-px)/distance,viewZ=(camera.z-pz)/distance;
      function approach(value:number,target:number){
        const next=value+(target-value)*blend;
        if(Math.abs(next-target)<.003)return target;
        changing=true;
        return next;
      }
      for(const {buckets,near,far,crowns,wood,leaf,imported:isImported} of cells){
        const items:Tree[]=[];
        for(let i=Math.floor((px-drawRadius)/32);i<=Math.floor((px+drawRadius)/32);i++)
          for(let j=Math.floor((pz-drawRadius)/32);j<=Math.floor((pz+drawRadius)/32);j++)
            items.push(...(buckets.get(i+','+j)??[]));
        items.sort((a,b)=>(a.x-b.x)*viewX+(a.z-b.z)*viewZ);
        near.count=far.count=crowns.count=0;
        wood.start();leaf.start();
        for(const item of items){
          const x=item.x-px,z=item.z-pz,d2=x*x+z*z;
          const dx=Math.abs(x*viewZ-z*viewX),dz=x*viewX+z*viewZ;
          if(d2>drawRadius*drawRadius||dz>distance+5)continue;
          const front=T.MathUtils.smoothstep(dz,-2.5,-.35);
          const crownWidth=4.8+3.6*T.MathUtils.smoothstep(dz,0,6);
          item.wood=approach(item.wood,1-.82*front*(1-T.MathUtils.smoothstep(dx,2.4,4.6)));
          item.leaf=approach(item.leaf,1-.82*T.MathUtils.smoothstep(dz,-3.6,-1.2)*
            (1-T.MathUtils.smoothstep(dx,crownWidth-1,crownWidth+2)));
          // Route everything within reach of the near-camera fade through the shader,
          // including the outermost branches of a large tree next to the camera.
          const cx=item.x-camera.x,cz=item.z-camera.z,cam2=cx*cx+cz*cz;
          if(item.wood<1||cam2<11*11)wood.add(item,item.wood);
          else{
            const mesh=d2<18*18?near:far;
            mesh.setMatrixAt(mesh.count++,item.m);
          }
          if(isImported)continue;
          if(item.leaf<1||cam2<14*14)leaf.add(item,item.leaf);
          else{
            crowns.setColorAt(crowns.count,item.tint);
            crowns.setMatrixAt(crowns.count++,item.m);
          }
        }
        wood.finish();leaf.finish();
        for(const mesh of [near,far,crowns])if(mesh.count){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);mesh.instanceMatrix.needsUpdate=true;}
        if(crowns.instanceColor&&crowns.count){crowns.instanceColor.clearUpdateRanges();crowns.instanceColor.addUpdateRange(0,crowns.count*3);crowns.instanceColor.needsUpdate=true;}
      }
    };
  }
  return {add,build,dispose(){disposed=true;imported.dispose();for(const g of importedGeometries)g.dispose();bark.map.dispose();bark.bumpMap.dispose();canopy.dispose();}};
}
