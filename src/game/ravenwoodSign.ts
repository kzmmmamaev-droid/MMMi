import * as T from 'three';
import type {createSettlementModels} from './settlementModels';
export const RAVENWOOD_SIGN={x:32,z:-40,h:3.35,w:3.35*1.2238567/1.492395,d:3.35*.176699/1.492395,yaw:Math.atan2(45,62),title:'Рейвенвуд'};
const label={left:-.445,right:.275,bottom:.665,top:.855};
/** Project lettering directly onto the front triangles of the supplied
 * arrow, retaining the worn wood and its irregular surface. */
export function signLetteringGeometry(source:T.BufferGeometry){
  const p=source.attributes.position,n=source.attributes.normal,ix=source.index;
  const pos:number[]=[],uv:number[]=[],count=ix?.count??p.count;
  for(let i=0;i<count;i+=3){
    const ids=[0,1,2].map(j=>ix?ix.getX(i+j):i+j);
    if(ids.reduce((s,j)=>s+(n?.getZ(j)??0),0)<1.1||ids.every(j=>p.getZ(j)<.02))continue;
    const xs=ids.map(j=>p.getX(j)),ys=ids.map(j=>p.getY(j));
    if(Math.max(...xs)<label.left||Math.min(...xs)>label.right||Math.max(...ys)<label.bottom||Math.min(...ys)>label.top)continue;
    for(const j of ids){pos.push(p.getX(j),p.getY(j),p.getZ(j)+.006);uv.push((p.getX(j)-label.left)/(label.right-label.left),(p.getY(j)-label.bottom)/(label.top-label.bottom));}
  }
  return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('uv',new T.Float32BufferAttribute(uv,2));
}
export function buildRavenwoodSign(parent:T.Group,height:(x:number,z:number)=>number,models:ReturnType<typeof createSettlementModels>){
  const {x,z,w,h,d,yaw,title}=RAVENWOOD_SIGN,group=new T.Group();
  group.position.set(x,height(x,z),z);group.rotation.y=yaw;group.scale.set(w,h,d);parent.add(group);
  const c=document.createElement('canvas');c.width=1024;c.height=340;const ctx=c.getContext('2d')!;
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,alphaTest:.025,polygonOffset:true,polygonOffsetFactor:-2});
  let disposed=false;
  function draw(){
    if(disposed)return;ctx.clearRect(0,0,c.width,c.height);
    ctx.font='700 220px "Ravenwood Serif", Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const width=Math.min(940,ctx.measureText(title).width);
    ctx.lineJoin='round';ctx.lineWidth=7;ctx.strokeStyle='#d3b88a';ctx.strokeText(title,512,174,width);
    ctx.fillStyle='#30251b';ctx.fillText(title,512,170,width);map.needsUpdate=true;
  }
  draw();
  // The custom Cyrillic hand-painted lettering is a transparent decal.
  const artwork=new Image();
  artwork.onload=()=>{
    if(disposed)return;ctx.clearRect(0,0,c.width,c.height);
    const scale=Math.min(940/artwork.naturalWidth,270/artwork.naturalHeight);
    const w=artwork.naturalWidth*scale,h=artwork.naturalHeight*scale;
    ctx.drawImage(artwork,(c.width-w)/2,(c.height-h)/2,w,h);map.needsUpdate=true;
  };
  artwork.src='./assets/menu-v1/ravenwood-lettering.webp';
  const fallback=new T.Group();group.add(fallback);
  const wood=new T.MeshStandardMaterial({color:0x786951,roughness:.96});
  const post=new T.Mesh(new T.BoxGeometry(.105,1,.65),wood);post.position.y=.5;fallback.add(post);
  const arrow=new T.Shape();arrow.moveTo(-.5,.605);arrow.lineTo(.315,.605);arrow.lineTo(.5,.75);arrow.lineTo(.315,.895);arrow.lineTo(-.5,.895);arrow.closePath();
  const board=new T.Mesh(new T.ExtrudeGeometry(arrow,{depth:.38,bevelEnabled:false}),wood);fallback.add(board);
  const temporaryText=new T.Mesh(new T.PlaneGeometry(label.right-label.left,label.top-label.bottom),material);
  temporaryText.position.set((label.left+label.right)/2,(label.bottom+label.top)/2,.39);fallback.add(temporaryText);
  let lettering:T.BufferGeometry|undefined;
  void models.load('sign').then(template=>{
    if(disposed)return;
    const model=new T.Mesh(template.geometry,template.material);model.castShadow=true;model.receiveShadow=true;group.add(model);
    lettering=signLetteringGeometry(template.geometry);
    const letters=new T.Mesh(lettering,material);letters.renderOrder=1;group.add(letters);fallback.visible=false;
  }).catch(e=>{if(!disposed)console.warn('Ravenwood sign fallback',e);});
  return {dispose(){disposed=true;map.dispose();material.dispose();wood.dispose();post.geometry.dispose();board.geometry.dispose();temporaryText.geometry.dispose();lettering?.dispose();}};
}
