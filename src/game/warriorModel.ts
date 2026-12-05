import * as THREE from 'three';
import { DungeonTextureSet } from './textures';
import type { ArticulatedActor } from './models';
import { buildEquippedWeaponGroup } from './equipmentVisuals';

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  shiftZ?: number;
  frontBoost?: number;
  backBoost?: number;
}

/**
 * Builds a symmetrical faceted low-poly lofted shell (non-indexed with flat face normals)
 * so every armor plate catches light with crisp planar facets matching the reference turnaround.
 */
function createLoftedFacetedShell(
  rings: LoftRing[],
  radialSegments = 10,
  capBottom = false,
  capTop = false
): THREE.BufferGeometry {
  const ringPts: THREE.Vector3[][] = [];
  for (let r = 0; r < rings.length; r++) {
    const spec = rings[r];
    const pts: THREE.Vector3[] = [];
    for (let s = 0; s < radialSegments; s++) {
      const ang = (s / radialSegments) * Math.PI * 2; // 0 = +Z front, PI/2 = +X, PI = -Z back
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      let z = cosA * spec.rz + (spec.shiftZ ?? 0);
      if (cosA > 0 && spec.frontBoost) {
        z += Math.pow(cosA, 2.2) * spec.frontBoost;
      }
      if (cosA < 0 && spec.backBoost) {
        z -= Math.pow(-cosA, 2.0) * spec.backBoost;
      }
      const x = sinA * spec.rx;
      pts.push(new THREE.Vector3(x, spec.y, z));
    }
    ringPts.push(pts);
  }

  const pos: number[] = [];
  const uv: number[] = [];
  const pushTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    ua: [number, number],
    ub: [number, number],
    uc: [number, number]
  ) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
  };

  for (let r = 0; r < ringPts.length - 1; r++) {
    const v0 = r / (ringPts.length - 1);
    const v1 = (r + 1) / (ringPts.length - 1);
    const low = ringPts[r];
    const high = ringPts[r + 1];
    for (let s = 0; s < radialSegments; s++) {
      const sn = (s + 1) % radialSegments;
      const u0 = s / radialSegments;
      const u1 = (s + 1) / radialSegments;
      const p00 = low[s];
      const p10 = low[sn];
      const p01 = high[s];
      const p11 = high[sn];
      pushTri(p00, p10, p11, [u0, v0], [u1, v0], [u1, v1]);
      pushTri(p00, p11, p01, [u0, v0], [u1, v1], [u0, v1]);
    }
  }

  if (capBottom && ringPts.length > 0) {
    const bot = ringPts[0];
    const cy = rings[0].y;
    const cz = rings[0].shiftZ ?? 0;
    const center = new THREE.Vector3(0, cy, cz);
    for (let s = 0; s < radialSegments; s++) {
      const sn = (s + 1) % radialSegments;
      pushTri(center, bot[sn], bot[s], [0.5, 0.5], [1, 0], [0, 0]);
    }
  }

  if (capTop && ringPts.length > 0) {
    const top = ringPts[ringPts.length - 1];
    const last = rings[rings.length - 1];
    const center = new THREE.Vector3(0, last.y, last.shiftZ ?? 0);
    for (let s = 0; s < radialSegments; s++) {
      const sn = (s + 1) % radialSegments;
      pushTri(center, top[s], top[sn], [0.5, 0.5], [0, 1], [1, 1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted 4-quad diamond pyramid/dome (matches the knight's diamond knee poleyns).
 */
function createDiamondPoleynGeometry(w: number, h: number, depth: number): THREE.BufferGeometry {
  const top = new THREE.Vector3(0, h, 0);
  const right = new THREE.Vector3(w, 0, -depth * 0.35);
  const bot = new THREE.Vector3(0, -h, 0);
  const left = new THREE.Vector3(-w, 0, -depth * 0.35);
  const apex = new THREE.Vector3(0, 0, depth);
  const back = new THREE.Vector3(0, 0, -depth * 0.55);

  const pos: number[] = [];
  const uv: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(0.5, 0.5, 1, 0, 0, 1);
  };

  tri(apex, top, right);
  tri(apex, right, bot);
  tri(apex, bot, left);
  tri(apex, left, top);

  tri(back, right, top);
  tri(back, bot, right);
  tri(back, left, bot);
  tri(back, top, left);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted sabaton armored toe-cap wedge with sharp central dorsal ridge.
 */
function createFacetedSabatonToeGeometry(): THREE.BufferGeometry {
  const tipL = new THREE.Vector3(-0.078, 0.0, 0.14);
  const tipC = new THREE.Vector3(0, 0.0, 0.165);
  const tipR = new THREE.Vector3(0.078, 0.0, 0.14);
  const midL = new THREE.Vector3(-0.095, 0.065, 0.06);
  const midC = new THREE.Vector3(0, 0.095, 0.075);
  const midR = new THREE.Vector3(0.095, 0.065, 0.06);
  const heelL = new THREE.Vector3(-0.092, 0.0, -0.02);
  const heelR = new THREE.Vector3(0.092, 0.0, -0.02);
  const topL = new THREE.Vector3(-0.088, 0.115, -0.025);
  const topC = new THREE.Vector3(0, 0.135, -0.015);
  const topR = new THREE.Vector3(0.088, 0.115, -0.025);

  const pos: number[] = [];
  const uv: number[] = [];
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    uv.push(0, 0, 1, 0, 0.5, 1);
  };

  // Front angled toe bevel facets
  tri(tipC, midC, midR);
  tri(tipC, midR, tipR);
  tri(tipC, midL, midC);
  tri(tipC, tipL, midL);

  // Upper instep facets
  quad(midC, topC, topR, midR);
  quad(midL, topL, topC, midC);

  // Side walls
  quad(tipR, midR, heelR, heelR);
  quad(midR, topR, heelR, heelR);
  tri(midR, topR, heelR);
  quad(heelL, midL, tipL, heelL);
  tri(heelL, topL, midL);

  // Clean bottom closure
  quad(heelL, heelR, tipR, tipL);
  tri(tipL, tipR, tipC);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reusable faceted winged knight helmet matching the reference turnaround.
 * Used both for the starting warrior and when `helm_winged_steel` is equipped.
 */
export function buildWarriorWingedHelmet(
  helmMat: THREE.Material,
  trimMat: THREE.Material,
  visorSlitMat: THREE.Material,
  registerMesh?: (m: THREE.Mesh, cast?: boolean) => THREE.Mesh
): THREE.Group {
  const group = new THREE.Group();
  const reg = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    if (registerMesh) {
      return registerMesh(m, cast);
    }
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  };

  // 1. Sculpted faceted cranial dome (10-sided angular planes, crisp brow & occiput)
  const domeGeo = createLoftedFacetedShell(
    [
      { y: -0.02, rx: 0.21, rz: 0.22, frontBoost: 0.015 },
      { y: 0.06, rx: 0.228, rz: 0.24, frontBoost: 0.022 },
      { y: 0.15, rx: 0.214, rz: 0.23, frontBoost: 0.015 },
      { y: 0.235, rx: 0.145, rz: 0.175, frontBoost: 0.012 },
      { y: 0.29, rx: 0.035, rz: 0.095, frontBoost: 0.008 },
    ],
    10,
    false,
    true
  );
  group.add(reg(domeGeo, helmMat));

  // 2. Sharp central longitudinal helmet ridge crest (runs front-to-back over crown)
  const crestShape = new THREE.Shape();
  crestShape.moveTo(0.245, 0.06);
  crestShape.lineTo(0.225, 0.185);
  crestShape.lineTo(0.06, 0.305);
  crestShape.lineTo(-0.08, 0.305);
  crestShape.lineTo(-0.225, 0.215);
  crestShape.lineTo(-0.248, 0.05);
  crestShape.lineTo(-0.14, 0.05);
  crestShape.lineTo(0.14, 0.05);
  crestShape.closePath();

  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008,
  });
  crestGeo.center();
  crestGeo.rotateY(Math.PI / 2);
  const crest = reg(crestGeo, helmMat);
  crest.position.set(0, 0.185, -0.005);
  group.add(crest);

  // 3. Faceted lower bevor / V-prow jaw guard + rear neck guard
  const bevorGeo = createLoftedFacetedShell(
    [
      { y: -0.155, rx: 0.15, rz: 0.185, shiftZ: 0.01, frontBoost: 0.042 },
      { y: -0.09, rx: 0.195, rz: 0.215, shiftZ: 0.012, frontBoost: 0.052 },
      { y: 0.015, rx: 0.205, rz: 0.22, shiftZ: 0.01, frontBoost: 0.045 },
    ],
    10,
    true,
    false
  );
  group.add(reg(bevorGeo, helmMat));

  // 4. Pitch-black recessed eye visor slit (V-angled across brow below nasal bridge)
  for (const side of [-1, 1]) {
    const slit = reg(new THREE.BoxGeometry(0.125, 0.028, 0.09), visorSlitMat, false);
    slit.position.set(side * 0.068, 0.036, 0.22);
    slit.rotation.y = side * 0.28;
    slit.rotation.z = side * 0.06;
    group.add(slit);
  }

  // 5. Gold brow band circling helmet + central gold nasal bridge + temple bosses
  const browBand = reg(
    new THREE.CylinderGeometry(0.236, 0.238, 0.032, 10, 1, true),
    trimMat
  );
  browBand.scale.set(0.99, 1.0, 1.09);
  browBand.position.set(0, 0.072, 0.005);
  group.add(browBand);

  const nasalBar = reg(new THREE.BoxGeometry(0.036, 0.09, 0.058), trimMat);
  nasalBar.position.set(0, 0.05, 0.252);
  group.add(nasalBar);

  // Secondary lower gold rim hugging rear-side base of helmet
  const rearRim = reg(
    new THREE.CylinderGeometry(0.206, 0.212, 0.024, 10, 1, true, Math.PI * 0.22, Math.PI * 1.56),
    trimMat
  );
  rearRim.rotation.y = Math.PI;
  rearRim.position.set(0, -0.01, -0.008);
  group.add(rearRim);

  // Gold cheek rivets (2 per side on lower bevor) & swept-back steel wing fins on temple bosses
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.lineTo(-0.08, 0.14);
  wingShape.lineTo(-0.04, 0.12);
  wingShape.lineTo(-0.15, 0.26);
  wingShape.lineTo(-0.16, 0.11);
  wingShape.lineTo(-0.22, 0.17);
  wingShape.lineTo(-0.19, 0.03);
  wingShape.lineTo(-0.11, -0.02);
  wingShape.closePath();

  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.005,
    bevelThickness: 0.005,
  });
  wingGeo.rotateY(-Math.PI / 2);

  for (const side of [-1, 1]) {
    // Circular gold temple stud
    const boss = reg(new THREE.CylinderGeometry(0.034, 0.034, 0.036, 8), trimMat);
    boss.rotation.z = Math.PI / 2;
    boss.position.set(side * 0.226, 0.082, 0.01);
    group.add(boss);

    // Swept-back grey steel wing fin attached cleanly to temple boss
    const wing = reg(wingGeo, helmMat);
    wing.position.set(side * 0.224, 0.075, 0.012);
    wing.rotation.y = -side * 0.26;
    wing.rotation.z = -side * 0.24;
    group.add(wing);

    // 2 gold rivets on each cheek plate
    for (const [ry, rz, rx] of [
      [-0.015, 0.165, 0.165],
      [-0.085, 0.145, 0.152],
    ]) {
      const rivet = reg(new THREE.SphereGeometry(0.015, 6, 6), trimMat);
      rivet.position.set(side * rx, ry, rz);
      group.add(rivet);
    }
  }

  return group;
}

