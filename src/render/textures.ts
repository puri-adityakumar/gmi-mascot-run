import * as THREE from 'three';

/**
 * High-craft procedural PBR texture & normal/roughness map synthesizer.
 * Generates smooth, anti-aliased multi-layered surface textures with Sobel
 * height-to-normal conversion so every material responds realistically to light.
 */

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

export function configureTexture(
  tex: THREE.Texture,
  anisotropy: number,
  isColor = true,
  repeatX = 1,
  repeatY = 1
): THREE.Texture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic fast pseudo-random for repeatable organic surface grain */
function hash2(x: number, y: number, seed = 1): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Smooth 2D value noise for organic stone, wood, plaster, and cloud detail */
function valueNoise2D(x: number, y: number, seed = 1): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 3, seed = 1): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += valueNoise2D(x * freq, y * freq, seed + i * 17) * amp;
    freq *= 2.02;
    amp *= 0.5;
  }
  return v;
}

/**
 * Converts a grayscale height canvas into a crisp tangent-space Normal Map
 * using a Sobel filter (linear color space).
 */
export function heightCanvasToNormalTex(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  aniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [out, outCtx] = makeCanvas(w, h);
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(dstImg, 0, 0);
  return configureTexture(
    new THREE.CanvasTexture(out),
    aniso,
    false,
    repeatX,
    repeatY
  ) as THREE.CanvasTexture;
}

/**
 * Draws the authoritative GMI Cloud stepped emblem onto a 2D canvas context.
 */
export function drawGmiEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;

  const u = scale / 6;
  const r = u * 0.16;

  const block = (col: number, row: number, w: number, h: number) => {
    const x = (col - 3) * u;
    const y = (row - 2) * u;
    ctx.beginPath();
    ctx.roundRect(x, y, w * u, h * u, r);
    ctx.fill();
  };

  // Left stepped C-body
  block(2, 0, 2, 1);
  block(1, 1, 2, 1);
  block(0, 1.5, 2, 1);
  block(1, 2, 2, 1);
  block(2, 3, 2, 1);
  // Right detached L-bracket pixel
  block(4.15, 1.5, 1.85, 0.9);
  block(4.15, 1.5, 0.95, 1.7);

  ctx.restore();
}

export interface PbrMapSet {
  map: THREE.CanvasTexture;
  normalMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export function createProceduralEmblemTex(color: string, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  drawGmiEmblem(ctx, 128, 128, 195, color);
  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Soft radial glow sprite for coins, shields, lanterns, and lamps */
export function createGlowSpriteTex(innerHex: string, midHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.28, midHex);
  grad.addColorStop(0.65, 'rgba(180,225,60,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Matte collectible ivory resin texture + subtle organic micro-grain normal map */
export function createIvoryBoneMaps(aniso: number): PbrMapSet {
  const w = 256;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  aCtx.fillStyle = '#eee7dc';
  aCtx.fillRect(0, 0, w, w);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, w, w);

  const aImg = aCtx.getImageData(0, 0, w, w);
  const hImg = hCtx.getImageData(0, 0, w, w);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.08, y * 0.08, 3, 11);
      const fine = hash2(x, y, 23);
      const idx = (y * w + x) * 4;
      const shade = (n - 0.5) * 14 + (fine - 0.5) * 6;
      aImg.data[idx] = Math.min(255, Math.max(0, 238 + shade));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, 231 + shade));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, 219 + shade));
      aImg.data[idx + 3] = 255;

      const hv = Math.min(255, Math.max(0, 128 + (n - 0.5) * 32 + (fine - 0.5) * 26));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 2, 2) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 0.65, aniso, 2, 2),
  };
}

/** Realistic black cotton twill baseball cap weave + normal map */
export function createCottonTwillMaps(aniso: number): PbrMapSet {
  const w = 256;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  aCtx.fillStyle = '#1b1d21';
  aCtx.fillRect(0, 0, w, w);
  hCtx.fillStyle = '#707070';
  hCtx.fillRect(0, 0, w, w);

  // Diagonal cotton twill ribs
  for (let i = -w; i < w * 2; i += 4) {
    aCtx.strokeStyle = 'rgba(255,255,255,0.055)';
    aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i + w, w);
    aCtx.stroke();

    hCtx.strokeStyle = '#a8a8a8';
    hCtx.lineWidth = 1.5;
    hCtx.beginPath();
    hCtx.moveTo(i, 0);
    hCtx.lineTo(i + w, w);
    hCtx.stroke();
  }
  // Subtle cross thread weave
  for (let y = 0; y < w; y += 4) {
    aCtx.fillStyle = 'rgba(0,0,0,0.09)';
    aCtx.fillRect(0, y, w, 1);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 4, 4) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.4, aniso, 4, 4),
  };
}

