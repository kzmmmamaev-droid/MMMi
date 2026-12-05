import * as THREE from 'three';
import { DungeonTextureSet } from './textures';

export interface ChestRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  sealRing: THREE.Mesh;
  lockMesh: THREE.Mesh;
}

export interface AltarRig {
  group: THREE.Group;
  auraRing: THREE.Mesh;
  crystalMesh: THREE.Mesh;
}

export type AltarStyle = 'blood' | 'arcane' | 'bone';
export type FurnitureKind = 'bench' | 'rack' | 'shelf' | 'sarcophagus';

function makeSeededRand(seed: number): () => number {
  let s = (seed | 0) ^ 0x9e3779b9;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWoodMat(textures: DungeonTextureSet, tint = 0x6b472b): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: textures.woodColor,
    bumpMap: textures.woodBump,
    bumpScale: 0.045,
    roughness: 0.86,
    metalness: 0.06,
    flatShading: true,
  });
}

function makeStoneMat(textures: DungeonTextureSet, tint = 0x8e879b): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: textures.wallColor,
    bumpMap: textures.wallBump,
    bumpScale: 0.075,
    roughness: 0.86,
    metalness: 0.1,
    flatShading: true,
  });
}

function makeIronMat(textures: DungeonTextureSet, tint = 0x3b3842): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.035,
    roughness: 0.42,
    metalness: 0.8,
    flatShading: true,
  });
}

function makeBoneMat(textures: DungeonTextureSet, tint = 0xb9ae99): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: tint,
    map: textures.boneColor,
    bumpMap: textures.boneBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.08,
    flatShading: true,
  });
}

export function buildTreasureChest(textures: DungeonTextureSet): ChestRig {
  const group = new THREE.Group();
  const woodMat = makeWoodMat(textures, 0x5c361d);
  const ironMat = makeIronMat(textures, 0x3b353e);
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a14a,
    map: textures.metalColor,
    bumpMap: textures.metalBump,
    bumpScale: 0.03,
    roughness: 0.34,
    metalness: 0.86,
    flatShading: true,
  });

  // Base chest box + corner iron brackets
  const baseGeo = new THREE.BoxGeometry(1.38, 0.56, 0.86);
  const base = new THREE.Mesh(baseGeo, woodMat);
  base.position.y = 0.28;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  for (const sx of [-0.62, 0, 0.62]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.58, 0.9), ironMat);
    band.position.set(sx, 0.29, 0);
    band.castShadow = true;
    group.add(band);
  }

  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 0.9), goldTrimMat);
  trimFront.position.set(0, 0.55, 0);
  trimFront.castShadow = true;
  group.add(trimFront);

  // Hinged vaulted lid pivot at back top edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.58, -0.43);

  const lidVault = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 1.38, 8, 1, false, 0, Math.PI), woodMat);
  lidVault.rotation.z = Math.PI / 2;
  lidVault.position.set(0, 0, 0.43);
  lidVault.castShadow = true;
  lidPivot.add(lidVault);

  for (const sx of [-0.62, 0, 0.62]) {
    const lidBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.448, 0.448, 0.11, 8, 1, false, 0, Math.PI),
      goldTrimMat
    );
    lidBand.rotation.z = Math.PI / 2;
    lidBand.position.set(sx, 0, 0.43);
    lidPivot.add(lidBand);
  }

  const lockMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.24, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.9,
      metalness: 0.8,
      roughness: 0.28,
      flatShading: true,
    })
  );
  lockMesh.position.set(0, -0.02, 0.88);
  lidPivot.add(lockMesh);
  group.add(lidPivot);

  // Glowing floor seal ring (crimson while guardian mini-boss lives, gold once unlocked)
  const sealRing = new THREE.Mesh(
    new THREE.RingGeometry(0.86, 1.08, 22),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  sealRing.rotation.x = -Math.PI / 2;
  sealRing.position.y = 0.03;
  group.add(sealRing);

  return { group, lidPivot, sealRing, lockMesh };
}

