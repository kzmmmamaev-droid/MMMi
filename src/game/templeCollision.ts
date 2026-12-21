import {belfry,templeScale} from './camp';

/** Local coordinates after centering the current temple GLB (Rectangle003).
 * The foundation is a cross-shaped nave and transept with chamfered corners.
 * A low plinth is solid; roof overhangs and the tower do not create barriers. */
export const templeFoundationOutline=[
  [-2.116,5.494],[2.116,5.494],[2.116,.714],[2.611,.219],
  [3.597,.219],[3.597,-4.013],[2.611,-4.013],[2.116,-4.508],
  [2.116,-5.494],[-2.116,-5.494],[-2.116,-4.508],[-2.611,-4.013],
  [-3.597,-4.013],[-3.597,.219],[-2.611,.219],[-2.116,.714],
] as const;

export function makeTempleCollisionBoxes(){
  const boxes:{minX:number,maxX:number,minZ:number,maxZ:number}[]=[];
  const add=(x1:number,x2:number,z1:number,z2:number)=>{
    boxes.push({minX:belfry.x+x1*templeScale,maxX:belfry.x+x2*templeScale,
      minZ:belfry.z+z1*templeScale,maxZ:belfry.z+z2*templeScale});
  };
  // The central nave, then the two projecting wings (no exterior overlap).
  add(-2.116,2.116,-5.494,5.494);
  for(const sign of [-1,1]){
    const wing=(inner:number,outer:number,z1:number,z2:number)=>sign>0?add(inner,outer,z1,z2):add(-outer,-inner,z1,z2);
    wing(2.116,3.597,-4.013,.219);
    // Approximate only the short diagonal chamfers in small bands. This
    // stays within ~8 cm of the actual footprint and keeps the open bays.
    const steps=8;
    for(let i=0;i<steps;i++){
      const lo=.495*i/steps,hi=.495*(i+1)/steps,outer=2.116+(lo+hi)/2;
      wing(2.116,outer,.714-hi,.714-lo);
      wing(2.116,outer,-4.508+lo,-4.508+hi);
    }
  }
  return boxes;
}
export const templeCollisionBoxes=makeTempleCollisionBoxes();