/** Intricate miniature GPU PCB chest display with copper traces, SMD pads, gold QFN pins & GMI chip */
export function createChestPcbTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#14171a';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle substrate grid
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let p = 0; p < 512; p += 16) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
  }

  // Fine copper/gold routed traces
  ctx.strokeStyle = '#8b773c';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const y = 30 + i * 29;
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(118, y);
    ctx.lineTo(148, y + (i % 2 === 0 ? 12 : -12));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(496, y);
    ctx.lineTo(394, y);
    ctx.lineTo(364, y + (i % 2 === 0 ? -12 : 12));
    ctx.stroke();
  }

  // Tiny gold SMD capacitors & vias around edges
  for (let i = 0; i < 10; i++) {
    const y = 46 + i * 44;
    ctx.fillStyle = '#d4b254';
    ctx.fillRect(36, y, 22, 10);
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(42, y, 10, 10);

    ctx.fillStyle = '#d4b254';
    ctx.fillRect(454, y, 22, 10);
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(460, y, 10, 10);
  }

  // Machined metallic bezel around central GPU die
  ctx.fillStyle = '#101215';
  ctx.strokeStyle = '#535a66';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(122, 122, 268, 268, 20);
  ctx.fill();
  ctx.stroke();

  // Gold QFN pin rows
  ctx.fillStyle = '#e2be58';
  for (let i = 0; i < 11; i++) {
    const off = 144 + i * 21;
    ctx.fillRect(off, 102, 10, 18);
    ctx.fillRect(off, 392, 10, 18);
    ctx.fillRect(102, off, 18, 10);
    ctx.fillRect(392, off, 18, 10);
  }

  // Glowing lime status LED indicators
  ctx.fillStyle = '#b4ee32';
  ctx.fillRect(68, 56, 26, 12);
  ctx.fillRect(418, 56, 26, 12);
  ctx.fillRect(190, 444, 132, 14);
  ctx.fillStyle = '#ecff9a';
  ctx.fillRect(202, 447, 108, 8);

  // Crisp glowing white GMI emblem at center of die
  ctx.shadowColor = 'rgba(255,255,255,0.65)';
  ctx.shadowBlur = 14;
  drawGmiEmblem(ctx, 256, 256, 154, '#ffffff');
  ctx.shadowBlur = 0;

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Sunlit weathered Japanese street asphalt (albedo + normal + roughness) */
export function createAsphaltMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);
  const [roughC, rCtx] = makeCanvas(w, w);

  const aImg = aCtx.createImageData(w, w);
  const hImg = hCtx.createImageData(w, w);
  const rImg = rCtx.createImageData(w, w);

  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const broad = fbm(x * 0.018, y * 0.018, 3, 5);
      const grit = hash2(x, y, 9);
      const wearBand =
        Math.exp(-Math.pow((y - 165) / 48, 2)) + Math.exp(-Math.pow((y - 345) / 48, 2));
      const base = 60 + (broad - 0.5) * 26 + (grit - 0.5) * 20 + wearBand * 12;

      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, base + 2));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, base + 3));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, base + 7));
      aImg.data[idx + 3] = 255;

      const hv = Math.min(255, Math.max(0, 128 + (grit - 0.5) * 110 + (broad - 0.5) * 40));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      // Wheel tracks slightly smoother/glossier in warm afternoon sunlight
      const rv = Math.min(255, Math.max(120, 224 - wearBand * 42 + (grit - 0.5) * 24));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle dark wet-gutter edge shadow strips
  const topGrad = aCtx.createLinearGradient(0, 0, 0, 48);
  topGrad.addColorStop(0, 'rgba(18,20,24,0.65)');
  topGrad.addColorStop(1, 'rgba(18,20,24,0)');
  aCtx.fillStyle = topGrad;
  aCtx.fillRect(0, 0, w, 48);

  const botGrad = aCtx.createLinearGradient(0, w - 48, 0, w);
  botGrad.addColorStop(0, 'rgba(18,20,24,0)');
  botGrad.addColorStop(1, 'rgba(18,20,24,0.65)');
  aCtx.fillStyle = botGrad;
  aCtx.fillRect(0, w - 48, w, 48);

  // Crisp double-slash lime runner guide markings (referencing 05-side-view-gameplay.png)
  aCtx.fillStyle = '#cbe442';
  for (const dx of [64, 320]) {
    aCtx.beginPath();
    aCtx.moveTo(dx, 444);
    aCtx.lineTo(dx + 34, 444);
    aCtx.lineTo(dx + 46, 424);
    aCtx.lineTo(dx + 12, 424);
    aCtx.closePath();
    aCtx.fill();

    aCtx.beginPath();
    aCtx.moveTo(dx + 44, 444);
    aCtx.lineTo(dx + 78, 444);
    aCtx.lineTo(dx + 90, 424);
    aCtx.lineTo(dx + 56, 424);
    aCtx.closePath();
    aCtx.fill();
  }

  // Soft weathered sunlit white traffic line
  aCtx.fillStyle = 'rgba(235,238,242,0.42)';
  aCtx.fillRect(20, 248, 175, 11);
  aCtx.fillRect(276, 248, 175, 11);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 4, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.35, aniso, 4, 1),
    roughnessMap: configureTexture(
      new THREE.CanvasTexture(roughC),
      aniso,
      false,
      4,
      1
    ) as THREE.CanvasTexture,
  };
}