export function buildAltarProp(textures: DungeonTextureSet, style: AltarStyle): AltarRig {
  const group = new THREE.Group();
  const stoneMat = makeStoneMat(textures, 0x766e85);
  const darkStoneMat = makeStoneMat(textures, 0x4b4457);
  const boneMat = makeBoneMat(textures);

  const glowHex =
    style === 'blood' ? 0xdc2626 : style === 'arcane' ? 0x38bdf8 : 0x2dd4bf;
  const crystalMat = new THREE.MeshStandardMaterial({
    color: glowHex,
    emissive: glowHex,
    emissiveIntensity: 1.5,
    metalness: 0.25,
    roughness: 0.2,
    flatShading: true,
  });

  // Stepped dais base + central carved pedestal
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.24, 1.65), darkStoneMat);
  step1.position.y = 0.12;
  step1.castShadow = true;
  step1.receiveShadow = true;

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 1.24), stoneMat);
  step2.position.y = 0.36;
  step2.castShadow = true;
  step2.receiveShadow = true;

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 0.78, 8), darkStoneMat);
  plinth.position.y = 0.84;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const slab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.92), stoneMat);
  slab.position.y = 1.28;
  slab.castShadow = true;
  slab.receiveShadow = true;

  group.add(step1, step2, plinth, slab);

  let crystalMesh: THREE.Mesh;
  if (style === 'blood') {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.16, 0.24, 7), makeIronMat(textures));
    basin.position.y = 1.46;
    crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
    crystalMesh.position.y = 1.72;
    group.add(basin, crystalMesh);
  } else if (style === 'arcane') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 6, 12), makeIronMat(textures, 0x5c4f73));
    ring.position.y = 1.72;
    crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), crystalMat);
    crystalMesh.scale.set(0.8, 1.45, 0.8);
    crystalMesh.position.y = 1.72;
    group.add(ring, crystalMesh);
  } else {
    const skull = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), boneMat);
    skull.position.y = 1.48;
    crystalMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
    crystalMesh.position.y = 1.82;
    group.add(skull, crystalMesh);
  }

  // Ritual candles flanking the altar slab
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xe6dcc5, roughness: 0.75 });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  for (const cx of [-0.5, 0.5]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.22, 6), waxMat);
    candle.position.set(cx, 1.47, 0.24);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), flameMat);
    flame.position.set(cx, 1.62, 0.24);
    group.add(candle, flame);
  }

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.52, 24),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.03;
  group.add(auraRing);

  return { group, auraRing, crystalMesh };
}

export function buildRubbleProp(textures: DungeonTextureSet, seed: number): THREE.Group {
  const rand = makeSeededRand(seed);
  const group = new THREE.Group();
  const rockMat = makeStoneMat(textures, rand() > 0.5 ? 0x6f697a : 0x5d5866);
  const darkRockMat = makeStoneMat(textures, 0x4b4652);

  const count = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < count; i++) {
    const radius = i === 0 ? 0.34 + rand() * 0.2 : 0.14 + rand() * 0.2;
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(radius, 0),
      i % 2 === 0 ? rockMat : darkRockMat
    );
    const ang = rand() * Math.PI * 2;
    const dist = i === 0 ? 0 : 0.25 + rand() * 0.45;
    rock.scale.set(0.8 + rand() * 0.6, 0.55 + rand() * 0.45, 0.8 + rand() * 0.6);
    rock.position.set(Math.cos(ang) * dist, radius * 0.38, Math.sin(ang) * dist);
    rock.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }
  return group;
}

