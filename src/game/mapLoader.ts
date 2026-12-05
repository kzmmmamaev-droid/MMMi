import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { DungeonTextureSet } from './textures';
import {
  CustomMapConfig,
  CustomMapMetrics,
  EnvironmentPresetId,
  MapFormat,
  MinimapWall,
} from './types';

export interface EnvironmentPresetSpec {
  id: EnvironmentPresetId;
  label: string;
  desc: string;
  bgHex: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  defaultFog: number;
  defaultExposure: number;
}

export const ENVIRONMENT_PRESETS: Record<EnvironmentPresetId, EnvironmentPresetSpec> = {
  crypt: {
    id: 'crypt',
    label: 'Склеп Пепла',
    desc: 'Глубокий полумрак подземелья, основной свет от настенных факелов',
    bgHex: 0x020204,
    hemiSky: 0x4b5575,
    hemiGround: 0x16110e,
    hemiIntensity: 0.26,
    keyColor: 0x8995b8,
    keyIntensity: 0.36,
    rimColor: 0x4f4573,
    rimIntensity: 0.26,
    defaultFog: 0.015,
    defaultExposure: 1.16,
  },
  ashen_day: {
    id: 'ashen_day',
    label: 'Пепельный день',
    desc: 'Яркое дневное освещение для открытых карт и ландшафтов',
    bgHex: 0x323946,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x57534e,
    hemiIntensity: 1.45,
    keyColor: 0xfff6e0,
    keyIntensity: 2.75,
    rimColor: 0x93c5fd,
    rimIntensity: 1.0,
    defaultFog: 0.005,
    defaultExposure: 1.45,
  },
  twilight_ruins: {
    id: 'twilight_ruins',
    label: 'Лунные руины',
    desc: 'Холодные сумерки с контрастным лунным светом',
    bgHex: 0x161e31,
    hemiSky: 0x93c5fd,
    hemiGround: 0x322b3b,
    hemiIntensity: 1.3,
    keyColor: 0xfef08a,
    keyIntensity: 2.3,
    rimColor: 0x38bdf8,
    rimIntensity: 1.05,
    defaultFog: 0.008,
    defaultExposure: 1.42,
  },
  inferno: {
    id: 'inferno',
    label: 'Багровое пекло',
    desc: 'Раскалённая багровая дымка и огненные отблески',
    bgHex: 0x220c0c,
    hemiSky: 0xfdba74,
    hemiGround: 0x451a14,
    hemiIntensity: 1.25,
    keyColor: 0xffedd5,
    keyIntensity: 2.4,
    rimColor: 0xf87171,
    rimIntensity: 1.15,
    defaultFog: 0.011,
    defaultExposure: 1.4,
  },
};

export interface OcclusionUniforms {
  uCamPos: { value: THREE.Vector3 };
  uHeroPos: { value: THREE.Vector3 };
  uCutActive: { value: number };
}

export interface TriplanarTarget {
  mesh: THREE.Mesh;
  tileMeters: number;
}

export interface LoadedCustomMap {
  rawScene: THREE.Group;
  innerPivot: THREE.Group;
  root: THREE.Group;
  baseSize: THREE.Vector3;
  baseCenter: THREE.Vector3;
  baseMinY: number;
  meshCount: number;
  triCount: number;
  groundMeshes: THREE.Object3D[];
  colliderMeshes: THREE.Object3D[];
  occludableMeshes: THREE.Mesh[];
  mergedOccludableMeshes: THREE.Mesh[];
  occlusionUniforms: OcclusionUniforms;
  triplanarTargets: TriplanarTarget[];
  heightGrid: Float32Array | null;
  gridSize: number;
  gridHalf: number;
  arenaHalf: number;
  minimapWalls: MinimapWall[];
  metrics: CustomMapMetrics;
}

const _raycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();
const _downDir = new THREE.Vector3(0, -1, 0);
const _normalMatrix = new THREE.Matrix3();
const _hitNormal = new THREE.Vector3();
const _triPos = new THREE.Vector3();
const _triNorm = new THREE.Vector3();
const _hsl = { h: 0, s: 0, l: 0 };
const _torchOrigin = new THREE.Vector3();
const _torchDir = new THREE.Vector3();
const _torchCheckOrigin = new THREE.Vector3();
const _DIAG_T = Math.SQRT1_2;
const _TORCH_SCAN_DIRS: [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [_DIAG_T, _DIAG_T],
  [-_DIAG_T, _DIAG_T],
  [_DIAG_T, -_DIAG_T],
  [-_DIAG_T, -_DIAG_T],
];

export interface WallTorchPlacement {
  position: THREE.Vector3;
  normal: THREE.Vector3;
}

const STONE_TINT_VARIATIONS = [0xbdb6c6, 0xb2abb9, 0xc4bcb0, 0xadb4bf];

let sharedDraco: DRACOLoader | null = null;
function getDracoLoader(): DRACOLoader {
  if (!sharedDraco) {
    sharedDraco = new DRACOLoader();
    sharedDraco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  }
  return sharedDraco;
}

