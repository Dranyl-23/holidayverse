import * as THREE from 'three';
import type { ResourceTracker } from '@/world/core/ResourceTracker';

export interface ProceduralTexturePack {
  readonly snowMap: THREE.CanvasTexture | null;
  readonly snowBump: THREE.CanvasTexture | null;
  readonly snowRoughness: THREE.CanvasTexture | null;
  readonly cobbleMap: THREE.CanvasTexture | null;
  readonly cobbleBump: THREE.CanvasTexture | null;
  readonly cobbleRoughness: THREE.CanvasTexture | null;
  readonly stoneWallMap: THREE.CanvasTexture | null;
  readonly stoneWallBump: THREE.CanvasTexture | null;
  readonly roofSlateMap: THREE.CanvasTexture | null;
  readonly roofSlateBump: THREE.CanvasTexture | null;
  readonly woodMap: THREE.CanvasTexture | null;
  readonly woodBump: THREE.CanvasTexture | null;
  readonly pineMap: THREE.CanvasTexture | null;
  readonly pineBump: THREE.CanvasTexture | null;
  readonly windowGlowMap: THREE.CanvasTexture | null;
  readonly hearthWindowMap: THREE.CanvasTexture | null;
  readonly observatoryPlaqueMap: THREE.CanvasTexture | null;
  readonly glowSpriteMap: THREE.CanvasTexture | null;
  readonly lightPoolMap: THREE.CanvasTexture | null;
}

export interface LetterHouseTexturePack {
  readonly oakFloorMap: THREE.CanvasTexture | null;
  readonly oakFloorBump: THREE.CanvasTexture | null;
  readonly oakFloorRoughness: THREE.CanvasTexture | null;
  readonly studyWallMap: THREE.CanvasTexture | null;
  readonly studyWallBump: THREE.CanvasTexture | null;
  readonly studyRugMap: THREE.CanvasTexture | null;
  readonly studyRugBump: THREE.CanvasTexture | null;
  readonly leatherBlotterMap: THREE.CanvasTexture | null;
  readonly winterWindowMap: THREE.CanvasTexture | null;
  readonly framedPaintingMap: THREE.CanvasTexture | null;
  readonly woodMap: THREE.CanvasTexture | null;
  readonly woodBump: THREE.CanvasTexture | null;
  readonly glowSpriteMap: THREE.CanvasTexture | null;
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  tracker: ResourceTracker,
  options: {
    repeatX?: number;
    repeatY?: number;
    srgb?: boolean;
    clamp?: boolean;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tracker.trackTexture(tex);
}

/** Deterministic pseudo-random [0, 1) */
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createSnowMaps(tracker: ResourceTracker): {
  snowMap: THREE.CanvasTexture | null;
  snowBump: THREE.CanvasTexture | null;
  snowRoughness: THREE.CanvasTexture | null;
} {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) {
    return { snowMap: null, snowBump: null, snowRoughness: null };
  }

  const aImg = albedo.ctx.createImageData(size, size);
  const bImg = bump.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * Math.PI * 2;
      // Seamless wind-rippled snowdrifts
      const wave1 = Math.sin(nx * 2 + Math.cos(ny) * 0.8) * 0.5 + 0.5;
      const wave2 = Math.cos(ny * 3 - Math.sin(nx * 2) * 0.6) * 0.5 + 0.5;
      const grain = hash2(x, y);
      const heightVal = wave1 * 0.45 + wave2 * 0.35 + grain * 0.2;

      // Subtle cool alpine shadow tint in drift troughs, warm crisp snow on crests
      const r = Math.round(226 + heightVal * 26);
      const g = Math.round(231 + heightVal * 22);
      const b = Math.round(233 + heightVal * 19);

      const idx = (y * size + x) * 4;
      aImg.data[idx] = r;
      aImg.data[idx + 1] = g;
      aImg.data[idx + 2] = b;
      aImg.data[idx + 3] = 255;

      const bVal = Math.round(heightVal * 255);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      // Fine crystalline ice sparkles (low roughness specks catching moonlight/lanterns)
      const isSparkle = grain > 0.968;
      const rVal = isSparkle ? 38 : Math.round(195 + (1 - heightVal) * 45);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  albedo.ctx.putImageData(aImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);

  return {
    snowMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 16, repeatY: 16, srgb: true }),
    snowBump: finalizeTexture(bump.canvas, tracker, { repeatX: 16, repeatY: 16 }),
    snowRoughness: finalizeTexture(rough.canvas, tracker, { repeatX: 16, repeatY: 16 }),
  };
}

