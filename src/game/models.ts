import {sizeHeldParts} from './weaponProportions';
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {
  attachIconSwatchTexture,
  buildEquippedHelmetGroup,
  buildEquippedWeaponGroup,
  disposeChildVisualGroup,
  getEquipmentVisualPalette,
  getFinishMaps,
} from './equipmentVisuals';
import { DungeonTextureSet } from './textures';
import {DUNGEON_WALL_TILE_METERS} from './masonryTextures';
import { EquippedGear, HeroClassId, ItemRarity, LootItem } from './types';
import { buildShieldVisual } from './shieldVisuals';
import { buildWarriorTurnaroundModel } from './warriorModel';
import { buildDetailedMonsterModel } from './monsterModels';

export type EnemyKind =
  | 'skeleton'
  | 'knight'
  | 'wraith'
  | 'brute'
  | 'goblin'
  | 'ratman'
  | 'kobold'
  | 'ogre'
  | 'spider'
  | 'beetle'
  | 'imp'
  | 'wolf'
  | 'bear'
  | 'demon'
  | 'golem'
  | 'gargoyle'
  | 'sentinel'
  | 'mimic'
  | 'mushroom'
  | 'toad'
  | 'leshy'
  | 'cultist'
  | 'boss';

export type BossArchetypeId =
  | 'bone_reaper'
  | 'ash_inquisitor'
  | 'plague_colossus'
  | 'iron_tyrant'
  | 'blood_archdemon';

export type HeroVisualSlot = 'shield' | 'weapon' | 'helmet' | 'armor' | 'greaves' | 'boots' | 'belt';

export interface ArticulatedActor {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftKnee?: THREE.Object3D;
  leftAnkle?: THREE.Object3D;
  rightAnkle?: THREE.Object3D;
  leftElbow?: THREE.Object3D;
  rightElbow?: THREE.Object3D;
  torsoPivot?: THREE.Group;
  locomotionLegs?: {hip:THREE.Group,knee:THREE.Group,ankle?:THREE.Group,side:number,index:number}[];
  rightKnee?: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  weaponPivot: THREE.Object3D;
  cape?: THREE.Object3D;
  wings?: { left: THREE.Object3D; right: THREE.Object3D };
  jawPivot?: THREE.Object3D;
  tailPivot?: THREE.Object3D;
  hpBarGroup?: THREE.Group;
  hpBarFill?: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  corpseRestPose?: Map<THREE.Bone,{position:THREE.Vector3;quaternion:THREE.Quaternion}>;
  equipMaterials?: Record<HeroVisualSlot, THREE.MeshStandardMaterial[]>;
  weaponAccentMaterials?: THREE.MeshStandardMaterial[];
  equipAccentMaterials?: THREE.MeshStandardMaterial[];
  headGroup?: THREE.Group;
  helmVisualGroup?: THREE.Group;
  classHelmMats?: {
    helm: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    glow: THREE.MeshStandardMaterial;
  };
  armorBaseMaterials?: {
    armor: THREE.MeshStandardMaterial;
    trim: THREE.MeshStandardMaterial;
    cloth: THREE.MeshStandardMaterial;
    leather: THREE.MeshStandardMaterial;
    boneTrim: THREE.MeshStandardMaterial;
    glow: THREE.MeshStandardMaterial;
  };
  shieldPivot?: THREE.Group;
  offhandVisuals?: THREE.Object3D[];
  lastShieldKey?: string;
  lastWeaponKey?: string;
  lastHelmetKey?: string;
  lastGearKey?: string;
}

export function addShadow(
  parent: THREE.Group,
  shadowTexture: THREE.Texture,
  radius: number
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  parent.add(mesh);
  return mesh;
}

export function createJaggedCleaverGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.04, 0);
  shape.lineTo(0.055, 0);
  shape.lineTo(0.14, 0.55);
  shape.lineTo(0.11, 0.72);
  shape.lineTo(0.16, 0.92);
  shape.lineTo(0.02, 1.12);
  shape.lineTo(-0.065, 0.82);
  shape.lineTo(-0.035, 0.45);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
  });
  geo.center();
  return geo;
}

export function createAngularWingGeometry(scale = 1): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.55 * scale, 0.52 * scale);
  shape.lineTo(0.95 * scale, 0.68 * scale);
  shape.lineTo(1.26 * scale, 0.14 * scale);
  shape.lineTo(0.86 * scale, -0.08 * scale);
  shape.lineTo(0.74 * scale, -0.4 * scale);
  shape.lineTo(0.46 * scale, -0.18 * scale);
  shape.lineTo(0.36 * scale, -0.46 * scale);
  shape.lineTo(0.16 * scale, -0.22 * scale);
  shape.lineTo(0, -0.34 * scale);
  shape.closePath();

  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.024 * scale,
    bevelEnabled: false,
    steps: 1,
  });
}

export function createTatteredClothGeometry(width: number, height: number, taper = 0.85): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, 3, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const tY = (height * 0.5 - y) / Math.max(0.01, height); // 0 top, 1 bottom
    const spread = THREE.MathUtils.lerp(1.0, taper, tY);
    let notch = 0;
    if (tY > 0.85) {
      // Jagged angular hem notches
      notch = Math.abs(x) < width * 0.18 ? 0.1 * height : (i % 2 === 0 ? -0.06 : 0.04) * height;
    }
    const zWave = tY * 0.05 + (Math.abs(x) < width * 0.18 ? -0.025 : 0.02) * tY;
    pos.setXYZ(i, x * spread, y + notch, zWave);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createWorldHpBar(heightY: number, width: number, isElite: boolean): {
  group: THREE.Group;
  fill: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.y = heightY;
  group.visible = false;

  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.08, 0.15),
    new THREE.MeshBasicMaterial({ color: 0x09070c, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.095),
    new THREE.MeshBasicMaterial({
      color: isElite ? 0xd97706 : 0xdc2626,
      side: THREE.DoubleSide,
    })
  );
  fill.position.z = 0.01;
  group.add(bg, fill);
  return { group, fill };
}