export function detectMapFormat(filenameOrUrl: string): MapFormat | null {
  const clean = filenameOrUrl.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.glb')) return 'glb';
  if (clean.endsWith('.gltf')) return 'gltf';
  if (clean.endsWith('.fbx')) return 'fbx';
  if (clean.endsWith('.obj')) return 'obj';
  return null;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
        if (std.normalMap) textures.add(std.normalMap);
        if (std.roughnessMap) textures.add(std.roughnessMap);
        if (std.metalnessMap) textures.add(std.metalnessMap);
        if (std.emissiveMap) textures.add(std.emissiveMap);
        if (std.aoMap) textures.add(std.aoMap);
        if (std.bumpMap) textures.add(std.bumpMap);
        m.dispose();
      }
    }
  });
  textures.forEach((t) => {
    if (!t.userData?.sharedDungeonTexture) {
      t.dispose();
    }
  });
}

function hasUsableVertexColors(geo: THREE.BufferGeometry): boolean {
  const colorAttr = geo.attributes.color;
  if (!colorAttr || colorAttr.count === 0) return false;
  const sampleCount = Math.min(colorAttr.count, 32);
  const step = Math.max(1, Math.floor(colorAttr.count / sampleCount));
  let sum = 0;
  let n = 0;
  for (let i = 0; i < colorAttr.count && n < sampleCount; i += step) {
    sum += (colorAttr.getX(i) + colorAttr.getY(i) + colorAttr.getZ(i)) / 3;
    n++;
  }
  return n > 0 && sum / n > 0.08;
}

function hasDegenerateUVs(geo: THREE.BufferGeometry): boolean {
  const uv = geo.attributes.uv;
  if (!uv || uv.count < 3) return true;
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  const step = Math.max(1, Math.floor(uv.count / 64));
  for (let i = 0; i < uv.count; i += step) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return maxU - minU < 0.001 && maxV - minV < 0.001;
}

function extractValidDiffuseMap(mat: THREE.Material): THREE.Texture | null {
  const m = mat as THREE.MeshStandardMaterial & THREE.MeshPhongMaterial & THREE.MeshBasicMaterial;
  const map = m.map ?? null;
  if (!map) return null;
  const isData = (map as THREE.DataTexture).isDataTexture;
  if (!map.image && !isData) return null;
  return map;
}

function isEmissiveMaterial(mat: THREE.Material): boolean {
  const m = mat as THREE.MeshStandardMaterial;
  if (m.emissiveMap && (m.emissiveMap.image || (m.emissiveMap as THREE.DataTexture).isDataTexture)) {
    return true;
  }
  if (m.emissive && m.emissive.isColor) {
    m.emissive.getHSL(_hsl);
    if (_hsl.l > 0.25 && (m.emissiveIntensity ?? 1) > 0.4) return true;
  }
  return false;
}

function applyWorldTriplanarUVs(mesh: THREE.Mesh, tileMeters: number): void {
  const geo = mesh.geometry;
  const pos = geo?.attributes.position;
  if (!pos) return;
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const norm = geo.attributes.normal;
  _normalMatrix.getNormalMatrix(mesh.matrixWorld);

  let uvAttr = geo.attributes.uv as THREE.BufferAttribute | undefined;
  if (!uvAttr || uvAttr.count !== pos.count) {
    uvAttr = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    geo.setAttribute('uv', uvAttr);
  }

  const invTile = 1 / Math.max(0.25, tileMeters);
  for (let i = 0; i < pos.count; i++) {
    _triPos.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    _triNorm.fromBufferAttribute(norm, i).applyMatrix3(_normalMatrix);
    const ax = Math.abs(_triNorm.x);
    const ay = Math.abs(_triNorm.y);
    const az = Math.abs(_triNorm.z);

    if (ay >= ax && ay >= az) {
      uvAttr.setXY(i, _triPos.x * invTile, _triPos.z * invTile);
    } else if (ax >= az) {
      uvAttr.setXY(i, _triPos.z * invTile, _triPos.y * invTile);
    } else {
      uvAttr.setXY(i, _triPos.x * invTile, _triPos.y * invTile);
    }
  }
  uvAttr.needsUpdate = true;
}

function attachMergedOcclusionShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: OcclusionUniforms
): void {
  if (mat.userData._hasOcclusionCutout) return;
  mat.userData._hasOcclusionCutout = true;
  mat.customProgramCacheKey = () => 'dungeon-occlude-cutout-v1';

  const prevOnBeforeCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevOnBeforeCompile) {
      prevOnBeforeCompile(shader, renderer);
    }
    shader.uniforms.uCamPos = uniforms.uCamPos;
    shader.uniforms.uHeroPos = uniforms.uHeroPos;
    shader.uniforms.uCutActive = uniforms.uCutActive;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vOccludeWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
#ifdef USE_INSTANCING
  vOccludeWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#else
  vOccludeWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uCamPos;