function createCobbleMaps(tracker: ResourceTracker): {
  cobbleMap: THREE.CanvasTexture | null;
  cobbleBump: THREE.CanvasTexture | null;
  cobbleRoughness: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) {
    return { cobbleMap: null, cobbleBump: null, cobbleRoughness: null };
  }

  // Frosted mortar grout background (matte snow-dusted seams)
  albedo.ctx.fillStyle = '#a49d92';
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#1e1e1e';
  bump.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#ededed';
  rough.ctx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 8;
  const rowH = size / rows;
  const colW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const seed = hash2(col + 17, row + 31);
      const seed2 = hash2(col * 3 + 7, row * 5 + 11);
      const px = col * colW + offset + 4;
      const py = row * rowH + 4;
      const w = colW - 8;
      const h = rowH - 8;
      const rad = 10;

      // Natural warm European limestone / porphyry granite variation
      const base = 170 + Math.round((seed - 0.5) * 48);
      const warm = Math.round((seed2 - 0.3) * 20);
      const cr = Math.min(238, Math.max(118, base + warm + 11));
      const cg = Math.min(232, Math.max(114, base + warm + 4));
      const cb = Math.min(224, Math.max(110, base - 4));

      const drawStone = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient) => {
        ctx.beginPath();
        ctx.roundRect(px, py, w, h, rad);
        ctx.fillStyle = fill;
        ctx.fill();
      };

      const grad = albedo.ctx.createLinearGradient(px, py, px + w, py + h);
      grad.addColorStop(0, `rgb(${Math.min(248, cr + 18)}, ${Math.min(244, cg + 16)}, ${Math.min(238, cb + 14)})`);
      grad.addColorStop(1, `rgb(${Math.max(88, cr - 22)}, ${Math.max(86, cg - 21)}, ${Math.max(82, cb - 18)})`);
      drawStone(albedo.ctx, grad);

      // Subtle mineral fleck & weathered edge highlight
      for (let m = 0; m < 6; m++) {
        const mx = px + 6 + hash2(col * 11 + m, row * 19) * (w - 12);
        const my = py + 6 + hash2(col * 7, row * 13 + m) * (h - 12);
        albedo.ctx.fillStyle = m % 2 === 0 ? 'rgba(255,250,242,0.18)' : 'rgba(65,58,50,0.14)';
        albedo.ctx.fillRect(mx, my, 3, 2);
      }

      // Light frost dusting along top edge of select stones
      if (seed > 0.6) {
        albedo.ctx.fillStyle = 'rgba(244, 248, 250, 0.38)';
        albedo.ctx.beginPath();
        albedo.ctx.roundRect(px + 2, py + 2, w - 4, h * 0.32, rad * 0.7);
        albedo.ctx.fill();
      }

      const bGrad = bump.ctx.createRadialGradient(
        px + w * 0.45,
        py + h * 0.45,
        4,
        px + w * 0.5,
        py + h * 0.5,
        Math.max(w, h) * 0.65,
      );
      bGrad.addColorStop(0, '#f5f5f5');
      bGrad.addColorStop(0.75, '#bababa');
      bGrad.addColorStop(1, '#444444');
      drawStone(bump.ctx, bGrad);

      // Winter-damp polished stone centers catch subtle golden lantern & moonlight specular sheen
      const rTone = Math.round(108 + seed2 * 64);
      const rGrad = rough.ctx.createRadialGradient(
        px + w * 0.48,
        py + h * 0.48,
        3,
        px + w * 0.5,
        py + h * 0.5,
        Math.max(w, h) * 0.65,
      );
      rGrad.addColorStop(0, `rgb(${rTone}, ${rTone}, ${rTone})`);
      rGrad.addColorStop(0.78, `rgb(${Math.min(220, rTone + 48)}, ${Math.min(220, rTone + 48)}, ${Math.min(220, rTone + 48)})`);
      rGrad.addColorStop(1, '#dcdcdc');
      drawStone(rough.ctx, rGrad);
    }
  }

  return {
    cobbleMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 7, repeatY: 7, srgb: true }),
    cobbleBump: finalizeTexture(bump.canvas, tracker, { repeatX: 7, repeatY: 7 }),
    cobbleRoughness: finalizeTexture(rough.canvas, tracker, { repeatX: 7, repeatY: 7 }),
  };
}

function createRoofSlateMaps(tracker: ResourceTracker): {
  roofSlateMap: THREE.CanvasTexture | null;
  roofSlateBump: THREE.CanvasTexture | null;
} {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { roofSlateMap: null, roofSlateBump: null };

  albedo.ctx.fillStyle = '#042416';
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#242424';
  bump.ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const s = hash2(col + 23, row + 7);
      const px = col * colW + offset + 2;
      const py = row * rowH + 2;
      const w = colW - 4;
      const h = rowH - 3;

      const r = 6 + Math.round(s * 14);
      const g = 46 + Math.round(s * 28);
      const b = 30 + Math.round(s * 18);

      const grad = albedo.ctx.createLinearGradient(px, py, px, py + h);
      grad.addColorStop(0, `rgb(${r}, ${g}, ${b})`);
      grad.addColorStop(0.84, `rgb(${Math.max(3, r - 4)}, ${Math.max(24, g - 16)}, ${Math.max(16, b - 10)})`);
      grad.addColorStop(1, 'rgba(232, 242, 240, 0.28)'); // delicate frost lip on shingle edge
      albedo.ctx.fillStyle = grad;
      albedo.ctx.beginPath();
      albedo.ctx.roundRect(px, py, w, h, [2, 2, 7, 7]);
      albedo.ctx.fill();

      const bGrad = bump.ctx.createLinearGradient(px, py, px, py + h);
      bGrad.addColorStop(0, '#6c6c6c');
      bGrad.addColorStop(0.85, '#dcdcdc');
      bGrad.addColorStop(1, '#262626');
      bump.ctx.fillStyle = bGrad;
      bump.ctx.beginPath();
      bump.ctx.roundRect(px, py, w, h, [2, 2, 7, 7]);
      bump.ctx.fill();
    }
  }

  return {
    roofSlateMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 4, repeatY: 3, srgb: true }),
    roofSlateBump: finalizeTexture(bump.canvas, tracker, { repeatX: 4, repeatY: 3 }),
  };
}

