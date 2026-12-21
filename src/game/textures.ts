import * as THREE from 'three';
import {createCompanionSurfaces,type CompanionSurfaceMaps} from './companionTextures';

// World-space repeat of each material-matched floor tile. The atlas cells
// contain different numbers and shapes of individual stones; scale each
// theme separately rather than stretching one cell across an entire room.
const FLOOR_TILE_METERS=[2.5,2.8,3.0,2.5,2.25,3.2,2.8,2.2,2.6,2.7] as const;
export function dungeonFloorTileMeters(plan:number){
  return FLOOR_TILE_METERS[((plan-1)%10+10)%10];
}

export interface DungeonTextureSet {
  floorColor: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  clothColor: THREE.CanvasTexture;
  clothBump: THREE.CanvasTexture;
  metalColor: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  boneColor: THREE.CanvasTexture;
  boneBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  runeCircle: THREE.CanvasTexture;
  particleGlow: THREE.CanvasTexture;
  shieldColor: THREE.CanvasTexture;
  shieldAlpha: THREE.CanvasTexture;
  cuirassColor: THREE.CanvasTexture;
  cuirassAlpha: THREE.CanvasTexture;
  pauldronColor: THREE.CanvasTexture;
  pauldronAlpha: THREE.CanvasTexture;
  helmColor: THREE.CanvasTexture;
  helmAlpha: THREE.CanvasTexture;
  bootColor: THREE.CanvasTexture;
  bootAlpha: THREE.CanvasTexture;
  cobwebColor: THREE.CanvasTexture;
  cobwebAlpha: THREE.CanvasTexture;
  cornerWebTextures: THREE.CanvasTexture[];
  cornerMossTextures: THREE.CanvasTexture[];
  cornerFloraTextures: THREE.CanvasTexture[];
  warriorSteelColor: THREE.CanvasTexture;
  warriorSteelBump: THREE.CanvasTexture;
  warriorGoldColor: THREE.CanvasTexture;
  warriorOliveColor: THREE.CanvasTexture;
  warriorLeatherColor: THREE.CanvasTexture;
  spiderCapColor: THREE.CanvasTexture;
  beetleChitinColor: THREE.CanvasTexture;
  furColor: THREE.CanvasTexture;
  companionSurfaces: CompanionSurfaceMaps;
  mossyStoneColor: THREE.CanvasTexture;
  gargoyleStoneColor: THREE.CanvasTexture;
  rustedIronColor: THREE.CanvasTexture;
  stitchedFleshColor: THREE.CanvasTexture;
  mushroomCapColor: THREE.CanvasTexture;
  mushroomStalkColor: THREE.CanvasTexture;
  toadSkinColor: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  cultistRobeColor: THREE.CanvasTexture;
  goblinSkinColor: THREE.CanvasTexture;
  koboldScaleColor: THREE.CanvasTexture;
  tongueFleshColor: THREE.CanvasTexture;
  applyFloorTheme: (floorNum: number) => void;
  dispose: () => void;
}

// Deterministic pseudo-random helper for crisp procedural stone textures
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

interface CobblePoint {
  x: number;
  y: number;
}

function buildOrganicStonePolygon(
  cx: number,
  cy: number,
  w: number,
  h: number,
  seedA: number,
  seedB: number
): CobblePoint[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const pts: CobblePoint[] = [];
  const steps = 16;

  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    // Superellipse (n ~ 4.4) gives rugged chiseled flagstone/cobble silhouette
    const sx = Math.sign(cos) * Math.pow(Math.abs(cos), 0.44) * hw;
    const sy = Math.sign(sin) * Math.pow(Math.abs(sin), 0.44) * hh;

    // Organic chiseled edge wobble
    const wobble =
      (hash2d(seedA + i * 3.1, seedB + i * 1.7) - 0.5) * Math.min(w, h) * 0.12;
    const r = Math.hypot(sx, sy) || 1;
    pts.push({
      x: cx + sx + (sx / r) * wobble,
      y: cy + sy + (sy / r) * wobble,
    });
  }
  return pts;
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: CobblePoint[], ox: number, oy: number): void {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) ctx.moveTo(p.x + ox, p.y + oy);
    else ctx.lineTo(p.x + ox, p.y + oy);
  }
  ctx.closePath();
}

