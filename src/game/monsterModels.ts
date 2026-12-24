import {sizeHeldParts} from './weaponProportions';
import * as THREE from 'three';
import {
  ArticulatedActor,
  EnemyKind,
  addShadow,
  createAngularWingGeometry,
  createJaggedCleaverGeometry,
  createTatteredClothGeometry,
  createWorldHpBar,
} from './models';
import { DungeonTextureSet } from './textures';

export type RegularMonsterKind = Exclude<EnemyKind, 'boss'>;

interface MonsterContext {
  bodyGroup: THREE.Group;
  textures: DungeonTextureSet;
  register: (m: THREE.Mesh, cast?: boolean) => THREE.Mesh;
  mat: (
    color: number,
    map?: THREE.Texture | null,
    bumpMap?: THREE.Texture | null,
    opts?: {
      metalness?: number;
      roughness?: number;
      bumpScale?: number;
      side?: THREE.Side;
      emissive?: number;
      emissiveIntensity?: number;
    }
  ) => THREE.MeshStandardMaterial;
  glowMat: (color: number, intensity?: number) => THREE.MeshStandardMaterial;
}

const BASE_SCALES: Record<RegularMonsterKind, number> = {
  skeleton: 1.04,
  knight: 1.32,
  wraith: 1.12,
  brute: 1.42,
  goblin: 0.88,
  ratman: 0.94,
  kobold: 0.92,
  ogre: 1.48,
  spider: 1.04,
  beetle: 1.12,
  imp: 1.0,
  wolf: 1.06,
  bear: 1.24,
  demon: 1.47,
  golem: 1.46,
  gargoyle: 1.16,
  sentinel: 1.22,
  mimic: 1.08,
  mushroom: 1.24,
  toad: 1.14,
  leshy: 1.32,
  cultist: 1.14,
};

function makeHumanoidRig(
  ctx: MonsterContext,
  cfg: {
    legSep?: number;
    hipY?: number;
    legTopR?: number;
    legBotR?: number;
    bootW?: number;
    armX?: number;
    armY?: number;
    armTopR?: number;
    armBotR?: number;
    legMat: THREE.Material;
    bootMat: THREE.Material;
    armMat: THREE.Material;
    cuffMat: THREE.Material;
  }
) {
  const { bodyGroup, register } = ctx;
  const hipY = cfg.hipY ?? 0.64;
  const sep = cfg.legSep ?? 0.2;
  const rTop = cfg.legTopR ?? 0.1;
  const rBot = cfg.legBotR ?? 0.08;
  const bW = cfg.bootW ?? 0.18;

  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, hipY, 0);
    const thighH = Math.max(0.18, hipY * 0.5);
    const shinH = Math.max(0.16, hipY * 0.46);
    const thigh = register(
      new THREE.Mesh(new THREE.CylinderGeometry(rTop, (rTop + rBot) * 0.5, thighH, 7), cfg.legMat)
    );
    thigh.position.y = -thighH * 0.5;

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -thighH + 0.02, 0);
    const knee = register(
      new THREE.Mesh(new THREE.OctahedronGeometry(rTop * 0.92, 0), cfg.cuffMat)
    );
    knee.position.set(0, 0, rTop * 0.72);
    const shin = register(
      new THREE.Mesh(new THREE.CylinderGeometry((rTop + rBot) * 0.5, rBot, shinH, 5), cfg.legMat)
    );
    shin.position.y = -shinH * 0.5;
    const boot = register(new THREE.Mesh(new THREE.BoxGeometry(bW, 0.18, bW * 1.45), cfg.bootMat));
    const ankle=new THREE.Group();ankle.position.set(0,-(hipY-thighH)-.02+.09,0);
    boot.position.set(0,0,.05);ankle.add(boot);
    kneeGroup.add(knee, shin, ankle);
    leg.add(thigh, kneeGroup);
    bodyGroup.add(leg);
    return { leg, knee: kneeGroup, ankle };
  };

  const leftLegRig = makeLeg(-sep);
  const rightLegRig = makeLeg(sep);
  const leftLeg = leftLegRig.leg;
  const rightLeg = rightLegRig.leg;
  const leftKnee = leftLegRig.knee;
  const rightKnee = rightLegRig.knee;

  const armX = cfg.armX ?? 0.4;
  const armY = cfg.armY ?? 1.32;
  const aTop = cfg.armTopR ?? 0.08;
  const aBot = cfg.armBotR ?? 0.065;

  function armRig(s:number){
    const arm=new THREE.Group();arm.position.set(s*armX,armY,0);
    const upper=register(new THREE.Mesh(new THREE.CylinderGeometry(aTop,aBot,.28,7),cfg.armMat));upper.position.y=-.13;arm.add(upper);
    const elbow=new THREE.Group();elbow.position.y=-.265;arm.add(elbow);
    const joint=register(new THREE.Mesh(new THREE.SphereGeometry(aBot*1.15,7,5),cfg.armMat));elbow.add(joint);
    const fore=register(new THREE.Mesh(new THREE.CylinderGeometry(aBot*1.15,aBot,.24,7),cfg.armMat));fore.position.y=-.12;elbow.add(fore);
    const cuff=register(new THREE.Mesh(new THREE.CylinderGeometry(aBot*1.35,aBot*1.25,.13,7),cfg.cuffMat));cuff.position.y=-.17;elbow.add(cuff);
    const fist=register(new THREE.Mesh(new THREE.DodecahedronGeometry(aBot*1.35,0),cfg.armMat));fist.position.set(0,-.25,.04);elbow.add(fist);
    bodyGroup.add(arm);return {arm,elbow};
  }
  const l=armRig(-1),r=armRig(1),leftArm=l.arm,rightArm=r.arm;
  const weaponPivot=new THREE.Group();weaponPivot.position.set(0,-.25,.04);r.elbow.add(weaponPivot);
  return {leftLeg,rightLeg,leftKnee,rightKnee,leftAnkle:leftLegRig.ankle,rightAnkle:rightLegRig.ankle,leftArm,rightArm,leftElbow:l.elbow,rightElbow:r.elbow,weaponPivot};
}

// 01: Skeleton Spearman (round red/iron shield + leaf spear + crimson sash)
function buildSkeleton(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const boneMat = mat(0xb8ad98, textures.boneColor, textures.boneBump, { roughness: 0.8 });
  const woodMat = mat(0x5a3e28, textures.woodColor, textures.woodBump, { roughness: 0.88 });
  const ironMat = mat(0x636870, textures.metalColor, textures.metalBump, {
    metalness: 0.72,
    roughness: 0.42,
  });
  const crimsonCloth = mat(0x7c2928, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const darkVoid = mat(0x161214, null, null, { roughness: 0.98 });
  const eyeGlow = glowMat(0xd6482b, 1.45);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.18,
    hipY: 0.64,
    legTopR: 0.064,
    legBotR: 0.048,
    bootW: 0.13,
    armX: 0.36,
    armY: 1.32,
    armTopR: 0.056,
    armBotR: 0.045,
    legMat: boneMat,
    bootMat: boneMat,
    armMat: boneMat,
    cuffMat: woodMat,
  });

  // Spine, rib arches, sternum & pelvis
  const spine = register(new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.72, 5), boneMat));
  spine.position.y = 1.04;
  bodyGroup.add(spine);
  for (let r = 0; r < 4; r++) {
    const w = 0.22 - r * 0.022;
    const yPos = 1.28 - r * 0.1;
    for (const sx of [-1, 1]) {
      const rib = register(new THREE.Mesh(new THREE.BoxGeometry(w, 0.048, 0.16), boneMat));
      rib.position.set(sx * w * 0.45, yPos, 0.03);
      rib.rotation.set(0, -sx * 0.25, sx * 0.2);
      bodyGroup.add(rib);
    }
  }
  const sternum = register(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.07), boneMat));
  sternum.position.set(0, 1.15, 0.12);
  const pelvis = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.18, 5), boneMat));
  pelvis.position.y = 0.72;
  bodyGroup.add(sternum, pelvis);

  // Crimson chest sash & tattered loincloth
  const sash = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.32), crimsonCloth));
  sash.position.set(0, 1.08, 0.02);
  sash.rotation.z = 0.56;
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.09, 6), woodMat));
  belt.position.y = 0.75;
  const loinF = register(new THREE.Mesh(createTatteredClothGeometry(0.28, 0.52, 0.85), crimsonCloth));
  loinF.position.set(0, 0.5, 0.18);
  const loinB = register(new THREE.Mesh(createTatteredClothGeometry(0.3, 0.54, 0.9), crimsonCloth));
  loinB.position.set(0, 0.49, -0.18);
  loinB.rotation.y = Math.PI;
  bodyGroup.add(sash, belt, loinF, loinB);

  // Skull cranium, sockets & jaw
  const skull = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), boneMat));
  skull.scale.set(0.95, 1.05, 1.08);
  skull.position.set(0, 1.66, 0.03);
  const jaw = register(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.1, 0.19), boneMat));
  jaw.position.set(0, 1.5, 0.07);
  const sockGeo = new THREE.BoxGeometry(0.07, 0.055, 0.05);
  for (const sx of [-1, 1]) {
    const sock = register(new THREE.Mesh(sockGeo, darkVoid));
    sock.position.set(sx * 0.068, 1.65, 0.18);
    const glint = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), eyeGlow), false);
    glint.position.set(sx * 0.068, 1.65, 0.2);
    bodyGroup.add(sock, glint);
  }
  bodyGroup.add(skull, jaw);

  // Battered crimson & iron round shield on leftArm
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.1, -0.36, 0.16);
  const shieldRim = register(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.055, 8), ironMat));
  shieldRim.rotation.x = Math.PI / 2;
  const shieldFace = register(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.062, 8), crimsonCloth));
  shieldFace.rotation.x = Math.PI / 2;
  const shieldBoss = register(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.13, 6), ironMat));
  shieldBoss.rotation.x = Math.PI / 2;
  shieldBoss.position.z = 0.06;
  shieldGroup.add(shieldRim, shieldFace, shieldBoss);
  rig.leftArm.add(shieldGroup);

  // Wooden spear with steel leaf blade on right weaponPivot
  const shaft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 1.88, 6), woodMat));
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(0, 0.02, 0.44);
  const spearHead = register(new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.44, 4), ironMat));
  spearHead.scale.set(0.6, 1.0, 1.2);
  spearHead.rotation.x = Math.PI / 2;
  spearHead.position.set(0, 0.02, 1.52);
  rig.weaponPivot.add(shaft, spearHead);

  return rig;
}

