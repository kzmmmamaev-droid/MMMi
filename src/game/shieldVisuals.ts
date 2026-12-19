import * as THREE from 'three';
import type { LootItem } from './types';
import { getHandDrawnItemIcon } from './itemIcons';

const SHIELDS = {
  shield_sun: { outline: 'round', aspect: 0.93989, color: 0x8d5731 },
  shield_buckler: { outline: 'scallop', aspect: 0.98400, color: 0x76706a },
  shield_heron: { outline: 'kite', aspect: 0.55759, color: 0x283e64 },
  shield_thunder: { outline: 'rect', aspect: 0.72507, color: 0x9b3024 },
  shield_castle: { outline: 'tower', aspect: 0.68085, color: 0x84523a },
  shield_boar: { outline: 'kite', aspect: 0.70027, color: 0x8a4832 },
  shield_wicker: { outline: 'waisted', aspect: 0.95543, color: 0x9e7744 },
  shield_spiral: { outline: 'eight', aspect: 0.65229, color: 0xb07d42 },
  shield_rose: { outline: 'flared', aspect: 0.63239, color: 0x71303c },
  shield_chevron: { outline: 'notch', aspect: 0.84309, color: 0x36557c },
  shield_stained_glass: { outline: 'flared', aspect: 0.60533, color: 0x703e9c },
  shield_bark: { outline: 'bark', aspect: 0.87433, color: 0x6a5638 },
  shield_lava: { outline: 'lava', aspect: 0.73138, color: 0x4b3939 },
  shield_moon: { outline: 'crescent', aspect: 0.91860, color: 0x343568 },
  shield_beetle: { outline: 'beetle', aspect: 0.58602, color: 0x366e4c },
  shield_shell: { outline: 'shell', aspect: 0.84444, color: 0xb1a195 },
  shield_ice: { outline: 'ice', aspect: 0.64706, color: 0x528dad },
  shield_raven: { outline: 'wing', aspect: 0.81003, color: 0x3b333e },
  shield_porcelain: { outline: 'oval', aspect: 0.74680, color: 0xc6bba1 },
  shield_bones: { outline: 'bones', aspect: 0.83376, color: 0xc4a98a },
} as const;