export function buildBrokenPlanksProp(textures: DungeonTextureSet, seed: number): THREE.Group {
  const rand = makeSeededRand(seed);
  const group = new THREE.Group();
  const woodMat = makeWoodMat(textures, 0x674327);
  const darkWoodMat = makeWoodMat(textures, 0x4b311d);
  const ironMat = makeIronMat(textures);

  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const len = 0.85 + rand() * 0.75;
    const width = 0.16 + rand() * 0.08;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(len, 0.055, width),
      i % 2 === 0 ? woodMat : darkWoodMat
    );
    const ox = (rand() - 0.5) * 0.65;
    const oz = (rand() - 0.5) * 0.65;
    const oy = 0.03 + i * 0.025;
    plank.position.set(ox, oy, oz);
    plank.rotation.set((rand() - 0.5) * 0.18, rand() * Math.PI, (rand() - 0.5) * 0.16);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);

    if (i < 2) {
      const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.008, 0.08, 4), ironMat);
      nail.position.set(ox + len * 0.25, oy + 0.04, oz);
      group.add(nail);
    }
  }
  return group;
}

export function buildTableProp(
  textures: DungeonTextureSet,
  broken: boolean,
  seed: number
): THREE.Group {
  const rand = makeSeededRand(seed);
  const group = new THREE.Group();
  const woodMat = makeWoodMat(textures, 0x664024);
  const ironMat = makeIronMat(textures);

  const w = 1.75;
  const d = 0.96;
  const h = 0.82;

  const topGroup = new THREE.Group();
  topGroup.position.set(0, broken ? 0.44 : h, 0);
  if (broken) {
    topGroup.rotation.set(0.18, (rand() - 0.5) * 0.25, -0.34);
  }

  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), woodMat);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  topGroup.add(tabletop);

  for (const sx of [-w * 0.42, w * 0.42]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.115, d + 0.02), ironMat);
    strap.position.x = sx;
    topGroup.add(strap);
  }

  // Legs
  const legGeo = new THREE.BoxGeometry(0.11, h - 0.05, 0.11);
  const legOffsets: [number, number][] = [
    [-w * 0.42, -d * 0.36],
    [w * 0.42, -d * 0.36],
    [-w * 0.42, d * 0.36],
    [w * 0.42, d * 0.36],
  ];
  for (let i = 0; i < legOffsets.length; i++) {
    if (broken && i === 3) continue; // missing snapped leg
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(legOffsets[i][0], -(h - 0.05) * 0.5, legOffsets[i][1]);
    leg.castShadow = true;
    topGroup.add(leg);
  }

  // Tabletop props when unbroken (candles, parchment, alchemist flask, skull, goblet)
  if (!broken) {
    const scroll = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xd6c7a1, roughness: 0.92, side: THREE.DoubleSide })
    );
    scroll.rotation.x = -Math.PI / 2;
    scroll.rotation.z = (rand() - 0.5) * 0.5;
    scroll.position.set(-0.22, 0.056, 0.05);
    topGroup.add(scroll);

    if (rand() > 0.4) {
      const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.18, 6), ironMat);
      goblet.position.set(0.38, 0.14, -0.14);
      goblet.castShadow = true;
      topGroup.add(goblet);
    } else {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.075, 0.22, 6),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0369a1,
          emissiveIntensity: 0.45,
          roughness: 0.25,
        })
      );
      bottle.position.set(0.4, 0.16, 0.12);
      topGroup.add(bottle);
    }

    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.044, 0.18, 6),
      new THREE.MeshStandardMaterial({ color: 0xeadfca, roughness: 0.78 })
    );
    candle.position.set(-0.56, 0.14, -0.2);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.03, 0.09, 4),
      new THREE.MeshBasicMaterial({ color: 0xffa940 })
    );
    flame.position.set(-0.56, 0.27, -0.2);
    topGroup.add(candle, flame);
  }

  group.add(topGroup);
  return group;
}