export function buildHeroModel(
  heroClass: HeroClassId,
  textures: DungeonTextureSet
): ArticulatedActor {
  if (heroClass === 'warrior') {
    return buildWarriorTurnaroundModel(textures);
  }
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  addShadow(root, textures.contactShadow, 1.15);

  const hitMeshes: THREE.Mesh[] = [];
  const register = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  const palette =
    heroClass === 'rogue'
      ? {
          armor: 0x455a50,
          trim: 0x8291a0,
          cloth: 0x255e4a,
          glow: 0x10b981,
        }
      : heroClass === 'necromancer'
      ? {
          armor: 0x364c4d,
          trim: 0xb4c2be,
          cloth: 0x1d5450,
          glow: 0x2dd4bf,
        }
      : {
          armor: 0x523770,
          trim: 0xc29354,
          cloth: 0x562482,
          glow: 0xb57cf0,
        };

  const isCasterCloth = heroClass === 'mage' || heroClass === 'necromancer';
  const createSolidEquipMat = (
    baseColor: number,
    map: THREE.Texture,
    bumpMap: THREE.Texture | null,
    metalness: number,
    roughness: number,
    bumpScale = 0.045,
    envMapIntensity = metalness > 0.5 ? 1.75 : 1.2
  ) => {
    const m = new THREE.MeshStandardMaterial({
      color: baseColor,
      map,
      bumpMap,
      bumpScale,
      metalness,
      roughness,
      envMapIntensity,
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

  const armorMat = new THREE.MeshStandardMaterial({
    color: palette.armor,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.04,
    metalness: isCasterCloth ? 0.25 : 0.78,
    roughness: isCasterCloth ? 0.68 : 0.32,
    envMapIntensity: isCasterCloth ? 1.2 : 1.75,
  });
  armorMat.userData.baseColorHex = palette.armor;

  const trimMat = new THREE.MeshStandardMaterial({
    color: palette.trim,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.03,
    metalness: 0.85,
    roughness: 0.25,
    envMapIntensity: 1.85,
  });
  trimMat.userData.baseColorHex = palette.trim;

  const clothMat = new THREE.MeshStandardMaterial({
    color: palette.cloth,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.055,
    metalness: 0.08,
    roughness: 0.84,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });
  clothMat.userData.baseColorHex = palette.cloth;

  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x4c3124,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.05,
    metalness: 0.12,
    roughness: 0.74,
    envMapIntensity: 1.15,
  });
  const boneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd6ccb8,
    map: textures.boneColor,
    bumpMap: textures.boneBump,
    bumpScale: 0.045,
    metalness: 0.1,
    roughness: 0.7,
    envMapIntensity: 1.2,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: palette.glow,
    emissive: palette.glow,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  glowMat.userData.defaultEmissive = palette.glow;
  glowMat.userData.defaultIntensity = 1.35;

  // Dedicated high-detail materials per equipment slot
  const cuirassMat = createSolidEquipMat(
    isCasterCloth ? palette.cloth : palette.armor,
    isCasterCloth ? textures.clothColor : textures.metalColor,
    isCasterCloth ? textures.clothBump : textures.metalBump,
    isCasterCloth ? 0.24 : 0.8,
    isCasterCloth ? 0.68 : 0.28,
    0.05
  );
  const pauldronMat = createSolidEquipMat(
    heroClass === 'mage' ? palette.cloth : palette.trim,
    heroClass === 'mage' ? textures.clothColor : textures.metalColor,
    heroClass === 'mage' ? textures.clothBump : textures.metalBump,
    heroClass === 'mage' ? 0.3 : 0.84,
    0.28,
    0.045
  );
  const helmMat = createSolidEquipMat(
    palette.cloth,
    textures.clothColor,
    textures.clothBump,
    0.2,
    0.78,
    0.05
  );
  const helmTrimMat = createSolidEquipMat(
    heroClass === 'necromancer' ? 0xd8cdb8 : palette.trim,
    heroClass === 'necromancer' ? textures.boneColor : textures.metalColor,
    heroClass === 'necromancer' ? textures.boneBump : textures.metalBump,
    heroClass === 'necromancer' ? 0.14 : 0.86,
    heroClass === 'necromancer' ? 0.66 : 0.25,
    0.04
  );
  const bootMat = createSolidEquipMat(
    0x5c3e2e,
    textures.clothColor,
    textures.clothBump,
    0.2,
    0.68,
    0.045
  );
  const greavesMat = createSolidEquipMat(
    palette.armor,
    isCasterCloth ? textures.clothColor : textures.metalColor,
    isCasterCloth ? textures.clothBump : textures.metalBump,
    isCasterCloth ? 0.26 : 0.78,
    isCasterCloth ? 0.66 : 0.32,
    0.045
  );
  const beltMat = createSolidEquipMat(
    palette.trim,
    textures.metalColor,
    textures.metalBump,
    0.82,
    0.28,
    0.035
  );
  let weaponEquipMats: THREE.MeshStandardMaterial[] = [];
  let weaponAccentMats: THREE.MeshStandardMaterial[] = [];

  // Pre-build sculpted anatomical boot foot profile (side silhouette extruded in X with bevel)
  const bootFootShape = new THREE.Shape();
  bootFootShape.moveTo(-0.11, 0.0); // heel bottom back
  bootFootShape.lineTo(0.24, 0.0); // sole front
  bootFootShape.quadraticCurveTo(0.275, 0.035, 0.23, 0.072); // upturned medieval sabaton toe tip
  bootFootShape.quadraticCurveTo(0.13, 0.105, 0.075, 0.145); // foot vamp / instep arch
  bootFootShape.lineTo(-0.08, 0.145); // ankle collar
  bootFootShape.lineTo(-0.115, 0.05); // heel back
  bootFootShape.closePath();

  const bootFootGeo = new THREE.ExtrudeGeometry(bootFootShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.024,
  });
  bootFootGeo.center();
  // Rotate so X length in shape becomes +Z forward foot direction
  bootFootGeo.rotateY(-Math.PI / 2);

  // Anatomical thigh cuisse lathe (wraps upper femur)
  const cuissePts = [
    new THREE.Vector2(0.122, -0.32),
    new THREE.Vector2(0.142, -0.20),
    new THREE.Vector2(0.154, -0.09),
    new THREE.Vector2(0.146, -0.02),
  ];
  const cuisseGeo = new THREE.LatheGeometry(cuissePts, 14);
  cuisseGeo.scale(1.02, 1.0, 1.12);

  // Anatomical sculpted shin greave / boot shaft lathe (local to kneePivot at y = -0.34)
  const bootShaftPts = [
    new THREE.Vector2(0.104, -0.26),
    new THREE.Vector2(0.116, -0.19),
    new THREE.Vector2(0.136, -0.09),
    new THREE.Vector2(0.145, -0.02),
    new THREE.Vector2(0.156, 0.01), // flared top cuff / greave lip
  ];
  const bootShaftGeo = new THREE.LatheGeometry(bootShaftPts, 14);
  bootShaftGeo.scale(0.98, 1.0, 1.08);

  const makeLeg = (xOff: number) => {
    const side = Math.sign(xOff);
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, 0.72, 0);

    // Upper thigh base column (inside hip pivot)
    const innerThigh = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.104, 0.36, 10), leatherMat)
    );
    innerThigh.position.y = -0.18;
    legPivot.add(innerThigh);

    // Sculpted thigh cuisse armor
    const cuisse = register(new THREE.Mesh(cuisseGeo, greavesMat));
    legPivot.add(cuisse);

    // Layered hip tasset plates hanging over upper outer thigh
    for (let t = 0; t < 3; t++) {
      const lame = register(
        new THREE.Mesh(
          new THREE.CylinderGeometry(
            0.168 - t * 0.006,
            0.175 - t * 0.006,
            0.052,
            12,
            1,
            true,
            -Math.PI * 0.42,
            Math.PI * 0.84
          ),
          greavesMat
        )
      );
      lame.position.y = -0.025 - t * 0.048;
      lame.rotation.y = side * 0.45;
      legPivot.add(lame);
    }

    // Articulated Knee Pivot (positive X rotation bends shin backward naturally)
    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.34, 0);
    legPivot.add(kneePivot);

    const innerShin = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.09, 0.28, 10), leatherMat)
    );
    innerShin.position.y = -0.14;
    kneePivot.add(innerShin);

    // Articulated Knee Poleyn (domed patella cop + outer heart-wing guard)
    const kneeDome = register(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        greavesMat
      )
    );
    kneeDome.rotation.x = Math.PI * 0.48;
    kneeDome.position.set(0, 0.01, 0.065);
    kneeDome.scale.set(1.0, 0.85, 1.15);

    const kneeWing = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.025, 8), trimMat)
    );
    kneeWing.rotation.z = Math.PI / 2;
    kneeWing.position.set(side * 0.125, 0.01, 0.03);
    kneePivot.add(kneeDome, kneeWing);

    // Sculpted Boot Shaft / Shin Greave
    const bootShaft = register(new THREE.Mesh(bootShaftGeo, greavesMat));
    kneePivot.add(bootShaft);

    // Front cuff trim
    const cuffRing = register(
      new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.022, 6, 14), trimMat)
    );
    cuffRing.rotation.x = Math.PI / 2;
    cuffRing.position.y = -0.015;
    kneePivot.add(cuffRing);

    // Buckled ankle & calf straps
    for (const sy of [-0.08, -0.23]) {
      const strap = register(
        new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.014, 6, 14), leatherMat)
      );
      strap.rotation.x = Math.PI / 2;
      strap.position.y = sy;
      const buckle = register(new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.038, 0.042), trimMat));
      buckle.position.set(side * 0.132, sy, 0.02);
      kneePivot.add(strap, buckle);
    }

    // Contoured Medieval Foot Vamp + Sole + Heel Spur
    const bootFoot = register(new THREE.Mesh(bootFootGeo, bootMat));
    bootFoot.position.set(0, -0.302, 0.068);
    kneePivot.add(bootFoot);

    // Articulated sabaton toe lames across foot arch
    for (let l = 0; l < 3; l++) {
      const lame = register(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.088 - l * 0.008, 0.095 - l * 0.008, 0.04, 10, 1, false, -Math.PI * 0.55, Math.PI * 1.1),
          bootMat
        )
      );
      lame.rotation.x = Math.PI * 0.38;
      lame.position.set(0, -0.285 - l * 0.012, 0.09 + l * 0.052);
      kneePivot.add(lame);
    }

    const sole = register(
      new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.036, 0.37), leatherMat)
    );
    sole.position.set(0, -0.362, 0.065);
    const spur = register(new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 5), trimMat));
    spur.rotation.x = -Math.PI / 2;
    spur.position.set(0, -0.31, -0.145);
    kneePivot.add(sole, spur);

    bodyGroup.add(legPivot);
    return { hip: legPivot, knee: kneePivot };
  };

  const leftLegRig = makeLeg(-0.22);
  const rightLegRig = makeLeg(0.22);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;

  // Anatomical Sculpted Torso Cuirass (oval ribcage LatheGeometry with tapered waist & gorget)
  const cuirassPts = [
    new THREE.Vector2(0.295, 0.71), // flared lower fauld skirt
    new THREE.Vector2(0.258, 0.79), // narrow athletic waist
    new THREE.Vector2(0.285, 0.92), // lower ribcage
    new THREE.Vector2(0.362, 1.16), // muscular chest expansion
    new THREE.Vector2(0.378, 1.32), // upper pectoral crest
    new THREE.Vector2(0.285, 1.44), // trapezius taper
    new THREE.Vector2(0.205, 1.48), // gorget throat base
    new THREE.Vector2(0.222, 1.54), // raised neck guard lip
  ];
  const cuirassGeo = new THREE.LatheGeometry(cuirassPts, 18);
  cuirassGeo.scale(1.18, 1.0, 0.85);
  const cuirassMesh = register(new THREE.Mesh(cuirassGeo, cuirassMat));
  bodyGroup.add(cuirassMesh);

  // Central breastplate V-ridge (deflection keel) + pectoral contours
  const keelShape = new THREE.Shape();
  keelShape.moveTo(0, 0.82);
  keelShape.lineTo(0.045, 1.14);
  keelShape.lineTo(0.03, 1.43);
  keelShape.lineTo(-0.03, 1.43);
  keelShape.lineTo(-0.045, 1.14);
  keelShape.closePath();
  const keelGeo = new THREE.ExtrudeGeometry(keelShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.018,
  });
  const keelMesh = register(new THREE.Mesh(keelGeo, cuirassMat));
  keelMesh.position.set(0, 0, 0.275);
  bodyGroup.add(keelMesh);

  // Raised Gorget Neck Guard collar
  const gorget = register(
    new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.036, 8, 16), trimMat)
  );
  gorget.rotation.x = Math.PI / 2;
  gorget.scale.set(1.14, 0.88, 1);
  gorget.position.y = 1.49;
  bodyGroup.add(gorget);

  // Class chest overlays
  if (heroClass === 'rogue') {
    // Crossed leather bandolier straps across chest
    for (const dir of [-1, 1]) {
      const strap = register(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.72, 0.04), leatherMat));
      strap.position.set(0, 1.16, 0.31);
      strap.rotation.z = dir * 0.55;
      bodyGroup.add(strap);
    }
  } else if (heroClass === 'necromancer') {
    // Sculpted ossuary rib arches wrapping the chest
    for (let r = 0; r < 4; r++) {
      const ribY = 1.32 - r * 0.1;
      const rib = register(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.32 - r * 0.018, 0.024, 6, 14, Math.PI * 1.1),
          boneTrimMat
        )
      );
      rib.rotation.x = Math.PI / 2 + 0.14;
      rib.rotation.z = -Math.PI * 0.05;
      rib.scale.set(1.15, 0.84, 1);
      rib.position.y = ribY;
      bodyGroup.add(rib);
    }
  }

  // Sculpted Anatomical Belt + Ornate Heraldic Buckle + Hip Pouch & Scabbard Frog
  const beltBand = register(
    new THREE.Mesh(new THREE.CylinderGeometry(0.276, 0.292, 0.12, 16), beltMat)
  );
  beltBand.scale.set(1.19, 1.0, 0.88);
  beltBand.position.y = 0.77;
  bodyGroup.add(beltBand);

  const beltBuckle = register(
    new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.045, 6), trimMat)
  );
  beltBuckle.rotation.x = Math.PI / 2;
  beltBuckle.position.set(0, 0.77, 0.27);
  const beltGem = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), glowMat), false);
  beltGem.position.set(0, 0.77, 0.298);

  const hipPouch = register(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.09), leatherMat));
  hipPouch.position.set(-0.35, 0.69, 0.04);
  hipPouch.rotation.z = 0.14;
  const hipClasp = register(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.025), trimMat));
  hipClasp.position.set(-0.4, 0.72, 0.04);
  bodyGroup.add(beltBuckle, beltGem, hipPouch, hipClasp);

  // Flowing front tabard / split surcoat beneath buckle
  const tabard = register(
    new THREE.Mesh(createTatteredClothGeometry(0.32, 0.48, 0.92), clothMat)
  );
  tabard.position.set(0, 0.54, 0.265);
  bodyGroup.add(tabard);

  const chestCore = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), glowMat), false);
  chestCore.position.set(0, 1.24, 0.355);
  bodyGroup.add(chestCore);

  // Sculpted Faceted Angular Armor Pauldron Shell helper (zero spherical bulbs!)
  const createPauldronWingGeo = (w = 0.25, h = 0.19, d = 0.3): THREE.BufferGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(-d * 0.5, -h * 0.22);
    shape.lineTo(-d * 0.34, h * 0.42);
    shape.lineTo(0, h * 0.62); // sharp central dorsal ridge peak
    shape.lineTo(d * 0.34, h * 0.42);
    shape.lineTo(d * 0.5, -h * 0.22);
    shape.lineTo(d * 0.28, -h * 0.04);
    shape.lineTo(0, -h * 0.14); // upward arch cutout over arm
    shape.lineTo(-d * 0.28, -h * 0.04);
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
    geo.rotateY(Math.PI / 2); // span width along X, arch profile along Z/Y
    return geo;
  };

  const mainPauldronGeo = createPauldronWingGeo(0.24, 0.2, 0.33);
  const lameGeo = createPauldronWingGeo(0.11, 0.09, 0.27);

  // Anatomical Multi-Lame Sculpted Pauldrons (angular winged cowl + haute-piece + scalloped lames)
  const buildPauldron = (side: -1 | 1) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(side * 0.44, 1.4, 0);
    pGroup.rotation.z = -side * 0.34;

    // 1. Sculpted peaked angular shoulder cowl (flares wider toward outer arm)
    const mainCup = register(new THREE.Mesh(mainPauldronGeo, pauldronMat));
    mainCup.position.set(side * 0.02, 0.03, 0);
    mainCup.rotation.z = -side * 0.14;
    pGroup.add(mainCup);

    // 2. Central beveled dorsal crest ridge + front/back lower wing border trims
    const dorsalCrest = register(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.044), trimMat));
    dorsalCrest.position.set(side * 0.025, 0.145, 0);
    dorsalCrest.rotation.z = -side * 0.16;
    pGroup.add(dorsalCrest);

    for (const fz of [-0.155, 0.155]) {
      const flankRim = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.032), trimMat));
      flankRim.position.set(side * 0.035, 0.005, fz);
      flankRim.rotation.z = -side * 0.14;
      pGroup.add(flankRim);
    }

    const outerCuffRim = register(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.035, 0.34), trimMat));
    outerCuffRim.position.set(side * 0.155, -0.02, 0);
    pGroup.add(outerCuffRim);

    // 3. Raised upturned haute-piece neck guard protecting throat & clavicle
    const hauteShape = new THREE.Shape();
    hauteShape.moveTo(-0.13, 0);
    hauteShape.lineTo(-0.08, 0.13);
    hauteShape.lineTo(0, 0.16);
    hauteShape.lineTo(0.08, 0.13);
    hauteShape.lineTo(0.13, 0);
    hauteShape.closePath();
    const hauteGeo = new THREE.ExtrudeGeometry(hauteShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelSegments: 1,
      bevelSize: 0.006,
      bevelThickness: 0.006,
    });
    hauteGeo.translate(0, 0, -0.014);
    hauteGeo.rotateY(Math.PI / 2);
    const hautePiece = register(new THREE.Mesh(hauteGeo, trimMat));
    hautePiece.position.set(-side * 0.105, 0.085, 0);
    hautePiece.rotation.z = side * 0.24;
    pGroup.add(hautePiece);

    // 4. Three stepped articulated angular arm lames beneath the outer wing
    for (let l = 0; l < 3; l++) {
      const lame = register(new THREE.Mesh(lameGeo, pauldronMat));
      const sc = 1 - l * 0.11;
      lame.scale.set(sc, 0.85, sc);
      lame.position.set(side * (0.045 - l * 0.012), -0.06 - l * 0.055, 0);
      lame.rotation.z = -side * 0.22;
      const lRim = register(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.26 * sc), trimMat));
      lRim.position.set(side * (0.095 - l * 0.014), -0.075 - l * 0.055, 0);
      pGroup.add(lame, lRim);
    }

    // 5. Class-distinct dark-fantasy shoulder silhouettes
    if (heroClass === 'rogue') {
      // Swept-back twin assassin blade fins + leather strap buckle
      for (const [fy, fz, sc] of [
        [0.12, -0.11, 1.0],
        [0.05, -0.15, 0.78],
      ]) {
        const fin = register(new THREE.Mesh(new THREE.ConeGeometry(0.036 * sc, 0.24 * sc, 4), armorMat));
        fin.position.set(side * 0.08, fy, fz);
        fin.rotation.x = -0.95;
        fin.rotation.z = -side * 0.35;
        pGroup.add(fin);
      }
      const clasp = register(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.05, 0.03), trimMat));
      clasp.position.set(side * 0.03, 0.06, 0.15);
      pGroup.add(clasp);
    } else if (heroClass === 'mage') {
      // Sweeping gilded arcane mantle wing crest + floating faceted mana crystal
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(side * 0.18, 0.04);
      wingShape.lineTo(side * 0.28, 0.22);
      wingShape.lineTo(side * 0.14, 0.14);
      wingShape.lineTo(0, 0.08);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelSegments: 1,
        bevelSize: 0.006,
        bevelThickness: 0.006,
      });
      wingGeo.translate(0, 0, -0.011);
      const wing = register(new THREE.Mesh(wingGeo, trimMat));
      wing.position.set(side * 0.02, 0.09, -0.02);
      wing.rotation.y = -side * 0.25;

      const crystal = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), glowMat), false);
      crystal.scale.set(0.8, 1.4, 0.8);
      crystal.position.set(side * 0.08, 0.17, 0.04);
      pGroup.add(wing, crystal);
    } else if (heroClass === 'necromancer') {
      // Curved ossuary ribcage arches + jagged bone horn + glowing soul rune
      for (const rz of [-0.075, 0.075]) {
        const rib = register(
          new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 5, 10, Math.PI * 0.9), boneTrimMat)
        );
        rib.position.set(side * 0.02, 0.02, rz);
        rib.rotation.y = side * 0.25;
        pGroup.add(rib);
      }
      const boneHorn = register(new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.28, 5), boneTrimMat));
      boneHorn.position.set(side * 0.11, 0.19, 0);
      boneHorn.rotation.z = -side * 0.45;
      const soulGem = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), glowMat), false);
      soulGem.position.set(side * 0.04, 0.07, 0.145);
      pGroup.add(boneHorn, soulGem);
    }

    bodyGroup.add(pGroup);
  };
  buildPauldron(-1);
  buildPauldron(1);

  // Sculpted Anatomical Head & Class-Specific Medieval Helmet (swappable dynamically when helmet is equipped)
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.69;

  // Inner shadowed head so helmet visor/hood frames a real head inside
  const innerHead = register(
    new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x0e0b14, roughness: 0.9 })
    )
  );
  headGroup.add(innerHead);

  const builtHelm = buildEquippedHelmetGroup(
    null,
    heroClass,
    textures,
    helmMat,
    helmTrimMat,
    glowMat
  );
  const helmVisualGroup = builtHelm.group;
  headGroup.add(helmVisualGroup);
  bodyGroup.add(headGroup);

  // Sculpted Arm + Vambrace Bracer + Gauntlet builder
  const buildArmBase = (parentArm: THREE.Group) => {
    const upperArm = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.082, 0.28, 10), leatherMat)
    );
    upperArm.position.y = -0.14;
    const vambrace = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.086, 0.26, 10), armorMat)
    );
    vambrace.position.y = -0.36;
    const gauntlet = register(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.12, 0.13), trimMat));
    gauntlet.position.y = -0.52;
    parentArm.add(upperArm, vambrace, gauntlet);
  };

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.38, 0);
  buildArmBase(leftArm);

  const offhandVisuals: THREE.Object3D[] = [];
  if (heroClass === 'rogue') {
    const daggerMat = glowMat.clone();
    weaponEquipMats.push(daggerMat);
    const dagger = register(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55, 4), daggerMat), false);
    dagger.rotation.x = Math.PI / 2;
    dagger.position.set(0, -0.52, 0.36);
    const grip=register(new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.18,8),leatherMat));
    grip.rotation.x=Math.PI/2;grip.position.set(0,-.52,.04);
    const guard=register(new THREE.Mesh(new THREE.BoxGeometry(.14,.04,.045),trimMat));
    guard.position.set(0,-.52,.12);
    leftArm.add(dagger,grip,guard);
    offhandVisuals.push(dagger,grip,guard);
  } else if (heroClass === 'necromancer') {
    const focus = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), glowMat), false);
    focus.position.set(-0.04, -0.5, 0.30);
    const cage = register(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 4, 6), trimMat));
    cage.position.copy(focus.position);
    const focusGrip=register(new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.20,8),trimMat));
    focusGrip.rotation.x=Math.PI/2;focusGrip.position.set(-.04,-.5,.1);
    leftArm.add(focus,cage,focusGrip);
    offhandVisuals.push(focus,cage,focusGrip);
  }
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.15, -0.38, 0.18);
  shieldPivot.rotation.y = -0.58;
  shieldPivot.rotation.z = 0.1;
  leftArm.add(shieldPivot);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.38, 0);
  buildArmBase(rightArm);

  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(0, -0.52, 0.08);
  rightArm.add(weaponPivot);

  const builtWeapon = buildEquippedWeaponGroup(null, heroClass, textures);
  weaponPivot.add(builtWeapon.group);
  weaponEquipMats = builtWeapon.baseMats;
  weaponAccentMats = builtWeapon.accentMats;

  bodyGroup.add(rightArm);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftKnee: leftLegRig.knee,
    rightKnee: rightLegRig.knee,
    leftArm,
    rightArm,
    weaponPivot,
    shieldPivot,
    offhandVisuals,
    hitMeshes,
    equipMaterials: {
      weapon: weaponEquipMats,
      shield: [],
      helmet: [helmMat, helmTrimMat],
      armor: [cuirassMat, pauldronMat],
      greaves: [greavesMat],
      boots: [bootMat],
      belt: [beltMat],
    },
    weaponAccentMaterials: weaponAccentMats,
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