// 02: Fallen Dark Knight (dark charcoal plate, gold cross trim, red tabard, jagged sword)
function buildKnight(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const darkPlate = mat(0x363a42, textures.metalColor, textures.metalBump, {
    metalness: 0.78,
    roughness: 0.38,
  });
  const goldTrim = mat(0xbb914a, textures.warriorGoldColor, textures.metalBump, {
    metalness: 0.8,
    roughness: 0.34,
  });
  const crimsonCloth = mat(0x6d2628, textures.clothColor, textures.clothBump, {
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const leatherMat = mat(0x4a3123, textures.warriorLeatherColor, textures.clothBump, { roughness: 0.82 });
  const visorGlow = glowMat(0xea580c, 1.65);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.21,
    hipY: 0.66,
    legTopR: 0.12,
    legBotR: 0.09,
    bootW: 0.19,
    armX: 0.44,
    armY: 1.36,
    armTopR: 0.092,
    armBotR: 0.075,
    legMat: darkPlate,
    bootMat: darkPlate,
    armMat: darkPlate,
    cuffMat: goldTrim,
  });

  // Faceted cuirass + keel + gold cross trim
  const chest = register(new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.27, 0.78, 6), darkPlate));
  chest.position.y = 1.1;
  const keel = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.5, 0.24), darkPlate));
  keel.position.set(0, 1.16, 0.16);
  keel.rotation.y = Math.PI / 4;
  const crossV = register(new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.42, 0.06), goldTrim));
  crossV.position.set(0, 1.16, 0.31);
  const crossH = register(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.055, 0.06), goldTrim));
  crossH.position.set(0, 1.24, 0.3);
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.12, 6), leatherMat));
  belt.position.y = 0.74;
  const buckle = register(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.08), goldTrim));
  buckle.position.set(0, 0.74, 0.28);
  const tabard = register(new THREE.Mesh(createTatteredClothGeometry(0.36, 0.66, 0.9), crimsonCloth));
  tabard.position.set(0, 0.48, 0.24);
  bodyGroup.add(chest, keel, crossV, crossH, belt, buckle, tabard);

  // Flared pointed pauldrons with gold rim
  for (const sx of [-1, 1]) {
    const pauldron = register(new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.3, 5), darkPlate));
    pauldron.position.set(sx * 0.46, 1.46, 0);
    pauldron.rotation.z = -sx * 0.55;
    const pSpike = register(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.24, 4), goldTrim));
    pSpike.position.set(sx * 0.56, 1.62, 0);
    pSpike.rotation.z = -sx * 0.35;
    bodyGroup.add(pauldron, pSpike);
  }

  // Pointed slotted knight helm
  const helm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.38, 6), darkPlate));
  helm.position.set(0, 1.66, 0.02);
  const faceplate = register(new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.32, 4), darkPlate));
  faceplate.rotation.x = Math.PI / 2;
  faceplate.position.set(0, 1.63, 0.16);
  const crest = register(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.36), goldTrim));
  crest.position.set(0, 1.86, 0);
  const visor = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.08), visorGlow), false);
  visor.position.set(0, 1.67, 0.26);
  bodyGroup.add(helm, faceplate, crest, visor);

  // Tattered cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.44, -0.25);
  const capeMesh = register(new THREE.Mesh(createTatteredClothGeometry(0.72, 1.08, 1.18), crimsonCloth));
  capeMesh.position.y = -0.54;
  capeMesh.rotation.x = 0.16;
  capePivot.add(capeMesh);
  bodyGroup.add(capePivot);

  // Jagged blood-tipped greatsword
  const blade = register(new THREE.Mesh(createJaggedCleaverGeometry(), darkPlate));
  blade.scale.set(0.92, 1.22, 1.0);
  blade.rotation.x = Math.PI / 2;
  blade.position.set(0, 0.04, 0.65);
  const guard = register(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), goldTrim));
  guard.position.set(0, 0.03, 0.06);
  const bloodTip = register(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.28), crimsonCloth));
  bloodTip.position.set(0, 0.04, 1.12);
  const hilt=register(new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,.23,8),darkPlate));
  hilt.rotation.x=Math.PI/2;hilt.position.set(0,.02,-.04);
  rig.weaponPivot.add(blade,guard,bloodTip,hilt);

  return { ...rig, cape: capePivot };
}

// 03: Abyssal Wraith (floating teal-slate tattered shroud + bony clawed hands)
function buildWraith(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const shroudMat = mat(0x415b5f, textures.clothColor, textures.clothBump, {
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const darkInner = mat(0x111519, textures.clothColor, null, {
    roughness: 0.98,
    side: THREE.DoubleSide,
  });
  const clawBoneMat = mat(0x9d998d, textures.boneColor, textures.boneBump, { roughness: 0.78 });
  const eyeGlow = glowMat(0x67e8f9, 1.4);

  // Floating hem flaps act as leg pivots so striding gently billows the lower shroud
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.85, 0);
  const lHem = register(new THREE.Mesh(createTatteredClothGeometry(0.38, 0.74, 1.22), shroudMat));
  lHem.position.set(0, -0.35, 0.08);
  leftLeg.add(lHem);
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.85, 0);
  const rHem = register(new THREE.Mesh(createTatteredClothGeometry(0.38, 0.74, 1.22), shroudMat));
  rHem.position.set(0, -0.35, -0.08);
  rHem.rotation.y = Math.PI;
  rightLeg.add(rHem);
  bodyGroup.add(rightLeg);

  // Hovering core shroud + jagged overlapping lower cape points
  const core = register(new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 6), shroudMat));
  core.position.y = 1.08;
  bodyGroup.add(core);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const flap = register(new THREE.Mesh(createTatteredClothGeometry(0.32, 0.88, 0.55), shroudMat));
    flap.position.set(Math.sin(a) * 0.28, 0.66, Math.cos(a) * 0.28);
    flap.rotation.y = a;
    flap.rotation.x = 0.14;
    bodyGroup.add(flap);
  }

  // Deep pointed hood & dark void face
  const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 5), shroudMat));
  hood.position.set(0, 1.72, 0.02);
  hood.rotation.x = 0.2;
  const cowlBack = register(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 5), shroudMat));
  cowlBack.position.set(0, 1.66, -0.14);
  cowlBack.rotation.x = -0.75;
  const faceVoid = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), darkInner));
  faceVoid.position.set(0, 1.61, 0.11);
  bodyGroup.add(hood, cowlBack, faceVoid);
  for (const sx of [-1, 1]) {
    const e = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), eyeGlow), false);
    e.position.set(sx * 0.055, 1.61, 0.22);
    bodyGroup.add(e);
  }

  // Wide flared tattered sleeves + long clawed bony hands
  const buildSleeveArm = (xSign: number) => {
    const arm = new THREE.Group();
    arm.position.set(xSign * 0.36, 1.38, 0);
    const sleeve = register(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.66, 5), shroudMat));
    sleeve.position.set(xSign * 0.08, -0.26, 0.04);
    sleeve.rotation.z = -xSign * 0.38;
    const palm = register(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.09), clawBoneMat));
    palm.position.set(xSign * 0.16, -0.56, 0.08);
    arm.add(sleeve, palm);
    for (let c = -1; c <= 1; c++) {
      const x=xSign*(.16+c*.03);
      const path=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,-.61,.10+c*.02),new THREE.Vector3(x,-.77,.12+c*.02),new THREE.Vector3(x,-.75,.22+c*.02));
      const claw=register(new THREE.Mesh(new THREE.TubeGeometry(path,6,.018,5,false),clawBoneMat));
      arm.add(claw);
    }
    bodyGroup.add(arm);
    return arm;
  };
  const leftArm = buildSleeveArm(-1);
  const rightArm = buildSleeveArm(1);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0.16, -0.58, 0.12);
  rightArm.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot };
}

