import * as THREE from 'three';

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor = true,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  } else {
    tex.colorSpace = THREE.NoColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface TextureTriple {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

/**
 * Ladrillo / tablilla obra limpia beige arena / crema cálido (traba a soga).
 * Piezas más finas, limpias y claras calibradas con las 3 fotografías locales.
 */
export function createBrickTextures(repeatX = 4.2, repeatY = 2.4): TextureTriple {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);
  const rand = seededRandom(101);

  cCtx.fillStyle = '#8b7f70';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#484848';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#ececec';
  rCtx.fillRect(0, 0, w, h);

  const rows = 24;
  const cols = 8;
  const brickH = h / rows;
  const brickW = w / cols;
  const mortar = 1.6;

  const palette = [
    '#e0cca8',
    '#d8c29a',
    '#e5d4b4',
    '#cfb68c',
    '#dcc7a1',
    '#d4be96',
  ];

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? brickW * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + mortar * 0.5;
      const by = r * brickH + mortar * 0.5;
      const bw = brickW - mortar;
      const bh = brickH - mortar;

      const base = palette[Math.floor(rand() * palette.length)];
      cCtx.fillStyle = base;
      cCtx.fillRect(bx, by, bw, bh);

      const shade = Math.floor((rand() - 0.5) * 10);
      cCtx.fillStyle =
        shade >= 0
          ? `rgba(255,248,232,${shade / 255})`
          : `rgba(60,44,24,${-shade / 255})`;
      cCtx.fillRect(bx, by, bw, bh);

      const bumpVal = 205 + Math.floor(rand() * 25);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.fillRect(bx, by, bw, bh);

      const roughVal = 205 + Math.floor(rand() * 30);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(bx, by, bw, bh);
    }
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(rCanvas, repeatX, repeatY, false),
  };
}

/** Teja criolla de arcilla terracota / naranja rojizo con relieve ondulado. */
export function createRoofTileTextures(repeatX = 9, repeatY = 4.5): TextureTriple {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(202);

  const cols = 10;
  const rows = 8;
  const colW = w / cols;
  const rowH = h / rows;

  const tileColors = [
    [181, 83, 44],
    [196, 97, 55],
    [164, 71, 36],
    [174, 78, 41],
    [204, 107, 62],
  ];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * colW;
      const y0 = r * rowH;
      const rgb = tileColors[Math.floor(rand() * tileColors.length)];
      const jitter = (rand() - 0.5) * 14;

      const grad = cCtx.createLinearGradient(x0, y0, x0 + colW, y0);
      const dark = `rgb(${Math.max(0, rgb[0] - 34 + jitter)},${Math.max(0, rgb[1] - 24 + jitter)},${Math.max(0, rgb[2] - 16 + jitter)})`;
      const mid = `rgb(${Math.min(255, rgb[0] + 16 + jitter)},${Math.min(255, rgb[1] + 12 + jitter)},${Math.min(255, rgb[2] + 8 + jitter)})`;
      grad.addColorStop(0, dark);
      grad.addColorStop(0.45, mid);
      grad.addColorStop(0.85, dark);
      grad.addColorStop(1, '#5d2612');

      cCtx.fillStyle = grad;
      cCtx.fillRect(x0, y0, colW, rowH);

      cCtx.fillStyle = 'rgba(42, 16, 8, 0.42)';
      cCtx.fillRect(x0, y0 + rowH - 4, colW, 4);

      const bGrad = bCtx.createLinearGradient(x0, y0, x0 + colW, y0);
      bGrad.addColorStop(0, '#555555');
      bGrad.addColorStop(0.5, '#f0f0f0');
      bGrad.addColorStop(1, '#444444');
      bCtx.fillStyle = bGrad;
      bCtx.fillRect(x0, y0, colW, rowH);
      bCtx.fillStyle = '#2a2a2a';
      bCtx.fillRect(x0, y0 + rowH - 4, colW, 4);
    }
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
  };
}