const RARITY_GLOW_SPEC: Record<
  ItemRarity,
  { color: number; plateIntensity: number; accentIntensity: number }
> = {
  common: { color: 0x000000, plateIntensity: 0, accentIntensity: 0.25 },
  magic: { color: 0x3b82f6, plateIntensity: 0.055, accentIntensity: 0.72 },
  rare: { color: 0xfacc15, plateIntensity: 0.11, accentIntensity: 1.05 },
  legendary: { color: 0xf97316, plateIntensity: 0.19, accentIntensity: 1.45 },
};

function applyItemPaletteToMaterials(
  mats: THREE.MeshStandardMaterial[] | undefined,
  item: LootItem | null,
  heroClass: HeroClassId,
  textures: DungeonTextureSet
): void {
  if (!mats || mats.length === 0) return;
  if (!item) {
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      m.userData.boundIconId = null;
      m.color.setHex(m.userData.baseColorHex ?? 0x626b7a);
      m.map = (m.userData.defaultMap as THREE.Texture) ?? textures.metalColor;
      m.bumpMap = (m.userData.defaultBumpMap as THREE.Texture | null) ?? textures.metalBump;
      m.bumpScale = m.userData.defaultBumpScale ?? 0.045;
      m.metalness = m.userData.defaultMetalness ?? 0.65;
      m.roughness = m.userData.defaultRoughness ?? 0.35;
      m.envMapIntensity = m.userData.defaultEnvIntensity ?? 1.5;
      m.needsUpdate = true;
    }
    return;
  }

  const spec = getEquipmentVisualPalette(item, heroClass);
  const { bumpMap, bumpScale } = getFinishMaps(spec.finish, textures);

  for (let i = 0; i < mats.length; i++) {
    const m = mats[i];
    const targetHex = i === 0 ? spec.primary : spec.trim;
    // Lift color toward white slightly so icon swatch texture drives exact hue/gamma/brightness cleanly
    const c = new THREE.Color(targetHex).lerp(new THREE.Color(0xffffff), i === 0 ? 0.42 : 0.22);
    m.color.copy(c);
    m.bumpMap = bumpMap;
    m.bumpScale = bumpScale;
    m.metalness = i === 0 ? spec.metalness : Math.max(spec.metalness, 0.72);
    m.roughness = i === 0 ? spec.roughness : Math.min(spec.roughness, 0.34);
    m.envMapIntensity = spec.envIntensity;
    if (i === 0) {
      attachIconSwatchTexture(m, item.iconId, spec);
    } else {
      m.userData.boundIconId = null;
      m.map = spec.finish === 'cloth' ? textures.clothColor : textures.metalColor;
      m.needsUpdate = true;
    }
  }
}