/** Mossy cut Japanese stone retaining curb (ishigaki — matching 05-side-view-gameplay.png foreground!) */
export function createMossyStoneMaps(aniso: number): PbrMapSet {
  const w = 512;
  const h = 256;
  const [albedoC, aCtx] = makeCanvas(w, h);
  const [heightC, hCtx] = makeCanvas(w, h);

  aCtx.fillStyle = '#393733';
  aCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#202020';
  hCtx.fillRect(0, 0, w, h);

  // Two staggered rows of beveled ashlar granite stone blocks
  const rows = [
    { y: 6, bh: 112, widths: [122, 146, 116, 118] },
    { y: 126, bh: 122, widths: [90, 134, 152, 128] },
  ];

  rows.forEach((row, rIdx) => {
    let x = 4;
    row.widths.forEach((bw, cIdx) => {
      const tone = 88 + ((rIdx * 19 + cIdx * 23) % 26);
      const grad = aCtx.createLinearGradient(x, row.y, x, row.y + row.bh);
      grad.addColorStop(0, `rgb(${tone + 12},${tone + 10},${tone + 6})`);
      grad.addColorStop(0.65, `rgb(${tone},${tone - 2},${tone - 6})`);
      grad.addColorStop(1, `rgb(${tone - 22},${tone - 24},${tone - 26})`);
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.roundRect(x, row.y, bw - 8, row.bh, 6);
      aCtx.fill();

      // Stone speckle & subtle weathering
      for (let s = 0; s < 140; s++) {
        const sx = x + 4 + ((s * 53 + cIdx * 31) % Math.max(8, bw - 16));
        const sy = row.y + 4 + ((s * 89 + rIdx * 41) % Math.max(8, row.bh - 8));
        aCtx.fillStyle = s % 2 === 0 ? 'rgba(255,250,240,0.07)' : 'rgba(18,16,12,0.18)';
        aCtx.fillRect(sx, sy, 4, 3);
      }

      // Raised stone height block
      hCtx.fillStyle = '#d4d4d4';
      hCtx.beginPath();
      hCtx.roundRect(x + 2, row.y + 2, bw - 12, row.bh - 4, 6);
      hCtx.fill();

      // Natural soft olive-moss tucked along mortar seams
      if ((rIdx + cIdx) % 2 === 0) {
        aCtx.fillStyle = 'rgba(78,104,50,0.62)';
        aCtx.beginPath();
        aCtx.ellipse(x + bw * 0.45, row.y + row.bh - 3, 28, 8, 0, 0, Math.PI * 2);
        aCtx.fill();
      }
      x += bw;
    });
  });

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 5, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 2.2, aniso, 5, 1),
  };
}

/** Rich Japanese Machiya aged cedar wood planks (albedo + normal) */
export function createCedarWoodMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  aCtx.fillStyle = '#3f2d20';
  aCtx.fillRect(0, 0, w, w);
  hCtx.fillStyle = '#404040';
  hCtx.fillRect(0, 0, w, w);

  const planks = 8;
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    const baseR = 82 + ((p * 17) % 18);
    const baseG = 58 + ((p * 11) % 14);
    const baseB = 41 + ((p * 7) % 10);
    aCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    aCtx.fillRect(x + 2, 0, pw - 4, w);
    hCtx.fillStyle = '#c8c8c8';
    hCtx.fillRect(x + 3, 0, pw - 6, w);

    // Fine vertical wood grain fibers
    for (let g = 0; g < 18; g++) {
      const gx = x + 4 + ((g * 19 + p * 7) % (pw - 8));
      aCtx.fillStyle = g % 2 === 0 ? 'rgba(32,18,10,0.22)' : 'rgba(135,102,72,0.12)';
      aCtx.fillRect(gx, 0, 2, w);
      hCtx.fillStyle = g % 2 === 0 ? '#a2a2a2' : '#dedede';
      hCtx.fillRect(gx, 0, 2, w);
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 2, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.8, aniso, 2, 1),
  };
}

/** Corrugated Japanese kawara clay roof tiles (albedo + normal + specular sheen) */
export function createKawaraRoofMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  const cols = 12;
  const rows = 8;
  const cw = w / cols;
  const rh = w / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;

      // Curved semi-cylindrical clay tile shading
      const grad = aCtx.createLinearGradient(x, y, x + cw, y);
      grad.addColorStop(0, '#22262c');
      grad.addColorStop(0.35, '#464d58');
      grad.addColorStop(0.55, '#59616e');
      grad.addColorStop(0.88, '#2d323b');
      grad.addColorStop(1, '#181b20');
      aCtx.fillStyle = grad;
      aCtx.fillRect(x, y, cw, rh);

      // Horizontal overlap shadow at bottom of each tile course
      const vGrad = aCtx.createLinearGradient(0, y + rh - 12, 0, y + rh);
      vGrad.addColorStop(0, 'rgba(10,12,15,0)');
      vGrad.addColorStop(1, 'rgba(10,12,15,0.65)');
      aCtx.fillStyle = vGrad;
      aCtx.fillRect(x, y + rh - 12, cw, 12);

      // Matching arched height profile for normal map
      const hGrad = hCtx.createLinearGradient(x, y, x + cw, y);
      hGrad.addColorStop(0, '#282828');
      hGrad.addColorStop(0.5, '#f0f0f0');
      hGrad.addColorStop(1, '#282828');
      hCtx.fillStyle = hGrad;
      hCtx.fillRect(x, y, cw, rh - 4);
      hCtx.fillStyle = '#141414';
      hCtx.fillRect(x, y + rh - 4, cw, 4);
    }
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 3, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 2.5, aniso, 3, 1),
  };
}