export function buildFurnitureProp(
  textures: DungeonTextureSet,
  kind: FurnitureKind
): THREE.Group {
  const group = new THREE.Group();
  const woodMat = makeWoodMat(textures, 0x613c21);
  const stoneMat = makeStoneMat(textures, 0x6f687a);
  const ironMat = makeIronMat(textures);

  if (kind === 'bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.09, 0.46), woodMat);
    seat.position.y = 0.46;
    seat.castShadow = true;
    seat.receiveShadow = true;
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.42), woodMat);
    legL.position.set(-0.62, 0.22, 0);
    legL.castShadow = true;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.42), woodMat);
    legR.position.set(0.62, 0.22, 0);
    legR.castShadow = true;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.07, 0.08), ironMat);
    beam.position.set(0, 0.2, 0);
    group.add(seat, legL, legR, beam);
  } else if (kind === 'rack') {
    // Dungeon weapon rack with crossbars and rusted blades
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.55, 0.12), woodMat);
    postL.position.set(-0.62, 0.775, 0);
    postL.castShadow = true;
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.55, 0.12), woodMat);
    postR.position.set(0.62, 0.775, 0);
    postR.castShadow = true;
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 0.14), woodMat);
    barTop.position.set(0, 1.32, 0);
    const barBot = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.1, 0.36), woodMat);
    barBot.position.set(0, 0.06, 0);
    group.add(postL, postR, barTop, barBot);

    for (const wx of [-0.36, 0, 0.36]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.03), ironMat);
      blade.position.set(wx, 0.72, 0.08);
      blade.rotation.x = -0.14;
      blade.castShadow = true;
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), ironMat);
      guard.position.set(wx, 1.18, 0.02);
      group.add(blade, guard);
    }
  } else if (kind === 'shelf') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.95, 0.44), woodMat);
    frame.position.y = 0.975;
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);

    const tomeColors = [0x6d1b1b, 0x2c422c, 0x312e59, 0x5c421d];
    for (let row = 0; row < 3; row++) {
      const y = 0.44 + row * 0.52;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.48), ironMat);
      shelf.position.set(0, y - 0.12, 0.03);
      group.add(shelf);
      for (let b = 0; b < 4; b++) {
        const tome = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.28 + (b % 2) * 0.06, 0.24),
          new THREE.MeshStandardMaterial({ color: tomeColors[(row + b) % tomeColors.length], roughness: 0.85 })
        );
        tome.position.set(-0.42 + b * 0.24, y + 0.04, 0.14);
        group.add(tome);
      }
    }
  } else {
    // Stone tomb sarcophagus
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 2.2), stoneMat);
    base.position.y = 0.31;
    base.castShadow = true;
    base.receiveShadow = true;

    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.18, 2.28), makeStoneMat(textures, 0x524b5c));
    lid.position.set(0.06, 0.71, 0.04);
    lid.rotation.y = 0.06; // slightly ajar lid
    lid.castShadow = true;
    lid.receiveShadow = true;

    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 1.45), ironMat);
    crest.position.set(0.06, 0.82, 0.04);
    crest.rotation.y = 0.06;
    group.add(base, lid, crest);
  }

  return group;
}

export type CornerAgingKind = 'web' | 'moss' | 'flora';

export interface CornerAgingOptions {
  kind?: CornerAgingKind;
  variant?: number;
  width?: number;
  height?: number;
  inwardX?: number;
  inwardZ?: number;
  mode?: 'wall_corner' | 'pillar' | 'arch';
}