// 04: Flesh Jailer / Butcher (stitched purple hulk, iron cage helmet, key ring, cuffs)
function buildBrute(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const fleshMat = mat(0x9a7e88, textures.stitchedFleshColor, textures.clothBump, {
    roughness: 0.78,
  });
  const ironMat = mat(0x4b4f56, textures.metalColor, textures.metalBump, {
    metalness: 0.75,
    roughness: 0.44,
  });
  const brassMat = mat(0xb58d46, textures.warriorGoldColor, textures.metalBump, {
    metalness: 0.82,
    roughness: 0.34,
  });
  const leatherMat = mat(0x4f3526, textures.warriorLeatherColor, textures.clothBump, { roughness: 0.85 });
  const apronMat = mat(0x8e7447, textures.clothColor, textures.clothBump, {
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const voidMat = mat(0x120d10, null, null, { roughness: 0.98 });
  const eyeGlow = glowMat(0xdc2626, 1.4);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.28,
    hipY: 0.64,
    legTopR: 0.17,
    legBotR: 0.14,
    bootW: 0.25,
    armX: 0.56,
    armY: 1.32,
    armTopR: 0.15,
    armBotR: 0.14,
    legMat: fleshMat,
    bootMat: leatherMat,
    armMat: fleshMat,
    cuffMat: leatherMat,
  });

  // Heavy hunched stitched torso
  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.84, 6), fleshMat));
  torso.scale.set(1.16, 1.0, 0.92);
  torso.position.y = 1.1;
  const hunch = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), fleshMat));
  hunch.scale.set(1.2, 0.82, 0.95);
  hunch.position.set(0, 1.44, -0.08);
  const strap = register(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.94, 0.62), leatherMat));
  strap.position.set(0, 1.15, 0.02);
  strap.rotation.z = 0.54;
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.14, 6), leatherMat));
  belt.position.y = 0.74;
  const buckle = register(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.09), brassMat));
  buckle.position.set(0, 0.74, 0.34);
  const apron = register(new THREE.Mesh(createTatteredClothGeometry(0.46, 0.56, 0.95), apronMat));
  apron.position.set(0, 0.48, 0.32);
  bodyGroup.add(torso, hunch, strap, belt, buckle, apron);

  // Giant brass ring of 3 prison keys on left hip
  const keyRing = register(new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 5, 8), brassMat));
  keyRing.position.set(0.3, 0.64, 0.24);
  keyRing.rotation.y = Math.PI * 0.35;
  bodyGroup.add(keyRing);
  for (let k = -1; k <= 1; k++) {
    const keyShaft = register(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.025), brassMat));
    keyShaft.position.set(0.3 + k * 0.045, 0.46, 0.26);
    keyShaft.rotation.z = k * 0.12;
    bodyGroup.add(keyShaft);
  }

  // Iron cage helmet hunched forward over head
  const cageGroup = new THREE.Group();
  cageGroup.position.set(0, 1.56, 0.14);
  const innerHead = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), voidMat));
  const cageTop = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.08, 6), ironMat));
  cageTop.position.y = 0.17;
  const cageRing = register(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 6), ironMat));
  cageRing.position.y = -0.14;
  cageGroup.add(innerHead, cageTop, cageRing);
  for (const bx of [-0.15, -0.05, 0.05, 0.15]) {
    const barF = register(new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.34, 0.03), ironMat));
    barF.position.set(bx, 0, 0.21);
    cageGroup.add(barF);
  }
  for (const sx of [-1, 1]) {
    const barS = register(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.03), ironMat));
    barS.position.set(sx * 0.21, 0, 0);
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), eyeGlow), false);
    eye.position.set(sx * 0.06, 0.03, 0.14);
    cageGroup.add(barS, eye);
  }
  bodyGroup.add(cageGroup);

  // Studded wrist cuffs & heavy butcher cleaver
  const cleaver = register(new THREE.Mesh(createJaggedCleaverGeometry(), ironMat));
  cleaver.scale.set(1.15, 0.95, 1.1);
  cleaver.rotation.x = Math.PI / 2;
  cleaver.position.set(0, 0.02, 0.52);
  const grip=register(new THREE.Mesh(new THREE.CylinderGeometry(.042,.042,.28,8),ironMat));
  grip.rotation.x=Math.PI/2;grip.position.set(0,.02,-.035);
  rig.weaponPivot.add(cleaver,grip);

  return rig;
}

// 05: Goblin Scavenger (hooked nose, wide pointed ears + gold earring, burgundy hood, backpack, cleaver)
function buildGoblin(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const skinMat = mat(0x7c8a52, textures.goblinSkinColor, textures.clothBump, { roughness: 0.78 });
  const tunicMat = mat(0x6e2a2c, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const packMat = mat(0x5b3f2b, textures.warriorLeatherColor, textures.clothBump, { roughness: 0.85 });
  const steelMat = mat(0x757b82, textures.metalColor, textures.metalBump, {
    metalness: 0.72,
    roughness: 0.44,
  });
  const goldMat = mat(0xc79d4a, textures.warriorGoldColor, textures.metalBump, {
    metalness: 0.82,
    roughness: 0.34,
  });
  const eyeGlow = glowMat(0xeab308, 1.65);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.17,
    hipY: 0.54,
    legTopR: 0.075,
    legBotR: 0.056,
    bootW: 0.17,
    armX: 0.34,
    armY: 1.18,
    armTopR: 0.062,
    armBotR: 0.052,
    legMat: skinMat,
    bootMat: skinMat,
    armMat: skinMat,
    cuffMat: packMat,
  });

  // Hunched narrow torso, burgundy tunic & belt pouches
  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.2, 0.64, 5), tunicMat));
  torso.position.y = 0.92;
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.1, 5), packMat));
  belt.position.y = 0.66;
  const buckle = register(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), goldMat));
  buckle.position.set(0, 0.66, 0.21);
  const skirt = register(new THREE.Mesh(createTatteredClothGeometry(0.32, 0.46, 0.9), tunicMat));
  skirt.position.set(0, 0.45, 0.17);
  const backpack = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), packMat));
  backpack.scale.set(1.0, 1.15, 0.82);
  backpack.position.set(0, 1.0, -0.25);
  bodyGroup.add(torso, belt, buckle, skirt, backpack);

  // Goblin head: hood + long hooked nose + wide pointed ears + gold earring
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.19, 0), skinMat));
  head.position.set(0, 1.4, 0.06);
  const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 5), tunicMat));
  hood.position.set(0, 1.54, 0.0);
  hood.rotation.x = -0.22;
  const nose = register(new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 4), skinMat));
  nose.position.set(0, 1.38, 0.26);
  nose.rotation.x = Math.PI * 0.62;
  for (const sx of [-1, 1]) {
    const ear = register(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), skinMat));
    ear.position.set(sx * 0.26, 1.42, 0.02);
    ear.rotation.z = -sx * 1.25;
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), eyeGlow), false);
    eye.position.set(sx * 0.07, 1.43, 0.21);
    bodyGroup.add(ear, eye);
  }
  const earring = register(new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 4, 8), goldMat));
  earring.position.set(0.35, 1.35, 0.02);
  bodyGroup.add(head, hood, nose, earring);

  // Bloodied butcher's cleaver
  const cleaverBlade = register(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.28, 0.44), steelMat));
  cleaverBlade.position.set(0, -0.02, 0.36);
  const cleaverHandle = register(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 5), packMat));
  cleaverHandle.rotation.x = Math.PI / 2;
  cleaverHandle.position.set(0, 0, 0);
  rig.weaponPivot.add(cleaverBlade, cleaverHandle);

  return rig;
}

// 06: Ratman Alchemist (grey-brown fur, pink nose/ears/tail, buck teeth, whiskers, potion satchel)
function buildRatman(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const furMat = mat(0x5d514c, textures.furColor, textures.clothBump, { roughness: 0.88 });
  const pinkMat = mat(0xa86b72, textures.tongueFleshColor, null, { roughness: 0.72 });
  const crimsonCloth = mat(0x702d30, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const satchelMat = mat(0x5c3c28, textures.warriorLeatherColor, textures.clothBump, { roughness: 0.84 });
  const toothMat = mat(0xe6decb, textures.boneColor, null, { roughness: 0.5 });
  const eyeGlow = glowMat(0xef4444, 1.5);
  const vialGreen = glowMat(0x22c55e, 1.2);
  const vialRed = glowMat(0xef4444, 1.2);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.18,
    hipY: 0.58,
    legTopR: 0.082,
    legBotR: 0.056,
    bootW: 0.16,
    armX: 0.35,
    armY: 1.22,
    armTopR: 0.064,
    armBotR: 0.05,
    legMat: furMat,
    bootMat: pinkMat,
    armMat: furMat,
    cuffMat: satchelMat,
  });

  // Hunched body + crimson neck scarf & skirt + diagonal strap + potion satchel
  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.68, 6), furMat));
  torso.position.y = 0.96;
  const scarf = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.24, 6), crimsonCloth));
  scarf.position.y = 1.28;
  const skirt = register(new THREE.Mesh(createTatteredClothGeometry(0.36, 0.48, 0.92), crimsonCloth));
  skirt.position.set(0, 0.48, 0.18);
  const strap = register(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.38), satchelMat));
  strap.position.set(0, 1.0, 0);
  strap.rotation.z = -0.58;
  bodyGroup.add(torso, scarf, skirt, strap);

  // Hip potion satchel with 3 corked potions
  const satchel = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.22), satchelMat));
  satchel.position.set(0.28, 0.78, 0.04);
  const p1 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 5), vialGreen), false);
  p1.position.set(0.27, 0.94, 0.09);
  const p2 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 5), vialRed), false);
  p2.position.set(0.29, 0.94, 0.0);
  const p3 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 5), vialGreen), false);
  p3.position.set(0.27, 0.94, -0.07);
  bodyGroup.add(satchel, p1, p2, p3);

  // Curved pink rat tail
  const tail1 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.52, 5), pinkMat));
  tail1.position.set(0, 0.56, -0.34);
  tail1.rotation.x = 1.15;
  const tail2 = register(new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.01, 0.48, 5), pinkMat));
  tail2.position.set(0.08, 0.34, -0.72);
  tail2.rotation.x = 1.4;
  tail2.rotation.z = -0.2;
  bodyGroup.add(tail1, tail2);

  // Rat head, pointed pink muzzle, buck teeth, rounded ears & white whiskers
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), furMat));
  head.position.set(0, 1.44, 0.08);
  const snout = register(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 5), pinkMat));
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 1.41, 0.25);
  for (const sx of [-1, 1]) {
    const ear = register(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.03, 6), pinkMat));
    ear.position.set(sx * 0.16, 1.58, 0.02);
    ear.rotation.x = Math.PI / 2.2;
    ear.rotation.z = -sx * 0.4;
    const tooth = register(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.065, 0.025), toothMat));
    tooth.position.set(sx * 0.026, 1.33, 0.31);
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow), false);
    eye.position.set(sx * 0.085, 1.47, 0.21);
    const whisk = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.01), toothMat));
    whisk.position.set(sx * 0.14, 1.4, 0.29);
    whisk.rotation.y = -sx * 0.25;
    bodyGroup.add(ear, tooth, eye, whisk);
  }
  bodyGroup.add(head, snout);

  // Throwing toxic flask in right paw
  const flask = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), vialGreen), false);
  flask.position.set(0, -0.02, 0.1);
  rig.weaponPivot.add(flask);

  return rig;
}