/** Cozy glowing Japanese shoji lattice window with warm depth & interior bokeh silhouettes */
export function createShojiWindowTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);

  // Warm sunlit/lantern-lit interior amber gradient
  const bg = ctx.createRadialGradient(256, 150, 24, 256, 160, 290);
  bg.addColorStop(0, '#ffdfa0');
  bg.addColorStop(0.45, '#e8a956');
  bg.addColorStop(0.85, '#9d6432');
  bg.addColorStop(1, '#59371d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);

  // Subtle warm interior shelf / hanging lamp silhouette depth
  ctx.fillStyle = 'rgba(85,48,20,0.28)';
  ctx.fillRect(40, 200, 430, 18);
  ctx.fillRect(110, 145, 70, 55);
  ctx.fillRect(320, 130, 88, 70);
  ctx.fillStyle = 'rgba(255,244,210,0.45)';
  ctx.beginPath();
  ctx.arc(256, 92, 38, 0, Math.PI * 2);
  ctx.fill();

  // Traditional fine dark-cedar wooden lattice (kumiko / koshi)
  ctx.fillStyle = '#332318';
  for (let x = 0; x <= 512; x += 64) {
    ctx.fillRect(x - 4, 0, 8, 320);
  }
  for (let y = 0; y <= 320; y += 64) {
    ctx.fillRect(0, y - 4, 512, 8);
  }
  // Heavier frame border
  ctx.strokeStyle = '#241810';
  ctx.lineWidth = 18;
  ctx.strokeRect(0, 0, 512, 320);

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Architectural poured concrete wall (uchippanashi) with GMI Cloud // GPU Infrastructure */
export function createConcreteWallMaps(aniso: number): PbrMapSet {
  const w = 512;
  const h = 256;
  const [albedoC, aCtx] = makeCanvas(w, h);
  const [heightC, hCtx] = makeCanvas(w, h);

  const aImg = aCtx.createImageData(w, h);
  const hImg = hCtx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.025, y * 0.025, 3, 31);
      const grit = hash2(x, y, 47);
      const base = 186 + (n - 0.5) * 28 + (grit - 0.5) * 12;
      const bottomWeather = Math.max(0, (y - 190) / 66) * 28;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.max(0, Math.min(255, base - bottomWeather + 3));
      aImg.data[idx + 1] = Math.max(0, Math.min(255, base - bottomWeather));
      aImg.data[idx + 2] = Math.max(0, Math.min(255, base - bottomWeather - 5));
      aImg.data[idx + 3] = 255;

      const hv = Math.max(0, Math.min(255, 128 + (n - 0.5) * 48 + (grit - 0.5) * 32));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  // Architectural formwork panel seams & tie-rod dimples
  aCtx.strokeStyle = 'rgba(70,68,62,0.3)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(0, 128);
  aCtx.lineTo(w, 128);
  aCtx.moveTo(256, 0);
  aCtx.lineTo(256, h);
  aCtx.stroke();

  aCtx.fillStyle = 'rgba(60,58,54,0.45)';
  for (const tx of [48, 208, 304, 464]) {
    for (const ty of [42, 214]) {
      aCtx.beginPath();
      aCtx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      aCtx.fill();
    }
  }

  // Crisp GMI Cloud // GPU Infrastructure architectural wall graphic
  drawGmiEmblem(aCtx, 108, 114, 92, '#222428');
  aCtx.fillStyle = '#222428';
  aCtx.font = '700 46px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  aCtx.fillText('GMI Cloud', 178, 118);

  aCtx.fillStyle = '#a6c42e';
  aCtx.beginPath();
  aCtx.moveTo(180, 160);
  aCtx.lineTo(188, 160);
  aCtx.lineTo(196, 140);
  aCtx.lineTo(188, 140);
  aCtx.closePath();
  aCtx.fill();
  aCtx.beginPath();
  aCtx.moveTo(194, 160);
  aCtx.lineTo(202, 160);
  aCtx.lineTo(210, 140);
  aCtx.lineTo(202, 140);
  aCtx.closePath();
  aCtx.fill();

  aCtx.fillStyle = '#383b40';
  aCtx.font = '500 24px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  aCtx.fillText('GPU Infrastructure', 218, 158);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.2, aniso),
  };
}