export function syncHeroEquipmentAppearance(
  actor: ArticulatedActor,
  equipped: EquippedGear,
  heroClass: HeroClassId,
  textures: DungeonTextureSet
): void {
  const matMap = actor.equipMaterials;
  if (!matMap) return;

  // 1. Rebuild 3D Weapon Mesh in weaponPivot when weapon changes
  const weaponKey = equipped.weapon
    ? `${equipped.weapon.id}:${equipped.weapon.iconId}:${equipped.weapon.material}`
    : `none:${heroClass}`;
  if (actor.lastWeaponKey !== weaponKey) {
    actor.lastWeaponKey = weaponKey;
    disposeChildVisualGroup(actor.weaponPivot as THREE.Group);
    const builtWpn = buildEquippedWeaponGroup(equipped.weapon, heroClass, textures);
    actor.weaponPivot.add(builtWpn.group);
    matMap.weapon = builtWpn.baseMats;
    actor.weaponAccentMaterials = builtWpn.accentMats;
  }

  // The left forearm has a persistent pivot, moved by HeroMotion with the elbow.
  const shieldKey = equipped.shield?.id ?? 'none';
  if (actor.shieldPivot && actor.lastShieldKey !== shieldKey) {
    actor.lastShieldKey = shieldKey;
    // The shield owns its face texture; unlike shared equipment swatches it can be freed.
    actor.shieldPivot.traverse(obj => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
        obj.material.map?.dispose();
      }
    });
    disposeChildVisualGroup(actor.shieldPivot);
    matMap.shield = [];
    actor.shieldPivot.visible = !!equipped.shield;
    for (const visual of actor.offhandVisuals ?? []) visual.visible = !equipped.shield;
    if (equipped.shield) {
      const shield = buildShieldVisual(equipped.shield);
      actor.shieldPivot.add(shield.group);
      matMap.shield = shield.materials;
    }
  }

  // 2. Rebuild 3D Helmet Mesh in headGroup when helmet changes
  const helmetKey = equipped.helmet
    ? `${equipped.helmet.id}:${equipped.helmet.iconId}:${equipped.helmet.material}`
    : `none:${heroClass}`;
  if (actor.headGroup && actor.classHelmMats && actor.lastHelmetKey !== helmetKey) {
    actor.lastHelmetKey = helmetKey;
    if (actor.helmVisualGroup) {
      disposeChildVisualGroup(actor.helmVisualGroup);
      actor.headGroup.remove(actor.helmVisualGroup);
    }
    const builtHelm = buildEquippedHelmetGroup(
      equipped.helmet,
      heroClass,
      textures,
      actor.classHelmMats.helm,
      actor.classHelmMats.trim,
      actor.classHelmMats.glow
    );
    actor.helmVisualGroup = builtHelm.group;
    actor.headGroup.add(builtHelm.group);
    matMap.helmet = builtHelm.baseMats;
    actor.equipAccentMaterials = [actor.classHelmMats.glow, ...builtHelm.accentMats];
  }

  // 3. Sync Armor, Greaves, Boots, and Belt materials & icon-sampled swatch textures
  const gearKey = [
    equipped.armor ? `${equipped.armor.id}:${equipped.armor.iconId}:${equipped.armor.material}` : 'none',
    equipped.greaves ? `${equipped.greaves.id}:${equipped.greaves.iconId}:${equipped.greaves.material}` : 'none',
    equipped.boots ? `${equipped.boots.id}:${equipped.boots.iconId}:${equipped.boots.material}` : 'none',
    equipped.belt ? `${equipped.belt.id}:${equipped.belt.iconId}:${equipped.belt.material}` : 'none',
  ].join('|');

  if (actor.lastGearKey !== gearKey) {
    actor.lastGearKey = gearKey;
    applyItemPaletteToMaterials(matMap.armor, equipped.armor, heroClass, textures);
    applyItemPaletteToMaterials(matMap.greaves, equipped.greaves, heroClass, textures);
    applyItemPaletteToMaterials(matMap.boots, equipped.boots, heroClass, textures);
    applyItemPaletteToMaterials(matMap.belt, equipped.belt, heroClass, textures);

    // Also harmonize vambraces / trim / chest gem with equipped armor
    if (actor.armorBaseMaterials) {
      if (equipped.armor) {
        const armorSpec = getEquipmentVisualPalette(equipped.armor, heroClass);
        const vambraceCol = new THREE.Color(armorSpec.primary).lerp(new THREE.Color(0xffffff), 0.25);
        actor.armorBaseMaterials.armor.color.copy(vambraceCol);
        actor.armorBaseMaterials.armor.metalness = armorSpec.metalness;
        actor.armorBaseMaterials.armor.roughness = armorSpec.roughness;
        actor.armorBaseMaterials.armor.envMapIntensity = armorSpec.envIntensity;
        actor.armorBaseMaterials.trim.color.setHex(armorSpec.trim);
        actor.armorBaseMaterials.glow.color.setHex(armorSpec.glow);
        actor.armorBaseMaterials.glow.userData.defaultEmissive = armorSpec.glow;
        actor.armorBaseMaterials.glow.userData.defaultIntensity = Math.max(0.75, armorSpec.glowIntensity);
      } else {
        const aMat = actor.armorBaseMaterials.armor;
        const tMat = actor.armorBaseMaterials.trim;
        const defPalette = getEquipmentVisualPalette(null, heroClass);
        aMat.color.setHex(aMat.userData.baseColorHex ?? defPalette.primary);
        aMat.metalness = aMat.userData.defaultMetalness ?? defPalette.metalness;
        aMat.roughness = aMat.userData.defaultRoughness ?? defPalette.roughness;
        aMat.envMapIntensity = aMat.userData.defaultEnvIntensity ?? defPalette.envIntensity;
        tMat.color.setHex(tMat.userData.baseColorHex ?? defPalette.trim);
        const defGlow = actor.armorBaseMaterials.glow.userData.defaultEmissive ?? 0xea6a1a;
        actor.armorBaseMaterials.glow.color.setHex(defGlow);
      }
    }
  }
}

export function applyEquipmentRarityGlow(
  actor: ArticulatedActor,
  equipped: EquippedGear,
  pulsePhase = 0
): void {
  const map = actor.equipMaterials;
  if (!map) return;

  const slotPairs: [HeroVisualSlot, ItemRarity | null][] = [
    ['weapon', equipped.weapon?.rarity ?? null],
    ['shield', equipped.shield?.rarity ?? null],
    ['helmet', equipped.helmet?.rarity ?? null],
    ['armor', equipped.armor?.rarity ?? null],
    ['greaves', equipped.greaves?.rarity ?? null],
    ['boots', equipped.boots?.rarity ?? null],
    ['belt', equipped.belt?.rarity ?? null],
  ];

  for (let i = 0; i < slotPairs.length; i++) {
    const [slot, rarity] = slotPairs[i];
    const mats = map[slot];
    if (!mats) continue;
    const spec = rarity ? RARITY_GLOW_SPEC[rarity] : null;
    const pulse =
      rarity === 'legendary'
        ? 0.055 * Math.sin(pulsePhase * 4.2 + i * 1.1)
        : rarity === 'rare'
        ? 0.025 * Math.sin(pulsePhase * 3.0 + i)
        : 0;

    for (let m = 0; m < mats.length; m++) {
      const mat = mats[m];
      if (!spec || spec.plateIntensity <= 0) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      } else {
        mat.emissive.setHex(spec.color);
        mat.emissiveIntensity = spec.plateIntensity + pulse;
      }
    }
  }

  // Keep weapon crystals/flames & armor runes bright with subtle rarity amplification
  if (actor.weaponAccentMaterials) {
    const wRarity = equipped.weapon?.rarity ?? 'common';
    const wMult =
      wRarity === 'legendary' ? 1.25 + 0.2 * Math.sin(pulsePhase * 5) : wRarity === 'rare' ? 1.1 : 1.0;
    for (const am of actor.weaponAccentMaterials) {
      const baseHex = am.userData.defaultEmissive ?? 0xffffff;
      const baseInt = am.userData.defaultIntensity ?? 0.85;
      am.emissive.setHex(baseHex);
      am.emissiveIntensity = baseInt * wMult;
    }
  }
  if (actor.equipAccentMaterials) {
    const aRarity = equipped.armor?.rarity ?? equipped.helmet?.rarity ?? 'common';
    const aMult = aRarity === 'legendary' ? 1.25 : aRarity === 'rare' ? 1.1 : 1.0;
    for (const am of actor.equipAccentMaterials) {
      const baseHex = am.userData.defaultEmissive ?? 0xea6a1a;
      const baseInt = am.userData.defaultIntensity ?? 1.1;
      am.emissive.setHex(baseHex);
      am.emissiveIntensity = baseInt * aMult;
    }
  }
}