uniform vec3 uHeroPos;
uniform float uCutActive;
varying vec3 vOccludeWorldPos;`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if (uCutActive > 0.01) {
  vec3 ocSeg = uHeroPos - uCamPos;
  float ocLenSq = max(dot(ocSeg, ocSeg), 0.001);
  float ocT = clamp(dot(vOccludeWorldPos - uCamPos, ocSeg) / ocLenSq, 0.0, 1.0);
  if (ocT > 0.04 && ocT < 0.96 && vOccludeWorldPos.y > uHeroPos.y - 0.55) {
    vec3 ocClosest = uCamPos + ocSeg * ocT;
    float ocDist = length(vOccludeWorldPos - ocClosest);
    float ocMask = uCutActive * (1.0 - smoothstep(1.15, 2.35, ocDist));
    if (ocMask > 0.02) {
      float bIdx = floor(mod(gl_FragCoord.x, 4.0)) + floor(mod(gl_FragCoord.y, 4.0)) * 4.0;
      float threshold = 0.0;
      if (bIdx < 0.5) threshold = 0.0625;
      else if (bIdx < 1.5) threshold = 0.5625;
      else if (bIdx < 2.5) threshold = 0.1875;
      else if (bIdx < 3.5) threshold = 0.6875;
      else if (bIdx < 4.5) threshold = 0.8125;
      else if (bIdx < 5.5) threshold = 0.3125;
      else if (bIdx < 6.5) threshold = 0.9375;
      else if (bIdx < 7.5) threshold = 0.4375;
      else if (bIdx < 8.5) threshold = 0.2500;
      else if (bIdx < 9.5) threshold = 0.7500;
      else if (bIdx < 10.5) threshold = 0.1250;
      else if (bIdx < 11.5) threshold = 0.6250;
      else if (bIdx < 12.5) threshold = 1.0000;
      else if (bIdx < 13.5) threshold = 0.5000;
      else if (bIdx < 14.5) threshold = 0.8750;
      else threshold = 0.3750;
      if (threshold < ocMask * 0.78) discard;
    }
  }
}`
      );
  };
  mat.needsUpdate = true;
}