/** Natural linen noren shop curtain with soft fabric drape shading */
export function createNorenTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 200);
  const bg = ctx.createLinearGradient(0, 0, 0, 200);
  bg.addColorStop(0, '#dbd4c6');
  bg.addColorStop(0.16, '#f0ebe0');
  bg.addColorStop(0.85, '#e8e2d5');
  bg.addColorStop(1, '#cfc8b8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 200);

  // Subtle vertical linen drape folds
  for (let x = 0; x < 512; x += 48) {
    const fold = ctx.createLinearGradient(x, 0, x + 48, 0);
    fold.addColorStop(0, 'rgba(40,35,28,0.06)');
    fold.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    fold.addColorStop(1, 'rgba(40,35,28,0.06)');
    ctx.fillStyle = fold;
    ctx.fillRect(x, 0, 48, 200);
  }

  // Noren panel slits
  ctx.fillStyle = '#282018';
  ctx.fillRect(170, 50, 5, 150);
  ctx.fillRect(340, 50, 5, 150);

  drawGmiEmblem(ctx, 114, 102, 74, '#1c1e22');
  ctx.fillStyle = '#1c1e22';
  ctx.font = '700 42px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('GMI Cloud', 176, 104);

  // Lime double-slash accent
  ctx.fillStyle = '#a8c82e';
  for (const sx of [414, 430]) {
    ctx.beginPath();
    ctx.moveTo(sx, 120);
    ctx.lineTo(sx + 8, 120);
    ctx.lineTo(sx + 16, 86);
    ctx.lineTo(sx + 8, 86);
    ctx.closePath();
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Ribbed chōchin paper lantern texture with subtle GMI emblem */
export function createLanternTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#e8cfa0');
  grad.addColorStop(0.5, '#fff5dc');
  grad.addColorStop(1, '#e8cfa0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Horizontal bamboo hoop ribs
  ctx.strokeStyle = 'rgba(130,96,52,0.34)';
  ctx.lineWidth = 3;
  for (let y = 24; y < 256; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  drawGmiEmblem(ctx, 256, 128, 92, '#22201c');
  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Chamfered wooden shipping crate with iron bolts, woodgrain normal & GMI stencil */
export function createWoodCrateMaps(aniso: number): PbrMapSet {
  const w = 256;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  aCtx.fillStyle = '#9c744c';
  aCtx.fillRect(0, 0, w, w);
  hCtx.fillStyle = '#909090';
  hCtx.fillRect(0, 0, w, w);

  // Horizontal planks with wood grain
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    aCtx.fillStyle = row % 2 === 0 ? '#a67d53' : '#936c45';
    aCtx.fillRect(0, y, w, 61);
    aCtx.fillStyle = '#4a331d';
    aCtx.fillRect(0, y + 61, w, 3);
    hCtx.fillStyle = '#303030';
    hCtx.fillRect(0, y + 61, w, 3);

    for (let g = 0; g < 10; g++) {
      aCtx.fillStyle = g % 2 === 0 ? 'rgba(55,36,18,0.18)' : 'rgba(210,175,130,0.12)';
      aCtx.fillRect(0, y + 5 + g * 6, w, 2);
    }
  }

  // Outer perimeter timber frame & diagonal brace (raised in heightmap)
  aCtx.strokeStyle = '#7c5937';
  aCtx.lineWidth = 26;
  aCtx.strokeRect(13, 13, w - 26, w - 26);
  hCtx.strokeStyle = '#dcdcdc';
  hCtx.lineWidth = 26;
  hCtx.strokeRect(13, 13, w - 26, w - 26);

  aCtx.strokeStyle = '#87633f';
  aCtx.lineWidth = 22;
  aCtx.beginPath();
  aCtx.moveTo(24, w - 24);
  aCtx.lineTo(w - 24, 24);
  aCtx.stroke();
  hCtx.strokeStyle = '#cccccc';
  hCtx.lineWidth = 22;
  hCtx.beginPath();
  hCtx.moveTo(24, w - 24);
  hCtx.lineTo(w - 24, 24);
  hCtx.stroke();

  // Dark GMI emblem stencil + crisp lime double-slash shipping marks
  drawGmiEmblem(aCtx, 110, 92, 68, '#231e19');
  aCtx.fillStyle = '#c2dc38';
  for (const sx of [150, 178]) {
    aCtx.beginPath();
    aCtx.moveTo(sx, 208);
    aCtx.lineTo(sx + 18, 208);
    aCtx.lineTo(sx + 32, 184);
    aCtx.lineTo(sx + 14, 184);
    aCtx.closePath();
    aCtx.fill();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.9, aniso),
  };
}

/** Industrial caution chevron hazard stripe */
export function createHazardStripeTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#d4c83a';
  for (let x = -128; x < 384; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 24, 128);
    ctx.lineTo(x + 64, 0);
    ctx.lineTo(x + 40, 0);
    ctx.closePath();
    ctx.fill();
  }
  return configureTexture(new THREE.CanvasTexture(c), aniso, true, 2, 1) as THREE.CanvasTexture;
}

/** High-density GPU Server Rack blade front face (albedo + normal + glowing LEDs) */
export function createServerRackFaceMaps(aniso: number): PbrMapSet {
  const [albedoC, aCtx] = makeCanvas(256, 512);
  const [heightC, hCtx] = makeCanvas(256, 512);

  aCtx.fillStyle = '#14171b';
  aCtx.fillRect(0, 0, 256, 512);
  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, 256, 512);

  for (let row = 0; row < 12; row++) {
    const y = 10 + row * 41;
    aCtx.fillStyle = '#20242a';
    aCtx.fillRect(12, y, 232, 35);
    hCtx.fillStyle = '#c0c0c0';
    hCtx.fillRect(12, y, 232, 35);

    // Recessed mesh airflow slots
    aCtx.fillStyle = '#0d0f12';
    hCtx.fillStyle = '#242424';
    for (let x = 22; x < 176; x += 7) {
      aCtx.fillRect(x, y + 6, 4, 23);
      hCtx.fillRect(x, y + 6, 4, 23);
    }

    // Dual latch handles
    aCtx.fillStyle = '#484e58';
    aCtx.fillRect(184, y + 5, 8, 25);

    // Crisp lime & warm-amber status LEDs
    aCtx.fillStyle = row % 3 === 0 ? '#b6f034' : row % 4 === 1 ? '#e2c44c' : '#58943c';
    aCtx.fillRect(200, y + 10, 12, 5);
    aCtx.fillStyle = '#d4dce6';
    aCtx.fillRect(218, y + 10, 16, 5);
    aCtx.fillStyle = '#6da838';
    aCtx.fillRect(200, y + 20, 24, 4);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.5, aniso),
  };
}

