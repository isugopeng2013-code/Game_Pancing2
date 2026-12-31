import * as THREE from 'three';
import { FISH_SPECIES } from './data';
import { CharacterId, FishSpeciesId } from './types';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
  maxAnisotropy = 4,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp || repeatX === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp || repeatY === 1 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random helper for repeatable photorealistic textures. */
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tileable tangent-space normal map from a grayscale height canvas.
 * Leaves colorSpace in linear (NoColorSpace) for accurate PBR lighting.
 */
export function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength = 2.0,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  clamp = false
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d')!;
  const src = hctx.getImageData(0, 0, w, h).data;

  const [nc, nctx] = makeCanvas(w, h);
  const dst = nctx.createImageData(w, h);

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Sobel filter for crisp, artifact-free normal relief
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  nctx.putImageData(dst, 0, 0);
  return finalizeTexture(nc, repeatX, repeatY, false, maxAnisotropy, clamp);
}

/** Weathered tropical chengal/meranti jetty planks (albedo + normal + wet/dry roughness). */
export function createWoodPlankTexture(anisotropy = 4): PbrTextureSet & { bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 512;
  const rand = seededRand(104729);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#4e3926';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, w, h);

  const planks = 6;
  const ph = h / planks;
  for (let i = 0; i < planks; i++) {
    const y0 = i * ph;
    const toneShift = Math.round((rand() - 0.5) * 26);
    const wetTint = rand() * 0.16;
    const r = Math.max(46, Math.min(148, 102 + toneShift - wetTint * 32));
    const g = Math.max(36, Math.min(118, 76 + toneShift * 0.72 - wetTint * 24));
    const b = Math.max(24, Math.min(86, 52 + toneShift * 0.5 - wetTint * 18));

    const pGrad = ctx.createLinearGradient(0, y0, w, y0 + ph);
    pGrad.addColorStop(0, `rgb(${r},${g},${b})`);
    pGrad.addColorStop(0.5, `rgb(${Math.min(255, r + 10)},${Math.min(255, g + 8)},${Math.min(255, b + 5)})`);
    pGrad.addColorStop(1, `rgb(${Math.max(0, r - 12)},${Math.max(0, g - 10)},${Math.max(0, b - 8)})`);
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, y0 + 2, w, ph - 4);

    // Slight plank base height variance
    const baseH = 148 + Math.round((rand() - 0.5) * 24);
    hctx.fillStyle = `rgb(${baseH},${baseH},${baseH})`;
    hctx.fillRect(0, y0 + 3, w, ph - 6);

    const baseRough = 185 + Math.round((rand() - 0.5) * 42);
    rctx.fillStyle = `rgb(${baseRough},${baseRough},${baseRough})`;
    rctx.fillRect(0, y0 + 3, w, ph - 6);

    // Rich wood grain fibers
    for (let s = 0; s < 95; s++) {
      const sy = y0 + 4 + rand() * (ph - 8);
      const dark = rand() > 0.35;
      const alpha = 0.08 + rand() * 0.22;
      const cy1 = (rand() - 0.5) * 9;
      const cy2 = (rand() - 0.5) * 9;

      ctx.strokeStyle = dark ? `rgba(28,18,10,${alpha})` : `rgba(170,136,96,${alpha * 0.65})`;
      ctx.lineWidth = 0.8 + rand() * 2.2;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(w * 0.33, sy + cy1, w * 0.66, sy + cy2, w, sy);
      ctx.stroke();

      hctx.strokeStyle = dark ? 'rgba(92,92,92,0.38)' : 'rgba(186,186,186,0.3)';
      hctx.lineWidth = 1.1;
      hctx.beginPath();
      hctx.moveTo(0, sy);
      hctx.bezierCurveTo(w * 0.33, sy + cy1, w * 0.66, sy + cy2, w, sy);
      hctx.stroke();

      rctx.strokeStyle = dark ? 'rgba(220,220,220,0.25)' : 'rgba(130,130,130,0.22)';
      rctx.lineWidth = 1.2;
      rctx.beginPath();
      rctx.moveTo(0, sy);
      rctx.lineTo(w, sy);
      rctx.stroke();
    }

    // Natural wood knot
    if (rand() > 0.35) {
      const kx = 80 + rand() * 350;
      const ky = y0 + ph * (0.28 + rand() * 0.44);
      const kr = 5 + rand() * 8;
      const kg = ctx.createRadialGradient(kx, ky, 1, kx, ky, kr * 1.4);
      kg.addColorStop(0, 'rgba(26,16,9,0.72)');
      kg.addColorStop(0.55, 'rgba(54,36,20,0.45)');
      kg.addColorStop(1, 'rgba(54,36,20,0)');
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 1.5, kr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = 'rgba(60,60,60,0.55)';
      hctx.beginPath();
      hctx.ellipse(kx, ky, kr * 1.2, kr * 0.6, 0, 0, Math.PI * 2);
      hctx.fill();
    }

    // Subtle damp moss edge staining near seams
    for (let m = 0; m < 18; m++) {
      const mx = rand() * w;
      const my = rand() < 0.5 ? y0 + 3 + rand() * 7 : y0 + ph - 4 - rand() * 7;
      ctx.fillStyle = `rgba(52,66,34,${0.08 + rand() * 0.16})`;
      ctx.beginPath();
      ctx.ellipse(mx, my, 8 + rand() * 18, 3 + rand() * 5, 0, 0, Math.PI * 2);
      ctx.fill();
      rctx.fillStyle = 'rgba(245,245,245,0.28)';
      rctx.beginPath();
      rctx.ellipse(mx, my, 8 + rand() * 18, 3 + rand() * 5, 0, 0, Math.PI * 2);
      rctx.fill();
    }

    // Fine surface wear scratches
    for (let sc = 0; sc < 8; sc++) {
      const sx = rand() * w;
      const sy = y0 + 8 + rand() * (ph - 16);
      ctx.strokeStyle = 'rgba(182,152,118,0.16)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 18 + rand() * 44, sy + (rand() - 0.5) * 4);
      ctx.stroke();
    }

    // Recessed plank seam gap
    ctx.fillStyle = '#18110a';
    ctx.fillRect(0, y0, w, 4);
    hctx.fillStyle = '#080808';
    hctx.fillRect(0, y0, w, 5);
    rctx.fillStyle = '#f8f8f8';
    rctx.fillRect(0, y0, w, 5);

    // Rusted forged nail heads
    for (const nx of [26, w * 0.5, w - 26]) {
      for (const nyOff of [0.27, 0.73]) {
        const ny = y0 + ph * nyOff;
        ctx.fillStyle = 'rgba(28,18,12,0.55)';
        ctx.beginPath();
        ctx.arc(nx + 0.5, ny + 0.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b2d23';
        ctx.beginPath();
        ctx.arc(nx, ny, 3.1, 0, Math.PI * 2);
        ctx.fill();
        hctx.fillStyle = '#323232';
        hctx.beginPath();
        hctx.arc(nx, ny, 3.4, 0, Math.PI * 2);
        hctx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(c, 2, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.3, 2, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 2, false, anisotropy),
    bumpMap: finalizeTexture(hc, 2, 2, false, anisotropy),
  };
}

/** Realistic tropical riverbank soil, damp moss, grass blades & pebbles. */
export function createTerrainBankPbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 512;
  const h = 512;
  const rand = seededRand(83921);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#3d4d2c';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, w, h);

  // Soft soil/moss patches
  for (let i = 0; i < 3600; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 3 + rand() * 18;
    const pick = rand();
    if (pick < 0.44) {
      ctx.fillStyle = `rgba(${50 + rand() * 34},${72 + rand() * 36},${30 + rand() * 20},0.22)`;
      hctx.fillStyle = `rgba(${132 + rand() * 44},${132 + rand() * 44},${132 + rand() * 44},0.16)`;
    } else if (pick < 0.78) {
      ctx.fillStyle = `rgba(${78 + rand() * 32},${64 + rand() * 22},${40 + rand() * 18},0.2)`;
      hctx.fillStyle = `rgba(${104 + rand() * 30},${104 + rand() * 30},${104 + rand() * 30},0.18)`;
    } else {
      ctx.fillStyle = `rgba(${34 + rand() * 20},${52 + rand() * 24},${24 + rand() * 14},0.24)`;
      rctx.fillStyle = 'rgba(205,205,205,0.2)';
      rctx.beginPath();
      rctx.arc(x, y, r, 0, Math.PI * 2);
      rctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    hctx.beginPath();
    hctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    hctx.fill();
  }

  // Fine scattered fallen twigs, grass blades & tiny stones
  for (let i = 0; i < 1200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const a = rand() * Math.PI * 2;
    const len = 3 + rand() * 9;
    ctx.strokeStyle = rand() > 0.35 ? 'rgba(92,108,52,0.38)' : 'rgba(66,49,30,0.42)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();

    if (i % 6 === 0) {
      const pr = 1.5 + rand() * 3.5;
      ctx.fillStyle = `rgba(${106 + rand() * 34},${102 + rand() * 28},${92 + rand() * 24},0.48)`;
      ctx.beginPath();
      ctx.arc(x, y, pr, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = 'rgba(215,215,215,0.4)';
      hctx.beginPath();
      hctx.arc(x, y, pr, 0, Math.PI * 2);
      hctx.fill();
    }
  }

  return {
    map: finalizeTexture(c, 12, 12, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.2, 12, 12, anisotropy),
    roughnessMap: finalizeTexture(rc, 12, 12, false, anisotropy),
  };
}

export function createTerrainBankTexture(anisotropy = 4): THREE.CanvasTexture {
  return createTerrainBankPbrTextures(anisotropy).map;
}

/** Realistic weathered granite/river boulder with damp lichen and moss crevices. */
export function createRockPbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 512;
  const h = 512;
  const rand = seededRand(49157);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#5a5952';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#cccccc';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 2 + rand() * 18;
    const moss = rand() < 0.14;
    if (moss) {
      ctx.fillStyle = `rgba(${56 + rand() * 24},${78 + rand() * 28},${38 + rand() * 18},0.28)`;
      rctx.fillStyle = 'rgba(242,242,242,0.28)';
      rctx.beginPath();
      rctx.arc(x, y, r, 0, Math.PI * 2);
      rctx.fill();
    } else {
      const v = 64 + rand() * 68;
      ctx.fillStyle = `rgba(${v},${v - 2},${v - 7},0.24)`;
      const hv = Math.round(70 + rand() * 140);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.24)`;
      hctx.beginPath();
      hctx.arc(x, y, r, 0, Math.PI * 2);
      hctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sedimentary fracture cracks
  for (let f = 0; f < 34; f++) {
    let cx = rand() * w;
    let cy = rand() * h;
    ctx.strokeStyle = 'rgba(28,28,24,0.46)';
    ctx.lineWidth = 1 + rand() * 2.2;
    hctx.strokeStyle = 'rgba(28,28,28,0.62)';
    hctx.lineWidth = 2.0;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 60;
      cy += (rand() - 0.5) * 60;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
    }
    ctx.stroke();
    hctx.stroke();
  }

  return {
    map: finalizeTexture(c, 2, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.8, 2, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 2, false, anisotropy),
  };
}

export function createRockTexture(anisotropy = 4): THREE.CanvasTexture {
  return createRockPbrTextures(anisotropy).map;
}

/** Deeply fissured tropical bark with palm/coconut ring scars & moss flecks. */
export function createBarkPbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 512;
  const rand = seededRand(24593);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#47392b';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#787878';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#eaeaea';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const dark = rand() > 0.38;
    ctx.strokeStyle = dark ? 'rgba(24,18,12,0.44)' : 'rgba(116,96,72,0.28)';
    ctx.lineWidth = 1 + rand() * 3.5;
    hctx.strokeStyle = dark ? 'rgba(34,34,34,0.48)' : 'rgba(198,198,198,0.34)';
    hctx.lineWidth = 1.6 + rand() * 2.5;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(x, 0);
    hctx.moveTo(x, 0);
    const sway = (rand() - 0.5) * 18;
    ctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h);
    hctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h);
    ctx.stroke();
    hctx.stroke();
  }

  // Natural palm growth ring scars
  for (let y = 12; y < h; y += 26) {
    ctx.strokeStyle = 'rgba(26,18,12,0.38)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + (rand() - 0.5) * 4);
    ctx.stroke();
    hctx.strokeStyle = 'rgba(22,22,22,0.5)';
    hctx.lineWidth = 4;
    hctx.beginPath();
    hctx.moveTo(0, y);
    hctx.lineTo(w, y);
    hctx.stroke();
  }

  // Subtle green lichen/moss flecks on humid trunks
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(68,90,46,${0.12 + rand() * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 4 + rand() * 12, 3 + rand() * 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(c, 1, 3, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.8, 1, 3, anisotropy),
    roughnessMap: finalizeTexture(rc, 1, 3, false, anisotropy),
  };
}

export function createBarkTexture(anisotropy = 4): THREE.CanvasTexture {
  return createBarkPbrTextures(anisotropy).map;
}

/** Weathered poured concrete texture for Lombong Kongsi pier & culverts. */
export function createConcretePbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 512;
  const h = 512;
  const rand = seededRand(98317);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#7b8082';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1 + rand() * 14;
    const v = 96 + rand() * 54;
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 1},0.16)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    const hv = 100 + rand() * 55;
    hctx.fillStyle = `rgba(${hv},${hv},${hv},0.22)`;
    hctx.beginPath();
    hctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
    hctx.fill();
  }

  // Expansion joint grid lines
  ctx.strokeStyle = 'rgba(42,44,44,0.45)';
  ctx.lineWidth = 3;
  hctx.strokeStyle = 'rgba(20,20,20,0.65)';
  hctx.lineWidth = 4;
  for (const pos of [0, 256]) {
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(w, pos); ctx.stroke();
    hctx.beginPath(); hctx.moveTo(pos, 0); hctx.lineTo(pos, h); hctx.stroke();
    hctx.beginPath(); hctx.moveTo(0, pos); hctx.lineTo(w, pos); hctx.stroke();
  }

  return {
    map: finalizeTexture(c, 2, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 1.8, 2, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 2, false, anisotropy),
  };
}

/** Corrugated galvanized zinc roof panel PBR set for authentic kampung houses. */
export function createZincRoofPbrTextures(baseHex = '#525759', anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 256;
  const rand = seededRand(6151);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#909090';
  rctx.fillRect(0, 0, w, h);

  // Sinusoidal corrugation ribs
  for (let x = 0; x < w; x++) {
    const wave = Math.sin((x / w) * Math.PI * 2 * 18) * 0.5 + 0.5;
    const hVal = Math.round(60 + wave * 160);
    hctx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
    hctx.fillRect(x, 0, 1, h);

    ctx.fillStyle = wave > 0.5 ? `rgba(255,255,255,${(wave - 0.5) * 0.14})` : `rgba(0,0,0,${(0.5 - wave) * 0.22})`;
    ctx.fillRect(x, 0, 1, h);
  }
  // Subtle weathered tropical rust patina patches
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(115,68,40,${0.06 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 6 + rand() * 18, 12 + rand() * 34, 0, 0, Math.PI * 2);
    ctx.fill();
    rctx.fillStyle = 'rgba(215,215,215,0.28)';
    rctx.beginPath();
    rctx.ellipse(rand() * w, rand() * h, 6 + rand() * 16, 12 + rand() * 28, 0, 0, Math.PI * 2);
    rctx.fill();
  }

  return {
    map: finalizeTexture(c, 3, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.5, 3, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 3, 2, false, anisotropy),
  };
}

/** Realistic human skin pore & micro-relief PBR set. */
export function createSkinPbrTextures(skinHex: string, anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 256;
  const rand = seededRand(12289);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#9c9c9c';
  rctx.fillRect(0, 0, w, h);

  // Subtle warm/cool undertone blotches (real skin is never uniform)
  for (let i = 0; i < 180; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 6 + rand() * 20;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(180,82,58,0.035)' : 'rgba(240,196,158,0.035)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Micro skin pores & fine dermal texture
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const pore = rand() < 0.7;
    if (pore) {
      ctx.fillStyle = 'rgba(65,36,24,0.06)';
      hctx.fillStyle = 'rgba(92,92,92,0.35)';
      rctx.fillStyle = 'rgba(180,180,180,0.22)';
    } else {
      ctx.fillStyle = 'rgba(255,220,190,0.04)';
      hctx.fillStyle = 'rgba(148,148,148,0.25)';
      rctx.fillStyle = 'rgba(135,135,135,0.22)';
    }
    ctx.fillRect(x, y, 1.5, 1.5);
    hctx.fillRect(x, y, 1.5, 1.5);
    rctx.fillRect(x, y, 2, 2);
  }

  return {
    map: finalizeTexture(c, 2, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 0.75, 2, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 2, false, anisotropy),
  };
}

/** Knitted crochet kopiah PBR texture set for the 3D angler head. */
export function createKopiahPbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#8d867b';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#585858';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#ececec';
  rctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += 8) {
      const ox = (y / 8) % 2 === 0 ? 0 : 4;
      const sx = (x + ox) % w;
      ctx.fillStyle = '#686258';
      ctx.fillRect(sx, y, 5, 4);
      ctx.fillStyle = '#a8a296';
      ctx.fillRect((sx + 1) % w, y + 4, 4, 3);

      hctx.fillStyle = '#282828';
      hctx.fillRect(sx, y, 4, 3);
      hctx.fillStyle = '#e0e0e0';
      hctx.fillRect((sx + 1) % w, y + 3, 5, 4);
    }
  }
  ctx.fillStyle = 'rgba(54,50,44,0.34)';
  ctx.fillRect(0, 222, w, 34);

  return {
    map: finalizeTexture(c, 3, 1, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.2, 3, 1, anisotropy),
    roughnessMap: finalizeTexture(rc, 3, 1, false, anisotropy),
  };
}

/** Procedural warm Malaysian angler face texture mapped onto the curved 3D head mesh. */
export function createSculptedFaceTexture(skinHex: string, anisotropy = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);

  // Base skin tone + soft radial cheek/forehead warmth
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, 512, 512);

  const warmth = ctx.createRadialGradient(256, 228, 30, 256, 256, 260);
  warmth.addColorStop(0, 'rgba(255, 222, 194, 0.22)');
  warmth.addColorStop(0.55, 'rgba(204, 130, 92, 0.08)');
  warmth.addColorStop(1, 'rgba(68, 34, 18, 0.34)');
  ctx.fillStyle = warmth;
  ctx.fillRect(0, 0, 512, 512);

  // Soft blush on cheeks
  for (const cx of [164, 348]) {
    const blush = ctx.createRadialGradient(cx, 286, 6, cx, 286, 62);
    blush.addColorStop(0, 'rgba(186, 86, 66, 0.28)');
    blush.addColorStop(1, 'rgba(186, 86, 66, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 64, 222, 128, 128);
  }

  // Natural eye socket shading
  for (const ex of [190, 322]) {
    const sock = ctx.createRadialGradient(ex, 222, 6, ex, 222, 48);
    sock.addColorStop(0, 'rgba(84, 42, 22, 0.32)');
    sock.addColorStop(1, 'rgba(84, 42, 22, 0)');
    ctx.fillStyle = sock;
    ctx.fillRect(ex - 52, 170, 104, 104);
  }

  // Expressive eyebrows
  ctx.strokeStyle = '#241b16';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(148, 188);
  ctx.quadraticCurveTo(190, 168, 228, 185);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(364, 188);
  ctx.quadraticCurveTo(322, 168, 284, 185);
  ctx.stroke();

  // Realistic eyes (sclera, warm brown iris, pupil, specular catchlight)
  for (const ex of [190, 322]) {
    ctx.fillStyle = '#f2ede6';
    ctx.beginPath();
    ctx.ellipse(ex, 222, 28, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(ex, 222, 12.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#120b08';
    ctx.beginPath();
    ctx.arc(ex, 222, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(ex - 4.5, 217, 3.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#241610';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ex - 29, 221);
    ctx.quadraticCurveTo(ex, 200, ex + 29, 221);
    ctx.stroke();
  }

  // Nose bridge highlight & nostril shadows
  ctx.fillStyle = 'rgba(255, 232, 208, 0.2)';
  ctx.fillRect(247, 222, 18, 72);
  ctx.fillStyle = 'rgba(72, 34, 18, 0.42)';
  ctx.beginPath();
  ctx.ellipse(238, 304, 10, 6, -0.25, 0, Math.PI * 2);
  ctx.ellipse(274, 304, 10, 6, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Subtle trimmed village angler mustache & confident smile
  ctx.fillStyle = '#2c221d';
  ctx.beginPath();
  ctx.moveTo(208, 336);
  ctx.quadraticCurveTo(256, 316, 304, 336);
  ctx.quadraticCurveTo(286, 346, 256, 338);
  ctx.quadraticCurveTo(226, 346, 208, 336);
  ctx.fill();

  ctx.strokeStyle = '#6f3229';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(218, 358);
  ctx.quadraticCurveTo(256, 376, 294, 358);
  ctx.stroke();

  const lowerLip = ctx.createRadialGradient(256, 374, 4, 256, 374, 34);
  lowerLip.addColorStop(0, 'rgba(176, 86, 78, 0.5)');
  lowerLip.addColorStop(1, 'rgba(176, 86, 78, 0)');
  ctx.fillStyle = lowerLip;
  ctx.fillRect(220, 358, 72, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}


/** Ripstop / woven cotton twill fabric PBR set for shirts, vests, and cargo pants. */
export function createFabricPbrTextures(baseHex: string, anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 256;
  const rand = seededRand(baseHex.length * 7919 + baseHex.charCodeAt(1) * 131);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#dedede';
  rctx.fillRect(0, 0, w, h);

  // Micro weave grid
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(0, y, w, 1);
    hctx.fillStyle = y % 4 === 0 ? '#9c9c9c' : '#646464';
    hctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x, 0, 1, h);
  }

  // Subtle organic cloth folds
  for (let i = 0; i < 18; i++) {
    const fx = rand() * w;
    const fy = rand() * h;
    const grad = ctx.createLinearGradient(fx, fy, fx + 35, fy + 65);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.065)');
    grad.addColorStop(1, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  return {
    map: finalizeTexture(c, 2, 2, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 0.9, 2, 2, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 2, false, anisotropy),
  };
}

export function createFabricTexture(baseHex: string, anisotropy = 4): THREE.CanvasTexture {
  return createFabricPbrTextures(baseHex, anisotropy).map;
}

/** Authentic 2x2 diagonal twill carbon fiber weave for high-grade fishing rod blanks. */
export function createCarbonFiberTextures(tintHex = '#232928', anisotropy = 4): PbrTextureSet {
  const w = 128;
  const h = 128;
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#707070';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#585858';
  rctx.fillRect(0, 0, w, h);

  const cell = 8;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const phase = ((x / cell) + (y / cell)) % 4;
      const bright = phase < 2;
      ctx.fillStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y, cell - 1, cell - 1);
      hctx.fillStyle = bright ? '#b8b8b8' : '#4a4a4a';
      hctx.fillRect(x, y, cell - 1, cell - 1);
      rctx.fillStyle = bright ? '#3e3e3e' : '#787878';
      rctx.fillRect(x, y, cell - 1, cell - 1);
    }
  }

  return {
    map: finalizeTexture(c, 3, 18, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 1.35, 3, 18, anisotropy),
    roughnessMap: finalizeTexture(rc, 3, 18, false, anisotropy),
  };
}

/** Natural pitted Portuguese cork rod grip PBR set. */
export function createCorkPbrTextures(anisotropy = 4): PbrTextureSet {
  const w = 256;
  const h = 256;
  const rand = seededRand(31337);
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  ctx.fillStyle = '#b48d5e';
  ctx.fillRect(0, 0, w, h);
  hctx.fillStyle = '#9e9e9e';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 2 + rand() * 8;
    const ry = 1.2 + rand() * 4;
    const pit = rand() < 0.32;
    if (pit) {
      ctx.fillStyle = `rgba(76,52,28,${0.35 + rand() * 0.45})`;
      hctx.fillStyle = 'rgba(40,40,40,0.65)';
    } else {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(205,168,118,0.32)' : 'rgba(148,110,68,0.28)';
      hctx.fillStyle = 'rgba(182,182,182,0.28)';
    }
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * 0.5, 0, Math.PI * 2);
    ctx.fill();
    hctx.beginPath();
    hctx.ellipse(x, y, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
    hctx.fill();
  }

  return {
    map: finalizeTexture(c, 2, 3, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.2, 2, 3, anisotropy),
    roughnessMap: finalizeTexture(rc, 2, 3, false, anisotropy),
  };
}

/** Alpha-cutout serrated coconut palm frond with translucent leaflets and central midrib. */
export function createPalmFrondTexture(anisotropy = 4): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const rand = seededRand(7741);
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Central woody midrib
  ctx.strokeStyle = '#627335';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h);
  ctx.lineTo(w * 0.5, 16);
  ctx.stroke();

  // Individual pinnate leaflets fanning symmetrically
  const pairs = 26;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const yBase = h - 22 - t * (h - 48);
    const span = Math.sin(Math.pow(t, 0.65) * Math.PI) * 116 + 18;
    for (const side of [-1, 1]) {
      const tipX = w * 0.5 + side * span;
      const tipY = yBase - 26 - t * 24 + (rand() - 0.5) * 6;
      const g = ctx.createLinearGradient(w * 0.5, yBase, tipX, tipY);
      const shade = Math.round((rand() - 0.5) * 18);
      g.addColorStop(0, `rgb(${68 + shade},${106 + shade},${42 + shade})`);
      g.addColorStop(0.65, `rgb(${54 + shade},${88 + shade},${34 + shade})`);
      g.addColorStop(1, `rgb(${84 + shade},${112 + shade},${40 + shade})`);
      ctx.fillStyle = g;

      ctx.beginPath();
      ctx.moveTo(w * 0.5 + side * 2, yBase + 4);
      ctx.quadraticCurveTo(
        w * 0.5 + side * span * 0.5,
        yBase - 14,
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        w * 0.5 + side * span * 0.45,
        yBase - 2,
        w * 0.5 + side * 2,
        yBase - 4
      );
      ctx.closePath();
      ctx.fill();
    }
  }

  return finalizeTexture(c, 1, 1, true, anisotropy, true);
}

/** Alpha-cutout dense tropical broadleaf sprig cluster for realistic jungle canopy trees. */
export function createLeafClusterTexture(baseHue = 0.27, anisotropy = 4): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const rand = seededRand(Math.round(baseHue * 100000) + 19);
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  // Subtle branching twig backbone
  ctx.strokeStyle = '#3d3022';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.quadraticCurveTo(122, 150, 128, 56);
  ctx.moveTo(126, 175);
  ctx.lineTo(68, 120);
  ctx.moveTo(128, 155);
  ctx.lineTo(188, 108);
  ctx.stroke();

  // Layered individual botanical leaves with slight sunlit color variation
  for (let i = 0; i < 48; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * 86;
    const lx = 128 + Math.cos(angle) * dist;
    const ly = 128 + Math.sin(angle) * dist * 0.88;
    const lw = 14 + rand() * 16;
    const lh = 26 + rand() * 24;
    const rot = Math.atan2(ly - 135, lx - 128) + Math.PI * 0.5 + (rand() - 0.5) * 0.7;
    const lit = (256 - ly) / 256;
    const hueDeg = Math.round((baseHue + (rand() - 0.5) * 0.045) * 360);
    const sat = Math.round(32 + rand() * 20);
    const light = Math.round(16 + lit * 22 + rand() * 8);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `hsl(${hueDeg},${sat}%,${light}%)`;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.5);
    ctx.quadraticCurveTo(lw * 0.65, -lh * 0.1, 0, lh * 0.5);
    ctx.quadraticCurveTo(-lw * 0.65, -lh * 0.1, 0, -lh * 0.5);
    ctx.closePath();
    ctx.fill();

    // Fine central vein highlight
    ctx.strokeStyle = `hsla(${hueDeg},${sat}%,${Math.min(58, light + 16)}%,0.42)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -lh * 0.44);
    ctx.lineTo(0, lh * 0.44);
    ctx.stroke();
    ctx.restore();
  }

  return finalizeTexture(c, 1, 1, true, anisotropy, true);
}