export async function parseCustomMapAsset(
  url: string,
  format: MapFormat,
  isSoftwareGl: boolean,
  textures?: DungeonTextureSet
): Promise<LoadedCustomMap> {
  if (textures) {
    textures.floorColor.userData.sharedDungeonTexture = true;
    textures.floorRoughness.userData.sharedDungeonTexture = true;
    textures.floorBump.userData.sharedDungeonTexture = true;
    textures.wallColor.userData.sharedDungeonTexture = true;
    textures.wallBump.userData.sharedDungeonTexture = true;
    textures.woodColor.userData.sharedDungeonTexture = true;
    textures.woodBump.userData.sharedDungeonTexture = true;
    textures.metalColor.userData.sharedDungeonTexture = true;
    textures.metalBump.userData.sharedDungeonTexture = true;
    textures.clothColor.userData.sharedDungeonTexture = true;
    textures.clothBump.userData.sharedDungeonTexture = true;
  }

  let rawScene: THREE.Group;

  if (format === 'glb' || format === 'gltf') {
    const loader = new GLTFLoader();
    loader.setDRACOLoader(getDracoLoader());
    const gltf = await loader.loadAsync(url);
    rawScene = gltf.scene || new THREE.Group();
  } else if (format === 'fbx') {
    const loader = new FBXLoader();
    rawScene = await loader.loadAsync(url);
  } else {
    const loader = new OBJLoader();
    rawScene = await loader.loadAsync(url);
  }

  let meshCount = 0;
  let triCount = 0;
  const meshes: THREE.Mesh[] = [];

  rawScene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshCount++;
    mesh.receiveShadow = true;
    mesh.castShadow = !isSoftwareGl;

    const geo = mesh.geometry;
    if (geo) {
      if (geo.index) {
        triCount += Math.round(geo.index.count / 3);
      } else if (geo.attributes.position) {
        triCount += Math.round(geo.attributes.position.count / 3);
      }
      if (!geo.attributes.normal) {
        geo.computeVertexNormals();
      }
    }
    meshes.push(mesh);
  });

  if (meshCount === 0) {
    throw new Error('В выбранном файле не найдено ни одного 3D-меша.');
  }

  rawScene.updateMatrixWorld(true);
  const baseBox = new THREE.Box3().setFromObject(rawScene);
  const baseSize = baseBox.getSize(new THREE.Vector3());
  const baseCenter = baseBox.getCenter(new THREE.Vector3());

  // Enrich materials: eliminate untextured black blobs and assign crisp procedural textures
  const usedMaterials = new Set<THREE.Material>();
  const usedTriplanarGeos = new Set<THREE.BufferGeometry>();
  const triplanarTargets: TriplanarTarget[] = [];
  const meshBox = new THREE.Box3();
  const meshSize = new THREE.Vector3();

  for (let mIdx = 0; mIdx < meshes.length; mIdx++) {
    const mesh = meshes[mIdx];
    const geo = mesh.geometry;
    const usableVC = geo ? hasUsableVertexColors(geo) : false;

    meshBox.setFromObject(mesh);
    meshBox.getSize(meshSize);

    const rawMatList = Array.isArray(mesh.material)
      ? [...mesh.material]
      : mesh.material
      ? [mesh.material]
      : [
          new THREE.MeshStandardMaterial({
            color: 0xb8b0c4,
            roughness: 0.78,
            metalness: 0.1,
          }),
        ];

    let meshHasAnyTextureMap = false;
    let chosenTileMeters = 3.0;
    const processedMats: THREE.Material[] = [];

    for (let s = 0; s < rawMatList.length; s++) {
      let mat = rawMatList[s];
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color: 0xb8b0c4,
          roughness: 0.78,
          metalness: 0.1,
        });
      }

      // Give every mesh independent material instances so individual occluding walls can fade cleanly
      if (usedMaterials.has(mat)) {
        mat = mat.clone();
      }

      if ((mat as THREE.ShaderMaterial).isShaderMaterial) {
        usedMaterials.add(mat);
        processedMats.push(mat);
        continue;
      }

      if (mat.vertexColors && !usableVC) {
        mat.vertexColors = false;
      }

      const existingMap = extractValidDiffuseMap(mat);
      const emissive = isEmissiveMaterial(mat);

      if (existingMap) {
        meshHasAnyTextureMap = true;
        existingMap.colorSpace = THREE.SRGBColorSpace;
        existingMap.anisotropy = Math.max(existingMap.anisotropy || 1, 8);
        existingMap.needsUpdate = true;

        if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const std = mat as THREE.MeshStandardMaterial;
          std.envMapIntensity = Math.max(std.envMapIntensity ?? 1, 1.15);
          std.color.getHSL(_hsl);
          if (_hsl.l < 0.14 && !emissive) {
            std.color.setHex(0xd4cee0);
          }
          if (std.metalness > 0.85 && !std.metalnessMap && _hsl.l < 0.25) {
            std.metalness = 0.45;
            std.roughness = Math.max(std.roughness, 0.34);
          }
        } else if ('color' in mat && (mat as THREE.MeshBasicMaterial).color?.isColor) {
          const col = (mat as THREE.MeshBasicMaterial).color;
          col.getHSL(_hsl);
          if (_hsl.l < 0.14 && !emissive) {
            col.setHex(0xd4cee0);
          }
        }
        mat.needsUpdate = true;
        usedMaterials.add(mat);
        processedMats.push(mat);
      } else {
        // Untextured material: prevent solid black/flat plastic surfaces by upgrading with rich procedural textures
        const combinedName = `${mesh.name || ''} ${mat.name || ''}`.toLowerCase();
        const isFloorLike =
          /floor|ground|terrain|plane|road|path|cobble|pave|stone_floor|tile|dirt|sand|grass|courtyard/.test(
            combinedName
          ) ||
          (meshSize.y < Math.max(meshSize.x, meshSize.z) * 0.18 &&
            meshBox.min.y < baseBox.min.y + baseSize.y * 0.25);

        const origColor =
          'color' in mat && (mat as THREE.MeshStandardMaterial).color?.isColor
            ? (mat as THREE.MeshStandardMaterial).color.clone()
            : new THREE.Color(0xb8b2c4);
        origColor.getHSL(_hsl);

        const looksWoodByColor =
          _hsl.s > 0.2 &&
          _hsl.l >= 0.12 &&
          origColor.r > origColor.g * 1.12 &&
          origColor.g > origColor.b * 1.12;
        const isWoodLike =
          /wood|plank|timber|log|door|crate|barrel|chest|bench|table|chair|bridge|fence|beam|rafter|roof_wood/.test(
            combinedName
          ) || looksWoodByColor;

        const origMetalness =
          'metalness' in mat ? (mat as THREE.MeshStandardMaterial).metalness : 0.1;
        const isMetalLike =
          /iron|steel|metal|chain|cage|grate|armor|sword|shield|gold|brass|bronze|trim|rail|gate/.test(
            combinedName
          ) || origMetalness > 0.55;

        const isClothLike =
          /cloth|fabric|banner|flag|tapestry|curtain|rug|tent|carpet|drape/.test(combinedName);

        // Normalize dark/black/flat untextured colors so procedural textures read clearly in twilight & torchlight
        if (!emissive) {
          if (_hsl.l < 0.24 || _hsl.s < 0.12) {
            if (isFloorLike) {
              origColor.setHex(0xded9d0);
            } else if (isWoodLike) {
              origColor.setHex(0xc49c72);
            } else if (isMetalLike) {
              origColor.setHex(0x9aa2b0);
            } else if (isClothLike) {
              origColor.setHex(0x9a4b3c);
            } else {
              origColor.setHex(STONE_TINT_VARIATIONS[(mIdx + s) % STONE_TINT_VARIATIONS.length]);
            }
          } else {
            origColor.setHSL(_hsl.h, Math.min(0.82, _hsl.s), Math.max(_hsl.l, 0.45));
          }
        }

        const stdSrc = mat as THREE.MeshStandardMaterial;
        const upgraded = new THREE.MeshStandardMaterial({
          name: mat.name,
          color: origColor,
          roughness: isMetalLike ? 0.42 : isClothLike ? 0.92 : isFloorLike ? 0.84 : 0.82,
          metalness: isMetalLike ? 0.62 : isWoodLike || isClothLike ? 0.05 : 0.1,
          envMapIntensity: 1.15,
          side: mat.side,
          transparent: mat.transparent,
          opacity: mat.opacity,
          alphaTest: mat.alphaTest,
          vertexColors: usableVC && mat.vertexColors,
          emissive: stdSrc.emissive ? stdSrc.emissive.clone() : new THREE.Color(0x000000),
          emissiveIntensity: stdSrc.emissiveIntensity ?? 1,
        });

        if (textures && !emissive) {
          if (isFloorLike) {
            upgraded.map = textures.floorColor;
            upgraded.bumpMap = textures.floorBump;
            upgraded.roughnessMap = textures.floorRoughness;
            upgraded.bumpScale = 0.13;
            chosenTileMeters = 8.0;
          } else if (isWoodLike) {
            upgraded.map = textures.woodColor;
            upgraded.bumpMap = textures.woodBump;
            upgraded.bumpScale = 0.08;
            chosenTileMeters = 2.4;
          } else if (isMetalLike) {
            upgraded.map = textures.metalColor;
            upgraded.bumpMap = textures.metalBump;
            upgraded.bumpScale = 0.06;
            chosenTileMeters = 2.0;
          } else if (isClothLike) {
            upgraded.map = textures.clothColor;
            upgraded.bumpMap = textures.clothBump;
            upgraded.bumpScale = 0.08;
            chosenTileMeters = 1.8;
          } else {
            upgraded.map = textures.wallColor;
            upgraded.bumpMap = textures.wallBump;
            upgraded.bumpScale = 0.12;
            chosenTileMeters = 3.2;
          }
          upgraded.needsUpdate = true;
        }

        // Dispose replaced raw material if nothing else uses it
        if (!Array.isArray(mesh.material) || rawMatList.length === 1) {
          mat.dispose();
        }
        usedMaterials.add(upgraded);
        processedMats.push(upgraded);
      }
    }

    mesh.material =
      processedMats.length === 1 ? processedMats[0] : processedMats;

    if (geo && (!meshHasAnyTextureMap || hasDegenerateUVs(geo))) {
      if (usedTriplanarGeos.has(geo)) {
        mesh.geometry = geo.clone();
      }
      usedTriplanarGeos.add(mesh.geometry);
      triplanarTargets.push({ mesh, tileMeters: chosenTileMeters });
    }
  }

  const innerPivot = new THREE.Group();
  rawScene.position.set(-baseCenter.x, -baseBox.min.y, -baseCenter.z);
  innerPivot.add(rawScene);

  const root = new THREE.Group();
  root.add(innerPivot);

  return {
    rawScene,
    innerPivot,
    root,
    baseSize,
    baseCenter,
    baseMinY: baseBox.min.y,
    meshCount,
    triCount,
    groundMeshes: [],
    colliderMeshes: [],
    occludableMeshes: [],
    mergedOccludableMeshes: [],
    occlusionUniforms: {
      uCamPos: { value: new THREE.Vector3() },
      uHeroPos: { value: new THREE.Vector3() },
      uCutActive: { value: 0 },
    },
    triplanarTargets,
    heightGrid: null,
    gridSize: 96,
    gridHalf: 38,
    arenaHalf: 38,
    minimapWalls: [],
    metrics: {
      width: Math.round(baseSize.x * 10) / 10,
      depth: Math.round(baseSize.z * 10) / 10,
      height: Math.round(baseSize.y * 10) / 10,
      meshCount,
      triCount,
    },
  };
}