export function buildEnemyModel(
  kind: EnemyKind,
  textures: DungeonTextureSet,
  isElite = false,
  bossVariant?: BossArchetypeId,
  scaleMult = 1,
  showOverheadBar = kind !== 'boss'
): ArticulatedActor {
  if (kind !== 'boss') {
    return buildDetailedMonsterModel(kind, textures, isElite, scaleMult, showOverheadBar);
  }

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const baseScale = 2.25;
  const scale = baseScale * scaleMult;

  bodyGroup.scale.setScalar(scale);
  addShadow(root, textures.contactShadow, 0.92 * scale);

  const hitMeshes: THREE.Mesh[] = [];
  const register = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast;
    m.receiveShadow = true;
    hitMeshes.push(m);
    return m;
  };

  let pal: { main: number; accent: number; eye: number; cloth: number; trimCloth: number; metal: number; rough: number } = {
    main: 0x251f1e,
    accent: 0x6e4327,
    eye: 0xd94b1e,
    cloth: 0x49201b,
    trimCloth: 0x342a27,
    metal: 0.7,
    rough: 0.46,
  };
  if (kind === 'boss' && bossVariant) {
    if (bossVariant === 'bone_reaper') {
      pal = {
        main: 0x8f8878,
        accent: 0x4b4454,
        eye: 0x2dd4bf,
        cloth: 0x1e252e,
        trimCloth: 0x173738,
        metal: 0.38,
        rough: 0.68,
      };
    } else if (bossVariant === 'ash_inquisitor') {
      pal = {
        main: 0x302327,
        accent: 0x99652f,
        eye: 0xf97316,
        cloth: 0x5c1919,
        trimCloth: 0x3d221c,
        metal: 0.64,
        rough: 0.48,
      };
    } else if (bossVariant === 'plague_colossus') {
      pal = {
        main: 0x3b4538,
        accent: 0x5d4a31,
        eye: 0x4ade80,
        cloth: 0x263827,
        trimCloth: 0x383226,
        metal: 0.46,
        rough: 0.66,
      };
    } else if (bossVariant === 'iron_tyrant') {
      pal = {
        main: 0x2a2f3a,
        accent: 0x8d95a6,
        eye: 0xef4444,
        cloth: 0x3d1c22,
        trimCloth: 0x242934,
        metal: 0.84,
        rough: 0.34,
      };
    } else if (bossVariant === 'blood_archdemon') {
      pal = {
        main: 0x2d1717,
        accent: 0x8a3b22,
        eye: 0xfb923c,
        cloth: 0x541515,
        trimCloth: 0x331c1a,
        metal: 0.72,
        rough: 0.4,
      };
    }
  }

  const bodyMat = new THREE.MeshStandardMaterial({
    color: pal.main,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.055,
    metalness: pal.metal,
    roughness: pal.rough,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: pal.accent,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.055,
    metalness: 0.68,
    roughness: 0.48,
    flatShading: true,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: pal.cloth,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.07,
    metalness: 0.05,
    roughness: 0.94,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const trimClothMat = new THREE.MeshStandardMaterial({
    color: pal.trimCloth,
    map: textures.clothColor,
    bumpMap: textures.clothBump,
    bumpScale: 0.065,
    metalness: 0.06,
    roughness: 0.92,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0x7a7164,
    map: textures.boneColor,
    bumpMap: textures.boneBump,
    bumpScale: 0.05,
    metalness: 0.08,
    roughness: 0.85,
    flatShading: true,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: pal.eye,
    emissive: pal.eye,
    emissiveIntensity: 1.75,
    roughness: 0.25,
  });

  // Angular faceted Legs + Articulated Knee Joint + Angular Boots
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.65, 0);
    const thigh = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.34, 8), bodyMat)
    );
    thigh.position.y = -0.17;
    leg.add(thigh);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.32, 0);
    const knee = register(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.14), accentMat));
    knee.position.set(0, 0, 0.085);
    knee.rotation.x = 0.25;
    const shin = register(
      new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.080, 0.28, 8), bodyMat)
    );
    shin.position.y = -0.14;
    const boot = register(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.3), accentMat));
    const ankle=new THREE.Group();ankle.position.set(0,-.23,0);
    boot.position.set(0,0,.055);ankle.add(boot);
    const toe=register(new THREE.Mesh(new THREE.SphereGeometry(.12,8,5),accentMat));
    toe.scale.set(.84,.62,1.35);toe.position.set(0,-.045,.16);ankle.add(toe);
    const shinPlate=register(new THREE.Mesh(new THREE.BoxGeometry(.143,.24,.055),accentMat));
    shinPlate.position.set(0,-.145,.10);kneeGroup.add(shinPlate);
    kneeGroup.add(knee, shin, ankle);
    leg.add(kneeGroup);

    bodyGroup.add(leg);
    return { hip: leg, knee: kneeGroup, ankle };
  };

  const leftLegRig = makeLeg(-0.2);
  const rightLegRig = makeLeg(0.2);
  const leftLeg = leftLegRig.hip;
  const rightLeg = rightLegRig.hip;
  const leftKnee = leftLegRig.knee;
  const rightKnee = rightLegRig.knee;

  // Boss Cuirass + Keel Ridge + Gorget Spikes + Belt + Surcoat
  const torso = register(new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.27, 0.8, 10), bodyMat));
  torso.position.y = 1.08;
  bodyGroup.add(torso);
  // Overlapping abdominal plates and sculpted collar produce a more readable silhouette.
  for(let i=0;i<4;i++){
    const plate=register(new THREE.Mesh(new THREE.CylinderGeometry(.31+i*.022,.30+i*.02,.125,10,1,false,-Math.PI*.62,Math.PI*1.24),i%2?bodyMat:accentMat));
    plate.position.set(0,.84+i*.115,0);bodyGroup.add(plate);
  }
  for(const sign of [-1,1]){
    for(let i=0;i<3;i++){
      const rib=register(new THREE.Mesh(new THREE.BoxGeometry(.18,.045,.075),accentMat));
      rib.position.set(sign*(.15+i*.045),1.26-i*.105,.30-i*.02);
      rib.rotation.z=sign*(.20+i*.1);bodyGroup.add(rib);
    }
  }

  const chestKeel = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.26), accentMat));
  chestKeel.position.set(0, 1.16, 0.2);
  chestKeel.rotation.y = Math.PI / 4;
  bodyGroup.add(chestKeel);

  const belt = register(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.14, 6), accentMat));
  belt.position.y = 0.74;
  const buckle = register(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.09), accentMat));
  buckle.position.set(0, 0.74, 0.29);
  const surcoat = register(new THREE.Mesh(createTatteredClothGeometry(0.36, 0.62, 0.88), clothMat));
  surcoat.position.set(0, 0.48, 0.25);
  bodyGroup.add(belt, buckle, surcoat);

  const chestCore = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), eyeMat), false);
  chestCore.position.set(0, 1.18, 0.34);
  bodyGroup.add(chestCore);

  const gorget = register(new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.16, 6), accentMat));
  gorget.position.y = 1.46;
  bodyGroup.add(gorget);
  for (const sx of [-0.26, 0, 0.26]) {
    const gSpike = register(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), accentMat));
    gSpike.position.set(sx, 1.56, 0.28);
    gSpike.rotation.x = 0.45;
    bodyGroup.add(gSpike);
  }

  // Angular Spiked Pauldrons
  const pGeo = new THREE.CylinderGeometry(0.18, 0.3, 0.28, 5);
  const pL = register(new THREE.Mesh(pGeo, accentMat));
  pL.position.set(-0.46, 1.44, 0);
  pL.rotation.z = 0.48;
  const pR = register(new THREE.Mesh(pGeo, accentMat));
  pR.position.set(0.46, 1.44, 0);
  pR.rotation.z = -0.48;
  bodyGroup.add(pL, pR);

  const spGeo = new THREE.ConeGeometry(0.06, 0.38, 4);
  const sL = register(new THREE.Mesh(spGeo, accentMat));
  sL.position.set(-0.54, 1.64, 0);
  sL.rotation.z = 0.32;
  const sR = register(new THREE.Mesh(spGeo, accentMat));
  sR.position.set(0.54, 1.64, 0);
  sR.rotation.z = -0.32;
  bodyGroup.add(sL, sR);

  // Tattered Cloth Cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.44, -0.26);
  const capeMesh = register(
    new THREE.Mesh(createTatteredClothGeometry(0.88, 1.28, 1.18), clothMat)
  );
  capeMesh.position.y = -1.28 * 0.5;
  capeMesh.rotation.x = 0.16;
  capePivot.add(capeMesh);
  bodyGroup.add(capePivot);
  const cape: THREE.Object3D = capePivot;

  // Wings for winged boss archetypes
  let wings: { left: THREE.Object3D; right: THREE.Object3D } | undefined;
  if (!bossVariant || bossVariant === 'blood_archdemon' || bossVariant === 'ash_inquisitor') {
    const wScale = 1.2;
    const wingGeo = createAngularWingGeometry(wScale);
    const buildWing = (isLeft: boolean) => {
      const wg = new THREE.Group();
      wg.position.set(isLeft ? -0.18 : 0.18, 1.28, -0.26);
      const mem = register(new THREE.Mesh(wingGeo, clothMat));
      mem.rotation.y = isLeft ? -Math.PI + 0.36 : -0.36;
      const spar = register(
        new THREE.Mesh(new THREE.BoxGeometry(0.96 * wScale, 0.055 * wScale, 0.055 * wScale), accentMat)
      );
      spar.position.set(isLeft ? -0.45 * wScale : 0.45 * wScale, 0.32 * wScale, -0.14 * wScale);
      spar.rotation.z = isLeft ? -0.55 : 0.55;
      spar.rotation.y = isLeft ? 0.36 : -0.36;
      wg.add(mem, spar);
      return wg;
    };
    const leftWing = buildWing(true);
    const rightWing = buildWing(false);
    bodyGroup.add(leftWing, rightWing);
    wings = { left: leftWing, right: rightWing };
  }

  // Boss archetype silhouettes
  if (bossVariant === 'plague_colossus') {
    for (const [sx, sy, sz, rz] of [
      [-0.24, 1.65, -0.22, 0.35],
      [0.24, 1.72, -0.22, -0.35],
      [0, 1.56, -0.34, 0],
    ]) {
      const sp = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), eyeMat), false);
      sp.scale.set(0.7, 2.2, 0.7);
      sp.position.set(sx, sy, sz);
      sp.rotation.z = rz;
      bodyGroup.add(sp);
    }
  } else if (bossVariant === 'bone_reaper') {
    const hood = register(new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.68, 5), clothMat));
    hood.position.set(0, 1.76, -0.02);
    bodyGroup.add(hood);
  }

  // Head / Helm / Horns
  const headY = 1.62;
  const headStart=bodyGroup.children.length;
  if (bossVariant === 'iron_tyrant') {
    const helm = register(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.4, 10), bodyMat));
    helm.position.set(0, headY + 0.02, 0.02);
    const faceplate = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.18), accentMat));
    faceplate.position.set(0, headY, 0.15);
    faceplate.rotation.y = Math.PI / 4;
    const crest = register(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.38), clothMat));
    crest.position.set(0, headY + 0.25, -0.02);
    bodyGroup.add(helm, faceplate, crest);
    for (const cx of [-0.15, 0, 0.15]) {
      const crownSpike = register(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 4), accentMat));
      crownSpike.position.set(cx, headY + 0.29, 0.12);
      bodyGroup.add(crownSpike);
    }
    const visor = register(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.08), eyeMat), false);
    visor.position.set(0, headY + 0.03, 0.25);
    bodyGroup.add(visor);
  } else {
    const skull = register(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), bodyMat));
    skull.scale.set(1.02, 1.05, 1.1);
    skull.position.set(0, headY + 0.03, 0.04);
    const brow = register(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.07, 0.14), bodyMat));
    brow.position.set(0, headY + 0.1, 0.18);
    const jaw = register(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), accentMat));
    jaw.position.set(0, headY - 0.11, 0.1);
    bodyGroup.add(skull, brow, jaw);

    const tuskGeo = new THREE.ConeGeometry(0.035, 0.14, 4);
    for (const sign of [-1, 1]) {
      const tusk = register(new THREE.Mesh(tuskGeo, boneMat));
      tusk.position.set(sign * 0.08, headY - 0.04, 0.24);
      tusk.rotation.x = 0.25;
      const eye = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), eyeMat), false);
      eye.position.set(sign * 0.08, headY + 0.03, 0.24);
      const h1 = register(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 4), accentMat));
      h1.position.set(sign * 0.17, headY + 0.2, 0.02);
      h1.rotation.z = -sign * 0.65;
      const h2 = register(new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 4), boneMat));
      h2.position.set(sign * 0.3, headY + 0.38, 0.05);
      h2.rotation.z = -sign * 0.2;
      h2.rotation.x = 0.35;
      bodyGroup.add(tusk, eye, h1, h2);
    }
  }

  const headGroup=new THREE.Group();headGroup.position.y=headY;
  const headParts=bodyGroup.children.slice(headStart);bodyGroup.add(headGroup);
  bodyGroup.updateMatrixWorld(true);for(const node of headParts)headGroup.attach(node);
  // Arms & Boss Weapons
  const armRig=(side:number)=>{
    const arm=new THREE.Group();arm.position.set(side*.43,1.40,0);
    const shoulder=register(new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),bodyMat));arm.add(shoulder);
    const upper=register(new THREE.Mesh(new THREE.CylinderGeometry(.105,.085,.29,8),bodyMat));
    upper.position.y=-.14;arm.add(upper);
    const elbow=new THREE.Group();elbow.position.y=-.285;arm.add(elbow);
    const joint=register(new THREE.Mesh(new THREE.SphereGeometry(.105,8,6),accentMat));elbow.add(joint);
    const cuff=register(new THREE.Mesh(new THREE.CylinderGeometry(.12,.083,.23,8),accentMat));cuff.position.y=-.135;elbow.add(cuff);
    const fist=register(new THREE.Mesh(new THREE.SphereGeometry(.10,8,6),bodyMat));fist.scale.set(.82,1.05,.88);fist.position.set(0,-.27,.045);elbow.add(fist);
    for(let i=0;i<3;i++){const knuckle=register(new THREE.Mesh(new THREE.BoxGeometry(.041,.045,.045),accentMat));knuckle.position.set((i-1)*.055,-.26,.105);elbow.add(knuckle);}
    bodyGroup.add(arm);return {arm,elbow};
  };
  const l=armRig(-1),r=armRig(1),leftArm=l.arm,rightArm=r.arm;
  bodyGroup.updateMatrixWorld(true);
  leftArm.attach(pL);leftArm.attach(sL);rightArm.attach(pR);rightArm.attach(sR);
  if(bossVariant==='iron_tyrant'){
    const buckler=register(new THREE.Mesh(new THREE.CylinderGeometry(.4,.34,.07,10),accentMat));buckler.rotation.x=Math.PI/2;buckler.position.set(-.10,-.13,.16);
    const bossStud=register(new THREE.Mesh(new THREE.ConeGeometry(.1,.13,7),bodyMat));bossStud.rotation.x=Math.PI/2;bossStud.position.set(-.10,-.13,.23);
    l.elbow.add(buckler,bossStud);
  }
  const weaponPivot=new THREE.Group();weaponPivot.position.set(0,-.27,.08);r.elbow.add(weaponPivot);

  if (bossVariant === 'plague_colossus') {
    const haft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 1.48, 5), accentMat));
    haft.rotation.x = Math.PI / 2;
    haft.position.set(0, 0, 0.55);
    const head = register(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.58, 6), eyeMat), false);
    head.rotation.z = Math.PI / 2;
    head.position.set(0, 0, 1.15);
    weaponPivot.add(haft, head);
  } else if (bossVariant === 'bone_reaper') {
    const shaft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, 1.78, 6), boneMat));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.62);
    const scytheBlade = register(new THREE.Mesh(createJaggedCleaverGeometry(), accentMat));
    scytheBlade.scale.set(1.2, 1.05, 1.1);
    scytheBlade.rotation.y = Math.PI / 2;
    scytheBlade.rotation.z = -0.35;
    scytheBlade.position.set(-0.34, 0, 1.32);
    const skull = register(new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), boneMat));
    skull.position.set(0, 0, 1.44);
    weaponPivot.add(shaft, scytheBlade, skull);
  } else if (bossVariant === 'ash_inquisitor') {
    const shaft = register(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 1.72, 6), accentMat));
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.6);
    const halberdAxe = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.45), accentMat));
    halberdAxe.position.set(0.1, 0, 1.18);
    const flameOrb = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), eyeMat), false);
    flameOrb.position.set(0, 0, 1.46);
    weaponPivot.add(shaft, halberdAxe, flameOrb);
  } else {
    const blade = register(
      new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.09, 1.52),
        new THREE.MeshStandardMaterial({
          color: bossVariant === 'iron_tyrant' ? 0x94a3b8 : 0x6b3a24,
          map: textures.metalColor,
          bumpMap: textures.metalBump,
          bumpScale: 0.04,
          emissive: pal.eye,
          emissiveIntensity: 0.85,
          metalness: 0.8,
          roughness: 0.38,
          flatShading: true,
        })
      )
    );
    blade.position.set(0, 0, 0.5);
    const axeHead = register(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.44), accentMat));
    axeHead.position.set(0, 0, 1.06);
    const pommel = register(new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), accentMat));
    pommel.position.set(0, 0, -0.1);
    weaponPivot.add(blade, axeHead, pommel);
  }
  sizeHeldParts(weaponPivot,bossVariant==='bone_reaper'?[1.64,.78]:bossVariant==='ash_inquisitor'?[1.75,.48]:bossVariant==='plague_colossus'?[1.25,.48]:[1.20,.44]);
  const torsoPivot=new THREE.Group();torsoPivot.position.y=.66;
  const upperParts=bodyGroup.children.filter(o=>o!==leftLeg&&o!==rightLeg);bodyGroup.add(torsoPivot);
  bodyGroup.updateMatrixWorld(true);for(const part of upperParts)torsoPivot.attach(part);

  // World-space overhead HP bar (for regular monsters, elites, mini-bosses, and main bosses)
  let hpBarGroup: THREE.Group | undefined;
  let hpBarFill: THREE.Mesh | undefined;
  if (showOverheadBar) {
    const bar = createWorldHpBar(2.28 * scale, isElite ? 1.35 : 1.55, true);
    root.add(bar.group);
    hpBarGroup = bar.group;
    hpBarFill = bar.fill;
  }

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle:leftLegRig.ankle,rightAnkle:rightLegRig.ankle,leftElbow:l.elbow,rightElbow:r.elbow,torsoPivot,headGroup,
    leftArm,
    rightArm,
    weaponPivot,
    cape,
    wings,
    hpBarGroup,
    hpBarFill,
    hitMeshes,
  };
}