/** Madera machihembrada marrón oscuro para aleros / sofitos. */
export function createWoodSoffitTextures(repeatX = 6, repeatY = 3): TextureTriple {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(303);

  const planks = 12;
  const plankH = h / planks;

  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    const tone = Math.floor(rand() * 14) - 7;
    cCtx.fillStyle = `rgb(${64 + tone}, ${38 + Math.floor(tone * 0.6)}, ${22 + Math.floor(tone * 0.4)})`;
    cCtx.fillRect(0, y, w, plankH - 2);

    for (let v = 0; v < 18; v++) {
      const vy = y + rand() * (plankH - 3);
      cCtx.fillStyle = rand() > 0.5 ? 'rgba(25,12,6,0.22)' : 'rgba(110,70,42,0.14)';
      cCtx.fillRect(0, vy, w, 1.2);
    }

    cCtx.fillStyle = '#22130a';
    cCtx.fillRect(0, y + plankH - 2, w, 2);

    bCtx.fillStyle = '#c8c8c8';
    bCtx.fillRect(0, y, w, plankH - 2);
    bCtx.fillStyle = '#303030';
    bCtx.fillRect(0, y + plankH - 2, w, 2);
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
  };
}

/** Concreto / piedrín lavado gris-beige para caminería. */
export function createWashedPebbleTextures(repeatX = 1.2, repeatY = 8): TextureTriple {
  const w = 512;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(404);

  cCtx.fillStyle = '#9b9488';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const pebbles = ['#c7bfb2', '#787166', '#b3aa9c', '#5e584f', '#d4ccc0', '#8d8578'];
  for (let i = 0; i < 4000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 1.2 + rand() * 2.4;
    cCtx.fillStyle = pebbles[Math.floor(rand() * pebbles.length)];
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = 130 + Math.floor(rand() * 110);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
  };
}

/** Tierra seca compactada ocre rojizo con ruido multi-escala sin tiling evidente. */
export function createOchreEarthTextures(repeatX = 4.5, repeatY = 4.5): TextureTriple {
  const w = 1024;
  const h = 1024;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(505);

  cCtx.fillStyle = '#a86b3e';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, w, h);

  // Manchas amplias suaves para eliminar tiling desde vista aérea
  for (let i = 0; i < 90; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 80 + rand() * 160;
    const grad = cCtx.createRadialGradient(x, y, 0, x, y, r);
    const darker = rand() > 0.48;
    grad.addColorStop(
      0,
      darker ? 'rgba(116, 64, 30, 0.14)' : 'rgba(204, 140, 84, 0.13)'
    );
    grad.addColorStop(1, 'rgba(168, 107, 62, 0)');
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  for (let i = 0; i < 650; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 8 + rand() * 28;
    cCtx.fillStyle =
      rand() > 0.5 ? 'rgba(120, 68, 35, 0.1)' : 'rgba(188, 126, 74, 0.09)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  for (let i = 0; i < 7500; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 2.2;
    cCtx.fillStyle =
      rand() > 0.5 ? 'rgba(72,42,22,0.24)' : 'rgba(210,158,108,0.19)';
    cCtx.fillRect(x, y, s, s);

    const bv = 105 + Math.floor(rand() * 85);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
  };
}

/** Concreto gris liso para anfiteatro y zócalos. */
export function createSmoothConcreteTextures(repeatX = 3, repeatY = 2): TextureTriple {
  const w = 256;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(606);

  cCtx.fillStyle = '#979b9e';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 1200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + rand() * 4;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(40,45,50,0.05)';
    cCtx.fillRect(x, y, s, s);
    const bv = 115 + Math.floor(rand() * 35);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
  };
}