// Normalized front silhouettes. Every model has a beveled solid edge and a
// separate UV-mapped decorated face rather than a floating rectangular icon.
const outlines: Record<string, [number, number][]> = {
  kite: [[.5,0],[.96,.09],[.99,.23],[.94,.48],[.78,.76],[.5,1],[.22,.76],[.06,.48],[.01,.23],[.04,.09]],
  flared: [[.5,0],[.7,.1],[.94,.16],[1,.12],[.98,.43],[.83,.72],[.5,1],[.17,.72],[.02,.43],[0,.12],[.06,.16],[.3,.1]],
  rect: [[.13,.02],[.5,0],[.87,.02],[.97,.06],[1,.13],[1,.87],[.97,.96],[.85,.99],[.15,.99],[.03,.96],[0,.87],[0,.13],[.03,.06]],
  tower: [[0,.22],[.06,.13],[.17,.08],[.3,.08],[.34,.1],[.5,0],[.66,.1],[.7,.08],[.83,.08],[.94,.13],[1,.22],[1,.98],[.5,1],[0,.98]],
  waisted: [[.5,0],[.72,.05],[.91,.17],[1,.29],[.86,.28],[.77,.36],[.74,.5],[.77,.64],[.86,.72],[1,.71],[.91,.83],[.72,.95],[.5,1],[.28,.95],[.09,.83],[0,.71],[.14,.72],[.23,.64],[.26,.5],[.23,.36],[.14,.28],[0,.29],[.09,.17],[.28,.05]],
  eight: [[.5,0],[.75,.05],[.95,.19],[.99,.33],[.82,.48],[.97,.65],[1,.77],[.9,.9],[.7,.98],[.5,1],[.3,.98],[.1,.9],[0,.77],[.03,.65],[.18,.48],[.01,.33],[.05,.19],[.25,.05]],
  notch: [[.83,0],[.66,.18],[.65,.3],[.72,.39],[.84,.42],[1,.38],[.94,.58],[.82,.76],[.64,.9],[.35,1],[.18,.9],[.06,.72],[0,.52],[.05,.31],[.19,.15],[.4,.04]],
  bark: [[.51,0],[.64,.09],[.81,.06],[.77,.2],[.98,.25],[.92,.39],[.97,.52],[.81,.67],[.8,.82],[.64,.91],[.47,1],[.32,.9],[.22,.81],[.12,.78],[.16,.63],[.02,.6],[.12,.53],[0,.42],[.05,.28],[.2,.23],[.31,.1]],
  lava: [[.72,0],[.67,.09],[.99,0],[.94,.33],[.78,.62],[.54,.8],[.17,1],[.12,.78],[.1,.55],[0,.32],[.22,.23],[.26,.15],[.45,.13],[.56,.06]],
  beetle: [[.5,0],[.73,.05],[.85,.17],[.95,.19],[1,.36],[.94,.59],[.8,.79],[.52,1],[.5,.9],[.48,1],[.2,.79],[.06,.59],[0,.36],[.05,.19],[.15,.17],[.27,.05]],
  shell: [[.46,0],[.65,.04],[.85,.16],[.98,.34],[1,.52],[.89,.68],[.74,.77],[.84,1],[.54,.95],[.31,.87],[.12,.73],[.02,.52],[0,.35],[.13,.15],[.3,.05]],
  ice: [[.05,.26],[.16,.13],[.23,.17],[.34,.07],[.42,.14],[.66,0],[.72,.16],[.99,.09],[.96,.36],[.83,.58],[.8,.73],[.68,.7],[.61,.87],[.49,.83],[.29,1],[.16,.82],[.13,.61],[.06,.49],[.01,.43]],
  wing: [[.58,0],[.74,.04],[.99,.07],[.94,.15],[1,.19],[.84,.28],[.96,.29],[.78,.47],[.74,.68],[.57,.82],[.37,1],[.4,.82],[.17,.98],[.21,.77],[.04,.89],[.17,.61],[0,.52],[.1,.33],[.27,.19],[.44,.07]],
  bones: [[.5,0],[.61,.12],[.77,.12],[.85,.05],[.97,.14],[1,.38],[.91,.31],[.86,.61],[.98,.59],[.81,.79],[.5,1],[.19,.79],[.02,.59],[.14,.61],[.09,.31],[0,.38],[.03,.14],[.15,.05],[.23,.12],[.39,.12]],
};
function silhouette(kind: string): [number,number][] {
  if (outlines[kind]) return outlines[kind];
  if (kind === 'crescent') {
    const pts: [number,number][] = [];
    // Major outer arc and scalloped inner arc, open on the right.
    for(let i=0;i<=28;i++){const a=(-50-i*260/28)*Math.PI/180;pts.push([.52+.5*Math.cos(a),.5+.49*Math.sin(a)]);}
    // Outer arc above ends at lower right; return along the inward arc.
    for(let i=0;i<=24;i++){const a=(54+i*252/24)*Math.PI/180;pts.push([.91+.43*Math.cos(a),.5+.37*Math.sin(a)]);}
    return pts;
  }
  return Array.from({length:48},(_,i)=>{
    const a=2*Math.PI*i/48, r=kind==='scallop'? .47+.026*Math.cos(a*8):.49;
    return [.5+r*Math.cos(a),.5+r*Math.sin(a)] as [number,number];
  });
}
export function buildShieldVisual(item: LootItem): {group: THREE.Group; materials: THREE.MeshStandardMaterial[]} {
  const spec = SHIELDS[item.iconId as keyof typeof SHIELDS] ?? SHIELDS.shield_sun;
  const group = new THREE.Group();
  const max = spec.outline === 'scallop' ? .43 : spec.outline === 'tower' ? .83 : .69;
  const w = max*Math.min(1,spec.aspect), h=max*Math.min(1,1/spec.aspect);
  const pts=silhouette(spec.outline);
  const shape = new THREE.Shape(pts.map(([x,y])=>new THREE.Vector2((x-.5)*w,(.5-y)*h)));
  shape.closePath();
  const edgeMat = new THREE.MeshStandardMaterial({color:spec.color, metalness:.35, roughness:.62});
  const tex = new THREE.TextureLoader().load(getHandDrawnItemIcon(item.iconId,item.material,item.rarity));
  tex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshStandardMaterial({map:tex, color:0xffffff, metalness:.18, roughness:.55});
  const depth=.055;
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelThickness:.012,bevelSize:.009}),edgeMat);
  body.castShadow=body.receiveShadow=true;
  const faceGeo=new THREE.ShapeGeometry(shape);
  const pos=faceGeo.attributes.position, uv=faceGeo.attributes.uv;
  // Icons are fitted to 184 px inside a 192-square canvas.
  const uScale=(184/192)*Math.min(1,spec.aspect), vScale=(184/192)*Math.min(1,1/spec.aspect);
  for(let i=0;i<pos.count;i++) uv.setXY(i,.5+pos.getX(i)/w*uScale,.5+pos.getY(i)/h*vScale);
  const face=new THREE.Mesh(faceGeo,faceMat);
  face.position.z=depth+.013;
  face.receiveShadow=true;
  group.add(body,face);
  // Leather forearm loops on the reverse of the shield.
  const strapMat=new THREE.MeshStandardMaterial({color:0x493023,roughness:.88});
  for(const x of [-.09,.09]){
    const strap=new THREE.Mesh(new THREE.TorusGeometry(.065,.017,6,12),strapMat);
    strap.rotation.y=Math.PI/2;strap.scale.y=1.2;strap.position.set(x,0,-.035);group.add(strap);
  }
  return {group,materials:[edgeMat,faceMat]};
}
