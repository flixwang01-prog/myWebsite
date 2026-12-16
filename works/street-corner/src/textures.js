import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Weathered off-white Japanese concrete panels with formwork tie holes, rain stains & base moss.
 */
export function createConcreteTexture(variant = 0) {
  const [c, ctx] = makeCanvas(512, 512);
  const rng = seededRand(101 + variant * 37);

  ctx.fillStyle = variant === 1 ? '#bdb8ac' : '#d2cdc0';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete panel joints
  ctx.strokeStyle = 'rgba(72, 78, 72, 0.36)';
  ctx.lineWidth = 3.5;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let x = 128; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }

  // Formwork tie holes
  ctx.fillStyle = 'rgba(72, 76, 70, 0.42)';
  for (let y = 64; y < 512; y += 128) {
    for (let x = 64; x < 512; x += 128) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vertical rainwater streaks
  for (let i = 0; i < 24; i++) {
    const x = rng() * 512;
    const h = 90 + rng() * 240;
    const y = rng() * 260;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(78, 84, 72, 0.24)');
    grad.addColorStop(1, 'rgba(78, 84, 72, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 6 + rng() * 14, h);
  }

  // Hairline cracks
  ctx.strokeStyle = 'rgba(58, 64, 58, 0.46)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    let cx = rng() * 512;
    let cy = rng() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rng() - 0.5) * 44;
      cy += (rng() - 0.2) * 38;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Soft mossy gradient at bottom edge
  const mossGrad = ctx.createLinearGradient(0, 370, 0, 512);
  mossGrad.addColorStop(0, 'rgba(78, 142, 68, 0)');
  mossGrad.addColorStop(1, 'rgba(72, 138, 62, 0.60)');
  ctx.fillStyle = mossGrad;
  ctx.fillRect(0, 370, 512, 142);

  return finalizeTex(c);
}

/**
 * Concrete facade with faded anime street graffiti, peeling posters & stenciled Japanese slogans.
 */