/** Piso cerámico claro mate con juntas finas y brillo satinado suave (roughnessMap). */
export function createInteriorCeramicTextures(repeatX = 14, repeatY = 14): TextureTriple {
  const w = 256;
  const h = 256;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const [rCanvas, rCtx] = makeCanvas(w, h);

  cCtx.fillStyle = '#e7e4dd';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#7a7a7a';
  rCtx.fillRect(0, 0, w, h);

  const tiles = 2;
  const step = w / tiles;
  cCtx.strokeStyle = '#c9c4ba';
  cCtx.lineWidth = 2.5;
  bCtx.strokeStyle = '#484848';
  bCtx.lineWidth = 2.5;
  rCtx.strokeStyle = '#e5e5e5';
  rCtx.lineWidth = 3;

  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    for (const ctx of [cCtx, bCtx, rCtx]) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }
  }

  return {
    map: configureTexture(cCanvas, repeatX, repeatY, true),
    bumpMap: configureTexture(bCanvas, repeatX, repeatY, false),
    roughnessMap: configureTexture(rCanvas, repeatX, repeatY, false),
  };
}

/** Asfalto gris con variación sutil de agregado. */
export function createAsphaltTexture(repeatX = 2, repeatY = 10): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRandom(707);

  ctx.fillStyle = '#3d4145';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(15,18,22,0.05)';
    ctx.beginPath();
    ctx.arc(x, y, 14 + rand() * 24, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(15,18,22,0.12)';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  return configureTexture(canvas, repeatX, repeatY, true);
}

/** Cerca de ciclón metálica limpia con anisotropy=4 y sin moiré agresivo. */
export function createChainLinkTexture(repeatX = 18, repeatY = 1.2): THREE.CanvasTexture {
  const w = 128;
  const h = 128;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(205, 213, 222, 0.78)';
  ctx.lineWidth = 2.6;

  const step = 32;
  for (let x = -w; x < w * 2; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + h, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  return configureTexture(canvas, repeatX, repeatY, true);
}

/** Bandera de Venezuela (amarillo, azul, rojo + arco de 8 estrellas blancas). */
export function createVenezuelaFlagTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 340;
  const [canvas, ctx] = makeCanvas(w, h);

  const stripeH = h / 3;
  ctx.fillStyle = '#f7d117';
  ctx.fillRect(0, 0, w, stripeH);
  ctx.fillStyle = '#0033a0';
  ctx.fillRect(0, stripeH, w, stripeH);
  ctx.fillStyle = '#cf142b';
  ctx.fillRect(0, stripeH * 2, w, stripeH);

  const cx = w * 0.5;
  const cy = h * 0.62;
  const radius = 82;
  ctx.fillStyle = '#ffffff';
  const count = 8;
  for (let i = 0; i < count; i++) {
    const angle = Math.PI + ((i + 0.5) / count) * Math.PI * 0.72 + Math.PI * 0.14;
    const sx = cx + Math.cos(angle) * radius;
    const sy = cy + Math.sin(angle) * radius * 0.72;
    drawStar(ctx, sx, sy, 5, 8, 3.6);
  }

  return configureTexture(canvas, 1, 1, true, true);
}

/** Tronco de palma anillado gris-marrón con bumpMap */
export function createPalmTrunkTextures(): TextureTriple {
  const w = 256;
  const h = 512;
  const [cCanvas, cCtx] = makeCanvas(w, h);
  const [bCanvas, bCtx] = makeCanvas(w, h);
  const rand = seededRandom(808);

  cCtx.fillStyle = '#7c6d5c';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, w, h);

  const rings = 34;
  const ringH = h / rings;
  for (let r = 0; r < rings; r++) {
    const y = r * ringH;
    const tone = Math.floor((rand() - 0.5) * 16);
    cCtx.fillStyle = `rgb(${122 + tone},${107 + tone},${90 + tone})`;
    cCtx.fillRect(0, y, w, ringH - 2);

    cCtx.fillStyle = 'rgba(54, 44, 34, 0.55)';
    cCtx.fillRect(0, y + ringH - 3, w, 3);

    bCtx.fillStyle = '#d0d0d0';
    bCtx.fillRect(0, y, w, ringH - 3);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(0, y + ringH - 3, w, 3);
  }

  return {
    map: configureTexture(cCanvas, 1, 6, true),
    bumpMap: configureTexture(bCanvas, 1, 6, false),
  };
}