export function buildCornerAgingProp(
  textures: DungeonTextureSet,
  opts: CornerAgingOptions = {}
): THREE.Group {
  const kind: CornerAgingKind = opts.kind ?? 'web';
  const variant = ((opts.variant ?? 0) % 5 + 5) % 5;
  const width = opts.width ?? 1.85;
  const height = opts.height ?? 1.75;
  const inX = opts.inwardX ?? 1;
  const inZ = opts.inwardZ ?? 1;
  const mode = opts.mode ?? 'wall_corner';

  const pool =
    kind === 'moss'
      ? textures.cornerMossTextures
      : kind === 'flora'
      ? textures.cornerFloraTextures
      : textures.cornerWebTextures;
  const mapTex = pool[variant] ?? textures.cobwebColor;

  const group = new THREE.Group();
  const isWeb = kind === 'web';
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex,
    transparent: true,
    alphaTest: isWeb ? 0.04 : 0.09,
    opacity: isWeb ? 0.88 : 0.96,
    roughness: isWeb ? 0.92 : 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Top-left UV (u=0, v=1) is shifted to (0, 0, 0) so the corner crown sits flush on the seam
  const wingGeo = new THREE.PlaneGeometry(width, height);
  wingGeo.translate(width * 0.5, -height * 0.5, 0);

  // For convex pillar corners, offset wings slightly outside the stone faces rather than inward
  const faceSignX = mode === 'pillar' ? -inX : inX;
  const faceSignZ = mode === 'pillar' ? -inZ : inZ;

  // 1. Wing along X-axis wall face
  const wingX = new THREE.Mesh(wingGeo, mat);
  wingX.position.set(inX * 0.04, 0, faceSignZ * 0.065);
  wingX.scale.x = inX;
  wingX.rotation.x = faceSignZ * 0.04;
  group.add(wingX);

  // 2. Wing along Z-axis wall face
  const wingZ = new THREE.Mesh(wingGeo, mat);
  wingZ.position.set(faceSignX * 0.065, 0, inZ * 0.04);
  wingZ.rotation.y = inZ > 0 ? -Math.PI / 2 : Math.PI / 2;
  wingZ.rotation.z = -faceSignX * 0.04;
  group.add(wingZ);

  // 3. Upper horizontal ledge / ceiling canopy for isometric top-down readability
  const topGeo = new THREE.PlaneGeometry(width * 0.86, width * 0.86);
  topGeo.translate(width * 0.43, -width * 0.43, 0);
  const wingTop = new THREE.Mesh(topGeo, mat);
  wingTop.position.set(inX * 0.03, isWeb ? -0.05 : mode === 'pillar' ? 0.05 : 0.24, inZ * 0.03);
  wingTop.scale.x = inX;
  wingTop.rotation.x = inZ > 0 ? -Math.PI / 2 : Math.PI / 2;
  group.add(wingTop);

  // 4. Diagonal silk sheet bridging the corner for cobwebs, or base floor-corner creep for moss/flora
  if (isWeb) {
    const diagSpan = Math.hypot(width * 0.68, width * 0.68);
    const diagGeo = new THREE.PlaneGeometry(diagSpan, height * 0.86);
    diagGeo.translate(diagSpan * 0.5, -height * 0.43, 0);
    const diag = new THREE.Mesh(diagGeo, mat);
    const p1x = inX * width * 0.68;
    const p1z = inZ * 0.07;
    const p2x = inX * 0.07;
    const p2z = inZ * width * 0.68;
    diag.position.set(p1x, -0.04, p1z);
    diag.rotation.y = Math.atan2(-(p2z - p1z), p2x - p1x);
    group.add(diag);
  } else if (mode === 'wall_corner') {
    const floorMat = mat.clone();
    floorMat.opacity = 0.82;
    const floorGeo = new THREE.PlaneGeometry(width * 0.72, width * 0.72);
    floorGeo.translate(width * 0.36, -width * 0.36, 0);
    const floorPatch = new THREE.Mesh(floorGeo, floorMat);
    floorPatch.position.set(inX * 0.05, -2.35, inZ * 0.05);
    floorPatch.scale.x = inX;
    floorPatch.rotation.x = inZ > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(floorPatch);
  }

  return group;
}

export function buildCobwebProp(
  textures: DungeonTextureSet,
  width = 1.9,
  height = 1.75
): THREE.Group {
  return buildCornerAgingProp(textures, { kind: 'web', variant: 0, width, height });
}