export function buildAlliedSkeletonModel(textures: DungeonTextureSet): ArticulatedActor {
  const root=new THREE.Group(),bodyGroup=new THREE.Group(),scale=.96;
  root.add(bodyGroup);bodyGroup.scale.setScalar(scale);
  addShadow(root,textures.contactShadow,.85);
  const hitMeshes:THREE.Mesh[]=[];
  const bone=new THREE.MeshStandardMaterial({color:0xd9ccb1,map:textures.boneColor,bumpMap:textures.boneBump,bumpScale:.025,roughness:.88,flatShading:true});
  const dark=new THREE.MeshStandardMaterial({color:0x151b1b,roughness:.99});
  const iron=new THREE.MeshStandardMaterial({color:0x59666a,map:textures.metalColor,metalness:.62,roughness:.53});
  const glow=new THREE.MeshStandardMaterial({color:0x53e8cb,emissive:0x20a990,emissiveIntensity:1.55,roughness:.44});
  const batches=new Map<THREE.Group,Map<THREE.Material,THREE.BufferGeometry[]>>();
  const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
  function put(parent:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,pos:THREE.Vector3,sc?:THREE.Vector3,quat?:THREE.Quaternion){
    if(geo.index){const prior=geo;geo=geo.toNonIndexed();prior.dispose();}
    geo.applyMatrix4(new THREE.Matrix4().compose(pos,quat??new THREE.Quaternion(),sc??V(1,1,1)));
    if(!batches.has(parent))batches.set(parent,new Map());
    const batch=batches.get(parent)!;if(!batch.has(mat))batch.set(mat,[]);batch.get(mat)!.push(geo);
  }
  function ell(parent:THREE.Group,x:number,y:number,z:number,sx:number,sy:number,sz:number,mat=bone){
    put(parent,new THREE.SphereGeometry(1,10,7),mat,V(x,y,z),V(sx,sy,sz));
  }
  function bar(parent:THREE.Group,a:THREE.Vector3,b:THREE.Vector3,r1:number,r2=r1,mat=bone){
    put(parent,new THREE.CylinderGeometry(r2,r1,a.distanceTo(b),7),mat,a.clone().lerp(b,.5),undefined,new THREE.Quaternion().setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize()));
  }
  function curve(parent:THREE.Group,pts:THREE.Vector3[],r:number,mat=bone){
    put(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,r,6,false),mat,V(0,0,0));
  }
  function box(parent:THREE.Group,x:number,y:number,z:number,w:number,h:number,d:number,mat=bone){
    put(parent,new THREE.BoxGeometry(w,h,d),mat,V(x,y,z));
  }
  const ring=new THREE.Mesh(new THREE.RingGeometry(.46,.58,24),new THREE.MeshBasicMaterial({color:0x2dd4bf,transparent:true,opacity:.48,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;ring.position.y=.04;root.add(ring);
  const legs=[-1,1].map(s=>{
    const leg=new THREE.Group();leg.position.set(s*.145,.85,0);bodyGroup.add(leg);
    ell(leg,0,-.045,0,.082,.08,.075);
    bar(leg,V(0,-.06,0),V(s*.022,-.40,0),.043,.052);
    ell(leg,s*.022,-.40,0,.078,.073,.065);
    const knee=new THREE.Group();knee.position.set(s*.022,-.41,0);leg.add(knee);
    ell(knee,0,0,.035,.057,.058,.052);
    bar(knee,V(-s*.027,-.03,0),V(-s*.024,-.36,0),.043,.033);
    bar(knee,V(s*.042,-.035,-.012),V(s*.038,-.35,-.015),.018,.021);
    ell(knee,0,-.365,.012,.06,.044,.061);
    ell(knee,0,-.394,.082,.072,.036,.103);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.032;
      bar(knee,V(x,-.395,.075),V(x,-.397,.192-Math.abs(i-1.5)*.018),.016,.013);
    }
    return {leg,knee};
  });
  // Exposed spine, sacrum and open pelvic arch, with no cloth hiding the bones.
  for(let i=0;i<10;i++){
    const y=.86+i*.058;
    ell(bodyGroup,0,y,-.066,.068,.036,.061);
    ell(bodyGroup,0,y,-.124,.026,.026,.043);
  }
  ell(bodyGroup,0,.88,-.062,.085,.12,.08);
  for(const s of [-1,1]){
    ell(bodyGroup,s*.151,.91,-.017,.12,.11,.08);
    curve(bodyGroup,[V(s*.21,.92,-.03),V(s*.24,.80,.015),V(s*.12,.72,.10),V(0,.76,.10)],.042);
    ell(bodyGroup,s*.151,.8,.013,.067,.067,.067);
  }
  // Six separate C-shaped pairs of ribs form a genuinely open cage.
  for(let i=0;i<6;i++){
    const y=1.38-i*.074,w=.20+.072*Math.sin((i+1)/7*Math.PI),depth=.16+.03*Math.sin(i*.7);
    for(const s of [-1,1]){
      curve(bodyGroup,[V(s*.035,y,-.09),V(s*w*.74,y-.014,-.115),V(s*w,y-.055,.02),V(s*w*.70,y-.065,depth),V(s*.045,y-.038,depth+.025)],.021+(i===0?.004:0));
    }
  }
  ell(bodyGroup,0,1.20,.193,.041,.19,.031);
  for(const s of [-1,1]){
    curve(bodyGroup,[V(0,1.444,.09),V(s*.15,1.45,.105),V(s*.30,1.43,.006)],.032);
    ell(bodyGroup,s*.22,1.38,-.105,.085,.13,.038);
  }
  bar(bodyGroup,V(0,1.43,-.025),V(0,1.56,0),.063,.052);
  // Sculpted cranium, zygomatic arches, dark recessed sockets, nasal cavity and teeth.
  ell(bodyGroup,0,1.72,-.012,.145,.164,.143);
  ell(bodyGroup,0,1.647,.085,.132,.102,.092);
  for(const s of [-1,1]){
    ell(bodyGroup,s*.077,1.697,.147,.058,.057,.030,dark);
    ell(bodyGroup,s*.077,1.696,.173,.016,.018,.009,glow);
    ell(bodyGroup,s*.087,1.765,.11,.068,.026,.042);
    ell(bodyGroup,s*.128,1.632,.084,.033,.044,.065);
    curve(bodyGroup,[V(s*.128,1.628,.063),V(s*.105,1.542,.061),V(s*.077,1.518,.14),V(0,1.517,.157)],.031);
  }
  const nose=new THREE.Shape();nose.moveTo(0,.033);nose.lineTo(-.025,-.025);nose.lineTo(.025,-.025);nose.closePath();
  const noseGeo=new THREE.ExtrudeGeometry(nose,{depth:.012,bevelEnabled:false});
  put(bodyGroup,noseGeo,dark,V(0,1.641,.176));
  ell(bodyGroup,0,1.574,.139,.087,.032,.045,dark);
  for(let i=0;i<8;i++){
    const x=(i-3.5)*.019,z=.172-Math.abs(x)*.25;
    box(bodyGroup,x,1.602,z,.015,.030,.023);
    box(bodyGroup,x,1.548,z,.015,.025,.023);
  }
  const arms=[-1,1].map(s=>{
    const arm=new THREE.Group();arm.position.set(s*.31,1.42,0);bodyGroup.add(arm);
    ell(arm,0,-.015,0,.074,.073,.07);
    bar(arm,V(0,-.045,0),V(s*.015,-.26,0),.037,.044);
    ell(arm,s*.015,-.27,0,.055,.059,.055);
    // Radius and ulna remain separated all the way to the wrist.
    for(const dx of [-.025,.025])bar(arm,V(dx,-.29,0),V(dx*.6,-.49,.045),.018,.020);
    ell(arm,0,-.51,.045,.052,.045,.043);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*.024;
      curve(arm,[V(x,-.52,.045),V(x,-.586,.055),V(x,-.608,.091)],.012);
    }
    curve(arm,[V(-s*.04,-.52,.055),V(-s*.062,-.555,.082),V(-s*.038,-.588,.10)],.014);
    if(s===1)ell(arm,0,-.56,.075,.045,.043,.042);
    return arm;
  });
  const weaponPivot=new THREE.Group();weaponPivot.position.set(0,-.56,.08);arms[1].add(weaponPivot);
  bar(weaponPivot,V(0,0,-.32),V(0,0,.99),.028,.034,iron);
  const blade=new THREE.Shape();blade.moveTo(0,.0);blade.lineTo(.13,.14);blade.lineTo(.17,.39);blade.lineTo(.045,.65);blade.lineTo(-.065,.47);blade.lineTo(-.055,.10);blade.closePath();
  put(weaponPivot,new THREE.ExtrudeGeometry(blade,{depth:.035,bevelEnabled:true,bevelSize:.014,bevelThickness:.012,bevelSegments:1}),iron,V(0,0,.91),undefined,new THREE.Quaternion().setFromAxisAngle(V(1,0,0),Math.PI/2));
  bar(weaponPivot,V(.02,0,1),V(.04,0,1.55),.013,.007,glow);
  for(const [parent,groups] of batches)for(const [material,geos] of groups){
    const geometry=mergeGeometries(geos);geos.forEach(g=>g.dispose());
    const m=new THREE.Mesh(geometry,material);m.castShadow=material!==glow;m.receiveShadow=true;parent.add(m);hitMeshes.push(m);
  }
  sizeHeldParts(weaponPivot,[1.55,.29]);
  const hpGroup=new THREE.Group();hpGroup.position.y=2.1;hpGroup.visible=false;
  const hpBg=new THREE.Mesh(new THREE.PlaneGeometry(.92,.13),new THREE.MeshBasicMaterial({color:0x061314,side:THREE.DoubleSide}));
  const hpFill=new THREE.Mesh(new THREE.PlaneGeometry(.84,.08),new THREE.MeshBasicMaterial({color:0x14b8a6,side:THREE.DoubleSide}));
  hpFill.position.z=.01;hpGroup.add(hpBg,hpFill);root.add(hpGroup);
  return {root,bodyGroup,leftLeg:legs[0].leg,rightLeg:legs[1].leg,leftKnee:legs[0].knee,rightKnee:legs[1].knee,leftArm:arms[0],rightArm:arms[1],weaponPivot,hpBarGroup:hpGroup,hpBarFill:hpFill,hitMeshes};
}