export function createGraffitiWallTexture() {
  const base = createConcreteTexture(0);
  const [c, ctx] = makeCanvas(512, 512);
  ctx.drawImage(base.image, 0, 0);

  // Faded teal & coral organic street-art spray curves
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = '#36928d';
  ctx.beginPath();
  ctx.ellipse(165, 315, 78, 38, -0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4705e';
  ctx.beginPath();
  ctx.ellipse(230, 290, 52, 28, 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e5b852';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(95, 340);
  ctx.quadraticCurveTo(185, 240, 295, 330);
  ctx.stroke();
  ctx.restore();

  // Peeling old notice poster
  ctx.save();
  ctx.translate(340, 200);
  ctx.rotate(0.06);
  ctx.fillStyle = 'rgba(242, 232, 204, 0.78)';
  ctx.fillRect(0, 0, 92, 118);
  ctx.fillStyle = 'rgba(182, 84, 58, 0.72)';
  ctx.fillRect(8, 10, 76, 20);
  ctx.fillStyle = 'rgba(48, 60, 54, 0.65)';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('みどり商店街', 10, 25);
  ctx.fillStyle = 'rgba(72, 82, 76, 0.55)';
  ctx.fillRect(10, 44, 70, 5);
  ctx.fillRect(10, 56, 56, 5);
  ctx.fillRect(10, 68, 64, 5);
  ctx.restore();

  // Faded stenciled slogan
  ctx.save();
  ctx.fillStyle = 'rgba(52, 60, 56, 0.62)';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('立入禁止', 58, 178);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = 'rgba(143, 52, 34, 0.66)';
  ctx.fillText('駐車厳禁', 318, 396);
  ctx.restore();

  return finalizeTex(c);
}

/**
 * Weathered slate-blue asphalt road with faded crosswalk stripes, cracks & moss tufts.
 */
export function createAsphaltTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  const rng = seededRand(202);

  ctx.fillStyle = '#53606e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 1600; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(22,30,38,0.10)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Faded cream crosswalk & stop lines along front & right roads
  ctx.fillStyle = 'rgba(244, 240, 224, 0.56)';
  // Front road crosswalk bars (z around 0.68..0.84 in UV)
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(218 + i * 36, 336, 18, 62);
  }
  // Right road crosswalk bars
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(344, 212 + i * 36, 62, 18);
  }

  // Faded stop bar & center line dashes
  ctx.fillStyle = 'rgba(242, 236, 212, 0.42)';
  ctx.fillRect(40, 398, 130, 8);
  ctx.fillRect(398, 40, 8, 130);

  // Cracks & green moss creeping through tarmac fissures
  for (let k = 0; k < 14; k++) {
    let x = rng() * 512;
    let y = rng() * 512;
    ctx.strokeStyle = 'rgba(28, 36, 40, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rng() - 0.5) * 48;
      y += (rng() - 0.5) * 48;
      ctx.lineTo(x, y);
      if (rng() > 0.45) {
        ctx.fillStyle = 'rgba(102, 166, 82, 0.58)';
        ctx.beginPath();
        ctx.arc(x, y, 3 + rng() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.stroke();
  }

  return finalizeTex(c);
}

/**
 * Plinth cutaway earth, gravel sub-base, and concrete cross-section strata.
 */
export function createCutawayStrataTexture() {
  const [c, ctx] = makeCanvas(512, 256);
  const rng = seededRand(303);

  // Top concrete sub-base band
  ctx.fillStyle = '#9b968d';
  ctx.fillRect(0, 0, 512, 54);
  // Gravel aggregate layer
  ctx.fillStyle = '#7e766b';
  ctx.fillRect(0, 54, 512, 46);
  // Warm clay loam soil
  ctx.fillStyle = '#685241';
  ctx.fillRect(0, 100, 512, 84);
  // Deep subsoil bedrock
  ctx.fillStyle = '#4e3f35';
  ctx.fillRect(0, 184, 512, 72);

  // Strata pebbles & aggregate flecks
  for (let i = 0; i < 220; i++) {
    const x = rng() * 512;
    const y = 10 + rng() * 230;
    const r = 1.5 + rng() * 4.5;
    ctx.fillStyle = y < 95 ? 'rgba(220,214,200,0.28)' : 'rgba(42,32,26,0.32)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.3, r * 0.85, rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mossy damp stains near top lip
  for (let i = 0; i < 20; i++) {
    const x = rng() * 512;
    const grad = ctx.createLinearGradient(0, 0, 0, 48 + rng() * 45);
    grad.addColorStop(0, 'rgba(92, 152, 74, 0.55)');
    grad.addColorStop(1, 'rgba(92, 152, 74, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 10 + rng() * 24, 95);
  }

  return finalizeTex(c, 2, 1);
}

/**
 * Retro cream & pale-sage checkered indoor shop tiles with moss patches & cracks.
 */
export function createTileFloorTexture() {
  const [c, ctx] = makeCanvas(512, 512);
  const rng = seededRand(404);
  const tiles = 16;
  const size = 512 / tiles;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const alt = (tx + ty) % 2 === 0;
      ctx.fillStyle = alt ? '#e4e0d2' : '#c7d5c6';
      ctx.fillRect(tx * size, ty * size, size, size);
      ctx.strokeStyle = 'rgba(72, 82, 76, 0.32)';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * size, ty * size, size, size);
    }
  }

  // Scattered moss blooms & damp tile stains
  for (let i = 0; i < 36; i++) {
    const x = rng() * 512;
    const y = rng() * 512;
    const rad = 10 + rng() * 26;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
    grad.addColorStop(0, 'rgba(96, 158, 76, 0.56)');
    grad.addColorStop(1, 'rgba(96, 158, 76, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeTex(c);
}

/**
 * Japanese retro vending machine front panel with colorful cans, labels & rust base.
 */
export function createVendingMachineTexture() {
  const [c, ctx] = makeCanvas(256, 512);

  // Cream-offwhite cabinet
  ctx.fillStyle = '#ece6d8';
  ctx.fillRect(0, 0, 256, 512);

  // Top & side crimson accent band
  ctx.fillStyle = '#c45242';
  ctx.fillRect(0, 0, 256, 36);
  ctx.fillStyle = '#f6ecd8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('DRINK  みどり', 62, 24);

  // Display window backing
  ctx.fillStyle = '#2d3b42';
  ctx.fillRect(18, 52, 220, 225);

  // 3 rows of colorful beverage cans
  const canColors = ['#4ea8d8', '#e66e56', '#72c268', '#f2c84b', '#e88fb2', '#52b8a8'];
  for (let row = 0; row < 3; row++) {
    const ry = 66 + row * 70;
    ctx.fillStyle = '#405058';
    ctx.fillRect(22, ry + 42, 212, 8);
    // Cold/hot strip
    ctx.fillStyle = row === 2 ? '#d65645' : '#4a90c8';
    ctx.fillRect(24, ry + 46, 208, 10);

    for (let col = 0; col < 6; col++) {
      const cx = 30 + col * 34;
      ctx.fillStyle = canColors[(row * 3 + col) % canColors.length];
      ctx.fillRect(cx, ry + 4, 22, 36);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(cx + 3, ry + 12, 16, 6);
    }
  }

  // Coin & push buttons panel
  ctx.fillStyle = '#8b969c';
  ctx.fillRect(166, 294, 68, 86);
  ctx.fillStyle = '#333b40';
  ctx.fillRect(180, 312, 12, 22);

  // Pickup flap
  ctx.fillStyle = '#2c353a';
  ctx.fillRect(26, 404, 152, 54);

  // Rust at bottom
  const rust = ctx.createLinearGradient(0, 440, 0, 512);
  rust.addColorStop(0, 'rgba(143, 60, 41, 0)');
  rust.addColorStop(1, 'rgba(143, 60, 41, 0.72)');
  ctx.fillStyle = rust;
  ctx.fillRect(0, 440, 256, 72);

  return finalizeTex(c);
}

/**
 * Classic Japanese round bus stop sign face.
 */
export function createBusStopTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f2ede0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#33627a';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(128, 128, 106, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#33627a';
  ctx.fillRect(20, 104, 216, 48);

  ctx.fillStyle = '#f8f4e8';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('みどり町', 128, 138);

  ctx.fillStyle = '#b6543a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('バス停', 128, 82);

  // Rust streaks
  ctx.fillStyle = 'rgba(143, 60, 41, 0.35)';
  ctx.fillRect(62, 164, 18, 60);
  ctx.fillRect(172, 154, 14, 70);

  return finalizeTex(c);
}

/**
 * Retro Japanese shop signboard / dead neon sign backing.
 */
export function createNeonSignTexture(title = '喫茶 みどり', sub = 'COFFEE', bgHex = '#2a4648', accentHex = '#e6b85c') {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 484);

  ctx.fillStyle = '#d8d4c6';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  const chars = Array.from(title);
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 128, 92 + idx * 68);
  });

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(sub, 128, 464);

  // Grime & rust blotches
  ctx.fillStyle = 'rgba(110, 54, 38, 0.28)';
  ctx.fillRect(0, 0, 256, 52);
  ctx.fillRect(14, 410, 74, 88);

  return finalizeTex(c);
}