// 07: Kobold Shaman (orange scaly snout/horns/tail, tooth necklace, purple robe, skull staff)
function buildKobold(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const scaleMat = mat(0xa8563a, textures.koboldScaleColor, textures.clothBump, { roughness: 0.72 });
  const robeMat = mat(0x46364f, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const woodMat = mat(0x593d27, textures.woodColor, textures.woodBump, { roughness: 0.88 });
  const boneMat = mat(0xd4c8b4, textures.boneColor, textures.boneBump, { roughness: 0.75 });
  const eyeGlow = glowMat(0xfacc15, 1.6);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.17,
    hipY: 0.56,
    legTopR: 0.078,
    legBotR: 0.056,
    bootW: 0.15,
    armX: 0.34,
    armY: 1.2,
    armTopR: 0.064,
    armBotR: 0.05,
    legMat: scaleMat,
    bootMat: scaleMat,
    armMat: scaleMat,
    cuffMat: robeMat,
  });

  // Purple tattered shaman robe + tooth necklace + skull trophy belt
  const robe = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.68, 6), robeMat));
  robe.position.y = 0.95;
  const skirt = register(new THREE.Mesh(createTatteredClothGeometry(0.36, 0.48, 0.92), robeMat));
  skirt.position.set(0, 0.47, 0.19);
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.26, 0.09, 6), woodMat));
  belt.position.y = 0.68;
  const beltSkull = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.085, 0), boneMat));
  beltSkull.position.set(0.14, 0.64, 0.24);
  bodyGroup.add(robe, skirt, belt, beltSkull);

  for (let t = -2; t <= 2; t++) {
    const tooth = register(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 4), boneMat));
    tooth.position.set(t * 0.058, 1.22 - Math.abs(t) * 0.02, 0.22 - Math.abs(t) * 0.03);
    tooth.rotation.x = Math.PI;
    bodyGroup.add(tooth);
  }

  // Reptile tail
  const tail = register(new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.66, 5), scaleMat));
  tail.position.set(0, 0.52, -0.36);
  tail.rotation.x = -1.2;
  bodyGroup.add(tail);

  // Horned lizard head + elongated snout
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), scaleMat));
  head.position.set(0, 1.42, 0.05);
  const snout = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.24), scaleMat));
  snout.position.set(0, 1.39, 0.2);
  for (const sx of [-1, 1]) {
    const horn = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 4), scaleMat));
    horn.position.set(sx * 0.11, 1.56, -0.02);
    horn.rotation.set(-0.6, 0, -sx * 0.45);
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow), false);
    eye.position.set(sx * 0.08, 1.44, 0.17);
    bodyGroup.add(horn, eye);
  }
  bodyGroup.add(head, snout);

  // Gnarled crooked wooden shaman staff with hanging skull
  const staff = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 1.58, 5), woodMat));
  staff.rotation.x = Math.PI / 2.2;
  staff.position.set(0, 0.05, 0.42);
  const crook = register(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.24), woodMat));
  crook.position.set(-0.08, 0.22, 1.18);
  crook.rotation.y = 0.55;
  const hangSkull = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.095, 0), boneMat));
  hangSkull.position.set(-0.14, 0.08, 1.24);
  rig.weaponPivot.add(staff, crook, hangSkull);

  return rig;
}

// 08: Ogre Bruiser (pot belly, tusks, fur shoulder pelt, loincloth, spiked wooden club)
function buildOgre(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const skinMat = mat(0x7c7d65, textures.goblinSkinColor, textures.clothBump, { roughness: 0.84 });
  const peltMat = mat(0x563925, textures.furColor, textures.clothBump, { roughness: 0.92 });
  const clothMat = mat(0x4a3126, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const clubMat = mat(0x634128, textures.woodColor, textures.woodBump, { roughness: 0.86 });
  const tuskMat = mat(0xd8cbb3, textures.boneColor, textures.boneBump, { roughness: 0.72 });
  const eyeGlow = glowMat(0xd97706, 1.2);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.3,
    hipY: 0.62,
    legTopR: 0.18,
    legBotR: 0.15,
    bootW: 0.26,
    armX: 0.56,
    armY: 1.32,
    armTopR: 0.15,
    armBotR: 0.135,
    legMat: skinMat,
    bootMat: skinMat,
    armMat: skinMat,
    cuffMat: clothMat,
  });

  // Massive torso + protruding pot belly
  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.84, 6), skinMat));
  torso.position.y = 1.08;
  const belly = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), skinMat));
  belly.scale.set(1.06, 0.95, 1.12);
  belly.position.set(0, 0.98, 0.22);
  const pelt = register(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.48, 5), peltMat));
  pelt.position.set(-0.36, 1.44, -0.02);
  pelt.rotation.z = 0.65;
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.14, 6), clothMat));
  belt.position.y = 0.72;
  const loin = register(new THREE.Mesh(createTatteredClothGeometry(0.52, 0.52, 0.95), clothMat));
  loin.position.set(0, 0.48, 0.38);
  bodyGroup.add(torso, belly, pelt, belt, loin);

  // Small blocky ogre head + heavy jaw + protruding lower tusks
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), skinMat));
  head.position.set(0, 1.62, 0.06);
  const jaw = register(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.24), skinMat));
  jaw.position.set(0, 1.5, 0.14);
  for (const sx of [-1, 1]) {
    const tusk = register(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 4), tuskMat));
    tusk.position.set(sx * 0.08, 1.56, 0.26);
    const ear = register(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), skinMat));
    ear.position.set(sx * 0.22, 1.62, 0.02);
    ear.rotation.z = -sx * 1.1;
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), eyeGlow), false);
    eye.position.set(sx * 0.075, 1.65, 0.24);
    bodyGroup.add(tusk, ear, eye);
  }
  bodyGroup.add(head, jaw);

  // Giant spiked wooden club
  const club = register(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.055, 1.15, 6), clubMat));
  club.rotation.x = Math.PI / 2;
  club.position.set(0, 0, 0.52);
  rig.weaponPivot.add(club);
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const sp = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.15, 4), clubMat));
    sp.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.72 + (s % 2) * 0.2);
    sp.rotation.z = a - Math.PI / 2;
    rig.weaponPivot.add(sp);
  }

  return rig;
}