function createStoneWallMaps(tracker: ResourceTracker): {
  stoneWallMap: THREE.CanvasTexture | null;
  stoneWallBump: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { stoneWallMap: null, stoneWallBump: null };

  albedo.ctx.fillStyle = '#c8c0b3';
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#383838';
  bump.ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const s = hash2(col + 5, row + 19);
      const px = col * colW + offset + 3;
      const py = row * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;

      const luma = 224 + Math.round((s - 0.5) * 26);
      albedo.ctx.fillStyle = `rgb(${luma}, ${luma - 6}, ${luma - 15})`;
      albedo.ctx.beginPath();
      albedo.ctx.roundRect(px, py, w, h, 4);
      albedo.ctx.fill();

      // Subtle plaster speckle
      for (let p = 0; p < 18; p++) {
        const sx = px + hash2(col * 13 + p, row * 7) * w;
        const sy = py + hash2(col * 5, row * 17 + p) * h;
        albedo.ctx.fillStyle = p % 2 === 0 ? 'rgba(255,252,245,0.22)' : 'rgba(130,118,104,0.12)';
        albedo.ctx.fillRect(sx, sy, 3, 2);
      }

      const bTone = Math.round(175 + s * 65);
      bump.ctx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      bump.ctx.beginPath();
      bump.ctx.roundRect(px, py, w, h, 4);
      bump.ctx.fill();
    }
  }

  return {
    stoneWallMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 2.5, repeatY: 1.5, srgb: true }),
    stoneWallBump: finalizeTexture(bump.canvas, tracker, { repeatX: 2.5, repeatY: 1.5 }),
  };
}

function createWoodMaps(tracker: ResourceTracker): {
  woodMap: THREE.CanvasTexture | null;
  woodBump: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { woodMap: null, woodBump: null };

  const planks = 8;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const tone = hash2(p, 11);
    const baseR = 96 + Math.round(tone * 28);
    const baseG = 62 + Math.round(tone * 20);
    const baseB = 38 + Math.round(tone * 14);

    albedo.ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    albedo.ctx.fillRect(0, py, size, plankH);

    bump.ctx.fillStyle = '#b4b4b4';
    bump.ctx.fillRect(0, py, size, plankH);

    // Fine woodgrain fibers
    for (let g = 0; g < 22; g++) {
      const gy = py + 3 + (g / 22) * (plankH - 6);
      const alpha = 0.08 + hash2(g, p * 9) * 0.14;
      albedo.ctx.strokeStyle = g % 2 === 0 ? `rgba(42, 24, 14, ${alpha})` : `rgba(155, 112, 74, ${alpha * 0.7})`;
      albedo.ctx.lineWidth = 1.4;
      albedo.ctx.beginPath();
      albedo.ctx.moveTo(0, gy);
      for (let x = 0; x <= size; x += 64) {
        const wave = Math.sin((x / size) * Math.PI * 2 + p + g) * 2.2;
        albedo.ctx.lineTo(x, gy + wave);
      }
      albedo.ctx.stroke();

      bump.ctx.strokeStyle = g % 2 === 0 ? 'rgba(70,70,70,0.3)' : 'rgba(225,225,225,0.22)';
      bump.ctx.beginPath();
      bump.ctx.moveTo(0, gy);
      bump.ctx.lineTo(size, gy);
      bump.ctx.stroke();
    }

    // Plank seam shadow groove
    albedo.ctx.fillStyle = 'rgba(26, 14, 8, 0.65)';
    albedo.ctx.fillRect(0, py, size, 3);
    bump.ctx.fillStyle = '#181818';
    bump.ctx.fillRect(0, py, size, 4);
  }

  return {
    woodMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 2, repeatY: 2, srgb: true }),
    woodBump: finalizeTexture(bump.canvas, tracker, { repeatX: 2, repeatY: 2 }),
  };
}

