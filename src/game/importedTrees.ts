import * as T from 'three';

// The imported three-tree mesh contains disjoint silhouettes along its X axis.
// Find the two actual empty gaps rather than slicing through branches.
export function splitTreeGeometry(source:T.BufferGeometry):T.BufferGeometry[]{
  const p=source.getAttribute('position'),xs=Array.from({length:p.count},(_,i)=>p.getX(i)).sort((a,b)=>a-b);
  const n=source.getAttribute('normal'),index=source.getIndex();
  const faces:number[][]=[];
  for(let i=0;i<(index?.count??p.count);i+=3){
    const coords=[0,1,2].map(j=>p.getX(index?index.getX(i+j):i+j));
    faces.push([Math.min(...coords),Math.max(...coords)]);
  }
  const gaps=xs.slice(1).map((x,i)=>({width:x-xs[i],cut:(x+xs[i])/2}))
    .filter(g=>g.width>.01*(xs.at(-1)!-xs[0])&&!faces.some(([min,max])=>min<g.cut&&max>g.cut))
    .sort((a,b)=>b.width-a.width);
  if(gaps.length<2)throw Error('Three-tree asset has no two clear gaps');
  const cuts=gaps.slice(0,2).map(g=>g.cut).sort((a,b)=>a-b);
  const positions=[[],[],[]] as number[][],normals=[[],[],[]] as number[][];
  const group=(i:number)=>p.getX(i)<cuts[0]?0:p.getX(i)<cuts[1]?1:2;
  for(let i=0;i<(index?.count??p.count);i+=3){
    const ids=[0,1,2].map(j=>index?index.getX(i+j):i+j),k=group(ids[0]);
    if(ids.some(id=>group(id)!==k))throw Error('Tree split crosses a triangle');
    for(const id of ids){positions[k].push(p.getX(id),p.getY(id),p.getZ(id));normals[k].push(n.getX(id),n.getY(id),n.getZ(id));}
  }
  return positions.map((xyz,i)=>{
    if(!xyz.length)throw Error('Empty tree variant');
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals[i],3));return g;
  });
}

// Preserve original aspect ratios and place the root at ground level. Project
// bark in metre-sized tiles on each triangle's dominant plane: no stretched
// atlas, no cylindrical seam across the trunk or collapsing UVs at branch tips.
export function prepareTreeGeometry(source:T.BufferGeometry,height=8.35):T.BufferGeometry{
  const g=source.index?source.toNonIndexed():source.clone();g.computeBoundingBox();
  const b=g.boundingBox!,size=b.getSize(new T.Vector3()),p=g.getAttribute('position');
  const base=new T.Box3();
  for(let i=0;i<p.count;i++)if(p.getY(i)<b.min.y+size.y*.12)base.expandByPoint(new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)));
  const center=base.isEmpty()?b.getCenter(new T.Vector3()):base.getCenter(new T.Vector3());
  g.translate(-center.x,-b.min.y,-center.z);g.scale(height/size.y,height/size.y,height/size.y);
  const uv=new Float32Array(p.count*2),a=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),normal=new T.Vector3();
  const tile=.82;
  for(let i=0;i<p.count;i+=3){
    a.fromBufferAttribute(p,i);v.fromBufferAttribute(p,i+1).sub(a);w.fromBufferAttribute(p,i+2).sub(a);normal.crossVectors(v,w);
    const x=Math.abs(normal.x),y=Math.abs(normal.y),z=Math.abs(normal.z);
    for(let j=i;j<i+3;j++){
      const px=p.getX(j),py=p.getY(j),pz=p.getZ(j);
      if(y>x&&y>z){uv[2*j]=px/tile;uv[2*j+1]=pz/tile;}
      else if(x>z){uv[2*j]=pz/tile;uv[2*j+1]=py/tile;}
      else{uv[2*j]=px/tile;uv[2*j+1]=py/tile;}
    }
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