// 09: Giant Cave Spider (black chitin + red chevrons, bulbous abdomen, 6 red eyes, fangs, 8 jointed legs)
function buildSpider(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const carapaceMat = mat(0x2d282e, textures.spiderCapColor, textures.clothBump, { roughness: 0.65 });
  const legMat = mat(0x252026, textures.spiderCapColor, null, { roughness: 0.72 });
  const fangMat = mat(0xcabca0, textures.boneColor, null, { roughness: 0.6 });
  const eyeGlow = glowMat(0xef4444, 1.9);

  // Bulbous abdomen + front cephalothorax
  const abdomen = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), carapaceMat));
  abdomen.scale.set(1.0, 0.9, 1.18);
  abdomen.position.set(0, 0.86, -0.44);
  const thorax = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), carapaceMat));
  thorax.scale.set(1.06, 0.78, 1.15);
  thorax.position.set(0, 0.56, 0.18);
  bodyGroup.add(abdomen, thorax);

  // 6 glowing red eyes + 2 sharp curved ivory fangs
  const eyePositions: [number, number, number, number][] = [
    [-0.08, 0.62, 0.44, 0.036],
    [0.08, 0.62, 0.44, 0.036],
    [-0.16, 0.66, 0.38, 0.024],
    [0.16, 0.66, 0.38, 0.024],
    [-0.05, 0.71, 0.41, 0.02],
    [0.05, 0.71, 0.41, 0.02],
  ];
  for (const [ex, ey, ez, er] of eyePositions) {
    const e = register(new THREE.Mesh(new THREE.OctahedronGeometry(er, 0), eyeGlow), false);
    e.position.set(ex, ey, ez);
    bodyGroup.add(e);
  }
  for (const sx of [-1, 1]) {
    const fang = register(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 4), fangMat));
    fang.position.set(sx * 0.11, 0.38, 0.44);
    fang.rotation.x = Math.PI * 0.85;
    fang.rotation.z = sx * 0.18;
    bodyGroup.add(fang);
  }

  // Build 4 articulated spider leg pairs mounted to leftArm/rightArm (front) & leftLeg/rightLeg (rear)
  const locomotionLegs:NonNullable<ArticulatedActor['locomotionLegs']>=[];
  const makeLegCluster = (xSign:number,zPair:number[],yBase:number)=>{
    const group=new THREE.Group();group.position.set(xSign*.2,yBase,0);
    for(const z of zPair){
      const hip=new THREE.Group();hip.position.z=z;group.add(hip);
      const knee=new THREE.Group();knee.position.set(xSign*.47,.18,0);hip.add(knee);
      const segment=(parent:THREE.Group,end:THREE.Vector3,r1:number,r2:number)=>{
        const mesh=register(new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,end.length(),6),legMat));
        mesh.position.copy(end).multiplyScalar(.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().normalize());parent.add(mesh);
      };
      segment(hip,knee.position,.055,.04);
      segment(knee,new THREE.Vector3(xSign*.30,-yBase-.18,0),.04,.018);
      const joint=register(new THREE.Mesh(new THREE.SphereGeometry(.055,6,4),legMat));knee.add(joint);
      locomotionLegs.push({hip,knee,side:xSign,index:locomotionLegs.filter(l=>l.side===xSign).length});
    }
    bodyGroup.add(group);return group;
  };

  const leftArm = makeLegCluster(-1, [0.22, 0.0], 0.54);
  const rightArm = makeLegCluster(1, [0.22, 0.0], 0.54);
  const leftLeg = makeLegCluster(-1, [-0.22, -0.44], 0.54);
  const rightLeg = makeLegCluster(1, [-0.22, -0.44], 0.54);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.4, 0.44);
  bodyGroup.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot,locomotionLegs };
}

// 10: Armored Rhino Beetle (olive-slate segmented shell, big curved rhino horn, mandibles, 6 legs)
function buildBeetle(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const shellMat = mat(0x4c5442, textures.beetleChitinColor, textures.metalBump, {
    metalness: 0.25,
    roughness: 0.58,
  });
  const hornMat = mat(0x9a825c, textures.boneColor, textures.boneBump, { roughness: 0.68 });
  const eyeGlow = glowMat(0xd97706, 1.5);

  const carapace = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), shellMat));
  carapace.scale.set(1.12, 0.82, 1.38);
  carapace.position.set(0, 0.72, -0.15);
  const headPlate = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.36, 6), shellMat));
  headPlate.rotation.x = Math.PI / 2.3;
  headPlate.position.set(0, 0.56, 0.44);

  // Huge sweeping rhinoceros horn on nose
  const hornBase = register(new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.58, 5), hornMat));
  hornBase.position.set(0, 0.82, 0.64);
  hornBase.rotation.x = 0.28;
  bodyGroup.add(carapace, headPlate, hornBase);

  for (const sx of [-1, 1]) {
    const mandible = register(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), hornMat));
    mandible.position.set(sx * 0.16, 0.36, 0.66);
    mandible.rotation.set(Math.PI * 0.72, 0, sx * 0.24);
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), eyeGlow), false);
    eye.position.set(sx * 0.2, 0.56, 0.56);
    bodyGroup.add(mandible, eye);
  }

  const locomotionLegs:NonNullable<ArticulatedActor['locomotionLegs']>=[];
  const makeBeetleLegs = (xSign:number,zList:number[],yBase:number)=>{
    const group=new THREE.Group();group.position.set(xSign*.34,yBase,0);
    for(const z of zList){
      const hip=new THREE.Group();hip.position.z=z;group.add(hip);
      const knee=new THREE.Group();knee.position.set(xSign*.26,.08,0);hip.add(knee);
      const segment=(parent:THREE.Group,end:THREE.Vector3,r1:number,r2:number)=>{
        const mesh=register(new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,end.length(),6),shellMat));
        mesh.position.copy(end).multiplyScalar(.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().normalize());parent.add(mesh);
      };
      segment(hip,knee.position,.073,.05);
      segment(knee,new THREE.Vector3(xSign*.16,-yBase-.08,0),.05,.018);
      const joint=register(new THREE.Mesh(new THREE.SphereGeometry(.073,6,4),shellMat));knee.add(joint);
      locomotionLegs.push({hip,knee,side:xSign,index:locomotionLegs.filter(l=>l.side===xSign).length});
    }
    bodyGroup.add(group);return group;
  };

  const leftArm = makeBeetleLegs(-1, [0.28], 0.42);
  const rightArm = makeBeetleLegs(1, [0.28], 0.42);
  const leftLeg = makeBeetleLegs(-1, [-0.08, -0.44], 0.42);
  const rightLeg = makeBeetleLegs(1, [-0.08, -0.44], 0.42);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.5, 0.64);
  bodyGroup.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot,locomotionLegs };
}

// 11: Vampire Bat ('imp') (dark-plum fur, giant ears, fanged maw, huge crimson-veined webbed wings)
function buildBat(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const furMat = mat(0x51414f, textures.furColor, textures.clothBump, { roughness: 0.88 });
  const wingMat = mat(0x703437, textures.clothColor, textures.clothBump, {
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const fangMat = mat(0xe7decb, textures.boneColor, null, { roughness: 0.5 });
  const eyeGlow = glowMat(0xef4444, 1.85);

  const torso = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), furMat));
  torso.scale.set(0.95, 1.15, 0.92);
  torso.position.set(0, 0.84, 0);
  bodyGroup.add(torso);

  // Crouched hind legs & clawed fore-limbs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.58, -0.06);
  const rLegMesh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.48, 5), furMat));
  rLegMesh.position.y = -0.22;
  const lFoot = register(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), furMat));
  lFoot.position.set(0, -0.48, 0.06);
  leftLeg.add(rLegMesh, lFoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.58, -0.06);
  const r2Mesh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.48, 5), furMat));
  r2Mesh.position.y = -0.22;
  const rFoot = register(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.24), furMat));
  rFoot.position.set(0, -0.48, 0.06);
  rightLeg.add(r2Mesh, rFoot);
  bodyGroup.add(leftLeg, rightLeg);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 0.94, 0.1);
  const laMesh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.52, 5), furMat));
  laMesh.position.y = -0.25;
  leftArm.add(laMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 0.94, 0.1);
  const raMesh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.52, 5), furMat));
  raMesh.position.y = -0.25;
  rightArm.add(raMesh);
  bodyGroup.add(leftArm, rightArm);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.48, 0.1);
  rightArm.add(weaponPivot);

  // Giant pointed bat ears + fanged snarling head
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), furMat));
  head.position.set(0, 1.24, 0.14);
  const snout = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), furMat));
  snout.position.set(0, 1.17, 0.28);
  bodyGroup.add(head, snout);
  for (const sx of [-1, 1]) {
    const ear = register(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.44, 4), furMat));
    ear.position.set(sx * 0.18, 1.54, 0.1);
    ear.rotation.z = -sx * 0.34;
    const innerEar = register(new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 4), wingMat));
    innerEar.position.set(sx * 0.18, 1.52, 0.14);
    innerEar.rotation.z = -sx * 0.34;
    const fang = register(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 4), fangMat));
    fang.position.set(sx * 0.055, 1.12, 0.36);
    fang.rotation.x = Math.PI;
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), eyeGlow), false);
    eye.position.set(sx * 0.08, 1.28, 0.3);
    bodyGroup.add(ear, innerEar, fang, eye);
  }

  // Huge crimson-veined webbed wings
  const wingGeo = createAngularWingGeometry(0.95);
  const makeWing = (isLeft: boolean) => {
    const wg = new THREE.Group();
    wg.position.set(isLeft ? -0.18 : 0.18, 1.08, -0.06);
    const mem = register(new THREE.Mesh(wingGeo, wingMat));
    mem.rotation.y = isLeft ? -Math.PI + 0.35 : -0.35;
    const spar = register(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.05), furMat));
    spar.position.set(isLeft ? -0.45 : 0.45, 0.32, -0.12);
    spar.rotation.z = isLeft ? -0.55 : 0.55;
    wg.add(mem, spar);
    bodyGroup.add(wg);
    return wg;
  };
  const wings = { left: makeWing(true), right: makeWing(false) };

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot, wings };
}