export function buildWarriorTurnaroundModel(textures: DungeonTextureSet): ArticulatedActor {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow directly under warrior feet
  const shadowGeo = new THREE.PlaneGeometry(2.3, 2.3);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  const hitMeshes: THREE.Mesh[] = [];
  const register = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  const makeTurnaroundMat = (
    baseColor: number,
    map: THREE.Texture,
    bumpMap: THREE.Texture | null,
    metalness: number,
    roughness: number,
    bumpScale = 0.024,
    envMapIntensity = metalness > 0.5 ? 1.65 : 1.15,
    flatShading = true
  ) => {
    const m = new THREE.MeshStandardMaterial({
      color: baseColor,
      map,
      bumpMap,
      bumpScale,
      metalness,
      roughness,
      envMapIntensity,
      flatShading,
      emissive: 0x000000,
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    });
    m.userData.baseColorHex = baseColor;
    m.userData.defaultMap = map;
    m.userData.defaultBumpMap = bumpMap;
    m.userData.defaultBumpScale = bumpScale;
    m.userData.defaultMetalness = metalness;
    m.userData.defaultRoughness = roughness;
    m.userData.defaultEnvIntensity = envMapIntensity;
    return m;
  };

  // Sampled turnaround textures (steel, warm antique brass-gold, olive surcoat, dark brown leather)
  const steelBaseHex = 0xd6dae2;
  const goldBaseHex = 0xebcf94;
  const oliveBaseHex = 0xdbe3cb;
  const leatherBaseHex = 0xdccac0;

  const cuirassMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.72,
    0.34,
    0.024,
    1.68,
    true
  );
  const pauldronMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.72,
    0.34,
    0.024,
    1.68,
    true
  );
  const helmMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.74,
    0.32,
    0.022,
    1.72,
    true
  );
  const greavesMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.72,
    0.34,
    0.024,
    1.68,
    true
  );
  const bootMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.72,
    0.34,
    0.024,
    1.68,
    true
  );
  const armorMat = makeTurnaroundMat(
    steelBaseHex,
    textures.warriorSteelColor,
    textures.warriorSteelBump,
    0.7,
    0.35,
    0.022,
    1.65,
    true
  );

  const trimMat = makeTurnaroundMat(
    goldBaseHex,
    textures.warriorGoldColor,
    textures.warriorSteelBump,
    0.82,
    0.28,
    0.018,
    1.8,
    true
  );
  const helmTrimMat = makeTurnaroundMat(
    goldBaseHex,
    textures.warriorGoldColor,
    textures.warriorSteelBump,
    0.82,
    0.28,
    0.018,
    1.8,
    true
  );
  const beltMat = makeTurnaroundMat(
    goldBaseHex,
    textures.warriorGoldColor,
    textures.warriorSteelBump,
    0.8,
    0.3,
    0.018,
    1.78,
    true
  );

  const clothMat = makeTurnaroundMat(
    oliveBaseHex,
    textures.warriorOliveColor,
    textures.clothBump,
    0.06,
    0.84,
    0.036,
    1.1,
    true
  );
  const leatherMat = makeTurnaroundMat(
    leatherBaseHex,
    textures.warriorLeatherColor,
    textures.clothBump,
    0.1,
    0.74,
    0.036,
    1.15,
    true
  );
  const boneTrimMat = makeTurnaroundMat(
    0xd6ccb8,
    textures.boneColor,
    textures.boneBump,
    0.1,
    0.7,
    0.035,
    1.15,
    true
  );
  const visorSlitMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.95,
    metalness: 0.05,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  glowMat.userData.defaultEmissive = 0xd97706;
  glowMat.userData.defaultIntensity = 0.9;

  // 1. LEGS (Baggy brown leather trousers + gold-rimmed diamond knee poleyns + faceted greaves + sabatons)
  const thighBreechesGeo = createLoftedFacetedShell(
    [
      { y: -0.34, rx: 0.118, rz: 0.128 },
      { y: -0.22, rx: 0.156, rz: 0.165 },
      { y: -0.1, rx: 0.168, rz: 0.178 },
      { y: 0.01, rx: 0.152, rz: 0.162 },
    ],
    8,
    true,
    true
  );
  const greaveShinGeo = createLoftedFacetedShell(
    [
      { y: -0.275, rx: 0.105, rz: 0.118, frontBoost: 0.035 },
      { y: -0.17, rx: 0.125, rz: 0.136, frontBoost: 0.045 },
      { y: -0.055, rx: 0.136, rz: 0.145, frontBoost: 0.048 },
    ],
    8,
    false,
    false
  );
  const poleynGeo = createDiamondPoleynGeometry(0.118, 0.115, 0.095);
  const poleynTrimGeo = createDiamondPoleynGeometry(0.138, 0.134, 0.072);
  const sabatonToeGeo = createFacetedSabatonToeGeometry();

  const makeWarriorLeg = (xOff: number) => {
    const side = Math.sign(xOff);
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.72, 0);

    // Baggy brown leather trousers
    const breeches = register(new THREE.Mesh(thighBreechesGeo, leatherMat));
    legPivot.add(breeches);

    // Articulated Knee Pivot at y = -0.34 (world y = 0.38)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.34, 0);
    legPivot.add(kneePivot);

    // Brown leather behind-knee garter strap + calf sleeve
    const garter = register(new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.016, 6, 10), leatherMat));
    garter.rotation.x = Math.PI / 2;
    garter.position.y = 0.01;
    const calfLeather = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.09, 0.28, 8), leatherMat)
    );
    calfLeather.position.y = -0.14;
    kneePivot.add(garter, calfLeather);

    // Diamond Gold-Rimmed Faceted Steel Knee Poleyn
    const poleynFrame = register(new THREE.Mesh(poleynTrimGeo, trimMat));
    poleynFrame.position.set(0, 0.015, 0.105);
    const poleynCap = register(new THREE.Mesh(poleynGeo, greavesMat));
    poleynCap.position.set(0, 0.015, 0.116);
    kneePivot.add(poleynFrame, poleynCap);

    // Faceted Steel Shin Greave with Gold Top/Ankle Collars + Outer Vertical Spine & Rivets
    const greave = register(new THREE.Mesh(greaveShinGeo, greavesMat));
    kneePivot.add(greave);

    const ankleGoldBand = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.124, 0.032, 8), trimMat)
    );
    ankleGoldBand.position.set(0, -0.265, 0.012);
    const outerGoldEdge = register(new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.032), trimMat));
    outerGoldEdge.position.set(side * 0.12, -0.155, 0.045);
    kneePivot.add(ankleGoldBand, outerGoldEdge);

    for (const ry of [-0.085, -0.235]) {
      const rivet = register(new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), trimMat));
      rivet.position.set(side * 0.085, ry, 0.118);
      kneePivot.add(rivet);
    }

    // Sabaton: Brown Leather Sole + Brown Heel + Gold Instep Band + Faceted Steel Toe-Cap
    // Bottom of sole sits at y = -0.380 local to kneePivot (world y = 0.00)
    const sole = register(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.038, 0.34), leatherMat));
    sole.position.set(0, -0.361, 0.055);
    const heel = register(new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.095, 0.15), leatherMat));
    heel.position.set(0, -0.312, -0.045);
    const instepBand = register(new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.034, 0.065), trimMat));
    instepBand.position.set(0, -0.295, 0.068);
    instepBand.rotation.x = 0.48;

    const sabatonToe = register(new THREE.Mesh(sabatonToeGeo, bootMat));
    sabatonToe.position.set(0, -0.35, 0.075);

    kneePivot.add(sole, heel, instepBand, sabatonToe);

    bodyGroup.add(legPivot);
    return { hip: legPivot, knee: kneePivot };
  };

  const leftLegRig = makeWarriorLeg(-0.21);
  const rightLegRig = makeWarriorLeg(0.21);

  // 2. TORSO: Olive Under-Tunic + Faceted V-Prow Steel Breastplate + Abdomen Lames + Gorget
  const oliveMidriffGeo = createLoftedFacetedShell(
    [
      { y: 0.78, rx: 0.275, rz: 0.215 },
      { y: 0.96, rx: 0.295, rz: 0.232 },
      { y: 1.24, rx: 0.355, rz: 0.258 },
      { y: 1.44, rx: 0.285, rz: 0.215 },
    ],
    10,
    true,
    true
  );
  bodyGroup.add(register(new THREE.Mesh(oliveMidriffGeo, clothMat)));

  // Faceted V-Prow Steel Breastplate
  const breastplateGeo = createLoftedFacetedShell(
    [
      { y: 0.98, rx: 0.315, rz: 0.242, frontBoost: 0.055 },
      { y: 1.15, rx: 0.365, rz: 0.268, frontBoost: 0.092 },
      { y: 1.32, rx: 0.382, rz: 0.272, frontBoost: 0.088 },
      { y: 1.46, rx: 0.292, rz: 0.222, frontBoost: 0.035 },
    ],
    10,
    false,
    false
  );
  bodyGroup.add(register(new THREE.Mesh(breastplateGeo, cuirassMat)));

  // Gold V-Chevron Trim on bottom of breastplate + Brass Chest/Rib Rivets
  for (const side of [-1, 1]) {
    const vTrim = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.055), trimMat));
    vTrim.position.set(side * 0.135, 1.03, 0.262);
    vTrim.rotation.z = side * 0.36;
    vTrim.rotation.y = side * 0.42;
    bodyGroup.add(vTrim);

    // Chest corner rivet + belly lame rivets
    const chestRivet = register(new THREE.Mesh(new THREE.SphereGeometry(0.017, 6, 6), trimMat));
    chestRivet.position.set(side * 0.235, 1.08, 0.245);
    bodyGroup.add(chestRivet);
  }

  // Two Segmented Steel Abdomen Lames below Breastplate (y = 0.92 & y = 0.85)
  for (let l = 0; l < 2; l++) {
    const ly = 0.92 - l * 0.068;
    const lame = register(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.29 - l * 0.008, 0.298 - l * 0.008, 0.058, 10, 1, false),
        cuirassMat
      )
    );
    lame.scale.set(1.06, 1.0, 0.88);
    lame.position.set(0, ly, 0.02);
    bodyGroup.add(lame);

    for (const side of [-1, 1]) {
      const lameRivet = register(new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), trimMat));
      lameRivet.position.set(side * 0.185, ly, 0.245);
      bodyGroup.add(lameRivet);
    }
  }

  // Raised Steel & Gold Gorget Throat Collar
  const gorgetSteel = register(
    new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.242, 0.085, 10), cuirassMat)
  );
  gorgetSteel.position.y = 1.495;
  const gorgetGold = register(
    new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.228, 0.028, 10), trimMat)
  );
  gorgetGold.position.y = 1.535;
  bodyGroup.add(gorgetSteel, gorgetGold);

  // 3. BELT, RECTANGULAR GOLD BUCKLE & LEFT-HIP LEATHER POUCH WITH DIAMOND CLASP
  const beltStrap = register(
    new THREE.Mesh(new THREE.CylinderGeometry(0.296, 0.304, 0.09, 10), leatherMat)
  );
  beltStrap.scale.set(1.08, 1, 0.86);
  beltStrap.position.y = 0.775;
  bodyGroup.add(beltStrap);

  // Rectangular Gold Frame Buckle at Center Front
  const buckleOuter = register(new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.1, 0.042), beltMat));
  buckleOuter.position.set(0, 0.775, 0.268);
  const buckleInner = register(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.056, 0.046), leatherMat));
  buckleInner.position.set(0, 0.775, 0.27);
  bodyGroup.add(buckleOuter, buckleInner);

  // Chunky Brown Leather Hip Pouch on Hero's Left Hip (+X = viewer's right in front view)
  const pouchGroup = new THREE.Group();
  pouchGroup.position.set(0.32, 0.68, 0.06);
  pouchGroup.rotation.y = 0.28;
  pouchGroup.rotation.z = -0.1;
  const pouchBody = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.105), leatherMat));
  const pouchFlap = register(new THREE.Mesh(new THREE.BoxGeometry(0.146, 0.075, 0.115), leatherMat));
  pouchFlap.position.set(0, 0.048, 0.008);
  const pouchClasp = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), beltMat));
  pouchClasp.scale.set(0.95, 1.15, 0.55);
  pouchClasp.position.set(0, 0.015, 0.068);
  pouchGroup.add(pouchBody, pouchFlap, pouchClasp);
  bodyGroup.add(pouchGroup);

  // 4. SPLIT OLIVE SURCOAT WITH GOLD TRIM + LAYERED STEEL HIP TASSETS
  const buildSurcoatFlap = (side: -1 | 1, isFront: boolean) => {
    const zPos = isFront ? 0.235 : -0.22;
    const flapShape = new THREE.Shape();
    flapShape.moveTo(0.015 * side, 0);
    flapShape.lineTo(0.21 * side, 0);
    flapShape.lineTo(0.25 * side, -0.32);
    flapShape.lineTo(0.08 * side, -0.32);
    flapShape.lineTo(0.015 * side, -0.14);
    flapShape.closePath();

    const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
      depth: 0.032,
      bevelEnabled: false,
    });
    const flap = register(new THREE.Mesh(flapGeo, clothMat));
    flap.position.set(0, 0.74, zPos);
    flap.rotation.x = isFront ? -0.14 : 0.16;

    // Gold border strip along bottom, outer edge & inner V-notch edge
    const bottomTrim = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.04), trimMat));
    bottomTrim.position.set(side * 0.165, 0.43, zPos + (isFront ? 0.058 : -0.058));
    const outerTrim = register(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.32, 0.042), trimMat));
    outerTrim.position.set(side * 0.232, 0.58, zPos + (isFront ? 0.036 : -0.036));
    outerTrim.rotation.z = side * 0.12;
    outerTrim.rotation.x = isFront ? -0.14 : 0.16;
    const notchTrim = register(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.19, 0.042), trimMat));
    notchTrim.position.set(side * 0.048, 0.515, zPos + (isFront ? 0.045 : -0.045));
    notchTrim.rotation.z = side * 0.34;
    notchTrim.rotation.x = isFront ? -0.14 : 0.16;
    bodyGroup.add(flap, bottomTrim, outerTrim, notchTrim);
  };
  buildSurcoatFlap(-1, true);
  buildSurcoatFlap(1, true);
  buildSurcoatFlap(-1, false);
  buildSurcoatFlap(1, false);

  // Double Overlapping Faceted Steel Hip Tassets with Gold Trim & Rivets (left & right flanks)
  for (const side of [-1, 1]) {
    for (let t = 0; t < 2; t++) {
      const tGroup = new THREE.Group();
      tGroup.position.set(side * (0.29 + t * 0.024), 0.67 - t * 0.095, 0.0);
      tGroup.rotation.z = side * (0.22 + t * 0.06);

      const plate = register(new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.11, 0.34), cuirassMat));
      const goldEdge = register(new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.028, 0.345), trimMat));
      goldEdge.position.y = -0.046;
      const tRivet = register(new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), trimMat));
      tRivet.position.set(side * 0.028, 0.01, 0.115);

      tGroup.add(plate, goldEdge, tRivet);
      bodyGroup.add(tGroup);
    }
  }

  // 5. SCULPTED FACETED WINGED PAULDRONS WITH HAUTE-PIECE COLLAR, GOLD RIMS, RIVETS & OLIVE CUFFS
  const buildWarriorPauldronCowl = (w: number, h: number, d: number): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(-d * 0.5, -h * 0.24);
    shape.lineTo(-d * 0.36, h * 0.44);
    shape.lineTo(0, h * 0.66); // crisp central dorsal shoulder ridge
    shape.lineTo(d * 0.36, h * 0.44);
    shape.lineTo(d * 0.5, -h * 0.24);
    shape.lineTo(d * 0.26, -h * 0.04);
    shape.lineTo(0, -h * 0.14);
    shape.lineTo(-d * 0.26, -h * 0.04);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: w,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.018,
      bevelThickness: 0.02,
    });
    geo.translate(0, 0, -w * 0.5);
    geo.rotateY(Math.PI / 2);
    return geo;
  };

  const warriorCowlGeo = buildWarriorPauldronCowl(0.24, 0.2, 0.34);
  const warriorSubLameGeo = buildWarriorPauldronCowl(0.11, 0.1, 0.28);

  const hauteShape = new THREE.Shape();
  hauteShape.moveTo(-0.14, 0);
  hauteShape.lineTo(-0.09, 0.14);
  hauteShape.lineTo(0, 0.175);
  hauteShape.lineTo(0.09, 0.14);
  hauteShape.lineTo(0.14, 0);
  hauteShape.closePath();
  const hauteGeo = new THREE.ExtrudeGeometry(hauteShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.007,
    bevelThickness: 0.007,
  });
  hauteGeo.translate(0, 0, -0.015);
  hauteGeo.rotateY(Math.PI / 2);

  for (const side of [-1, 1]) {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.43, 1.39, 0);
    pGroup.rotation.z = -side * 0.38;

    // 1. Main faceted steel wing cowl + central dorsal crest ridge
    const cap = register(new THREE.Mesh(warriorCowlGeo, pauldronMat));
    cap.position.set(side * 0.025, 0.02, 0);
    cap.rotation.z = -side * 0.14;
    const dorsalRidge = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.042), trimMat));
    dorsalRidge.position.set(side * 0.025, 0.135, 0);
    dorsalRidge.rotation.z = -side * 0.16;
    pGroup.add(cap, dorsalRidge);

    // 2. Upturned gold-trimmed neck haute-piece guard
    const hautePlate = register(new THREE.Mesh(hauteGeo, pauldronMat));
    hautePlate.position.set(-side * 0.105, 0.09, 0);
    hautePlate.rotation.z = side * 0.26;
    const hauteGold = register(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.26), trimMat));
    hauteGold.position.set(-side * 0.125, 0.19, 0);
    hauteGold.rotation.z = side * 0.26;
    pGroup.add(hautePlate, hauteGold);

    // 3. Thick beveled lower gold rim framing outer, front, and back wing edges
    const outerGold = register(new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.036, 0.35), trimMat));
    outerGold.position.set(side * 0.16, -0.025, 0);
    pGroup.add(outerGold);
    for (const fz of [-0.16, 0.16]) {
      const flankGold = register(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.03, 0.032), trimMat));
      flankGold.position.set(side * 0.035, 0.0, fz);
      flankGold.rotation.z = -side * 0.14;
      pGroup.add(flankGold);
    }

    // 4. Prominent Brass Rivets on front facet of pauldron
    for (const [rx, ry, rz] of [
      [-side * 0.035, 0.085, 0.155],
      [side * 0.075, 0.025, 0.165],
    ]) {
      const riv = register(new THREE.Mesh(new THREE.SphereGeometry(0.019, 6, 6), trimMat));
      riv.position.set(rx, ry, rz);
      pGroup.add(riv);
    }

    // 5. Two stepped articulated faceted sub-lames with gold lower borders
    for (let l = 0; l < 2; l++) {
      const sc = 1 - l * 0.12;
      const subLame = register(new THREE.Mesh(warriorSubLameGeo, pauldronMat));
      subLame.scale.set(sc, 0.85, sc);
      subLame.position.set(side * (0.042 - l * 0.015), -0.068 - l * 0.056, 0);
      subLame.rotation.z = -side * 0.22;
      const subGold = register(new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.27 * sc), trimMat));
      subGold.position.set(side * (0.1 - l * 0.016), -0.09 - l * 0.056, 0);
      pGroup.add(subLame, subGold);
    }

    // 6. Olive-green cloth sleeve cuff with gold trim beneath pauldron
    const oliveCuff = register(new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.16, 0.085, 8), clothMat));
    oliveCuff.position.set(side * 0.015, -0.175, 0);
    const cuffTrim = register(new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.166, 0.024, 8), trimMat));
    cuffTrim.position.set(side * 0.015, -0.208, 0);
    pGroup.add(oliveCuff, cuffTrim);

    bodyGroup.add(pGroup);
  }

  // 6. HEAD & FACETED WINGED KNIGHT HELMET
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.69;

  const innerHead = register(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x09080c, roughness: 0.95 })
    )
  );
  headGroup.add(innerHead);

  const helmVisualGroup = buildWarriorWingedHelmet(helmMat, trimMat, visorSlitMat, register);
  headGroup.add(helmVisualGroup);
  bodyGroup.add(headGroup);

  // Subtle dark-olive battle cloak at back (keeps silhouette faithful without obscuring front/side view)
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.44, -0.25);
  const capeMesh = register(
    new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.85, 0.028), clothMat)
  );
  capeMesh.position.y = -0.43;
  capeMesh.rotation.x = 0.14;
  capePivot.add(capeMesh);
  bodyGroup.add(capePivot);

  // 7. ARMS: Brown Leather Sleeves + Gold-Trimmed Steel Vambraces + Articulated Steel Gauntlets
  const buildWarriorArm = (parentArm: THREE.Group, side: -1 | 1) => {
    const upperSleeve = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.27, 8), leatherMat)
    );
    upperSleeve.position.y = -0.14;

    // Tapered faceted steel vambrace
    const vambrace = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.088, 0.24, 8), armorMat)
    );
    vambrace.position.y = -0.35;

    // Gold elbow & wrist bands + outer gold seam + 2 rivets
    const elbowBand = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.112, 0.028, 8), trimMat)
    );
    elbowBand.position.y = -0.235;
    const wristBand = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.09, 0.028, 8), trimMat)
    );
    wristBand.position.y = -0.46;
    const outerSeam = register(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.22, 0.032), trimMat));
    outerSeam.position.set(side * 0.095, -0.35, 0);

    for (const ry of [-0.295, -0.405]) {
      const riv = register(new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), trimMat));
      riv.position.set(side * 0.085, ry, 0.068);
      parentArm.add(riv);
    }

    // Articulated faceted steel gauntlet (backplate + fingers + thumb)
    const handPlate = register(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.12), armorMat));
    handPlate.position.y = -0.525;
    const fingers = register(new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.075, 0.095), armorMat));
    fingers.position.set(0, -0.59, 0.01);
    const thumb = register(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.045), armorMat));
    thumb.position.set(-side * 0.062, -0.555, 0.05);

    parentArm.add(
      upperSleeve,
      vambrace,
      elbowBand,
      wristBand,
      outerSeam,
      handPlate,
      fingers,
      thumb
    );
  };

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48, 1.36, 0);
  buildWarriorArm(leftArm, -1);

  // Matching Faceted Steel & Gold Heater Shield on Left Forearm
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.24, 0.3);
  shieldShape.lineTo(0.24, 0.3);
  shieldShape.lineTo(0.26, 0.02);
  shieldShape.lineTo(0.17, -0.22);
  shieldShape.lineTo(0, -0.36);
  shieldShape.lineTo(-0.17, -0.22);
  shieldShape.lineTo(-0.26, 0.02);
  shieldShape.closePath();

  const shieldBodyGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.012,
  });
  shieldBodyGeo.center();
  const shieldGroup = new THREE.Group();
  shieldGroup.rotation.y = -Math.PI * 0.42;
  shieldGroup.rotation.z = 0.14;
  shieldGroup.position.set(-0.12, -0.4, 0.14);

  const shieldPlate = register(new THREE.Mesh(shieldBodyGeo, armorMat));
  const shieldRim = register(new THREE.Mesh(shieldBodyGeo, trimMat));
  shieldRim.scale.set(1.08, 1.07, 0.72);
  shieldRim.position.z = -0.012;
  const shieldBoss = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), trimMat));
  shieldBoss.scale.set(0.9, 1.15, 0.65);
  shieldBoss.position.z = 0.042;
  shieldGroup.add(shieldRim, shieldPlate, shieldBoss);
  leftArm.add(shieldGroup);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.48, 1.36, 0);
  buildWarriorArm(rightArm, 1);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.54, 0.08);
  rightArm.add(weaponPivot);

  const builtWeapon = buildEquippedWeaponGroup(null, 'warrior', textures);
  weaponPivot.add(builtWeapon.group);
  bodyGroup.add(rightArm);

  return {
    root,
    bodyGroup,
    leftLeg: leftLegRig.hip,
    rightLeg: rightLegRig.hip,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    leftArm,
    rightArm,
    weaponPivot,
    cape: capePivot,
    hitMeshes,
    equipMaterials: {
      weapon: builtWeapon.baseMats,
      helmet: [helmMat, trimMat],
      armor: [cuirassMat, pauldronMat],
      greaves: [greavesMat],
      boots: [bootMat],
      belt: [beltMat],
    },
    weaponAccentMaterials: builtWeapon.accentMats,
    equipAccentMaterials: [glowMat],
    headGroup,
    helmVisualGroup,
    classHelmMats: {
      helm: helmMat,
      trim: helmTrimMat,
      glow: glowMat,
    },
    armorBaseMaterials: {
      armor: armorMat,
      trim: trimMat,
      cloth: clothMat,
      leather: leatherMat,
      boneTrim: boneTrimMat,
      glow: glowMat,
    },
  };
}