/** Penca de palma pinnada en alta resolución con foliolos separados y nervadura central clara. */
export function createFeatherFrondTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRandom(909);
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const ribGrad = ctx.createLinearGradient(cx, h, cx, 12);
  ribGrad.addColorStop(0, '#8ca05c');
  ribGrad.addColorStop(0.7, '#759148');
  ribGrad.addColorStop(1, '#587834');
  ctx.strokeStyle = ribGrad;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, h - 8);
  ctx.lineTo(cx, 16);
  ctx.stroke();

  const pairs = 34;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = h - 22 - t * (h - 42);
    const span = Math.sin(Math.pow(t, 0.65) * Math.PI) * 210 + 18;

    for (const dir of [-1, 1]) {
      const tipX = cx + dir * span * (0.9 + rand() * 0.14);
      const tipY = y - 22 - (1 - t) * 24 + (rand() - 0.5) * 10;
      const ctrlX = cx + dir * span * 0.52;
      const ctrlY = y - 26;

      ctx.fillStyle =
        rand() > 0.35
          ? `rgb(${54 + Math.floor(rand() * 24)},${98 + Math.floor(rand() * 26)},${38 + Math.floor(rand() * 14)})`
          : `rgb(${76 + Math.floor(rand() * 18)},${112 + Math.floor(rand() * 20)},${44 + Math.floor(rand() * 14)})`;

      ctx.beginPath();
      ctx.moveTo(cx, y + 4);
      ctx.quadraticCurveTo(ctrlX, ctrlY - 5, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX, ctrlY + 6, cx, y - 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  return configureTexture(canvas, 1, 1, true, true);
}

/** Penca radial tipo abanico con canal alfa */
export function createFanFrondTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRandom(910);
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.88;
  const rays = 22;
  for (let i = 0; i < rays; i++) {
    const t = i / (rays - 1);
    const ang = -Math.PI * 0.88 + t * Math.PI * 0.76;
    const len = 340 + Math.sin(t * Math.PI) * 65 + (rand() - 0.5) * 22;
    const tx = cx + Math.cos(ang) * len;
    const ty = cy + Math.sin(ang) * len;
    const perp = ang + Math.PI / 2;

    ctx.fillStyle = `rgb(${58 + Math.floor(rand() * 22)},${102 + Math.floor(rand() * 24)},${42 + Math.floor(rand() * 14)})`;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(tx + Math.cos(perp) * 9, ty + Math.sin(perp) * 9);
    ctx.lineTo(tx + Math.cos(ang) * 18, ty + Math.sin(ang) * 18);
    ctx.lineTo(tx - Math.cos(perp) * 9, ty - Math.sin(perp) * 9);
    ctx.closePath();
    ctx.fill();
  }

  return configureTexture(canvas, 1, 1, true, true);
}