// 12: Dire Wolf (dusty mauve-grey muscular hound, fanged muzzle, pointed ears, tail, quadruped legs)
function buildWolf(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const furMat = mat(0x74656c, textures.furColor, textures.clothBump, { roughness: 0.86 });
  const toothMat = mat(0xe3d8c4, textures.boneColor, null, { roughness: 0.5 });
  const eyeGlow = glowMat(0xef4444, 1.75);

  const chest = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), furMat));
  chest.scale.set(0.92, 1.05, 1.2);
  chest.position.set(0, 0.84, 0.22);
  const waist = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.62, 6), furMat));
  waist.rotation.x = Math.PI / 2;
  waist.position.set(0, 0.78, -0.24);
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.78, -0.46);
  const tail = register(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.48, 5), furMat));
  tail.position.set(0, -0.06, -0.22);
  tail.rotation.x = -1.15;
  tailPivot.add(tail);
  bodyGroup.add(chest, waist, tailPivot);

  // Snarling wolf head + ears + fangs
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), furMat));
  head.position.set(0, 0.96, 0.54);
  const muzzle = register(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.13, 0.28), furMat));
  muzzle.position.set(0, 0.91, 0.74);
  bodyGroup.add(head, muzzle);
  for (const sx of [-1, 1]) {
    const ear = register(new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.22, 4), furMat));
    ear.position.set(sx * 0.12, 1.15, 0.48);
    const fang = register(new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.08, 4), toothMat));
    fang.position.set(sx * 0.05, 0.83, 0.82);
    fang.rotation.x = Math.PI;
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow), false);
    eye.position.set(sx * 0.075, 1.0, 0.68);
    bodyGroup.add(ear, fang, eye);
  }

  const locomotionLegs:NonNullable<ArticulatedActor['locomotionLegs']>=[];
  const makePawLeg = (xPos: number, zPos: number, yPos: number) => {
    const g = new THREE.Group();
    g.position.set(xPos,yPos,zPos);
    const a=(yPos-.05)*.52+.018,b=(yPos-.05)*.48+.018;
    const knee=new THREE.Group(),ankle=new THREE.Group();
    knee.position.y=-a;ankle.position.y=-b;
    const thigh=register(new THREE.Mesh(new THREE.CylinderGeometry(.098,.071,a,7),furMat));
    thigh.position.y=-a*.5;
    const shin=register(new THREE.Mesh(new THREE.CylinderGeometry(.072,.048,b,7),furMat));
    shin.position.y=-b*.5;
    const paw=register(new THREE.Mesh(new THREE.BoxGeometry(.14,.10,.22),furMat));
    paw.position.z=.05;
    g.add(thigh,knee);knee.add(shin,ankle);ankle.add(paw);bodyGroup.add(g);
    locomotionLegs.push({hip:g,knee,ankle,side:Math.sign(xPos),index:zPos>0?0:1});
    return g;
  };
  const leftArm=makePawLeg(-.22,.34,.68);
  const rightArm=makePawLeg(.22,.34,.68);
  const leftLeg=makePawLeg(-.22,-.44,.66);
  const rightLeg=makePawLeg(.22,-.44,.66);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.82, 0.82);
  bodyGroup.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot, tailPivot,locomotionLegs };
}

// 13: Mossy Stone Golem (chunky dark granite blocks, emerald moss clusters, visor slit face)
function buildGolem(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const graniteMat = mat(0x5e6264, textures.mossyStoneColor, textures.wallBump, { roughness: 0.88 });
  const mossMat = mat(0x5b8f32, textures.mossyStoneColor, null, { roughness: 0.94 });
  const visorMat = mat(0x111314, null, null, { roughness: 0.98 });
  const glintMat = glowMat(0x84cc16, 1.1);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.29,
    hipY: 0.64,
    legTopR: 0.18,
    legBotR: 0.16,
    bootW: 0.28,
    armX: 0.58,
    armY: 1.32,
    armTopR: 0.16,
    armBotR: 0.18,
    legMat: graniteMat,
    bootMat: graniteMat,
    armMat: graniteMat,
    cuffMat: mossMat,
  });

  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.32, 0.84, 6), graniteMat));
  torso.scale.set(1.18, 1.0, 0.92);
  torso.position.y = 1.1;
  const head = register(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.32, 6), graniteMat));
  head.position.set(0, 1.66, 0.04);
  const visor = register(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.08), visorMat));
  visor.position.set(0, 1.65, 0.23);
  const eyeL = register(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.04), glintMat), false);
  eyeL.position.set(-0.06, 1.65, 0.26);
  const eyeR = register(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.04), glintMat), false);
  eyeR.position.set(0.06, 1.65, 0.26);
  bodyGroup.add(torso, head, visor, eyeL, eyeR);

  // Faceted granite boulders + vibrant emerald moss patches
  for (const sx of [-1, 1]) {
    const sh = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), graniteMat));
    sh.position.set(sx * 0.5, 1.46, 0);
    bodyGroup.add(sh);
  }
  const mossPads: [number, number, number, number, number, number][] = [
    [-0.46, 1.6, 0.05, 0.22, 0.12, 0.2],
    [0.06, 1.24, 0.32, 0.26, 0.16, 0.12],
    [0.54, 1.04, 0.12, 0.16, 0.2, 0.18],
    [-0.28, 0.34, 0.14, 0.18, 0.18, 0.14],
  ];
  for (const [mx, my, mz, sx, sy, sz] of mossPads) {
    const mp = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), mossMat));
    mp.scale.set(sx * 2, sy * 2, sz * 2);
    mp.position.set(mx, my, mz);
    bodyGroup.add(mp);
  }

  return rig;
}

// 14: Stone Gargoyle (crouched horned slate stone demon, stone wings, roaring mouth)
function buildGargoyle(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const stoneMat = mat(0x636972, textures.gargoyleStoneColor, textures.wallBump, { roughness: 0.78 });
  const fangMat = mat(0xbab8b0, textures.boneColor, null, { roughness: 0.7 });
  const eyeGlow = glowMat(0xef4444, 1.35);

  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.74, 6), stoneMat));
  torso.position.set(0, 0.94, 0.06);
  torso.rotation.x = 0.45;
  const head = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.21, 0), stoneMat));
  head.position.set(0, 1.28, 0.28);
  const jaw = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.22), stoneMat));
  jaw.position.set(0, 1.11, 0.34);
  jaw.rotation.x = 0.25;
  bodyGroup.add(torso, head, jaw);

  for (const sx of [-1, 1]) {
    const horn = register(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 4), stoneMat));
    horn.position.set(sx * 0.14, 1.5, 0.22);
    horn.rotation.set(-0.35, 0, -sx * 0.32);
    const ear = register(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 4), stoneMat));
    ear.position.set(sx * 0.21, 1.34, 0.24);
    ear.rotation.z = -sx * 1.1;
    const fang = register(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.09, 4), fangMat));
    fang.position.set(sx * 0.065, 1.17, 0.44);
    fang.rotation.x = Math.PI;
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow), false);
    eye.position.set(sx * 0.08, 1.32, 0.45);
    bodyGroup.add(horn, ear, fang, eye);
  }

  // Folded ribbed stone wings
  const wingGeo = createAngularWingGeometry(0.92);
  const makeStoneWing = (isLeft: boolean) => {
    const wg = new THREE.Group();
    wg.position.set(isLeft ? -0.18 : 0.18, 1.16, -0.06);
    const mem = register(new THREE.Mesh(wingGeo, stoneMat));
    mem.rotation.y = isLeft ? -Math.PI + 0.48 : -0.48;
    wg.add(mem);
    bodyGroup.add(wg);
    return wg;
  };
  const wings = { left: makeStoneWing(true), right: makeStoneWing(false) };

  // Muscular stone forelegs + bent hind legs
  const makeStoneLimb = (xPos: number, zPos: number, yPos: number) => {
    const g = new THREE.Group();
    g.position.set(xPos, yPos, zPos);
    const mesh = register(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, yPos - 0.08, 5), stoneMat));
    mesh.position.y = -(yPos - 0.08) * 0.5;
    const paw = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.24), stoneMat));
    paw.position.set(0, -yPos + 0.05, 0.06);
    g.add(mesh, paw);
    bodyGroup.add(g);
    return g;
  };
  const leftArm = makeStoneLimb(-0.34, 0.26, 0.88);
  const rightArm = makeStoneLimb(0.34, 0.26, 0.88);
  const leftLeg = makeStoneLimb(-0.28, -0.22, 0.62);
  const rightLeg = makeStoneLimb(0.28, -0.22, 0.62);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.78, 0.1);
  rightArm.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot, wings };
}

// 15: Rusty Halberd Knight ('sentinel') (rusted plate, sallet helm, hip tassets, tall halberd)
function buildSentinel(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat } = ctx;
  const rustPlate = mat(0x70584d, textures.rustedIronColor, textures.metalBump, {
    metalness: 0.68,
    roughness: 0.56,
  });
  const woodMat = mat(0x4c3525, textures.woodColor, textures.woodBump, { roughness: 0.86 });
  const voidMat = mat(0x141111, null, null, { roughness: 0.98 });

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.2,
    hipY: 0.68,
    legTopR: 0.105,
    legBotR: 0.08,
    bootW: 0.17,
    armX: 0.42,
    armY: 1.38,
    armTopR: 0.082,
    armBotR: 0.068,
    legMat: rustPlate,
    bootMat: rustPlate,
    armMat: rustPlate,
    cuffMat: rustPlate,
  });

  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.25, 0.78, 6), rustPlate));
  torso.position.y = 1.12;
  bodyGroup.add(torso);
  for (const sx of [-1, 1]) {
    const pauldron = register(new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.24, 5), rustPlate));
    pauldron.position.set(sx * 0.44, 1.48, 0);
    pauldron.rotation.z = -sx * 0.5;
    const tasset = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.22), rustPlate));
    tasset.position.set(sx * 0.2, 0.66, 0.08);
    tasset.rotation.z = sx * 0.16;
    bodyGroup.add(pauldron, tasset);
  }

  // Sallet helmet + dark face slit
  const sallet = register(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.36, 6), rustPlate));
  sallet.position.set(0, 1.7, 0.02);
  const visorShadow = register(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), voidMat));
  visorShadow.position.set(0, 1.66, 0.2);
  bodyGroup.add(sallet, visorShadow);

  // Tall medieval halberd (pole + crescent axe blade + top spike)
  const pole = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 2.05, 6), woodMat));
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, 0, 0.56);
  const axe = register(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.44), rustPlate));
  axe.position.set(0.12, 0, 1.38);
  const spike = register(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.36, 4), rustPlate));
  spike.rotation.x = Math.PI / 2;
  spike.position.set(0, 0, 1.72);
  rig.weaponPivot.add(pole, axe, spike);

  return rig;
}