function isUpwardHit(hit: THREE.Intersection, minNormalY = 0.45): boolean {
  if (!hit.face) return true;
  _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
  _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
  return _hitNormal.y > minNormalY;
}

export function applyCustomMapTransform(
  loaded: LoadedCustomMap,
  config: CustomMapConfig
): void {
  const { root, baseSize } = loaded;
  const maxHoriz = Math.max(0.01, baseSize.x, baseSize.z);
  const fitScale = 92 / maxHoriz;
  const appliedScale = config.autoFit ? fitScale * config.scale : config.scale;

  root.position.set(0, 0, 0);
  root.scale.setScalar(appliedScale);
  root.rotation.set(0, THREE.MathUtils.degToRad(config.rotationDeg), 0);
  root.updateMatrixWorld(true);

  const worldBox = new THREE.Box3().setFromObject(root);
  const worldSize = worldBox.getSize(new THREE.Vector3());

  // Raycast at center (0, 0) to align the main floor surface with y = 0
  _rayOrigin.set(0, worldBox.max.y + 4, 0);
  _raycaster.set(_rayOrigin, _downDir);
  _raycaster.far = worldSize.y + 12;
  const centerHits = _raycaster.intersectObject(root, true);

  let floorAlignY = worldBox.min.y;
  if (centerHits.length > 0) {
    // Pick the lowest upward-facing hit in the bottom 55% (avoids aligning to ceilings or arch lintels)
    const maxAcceptableY = worldBox.min.y + worldSize.y * 0.55;
    for (let i = centerHits.length - 1; i >= 0; i--) {
      if (centerHits[i].point.y <= maxAcceptableY && isUpwardHit(centerHits[i], 0.45)) {
        floorAlignY = centerHits[i].point.y;
        break;
      }
    }
  }

  root.position.y = -floorAlignY + config.offsetY;
  root.updateMatrixWorld(true);

  // Compute world-space triplanar UVs in meters for all untextured meshes
  for (let i = 0; i < loaded.triplanarTargets.length; i++) {
    const t = loaded.triplanarTargets[i];
    applyWorldTriplanarUVs(t.mesh, t.tileMeters);
  }

  const finalBox = new THREE.Box3().setFromObject(root);
  const finalSize = finalBox.getSize(new THREE.Vector3());
  loaded.metrics = {
    width: Math.round(finalSize.x * 10) / 10,
    depth: Math.round(finalSize.z * 10) / 10,
    height: Math.round(finalSize.y * 10) / 10,
    meshCount: loaded.meshCount,
    triCount: loaded.triCount,
  };

  const minHorizSpan = Math.min(finalSize.x, finalSize.z);
  loaded.arenaHalf = THREE.MathUtils.clamp(minHorizSpan * 0.47, 16, 95);

  // Classify meshes for ground elevation, raycast collisions, and camera-occlusion fading
  loaded.groundMeshes = [];
  loaded.colliderMeshes = [];
  loaded.occludableMeshes = [];
  loaded.mergedOccludableMeshes = [];

  const totalFootprint = Math.max(1, finalSize.x * finalSize.z);
  const meshBox = new THREE.Box3();
  const meshSize = new THREE.Vector3();

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    meshBox.setFromObject(mesh);
    meshBox.getSize(meshSize);

    const name = (mesh.name || '').toLowerCase();
    const footprintRatio = (meshSize.x * meshSize.z) / totalFootprint;
    const isNamedRoof = /roof|ceiling|sky|cloud|canopy/.test(name);
    const isHighRoof = isNamedRoof || meshBox.min.y > 2.6;
    const isFlatGround =
      meshSize.y < 0.75 &&
      meshBox.max.y < 0.85 &&
      (/floor|ground|terrain|plane|road|path|cobble|pave|grass|sand/.test(name) ||
        footprintRatio > 0.25);

    if (!isHighRoof) {
      loaded.groundMeshes.push(mesh);
    }

    // Keep all non-roof geometry intersecting hero torso height so merged ruins & arches both raycast accurately
    if (!isHighRoof && meshBox.max.y > 0.45 && meshBox.min.y < 2.4) {
      loaded.colliderMeshes.push(mesh);
    }

    // Register tall architectural meshes for near-wall semi-transparency when occluding hero
    if (!isFlatGround && meshBox.max.y > 0.75) {
      loaded.occludableMeshes.push(mesh);
      const isMergedWallOrLevel = footprintRatio > 0.36 && meshBox.max.y > 1.35;
      if (isMergedWallOrLevel) {
        loaded.mergedOccludableMeshes.push(mesh);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            attachMergedOcclusionShader(m as THREE.MeshStandardMaterial, loaded.occlusionUniforms);
          }
        }
      }
    }
  });

  // Bake fast 96x96 height grid for O(1) terrain elevation sampling per frame
  const gridSize = 96;
  const gridHalf = loaded.arenaHalf + 2;
  const grid = new Float32Array(gridSize * gridSize);
  const step = (gridHalf * 2) / (gridSize - 1);
  const castFromY = Math.min(finalBox.max.y + 2, 14);
  _raycaster.far = castFromY - finalBox.min.y + 6;

  for (let gz = 0; gz < gridSize; gz++) {
    const wz = -gridHalf + gz * step;
    for (let gx = 0; gx < gridSize; gx++) {
      const wx = -gridHalf + gx * step;
      _rayOrigin.set(wx, castFromY, wz);
      _raycaster.set(_rayOrigin, _downDir);
      const hits = _raycaster.intersectObjects(loaded.groundMeshes, false);
      if (hits.length > 0) {
        // Walk top-down and pick highest walkable upward-facing floor/ramp <= 2.3m (ignores arch lintels/roofs)
        let picked: number | null = null;
        for (let k = 0; k < hits.length; k++) {
          if (hits[k].point.y <= 2.3 && isUpwardHit(hits[k], 0.45)) {
            picked = hits[k].point.y;
            break;
          }
        }
        if (picked === null) {
          const lowest = hits[hits.length - 1];
          picked = lowest.point.y <= 4.5 ? lowest.point.y : 0;
        }
        grid[gz * gridSize + gx] = picked;
      } else {
        grid[gz * gridSize + gx] = 0;
      }
    }
  }

  loaded.heightGrid = grid;
  loaded.gridSize = gridSize;
  loaded.gridHalf = gridHalf;

  // Bake 44x44 minimap walls & passages grid once on load/transform
  loaded.minimapWalls = bakeCustomMapMinimapWalls(loaded);
}

