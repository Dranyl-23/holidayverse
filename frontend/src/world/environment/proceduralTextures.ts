import * as THREE from 'three';
import type { ResourceTracker } from '@/world/core/ResourceTracker';

export interface ProceduralTexturePack {
  readonly snowMap: THREE.CanvasTexture | null;
  readonly snowBump: THREE.CanvasTexture | null;
  readonly snowRoughness: THREE.CanvasTexture | null;
  readonly cobbleMap: THREE.CanvasTexture | null;
  readonly cobbleBump: THREE.CanvasTexture | null;
  readonly stoneWallMap: THREE.CanvasTexture | null;
  readonly stoneWallBump: THREE.CanvasTexture | null;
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
} {
  const size = 512;
  const albedo = makeCanvas(size, size);
  const bump = makeCanvas(size, size);
  if (!albedo || !bump) return { cobbleMap: null, cobbleBump: null };

  // Frosted mortar grout background
  albedo.ctx.fillStyle = '#a9a296';
  albedo.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#222222';
  bump.ctx.fillRect(0, 0, size, size);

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

      // Natural warm European limestone / slate variation
      const base = 176 + Math.round((seed - 0.5) * 44);
      const warm = Math.round((seed2 - 0.3) * 18);
      const cr = Math.min(240, Math.max(125, base + warm + 12));
      const cg = Math.min(235, Math.max(120, base + warm + 5));
      const cb = Math.min(225, Math.max(115, base - 4));

      const drawStone = (ctx: CanvasRenderingContext2D, fill: string | CanvasGradient) => {
        ctx.beginPath();
        ctx.roundRect(px, py, w, h, rad);
        ctx.fillStyle = fill;
        ctx.fill();
      };

      const grad = albedo.ctx.createLinearGradient(px, py, px + w, py + h);
      grad.addColorStop(0, `rgb(${Math.min(248, cr + 16)}, ${Math.min(244, cg + 15)}, ${Math.min(238, cb + 14)})`);
      grad.addColorStop(1, `rgb(${Math.max(95, cr - 18)}, ${Math.max(92, cg - 18)}, ${Math.max(88, cb - 16)})`);
      drawStone(albedo.ctx, grad);

      // Light frost dusting along top edge of select stones
      if (seed > 0.62) {
        albedo.ctx.fillStyle = 'rgba(244, 247, 248, 0.36)';
        albedo.ctx.beginPath();
        albedo.ctx.roundRect(px + 2, py + 2, w - 4, h * 0.35, rad * 0.7);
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
      bGrad.addColorStop(0, '#f2f2f2');
      bGrad.addColorStop(0.75, '#bababa');
      bGrad.addColorStop(1, '#4c4c4c');
      drawStone(bump.ctx, bGrad);
    }
  }

  return {
    cobbleMap: finalizeTexture(albedo.canvas, tracker, { repeatX: 7, repeatY: 7, srgb: true }),
    cobbleBump: finalizeTexture(bump.canvas, tracker, { repeatX: 7, repeatY: 7 }),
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
  const { cobbleMap, cobbleBump } = createCobbleMaps(tracker);
  const { stoneWallMap, stoneWallBump } = createStoneWallMaps(tracker);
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
    stoneWallMap,
    stoneWallBump,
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