/**
 * Faded retro citrus soda poster for the fallen pylon billboard.
 */
export function createBillboardTexture() {
  const [c, ctx] = makeCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#8ec9c2');
  grad.addColorStop(1, '#e8d89a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Retro sun & citrus slices
  ctx.fillStyle = '#e8924e';
  ctx.beginPath();
  ctx.arc(118, 128, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6df78';
  ctx.beginPath();
  ctx.arc(118, 128, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2d5860';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('シトラス サイダー', 202, 118);
  ctx.fillStyle = '#b6543a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('爽やか微炭酸・夏限定', 206, 162);

  // Weathering & tears
  ctx.fillStyle = 'rgba(140, 128, 106, 0.34)';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillRect(0, 220, 512, 36);
  ctx.fillStyle = 'rgba(224, 218, 200, 0.72)';
  ctx.beginPath();
  ctx.moveTo(420, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 74);
  ctx.closePath();
  ctx.fill();

  return finalizeTex(c);
}

/**
 * Chipped yellow-black diagonal hazard stripe texture for road barricades.
 */
export function createBarricadeTexture() {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#e6b842';
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#2c3438';
  for (let x = -128; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 88, 128);
    ctx.lineTo(x + 64, 128);
    ctx.closePath();
    ctx.fill();
  }

  // Scuffs & rust chips
  ctx.fillStyle = 'rgba(143, 60, 41, 0.38)';
  ctx.fillRect(14, 88, 42, 32);
  ctx.fillRect(184, 12, 34, 28);

  return finalizeTex(c);
}

/**
 * Faded retro mint-cream vertical stripe wallpaper for Floor 2 interior.
 */
export function createWallpaperTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#dfe6d6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#cad8c6';
  for (let x = 0; x < 256; x += 24) {
    ctx.fillRect(x, 0, 10, 256);
  }

  const stain = ctx.createLinearGradient(0, 0, 0, 120);
  stain.addColorStop(0, 'rgba(130, 122, 98, 0.38)');
  stain.addColorStop(1, 'rgba(130, 122, 98, 0)');
  ctx.fillStyle = stain;
  ctx.fillRect(0, 0, 256, 120);

  return finalizeTex(c, 2, 1);
}

/**
 * Wall clock frozen at 3:15 PM.
 */
export function createClockFaceTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f2ecdc';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3c423e';
  ctx.lineWidth = 8;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    ctx.stroke();
  }

  // Hands at 3:15
  ctx.strokeStyle = '#2a302d';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(188, 144);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(208, 128);
  ctx.stroke();

  return finalizeTex(c);
}