/** Branded end-cap GPU cluster monolith panel (GMI Cloud / A1 / GPU Cluster) */
export function createRackEndcapTex(aniso: number, label = 'A1'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#32363f';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 504);

  drawGmiEmblem(ctx, 128, 86, 108, '#f5f5f5');
  ctx.fillStyle = '#f2f4f7';
  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GMI Cloud', 128, 162);

  ctx.fillStyle = '#b8e038';
  ctx.fillRect(58, 186, 140, 7);

  ctx.fillStyle = '#e2e6ec';
  ctx.font = '800 54px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(label, 128, 256);

  ctx.fillStyle = '#9aa2ae';
  ctx.font = '500 21px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('GPU Cluster', 128, 304);
  ctx.fillText('Training', 128, 338);
  ctx.fillText('Inference', 128, 372);
  ctx.fillText('Agent Runtime', 128, 406);

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Glossy industrial GPU facility epoxy floor (albedo + normal + specular streak roughness) */
export function createFacilityFloorMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);
  const [roughC, rCtx] = makeCanvas(w, w);

  const aImg = aCtx.createImageData(w, w);
  const hImg = hCtx.createImageData(w, w);
  const rImg = rCtx.createImageData(w, w);

  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.015, y * 0.015, 3, 61);
      const streak = fbm(x * 0.008, y * 0.04, 2, 71);
      const base = 98 + (n - 0.5) * 24 + (streak - 0.5) * 14;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, base));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, base + 4));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, base + 9));
      aImg.data[idx + 3] = 255;

      const hv = Math.min(255, Math.max(0, 128 + (n - 0.5) * 32));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      // Polished epoxy floor with realistic gloss variation
      const rv = Math.min(255, Math.max(40, 82 + (streak - 0.5) * 68));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle reflected ceiling light sheen band down center aisle
  const sheen = aCtx.createLinearGradient(0, 150, 0, 362);
  sheen.addColorStop(0, 'rgba(220,235,255,0)');
  sheen.addColorStop(0.5, 'rgba(225,240,255,0.16)');
  sheen.addColorStop(1, 'rgba(220,235,255,0)');
  aCtx.fillStyle = sheen;
  aCtx.fillRect(0, 150, w, 212);

  // Concrete expansion seams
  aCtx.strokeStyle = 'rgba(28,32,38,0.42)';
  aCtx.lineWidth = 3;
  aCtx.strokeRect(2, 2, w - 4, w - 4);
  aCtx.beginPath();
  aCtx.moveTo(256, 0);
  aCtx.lineTo(256, w);
  aCtx.stroke();

  // Safety yellow borders + crisp white lane dashes + lime chevrons
  aCtx.fillStyle = '#e0b932';
  aCtx.fillRect(0, 28, w, 13);
  aCtx.fillRect(0, w - 41, w, 13);

  aCtx.fillStyle = 'rgba(244,247,252,0.72)';
  aCtx.fillRect(36, 250, 148, 11);
  aCtx.fillRect(292, 250, 148, 11);

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 4, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 0.7, aniso, 4, 1),
    roughnessMap: configureTexture(
      new THREE.CanvasTexture(roughC),
      aniso,
      false,
      4,
      1
    ) as THREE.CanvasTexture,
  };
}

/** Oiled warm oak electronics lab workbench wood (albedo + normal + satin roughness) */
export function createOakWorkbenchMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);
  const [roughC, rCtx] = makeCanvas(w, w);

  const aImg = aCtx.createImageData(w, w);
  const hImg = hCtx.createImageData(w, w);
  const rImg = rCtx.createImageData(w, w);

  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      // Flowing horizontal oak woodgrain rings
      const warp = fbm(x * 0.008, y * 0.025, 3, 83) * 14;
      const ring = Math.sin((y * 0.19 + warp) * 1.4) * 0.5 + 0.5;
      const fine = fbm(x * 0.02, y * 0.16, 2, 91);
      const plankIdx = Math.floor(y / 128);
      const plankTint = ((plankIdx * 13) % 16) - 8;

      const grain = ring * 0.65 + fine * 0.35;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = Math.min(255, Math.max(0, 118 + grain * 42 + plankTint));
      aImg.data[idx + 1] = Math.min(255, Math.max(0, 82 + grain * 32 + plankTint * 0.7));
      aImg.data[idx + 2] = Math.min(255, Math.max(0, 52 + grain * 20 + plankTint * 0.5));
      aImg.data[idx + 3] = 255;

      const hv = Math.min(255, Math.max(0, 110 + grain * 55));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;

      const rv = Math.min(255, Math.max(85, 148 - grain * 36));
      rImg.data[idx] = rv;
      rImg.data[idx + 1] = rv;
      rImg.data[idx + 2] = rv;
      rImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  // Subtle horizontal butcher-block lamination seams
  aCtx.fillStyle = 'rgba(42,26,14,0.35)';
  for (let y = 128; y < w; y += 128) {
    aCtx.fillRect(0, y, w, 2);
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 3, 2) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 1.0, aniso, 3, 2),
    roughnessMap: configureTexture(
      new THREE.CanvasTexture(roughC),
      aniso,
      false,
      3,
      2
    ) as THREE.CanvasTexture,
  };
}