// 16: Mimic Chest (wooden chest + iron straps + brass lock + fangs + lolling pink tongue + 2 clawed legs)
function buildMimic(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat } = ctx;
  const woodMat = mat(0x633b28, textures.woodColor, textures.woodBump, { roughness: 0.78 });
  const ironMat = mat(0x4a4e56, textures.metalColor, textures.metalBump, {
    metalness: 0.74,
    roughness: 0.45,
  });
  const brassMat = mat(0xc49c48, textures.warriorGoldColor, textures.metalBump, {
    metalness: 0.84,
    roughness: 0.32,
  });
  const fangMat = mat(0xe3d6be, textures.boneColor, null, { roughness: 0.55 });
  const tongueMat = mat(0xa65864, textures.tongueFleshColor, textures.clothBump, { roughness: 0.5 });
  const mouthVoid = mat(0x1a0a0c, null, null, { roughness: 0.96 });

  const makeClawedLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.42, 0);
    const shin = register(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.36, 5), woodMat));
    shin.position.y = -0.18;
    const foot = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), ironMat));
    foot.position.set(0, -0.37, 0.06);
    for (let c = -1; c <= 1; c++) {
      const claw = register(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 4), fangMat));
      claw.rotation.x = Math.PI / 2;
      claw.position.set(c * 0.06, -0.38, 0.22);
      leg.add(claw);
    }
    leg.add(shin, foot);
    bodyGroup.add(leg);
    return leg;
  };
  const leftLeg = makeClawedLeg(-0.3);
  const rightLeg = makeClawedLeg(0.3);

  // Lower chest box + iron bands
  const lower = register(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.68), woodMat));
  lower.position.set(0, 0.64, 0);
  const voidBox = register(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.58), mouthVoid));
  voidBox.position.set(0, 0.86, 0.02);
  bodyGroup.add(lower, voidBox);
  for (const bx of [-0.34, 0.34]) {
    const band = register(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.72), ironMat));
    band.position.set(bx, 0.64, 0);
    bodyGroup.add(band);
  }

  // Open upper barrel-vaulted lid + brass lockplate
  const lidGroup = new THREE.Group();
  lidGroup.position.set(0, 0.88, -0.3);
  lidGroup.rotation.x = -0.68;
  const lidBox = register(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.92, 6, 1, false, 0, Math.PI), woodMat));
  lidBox.rotation.z = Math.PI / 2;
  lidBox.position.set(0, 0.1, 0.32);
  const lockPlate = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.08), brassMat));
  lockPlate.position.set(0, 0.06, 0.66);
  lidGroup.add(lidBox, lockPlate);
  for (const bx of [-0.34, 0.34]) {
    const bandTop = register(new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.1, 6, 1, false, 0, Math.PI), ironMat));
    bandTop.rotation.z = Math.PI / 2;
    bandTop.position.set(bx, 0.1, 0.32);
    lidGroup.add(bandTop);
  }
  bodyGroup.add(lidGroup);

  // Upper & lower fang rows + lolling coral-pink tongue
  for (let t = -3; t <= 3; t++) {
    const fBot = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), fangMat));
    fBot.position.set(t * 0.11, 0.9, 0.31);
    const fTop = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), fangMat));
    fTop.position.set(t * 0.11, 0.0, 0.64);
    fTop.rotation.x = Math.PI;
    bodyGroup.add(fBot);
    lidGroup.add(fTop);
  }
  const tongue = register(new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.54, 4), tongueMat));
  tongue.scale.set(1.1, 1.0, 0.45);
  tongue.position.set(0, 0.68, 0.44);
  tongue.rotation.x = Math.PI * 0.8;
  bodyGroup.add(tongue);

  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const weaponPivot = new THREE.Group();
  bodyGroup.add(leftArm, rightArm, weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot, jawPivot: lidGroup };
}

// 17: Mushroom Brute (huge spotted crimson toadstool cap, spiky gill collar, mossy stalk, shoulder mini-caps)
function buildMushroom(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const stalkMat = mat(0xb3a58e, textures.mushroomStalkColor, textures.clothBump, { roughness: 0.88 });
  const capMat = mat(0x882d30, textures.mushroomCapColor, textures.clothBump, { roughness: 0.78 });
  const gillMat = mat(0xd2c4aa, textures.boneColor, null, { roughness: 0.85 });
  const voidMat = mat(0x191214, null, null, { roughness: 0.98 });
  const eyeGlow = glowMat(0xf59e0b, 1.5);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.28,
    hipY: 0.56,
    legTopR: 0.17,
    legBotR: 0.15,
    bootW: 0.25,
    armX: 0.5,
    armY: 1.08,
    armTopR: 0.16,
    armBotR: 0.19,
    legMat: stalkMat,
    bootMat: stalkMat,
    armMat: stalkMat,
    cuffMat: stalkMat,
  });

  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.76, 7), stalkMat));
  torso.position.y = 0.94;
  const head = register(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.32, 7), voidMat));
  head.position.y = 1.36;
  const cap = register(new THREE.Mesh(new THREE.ConeGeometry(0.86, 0.62, 8), capMat));
  cap.position.y = 1.72;
  bodyGroup.add(torso, head, cap);

  // Spiky gill collar + glowing eyes under brim + mini shoulder mushrooms
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spike = register(new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 4), gillMat));
    spike.position.set(Math.sin(a) * 0.36, 1.24, Math.cos(a) * 0.36);
    spike.rotation.z = -Math.sin(a) * 0.4;
    spike.rotation.x = Math.cos(a) * 0.4 + Math.PI;
    bodyGroup.add(spike);
  }
  for (const sx of [-1, 1]) {
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), eyeGlow), false);
    eye.position.set(sx * 0.1, 1.38, 0.33);
    const miniCap = register(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 6), capMat));
    miniCap.position.set(sx * 0.56, 1.24, 0.02);
    miniCap.rotation.z = -sx * 0.42;
    bodyGroup.add(eye, miniCap);
  }

  return rig;
}

// 18: Giant Swamp Toad (wide squat olive-tan frog, golden bulging eyes, wide coral mouth, slime, 4 legs)
function buildToad(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const skinMat = mat(0x6f7c46, textures.toadSkinColor, textures.clothBump, { roughness: 0.74 });
  const bellyMat = mat(0xb2a57a, textures.mushroomStalkColor, null, { roughness: 0.84 });
  const mouthMat = mat(0x964c4d, textures.tongueFleshColor, null, { roughness: 0.55 });
  const slimeMat = mat(0x688c34, textures.toadSkinColor, null, { roughness: 0.4 });
  const goldEye = glowMat(0xeab308, 1.15);

  const body = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), skinMat));
  body.scale.set(1.25, 0.76, 1.15);
  body.position.set(0, 0.62, -0.05);
  const throat = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), bellyMat));
  throat.scale.set(1.15, 0.65, 0.9);
  throat.position.set(0, 0.42, 0.24);
  const mouth = register(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.32), mouthMat));
  mouth.position.set(0, 0.62, 0.48);
  bodyGroup.add(body, throat, mouth);

  for (const sx of [-1, 1]) {
    const eyeRidge = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), skinMat));
    eyeRidge.position.set(sx * 0.28, 0.95, 0.36);
    const orb = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), goldEye), false);
    orb.position.set(sx * 0.28, 0.96, 0.46);
    const slime = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.28, 4), slimeMat));
    slime.position.set(sx * 0.22, 0.44, 0.6);
    slime.rotation.x = Math.PI;
    bodyGroup.add(eyeRidge, orb, slime);
  }

  const makeWebLeg = (xPos: number, zPos: number, yPos: number) => {
    const g = new THREE.Group();
    g.position.set(xPos, yPos, zPos);
    const limb = register(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, yPos - 0.06, 5), skinMat));
    limb.position.y = -(yPos - 0.06) * 0.5;
    const foot = register(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.08, 4), skinMat));
    foot.position.set(0, -yPos + 0.04, 0.08);
    g.add(limb, foot);
    bodyGroup.add(g);
    return g;
  };
  const leftArm = makeWebLeg(-0.48, 0.28, 0.58);
  const rightArm = makeWebLeg(0.48, 0.28, 0.58);
  const leftLeg = makeWebLeg(-0.46, -0.34, 0.56);
  const rightLeg = makeWebLeg(0.46, -0.34, 0.56);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, 0.62, 0.62);
  bodyGroup.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot };
}