function bakeCustomMapMinimapWalls(loaded: LoadedCustomMap): MinimapWall[] {
  const N = 44;
  const half = loaded.arenaHalf;
  const cell = (half * 2) / N;
  const occ = new Uint8Array(N * N); // 0 = open, 1 = wall, 2 = passage
  const hasFloor = new Uint8Array(N * N);
  const targets =
    loaded.colliderMeshes.length > 0 ? loaded.colliderMeshes : loaded.occludableMeshes;

  const cardinalDirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let gz = 0; gz < N; gz++) {
    const wz = -half + (gz + 0.5) * cell;
    for (let gx = 0; gx < N; gx++) {
      const wx = -half + (gx + 0.5) * cell;
      const idx = gz * N + gx;
      const gy = sampleLoadedMapHeight(loaded, wx, wz);

      // Check whether walkable floor exists at this cell
      if (loaded.groundMeshes.length > 0) {
        _rayOrigin.set(wx, gy + 1.8, wz);
        _raycaster.set(_rayOrigin, _downDir);
        _raycaster.far = 3.6;
        const gHits = _raycaster.intersectObjects(loaded.groundMeshes, false);
        for (let k = 0; k < gHits.length; k++) {
          if (gHits[k].point.y <= 2.3 && isUpwardHit(gHits[k], 0.45)) {
            hasFloor[idx] = 1;
            break;
          }
        }
      } else {
        hasFloor[idx] = 1;
      }

      if (targets.length === 0) continue;

      // High obstacle elevation inside height grid indicates solid pillar/wall under 2.3m
      if (gy > 0.95) {
        occ[idx] = 1;
        continue;
      }

      // Probe outward horizontally from hero torso height to catch wall faces & adjacent wall interiors
      const probeY = Math.max(-0.5, gy) + 0.92;
      _rayOrigin.set(wx, probeY, wz);
      for (let d = 0; d < 4; d++) {
        const [dx, dz] = cardinalDirs[d];
        _torchDir.set(dx, 0, dz);
        _raycaster.set(_rayOrigin, _torchDir);
        _raycaster.far = cell * 1.05;
        const hits = _raycaster.intersectObjects(targets, false);
        for (let h = 0; h < hits.length; h++) {
          const hit = hits[h];
          if (!hit.face) continue;
          _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
          _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
          if (Math.abs(_hitNormal.y) < 0.6) {
            if (hit.distance <= cell * 0.54) {
              occ[idx] = 1;
            } else {
              const nxCell = gx + dx;
              const nzCell = gz + dz;
              if (nxCell >= 0 && nxCell < N && nzCell >= 0 && nzCell < N) {
                occ[nzCell * N + nxCell] = 1;
              }
            }
            break;
          }
        }
        if (occ[idx] === 1) break;
      }

      // Check downward inside collider meshes for closed wall tops (0.65m .. 2.45m)
      if (occ[idx] === 0) {
        _rayOrigin.set(wx, 2.45, wz);
        _raycaster.set(_rayOrigin, _downDir);
        _raycaster.far = 1.8;
        const topHits = _raycaster.intersectObjects(targets, false);
        for (let h = 0; h < topHits.length; h++) {
          const hit = topHits[h];
          if (hit.point.y >= Math.max(0.65, gy + 0.55) && hit.point.y <= 2.35) {
            occ[idx] = 1;
            break;
          }
        }
      }
    }
  }

  // Pass 2: detect corridor/doorway/archway passages pinched between walls
  const maxSpan = 5;
  for (let gz = 1; gz < N - 1; gz++) {
    for (let gx = 1; gx < N - 1; gx++) {
      const idx = gz * N + gx;
      if (occ[idx] !== 0 || hasFloor[idx] === 0) continue;

      let leftDist = 0;
      for (let k = 1; k <= maxSpan && gx - k >= 0; k++) {
        if (occ[gz * N + (gx - k)] === 1) {
          leftDist = k;
          break;
        }
      }
      let rightDist = 0;
      for (let k = 1; k <= maxSpan && gx + k < N; k++) {
        if (occ[gz * N + (gx + k)] === 1) {
          rightDist = k;
          break;
        }
      }
      const horizPinch =
        leftDist > 0 &&
        rightDist > 0 &&
        leftDist + rightDist - 1 <= maxSpan &&
        (hasFloor[(gz - 1) * N + gx] === 1 || hasFloor[(gz + 1) * N + gx] === 1) &&
        !(occ[(gz - 1) * N + gx] === 1 && occ[(gz + 1) * N + gx] === 1);

      let upDist = 0;
      for (let k = 1; k <= maxSpan && gz - k >= 0; k++) {
        if (occ[(gz - k) * N + gx] === 1) {
          upDist = k;
          break;
        }
      }
      let downDist = 0;
      for (let k = 1; k <= maxSpan && gz + k < N; k++) {
        if (occ[(gz + k) * N + gx] === 1) {
          downDist = k;
          break;
        }
      }
      const vertPinch =
        upDist > 0 &&
        downDist > 0 &&
        upDist + downDist - 1 <= maxSpan &&
        (hasFloor[gz * N + (gx - 1)] === 1 || hasFloor[gz * N + (gx + 1)] === 1) &&
        !(occ[gz * N + (gx - 1)] === 1 && occ[gz * N + (gx + 1)] === 1);

      if (horizPinch || vertPinch) {
        occ[idx] = 2;
      }
    }
  }

  // Pass 3: horizontal run-length merge per row to keep SVG rect count compact
  const rects: MinimapWall[] = [];
  const normCell = cell / half;
  for (let gz = 0; gz < N; gz++) {
    const centerZ = (-half + (gz + 0.5) * cell) / half;
    let gx = 0;
    while (gx < N) {
      const val = occ[gz * N + gx];
      if (val === 0) {
        gx++;
        continue;
      }
      let run = 1;
      while (gx + run < N && occ[gz * N + gx + run] === val) {
        run++;
      }
      const startX = -half + gx * cell;
      const runWidth = run * cell;
      rects.push({
        x: (startX + runWidth * 0.5) / half,
        z: centerZ,
        w: runWidth / half,
        d: normCell,
        kind: val === 1 ? 'wall' : 'passage',
      });
      gx += run;
    }
  }

  return rects;
}