export function scaleBoxUVs(
  geo: THREE.BufferGeometry,
  width: number,
  height: number,
  depth: number,
  tileMeters = DUNGEON_WALL_TILE_METERS
): void {
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  if (!uv || !norm) return;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    let sx = width / tileMeters;
    let sy = height / tileMeters;
    if (nx > 0.5) {
      sx = depth / tileMeters;
      sy = height / tileMeters;
    } else if (ny > 0.5) {
      sx = width / tileMeters;
      sy = depth / tileMeters;
    }
    uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  }
  uv.needsUpdate = true;
}

export function buildWallTorchSconce(): {
  group: THREE.Group;
  flameMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2e2b33,
    metalness: 0.82,
    roughness: 0.42,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2618,
    roughness: 0.88,
    flatShading: true,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff6a1a,
    emissive: 0xff5a12,
    emissiveIntensity: 1.8,
    roughness: 0.35,
  });

  // Wall backplate & forged iron bracket
  const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.06), ironMat);
  backplate.position.set(0, 0, 0.03);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.32), ironMat);
  arm.position.set(0, -0.02, 0.18);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.07, 0.1, 6), ironMat);
  collar.position.set(0, 0.04, 0.32);
  collar.rotation.x = 0.3;

  // Angled torch shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.036, 0.52, 6), woodMat);
  shaft.position.set(0, 0.08, 0.34);
  shaft.rotation.x = 0.32;

  const emberHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), emberMat);
  emberHead.position.set(0, 0.33, 0.42);

  // Flame cone + bright core
  const flameMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.38, 5),
    new THREE.MeshBasicMaterial({ color: 0xff8f33 })
  );
  flameMesh.position.set(0, 0.52, 0.43);

  const innerCore = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.22, 5),
    new THREE.MeshBasicMaterial({ color: 0xffe49e })
  );
  innerCore.position.set(0, -0.04, 0);
  flameMesh.add(innerCore);

  group.add(backplate, arm, collar, shaft, emberHead, flameMesh);
  return { group, flameMesh };
}

export function buildGothicPillar(
  wallTexture: THREE.Texture,
  withBrazier = true,
  wallBump?: THREE.Texture
): {
  group: THREE.Group;
  flameMesh: THREE.Mesh | null;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    bumpMap: wallBump ?? null,
    bumpScale: 0.018,
    color: 0xf5f2ee,
    roughness: 0.96,
    metalness: 0,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x35313c,
    metalness: 0.85,
    roughness: 0.38,
    flatShading: true,
  });

  const baseGeo = new THREE.BoxGeometry(2.1, 0.65, 2.1);
  scaleBoxUVs(baseGeo, 2.1, 0.65, 2.1, DUNGEON_WALL_TILE_METERS);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 0.325;
  base.castShadow = true;
  base.receiveShadow = true;

  const shaftGeo = new THREE.CylinderGeometry(0.72, 0.82, 5.0, 8);
  const shaftUv = shaftGeo.attributes.uv;
  if (shaftUv) {
    for (let i = 0; i < shaftUv.count; i++) {
      shaftUv.setXY(i, shaftUv.getX(i) * (Math.PI*1.54/DUNGEON_WALL_TILE_METERS), shaftUv.getY(i) * (5/DUNGEON_WALL_TILE_METERS));
    }
    shaftUv.needsUpdate = true;
  }
  const shaft = new THREE.Mesh(shaftGeo, stoneMat);
  shaft.position.y = 3.1;
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  const capGeo = new THREE.BoxGeometry(1.95, 0.55, 1.95);
  scaleBoxUVs(capGeo, 1.95, 0.55, 1.95, DUNGEON_WALL_TILE_METERS);
  const capital = new THREE.Mesh(capGeo, stoneMat);
  capital.position.y = 5.75;
  capital.castShadow = true;

  group.add(base, shaft, capital);

  let flameMesh: THREE.Mesh | null = null;
  if (withBrazier) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.55), ironMat);
    bracket.position.set(0, 2.35, 0.82);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.24, 6), ironMat);
    bowl.position.set(0, 2.52, 1.05);

    flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.45, 5),
      new THREE.MeshBasicMaterial({ color: 0xff9436 })
    );
    flameMesh.position.set(0, 2.82, 1.05);

    group.add(bracket, bowl, flameMesh);
  }

  return { group, flameMesh };
}