function createPineMaps(tracker: ResourceTracker): {
  pineMap: THREE.CanvasTexture | null;
  pineBump: THREE.CanvasTexture | null;
} {
  const size = 256;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { pineMap: null, pineBump: null };

  // Rich forest alpine spruce base
  albedo.ctx.fillStyle = '#073b22';
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#404040';
  bump.ctx.fillRect(0, 0, size, size);

  // Overlapping downward-drooping spruce needle sprays
  for (let i = 0; i < 420; i++) {
    const cx = hash2(i, 3) * size;
    const cy = hash2(i, 9) * size;
    const len = 10 + hash2(i, 17) * 14;
    const shade = hash2(i, 29);

    const g = 58 + Math.round(shade * 52);
    const r = 6 + Math.round(shade * 18);
    const b = 34 + Math.round(shade * 26);

    for (let n = -2; n <= 2; n++) {
      const ang = Math.PI * 0.5 + n * 0.34;
      const ex = cx + Math.cos(ang) * len;
      const ey = cy + Math.sin(ang) * len;

      albedo.ctx.strokeStyle = `rgb(${r},${g},${b})`;
      albedo.ctx.lineWidth = 2.1;
      albedo.ctx.beginPath();
      albedo.ctx.moveTo(cx, cy);
      albedo.ctx.lineTo(ex, ey);
      albedo.ctx.stroke();

      bump.ctx.strokeStyle = `rgb(${120 + Math.round(shade * 115)},${120 + Math.round(shade * 115)},${120 + Math.round(shade * 115)})`;
      bump.ctx.lineWidth = 2;
      bump.ctx.beginPath();
      bump.ctx.moveTo(cx, cy);
      bump.ctx.lineTo(ex, ey);
      bump.ctx.stroke();
    }
  }

  // Soft snow-frosted bough tips concentrated near the upper/outer ridges
  const frostGrad = albedo.ctx.createLinearGradient(0, 0, 0, size);
  frostGrad.addColorStop(0, 'rgba(244, 248, 247, 0.58)');
  frostGrad.addColorStop(0.28, 'rgba(242, 247, 246, 0.16)');
  frostGrad.addColorStop(0.75, 'rgba(242, 247, 246, 0.04)');
  frostGrad.addColorStop(1, 'rgba(245, 248, 246, 0.45)');
  albedo.ctx.fillStyle = frostGrad;
  albedo.ctx.fillRect(0, 0, size, size);

  return {
    pineMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 3, repeatY: 2, srgb: true }),
    pineBump: finalizeTexture(bump.canvas, tracker, { repeatX: 3, repeatY: 2 }),
  };
}

function createWindowTexture(
  tracker: ResourceTracker,
  coreHex: string,
  edgeHex: string,
): THREE.CanvasTexture | null {
  const res = makeCanvas(256, 256);
  if (!res) return null;
  const { canvas, ctx } = res;

  // Warm interior candlelight / hearth radial glow
  const grad = ctx.createRadialGradient(128, 140, 16, 128, 128, 150);
  grad.addColorStop(0, coreHex);
  grad.addColorStop(0.62, edgeHex);
  grad.addColorStop(1, '#874112');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle soft curtain silhouette along upper corners
  ctx.fillStyle = 'rgba(54, 22, 10, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(78, 0);
  ctx.quadraticCurveTo(44, 92, 0, 148);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(178, 0);
  ctx.quadraticCurveTo(212, 92, 256, 148);
  ctx.closePath();
  ctx.fill();

  // Frosted winter snow corners on glass panes
  ctx.fillStyle = 'rgba(255, 250, 242, 0.35)';
  ctx.fillRect(14, 228, 228, 14);
  ctx.fillRect(14, 114, 228, 8);

  // Crisp timber outer frame & 6-pane mullions
  ctx.strokeStyle = '#332015';
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, 256, 256);

  ctx.fillStyle = '#3b2518';
  ctx.fillRect(122, 8, 12, 240);
  ctx.fillRect(8, 122, 240, 12);

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

function createObservatoryPlaqueTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  const res = makeCanvas(512, 192);
  if (!res) return null;
  const { canvas, ctx } = res;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#042c1a');
  grad.addColorStop(1, '#08472b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#e5be70';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#6cf0ad';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ASIA / MANILA · UTC+8', 256, 62);

  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText('2027 COUNTDOWN', 256, 130);

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

function createRadialTexture(
  tracker: ResourceTracker,
  stops: Array<[number, string]>,
  size = 128,
): THREE.CanvasTexture | null {
  const res = makeCanvas(size, size);
  if (!res) return null;
  const { canvas, ctx } = res;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

export function createVillageTexturePack(tracker: ResourceTracker): ProceduralTexturePack {
  const { snowMap, snowBump, snowRoughness } = createSnowMaps(tracker);
  const { cobbleMap, cobbleBump, cobbleRoughness } = createCobbleMaps(tracker);
  const { stoneWallMap, stoneWallBump } = createStoneWallMaps(tracker);
  const { roofSlateMap, roofSlateBump } = createRoofSlateMaps(tracker);
  const { woodMap, woodBump } = createWoodMaps(tracker);
  const { pineMap, pineBump } = createPineMaps(tracker);

  const windowGlowMap = createWindowTexture(tracker, '#fff7d4', '#ffbb5c');
  const hearthWindowMap = createWindowTexture(tracker, '#ffe49e', '#ff7426');
  const observatoryPlaqueMap = createObservatoryPlaqueTexture(tracker);

  const glowSpriteMap = createRadialTexture(tracker, [
    [0, 'rgba(255, 246, 214, 1.0)'],
    [0.24, 'rgba(255, 206, 128, 0.72)'],
    [0.58, 'rgba(255, 162, 68, 0.22)'],
    [1, 'rgba(255, 140, 40, 0.0)'],
  ]);

  const lightPoolMap = createRadialTexture(tracker, [
    [0, 'rgba(255, 210, 132, 0.55)'],
    [0.45, 'rgba(255, 178, 86, 0.22)'],
    [1, 'rgba(255, 160, 60, 0.0)'],
  ]);

  return {
    snowMap,
    snowBump,
    snowRoughness,
    cobbleMap,
    cobbleBump,
    cobbleRoughness,
    stoneWallMap,
    stoneWallBump,
    roofSlateMap,
    roofSlateBump,
    woodMap,
    woodBump,
    pineMap,
    pineBump,
    windowGlowMap,
    hearthWindowMap,
    observatoryPlaqueMap,
    glowSpriteMap,
    lightPoolMap,
  };
}

function createOakFloorMaps(tracker: ResourceTracker): {
  oakFloorMap: THREE.CanvasTexture | null;
  oakFloorBump: THREE.CanvasTexture | null;
  oakFloorRoughness: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  const rough = makeCanvas(size, size);
  if (!albedo || !bump || !rough) {
    return { oakFloorMap: null, oakFloorBump: null, oakFloorRoughness: null };
  }

  const planks = 8;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const py = p * plankH;
    const jointX = Math.round(((p * 173 + 95) % 380) + 64);

    for (let seg = 0; seg < 2; seg++) {
      const sx = seg === 0 ? 0 : jointX;
      const sw = seg === 0 ? jointX : size - jointX;
      const tone = hash2(p * 3 + seg, 19);
      const baseR = 96 + Math.round(tone * 34);
      const baseG = 61 + Math.round(tone * 22);
      const baseB = 36 + Math.round(tone * 14);

      albedo.ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      albedo.ctx.fillRect(sx, py, sw, plankH);

      bump.ctx.fillStyle = '#c4c4c4';
      bump.ctx.fillRect(sx, py, sw, plankH);

      const rVal = Math.round(118 + (1 - tone) * 44);
      rough.ctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rough.ctx.fillRect(sx, py, sw, plankH);

      // Rich organic walnut/oak woodgrain
      for (let g = 0; g < 18; g++) {
        const gy = py + 3 + (g / 18) * (plankH - 6);
        const alpha = 0.08 + hash2(g + seg * 29, p * 11) * 0.16;
        albedo.ctx.strokeStyle =
          g % 2 === 0 ? `rgba(38, 20, 10, ${alpha})` : `rgba(166, 118, 76, ${alpha * 0.65})`;
        albedo.ctx.lineWidth = 1.3;
        albedo.ctx.beginPath();
        albedo.ctx.moveTo(sx, gy);
        for (let x = sx; x <= sx + sw; x += 32) {
          const wave = Math.sin((x / size) * Math.PI * 2 + p * 1.4 + g) * 1.8;
          albedo.ctx.lineTo(x, gy + wave);
        }
        albedo.ctx.stroke();

        bump.ctx.strokeStyle = g % 2 === 0 ? 'rgba(65,65,65,0.28)' : 'rgba(235,235,235,0.22)';
        bump.ctx.beginPath();
        bump.ctx.moveTo(sx, gy);
        bump.ctx.lineTo(sx + sw, gy);
        bump.ctx.stroke();
      }
    }

    // Horizontal beveled plank seam & vertical butt joint
    albedo.ctx.fillStyle = 'rgba(22, 12, 6, 0.72)';
    albedo.ctx.fillRect(0, py, size, 3);
    albedo.ctx.fillRect(jointX, py, 3, plankH);

    bump.ctx.fillStyle = '#141414';
    bump.ctx.fillRect(0, py, size, 4);
    bump.ctx.fillRect(jointX, py, 3, plankH);

    rough.ctx.fillStyle = '#f0f0f0';
    rough.ctx.fillRect(0, py, size, 4);
    rough.ctx.fillRect(jointX, py, 3, plankH);
  }

  return {
    oakFloorMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 4, repeatY: 3.5, srgb: true }),
    oakFloorBump: finalizeTexture(bump.canvas, tracker, { repeatX: 4, repeatY: 3.5 }),
    oakFloorRoughness: finalizeTexture(rough.canvas, tracker, { repeatX: 4, repeatY: 3.5 }),
  };
}

function createStudyWallMaps(tracker: ResourceTracker): {
  studyWallMap: THREE.CanvasTexture | null;
  studyWallBump: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { studyWallMap: null, studyWallBump: null };

  // Warm heritage ivory-parchment linen base
  const baseGrad = albedo.ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, '#ebe3d3');
  baseGrad.addColorStop(0.55, '#e2d7c3');
  baseGrad.addColorStop(1, '#d3c5ad');
  albedo.ctx.fillStyle = baseGrad;
  albedo.ctx.fillRect(0, 0, size, size);

  bump.ctx.fillStyle = '#909090';
  bump.ctx.fillRect(0, 0, size, size);

  // Subtle vertical heritage woven wallpaper stripes
  const stripes = 16;
  const stripeW = size / stripes;
  for (let i = 0; i < stripes; i++) {
    const x = i * stripeW;
    if (i % 2 === 0) {
      albedo.ctx.fillStyle = 'rgba(255, 252, 244, 0.18)';
      albedo.ctx.fillRect(x, 0, stripeW * 0.56, size);
      bump.ctx.fillStyle = 'rgba(210, 210, 210, 0.24)';
      bump.ctx.fillRect(x, 0, stripeW * 0.56, size);
    }
    // Delicate gold-ochre hairline pinstripe
    albedo.ctx.fillStyle = 'rgba(148, 122, 82, 0.14)';
    albedo.ctx.fillRect(x + stripeW * 0.56, 0, 2, size);
  }

  // Fine woven linen cross-grain micro-texture
  for (let i = 0; i < 650; i++) {
    const sx = hash2(i, 5) * size;
    const sy = hash2(i, 13) * size;
    albedo.ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.12)' : 'rgba(122,102,78,0.08)';
    albedo.ctx.fillRect(sx, sy, 8, 1.5);
    bump.ctx.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(95,95,95,0.22)';
    bump.ctx.fillRect(sx, sy, 6, 1.5);
  }

  return {
    studyWallMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 3.5, repeatY: 1.2, srgb: true }),
    studyWallBump: finalizeTexture(bump.canvas, tracker, { repeatX: 3.5, repeatY: 1.2 }),
  };
}