/** Fine micro-pebbled ESD workbench mat (albedo + normal) */
export function createLabMatMaps(aniso: number): PbrMapSet {
  const w = 512;
  const [albedoC, aCtx] = makeCanvas(w, w);
  const [heightC, hCtx] = makeCanvas(w, w);

  const aImg = aCtx.createImageData(w, w);
  const hImg = hCtx.createImageData(w, w);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const stipple = hash2(x, y, 107);
      const broad = fbm(x * 0.02, y * 0.02, 2, 113);
      const base = 44 + (broad - 0.5) * 10 + (stipple - 0.5) * 12;
      const idx = (y * w + x) * 4;
      aImg.data[idx] = base;
      aImg.data[idx + 1] = base + 3;
      aImg.data[idx + 2] = base + 8;
      aImg.data[idx + 3] = 255;

      const hv = Math.min(255, Math.max(0, 128 + (stipple - 0.5) * 90));
      hImg.data[idx] = hv;
      hImg.data[idx + 1] = hv;
      hImg.data[idx + 2] = hv;
      hImg.data[idx + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  // Subtle calibrated technical grid
  aCtx.strokeStyle = 'rgba(210,222,235,0.08)';
  aCtx.lineWidth = 1.5;
  for (let p = 0; p < w; p += 32) {
    aCtx.beginPath();
    aCtx.moveTo(p, 0);
    aCtx.lineTo(p, w);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.moveTo(0, p);
    aCtx.lineTo(w, p);
    aCtx.stroke();
  }

  // Crisp glowing-lime track rails along ESD mat borders
  aCtx.fillStyle = '#c8e03c';
  aCtx.fillRect(0, 22, w, 12);
  aCtx.fillRect(0, w - 34, w, 12);

  // Subtle white runner chevrons along centerline
  aCtx.fillStyle = 'rgba(242,245,248,0.22)';
  for (let cx = 64; cx < w; cx += 196) {
    aCtx.beginPath();
    aCtx.moveTo(cx, 224);
    aCtx.lineTo(cx + 30, 224);
    aCtx.lineTo(cx + 56, 256);
    aCtx.lineTo(cx + 30, 288);
    aCtx.lineTo(cx, 288);
    aCtx.lineTo(cx + 26, 256);
    aCtx.closePath();
    aCtx.fill();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(albedoC), aniso, true, 4, 1) as THREE.CanvasTexture,
    normalMap: heightCanvasToNormalTex(heightC, 0.9, aniso, 4, 1),
  };
}

/** Rich dark electronics motherboard PCB texture (for giant lab PCB wall) */
export function createMotherboardTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#18241e';
  ctx.fillRect(0, 0, 512, 512);

  // Copper/gold multi-bus trace lines
  ctx.strokeStyle = '#6f6538';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 28; i++) {
    const p = 18 + i * 17;
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(160 + (i % 5) * 20, p);
    ctx.lineTo(190 + (i % 5) * 20, p + 22);
    ctx.lineTo(512, p + 22);
    ctx.stroke();
  }

  // Solder via dots & SMD resistor banks
  for (let i = 0; i < 120; i++) {
    const x = 20 + ((i * 89) % 472);
    const y = 20 + ((i * 137) % 472);
    ctx.fillStyle = i % 3 === 0 ? '#d8b454' : '#2a2e34';
    ctx.fillRect(x, y, i % 2 === 0 ? 12 : 6, 5);
  }

  // Printed silk-screen labels
  ctx.fillStyle = 'rgba(220,235,220,0.45)';
  ctx.font = '600 14px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('GMI-GPU-REV4.2', 24, 34);
  ctx.fillText('VRM_PHASE_12', 350, 486);

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** White porcelain GMI Cloud mug wrap-around texture */
export function createLabMugTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#f2eee7';
  ctx.fillRect(0, 0, 512, 256);

  // Crisp GMI emblem + wordmark facing front (+Z around cylinder wrap)
  drawGmiEmblem(ctx, 256, 98, 86, '#1f2226');
  ctx.fillStyle = '#1f2226';
  ctx.font = '700 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GMI Cloud', 256, 174);

  // Lime /// bottom-right accent slashes (matching 04-electronics-lab.png mug!)
  ctx.fillStyle = '#b4d632';
  for (let i = 0; i < 3; i++) {
    const sx = 324 + i * 16;
    ctx.beginPath();
    ctx.moveTo(sx, 224);
    ctx.lineTo(sx + 8, 224);
    ctx.lineTo(sx + 18, 198);
    ctx.lineTo(sx + 10, 198);
    ctx.closePath();
    ctx.fill();
  }

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Studio monitor display showing GMI Cloud // Compute // Inference // Infrastructure */
export function createMonitorScreenTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 288);
  const bg = ctx.createLinearGradient(0, 0, 512, 288);
  bg.addColorStop(0, '#131720');
  bg.addColorStop(1, '#1b2230');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 288);

  // Top header bar
  ctx.fillStyle = '#1d2432';
  ctx.fillRect(0, 0, 512, 46);
  drawGmiEmblem(ctx, 34, 23, 28, '#ffffff');
  ctx.fillStyle = '#f2f5fa';
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('GMI Cloud', 60, 29);

  // Left-side neon-lime slashes + labels (matching 04-electronics-lab.png monitor!)
  const labels = ['Compute', 'Inference', 'Infrastructure'];
  labels.forEach((lbl, i) => {
    const y = 92 + i * 48;
    ctx.fillStyle = '#b6e236';
    ctx.font = '700 20px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText('//', 28, y);
    ctx.fillStyle = '#e4e9f2';
    ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(lbl, 60, y);
  });

  // Right-side live throughput area graph
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let y = 76; y < 260; y += 36) {
    ctx.beginPath();
    ctx.moveTo(230, y);
    ctx.lineTo(486, y);
    ctx.stroke();
  }

  const pts = [224, 206, 212, 174, 184, 148, 154, 118, 132, 96, 102];
  const grad = ctx.createLinearGradient(0, 90, 0, 250);
  grad.addColorStop(0, 'rgba(186, 228, 56, 0.36)');
  grad.addColorStop(1, 'rgba(186, 228, 56, 0.02)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(236, 250);
  pts.forEach((py, idx) => ctx.lineTo(236 + idx * 24, py));
  ctx.lineTo(476, 250);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#c8ec42';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((py, idx) => {
    if (idx === 0) ctx.moveTo(236, py);
    else ctx.lineTo(236 + idx * 24, py);
  });
  ctx.stroke();

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Overhead GPU Facility signage */
export function createFacilitySignTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = '#181b21';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = '#c8e03c';
  ctx.fillRect(0, 144, 512, 16);

  drawGmiEmblem(ctx, 68, 74, 68, '#ffffff');
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 34px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText('COMPUTE HALL A1', 124, 68);
  ctx.fillStyle = '#a8b2be';
  ctx.font = '500 21px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText('GPU CLUSTER · INFERENCE · AGENTS', 124, 110);

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Glowing Compute Credit coin face */
export function createCoinFaceTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const bg = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  bg.addColorStop(0, '#2c3037');
  bg.addColorStop(0.75, '#191b20');
  bg.addColorStop(1, '#111317');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d4ee40';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f4ff9e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowColor = 'rgba(255,255,255,0.6)';
  ctx.shadowBlur = 10;
  drawGmiEmblem(ctx, 128, 128, 120, '#ffffff');
  ctx.shadowBlur = 0;
  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Boost Chip die top face with crisp glowing lime >> chevrons */