export function createDungeonTextures(maxAnisotropy: number): DungeonTextureSet {
  // 1. Large Dark Basalt Cobblestone Floor with Deep Mortar Joints
  const size = 512;
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = size;
  floorCanvas.height = size;
  const fctx = floorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const floorBumpCanvas = document.createElement('canvas');
  floorBumpCanvas.width = size;
  floorBumpCanvas.height = size;
  const fbctx = floorBumpCanvas.getContext('2d')!;

  // Deep dark slate-earth recessed mortar bed
  fctx.fillStyle = '#0d0b0f';
  fctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, size, size);
  fbctx.fillStyle = '#0c0c0c';
  fbctx.fillRect(0, 0, size, size);

  // Gritty dark gravel & ash in deep joints
  for (let i = 0; i < 3600; i++) {
    const gx = hash2d(i * 1.3, 19.7) * size;
    const gy = hash2d(41.1, i * 2.1) * size;
    const gs = 1 + hash2d(i, 7.3) * 2.4;
    const tone = hash2d(i * 3.7, i * 0.9);
    if (tone > 0.78) {
      fctx.fillStyle = 'rgba(54, 49, 46, 0.55)';
      fbctx.fillStyle = 'rgba(52, 52, 52, 0.65)';
    } else if (tone > 0.35) {
      fctx.fillStyle = 'rgba(30, 26, 28, 0.65)';
      fbctx.fillStyle = 'rgba(32, 32, 32, 0.65)';
    } else {
      fctx.fillStyle = 'rgba(8, 7, 10, 0.85)';
      fbctx.fillStyle = 'rgba(10, 10, 10, 0.85)';
    }
    fctx.fillRect(gx, gy, gs, gs);
    fbctx.fillRect(gx, gy, gs, gs);
  }

  // Fewer rows & columns => much larger dark cobblestones with wide deep mortar gaps
  const rows = 4;
  const rowH = size / rows;
  const gap = 12.5;

  for (let row = 0; row < rows; row++) {
    const cols = row % 2 === 0 ? 4 : 3;
    const baseColW = size / cols;
    const rowShift = ((row * 0.42) % 1) * baseColW;

    const rawWeights: number[] = [];
    let weightSum = 0;
    for (let col = 0; col < cols; col++) {
      const w = 0.84 + hash2d(row * 17 + col, col * 11 + 3) * 0.34;
      rawWeights.push(w);
      weightSum += w;
    }

    let cursorX = rowShift;
    for (let col = 0; col < cols; col++) {
      const cellW = (rawWeights[col] / weightSum) * size;
      const cellH = rowH;
      const seedA = row * 31 + col * 17;
      const seedB = col * 43 + row * 19;

      const jitterY = (hash2d(seedA, seedB) - 0.5) * 4.5;
      const stoneW = Math.max(48, cellW - gap - hash2d(seedB, seedA) * 5.5);
      const stoneH = Math.max(48, cellH - gap - hash2d(seedA + 5, seedB + 2) * 5.0);
      const cx = cursorX + cellW * 0.5;
      const cy = row * rowH + rowH * 0.5 + jitterY;
      cursorX += cellW;

      const poly = buildOrganicStonePolygon(cx, cy, stoneW, stoneH, seedA, seedB);

      // Dark basalt / ash-slate palette with subtle muted iron-oxide & damp moss tones
      const hueRoll = hash2d(seedA + 9, seedB + 13);
      const valShift = (hash2d(seedB + 7, seedA + 3) - 0.5) * 18;
      let baseR = 58 + valShift;
      let baseG = 57 + valShift;
      let baseB = 63 + valShift;

      const isIronStone = hueRoll > 0.8;
      const isSlateStone = !isIronStone && hueRoll > 0.52;
      if (isIronStone) {
        baseR = 68 + valShift * 0.7;
        baseG = 57 + valShift * 0.6;
        baseB = 47 + valShift * 0.5;
      } else if (isSlateStone) {
        baseR = 50 + valShift * 0.8;
        baseG = 54 + valShift * 0.8;
        baseB = 60 + valShift * 0.8;
      }

      const drawCobbleWrapped = (ox: number, oy: number) => {
        // Deep ambient occlusion ring around mortar edge
        fctx.save();
        tracePoly(fctx, poly, ox, oy);
        fctx.lineWidth = 7.5;
        fctx.strokeStyle = 'rgba(5, 4, 7, 0.9)';
        fctx.stroke();

        // Main dark cobble fill
        fctx.fillStyle = `rgb(${Math.round(baseR)}, ${Math.round(baseG)}, ${Math.round(baseB)})`;
        fctx.fill();
        fctx.clip();

        // Chiseled directional bevel so torchlight catches stone crowns
        const grad = fctx.createLinearGradient(
          cx + ox - stoneW * 0.5,
          cy + oy - stoneH * 0.5,
          cx + ox + stoneW * 0.5,
          cy + oy + stoneH * 0.5
        );
        grad.addColorStop(0, 'rgba(138, 140, 152, 0.24)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(1, 'rgba(8, 7, 10, 0.42)');
        fctx.fillStyle = grad;
        fctx.fillRect(cx + ox - stoneW, cy + oy - stoneH, stoneW * 2, stoneH * 2);

        // Dark mineral blotches & soot
        for (let b = 0; b < 7; b++) {
          const bx = cx + ox + (hash2d(seedA + b * 7, seedB) - 0.5) * stoneW * 0.75;
          const by = cy + oy + (hash2d(seedB + b * 11, seedA) - 0.5) * stoneH * 0.75;
          const br = 12 + hash2d(b, seedA + seedB) * 24;
          const bTint = hash2d(seedA + b, b * 13);
          if (isIronStone || bTint > 0.78) {
            fctx.fillStyle = 'rgba(78, 58, 42, 0.28)';
          } else if (bTint > 0.42) {
            fctx.fillStyle = 'rgba(34, 34, 40, 0.34)';
          } else {
            fctx.fillStyle = 'rgba(92, 95, 104, 0.2)';
          }
          fctx.beginPath();
          fctx.arc(bx, by, br, 0, Math.PI * 2);
          fctx.fill();
        }

        // Surface pitting & grit
        for (let p = 0; p < 36; p++) {
          const px = cx + ox + (hash2d(seedA + p * 5.3, seedB + p) - 0.5) * stoneW * 0.9;
          const py = cy + oy + (hash2d(seedB + p * 3.7, seedA + p) - 0.5) * stoneH * 0.9;
          const ps = 1.5 + hash2d(p, seedA) * 3.0;
          fctx.fillStyle =
            p % 2 === 0 ? 'rgba(14, 12, 16, 0.38)' : 'rgba(116, 118, 128, 0.2)';
          fctx.fillRect(px, py, ps, ps);
        }

        // Jagged hairline stone crack
        if (hueRoll > 0.18) {
          const sx = cx + ox - stoneW * 0.36;
          const sy = cy + oy + (hash2d(seedA, 91) - 0.5) * stoneH * 0.42;
          const mx = cx + ox + (hash2d(seedB, 33) - 0.5) * stoneW * 0.22;
          const my = cy + oy + (hash2d(seedA, 47) - 0.5) * stoneH * 0.32;
          const ex = cx + ox + stoneW * 0.38;
          const ey = cy + oy + (hash2d(seedB, 77) - 0.5) * stoneH * 0.44;
          fctx.strokeStyle = 'rgba(10, 9, 12, 0.65)';
          fctx.lineWidth = 1.8;
          fctx.beginPath();
          fctx.moveTo(sx, sy);
          fctx.lineTo(mx, my);
          fctx.lineTo(ex, ey);
          fctx.stroke();

          fctx.strokeStyle = 'rgba(110, 112, 122, 0.22)';
          fctx.lineWidth = 1.0;
          fctx.beginPath();
          fctx.moveTo(sx, sy + 1.8);
          fctx.lineTo(mx, my + 1.8);
          fctx.lineTo(ex, ey + 1.8);
          fctx.stroke();
        }

        // Subtle chiseled rim highlight so large stones stay crisp in dim light
        tracePoly(fctx, poly, ox, oy);
        fctx.lineWidth = 2.2;
        fctx.strokeStyle = 'rgba(128, 130, 140, 0.22)';
        fctx.stroke();
        fctx.restore();

        // Matching Roughness map (worn centers catch warm torchlight)
        rctx.save();
        tracePoly(rctx, poly, ox, oy);
        const rVal = Math.round(132 + hash2d(seedB, seedA) * 58);
        rctx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
        rctx.fill();
        rctx.restore();

        // Matching High-Relief Bump map (steep drop into deep mortar joints)
        fbctx.save();
        tracePoly(fbctx, poly, ox, oy);
        const bGrad = fbctx.createRadialGradient(
          cx + ox,
          cy + oy,
          Math.min(stoneW, stoneH) * 0.14,
          cx + ox,
          cy + oy,
          Math.max(stoneW, stoneH) * 0.62
        );
        const peak = Math.round(216 + hash2d(seedA, seedB) * 32);
        bGrad.addColorStop(0, `rgb(${peak}, ${peak}, ${peak})`);
        bGrad.addColorStop(0.76, `rgb(${peak - 38}, ${peak - 38}, ${peak - 38})`);
        bGrad.addColorStop(1, 'rgb(84, 84, 84)');
        fbctx.fillStyle = bGrad;
        fbctx.fill();
        fbctx.clip();

        for (let p = 0; p < 28; p++) {
          const px = cx + ox + (hash2d(seedA + p * 5.3, seedB + p) - 0.5) * stoneW * 0.85;
          const py = cy + oy + (hash2d(seedB + p * 3.7, seedA + p) - 0.5) * stoneH * 0.85;
          const ps = 1.8 + hash2d(p, seedA) * 3.2;
          fbctx.fillStyle = p % 2 === 0 ? 'rgba(45, 45, 45, 0.5)' : 'rgba(255, 255, 255, 0.35)';
          fbctx.fillRect(px, py, ps, ps);
        }
        fbctx.restore();
      };

      // Wrap across all 9 tile neighbors for guaranteed seamless tiling
      for (let wx = -size; wx <= size; wx += size) {
        for (let wy = -size; wy <= size; wy += size) {
          if (
            cx + wx + stoneW * 0.6 >= 0 &&
            cx + wx - stoneW * 0.6 <= size &&
            cy + wy + stoneH * 0.6 >= 0 &&
            cy + wy - stoneH * 0.6 <= size
          ) {
            drawCobbleWrapped(wx, wy);
          }
        }
      }
    }
  }

  const floorColor = new THREE.CanvasTexture(floorCanvas);
  floorColor.wrapS = THREE.RepeatWrapping;
  floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(1, 1);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.anisotropy = maxAnisotropy;

  const floorRoughness = new THREE.CanvasTexture(roughCanvas);
  floorRoughness.wrapS = THREE.RepeatWrapping;
  floorRoughness.wrapT = THREE.RepeatWrapping;
  floorRoughness.repeat.set(1, 1);
  floorRoughness.anisotropy = maxAnisotropy;

  const floorBump = new THREE.CanvasTexture(floorBumpCanvas);
  floorBump.wrapS = THREE.RepeatWrapping;
  floorBump.wrapT = THREE.RepeatWrapping;
  floorBump.repeat.set(1, 1);
  floorBump.anisotropy = maxAnisotropy;

  // 2. High-Contrast Chiseled Gothic Ashlar Wall Texture + Bump
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wctx = wallCanvas.getContext('2d')!;

  const wallBumpCanvas = document.createElement('canvas');
  wallBumpCanvas.width = 512;
  wallBumpCanvas.height = 512;
  const wbctx = wallBumpCanvas.getContext('2d')!;

  wctx.fillStyle = '#120f16';
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#101010';
  wbctx.fillRect(0, 0, 512, 512);

  const brickRows = 8;
  const brickCols = 4;
  const brickW = 512 / brickCols;
  const brickH = 512 / brickRows;

  for (let y = 0; y < brickRows; y++) {
    const rowOff = y % 2 === 0 ? 0 : brickW * 0.5;
    for (let x = -1; x <= brickCols; x++) {
      const colIdx = (x + brickCols) % brickCols;
      const bx = x * brickW + rowOff;
      const by = y * brickH;
      const seed = hash2d(colIdx + 9, y + 3);
      const shade = Math.floor(76 + seed * 40);
      const warmRoll = hash2d(colIdx * 7 + 1, y * 11 + 5);

      const r = warmRoll > 0.7 ? shade + 14 : shade + 4;
      const g = warmRoll > 0.7 ? shade + 8 : shade + 2;
      const b = warmRoll > 0.7 ? shade + 2 : shade + 10;

      // Main chiseled block gradient
      const bGrad = wctx.createLinearGradient(bx, by, bx, by + brickH);
      bGrad.addColorStop(0, `rgb(${r + 14}, ${g + 12}, ${b + 14})`);
      bGrad.addColorStop(0.5, `rgb(${r}, ${g}, ${b})`);
      bGrad.addColorStop(1, `rgb(${Math.max(18, r - 18)}, ${Math.max(16, g - 18)}, ${Math.max(20, b - 16)})`);
      wctx.fillStyle = bGrad;
      wctx.fillRect(bx + 3, by + 3, brickW - 6, brickH - 6);

      // Chiseled upper bevel & lower shadow lip
      wctx.fillStyle = 'rgba(225, 218, 210, 0.18)';
      wctx.fillRect(bx + 4, by + 4, brickW - 8, 4);
      wctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      wctx.fillRect(bx + 4, by + brickH - 7, brickW - 8, 4);

      // Recessed dark mortar outline
      wctx.strokeStyle = 'rgba(4, 3, 6, 0.85)';
      wctx.lineWidth = 3;
      wctx.strokeRect(bx + 1.5, by + 1.5, brickW - 3, brickH - 3);

      const bumpShade = Math.floor(178 + seed * 56);
      wbctx.fillStyle = `rgb(${bumpShade}, ${bumpShade}, ${bumpShade})`;
      wbctx.fillRect(bx + 4, by + 4, brickW - 8, brickH - 8);
      wbctx.strokeStyle = 'rgb(70, 70, 70)';
      wbctx.lineWidth = 2;
      wbctx.strokeRect(bx + 5, by + 5, brickW - 10, brickH - 10);

      // Mineral weathering & soot streaks
      for (let g = 0; g < 20; g++) {
        const gx = bx + 6 + hash2d(colIdx * 19 + g, y * 23) * (brickW - 12);
        const gy = by + 6 + hash2d(y * 13 + g, colIdx * 29) * (brickH - 12);
        const gs = 2 + hash2d(g, colIdx + y) * 3.5;
        wctx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.28)' : 'rgba(215,210,225,0.13)';
        wctx.fillRect(gx, gy, gs, gs);
        wbctx.fillStyle = g % 2 === 0 ? 'rgba(40,40,40,0.55)' : 'rgba(250,250,250,0.38)';
        wbctx.fillRect(gx, gy, gs, gs);
      }

      // Occasional chiseled stone fracture
      if (seed > 0.45) {
        const fx = bx + 16 + hash2d(colIdx, y * 17) * (brickW - 36);
        const fy = by + 8 + hash2d(y, colIdx * 13) * (brickH * 0.4);
        wctx.strokeStyle = 'rgba(10, 8, 12, 0.55)';
        wctx.lineWidth = 1.4;
        wctx.beginPath();
        wctx.moveTo(fx, fy);
        wctx.lineTo(fx + 10, fy + 14);
        wctx.lineTo(fx + 6, fy + 28);
        wctx.stroke();

        wbctx.strokeStyle = 'rgb(45, 45, 45)';
        wbctx.lineWidth = 1.8;
        wbctx.beginPath();
        wbctx.moveTo(fx, fy);
        wbctx.lineTo(fx + 10, fy + 14);
        wbctx.lineTo(fx + 6, fy + 28);
        wbctx.stroke();
      }
    }
  }

  const wallColor = new THREE.CanvasTexture(wallCanvas);
  wallColor.wrapS = THREE.RepeatWrapping;
  wallColor.wrapT = THREE.RepeatWrapping;
  wallColor.colorSpace = THREE.SRGBColorSpace;
  wallColor.anisotropy = maxAnisotropy;

  const wallBump = new THREE.CanvasTexture(wallBumpCanvas);
  wallBump.wrapS = THREE.RepeatWrapping;
  wallBump.wrapT = THREE.RepeatWrapping;
  wallBump.anisotropy = maxAnisotropy;

  // 2b. Weathered Oak Wood Planks (Color + Bump) for untextured timber/doors/bridges/barrels
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wdctx = woodCanvas.getContext('2d')!;

  const woodBumpCanvas = document.createElement('canvas');
  woodBumpCanvas.width = 512;
  woodBumpCanvas.height = 512;
  const wdbctx = woodBumpCanvas.getContext('2d')!;

  wdctx.fillStyle = '#241810';
  wdctx.fillRect(0, 0, 512, 512);
  wdbctx.fillStyle = '#202020';
  wdbctx.fillRect(0, 0, 512, 512);

  const plankCount = 4;
  const plankH = 512 / plankCount;
  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const pSeed = hash2d(p * 17 + 3, p * 31 + 7);
    const r = Math.round(124 + pSeed * 34);
    const g = Math.round(88 + pSeed * 24);
    const b = Math.round(56 + pSeed * 16);

    wdctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    wdctx.fillRect(0, py + 3, 512, plankH - 6);

    const bBase = Math.round(175 + pSeed * 45);
    wdbctx.fillStyle = `rgb(${bBase}, ${bBase}, ${bBase})`;
    wdbctx.fillRect(0, py + 3, 512, plankH - 6);

    // Horizontal wood grain streaks
    for (let f = 0; f < 42; f++) {
      const fy = py + 5 + hash2d(p * 29 + f, f * 13) * (plankH - 10);
      const fh = 1 + hash2d(f, p * 7) * 2.2;
      const dark = f % 3 !== 0;
      wdctx.fillStyle = dark ? 'rgba(32, 18, 10, 0.28)' : 'rgba(215, 175, 130, 0.16)';
      wdctx.fillRect(0, fy, 512, fh);
      wdbctx.fillStyle = dark ? 'rgba(70, 70, 70, 0.45)' : 'rgba(240, 240, 240, 0.3)';
      wdbctx.fillRect(0, fy, 512, fh);
    }

    // Subtle timber joint seam
    const jointX = ((p * 173 + 96) % 420) + 46;
    wdctx.fillStyle = 'rgba(20, 12, 8, 0.85)';
    wdctx.fillRect(jointX, py + 2, 3, plankH - 4);
    wdbctx.fillStyle = '#202020';
    wdbctx.fillRect(jointX, py + 2, 3, plankH - 4);
  }

  const woodColor = new THREE.CanvasTexture(woodCanvas);
  woodColor.wrapS = THREE.RepeatWrapping;
  woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(woodBumpCanvas);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = maxAnisotropy;

  // 2c. Coarse Tattered Linen/Burlap Cloth Texture + Bump (for monster robes, capes, hoods, hero cloak)
  const clothCanvas = document.createElement('canvas');
  clothCanvas.width = 256;
  clothCanvas.height = 256;
  const clctx = clothCanvas.getContext('2d')!;

  const clothBumpCanvas = document.createElement('canvas');
  clothBumpCanvas.width = 256;
  clothBumpCanvas.height = 256;
  const clbctx = clothBumpCanvas.getContext('2d')!;

  clctx.fillStyle = '#d4cec6';
  clctx.fillRect(0, 0, 256, 256);
  clbctx.fillStyle = '#787878';
  clbctx.fillRect(0, 0, 256, 256);

  // Warp & weft woven threads
  for (let i = 0; i < 256; i += 4) {
    const warpShade = Math.round(188 + hash2d(i, 11.3) * 44);
    clctx.fillStyle = `rgba(${warpShade}, ${warpShade - 4}, ${warpShade - 10}, 0.55)`;
    clctx.fillRect(i, 0, 2, 256);
    const weftShade = Math.round(176 + hash2d(23.7, i) * 48);
    clctx.fillStyle = `rgba(${weftShade}, ${weftShade - 5}, ${weftShade - 12}, 0.5)`;
    clctx.fillRect(0, i, 256, 2);

    clbctx.fillStyle = i % 8 === 0 ? 'rgba(215,215,215,0.6)' : 'rgba(155,155,155,0.5)';
    clbctx.fillRect(i, 0, 2, 256);
    clbctx.fillStyle = i % 8 === 0 ? 'rgba(205,205,205,0.55)' : 'rgba(95,95,95,0.45)';
    clbctx.fillRect(0, i, 256, 2);
  }
  // Grime smudges, folds & frayed patches
  for (let s = 0; s < 32; s++) {
    const sx = hash2d(s * 7.1, 3.3) * 256;
    const sy = hash2d(5.9, s * 9.7) * 256;
    const sr = 10 + hash2d(s, 17.1) * 22;
    clctx.fillStyle = s % 3 === 0 ? 'rgba(72, 62, 54, 0.24)' : 'rgba(240, 234, 224, 0.14)';
    clctx.beginPath();
    clctx.arc(sx, sy, sr, 0, Math.PI * 2);
    clctx.fill();
  }
  // Stitch seams
  clctx.strokeStyle = 'rgba(55, 45, 38, 0.45)';
  clctx.lineWidth = 2;
  clctx.setLineDash([5, 4]);
  clctx.strokeRect(6, 6, 244, 244);
  clctx.setLineDash([]);

  const clothColor = new THREE.CanvasTexture(clothCanvas);
  clothColor.wrapS = THREE.RepeatWrapping;
  clothColor.wrapT = THREE.RepeatWrapping;
  clothColor.repeat.set(2, 2);
  clothColor.colorSpace = THREE.SRGBColorSpace;
  clothColor.anisotropy = maxAnisotropy;

  const clothBump = new THREE.CanvasTexture(clothBumpCanvas);
  clothBump.wrapS = THREE.RepeatWrapping;
  clothBump.wrapT = THREE.RepeatWrapping;
  clothBump.repeat.set(2, 2);
  clothBump.anisotropy = maxAnisotropy;

  // 2d. Hammered & Rusted Armor Metal Texture + Bump
  const metalCanvas = document.createElement('canvas');
  metalCanvas.width = 256;
  metalCanvas.height = 256;
  const mctx = metalCanvas.getContext('2d')!;

  const metalBumpCanvas = document.createElement('canvas');
  metalBumpCanvas.width = 256;
  metalBumpCanvas.height = 256;
  const mbctx = metalBumpCanvas.getContext('2d')!;

  mctx.fillStyle = '#cfccc9';
  mctx.fillRect(0, 0, 256, 256);
  mbctx.fillStyle = '#9e9e9e';
  mbctx.fillRect(0, 0, 256, 256);

  // Hammered dimples & rust/tarnish patches
  for (let d = 0; d < 120; d++) {
    const dx = hash2d(d * 11.1, 2.7) * 256;
    const dy = hash2d(4.3, d * 13.9) * 256;
    const dr = 4 + hash2d(d, 21.1) * 14;
    const roll = hash2d(d * 3.1, d * 5.7);
    if (roll > 0.72) {
      mctx.fillStyle = 'rgba(138, 76, 46, 0.34)'; // oxidized rust speckle
    } else if (roll > 0.35) {
      mctx.fillStyle = 'rgba(78, 74, 72, 0.28)'; // dark soot/tarnish
    } else {
      mctx.fillStyle = 'rgba(235, 232, 228, 0.22)'; // burnished edge
    }
    mctx.beginPath();
    mctx.arc(dx, dy, dr, 0, Math.PI * 2);
    mctx.fill();

    mbctx.fillStyle = roll > 0.5 ? 'rgba(65, 65, 65, 0.35)' : 'rgba(220, 220, 220, 0.35)';
    mbctx.beginPath();
    mbctx.arc(dx, dy, dr * 0.8, 0, Math.PI * 2);
    mbctx.fill();
  }
  // Battle scratches
  for (let sc = 0; sc < 24; sc++) {
    const x1 = hash2d(sc * 9.3, 1.1) * 256;
    const y1 = hash2d(2.3, sc * 7.7) * 256;
    const ang = hash2d(sc, 4.4) * Math.PI;
    const len = 14 + hash2d(sc, 8.8) * 36;
    mctx.strokeStyle = sc % 2 === 0 ? 'rgba(42, 38, 36, 0.45)' : 'rgba(240, 238, 232, 0.35)';
    mctx.lineWidth = 1.4;
    mctx.beginPath();
    mctx.moveTo(x1, y1);
    mctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    mctx.stroke();

    mbctx.strokeStyle = 'rgba(30, 30, 30, 0.7)';
    mbctx.lineWidth = 1.8;
    mbctx.beginPath();
    mbctx.moveTo(x1, y1);
    mbctx.lineTo(x1 + Math.cos(ang) * len, y1 + Math.sin(ang) * len);
    mbctx.stroke();
  }

  const metalColor = new THREE.CanvasTexture(metalCanvas);
  metalColor.wrapS = THREE.RepeatWrapping;
  metalColor.wrapT = THREE.RepeatWrapping;
  metalColor.colorSpace = THREE.SRGBColorSpace;
  metalColor.anisotropy = maxAnisotropy;

  const metalBump = new THREE.CanvasTexture(metalBumpCanvas);
  metalBump.wrapS = THREE.RepeatWrapping;
  metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.anisotropy = maxAnisotropy;

  // 2e. Weathered Bone / Hide / Chitin Texture + Bump (for skeletons, brutes, imps)
  const boneCanvas = document.createElement('canvas');
  boneCanvas.width = 256;
  boneCanvas.height = 256;
  const bctx = boneCanvas.getContext('2d')!;

  const boneBumpCanvas = document.createElement('canvas');
  boneBumpCanvas.width = 256;
  boneBumpCanvas.height = 256;
  const bbctx = boneBumpCanvas.getContext('2d')!;

  bctx.fillStyle = '#ddd7cc';
  bctx.fillRect(0, 0, 256, 256);
  bbctx.fillStyle = '#9a9a9a';
  bbctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const bx = hash2d(i * 4.1, 17.3) * 256;
    const by = hash2d(19.7, i * 6.3) * 256;
    const bw = 2 + hash2d(i, 5.1) * 4;
    const bh = 10 + hash2d(7.7, i) * 28;
    bctx.fillStyle = i % 3 === 0 ? 'rgba(92, 80, 68, 0.25)' : 'rgba(244, 240, 232, 0.2)';
    bctx.fillRect(bx, by, bw, bh);
    bbctx.fillStyle = i % 2 === 0 ? 'rgba(60, 60, 60, 0.38)' : 'rgba(225, 225, 225, 0.3)';
    bbctx.fillRect(bx, by, bw, bh);
  }
  for (let c = 0; c < 14; c++) {
    const cx = hash2d(c * 13.1, 8.9) * 256;
    const cy = hash2d(3.7, c * 15.3) * 256;
    bctx.strokeStyle = 'rgba(54, 46, 40, 0.45)';
    bctx.lineWidth = 1.2;
    bctx.beginPath();
    bctx.moveTo(cx, cy);
    bctx.lineTo(cx + (hash2d(c, 1) - 0.5) * 32, cy + 12 + hash2d(c, 2) * 24);
    bctx.stroke();
  }

  const boneColor = new THREE.CanvasTexture(boneCanvas);
  boneColor.wrapS = THREE.RepeatWrapping;
  boneColor.wrapT = THREE.RepeatWrapping;
  boneColor.colorSpace = THREE.SRGBColorSpace;
  boneColor.anisotropy = maxAnisotropy;

  const boneBump = new THREE.CanvasTexture(boneBumpCanvas);
  boneBump.wrapS = THREE.RepeatWrapping;
  boneBump.wrapT = THREE.RepeatWrapping;
  boneBump.anisotropy = maxAnisotropy;

  // 3. Soft Radial Contact Shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);

  // 4. Arcane Rune Circle Texture
  const runeCanvas = document.createElement('canvas');
  runeCanvas.width = 256;
  runeCanvas.height = 256;
  const ructx = runeCanvas.getContext('2d')!;
  ructx.clearRect(0, 0, 256, 256);
  ructx.strokeStyle = '#ffffff';
  ructx.lineWidth = 4;
  ructx.beginPath();
  ructx.arc(128, 128, 114, 0, Math.PI * 2);
  ructx.stroke();

  ructx.lineWidth = 2;
  ructx.beginPath();
  ructx.arc(128, 128, 92, 0, Math.PI * 2);
  ructx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ructx.beginPath();
    ructx.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    ructx.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114);
    ructx.stroke();
  }
  ructx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = 128 + Math.cos(a) * 76;
    const py = 128 + Math.sin(a) * 76;
    if (i === 0) ructx.moveTo(px, py);
    else ructx.lineTo(px, py);
  }
  ructx.stroke();

  const runeCircle = new THREE.CanvasTexture(runeCanvas);
  runeCircle.colorSpace = THREE.SRGBColorSpace;

  // 5. Particle Glow Sprite
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 64;
  pCanvas.height = 64;
  const pctx = pCanvas.getContext('2d')!;
  const pGrad = pctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pGrad.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  pGrad.addColorStop(1, 'rgba(255,255,255,0)');
  pctx.fillStyle = pGrad;
  pctx.fillRect(0, 0, 64, 64);
  const particleGlow = new THREE.CanvasTexture(pCanvas);

  // 6. Ornate Kite Shield Color + Transparency Alpha Mask (split seamlessly down centerline u=0.5)
  const shSize = 256;
  const traceShieldContour = (ctx: CanvasRenderingContext2D, inset = 0) => {
    const cx = shSize * 0.5;
    const topY = 18 + inset;
    const shoulderY = 36 + inset * 0.85;
    const waistY = 142;
    const tipY = 242 - inset * 1.1;
    const halfW = 104 - inset;
    const waistW = 86 - inset * 0.9;

    ctx.beginPath();
    // Pointed crown peak at top center -> arched top shoulders -> notched corners -> tapered kite tip
    ctx.moveTo(cx, topY - 4);
    ctx.quadraticCurveTo(cx + halfW * 0.45, topY + 2, cx + halfW * 0.84, shoulderY - 8);
    ctx.lineTo(cx + halfW, shoulderY + 6);
    ctx.lineTo(cx + halfW - 6, shoulderY + 24);
    ctx.quadraticCurveTo(cx + halfW, (shoulderY + waistY) * 0.5, cx + waistW, waistY);
    ctx.quadraticCurveTo(cx + waistW * 0.62, tipY - 34, cx, tipY);
    ctx.quadraticCurveTo(cx - waistW * 0.62, tipY - 34, cx - waistW, waistY);
    ctx.quadraticCurveTo(cx - halfW, (shoulderY + waistY) * 0.5, cx - halfW + 6, shoulderY + 24);
    ctx.lineTo(cx - halfW, shoulderY + 6);
    ctx.lineTo(cx - halfW * 0.84, shoulderY - 8);
    ctx.quadraticCurveTo(cx - halfW * 0.45, topY + 2, cx, topY - 4);
    ctx.closePath();
  };

  const shieldAlphaCanvas = document.createElement('canvas');
  shieldAlphaCanvas.width = shSize;
  shieldAlphaCanvas.height = shSize;
  const sactx = shieldAlphaCanvas.getContext('2d')!;
  sactx.fillStyle = '#000000';
  sactx.fillRect(0, 0, shSize, shSize);
  traceShieldContour(sactx, 0);
  sactx.fillStyle = '#ffffff';
  sactx.fill();

  const shieldAlpha = new THREE.CanvasTexture(shieldAlphaCanvas);
  shieldAlpha.wrapS = THREE.ClampToEdgeWrapping;
  shieldAlpha.wrapT = THREE.ClampToEdgeWrapping;
  shieldAlpha.anisotropy = maxAnisotropy;

  const shieldColorCanvas = document.createElement('canvas');
  shieldColorCanvas.width = shSize;
  shieldColorCanvas.height = shSize;
  const scctx = shieldColorCanvas.getContext('2d')!;
  scctx.fillStyle = '#5a4326';
  scctx.fillRect(0, 0, shSize, shSize);

  scctx.save();
  traceShieldContour(scctx, 0);
  scctx.clip();

  // Dark brushed iron/steel core split down centerline
  const metalGrad = scctx.createLinearGradient(24, 24, 232, 232);
  metalGrad.addColorStop(0, '#3a353d');
  metalGrad.addColorStop(0.45, '#59525e');
  metalGrad.addColorStop(0.5, '#7c7482');
  metalGrad.addColorStop(0.55, '#4c4551');
  metalGrad.addColorStop(1, '#262229');
  scctx.fillStyle = metalGrad;
  scctx.fillRect(0, 0, shSize, shSize);

  // Crimson heraldic inner field
  traceShieldContour(scctx, 16);
  const redGrad = scctx.createRadialGradient(128, 108, 8, 128, 118, 112);
  redGrad.addColorStop(0, '#991b1b');
  redGrad.addColorStop(0.65, '#611114');
  redGrad.addColorStop(1, '#2f090b');
  scctx.fillStyle = redGrad;
  scctx.fill();

  // Hammered steel & soot wear
  for (let i = 0; i < 60; i++) {
    const px = 28 + hash2d(i * 5.3, 19.1) * 200;
    const py = 24 + hash2d(11.7, i * 3.9) * 206;
    const pr = 2 + hash2d(i, 41.3) * 6;
    scctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,230,185,0.1)';
    scctx.beginPath();
    scctx.arc(px, py, pr, 0, Math.PI * 2);
    scctx.fill();
  }

  // Ornate gilded bronze outer rim
  traceShieldContour(scctx, 7);
  scctx.lineWidth = 14;
  scctx.strokeStyle = '#d97706';
  scctx.stroke();

  traceShieldContour(scctx, 14);
  scctx.lineWidth = 3;
  scctx.strokeStyle = '#fde68a';
  scctx.stroke();

  // Central spine & winged steel/gold cross boss
  scctx.strokeStyle = '#f59e0b';
  scctx.lineWidth = 7;
  scctx.beginPath();
  scctx.moveTo(128, 30);
  scctx.lineTo(128, 224);
  scctx.moveTo(52, 98);
  scctx.lineTo(204, 98);
  scctx.stroke();

  scctx.fillStyle = '#fbbf24';
  scctx.beginPath();
  scctx.moveTo(128, 72);
  scctx.lineTo(150, 98);
  scctx.lineTo(128, 132);
  scctx.lineTo(106, 98);
  scctx.closePath();
  scctx.fill();
  scctx.strokeStyle = '#451a03';
  scctx.lineWidth = 2.5;
  scctx.stroke();

  // Glowing amber inner jewel
  scctx.fillStyle = '#fef08a';
  scctx.beginPath();
  scctx.arc(128, 98, 7.5, 0, Math.PI * 2);
  scctx.fill();

  scctx.restore();

  const shieldColor = new THREE.CanvasTexture(shieldColorCanvas);
  shieldColor.wrapS = THREE.ClampToEdgeWrapping;
  shieldColor.wrapT = THREE.ClampToEdgeWrapping;
  shieldColor.colorSpace = THREE.SRGBColorSpace;
  shieldColor.anisotropy = maxAnisotropy;

  // 7. Polygon-Ring Hero Equipment Textures + Alpha Transparency Masks
  const eqSize = 128;
  const makeEquipTexPair = (
    drawShape: (ctx: CanvasRenderingContext2D, s: number) => void,
    drawArt: (ctx: CanvasRenderingContext2D, s: number) => void
  ): { color: THREE.CanvasTexture; alpha: THREE.CanvasTexture } => {
    const aCan = document.createElement('canvas');
    aCan.width = eqSize;
    aCan.height = eqSize;
    const actx = aCan.getContext('2d')!;
    actx.fillStyle = '#000000';
    actx.fillRect(0, 0, eqSize, eqSize);
    drawShape(actx, eqSize);
    actx.fillStyle = '#ffffff';
    actx.fill();

    const cCan = document.createElement('canvas');
    cCan.width = eqSize;
    cCan.height = eqSize;
    const cctx = cCan.getContext('2d')!;
    cctx.fillStyle = '#5c555f';
    cctx.fillRect(0, 0, eqSize, eqSize);
    cctx.save();
    drawShape(cctx, eqSize);
    cctx.clip();
    drawArt(cctx, eqSize);
    cctx.restore();

    const alpha = new THREE.CanvasTexture(aCan);
    alpha.wrapS = THREE.ClampToEdgeWrapping;
    alpha.wrapT = THREE.ClampToEdgeWrapping;
    alpha.anisotropy = maxAnisotropy;

    const color = new THREE.CanvasTexture(cCan);
    color.wrapS = THREE.ClampToEdgeWrapping;
    color.wrapT = THREE.ClampToEdgeWrapping;
    color.colorSpace = THREE.SRGBColorSpace;
    color.anisotropy = maxAnisotropy;
    return { color, alpha };
  };

  // 7a. Cuirass plate panel (beveled collar & pointed tasset bottom)
  const cuirassTex = makeEquipTexPair(
    (ctx, s) => {
      ctx.beginPath();
      ctx.moveTo(s * 0.08, s * 0.06);
      ctx.lineTo(s * 0.3, s * 0.06);
      ctx.lineTo(s * 0.5, s * 0.17);
      ctx.lineTo(s * 0.7, s * 0.06);
      ctx.lineTo(s * 0.92, s * 0.06);
      ctx.lineTo(s * 0.88, s * 0.78);
      ctx.lineTo(s * 0.68, s * 0.96);
      ctx.lineTo(s * 0.5, s * 0.86);
      ctx.lineTo(s * 0.32, s * 0.96);
      ctx.lineTo(s * 0.12, s * 0.78);
      ctx.closePath();
    },
    (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#c8c4cc');
      g.addColorStop(0.55, '#928c98');
      g.addColorStop(1, '#58525e');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Ribbed plate seams & rivets
      ctx.strokeStyle = 'rgba(22, 18, 26, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.48);
      ctx.lineTo(s * 0.5, s * 0.56);
      ctx.lineTo(s, s * 0.48);
      ctx.moveTo(0, s * 0.72);
      ctx.lineTo(s * 0.5, s * 0.8);
      ctx.lineTo(s, s * 0.72);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 210, 145, 0.72)';
      ctx.lineWidth = 4;
      ctx.strokeRect(s * 0.13, s * 0.12, s * 0.74, s * 0.7);
      ctx.fillStyle = '#f5d084';
      for (const rx of [0.2, 0.8]) {
        for (const ry of [0.2, 0.44, 0.68]) {
          ctx.beginPath();
          ctx.arc(s * rx, s * ry, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  );

  // 7b. Pauldron layered plate (spiked gothic shoulder lames)
  const pauldronTex = makeEquipTexPair(
    (ctx, s) => {
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.04);
      ctx.lineTo(s * 0.86, s * 0.24);
      ctx.lineTo(s * 0.95, s * 0.74);
      ctx.lineTo(s * 0.72, s * 0.94);
      ctx.lineTo(s * 0.5, s * 0.82);
      ctx.lineTo(s * 0.28, s * 0.94);
      ctx.lineTo(s * 0.05, s * 0.74);
      ctx.lineTo(s * 0.14, s * 0.24);
      ctx.closePath();
    },
    (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#ddd6e2');
      g.addColorStop(0.5, '#9d95a4');
      g.addColorStop(1, '#5a5360');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Overlapping lames & engraved gold edge
      for (const y of [0.36, 0.58, 0.78]) {
        ctx.strokeStyle = 'rgba(18, 15, 22, 0.78)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(s * 0.08, s * y);
        ctx.lineTo(s * 0.5, s * (y + 0.09));
        ctx.lineTo(s * 0.92, s * y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(245, 200, 120, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  );

  // 7c. Helmet plate (crown crest + visor slit & cheek guard cutout)
  const helmTex = makeEquipTexPair(
    (ctx, s) => {
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.04);
      ctx.lineTo(s * 0.86, s * 0.22);
      ctx.lineTo(s * 0.92, s * 0.86);
      ctx.lineTo(s * 0.66, s * 0.96);
      ctx.lineTo(s * 0.56, s * 0.66);
      ctx.lineTo(s * 0.44, s * 0.66);
      ctx.lineTo(s * 0.34, s * 0.96);
      ctx.lineTo(s * 0.08, s * 0.86);
      ctx.lineTo(s * 0.14, s * 0.22);
      ctx.closePath();
    },
    (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, '#d5d0dc');
      g.addColorStop(0.5, '#8c8594');
      g.addColorStop(1, '#4b4552');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Brow ridge + nasal guard + trim rivets
      ctx.fillStyle = 'rgba(240, 200, 120, 0.75)';
      ctx.fillRect(s * 0.12, s * 0.44, s * 0.76, s * 0.09);
      ctx.fillRect(s * 0.45, s * 0.16, s * 0.1, s * 0.5);
      ctx.strokeStyle = 'rgba(18, 14, 22, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(s * 0.12, s * 0.44, s * 0.76, s * 0.09);
    }
  );

  // 7d. Boot greave/cuff panel (flared knee guard + strapped ankle)
  const bootTex = makeEquipTexPair(
    (ctx, s) => {
      ctx.beginPath();
      ctx.moveTo(s * 0.5, s * 0.05);
      ctx.lineTo(s * 0.94, s * 0.22);
      ctx.lineTo(s * 0.84, s * 0.84);
      ctx.lineTo(s * 0.92, s * 0.96);
      ctx.lineTo(s * 0.08, s * 0.96);
      ctx.lineTo(s * 0.16, s * 0.84);
      ctx.lineTo(s * 0.06, s * 0.22);
      ctx.closePath();
    },
    (ctx, s) => {
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#c4b8ac');
      g.addColorStop(0.55, '#86786e');
      g.addColorStop(1, '#443b37');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      // Leather straps, steel buckle & cuff trim
      ctx.fillStyle = '#33241c';
      ctx.fillRect(0, s * 0.34, s, s * 0.11);
      ctx.fillRect(0, s * 0.66, s, s * 0.11);
      ctx.fillStyle = '#e6b865';
      ctx.fillRect(s * 0.42, s * 0.32, s * 0.16, s * 0.15);
      ctx.fillRect(s * 0.42, s * 0.64, s * 0.16, s * 0.15);
      ctx.strokeStyle = 'rgba(235, 195, 115, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.22);
      ctx.lineTo(s * 0.5, s * 0.1);
      ctx.lineTo(s * 0.88, s * 0.22);
      ctx.stroke();
    }
  );

  // 8. Cobweb silk strands & alpha cutout texture (corner radial spiderweb)
  const cwSize = 256;
  const cwAlphaCan = document.createElement('canvas');
  cwAlphaCan.width = cwSize;
  cwAlphaCan.height = cwSize;
  const cwActx = cwAlphaCan.getContext('2d')!;
  cwActx.fillStyle = '#000000';
  cwActx.fillRect(0, 0, cwSize, cwSize);

  const cwColorCan = document.createElement('canvas');
  cwColorCan.width = cwSize;
  cwColorCan.height = cwSize;
  const cwCctx = cwColorCan.getContext('2d')!;
  cwCctx.fillStyle = '#c8c4d0';
  cwCctx.fillRect(0, 0, cwSize, cwSize);

  const drawCobwebStrands = (ctx: CanvasRenderingContext2D, isAlpha: boolean) => {
    const ox = cwSize * 0.1;
    const oy = cwSize * 0.1;
    const rays = 9;
    const maxR = cwSize * 0.88;
    const angles: number[] = [];
    for (let i = 0; i < rays; i++) {
      angles.push(0.06 + (i / (rays - 1)) * (Math.PI * 0.45));
    }

    ctx.lineCap = 'round';
    for (let i = 0; i < angles.length; i++) {
      const ang = angles[i];
      ctx.strokeStyle = isAlpha ? 'rgba(235, 235, 235, 0.9)' : 'rgba(222, 220, 232, 0.92)';
      ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.7;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + Math.cos(ang) * maxR, oy + Math.sin(ang) * maxR);
      ctx.stroke();
    }

    const rings = [0.18, 0.3, 0.43, 0.56, 0.7, 0.84];
    for (let rIdx = 0; rIdx < rings.length; rIdx++) {
      const r = maxR * rings[rIdx];
      for (let i = 0; i < angles.length - 1; i++) {
        // Leave occasional tattered gaps in outer rings
        if (rIdx >= 3 && (i + rIdx) % 5 === 0) continue;
        const a1 = angles[i];
        const a2 = angles[i + 1];
        const x1 = ox + Math.cos(a1) * r;
        const y1 = oy + Math.sin(a1) * r;
        const x2 = ox + Math.cos(a2) * r;
        const y2 = oy + Math.sin(a2) * r;
        const amid = (a1 + a2) * 0.5;
        const sag = r * 0.86;
        const cx = ox + Math.cos(amid) * sag;
        const cy = oy + Math.sin(amid) * sag;

        ctx.strokeStyle = isAlpha
          ? `rgba(215, 215, 215, ${0.88 - rIdx * 0.08})`
          : `rgba(205, 202, 216, ${0.88 - rIdx * 0.06})`;
        ctx.lineWidth = rIdx < 2 ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(cx, cy, x2, y2);
        ctx.stroke();
      }
    }

    // Dusty silk tufts at intersections
    for (let i = 1; i < angles.length - 1; i += 2) {
      const r = maxR * 0.43;
      const px = ox + Math.cos(angles[i]) * r;
      const py = oy + Math.sin(angles[i]) * r;
      ctx.fillStyle = isAlpha ? 'rgba(190, 190, 190, 0.55)' : 'rgba(175, 172, 182, 0.7)';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawCobwebStrands(cwActx, true);
  drawCobwebStrands(cwCctx, false);

  const cobwebAlpha = new THREE.CanvasTexture(cwAlphaCan);
  cobwebAlpha.wrapS = THREE.ClampToEdgeWrapping;
  cobwebAlpha.wrapT = THREE.ClampToEdgeWrapping;
  cobwebAlpha.anisotropy = maxAnisotropy;

  const cobwebColor = new THREE.CanvasTexture(cwColorCan);
  cobwebColor.wrapS = THREE.ClampToEdgeWrapping;
  cobwebColor.wrapT = THREE.ClampToEdgeWrapping;
  cobwebColor.colorSpace = THREE.SRGBColorSpace;
  cobwebColor.anisotropy = maxAnisotropy;

  // 9. Warrior Turnaround Textures (synchronous matching fallbacks + live pixel sampling from uploaded reference)
  const makeWarriorTile = (
    tileSize: number,
    baseHex: string,
    lightRgba: string,
    darkRgba: string,
    isCloth = false,
    isColor = true
  ): THREE.CanvasTexture => {
    const can = document.createElement('canvas');
    can.width = tileSize;
    can.height = tileSize;
    const ctx = can.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, tileSize, tileSize);

    if (isCloth) {
      for (let i = 0; i < tileSize; i += 4) {
        ctx.fillStyle = i % 8 === 0 ? lightRgba : darkRgba;
        ctx.fillRect(i, 0, 2, tileSize);
        ctx.fillRect(0, i, tileSize, 2);
      }
    } else {
      for (let i = 0; i < 64; i++) {
        const px = hash2d(i * 3.7, 9.1) * tileSize;
        const py = hash2d(13.3, i * 5.9) * tileSize;
        const pr = 6 + hash2d(i, 23.7) * 18;
        ctx.fillStyle = i % 2 === 0 ? lightRgba : darkRgba;
        for (const ox of [-tileSize, 0, tileSize]) {
          for (const oy of [-tileSize, 0, tileSize]) {
            ctx.beginPath();
            ctx.arc(px + ox, py + oy, pr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      // Subtle brushed facet grain
      for (let l = 0; l < 36; l++) {
        const y = hash2d(l, 77.3) * tileSize;
        ctx.fillStyle = l % 2 === 0 ? lightRgba : darkRgba;
        ctx.fillRect(0, y, tileSize, 1.5);
      }
    }

    const tex = new THREE.CanvasTexture(can);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const warriorSteelColor = makeWarriorTile(
    256,
    '#878a91',
    'rgba(182, 187, 196, 0.24)',
    'rgba(74, 77, 84, 0.26)',
    false,
    true
  );
  const warriorSteelBump = makeWarriorTile(
    128,
    '#9a9a9a',
    'rgba(220, 220, 220, 0.25)',
    'rgba(60, 60, 60, 0.28)',
    false,
    false
  );
  const warriorGoldColor = makeWarriorTile(
    128,
    '#c69a4a',
    'rgba(240, 206, 126, 0.28)',
    'rgba(130, 92, 34, 0.24)',
    false,
    true
  );
  const warriorOliveColor = makeWarriorTile(
    128,
    '#495239',
    'rgba(108, 120, 84, 0.24)',
    'rgba(40, 46, 31, 0.26)',
    true,
    true
  );
  const warriorLeatherColor = makeWarriorTile(
    128,
    '#62412f',
    'rgba(128, 86, 62, 0.26)',
    'rgba(52, 33, 23, 0.28)',
    false,
    true
  );

  // Sample actual pixel regions directly from the uploaded warrior turnaround reference image
  const warriorRefImg = new Image();
  warriorRefImg.crossOrigin = 'anonymous';
  warriorRefImg.onload = () => {
    const sw = 384;
    const sh = 256;
    const scan = document.createElement('canvas');
    scan.width = sw;
    scan.height = sh;
    const sctx2 = scan.getContext('2d');
    if (!sctx2) return;
    sctx2.drawImage(warriorRefImg, 0, 0, sw, sh);
    const px = sctx2.getImageData(0, 0, sw, sh).data;

    const steelSamples: [number, number, number][] = [];
    const goldSamples: [number, number, number][] = [];
    const oliveSamples: [number, number, number][] = [];
    const leatherSamples: [number, number, number][] = [];

    // Front & side warrior silhouettes sit inside x: 0.14..0.80, y: 0.03..0.95
    const xStart = Math.floor(sw * 0.14);
    const xEnd = Math.floor(sw * 0.8);
    const yStart = Math.floor(sh * 0.04);
    const yEnd = Math.floor(sh * 0.94);

    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        const idx = (y * sw + x) * 4;
        const r = px[idx];
        const g = px[idx + 1];
        const b = px[idx + 2];
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const spread = maxC - minC;

        // Ignore light beige background (> 175 warm neutral)
        if (r > 175 && g > 165 && b > 160 && spread < 26) continue;

        if (r > 130 && r - b > 44 && g - b > 24 && r >= g) {
          goldSamples.push([r, g, b]);
        } else if (g > b + 10 && r < 110 && g < 115 && r - b > 6 && Math.abs(g - r) < 22) {
          oliveSamples.push([r, g, b]);
        } else if (r > g + 8 && g > b + 4 && r >= 54 && r <= 148 && spread >= 16) {
          leatherSamples.push([r, g, b]);
        } else if (spread <= 14 && r >= 68 && r <= 165) {
          steelSamples.push([r, g, b]);
        }
      }
    }

    const repaintTileFromSamples = (
      tex: THREE.CanvasTexture,
      samples: [number, number, number][],
      targetLum: number,
      seedOffset: number,
      woven = false
    ) => {
      if (samples.length < 16) return;
      const canvas = tex.image as HTMLCanvasElement;
      const w = canvas.width;
      const h = canvas.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let avgL = 0;
      for (let i = 0; i < samples.length; i++) {
        const [r, g, b] = samples[i];
        avgL += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      }
      avgL /= samples.length;
      const lumMul = THREE.MathUtils.clamp(targetLum / Math.max(0.16, avgL), 0.9, 1.55);

      const mid = samples[Math.floor(samples.length * 0.5)];
      ctx.fillStyle = `rgb(${Math.min(242, Math.round(mid[0] * lumMul))}, ${Math.min(
        242,
        Math.round(mid[1] * lumMul)
      )}, ${Math.min(242, Math.round(mid[2] * lumMul))})`;
      ctx.fillRect(0, 0, w, h);

      let s = 419 + seedOffset;
      const rnd = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };

      const strokes = woven ? 180 : 140;
      for (let i = 0; i < strokes; i++) {
        const [sr, sg, sb] = samples[Math.floor(rnd() * samples.length)];
        const r = Math.min(246, Math.round(sr * lumMul));
        const g = Math.min(246, Math.round(sg * lumMul));
        const b = Math.min(246, Math.round(sb * lumMul));
        const cx = rnd() * w;
        const cy = rnd() * h;
        const rx = woven ? 2 + rnd() * 5 : 5 + rnd() * 14;
        const ry = woven ? 2 + rnd() * 5 : 3 + rnd() * 9;
        const rot = rnd() * Math.PI;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.52)`;
        for (const ox of [-w, 0, w]) {
          for (const oy of [-h, 0, h]) {
            ctx.save();
            ctx.translate(cx + ox, cy + oy);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }

      if (woven) {
        ctx.fillStyle = 'rgba(18, 22, 14, 0.16)';
        for (let k = 0; k < w; k += 4) {
          ctx.fillRect(k, 0, 1.5, h);
          ctx.fillRect(0, k, w, 1.5);
        }
      }
      tex.needsUpdate = true;
    };

    repaintTileFromSamples(warriorSteelColor, steelSamples, 0.56, 11);
    repaintTileFromSamples(warriorGoldColor, goldSamples, 0.64, 29);
    repaintTileFromSamples(warriorOliveColor, oliveSamples, 0.34, 53, true);
    repaintTileFromSamples(warriorLeatherColor, leatherSamples, 0.38, 79);
  };
  warriorRefImg.src = './assets/aistudio/777d811d-8a29-4708-a25e-da4e6f552720_16764b72.jpg';

  // 9b. Creature Surface Textures + Reference Turnaround Sheet Calibration (20 monsters)
  const makeCreatureTile = (
    tileSize: number,
    baseHex: string,
    paintFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
  ): THREE.CanvasTexture => {
    const can = document.createElement('canvas');
    can.width = tileSize;
    can.height = tileSize;
    const ctx = can.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, tileSize, tileSize);
    paintFn(ctx, tileSize, tileSize);
    const tex = new THREE.CanvasTexture(can);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const spiderCapColor = makeCreatureTile(128, '#231f24', (ctx, w, h) => {
    // Charcoal chitin grain + crimson chevron markings
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(54, 46, 56, 0.36)' : 'rgba(18, 15, 20, 0.42)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 3.1) * w, hash2d(7.7, i) * h, 4 + hash2d(i, 11.3) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#992825';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.16);
    ctx.lineTo(w * 0.72, h * 0.38);
    ctx.lineTo(w * 0.5, h * 0.5);
    ctx.lineTo(w * 0.28, h * 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.54);
    ctx.lineTo(w * 0.68, h * 0.78);
    ctx.lineTo(w * 0.5, h * 0.68);
    ctx.lineTo(w * 0.32, h * 0.78);
    ctx.closePath();
    ctx.fill();
  });

  const beetleChitinColor = makeCreatureTile(128, '#464d3d', (ctx, w, h) => {
    for (let r = 0; r < 6; r++) {
      const y = (r / 6) * h;
      ctx.fillStyle = r % 2 === 0 ? 'rgba(84, 92, 68, 0.35)' : 'rgba(34, 39, 30, 0.4)';
      ctx.fillRect(0, y, w, h / 6 - 3);
      ctx.fillStyle = 'rgba(20, 22, 18, 0.65)';
      ctx.fillRect(0, y + h / 6 - 3, w, 3);
    }
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = 'rgba(130, 128, 92, 0.24)';
      ctx.fillRect(hash2d(i, 5.1) * w, hash2d(9.3, i) * h, 6, 3);
    }
  });

  const furColor = makeCreatureTile(128, '#4a3d46', (ctx, w, h) => {
    for (let i = 0; i < 220; i++) {
      const fx = hash2d(i * 1.7, 2.3) * w;
      const fy = hash2d(4.1, i * 2.9) * h;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(116, 98, 108, 0.32)' : 'rgba(38, 28, 36, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (hash2d(i, 8.1) - 0.5) * 4, fy + 7 + hash2d(3.3, i) * 6);
      ctx.stroke();
    }
  });

  const mossyStoneColor = makeCreatureTile(128, '#555859', (ctx, w, h) => {
    for (let i = 0; i < 65; i++) {
      const gx = hash2d(i * 2.1, 7.3) * w;
      const gy = hash2d(11.1, i * 3.3) * h;
      const gr = 5 + hash2d(i, 19.7) * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110, 114, 116, 0.32)' : 'rgba(46, 48, 50, 0.38)';
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp moss patches
    for (let m = 0; m < 18; m++) {
      const mx = hash2d(m * 4.3, 31.1) * w;
      const my = hash2d(27.7, m * 5.9) * h;
      const mr = 6 + hash2d(m, 3.7) * 12;
      ctx.fillStyle = m % 2 === 0 ? 'rgba(79, 126, 44, 0.72)' : 'rgba(104, 148, 52, 0.58)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const gargoyleStoneColor = makeCreatureTile(128, '#585d64', (ctx, w, h) => {
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(116, 124, 134, 0.28)' : 'rgba(44, 48, 54, 0.34)';
      ctx.fillRect(hash2d(i, 2.1) * w, hash2d(6.7, i) * h, 10 + hash2d(i, 9) * 12, 8);
    }
    ctx.strokeStyle = 'rgba(28, 30, 34, 0.55)';
    ctx.lineWidth = 1.5;
    for (let c = 0; c < 6; c++) {
      const sx = hash2d(c, 15.1) * w;
      const sy = hash2d(19.3, c) * h;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18, sy + 14);
      ctx.lineTo(sx + 28, sy + 9);
      ctx.stroke();
    }
  });

  const rustedIronColor = makeCreatureTile(128, '#56595e', (ctx, w, h) => {
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(118, 124, 130, 0.24)' : 'rgba(42, 44, 48, 0.34)';
      ctx.fillRect(hash2d(i, 4.1) * w, hash2d(8.2, i) * h, 16, 10);
    }
    // Warm rust streaks matching Sentinel (#15)
    for (let r = 0; r < 26; r++) {
      ctx.fillStyle = r % 2 === 0 ? 'rgba(146, 76, 38, 0.58)' : 'rgba(112, 52, 26, 0.5)';
      ctx.beginPath();
      ctx.arc(hash2d(r * 3.1, 17.7) * w, hash2d(23.1, r * 2.3) * h, 4 + hash2d(r, 9.1) * 10, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const stitchedFleshColor = makeCreatureTile(128, '#8d757e', (ctx, w, h) => {
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(164, 136, 144, 0.28)' : 'rgba(102, 74, 86, 0.34)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 3.7) * w, hash2d(7.1, i) * h, 6 + hash2d(i, 12.1) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dark suture scar cross-marks
    ctx.strokeStyle = 'rgba(72, 24, 28, 0.72)';
    ctx.lineWidth = 2;
    for (const [sx, sy, ex, ey] of [
      [18, 28, 72, 42],
      [48, 76, 108, 92],
      [22, 92, 62, 114],
    ]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      for (let t = 0.15; t <= 0.85; t += 0.22) {
        const px = sx + (ex - sx) * t;
        const py = sy + (ey - sy) * t;
        ctx.beginPath();
        ctx.moveTo(px - 3, py + 5);
        ctx.lineTo(px + 3, py - 5);
        ctx.stroke();
      }
    }
  });

  const mushroomCapColor = makeCreatureTile(128, '#7e2c2e', (ctx, w, h) => {
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(150, 56, 54, 0.32)' : 'rgba(82, 22, 26, 0.38)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 2.3) * w, hash2d(5.7, i) * h, 6 + hash2d(i, 13.7) * 12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Cream-beige toadstool spots
    const spots: [number, number, number][] = [
      [24, 26, 11],
      [76, 22, 9],
      [108, 44, 8],
      [48, 62, 13],
      [94, 82, 11],
      [20, 96, 10],
      [62, 110, 9],
    ];
    for (const [sx, sy, sr] of spots) {
      ctx.fillStyle = '#cfbfa2';
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.78, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const mushroomStalkColor = makeCreatureTile(128, '#a69a86', (ctx, w, h) => {
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(196, 184, 162, 0.28)' : 'rgba(120, 108, 92, 0.3)';
      ctx.fillRect(hash2d(i, 5.1) * w, hash2d(1.7, i) * h, 7, 18);
    }
    // Hanging swamp moss drips from upper collar
    for (let d = 0; d < 10; d++) {
      const dx = (d / 10) * w + 4;
      const dh = 24 + hash2d(d, 21.3) * 44;
      ctx.fillStyle = d % 2 === 0 ? 'rgba(98, 126, 48, 0.78)' : 'rgba(72, 98, 36, 0.75)';
      ctx.fillRect(dx, 0, 7 + hash2d(d, 4.9) * 5, dh);
    }
  });

  const toadSkinColor = makeCreatureTile(128, '#66723f', (ctx, w, h) => {
    for (let i = 0; i < 60; i++) {
      const tx = hash2d(i * 2.3, 4.7) * w;
      const ty = hash2d(9.1, i * 1.9) * h;
      const tr = 4 + hash2d(i, 15.3) * 11;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(156, 146, 84, 0.45)' : 'rgba(62, 74, 34, 0.45)';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let wIdx = 0; wIdx < 16; wIdx++) {
      ctx.fillStyle = 'rgba(42, 48, 24, 0.5)';
      ctx.beginPath();
      ctx.arc(hash2d(wIdx, 33) * w, hash2d(21, wIdx) * h, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const barkColor = makeCreatureTile(128, '#5a432d', (ctx, w, h) => {
    for (let i = 0; i < 42; i++) {
      const bx = hash2d(i, 6.7) * w;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(114, 86, 54, 0.42)' : 'rgba(44, 31, 20, 0.48)';
      ctx.fillRect(bx, 0, 3 + hash2d(i, 14.3) * 6, h);
    }
    for (let m = 0; m < 10; m++) {
      ctx.fillStyle = 'rgba(92, 122, 46, 0.62)';
      ctx.beginPath();
      ctx.arc(hash2d(m, 31) * w, hash2d(19, m) * h, 6 + hash2d(m, 8) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const cultistRobeColor = makeCreatureTile(128, '#582936', (ctx, w, h) => {
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(128, 44, 58, 0.34)' : 'rgba(54, 32, 54, 0.4)';
      ctx.fillRect(hash2d(i, 1.9) * w, hash2d(8.7, i) * h, 14, 18);
    }
    // Subtle gold occult trim along edge
    ctx.fillStyle = 'rgba(182, 138, 66, 0.55)';
    ctx.fillRect(0, h - 8, w, 5);
    ctx.fillRect(w * 0.47, 0, 6, h);
  });

  const goblinSkinColor = makeCreatureTile(128, '#727c4d', (ctx, w, h) => {
    for (let i = 0; i < 54; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(142, 152, 92, 0.3)' : 'rgba(72, 78, 44, 0.35)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 7.3) * w, hash2d(3.9, i) * h, 6 + hash2d(i, 17) * 11, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const koboldScaleColor = makeCreatureTile(128, '#984e38', (ctx, w, h) => {
    const step = 16;
    for (let r = 0; r < h / step + 1; r++) {
      for (let c = 0; c < w / step + 1; c++) {
        const sx = c * step + (r % 2 === 0 ? 0 : step * 0.5);
        const sy = r * step;
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(182, 98, 66, 0.5)' : 'rgba(116, 54, 38, 0.5)';
        ctx.beginPath();
        ctx.arc(sx, sy, step * 0.52, 0, Math.PI);
        ctx.fill();
      }
    }
  });

  const tongueFleshColor = makeCreatureTile(128, '#964f5b', (ctx, w, h) => {
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 102, 114, 0.35)' : 'rgba(104, 48, 58, 0.35)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 12.1) * w, hash2d(4.3, i) * h, 5 + hash2d(i, 2.7) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Calibrate creature textures asynchronously from each creature's painted render on the 5 uploaded turnaround sheets
  const extractSheetRowPalettes = (
    src: string,
    targets: {
      row: number;
      tex: THREE.CanvasTexture;
      targetLum: number;
      filter: (r: number, g: number, b: number) => boolean;
      preservePattern?: boolean;
    }[]
  ) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sw = 384;
      const sh = 512;
      const scan = document.createElement('canvas');
      scan.width = sw;
      scan.height = sh;
      const sctx2 = scan.getContext('2d');
      if (!sctx2) return;
      sctx2.drawImage(img, 0, 0, sw, sh);
      const px = sctx2.getImageData(0, 0, sw, sh).data;

      // Sample sheet studio background color from top-right corner
      const bgIdx = (4 * sw + (sw - 6)) * 4;
      const bgR = px[bgIdx];
      const bgG = px[bgIdx + 1];
      const bgB = px[bgIdx + 2];

      const rowH = Math.floor(sh / 4);
      const xStart = Math.floor(sw * 0.67);
      const xEnd = Math.floor(sw * 0.98);

      for (const t of targets) {
        const yStart = t.row * rowH + 6;
        const yEnd = (t.row + 1) * rowH - 6;
        const samples: [number, number, number][] = [];

        for (let y = yStart; y < yEnd; y++) {
          for (let x = xStart; x < xEnd; x++) {
            const idx = (y * sw + x) * 4;
            const r = px[idx];
            const g = px[idx + 1];
            const b = px[idx + 2];
            const distBg = Math.hypot(r - bgR, g - bgG, b - bgB);
            if (distBg < 24) continue;
            if (t.filter(r, g, b)) {
              samples.push([r, g, b]);
            }
          }
        }

        if (samples.length < 18) continue;
        let avgR = 0;
        let avgG = 0;
        let avgB = 0;
        for (const [r, g, b] of samples) {
          avgR += r;
          avgG += g;
          avgB += b;
        }
        avgR /= samples.length;
        avgG /= samples.length;
        avgB /= samples.length;
        const avgLum = (0.299 * avgR + 0.587 * avgG + 0.114 * avgB) / 255;
        const lumMul = THREE.MathUtils.clamp(t.targetLum / Math.max(0.14, avgLum), 0.88, 1.48);

        const canvas = t.tex.image as HTMLCanvasElement;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        const cw = canvas.width;
        const ch = canvas.height;

        if (t.preservePattern) {
          // Subtle color-tone glaze preserving bespoke patterns (spots, chevrons, drips, stitches)
          const mr = Math.min(242, Math.round(avgR * lumMul));
          const mg = Math.min(242, Math.round(avgG * lumMul));
          const mb = Math.min(242, Math.round(avgB * lumMul));
          ctx.fillStyle = `rgba(${mr}, ${mg}, ${mb}, 0.28)`;
          ctx.fillRect(0, 0, cw, ch);
        } else {
          const mid = samples[Math.floor(samples.length * 0.5)];
          ctx.fillStyle = `rgb(${Math.min(238, Math.round(mid[0] * lumMul))}, ${Math.min(
            238,
            Math.round(mid[1] * lumMul)
          )}, ${Math.min(238, Math.round(mid[2] * lumMul))})`;
          ctx.fillRect(0, 0, cw, ch);
          for (let i = 0; i < 95; i++) {
            const [sr, sg, sb] = samples[Math.floor(hash2d(i * 3.1, t.row + 7) * samples.length)];
            ctx.fillStyle = `rgba(${Math.min(242, Math.round(sr * lumMul))}, ${Math.min(
              242,
              Math.round(sg * lumMul)
            )}, ${Math.min(242, Math.round(sb * lumMul))}, 0.55)`;
            ctx.beginPath();
            ctx.arc(
              hash2d(i * 5.3, t.row + 1) * cw,
              hash2d(t.row + 3, i * 2.7) * ch,
              4 + hash2d(i, 13.7) * 12,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
        t.tex.needsUpdate = true;
      }
    };
    img.src = src;
  };

  // Sheet 1 (17 mushroom, 18 toad, 19 leshy, 20 cultist)
  extractSheetRowPalettes('./assets/aistudio/add81a23-b19a-40a3-a2b6-53546801e19d_a495aa8c.jpg', [
    {
      row: 0,
      tex: mushroomCapColor,
      targetLum: 0.34,
      filter: (r, g, b) => r > g + 22 && r > b + 20,
      preservePattern: true,
    },
    {
      row: 0,
      tex: mushroomStalkColor,
      targetLum: 0.55,
      filter: (r, g, b) => r > 125 && g > 115 && Math.abs(r - g) < 28,
      preservePattern: true,
    },
    {
      row: 1,
      tex: toadSkinColor,
      targetLum: 0.4,
      filter: (r, g, b) => g >= b + 12 && r < 165,
      preservePattern: true,
    },
    {
      row: 2,
      tex: barkColor,
      targetLum: 0.34,
      filter: (r, g, b) => r >= b + 12 && r < 145,
      preservePattern: true,
    },
    {
      row: 3,
      tex: cultistRobeColor,
      targetLum: 0.32,
      filter: (r, g, b) => r > g + 14 && b < 130,
      preservePattern: true,
    },
  ]);

  // Sheet 2 (13 golem, 14 gargoyle, 15 sentinel, 16 mimic)
  extractSheetRowPalettes('./assets/aistudio/8a6b7616-20d2-4df7-90de-885749282847_ef388f3d.jpg', [
    {
      row: 0,
      tex: mossyStoneColor,
      targetLum: 0.38,
      filter: (r, g, b) => g > b + 12 || Math.max(r, g, b) - Math.min(r, g, b) < 18,
      preservePattern: true,
    },
    {
      row: 1,
      tex: gargoyleStoneColor,
      targetLum: 0.42,
      filter: (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) < 22 && r >= 55 && r <= 155,
    },
    {
      row: 2,
      tex: rustedIronColor,
      targetLum: 0.38,
      filter: (r, g, b) => (r > b + 16 && r < 160) || Math.max(r, g, b) - Math.min(r, g, b) < 16,
      preservePattern: true,
    },
    {
      row: 3,
      tex: tongueFleshColor,
      targetLum: 0.45,
      filter: (r, g, b) => r > g + 22 && r > b + 14 && r > 110,
    },
  ]);

  // Sheet 3 (05 goblin, 06 ratman, 07 kobold, 08 ogre)
  extractSheetRowPalettes('./assets/aistudio/4dda7bbd-7301-4307-bfe3-3f96ed051d94_1263325a.jpg', [
    {
      row: 0,
      tex: goblinSkinColor,
      targetLum: 0.44,
      filter: (r, g, b) => g >= b + 14 && g >= r - 8 && g > 85,
    },
    {
      row: 2,
      tex: koboldScaleColor,
      targetLum: 0.42,
      filter: (r, g, b) => r > g + 20 && r > b + 28 && r > 115,
      preservePattern: true,
    },
  ]);

  // Sheet 4 (09 spider, 10 beetle, 11 bat, 12 wolf)
  extractSheetRowPalettes('./assets/aistudio/33dd6dd0-4be3-4b2c-a22a-8957e9a7fd57_c1d26657.jpg', [
    {
      row: 0,
      tex: spiderCapColor,
      targetLum: 0.28,
      filter: (r, g, b) => r < 95 && g < 85 && b < 95,
      preservePattern: true,
    },
    {
      row: 1,
      tex: beetleChitinColor,
      targetLum: 0.36,
      filter: (r, g, b) => g >= b + 8 && r < 120 && g < 125,
      preservePattern: true,
    },
    {
      row: 2,
      tex: furColor,
      targetLum: 0.36,
      filter: (r, g, b) => r >= 52 && r <= 125 && Math.abs(r - b) < 24,
    },
  ]);

  // Sheet 5 (01 skeleton, 02 knight, 03 wraith, 04 flesh brute)
  extractSheetRowPalettes('./assets/aistudio/3f84c3c1-6ad1-41ab-9cc0-4448fee853f5_27afa11b.jpg', [
    {
      row: 3,
      tex: stitchedFleshColor,
      targetLum: 0.48,
      filter: (r, g, b) => r >= 100 && b >= 95 && r >= g + 4 && b >= g + 2,
      preservePattern: true,
    },
  ]);

  // 10. Per-Floor Seamless Stone Wall & Floor Themes (extracted from 2x5 uploaded sheets)
  // Bijective material-matched pairs [wallCellIdx, floorCellIdx] for floors 1..10
  const FLOOR_THEME_PAIRS: readonly [number, number][] = [
    [0, 0], // 01: Grey chiseled ashlar + worn square stone tiles
    [1, 9], // 02: Brown stacked slate + warm brown interlocking blocks
    [2, 2], // 03: Charcoal basalt rubble + dark medieval cobbles
    [3, 8], // 04: Mossy green-grey stone + mossy square pavers
    [4, 7], // 05: Warm golden sandstone ashlar + sandstone pavers
    [5, 1], // 06: Blue-grey speckled granite + dark slate slabs
    [6, 4], // 07: Cool grey slate + herringbone stone pavers
    [7, 3], // 08: Pale porous limestone + fractured flagstones
    [8, 5], // 09: Red volcanic tuff + plum/porphyry polygonal stone
    [9, 6], // 10: Rounded river cobble + dark charcoal setts
  ];

  interface BakedSurfaceSet {
    colorCanvas: HTMLCanvasElement;
    bumpCanvas: HTMLCanvasElement;
    roughCanvas?: HTMLCanvasElement;
  }

  const wallCache = new Map<number, BakedSurfaceSet>();
  const floorCache = new Map<number, BakedSurfaceSet>();
  let activeFloorTheme = 1;

  const wallSheetImg = new Image();
  wallSheetImg.crossOrigin = 'anonymous';
  const floorSheetImg = new Image();
  floorSheetImg.crossOrigin = 'anonymous';
  let wallSheetReady = false;
  let floorSheetReady = false;

  const smoothstep = (edge0: number, edge1: number, x: number): number => {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  };

  const bakeSeamlessCell = (
    sheet: HTMLImageElement,
    cellIdx: number,
    isFloor: boolean
  ): BakedSurfaceSet => {
    const tileSize = 512;
    const cols = 5;
    const rows = 2;
    const col = cellIdx % cols;
    const row = Math.floor(cellIdx / cols) % rows;

    const cellW = sheet.naturalWidth / cols;
    const cellH = sheet.naturalHeight / rows;
    const insetX = Math.max(4, Math.floor(cellW * 0.018));
    const insetY = Math.max(4, Math.floor(cellH * 0.018));

    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = tileSize;
    srcCanvas.height = tileSize;
    const sctx = srcCanvas.getContext('2d')!;
    sctx.drawImage(
      sheet,
      col * cellW + insetX,
      row * cellH + insetY,
      cellW - insetX * 2,
      cellH - insetY * 2,
      0,
      0,
      tileSize,
      tileSize
    );

    const raw = sctx.getImageData(0, 0, tileSize, tileSize).data;
    const passX = new Uint8ClampedArray(raw.length);
    const half = tileSize >> 1;

    // Pass 1: Horizontal seamless periodic blend across x=0/W boundary
    for (let y = 0; y < tileSize; y++) {
      const yOff = y * tileSize;
      for (let x = 0; x < tileSize; x++) {
        const i = (yOff + x) * 4;
        const sx = (x + half) % tileSize;
        const j = (yOff + sx) * 4;

        const d = Math.abs(x / (tileSize - 1) - 0.5) * 2;
        const jitter = (hash2d(x * 0.08, y * 0.08) - 0.5) * 0.08;
        const wShift = smoothstep(0.62, 0.9, d + jitter);
        const wSrc = 1 - wShift;

        passX[i] = Math.round(raw[i] * wSrc + raw[j] * wShift);
        passX[i + 1] = Math.round(raw[i + 1] * wSrc + raw[j + 1] * wShift);
        passX[i + 2] = Math.round(raw[i + 2] * wSrc + raw[j + 2] * wShift);
        passX[i + 3] = 255;
      }
    }

    // Pass 2: Vertical seamless periodic blend across y=0/H boundary
    const finalRgba = new Uint8ClampedArray(raw.length);
    let lumSum = 0;
    let lumMin = 1;
    let lumMax = 0;
    const lums = new Float32Array(tileSize * tileSize);

    for (let y = 0; y < tileSize; y++) {
      const sy = (y + half) % tileSize;
      for (let x = 0; x < tileSize; x++) {
        const p = y * tileSize + x;
        const i = p * 4;
        const j = (sy * tileSize + x) * 4;

        const d = Math.abs(y / (tileSize - 1) - 0.5) * 2;
        const jitter = (hash2d(y * 0.08 + 17.3, x * 0.08 + 5.1) - 0.5) * 0.08;
        const wShift = smoothstep(0.62, 0.9, d + jitter);
        const wSrc = 1 - wShift;

        const r = Math.round(passX[i] * wSrc + passX[j] * wShift);
        const g = Math.round(passX[i + 1] * wSrc + passX[j + 1] * wShift);
        const b = Math.round(passX[i + 2] * wSrc + passX[j + 2] * wShift);

        finalRgba[i] = r;
        finalRgba[i + 1] = g;
        finalRgba[i + 2] = b;
        finalRgba[i + 3] = 255;

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        lums[p] = lum;
        lumSum += lum;
        if (lum < lumMin) lumMin = lum;
        if (lum > lumMax) lumMax = lum;
      }
    }

    const avgLum = lumSum / (tileSize * tileSize);
    const minTarget = isFloor ? 0.24 : 0.28;
    const maxTarget = isFloor ? 0.36 : 0.44;
    const desiredLum = THREE.MathUtils.clamp(avgLum, minTarget, maxTarget);
    const lumScale = THREE.MathUtils.clamp(desiredLum / Math.max(0.08, avgLum), 0.65, 1.48);

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = tileSize;
    colorCanvas.height = tileSize;
    const cctx = colorCanvas.getContext('2d')!;
    const colorImg = cctx.createImageData(tileSize, tileSize);

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = tileSize;
    bumpCanvas.height = tileSize;
    const bctx = bumpCanvas.getContext('2d')!;
    const bumpImg = bctx.createImageData(tileSize, tileSize);

    let roughCanvas: HTMLCanvasElement | undefined;
    let rctx2: CanvasRenderingContext2D | undefined;
    let roughImg: ImageData | undefined;
    if (isFloor) {
      roughCanvas = document.createElement('canvas');
      roughCanvas.width = tileSize;
      roughCanvas.height = tileSize;
      rctx2 = roughCanvas.getContext('2d')!;
      roughImg = rctx2.createImageData(tileSize, tileSize);
    }

    const lumSpan = Math.max(0.14, lumMax - lumMin);
    for (let p = 0; p < tileSize * tileSize; p++) {
      const i = p * 4;
      colorImg.data[i] = Math.min(255, Math.round(finalRgba[i] * lumScale));
      colorImg.data[i + 1] = Math.min(255, Math.round(finalRgba[i + 1] * lumScale));
      colorImg.data[i + 2] = Math.min(255, Math.round(finalRgba[i + 2] * lumScale));
      colorImg.data[i + 3] = 255;

      // Normalized relative height for crisp bump & roughness maps
      const normH = THREE.MathUtils.clamp((lums[p] - lumMin) / lumSpan, 0, 1);
      const bumpVal = Math.round(28 + Math.pow(normH, 0.85) * 212);
      bumpImg.data[i] = bumpVal;
      bumpImg.data[i + 1] = bumpVal;
      bumpImg.data[i + 2] = bumpVal;
      bumpImg.data[i + 3] = 255;

      if (roughImg) {
        // Recessed mortar joints = rough (240), raised stone crowns = smoother (135)
        const roughVal = Math.round(240 - normH * 105);
        roughImg.data[i] = roughVal;
        roughImg.data[i + 1] = roughVal;
        roughImg.data[i + 2] = roughVal;
        roughImg.data[i + 3] = 255;
      }
    }

    cctx.putImageData(colorImg, 0, 0);
    bctx.putImageData(bumpImg, 0, 0);
    if (rctx2 && roughImg) {
      rctx2.putImageData(roughImg, 0, 0);
    }

    return { colorCanvas, bumpCanvas, roughCanvas };
  };

  const applyFloorTheme = (floorNum: number): void => {
    activeFloorTheme = floorNum;
    const themeIdx = ((floorNum - 1) % FLOOR_THEME_PAIRS.length + FLOOR_THEME_PAIRS.length) % FLOOR_THEME_PAIRS.length;
    const [wallCellIdx, floorCellIdx] = FLOOR_THEME_PAIRS[themeIdx];

    if (wallSheetReady) {
      let bakedWall = wallCache.get(wallCellIdx);
      if (!bakedWall) {
        bakedWall = bakeSeamlessCell(wallSheetImg, wallCellIdx, false);
        wallCache.set(wallCellIdx, bakedWall);
      }
      wctx.clearRect(0, 0, 512, 512);
      wctx.drawImage(bakedWall.colorCanvas, 0, 0);
      wbctx.clearRect(0, 0, 512, 512);
      wbctx.drawImage(bakedWall.bumpCanvas, 0, 0);
      wallColor.needsUpdate = true;
      wallBump.needsUpdate = true;
    }

    if (floorSheetReady) {
      let bakedFloor = floorCache.get(floorCellIdx);
      if (!bakedFloor) {
        bakedFloor = bakeSeamlessCell(floorSheetImg, floorCellIdx, true);
        floorCache.set(floorCellIdx, bakedFloor);
      }
      fctx.clearRect(0, 0, size, size);
      fctx.drawImage(bakedFloor.colorCanvas, 0, 0);
      fbctx.clearRect(0, 0, size, size);
      fbctx.drawImage(bakedFloor.bumpCanvas, 0, 0);
      if (bakedFloor.roughCanvas) {
        rctx.clearRect(0, 0, size, size);
        rctx.drawImage(bakedFloor.roughCanvas, 0, 0);
        floorRoughness.needsUpdate = true;
      }
      floorColor.needsUpdate = true;
      floorBump.needsUpdate = true;
    }
  };

  wallSheetImg.onload = () => {
    wallSheetReady = true;
    applyFloorTheme(activeFloorTheme);
  };
  floorSheetImg.onload = () => {
    floorSheetReady = true;
    applyFloorTheme(activeFloorTheme);
  };
  wallSheetImg.src = './assets/aistudio/0550f29f-37dc-4ed1-89ab-958bd73647ca_b1c5abcb.jpg';
  floorSheetImg.src = './assets/aistudio/6c0f5f32-1dde-4f7c-bda5-1d71e31b4da7_380e4e99.jpg';

  // 8b. 15 Corner Aging RGBA Textures (5 cobwebs, 5 moss/ivy/ferns, 5 overgrowth/flora) extracted from uploaded strips
  const buildFallbackCornerRGBA = (
    kind: 'web' | 'moss' | 'flora',
    variantIdx: number
  ): THREE.CanvasTexture => {
    const s = 128;
    const can = document.createElement('canvas');
    can.width = s;
    can.height = s;
    const ctx = can.getContext('2d')!;
    ctx.clearRect(0, 0, s, s);
    if (kind === 'web') {
      ctx.strokeStyle = 'rgba(218, 215, 224, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 5) * (Math.PI * 0.48);
        ctx.beginPath();
        ctx.moveTo(2, 2);
        ctx.lineTo(2 + Math.cos(a) * 114, 2 + Math.sin(a) * 114);
        ctx.stroke();
      }
      for (const r of [28, 52, 78, 104]) {
        ctx.beginPath();
        ctx.arc(2, 2, r, 0, Math.PI * 0.48);
        ctx.stroke();
      }
    } else {
      const palette =
        kind === 'moss'
          ? ['#4f6f2d', '#3e6b32', '#5b7a35', '#928836', '#456a2c']
          : ['#366e66', '#91522b', '#4e7c34', '#58723a', '#aab3aa'];
      ctx.fillStyle = palette[variantIdx % palette.length];
      for (let k = 0; k < 28; k++) {
        const t = k / 28;
        const alongX = k % 2 === 0;
        const cx = alongX ? 12 + t * 98 : 10 + hash2d(k, variantIdx) * 26;
        const cy = alongX ? 10 + hash2d(variantIdx, k) * 26 : 12 + t * 98;
        const rad = 8 + (1 - t) * 12;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(can);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  };

  const cornerWebTextures: THREE.CanvasTexture[] = Array.from({ length: 5 }, (_, i) =>
    buildFallbackCornerRGBA('web', i)
  );
  const cornerMossTextures: THREE.CanvasTexture[] = Array.from({ length: 5 }, (_, i) =>
    buildFallbackCornerRGBA('moss', i)
  );
  const cornerFloraTextures: THREE.CanvasTexture[] = Array.from({ length: 5 }, (_, i) =>
    buildFallbackCornerRGBA('flora', i)
  );

  const extractCornerStrip = (
    src: string,
    targetList: THREE.CanvasTexture[],
    isWeb: boolean
  ) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (!iw || !ih) return;
      const cols = 5;
      const cellW = Math.floor(iw / cols);
      const srcCan = document.createElement('canvas');
      srcCan.width = cellW;
      srcCan.height = ih;
      const srcCtx = srcCan.getContext('2d');
      if (!srcCtx) return;

      const outSize = 256;
      for (let c = 0; c < cols; c++) {
        srcCtx.clearRect(0, 0, cellW, ih);
        srcCtx.drawImage(img, c * cellW, 0, cellW, ih, 0, 0, cellW, ih);
        const raw = srcCtx.getImageData(0, 0, cellW, ih).data;

        // Find tight non-black content bounds so the top-left corner sits flush at UV (0, 1)
        let minX = cellW;
        let minY = ih;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < ih; y++) {
          for (let x = 0; x < cellW; x++) {
            const idx = (y * cellW + x) * 4;
            const vMax = Math.max(raw[idx], raw[idx + 1], raw[idx + 2]);
            if (vMax > 18) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }
        if (maxX <= minX || maxY <= minY) continue;

        const pad = 2;
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(cellW - sx, maxX - sx + pad + 1);
        const sh = Math.min(ih - sy, maxY - sy + pad + 1);

        const tex = targetList[c];
        const outCan = tex.image as HTMLCanvasElement;
        outCan.width = outSize;
        outCan.height = outSize;
        const octx = outCan.getContext('2d');
        if (!octx) continue;

        octx.clearRect(0, 0, outSize, outSize);
        // Fit tightly while anchoring top-left at (0, 0)
        const aspectScale = Math.min(outSize / sw, outSize / sh);
        const dw = Math.max(1, Math.round(sw * aspectScale));
        const dh = Math.max(1, Math.round(sh * aspectScale));
        octx.drawImage(srcCan, sx, sy, sw, sh, 0, 0, dw, dh);

        const outImg = octx.getImageData(0, 0, outSize, outSize);
        const px = outImg.data;
        const loCut = isWeb ? 10 : 14;
        const hiCut = isWeb ? 78 : 54;
        for (let p = 0; p < outSize * outSize; p++) {
          const i = p * 4;
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const vMax = Math.max(r, g, b);
          if (vMax <= loCut) {
            px[i] = 0;
            px[i + 1] = 0;
            px[i + 2] = 0;
            px[i + 3] = 0;
            continue;
          }
          const t = Math.max(0, Math.min(1, (vMax - loCut) / (hiCut - loCut)));
          const alpha = t * t * (3 - 2 * t);
          // Recover true pigment from black-matte background without dark halos
          const gain = (isWeb ? 1.15 : 1.18) / Math.max(0.24, alpha);
          px[i] = Math.min(255, Math.round(r * gain));
          px[i + 1] = Math.min(255, Math.round(g * gain));
          px[i + 2] = Math.min(255, Math.round(b * gain));
          px[i + 3] = Math.round(alpha * (isWeb ? 240 : 255));
        }
        octx.putImageData(outImg, 0, 0);
        tex.needsUpdate = true;
      }
    };
    img.src = src;
  };

  extractCornerStrip(
    './assets/aistudio/90e42dbe-dea4-4718-ab26-541b456ba1e5_ce59cef1.jpg',
    cornerWebTextures,
    true
  );
  extractCornerStrip(
    './assets/aistudio/c59344df-501b-4436-b026-e5f8b5747e6d_c67edfb8.jpg',
    cornerMossTextures,
    false
  );
  extractCornerStrip(
    './assets/aistudio/c296431f-a3f3-40aa-be7c-a18df33dbde8_2bce173e.jpg',
    cornerFloraTextures,
    false
  );

  const companionSurfaces=createCompanionSurfaces(maxAnisotropy);
  const shared = [
    ...Object.values(companionSurfaces),
    floorColor,
    floorRoughness,
    floorBump,
    wallColor,
    wallBump,
    woodColor,
    woodBump,
    clothColor,
    clothBump,
    metalColor,
    metalBump,
    boneColor,
    boneBump,
    contactShadow,
    runeCircle,
    particleGlow,
    shieldColor,
    shieldAlpha,
    cuirassTex.color,
    cuirassTex.alpha,
    pauldronTex.color,
    pauldronTex.alpha,
    helmTex.color,
    helmTex.alpha,
    bootTex.color,
    bootTex.alpha,
    cobwebColor,
    cobwebAlpha,
    ...cornerWebTextures,
    ...cornerMossTextures,
    ...cornerFloraTextures,
    warriorSteelColor,
    warriorSteelBump,
    warriorGoldColor,
    warriorOliveColor,
    warriorLeatherColor,
    spiderCapColor,
    beetleChitinColor,
    furColor,
    mossyStoneColor,
    gargoyleStoneColor,
    rustedIronColor,
    stitchedFleshColor,
    mushroomCapColor,
    mushroomStalkColor,
    toadSkinColor,
    barkColor,
    cultistRobeColor,
    goblinSkinColor,
    koboldScaleColor,
    tongueFleshColor,
  ];
  for (const t of shared) {
    t.userData.sharedDungeonTexture = true;
  }

  return {
    floorColor,
    floorRoughness,
    floorBump,
    wallColor,
    wallBump,
    woodColor,
    woodBump,
    clothColor,
    clothBump,
    metalColor,
    metalBump,
    boneColor,
    boneBump,
    contactShadow,
    runeCircle,
    particleGlow,
    shieldColor,
    shieldAlpha,
    cuirassColor: cuirassTex.color,
    cuirassAlpha: cuirassTex.alpha,
    pauldronColor: pauldronTex.color,
    pauldronAlpha: pauldronTex.alpha,
    helmColor: helmTex.color,
    helmAlpha: helmTex.alpha,
    bootColor: bootTex.color,
    bootAlpha: bootTex.alpha,
    cobwebColor,
    cobwebAlpha,
    cornerWebTextures,
    cornerMossTextures,
    cornerFloraTextures,
    warriorSteelColor,
    warriorSteelBump,
    warriorGoldColor,
    warriorOliveColor,
    warriorLeatherColor,
    spiderCapColor,
    beetleChitinColor,
    furColor,
    companionSurfaces,
    mossyStoneColor,
    gargoyleStoneColor,
    rustedIronColor,
    stitchedFleshColor,
    mushroomCapColor,
    mushroomStalkColor,
    toadSkinColor,
    barkColor,
    cultistRobeColor,
    goblinSkinColor,
    koboldScaleColor,
    tongueFleshColor,
    applyFloorTheme,
    dispose: () => {
      wallCache.clear();
      floorCache.clear();
      for (const t of shared) {
        t.dispose();
      }
    },
  };
}