export function sampleLoadedMapHeight(loaded: LoadedCustomMap, x: number, z: number): number {
  const { heightGrid, gridSize, gridHalf } = loaded;
  if (!heightGrid) return 0;

  const u = THREE.MathUtils.clamp(((x + gridHalf) / (gridHalf * 2)) * (gridSize - 1), 0, gridSize - 1.001);
  const v = THREE.MathUtils.clamp(((z + gridHalf) / (gridHalf * 2)) * (gridSize - 1), 0, gridSize - 1.001);

  const x0 = Math.floor(u);
  const z0 = Math.floor(v);
  const x1 = Math.min(gridSize - 1, x0 + 1);
  const z1 = Math.min(gridSize - 1, z0 + 1);
  const tx = u - x0;
  const tz = v - z0;

  const h00 = heightGrid[z0 * gridSize + x0];
  const h10 = heightGrid[z0 * gridSize + x1];
  const h01 = heightGrid[z1 * gridSize + x0];
  const h11 = heightGrid[z1 * gridSize + x1];

  const hx0 = h00 + (h10 - h00) * tx;
  const hx1 = h01 + (h11 - h01) * tx;
  return hx0 + (hx1 - hx0) * tz;
}

export function computeCustomMapWallTorches(
  loaded: LoadedCustomMap,
  maxTorches = 24
): WallTorchPlacement[] {
  const targets =
    loaded.colliderMeshes.length > 0 ? loaded.colliderMeshes : loaded.occludableMeshes;
  if (targets.length === 0) return [];

  const placements: WallTorchPlacement[] = [];
  const half = loaded.arenaHalf * 0.9;
  const step = Math.max(3.8, (half * 2) / 16);
  const minSpacingSq = 8.2 * 8.2;

  for (let sz = -half; sz <= half && placements.length < maxTorches; sz += step) {
    for (let sx = -half; sx <= half && placements.length < maxTorches; sx += step) {
      const gy = sampleLoadedMapHeight(loaded, sx, sz);
      if (gy > 2.4 || gy < -2.0) continue;

      for (let d = 0; d < _TORCH_SCAN_DIRS.length; d++) {
        const [dx, dz] = _TORCH_SCAN_DIRS[d];
        _torchOrigin.set(sx, gy + 1.85, sz);
        _torchDir.set(dx, 0, dz);
        _raycaster.set(_torchOrigin, _torchDir);
        _raycaster.far = 6.2;

        const hits = _raycaster.intersectObjects(targets, false);
        if (hits.length === 0) continue;
        const hit = hits[0];
        if (hit.distance < 1.25 || !hit.face) continue;

        _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
        _hitNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();

        // Must be a vertical wall surface facing toward the open floor
        if (Math.abs(_hitNormal.y) > 0.32) continue;
        if (_hitNormal.x * dx + _hitNormal.z * dz > -0.45) continue;

        const nLen = Math.hypot(_hitNormal.x, _hitNormal.z);
        if (nLen < 0.2) continue;
        const nx = _hitNormal.x / nLen;
        const nz = _hitNormal.z / nLen;

        // Verify walkable floor right in front of the torch spot (prevents floating over gaps)
        if (loaded.groundMeshes.length > 0) {
          _torchCheckOrigin.set(hit.point.x + nx * 0.85, gy + 2.8, hit.point.z + nz * 0.85);
          _raycaster.set(_torchCheckOrigin, _downDir);
          _raycaster.far = 4.5;
          const floorHits = _raycaster.intersectObjects(loaded.groundMeshes, false);
          if (floorHits.length === 0) continue;
        }

        // Check spacing from existing torches
        const px = hit.point.x + nx * 0.03;
        const pz = hit.point.z + nz * 0.03;
        let tooClose = false;
        for (let k = 0; k < placements.length; k++) {
          const ex = placements[k].position;
          const distSq = (ex.x - px) * (ex.x - px) + (ex.z - pz) * (ex.z - pz);
          if (distSq < minSpacingSq) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        placements.push({
          position: new THREE.Vector3(px, gy + 2.15, pz),
          normal: new THREE.Vector3(nx, 0, nz),
        });
        break;
      }
    }
  }

  return placements;
}

export async function loadEnvironmentTexture(
  url: string,
  ext: 'hdr' | 'exr',
  renderer: THREE.WebGLRenderer
): Promise<THREE.Texture> {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  let rawTex: THREE.DataTexture;
  if (ext === 'exr') {
    rawTex = await new EXRLoader().loadAsync(url);
  } else {
    rawTex = await new RGBELoader().loadAsync(url);
  }
  rawTex.mapping = THREE.EquirectangularReflectionMapping;
  const envMap = pmrem.fromEquirectangular(rawTex).texture;
  rawTex.dispose();
  pmrem.dispose();
  return envMap;
}