const finTexCache = new Map<string, THREE.CanvasTexture>();
const fishPbrCache = new Map<string, PbrTextureSet>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shadeRgb(rgb: [number, number, number], factor: number): string {
  const r = Math.max(0, Math.min(255, Math.round(rgb[0] * factor)));
  const g = Math.max(0, Math.min(255, Math.round(rgb[1] * factor)));
  const b = Math.max(0, Math.min(255, Math.round(rgb[2] * factor)));
  return `rgb(${r},${g},${b})`;
}

/** Alpha-cutout translucent fish fin texture with delicate branching bony fin rays. */
export function createFinRayTexture(species: FishSpeciesId, anisotropy = 4): THREE.CanvasTexture {
  const cacheKey = `${species}_${anisotropy}`;
  const cached = finTexCache.get(cacheKey);
  if (cached) return cached;

  const sp = FISH_SPECIES[species];
  const [fr, fg, fb] = hexToRgb(sp.finColor);
  const w = 128;
  const h = 128;
  const [c, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, `rgba(${fr},${fg},${fb},0.94)`);
  grad.addColorStop(0.62, `rgba(${Math.min(255, fr + 20)},${Math.min(255, fg + 16)},${Math.min(255, fb + 10)},0.72)`);
  grad.addColorStop(1, `rgba(${Math.min(255, fr + 34)},${Math.min(255, fg + 24)},${Math.min(255, fb + 16)},0.26)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle dark membrane edge for Peacock Bass, Toman, Temoleh, Sebarau, Tengalan
  if (sp.id === 'sebarau' || sp.id === 'peacock_bass' || sp.id === 'tengalan') {
    ctx.fillStyle = 'rgba(18,18,16,0.34)';
    ctx.fillRect(w * 0.72, 0, w * 0.28, h);
  }

  for (let i = 0; i < 18; i++) {
    const y = (i / 17) * h;
    ctx.strokeStyle = `rgba(${Math.round(fr * 0.55)},${Math.round(fg * 0.55)},${Math.round(fb * 0.55)},0.76)`;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5 + (y - h * 0.5) * 0.35);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const tex = finalizeTexture(c, 1, 1, true, anisotropy, true);
  finTexCache.set(cacheKey, tex);
  return tex;
}

export function createWaterNormalTexture(anisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 7 - v * 4) * 0.18 +
        Math.cos(u * 13 + v * 9) * 0.08;
      const dy =
        Math.sin(v * 4 + u * 2) * 0.35 +
        Math.sin(v * 8 + u * 5) * 0.18 +
        Math.sin(v * 14 - u * 7) * 0.08;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      img.data[idx + 2] = 235;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(c, 8, 8, false, anisotropy);
}

/** High-detail overlapping fish scales / skin PBR texture set for all 24 Perak species. */
export function createFishPbrTextures(species: FishSpeciesId, anisotropy = 4): PbrTextureSet {
  const cacheKey = `${species}_${anisotropy}`;
  const cached = fishPbrCache.get(cacheKey);
  if (cached) return cached;

  const sp = FISH_SPECIES[species];
  const bodyRgb = hexToRgb(sp.bodyColor);
  const bellyRgb = hexToRgb(sp.bellyColor);
  const accentRgb = hexToRgb(sp.accentColor ?? sp.finColor);
  const pattern = sp.pattern ?? (sp.archetype === 'catfish' ? 'smooth' : 'scales');

  let seed = 17;
  for (let i = 0; i < species.length; i++) seed = (seed * 31 + species.charCodeAt(i)) >>> 0;
  const rand = seededRand(seed);

  const w = 512;
  const h = 256;
  const [c, ctx] = makeCanvas(w, h);
  const [hc, hctx] = makeCanvas(w, h);
  const [rc, rctx] = makeCanvas(w, h);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, w, h);
  const isShiny = sp.archetype === 'carp' || sp.archetype === 'arowana';
  rctx.fillStyle = isShiny ? '#3a3a3a' : '#585858';
  rctx.fillRect(0, 0, w, h);

  // Realistic dorsal-to-ventral countershading gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, shadeRgb(bodyRgb, 0.56));
  grad.addColorStop(0.28, shadeRgb(bodyRgb, 0.88));
  grad.addColorStop(0.56, shadeRgb(bodyRgb, 1.12));
  grad.addColorStop(0.8, shadeRgb(bellyRgb, 0.96));
  grad.addColorStop(1, shadeRgb(bellyRgb, 1.06));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Species-specific surface patterns
  if (pattern === 'bars' || pattern === 'ocellus') {
    const barCount = sp.id === 'sebarau' ? 1 : sp.id === 'peacock_bass' ? 3 : 6;
    for (let i = 0; i < barCount; i++) {
      const bx =
        sp.id === 'sebarau'
          ? w * 0.48
          : sp.id === 'peacock_bass'
            ? w * (0.34 + i * 0.19)
            : w * (0.18 + i * 0.125);
      const bw = sp.id === 'sebarau' ? 26 : sp.id === 'peacock_bass' ? 19 : 14;
      const bh = sp.id === 'sebarau' ? 92 : 112;
      ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${sp.id === 'tengalan' ? 0.45 : 0.78})`;
      ctx.beginPath();
      ctx.ellipse(bx, 90, bw, bh * 0.65, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pattern === 'ocellus') {
      if (sp.id === 'belida') {
        // Row of iconic white-rimmed black spots along Belida's tail flank
        for (let k = 0; k < 5; k++) {
          const ox = w * (0.58 + k * 0.085);
          const oy = h * (0.64 - k * 0.02);
          ctx.fillStyle = '#f2f5f4';
          ctx.beginPath();
          ctx.arc(ox, oy, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#14181a';
          ctx.beginPath();
          ctx.arc(ox, oy, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Iconic Peacock Bass caudal tail eye-spot (gold ring + obsidian dot)
        const ox = w * 0.88;
        const oy = h * 0.48;
        ctx.fillStyle = '#f2cc4b';
        ctx.beginPath();
        ctx.arc(ox, oy, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141410';
        ctx.beginPath();
        ctx.arc(ox, oy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(218,164,52,0.24)';
        ctx.fillRect(0, 74, w * 0.82, 92);
      }
    }
  } else if (sp.id === 'arapaima') {
    // Crimson-edged armored giant scales along posterior half
    const rGrad = ctx.createLinearGradient(w * 0.42, 0, w, 0);
    rGrad.addColorStop(0, 'rgba(204,47,38,0)');
    rGrad.addColorStop(1, 'rgba(212,52,36,0.58)');
    ctx.fillStyle = rGrad;
    ctx.fillRect(w * 0.42, 0, w * 0.58, h);
  } else if (sp.id === 'pacu') {
    const pGrad = ctx.createLinearGradient(0, h * 0.52, 0, h);
    pGrad.addColorStop(0, 'rgba(224,96,64,0)');
    pGrad.addColorStop(1, 'rgba(216,74,42,0.68)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(0, h * 0.52, w, h * 0.48);
  } else if (pattern === 'stripes') {
    const lineCount = sp.id === 'temoleh' ? 6 : sp.id === 'patin_siam' ? 2 : 3;
    for (let i = 0; i < lineCount; i++) {
      const ly = sp.id === 'temoleh' ? 42 + i * 24 : 78 + i * 32;
      const thick = sp.id === 'toman' ? 20 : 9;
      ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${sp.id === 'patin_siam' ? 0.56 : 0.78})`;
      ctx.fillRect(0, ly, w, thick);
    }
    if (sp.id === 'toman') {
      // Bright emerald-teal flank flash characteristic of adult giant snakehead
      ctx.fillStyle = 'rgba(42,102,108,0.28)';
      ctx.fillRect(0, 56, w, 92);
    }
  } else if (pattern === 'mottled') {
    for (let x = 14; x < w; x += sp.id === 'keli_afrika' ? 26 : 36) {
      ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.72)`;
      ctx.beginPath();
      ctx.ellipse(x, 76 + Math.sin(x * 0.2) * 14, 15, 50, 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.52)`;
      ctx.beginPath();
      ctx.ellipse(x + 15, 148, 12, 36, -0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    if (sp.id === 'keli_afrika') {
      for (let i = 0; i < 420; i++) {
        ctx.fillStyle = rand() < 0.5 ? 'rgba(26,28,24,0.45)' : 'rgba(130,132,118,0.24)';
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * 190, 2 + rand() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'smooth') {
    // Sleek scaleless catfish lateral line & golden/silver sheen
    ctx.fillStyle = `rgba(${Math.round(bodyRgb[0] * 0.4)},${Math.round(bodyRgb[1] * 0.4)},${Math.round(bodyRgb[2] * 0.4)},0.48)`;
    ctx.fillRect(0, 114, w, 8);
    ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},0.24)`;
    ctx.fillRect(0, 123, w, 6);
    for (let i = 0; i < 520; i++) {
      const x = rand() * w;
      const y = rand() * 175;
      ctx.fillStyle = `rgba(26,26,22,${0.06 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, 1.5 + rand() * 3.5, 0, Math.PI * 2);
      ctx.fill();
      hctx.fillStyle = 'rgba(155,155,155,0.14)';
      hctx.beginPath();
      hctx.arc(x, y, 2, 0, Math.PI * 2);
      hctx.fill();
    }
    if (sp.id === 'baung_ekor_merah') {
      // Subtle crimson blush toward the caudal peduncle
      const rGrad = ctx.createLinearGradient(w * 0.65, 0, w, 0);
      rGrad.addColorStop(0, 'rgba(204,47,38,0)');
      rGrad.addColorStop(1, 'rgba(204,47,38,0.68)');
      ctx.fillStyle = rGrad;
      ctx.fillRect(w * 0.65, 0, w * 0.35, h);
    }
  }

  // Kelabau distinctive dark operculum blotch
  if (sp.id === 'kelabau') {
    ctx.fillStyle = 'rgba(24,28,24,0.72)';
    ctx.beginPath();
    ctx.ellipse(w * 0.27, 108, 16, 42, 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Overlapping metallic scales bump map for scaly species
  if (pattern === 'scales' || sp.archetype === 'carp' || sp.archetype === 'arowana' || sp.archetype === 'gourami' || sp.archetype === 'tilapia' || sp.archetype === 'predator_bass') {
    const stepX = sp.archetype === 'arowana' ? 32 : sp.archetype === 'carp' ? 22 : 18;
    const stepY = sp.archetype === 'arowana' ? 26 : sp.archetype === 'carp' ? 18 : 15;
    for (let y = 0; y < h + stepY; y += stepY) {
      const row = Math.round(y / stepY);
      const ox = row % 2 === 0 ? 0 : stepX * 0.5;
      for (let x = -stepX; x < w + stepX; x += stepX) {
        const sx = x + ox;
        const rad = stepX * 0.58;
        const scGrad = ctx.createRadialGradient(sx - 2, y - 2, 1, sx, y, rad);
        scGrad.addColorStop(0, sp.id === 'kelisa' ? 'rgba(255,235,148,0.48)' : 'rgba(255,255,255,0.28)');
        scGrad.addColorStop(0.7, 'rgba(180,190,185,0.06)');
        scGrad.addColorStop(1, `rgba(${Math.round(bodyRgb[0] * 0.35)},${Math.round(bodyRgb[1] * 0.35)},${Math.round(bodyRgb[2] * 0.35)},0.48)`);
        ctx.fillStyle = scGrad;
        ctx.beginPath();
        ctx.arc(sx, y, rad, -Math.PI * 0.54, Math.PI * 0.54);
        ctx.fill();

        hctx.strokeStyle = 'rgba(42,42,42,0.82)';
        hctx.lineWidth = sp.archetype === 'arowana' ? 2.6 : 1.9;
        hctx.fillStyle = 'rgba(188,188,188,0.34)';
        hctx.beginPath();
        hctx.arc(sx, y, rad * 0.9, -Math.PI * 0.52, Math.PI * 0.52);
        hctx.fill();
        hctx.stroke();

        rctx.fillStyle = rand() < 0.5 ? '#262626' : '#4a4a4a';
        rctx.beginPath();
        rctx.arc(sx, y, rad * 0.78, -Math.PI * 0.5, Math.PI * 0.5);
        rctx.fill();
      }
    }
    // Subtle lateral golden/silver sheen
    ctx.fillStyle = `rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${sp.id === 'kelisa' ? 0.24 : 0.14})`;
    ctx.fillRect(0, 74, w, 62);
  } else if (sp.archetype === 'snakehead') {
    for (let y = 0; y < h; y += 13) {
      const ox = ((y / 13) | 0) % 2 === 0 ? 0 : 8;
      for (let x = -8; x < w + 8; x += 16) {
        hctx.strokeStyle = 'rgba(54,54,54,0.6)';
        hctx.lineWidth = 1.6;
        hctx.beginPath();
        hctx.arc(x + ox, y, 8.5, -Math.PI * 0.45, Math.PI * 0.45);
        hctx.stroke();
      }
    }
  }

  const result: PbrTextureSet = {
    map: finalizeTexture(c, 1, 1, true, anisotropy),
    normalMap: heightCanvasToNormalMap(hc, 2.0, 1, 1, anisotropy),
    roughnessMap: finalizeTexture(rc, 1, 1, false, anisotropy),
  };
  fishPbrCache.set(cacheKey, result);
  return result;
}

export function createFishSkinTexture(species: FishSpeciesId, anisotropy = 4): THREE.CanvasTexture {
  return createFishPbrTextures(species, anisotropy).map;
}


export function createSoftShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.58)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.24)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