export function buildPartitionWall(
  width: number,
  depth: number,
  wallTexture: THREE.Texture,
  wallBump?: THREE.Texture,
  withBuiltinDetails = true,
  wallHeight = 2.4,
  cap = true
): {
  group: THREE.Group;
  flameMeshes: THREE.Mesh[];
  torchLocalPositions: THREE.Vector3[];
} {
  const group = new THREE.Group();
  const flameMeshes: THREE.Mesh[] = [];
  const torchLocalPositions: THREE.Vector3[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    bumpMap: wallBump ?? null,
    bumpScale: 0.018,
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38333d,
    roughness: 0.62,
    metalness: 0.36,
    flatShading: true,
  });

  // Low-profile gothic ruin wall (2.4m tall) so camera never loses sight of the hero behind it
  const bodyGeo = new THREE.BoxGeometry(width, wallHeight, depth);
  scaleBoxUVs(bodyGeo, width, wallHeight, depth, DUNGEON_WALL_TILE_METERS);
  const body = new THREE.Mesh(bodyGeo, stoneMat);
  body.position.y = wallHeight / 2;
  body.castShadow = true;
  body.receiveShadow = true;

  const copingW = withBuiltinDetails ? width + 0.25 : width;
  const copingD = withBuiltinDetails ? depth + 0.25 : depth;
  const coping = new THREE.Mesh(
    new THREE.BoxGeometry(copingW, 0.26, copingD),
    trimMat
  );
  coping.position.y = wallHeight + 0.13;
  coping.castShadow = true;
  coping.receiveShadow = true;
  group.add(body);
  if(cap)group.add(coping);else coping.geometry.dispose();

  // Corner end pilasters + wall-mounted iron torch sconces along both faces (legacy thin walls only)
  const isHorizontal = width >= depth;
  const majorLen = isHorizontal ? width : depth;
  const minorThick = isHorizontal ? depth : width;
  const endOffset = majorLen * 0.5 - 0.5;

  if (withBuiltinDetails && majorLen >= 6) {
    for (const sign of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.9, 1.4), trimMat);
      post.position.set(isHorizontal ? sign * endOffset : 0, 1.45, isHorizontal ? 0 : sign * endOffset);
      post.castShadow = true;
      group.add(post);
    }

    // Mount sconces on the wall faces (1 pair on medium walls, 2-3 spaced pairs on long corridor walls)
    const spanPositions =
      majorLen >= 26
        ? [-majorLen * 0.34, 0, majorLen * 0.34]
        : majorLen >= 17
        ? [-majorLen * 0.28, majorLen * 0.28]
        : [0];
    const faceOffset = minorThick * 0.5;
    const torchY = 1.72;

    for (const span of spanPositions) {
      for (const faceSign of [-1, 1]) {
        const { group: sconce, flameMesh } = buildWallTorchSconce();
        if (isHorizontal) {
          sconce.position.set(span, torchY, faceSign * faceOffset);
          sconce.rotation.y = faceSign > 0 ? 0 : Math.PI;
          torchLocalPositions.push(new THREE.Vector3(span, torchY + 0.55, faceSign * (faceOffset + 0.6)));
        } else {
          sconce.position.set(faceSign * faceOffset, torchY, span);
          sconce.rotation.y = faceSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          torchLocalPositions.push(new THREE.Vector3(faceSign * (faceOffset + 0.6), torchY + 0.55, span));
        }
        group.add(sconce);
        flameMeshes.push(flameMesh);
      }
    }
  }

  return { group, flameMeshes, torchLocalPositions };
}

export function buildArchway(
  openingWidth: number,
  thickness: number,
  wallTexture: THREE.Texture,
  wallBump?: THREE.Texture
): {
  group: THREE.Group;
  flameMeshes: THREE.Mesh[];
  torchLocalPositions: THREE.Vector3[];
} {
  const group = new THREE.Group();
  const flameMeshes: THREE.Mesh[] = [];
  const torchLocalPositions: THREE.Vector3[] = [];

  const stoneMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    bumpMap: wallBump ?? null,
    bumpScale: 0.018,
    color: 0xf5f2ee,
    roughness: 0.96,
    metalness: 0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b3545,
    roughness: 0.58,
    metalness: 0.42,
    flatShading: true,
  });

  const jambWidth = 1.3;
  const jambHeight = 3.25;
  const jambDepth = thickness + 0.28;
  const halfOpen = openingWidth * 0.5;
  const jambCenterX = halfOpen + jambWidth * 0.5;

  // Left and right carved stone jambs + plinths + capitals (center opening remains 100% open)
  for (const sign of [-1, 1]) {
    const cx = sign * jambCenterX;

    const plinthGeo = new THREE.BoxGeometry(jambWidth + 0.24, 0.42, jambDepth + 0.22);
    scaleBoxUVs(plinthGeo, jambWidth + 0.24, 0.42, jambDepth + 0.22, DUNGEON_WALL_TILE_METERS);
    const plinth = new THREE.Mesh(plinthGeo, trimMat);
    plinth.position.set(cx, 0.21, 0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const jambGeo = new THREE.BoxGeometry(jambWidth, jambHeight, jambDepth);
    scaleBoxUVs(jambGeo, jambWidth, jambHeight, jambDepth, DUNGEON_WALL_TILE_METERS);
    const jamb = new THREE.Mesh(jambGeo, stoneMat);
    jamb.position.set(cx, jambHeight * 0.5, 0);
    jamb.castShadow = true;
    jamb.receiveShadow = true;

    const capGeo = new THREE.BoxGeometry(jambWidth + 0.28, 0.34, jambDepth + 0.24);
    scaleBoxUVs(capGeo, jambWidth + 0.28, 0.34, jambDepth + 0.24, DUNGEON_WALL_TILE_METERS);
    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.set(cx, 2.72, 0);
    cap.castShadow = true;
    cap.receiveShadow = true;

    group.add(plinth, jamb, cap);

    // Wall sconces mounted on front & back faces of both jambs
    const sconceY = 1.92;
    const faceZ = jambDepth * 0.5;
    for (const faceSign of [-1, 1]) {
      const { group: sconce, flameMesh } = buildWallTorchSconce();
      sconce.position.set(cx, sconceY, faceSign * faceZ);
      sconce.rotation.y = faceSign > 0 ? 0 : Math.PI;
      group.add(sconce);
      flameMeshes.push(flameMesh);
    }
  }

  // Light anchors centered on front and back of the arch so pooled lights illuminate both jamb sconces evenly
  const lightZ = jambDepth * 0.5 + 0.72;
  torchLocalPositions.push(new THREE.Vector3(0, 2.45, lightZ));
  torchLocalPositions.push(new THREE.Vector3(0, 2.45, -lightZ));

  // Overhead curved stone arch voussoirs spanning openingWidth cleanly above y = 2.75m
  const archBaseY = 2.75;
  const archRadius = halfOpen + 0.35;
  const segments = 7;
  const spanAngle = Math.PI * 0.76;
  const segArc = (archRadius * spanAngle) / segments;
  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments - 0.5; // -0.5 .. +0.5
    const angle = t * spanAngle;
    const vx = Math.sin(angle) * archRadius;
    const vy = archBaseY + (Math.cos(angle) - Math.cos(spanAngle * 0.5)) * (archRadius * 0.44) + 0.32;
    const isKeystone = i === Math.floor(segments / 2);
    const vGeo = new THREE.BoxGeometry(
      segArc + 0.24,
      isKeystone ? 0.78 : 0.62,
      thickness + (isKeystone ? 0.34 : 0.16)
    );
    scaleBoxUVs(vGeo, segArc + 0.24, 0.68, thickness + 0.2, DUNGEON_WALL_TILE_METERS);
    const voussoir = new THREE.Mesh(vGeo, isKeystone ? trimMat : stoneMat);
    voussoir.position.set(vx, vy, 0);
    voussoir.rotation.z = -angle * 0.65;
    voussoir.castShadow = true;
    voussoir.receiveShadow = true;
    group.add(voussoir);
  }

  // Top stone lintel & coping crowning the archway
  const totalSpan = openingWidth + jambWidth * 2 + 0.2;
  const headerGeo = new THREE.BoxGeometry(totalSpan, 0.48, thickness + 0.18);
  scaleBoxUVs(headerGeo, totalSpan, 0.48, thickness + 0.18, DUNGEON_WALL_TILE_METERS);
  const header = new THREE.Mesh(headerGeo, stoneMat);
  header.position.set(0, 4.02, 0);
  header.castShadow = true;
  header.receiveShadow = true;

  const crown = new THREE.Mesh(new THREE.BoxGeometry(totalSpan + 0.28, 0.24, thickness + 0.4), trimMat);
  crown.position.set(0, 4.35, 0);
  crown.castShadow = true;
  group.add(header, crown);

  return { group, flameMeshes, torchLocalPositions };
}

export function buildBarrelProp(textures?: DungeonTextureSet): THREE.Group {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x734929,
    map: textures?.woodColor ?? null,
    bumpMap: textures?.woodBump ?? null,
    bumpScale: 0.04,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: true,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b3838,
    map: textures?.metalColor ?? null,
    bumpMap: textures?.metalBump ?? null,
    bumpScale: 0.03,
    roughness: 0.42,
    metalness: 0.78,
    flatShading: true,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.98, 8), woodMat);
  body.position.y = 0.49;
  body.castShadow = true;
  body.receiveShadow = true;

  const hoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.025, 4, 8), ironMat);
  hoop1.rotation.x = Math.PI / 2;
  hoop1.position.y = 0.25;

  const hoop2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 4, 8), ironMat);
  hoop2.rotation.x = Math.PI / 2;
  hoop2.position.y = 0.74;

  group.add(body, hoop1, hoop2);
  return group;
}

export function buildPortalGate(
  wallTexture: THREE.Texture,
  runeTexture: THREE.Texture,
  wallBump?: THREE.Texture
): {
  group: THREE.Group;
  runeDisc: THREE.Mesh;
  coreBeam: THREE.Mesh;
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: wallTexture,
    bumpMap: wallBump ?? null,
    bumpScale: 0.018,
    color: 0xf5f2ee,
    roughness: 0.96,
    metalness: 0,
  });

  const leftGeo = new THREE.BoxGeometry(0.75, 4.2, 0.75);
  scaleBoxUVs(leftGeo, 0.75, 4.2, 0.75, DUNGEON_WALL_TILE_METERS);
  const leftPost = new THREE.Mesh(leftGeo, stoneMat);
  leftPost.position.set(-1.6, 2.1, 0);
  leftPost.castShadow = true;

  const rightGeo = new THREE.BoxGeometry(0.75, 4.2, 0.75);
  scaleBoxUVs(rightGeo, 0.75, 4.2, 0.75, DUNGEON_WALL_TILE_METERS);
  const rightPost = new THREE.Mesh(rightGeo, stoneMat);
  rightPost.position.set(1.6, 2.1, 0);
  rightPost.castShadow = true;

  const archGeo = new THREE.BoxGeometry(4.2, 0.8, 0.9);
  scaleBoxUVs(archGeo, 4.2, 0.8, 0.9, DUNGEON_WALL_TILE_METERS);
  const arch = new THREE.Mesh(archGeo, stoneMat);
  arch.position.set(0, 4.4, 0);
  arch.castShadow = true;

  const runeDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: runeTexture,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  runeDisc.rotation.x = -Math.PI / 2;
  runeDisc.position.y = 0.04;

  const coreBeam = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 3.8),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  coreBeam.position.set(0, 2.0, 0);

  group.add(leftPost, rightPost, arch, runeDisc, coreBeam);
  return { group, runeDisc, coreBeam };
}