/** Textura alfa de follaje de arbusto (racimo orgánico de hojas) */
export function createShrubLeafTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRandom(911);
  ctx.clearRect(0, 0, w, h);

  for (let i = 0; i < 65; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = rand() * 88;
    const lx = w / 2 + Math.cos(ang) * dist;
    const ly = h / 2 + Math.sin(ang) * dist;
    const r = 14 + rand() * 18;
    const g = 74 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.56)}, ${g}, ${Math.floor(g * 0.36)})`;
    ctx.beginPath();
    ctx.ellipse(lx, ly, r, r * 0.62, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureTexture(canvas, 1, 1, true, true);
}

/** Módulo monocristalino half-cut 700 W (6 col × 22 medias filas + franja central + busbars) */
export function createSolarPanelTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const [canvas, ctx] = makeCanvas(w, h);
  const rand = seededRandom(1201);

  // Fondo backsheet blanco/gris muy claro visible en los intersticios
  ctx.fillStyle = '#d7dde4';
  ctx.fillRect(0, 0, w, h);

  const cols = 6;
  const halfRows = 11;
  const padX = 10;
  const padY = 12;
  const midGap = 14;
  const cellGap = 3;

  const usableW = w - padX * 2;
  const halfH = (h - padY * 2 - midGap) / 2;
  const cw = (usableW - cellGap * (cols - 1)) / cols;
  const ch = (halfH - cellGap * (halfRows - 1)) / halfRows;

  const drawHalf = (startY: number) => {
    for (let r = 0; r < halfRows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = padX + c * (cw + cellGap);
        const y = startY + r * (ch + cellGap);
        const shade = Math.floor((rand() - 0.5) * 10);
        ctx.fillStyle = `rgb(${11 + shade}, ${26 + shade}, ${46 + shade * 1.4})`;

        // Celda con esquinas ligeramente achaflanadas
        const cut = 4.5;
        ctx.beginPath();
        ctx.moveTo(x + cut, y);
        ctx.lineTo(x + cw - cut, y);
        ctx.lineTo(x + cw, y + cut);
        ctx.lineTo(x + cw, y + ch - cut);
        ctx.lineTo(x + cw - cut, y + ch);
        ctx.lineTo(x + cut, y + ch);
        ctx.lineTo(x, y + ch - cut);
        ctx.lineTo(x, y + cut);
        ctx.closePath();
        ctx.fill();

        // Finos busbars plateados verticales
        ctx.fillStyle = 'rgba(195, 212, 232, 0.28)';
        for (let b = 1; b <= 5; b++) {
          const bx = x + (cw * b) / 6;
          ctx.fillRect(bx, y + 1, 0.9, ch - 2);
        }
      }
    }
  };

  drawHalf(padY);
  drawHalf(padY + halfH + midGap);

  // Barra colectora central plateada
  ctx.fillStyle = '#aeb8c4';
  ctx.fillRect(padX, padY + halfH + 4, usableW, midGap - 8);

  return configureTexture(canvas, 1, 1, true, true);
}

/** Backsheet gris claro trasero con rejilla sutil */
export function createSolarBacksheetTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const [canvas, ctx] = makeCanvas(w, h);
  ctx.fillStyle = '#e2e6eb';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#cbd2da';
  ctx.lineWidth = 1.5;
  const cols = 6;
  const rows = 12;
  for (let c = 1; c < cols; c++) {
    const x = (w * c) / cols;
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, h - 8);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const y = (h * r) / rows;
    ctx.beginPath();
    ctx.moveTo(8, y);
    ctx.lineTo(w - 8, y);
    ctx.stroke();
  }
  return configureTexture(canvas, 1, 1, true, true);
}

/** Pantalla LCD retroiluminada del inversor híbrido 12 kW */
export function createInverterLcdTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#072238';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px monospace';
  ctx.fillText('HYBRID 12 kW', 18, 38);

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('PV: 10.5 kWp (5x3S)', 18, 76);
  ctx.fillText('BAT: 48V 300Ah (4S)', 18, 110);

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('AC: ON  ·  14.4 kWh', 18, 154);

  return configureTexture(canvas, 1, 1, true, true);
}

/** Etiqueta superior de batería LiFePO4 12V 300Ah */
export function createBatteryLabelTexture(index: number): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const [canvas, ctx] = makeCanvas(w, h);

  ctx.fillStyle = '#1e242c';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`B${index}`, 22, 50);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('12V 300Ah', 90, 48);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px monospace';
  ctx.fillText('LiFePO4 · 3.84 kWh', 22, 98);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SERIE 4S · 48V BANK', 22, 146);

  return configureTexture(canvas, 1, 1, true, true);
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerRadius: number,
  innerRadius: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}