export function createBoostChipTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#525866';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 220, 220);

  ctx.shadowColor = 'rgba(200,240,60,0.75)';
  ctx.shadowBlur = 14;
  ctx.strokeStyle = '#dcf448';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const ox of [72, 124]) {
    ctx.beginPath();
    ctx.moveTo(ox, 72);
    ctx.lineTo(ox + 48, 128);
    ctx.lineTo(ox, 184);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Soft radial contact shadow decal */
export function createContactShadowTex(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.72)');
  grad.addColorStop(0.5, 'rgba(8, 10, 14, 0.34)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** Japanese wooden sidewalk A-frame sign texture */
export function createSidewalkSignTex(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 360);
  ctx.fillStyle = '#1c1f24';
  ctx.fillRect(0, 0, 256, 360);
  ctx.strokeStyle = '#7c5938';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 240, 344);

  drawGmiEmblem(ctx, 128, 66, 78, '#ffffff');
  ctx.fillStyle = '#c8e03c';
  ctx.fillRect(68, 114, 120, 4);

  const items = ['AI Infrastructure', 'Compute', 'Inference', 'Agents'];
  ctx.fillStyle = '#eef1f5';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  items.forEach((txt, i) => {
    ctx.fillText(txt, 128, 166 + i * 48);
  });

  return configureTexture(new THREE.CanvasTexture(c), aniso, true) as THREE.CanvasTexture;
}

/** Delicate layered 5-petal Japanese sakura blossom cluster texture for airy botanical foliage */
export function createSakuraBlossomTex(aniso: number): THREE.CanvasTexture {
  const w = 256;
  const [c, ctx] = makeCanvas(w, w);

  // Soft shadowy deep-rose canopy interior base
  ctx.fillStyle = '#d89ab0';
  ctx.fillRect(0, 0, w, w);

  // Subtle dappled shadow blotches between blossoms
  for (let i = 0; i < 48; i++) {
    const x = hash2(i, 3, 17) * w;
    const y = hash2(i, 9, 29) * w;
    const r = 10 + hash2(i, 15, 41) * 18;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 76, 102, 0.36)' : 'rgba(255, 228, 238, 0.45)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw 64 layered 5-petal sakura blossoms with pale-blush petals & warm rosy centers
  const drawFlower = (cx: number, cy: number, radius: number, rot: number, tint: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = tint;
    for (let p = 0; p < 5; p++) {
      ctx.save();
      ctx.rotate((p / 5) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.56, radius * 0.36, radius * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#d67494';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const tints = ['#fff7fa', '#fde4ee', '#f8cddf', '#ffffff'];
  for (let i = 0; i < 72; i++) {
    const cx = hash2(i, 1, 55) * w;
    const cy = hash2(i, 2, 77) * w;
    const rad = 11 + hash2(i, 4, 91) * 11;
    const rot = hash2(i, 5, 103) * Math.PI * 2;
    drawFlower(cx, cy, rad, rot, tints[i % tints.length]);
  }

  return configureTexture(new THREE.CanvasTexture(c), aniso, true, 1, 1) as THREE.CanvasTexture;
}