function createStudyRugMaps(tracker: ResourceTracker): {
  studyRugMap: THREE.CanvasTexture | null;
  studyRugBump: THREE.CanvasTexture | null;
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { studyRugMap: null, studyRugBump: null };

  const ctx = albedo.ctx;
  const bCtx = bump.ctx;

  // Deep forest evergreen woven wool base
  ctx.fillStyle = '#073c24';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  // Outer burgundy-vermilion heritage border band
  ctx.strokeStyle = '#7e2214';
  ctx.lineWidth = 44;
  ctx.strokeRect(38, 38, size - 76, size - 76);

  // Champagne-gold double geometric border rails
  ctx.strokeStyle = '#d4ad63';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.strokeRect(62, 62, size - 124, size - 124);
  ctx.lineWidth = 3;
  ctx.strokeRect(76, 76, size - 152, size - 152);

  // Repeating Nordic diamond motif along the burgundy border
  ctx.fillStyle = '#e2be76';
  for (let i = 0; i < 12; i++) {
    const pos = 52 + (i / 11) * (size - 104);
    for (const [dx, dy] of [
      [pos, 38],
      [pos, size - 38],
      [38, pos],
      [size - 38, pos],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(dx, dy - 7);
      ctx.lineTo(dx + 7, dy);
      ctx.lineTo(dx, dy + 7);
      ctx.lineTo(dx - 7, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Central woven evergreen medallion with subtle burgundy & gold compass star
  const cx = size / 2;
  const cy = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0b4b2e';
  ctx.beginPath();
  ctx.ellipse(0, 0, 128, 108, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cfa65a';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#731e12';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const rad = i % 2 === 0 ? 74 : 42;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad * 0.85;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e0bc74';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Subtle woven wool warp & weft texture across entire rug
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,248,232,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, size, 2);
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(70,70,70,0.22)';
    bCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    ctx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = 'rgba(180,180,180,0.16)';
    bCtx.fillRect(x, 0, 2, size);
  }

  return {
    studyRugMap: finalizeTexture(albedo.canvas, tracker, { srgb: true, clamp: true }),
    studyRugBump: finalizeTexture(bump.canvas, tracker, { clamp: true }),
  };
}

function createLeatherBlotterTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  const res = makeCanvas(256, 256);
  if (!res) return null;
  const { canvas, ctx } = res;

  const grad = ctx.createRadialGradient(128, 128, 24, 128, 128, 165);
  grad.addColorStop(0, '#0a4a2c');
  grad.addColorStop(1, '#042a18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle pebbled leather speckle
  for (let i = 0; i < 480; i++) {
    const x = hash2(i, 41) * 256;
    const y = hash2(i, 67) * 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,220,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Gold-tooled desk blotter frame & corner inlays
  ctx.strokeStyle = '#cfa455';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(19, 19, 218, 218);

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

function createWinterWindowBackdropTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  const res = makeCanvas(512, 384);
  if (!res) return null;
  const { canvas, ctx } = res;

  // Deep alpine twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 384);
  sky.addColorStop(0, '#031214');
  sky.addColorStop(0.45, '#072a24');
  sky.addColorStop(0.82, '#134639');
  sky.addColorStop(1, '#1e5043');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 384);

  // Soft aurora veil ribbon across upper night sky
  const aurora = ctx.createLinearGradient(40, 28, 460, 140);
  aurora.addColorStop(0, 'rgba(36, 214, 146, 0.0)');
  aurora.addColorStop(0.35, 'rgba(46, 224, 152, 0.24)');
  aurora.addColorStop(0.68, 'rgba(130, 232, 184, 0.16)');
  aurora.addColorStop(1, 'rgba(235, 200, 118, 0.0)');
  ctx.fillStyle = aurora;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.bezierCurveTo(150, 32, 320, 134, 512, 54);
  ctx.lineTo(512, 145);
  ctx.bezierCurveTo(320, 202, 160, 115, 0, 165);
  ctx.closePath();
  ctx.fill();

  // Twinkling stars
  for (let i = 0; i < 65; i++) {
    const sx = hash2(i, 19) * 512;
    const sy = hash2(i, 37) * 210;
    const r = 0.8 + hash2(i, 53) * 1.4;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 240, 204, 0.9)' : 'rgba(220, 242, 255, 0.8)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous crescent winter moon & soft silver corona
  const moonHalo = ctx.createRadialGradient(368, 86, 6, 368, 86, 78);
  moonHalo.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
  moonHalo.addColorStop(0.28, 'rgba(220, 242, 235, 0.35)');
  moonHalo.addColorStop(1, 'rgba(30, 100, 82, 0.0)');
  ctx.fillStyle = moonHalo;
  ctx.fillRect(280, 0, 176, 176);

  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.arc(368, 86, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#072420';
  ctx.beginPath();
  ctx.arc(377, 81, 17, 0, Math.PI * 2);
  ctx.fill();

  // Distant moonlit snow-capped mountain range
  ctx.fillStyle = '#0d312a';
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(75, 202);
  ctx.lineTo(155, 252);
  ctx.lineTo(255, 172);
  ctx.lineTo(352, 244);
  ctx.lineTo(445, 188);
  ctx.lineTo(512, 245);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Moonlit snow ridge highlights on mountain crests
  ctx.strokeStyle = 'rgba(218, 238, 236, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(75, 202);
  ctx.lineTo(155, 252);
  ctx.lineTo(255, 172);
  ctx.lineTo(352, 244);
  ctx.lineTo(445, 188);
  ctx.lineTo(512, 245);
  ctx.stroke();

  // Rolling snowbank foreground
  const snowHill = ctx.createLinearGradient(0, 278, 0, 384);
  snowHill.addColorStop(0, '#c6dbd7');
  snowHill.addColorStop(1, '#8ca8a5');
  ctx.fillStyle = snowHill;
  ctx.beginPath();
  ctx.moveTo(0, 306);
  ctx.quadraticCurveTo(160, 276, 310, 308);
  ctx.quadraticCurveTo(430, 326, 512, 294);
  ctx.lineTo(512, 384);
  ctx.lineTo(0, 384);
  ctx.closePath();
  ctx.fill();

  // Silhouetted snow-dusted evergreen pines along window foreground
  const pinePositions = [42, 96, 152, 384, 438, 484];
  for (let i = 0; i < pinePositions.length; i++) {
    const px = pinePositions[i]!;
    const h = 76 + (i % 3) * 26;
    const baseY = 330 + (i % 2) * 14;
    ctx.fillStyle = '#062619';
    ctx.beginPath();
    ctx.moveTo(px, baseY - h);
    ctx.lineTo(px - h * 0.34, baseY);
    ctx.lineTo(px + h * 0.34, baseY);
    ctx.closePath();
    ctx.fill();

    // Moonlit snow dusting on right slope of pine
    ctx.fillStyle = 'rgba(225, 240, 238, 0.38)';
    ctx.beginPath();
    ctx.moveTo(px, baseY - h);
    ctx.lineTo(px + h * 0.08, baseY - h * 0.12);
    ctx.lineTo(px + h * 0.3, baseY - h * 0.08);
    ctx.closePath();
    ctx.fill();
  }

  // Warm glowing distant village cottage lights on the snowy hill
  for (const [lx, ly] of [
    [226, 300],
    [244, 302],
    [296, 312],
  ] as const) {
    const glow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 14);
    glow.addColorStop(0, 'rgba(255, 235, 175, 0.95)');
    glow.addColorStop(0.45, 'rgba(255, 178, 76, 0.4)');
    glow.addColorStop(1, 'rgba(255, 150, 40, 0.0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 14, 0, Math.PI * 2);
    ctx.fill();
  }

  // Softly drifting frost & falling snow bokeh dots
  for (let i = 0; i < 42; i++) {
    const fx = hash2(i, 71) * 512;
    const fy = hash2(i, 89) * 384;
    const fr = 1.5 + hash2(i, 97) * 2.8;
    ctx.fillStyle = 'rgba(244, 250, 252, 0.45)';
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle corner frost condensation on window glass
  const frost = ctx.createRadialGradient(256, 192, 120, 256, 192, 310);
  frost.addColorStop(0, 'rgba(255,255,255,0)');
  frost.addColorStop(1, 'rgba(218, 238, 240, 0.24)');
  ctx.fillStyle = frost;
  ctx.fillRect(0, 0, 512, 384);

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

function createFramedPaintingTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  const res = makeCanvas(256, 192);
  if (!res) return null;
  const { canvas, ctx } = res;

  // Warm painterly alpine holiday village oil miniature
  const sky = ctx.createLinearGradient(0, 0, 0, 192);
  sky.addColorStop(0, '#103429');
  sky.addColorStop(0.55, '#2b5848');
  sky.addColorStop(1, '#d9b98c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 192);

  // Snowy hills
  ctx.fillStyle = '#e9e4d7';
  ctx.beginPath();
  ctx.moveTo(0, 134);
  ctx.quadraticCurveTo(128, 108, 256, 138);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  // Little village cottage with glowing amber window
  ctx.fillStyle = '#5c3c27';
  ctx.fillRect(102, 102, 52, 36);
  ctx.fillStyle = '#073c24';
  ctx.beginPath();
  ctx.moveTo(94, 104);
  ctx.lineTo(128, 76);
  ctx.lineTo(162, 104);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf70';
  ctx.fillRect(114, 112, 11, 12);
  ctx.fillRect(132, 112, 11, 12);

  // Pines
  for (const px of [44, 72, 190, 218]) {
    ctx.fillStyle = '#06311d';
    ctx.beginPath();
    ctx.moveTo(px, 84);
    ctx.lineTo(px - 16, 138);
    ctx.lineTo(px + 16, 138);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}

export function createLetterHouseTexturePack(tracker: ResourceTracker): LetterHouseTexturePack {
  const { oakFloorMap, oakFloorBump, oakFloorRoughness } = createOakFloorMaps(tracker);
  const { studyWallMap, studyWallBump } = createStudyWallMaps(tracker);
  const { studyRugMap, studyRugBump } = createStudyRugMaps(tracker);
  const { woodMap, woodBump } = createWoodMaps(tracker);
  const leatherBlotterMap = createLeatherBlotterTexture(tracker);
  const winterWindowMap = createWinterWindowBackdropTexture(tracker);
  const framedPaintingMap = createFramedPaintingTexture(tracker);

  const glowSpriteMap = createRadialTexture(tracker, [
    [0, 'rgba(255, 244, 208, 1.0)'],
    [0.24, 'rgba(255, 198, 114, 0.72)'],
    [0.6, 'rgba(255, 146, 54, 0.18)'],
    [1, 'rgba(255, 120, 32, 0.0)'],
  ]);

  return {
    oakFloorMap,
    oakFloorBump,
    oakFloorRoughness,
    studyWallMap,
    studyWallBump,
    studyRugMap,
    studyRugBump,
    leatherBlotterMap,
    winterWindowMap,
    framedPaintingMap,
    woodMap,
    woodBump,
    glowSpriteMap,
  };
}

/**
 * Soft elliptical ground contact shadow texture used beneath the traveler avatar's boots
 * so the character reads as naturally grounded on cobblestones, snow, and oak planks.
 */
export function createContactShadowTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  return createRadialTexture(
    tracker,
    [
      [0, 'rgba(6, 18, 13, 0.56)'],
      [0.45, 'rgba(6, 18, 13, 0.28)'],
      [0.78, 'rgba(6, 18, 13, 0.06)'],
      [1, 'rgba(6, 18, 13, 0.0)'],
    ],
    128,
  );
}

export function createSnowflakeSpriteTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  return createRadialTexture(
    tracker,
    [
      [0, 'rgba(255, 255, 255, 1.0)'],
      [0.45, 'rgba(244, 249, 252, 0.85)'],
      [0.8, 'rgba(220, 238, 245, 0.22)'],
      [1, 'rgba(220, 238, 245, 0.0)'],
    ],
    64,
  );
}

export function createMoonGlowTexture(tracker: ResourceTracker): THREE.CanvasTexture | null {
  return createRadialTexture(
    tracker,
    [
      [0, 'rgba(255, 251, 236, 1.0)'],
      [0.22, 'rgba(255, 244, 212, 0.92)'],
      [0.42, 'rgba(182, 234, 214, 0.34)'],
      [0.75, 'rgba(92, 186, 152, 0.08)'],
      [1, 'rgba(40, 120, 90, 0.0)'],
    ],
    128,
  );
}

export interface SignboardLabelSpec {
  readonly text: string;
  readonly arrow: 'left' | 'right' | 'up';
  readonly variant: 'cream' | 'evergreen';
}

/**
 * Generates crisp, high-contrast painted timber wayfinding signage for 3D village signposts.
 * Designed for legibility in twilight lantern lighting on both front and back slat faces.
 */
export function createSignboardTexture(
  tracker: ResourceTracker,
  spec: SignboardLabelSpec,
): THREE.CanvasTexture | null {
  const res = makeCanvas(512, 128);
  if (!res) return null;
  const { canvas, ctx } = res;

  const isCream = spec.variant === 'cream';
  const bgTop = isCream ? '#f8f2e6' : '#08472a';
  const bgBot = isCream ? '#eadfca' : '#042d1a';
  const borderHex = isCream ? '#054427' : '#e4bd6d';
  const textHex = isCream ? '#043820' : '#fff7e8';
  const arrowHex = isCream ? '#ff4310' : '#f5cb70';
  const rivetHex = isCream ? '#9b7b4c' : '#d8ae5e';

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle horizontal woodgrain lines
  ctx.strokeStyle = isCream ? 'rgba(110, 86, 56, 0.08)' : 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 2;
  for (let y = 14; y < 120; y += 16) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(502, y);
    ctx.stroke();
  }

  // Painted inset frame border
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, 494, 110);

  // Small brass mounting rivets at corners
  ctx.fillStyle = rivetHex;
  for (const [rx, ry] of [
    [24, 24],
    [488, 24],
    [24, 104],
    [488, 104],
  ] as const) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const arrowGlyph = spec.arrow === 'left' ? '←' : spec.arrow === 'right' ? '→' : '↑';
  ctx.textBaseline = 'middle';

  // Measure text to center arrow + label nicely together
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  const labelText = spec.text.toUpperCase();
  const textWidth = ctx.measureText(labelText).width;
  const arrowWidth = 42;
  const gap = 14;
  const totalWidth = textWidth + arrowWidth + gap;
  const startX = Math.max(30, (512 - totalWidth) * 0.5);

  if (spec.arrow === 'right') {
    ctx.fillStyle = textHex;
    ctx.textAlign = 'left';
    ctx.fillText(labelText, startX, 66);

    ctx.fillStyle = arrowHex;
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(arrowGlyph, startX + textWidth + gap, 64);
  } else {
    ctx.fillStyle = arrowHex;
    ctx.textAlign = 'left';
    ctx.font = '900 44px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(arrowGlyph, startX, 64);

    ctx.fillStyle = textHex;
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(labelText, startX + arrowWidth + gap, 66);
  }

  return finalizeTexture(canvas, tracker, { srgb: true, clamp: true });
}
