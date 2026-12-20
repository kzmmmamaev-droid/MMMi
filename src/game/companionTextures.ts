import * as T from 'three';

export type CompanionSurfaceMaps={bearColor:T.DataTexture;bearBump:T.DataTexture;pantherColor:T.DataTexture;pantherBump:T.DataTexture};
const clamp=(v:number)=>Math.max(0,Math.min(255,Math.round(v)));
const wrap=(v:number,n:number)=>(v%n+n)%n;
const hash=(x:number,y:number,seed:number)=>{
  let h=Math.imul(x+31,374761393)^Math.imul(y+71,668265263)^Math.imul(seed+17,1274126177);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295;
};
// Seamless, independently stretched noise for the fine hair grain.
function noise(u:number,v:number,nx:number,ny:number,seed:number){
  const x=u*nx,y=v*ny,i=Math.floor(x),j=Math.floor(y);
  let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
  const h=(dx:number,dy:number)=>hash(wrap(i+dx,nx),wrap(j+dy,ny),seed);
  return T.MathUtils.lerp(T.MathUtils.lerp(h(0,0),h(1,0),a),T.MathUtils.lerp(h(0,1),h(1,1),a),b);
}
function fur(bear:boolean,anisotropy:number){
  const size=256,color=new Uint8Array(size*size*4),relief=new Uint8Array(size*size*4);
  // A guard-hair direction, fine underfur, and broader mottled patches.
  // For the melanistic leopard the rosettes remain subtly visible in light.
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,warp=(noise(u,v,8,7,9)-.5)*.045;
    const strand=noise(u+warp,v,155,15,12),under=noise(u+warp*.45,v,102,39,23);
    const clump=noise(u,v,24,17,7),mottle=noise(u,v,7,8,31);
    const thin=Math.pow(strand,4),grain=(strand-.5)*18+(under-.5)*12+(clump-.5)*19+thin*15;
    let spot=0;
    if(!bear){
      const U=u*6,V=v*7,ix=Math.floor(U),iy=Math.floor(V);
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        const a=ix+i,b=iy+j,cx=a+.20+.6*hash(wrap(a,6),wrap(b,7),71),cy=b+.20+.6*hash(wrap(a,6),wrap(b,7),91);
        const dx=U-cx,dy=V-cy,r=Math.hypot(dx,dy*1.12);
        const ring=Math.exp(-Math.pow((r-(.25+.07*hash(wrap(a,6),wrap(b,7),81)))/.078,2));
        spot=Math.max(spot,ring*(.45+.55*noise(u,v,42,49,22)));
      }
    }
    const tone=grain+(mottle-.5)*(bear?30:13)-spot*14;
    const base=bear?[142,99,63]:[59,58,65],i=(y*size+x)*4;
    for(let k=0;k<3;k++)color[i+k]=clamp(base[k]+tone*(bear?[1,.86,.66][k]:.82));
    const bump=clamp(115+(strand-.5)*80+(under-.5)*42+thin*23);
    relief.set([bump,bump,bump,255],i);color[i+3]=255;
  }
  function map(data:Uint8Array,srgb=false){
    const t=new T.DataTexture(data,size,size,T.RGBAFormat);
    t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.anisotropy=Math.min(8,anisotropy);t.needsUpdate=true;t.userData.sharedDungeonTexture=true;
    return t;
  }
  return {color:map(color,true),bump:map(relief)};
}
export function createCompanionSurfaces(anisotropy:number):CompanionSurfaceMaps{
  const bear=fur(true,anisotropy),panther=fur(false,anisotropy);
  return {bearColor:bear.color,bearBump:bear.bump,pantherColor:panther.color,pantherBump:panther.bump};
}