/**
 * Pastel anime landscape/floral paintings for crooked interior picture frames.
 */
export function createPaintingTexture(idx = 0) {
  const [c, ctx] = makeCanvas(256, 192);
  const palettes = [
    ['#8fd0ec', '#f6e7bc', '#66b86e'],
    ['#f5c8b8', '#e6a47e', '#4b7a78'],
    ['#b8e4d8', '#79c2a2', '#e888a6'],
  ];
  const p = palettes[idx % palettes.length];

  const sky = ctx.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, p[0]);
  sky.addColorStop(1, p[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 192);

  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.moveTo(0, 140);
  ctx.quadraticCurveTo(92, 92, 168, 130);
  ctx.quadraticCurveTo(212, 108, 256, 136);
  ctx.lineTo(256, 192);
  ctx.lineTo(0, 192);
  ctx.closePath();
  ctx.fill();

  return finalizeTex(c);
}

/**
 * Embossed Japanese municipal manhole cover with concentric rings & leaf emblem.
 */
export function createManholeTexture() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5e5650';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#8b7b6b';
  ctx.lineWidth = 7;
  [112, 86, 56].forEach((r) => {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Leaf motif
  ctx.fillStyle = '#7b7468';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.save();
    ctx.translate(128 + Math.cos(a) * 32, 128 + Math.sin(a) * 32);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return finalizeTex(c);
}

/**
 * Fluted warm gray-brown banyan bark streaked with moss veins.
 */
export function createBarkTexture() {
  const [c, ctx] = makeCanvas(256, 512);
  const rng = seededRand(505);

  ctx.fillStyle = '#735e4f';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 42; i++) {
    const x = rng() * 256;
    const w = 3 + rng() * 8;
    ctx.fillStyle = rng() > 0.4 ? 'rgba(48, 38, 32, 0.36)' : 'rgba(146, 126, 108, 0.28)';
    ctx.fillRect(x, 0, w, 512);
  }

  // Mossy vertical flecks
  for (let i = 0; i < 24; i++) {
    const x = rng() * 256;
    const y = rng() * 440;
    const h = 40 + rng() * 110;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, 'rgba(92, 152, 74, 0)');
    grad.addColorStop(0.5, 'rgba(92, 152, 74, 0.45)');
    grad.addColorStop(1, 'rgba(92, 152, 74, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 6 + rng() * 10, h);
  }

  return finalizeTex(c, 2, 2);
}