// 19: Ancient Leshy (tall gaunt bark treant, deer-skull head, branching antlers with moss, root skirt)
function buildLeshy(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const barkMat = mat(0x614831, textures.barkColor, textures.woodBump, { roughness: 0.9 });
  const mossMat = mat(0x5b7f30, textures.mossyStoneColor, null, { roughness: 0.94 });
  const skullMat = mat(0xc7bca4, textures.boneColor, textures.boneBump, { roughness: 0.78 });
  const eyeGlow = glowMat(0x84cc16, 1.3);

  // Flared root legs + gaunt trunk
  const makeRootLeg = (xOff: number) => {
    const g = new THREE.Group();
    g.position.set(xOff, 0.68, 0);
    const root = register(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.26, 0.68, 5), barkMat));
    root.position.y = -0.34;
    g.add(root);
    bodyGroup.add(g);
    return g;
  };
  const leftLeg = makeRootLeg(-0.2);
  const rightLeg = makeRootLeg(0.2);

  const trunk = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.92, 6), barkMat));
  trunk.position.y = 1.12;
  const mossClump = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mossMat));
  mossClump.position.set(-0.12, 1.24, 0.18);
  bodyGroup.add(trunk, mossClump);

  // Deer-skull head + towering branching antlers with hanging moss
  const skull = register(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 5), skullMat));
  skull.rotation.x = Math.PI * 0.78;
  skull.position.set(0, 1.66, 0.14);
  bodyGroup.add(skull);
  for (const sx of [-1, 1]) {
    const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow), false);
    eye.position.set(sx * 0.07, 1.72, 0.2);
    const antMain = register(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.56, 4), barkMat));
    antMain.position.set(sx * 0.22, 1.98, 0.02);
    antMain.rotation.z = -sx * 0.55;
    const antTine = register(new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.28, 4), barkMat));
    antTine.position.set(sx * 0.34, 2.22, 0.06);
    antTine.rotation.z = -sx * 0.18;
    const hangMoss = register(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 4), mossMat));
    hangMoss.position.set(sx * 0.32, 1.9, 0.04);
    hangMoss.rotation.x = Math.PI;
    bodyGroup.add(eye, antMain, antTine, hangMoss);
  }

  const makeBranchArm = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx * 0.38, 1.44, 0);
    const branch = register(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.062, 0.66, 5), barkMat));
    branch.position.y = -0.32;
    g.add(branch);
    for (let c = -1; c <= 1; c++) {
      const claw = register(new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.24, 4), barkMat));
      claw.position.set(c * 0.04, -0.7, 0.08);
      claw.rotation.x = 0.35;
      g.add(claw);
    }
    bodyGroup.add(g);
    return g;
  };
  const leftArm = makeBranchArm(-1);
  const rightArm = makeBranchArm(1);
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.62, 0.1);
  rightArm.add(weaponPivot);

  return { leftLeg, rightLeg, leftArm, rightArm, weaponPivot };
}

// 20: Abyssal Lantern Cultist (crimson-plum robes, gold sigil banner, deep hood void, glowing amber lantern)
function buildCultist(ctx: MonsterContext): Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'> {
  const { bodyGroup, textures, register, mat, glowMat } = ctx;
  const crimsonRobe = mat(0x742b36, textures.cultistRobeColor, textures.clothBump, {
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const plumRobe = mat(0x452d47, textures.clothColor, textures.clothBump, {
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const goldTrim = mat(0xc49a4c, textures.warriorGoldColor, textures.metalBump, {
    metalness: 0.78,
    roughness: 0.36,
  });
  const ironMat = mat(0x3a3c42, textures.metalColor, textures.metalBump, {
    metalness: 0.75,
    roughness: 0.45,
  });
  const voidMat = mat(0x0c070a, null, null, { roughness: 0.98 });
  const lanternGlow = glowMat(0xf59e0b, 2.2);

  const rig = makeHumanoidRig(ctx, {
    legSep: 0.18,
    hipY: 0.62,
    legTopR: 0.09,
    legBotR: 0.07,
    bootW: 0.16,
    armX: 0.38,
    armY: 1.32,
    armTopR: 0.075,
    armBotR: 0.095,
    legMat: plumRobe,
    bootMat: ironMat,
    armMat: plumRobe,
    cuffMat: goldTrim,
  });

  // Layered crimson-plum robe skirt + wide layered mantle + gold sigil front banner
  const skirt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.46, 1.18, 6), plumRobe));
  skirt.position.y = 0.62;
  const tunic = register(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.25, 0.46, 6), crimsonRobe));
  tunic.position.y = 1.18;
  const mantle = register(new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.34, 6), crimsonRobe));
  mantle.position.y = 1.38;
  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.3, 0.09, 6), goldTrim));
  belt.position.y = 0.92;
  const banner = register(new THREE.Mesh(createTatteredClothGeometry(0.28, 0.84, 0.85), crimsonRobe));
  banner.position.set(0, 0.62, 0.32);
  banner.rotation.x = -0.14;
  const sigilRing = register(new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 4, 8), goldTrim));
  sigilRing.position.set(0, 0.66, 0.36);
  const sigilBar = register(new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.24, 0.02), goldTrim));
  sigilBar.position.set(0, 0.64, 0.36);
  bodyGroup.add(skirt, tunic, mantle, belt, banner, sigilRing, sigilBar);

  // Peaked crimson hood + pitch-black face void
  const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.56, 5), crimsonRobe));
  hood.position.set(0, 1.72, 0.02);
  hood.rotation.x = 0.14;
  const hoodVoid = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.18), voidMat));
  hoodVoid.position.set(0, 1.58, 0.12);
  bodyGroup.add(hood, hoodVoid);

  // Glowing warm amber lantern held in right hand
  const lGroup = new THREE.Group();
  lGroup.position.set(0,-.09,.025);
  const lCore = register(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.16, 6), lanternGlow), false);
  lCore.position.y = -0.12;
  const lCap = register(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 6), ironMat));
  lCap.position.y = -0.02;
  const lBase = register(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.04, 6), ironMat));
  lBase.position.y = -0.22;
  const loop=register(new THREE.Mesh(new THREE.TorusGeometry(.065,.012,6,12),ironMat));
  loop.position.y=.065;
  lGroup.add(lCore,lCap,lBase,loop);
  rig.weaponPivot.add(lGroup);

  return rig;
}

export function buildDetailedMonsterModel(
  kind: RegularMonsterKind,
  textures: DungeonTextureSet,
  isElite = false,
  scaleMult = 1,
  showOverheadBar = true
): ArticulatedActor {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scale = (BASE_SCALES[kind] ?? 1.0) * scaleMult;
  bodyGroup.scale.setScalar(scale);
  addShadow(root, textures.contactShadow, 0.88 * scale);

  const hitMeshes: THREE.Mesh[] = [];
  const register = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  const ctx: MonsterContext = {
    bodyGroup,
    textures,
    register,
    mat: (color, map = null, bumpMap = null, opts = {}) =>
      new THREE.MeshStandardMaterial({
        color,
        map: map ?? undefined,
        bumpMap: bumpMap ?? undefined,
        bumpScale: opts.bumpScale ?? 0.045,
        metalness: opts.metalness ?? 0.12,
        roughness: opts.roughness ?? 0.82,
        flatShading: true,
        side: opts.side ?? THREE.FrontSide,
        emissive: opts.emissive ?? 0x000000,
        emissiveIntensity: opts.emissiveIntensity ?? 0,
      }),
    glowMat: (color, intensity = 1.6) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: intensity,
        roughness: 0.25,
      }),
  };

  const builders: Record<
    RegularMonsterKind,
    (c: MonsterContext) => Omit<ArticulatedActor, 'root' | 'bodyGroup' | 'hitMeshes'>
  > = {
    skeleton: buildSkeleton,
    knight: buildKnight,
    wraith: buildWraith,
    brute: buildBrute,
    goblin: buildGoblin,
    ratman: buildRatman,
    kobold: buildKobold,
    ogre: buildOgre,
    spider: buildSpider,
    beetle: buildBeetle,
    imp: buildBat,
    wolf: buildWolf,
    bear: buildWolf,
    demon: buildBrute,
    golem: buildGolem,
    gargoyle: buildGargoyle,
    sentinel: buildSentinel,
    mimic: buildMimic,
    mushroom: buildMushroom,
    toad: buildToad,
    leshy: buildLeshy,
    cultist: buildCultist,
  };

  const built = builders[kind](ctx);
  const heldLimits:Partial<Record<RegularMonsterKind,readonly [number,number]>>={
    skeleton:[1.85,.29],knight:[1.03,.32],brute:[.96,.36],goblin:[.62,.26],
    ratman:[.33,.23],kobold:[1.40,.32],ogre:[1.10,.42],sentinel:[1.80,.43],cultist:[.39,.25],
  };
  if(heldLimits[kind])sizeHeldParts(built.weaponPivot,heldLimits[kind]!);
  if(built.leftElbow&&built.rightElbow){
    bodyGroup.updateMatrixWorld(true);
    for(const [arm,elbow] of [[built.leftArm,built.leftElbow],[built.rightArm,built.rightElbow]] as const){
      // Gear added by individual monster builders below the elbow follows it.
      for(const child of [...arm.children])if(child!==elbow&&child.position.y<-.29)elbow.attach(child);
    }
    const torso=new THREE.Group();torso.position.y=built.leftLeg.position.y;
    const upper=bodyGroup.children.filter(o=>o!==built.leftLeg&&o!==built.rightLeg);
    bodyGroup.add(torso);bodyGroup.updateMatrixWorld(true);upper.forEach(o=>torso.attach(o));built.torsoPivot=torso;
  }

  let hpBarGroup: THREE.Group | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  if (showOverheadBar) {
    const barHeight =
      kind === 'spider' || kind === 'beetle' || kind === 'wolf' || kind === 'bear' || kind === 'toad' || kind === 'mimic'
        ? 1.72 * scale
        : 2.26 * scale;
    const bar = createWorldHpBar(barHeight, isElite ? 1.32 : 0.94, isElite);
    root.add(bar.group);
    hpBarGroup = bar.group;
    hpBarFill = bar.fill;
  }

  return {
    root,
    bodyGroup,
    ...built,
    hpBarGroup,
    hpBarFill,
    hitMeshes,
  };
}
