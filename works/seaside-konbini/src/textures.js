import * as THREE from 'three';

const FONT_JP = '"Yu Gothic UI", "Meiryo", "Hiragino Kaku Gothic ProN", sans-serif';

function makeCanvasTexture(width, height, drawFn, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawSunWaveEmblem(ctx, cx, cy, r) {
  ctx.save();
  // Cream circle frame
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#fff7ea';
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.08);
  ctx.strokeStyle = '#262d49';
  ctx.stroke();

  ctx.clip();
  // Peach sun upper half
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.12, r * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#ff986c';
  ctx.fill();

  // Sea-salt blue wave lower half
  ctx.fillStyle = '#4f9fd4';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.05);
  ctx.bezierCurveTo(cx - r * 0.45, cy - r * 0.18, cx - r * 0.05, cy + r * 0.25, cx + r * 0.35, cy + r * 0.02);
  ctx.bezierCurveTo(cx + r * 0.65, cy - r * 0.12, cx + r * 0.85, cy + r * 0.12, cx + r, cy);
  ctx.lineTo(cx + r, cy + r);
  ctx.lineTo(cx - r, cy + r);
  ctx.closePath();
  ctx.fill();

  // Mint lower accent wave
  ctx.fillStyle = '#7cd3b5';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.45);
  ctx.bezierCurveTo(cx - r * 0.3, cy + r * 0.25, cx + r * 0.2, cy + r * 0.62, cx + r, cy + r * 0.35);
  ctx.lineTo(cx + r, cy + r);
  ctx.lineTo(cx - r, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Main convenience store fascia signboard: "しおかぜマート"
 */
export function createFasciaTexture(width = 1024, height = 192) {
  return makeCanvasTexture(width, height, (ctx, w, h) => {
    // Cream backdrop
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(0, 0, w, h);

    // Top sea-salt blue band
    ctx.fillStyle = '#53a2d4';
    ctx.fillRect(0, 0, w, h * 0.22);

    // Thin peach sunset pinstripe
    ctx.fillStyle = '#ff9d76';
    ctx.fillRect(0, h * 0.22, w, h * 0.06);

    // Bottom mint green band
    ctx.fillStyle = '#7cd3b5';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);

    // Sun-wave emblem on left
    drawSunWaveEmblem(ctx, h * 0.72, h * 0.51, h * 0.27);

    // Bold Japanese store name
    ctx.fillStyle = '#243154';
    ctx.font = `900 ${Math.round(h * 0.34)}px ${FONT_JP}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('しおかぜマート', h * 1.15, h * 0.52);

    // Right side subtitle (only draw if wide enough so it never overlaps store name)
    ctx.fillStyle = '#3b6f9c';
    ctx.font = `700 ${Math.round(h * 0.13)}px ${FONT_JP}`;
    ctx.textAlign = 'right';
    ctx.fillText(w >= 900 ? 'SHIOKAZE MART  •  24H' : '24H', w - 28, h * 0.52);
  });
}

/**
 * Tall vertical pole lightbox sign texture.
 */
export function createPoleSignTexture() {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#fff6e8';
    ctx.fillRect(0, 0, w, h);

    // Stripes
    ctx.fillStyle = '#53a2d4';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#ff9d76';
    ctx.fillRect(0, 46, w, 14);
    ctx.fillStyle = '#7cd3b5';
    ctx.fillRect(0, h - 46, w, 46);

    drawSunWaveEmblem(ctx, w * 0.5, 118, 42);

    // Vertical characters
    const chars = ['し', 'お', 'か', 'ぜ', 'マ', 'ー', 'ト'];
    ctx.fillStyle = '#243154';
    ctx.font = `900 32px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, w * 0.5, 192 + idx * 32);
    });

    // Bottom badge
    ctx.fillStyle = '#ff9068';
    ctx.fillRect(28, h - 102, w - 56, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 20px ${FONT_JP}`;
    ctx.fillText('24時間・P有', w * 0.5, h - 84);
  });
}

/**
 * Store entrance welcome mat ("いらっしゃいませ").
 */
export function createWelcomeMatTexture() {
  return makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#36557d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffcfab';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);

    ctx.fillStyle = '#fff5e6';
    ctx.font = `800 48px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('いらっしゃいませ', w * 0.5, h * 0.5);
  });
}

/**
 * Pastel Japanese drink vending machine front display.
 */
export function createVendingFrontTexture(variant = 0) {
  return makeCanvasTexture(256, 512, (ctx, w, h) => {
    const bodyCol = variant === 0 ? '#dff1fa' : '#e5f7ee';
    const trimCol = variant === 0 ? '#57a4d4' : '#73cca8';

    ctx.fillStyle = bodyCol;
    ctx.fillRect(0, 0, w, h);

    // Top illuminated display window
    ctx.fillStyle = '#fcfaf4';
    ctx.fillRect(14, 18, w - 28, 240);
    ctx.strokeStyle = trimCol;
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 18, w - 28, 240);

    // 3 rows of miniature colorful drink cans/bottles
    const palette = [
      '#5ea8d6', '#7cd3b5', '#ff9d76', '#f7cf72',
      '#e57c8a', '#8fc8a9', '#6fb4e3', '#f4a875',
    ];
    for (let row = 0; row < 3; row++) {
      const y = 34 + row * 74;
      // Shelf rail
      ctx.fillStyle = '#e7edf2';
      ctx.fillRect(22, y + 48, w - 44, 6);

      // Hot / cold bar
      ctx.fillStyle = row === 2 && variant === 1 ? '#eb6c5e' : '#4a9cd4';
      ctx.fillRect(24, y + 55, w - 48, 12);
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 10px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText(row === 2 && variant === 1 ? 'あったか〜い' : 'つめた〜い', w * 0.5, y + 64);

      for (let col = 0; col < 6; col++) {
        const x = 28 + col * 34;
        const c = palette[(row * 6 + col + variant * 3) % palette.length];
        ctx.fillStyle = c;
        ctx.fillRect(x, y + 8, 22, 38);
        // White cap / label stripe
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 2, y + 18, 18, 9);
      }
    }

    // Center control strip
    ctx.fillStyle = trimCol;
    ctx.fillRect(14, 276, w - 28, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 18px ${FONT_JP}`;
    ctx.textAlign = 'left';
    ctx.fillText(variant === 0 ? 'しおかぜドリンク' : 'なついろ茶屋', 24, 304);

    // Coin slot & LED display
    ctx.fillStyle = '#243154';
    ctx.fillRect(w - 78, 290, 52, 24);
    ctx.fillStyle = '#8ef5c8';
    ctx.font = `700 14px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('130', w - 52, 307);

    // Pickup flap at bottom
    ctx.fillStyle = '#2e3856';
    ctx.fillRect(22, 392, w - 44, 72);
    ctx.fillStyle = '#47557a';
    ctx.fillRect(28, 398, w - 56, 20);
  });
}

/**
 * Crisp Japanese posters for the alley bulletin board and interior promos.
 */
export function createPosterTexture(kind = 0) {
  return makeCanvasTexture(256, 360, (ctx, w, h) => {
    if (kind === 0) {
      // Fireworks Festival Poster (海辺の花火大会)
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#223163');
      grad.addColorStop(0.65, '#465896');
      grad.addColorStop(1, '#f38e79');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Fireworks burst
      const cx = w * 0.54;
      const cy = h * 0.38;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? '#ffd787' : '#ff9eb5';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 14);
        ctx.lineTo(cx + Math.cos(ang) * 68, cy + Math.sin(ang) * 68);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff5e6';
      ctx.font = `900 28px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('海辺の花火大会', w * 0.5, h * 0.72);
      ctx.font = `700 18px ${FONT_JP}`;
      ctx.fillStyle = '#ffe5b8';
      ctx.fillText('8月15日  19:30〜', w * 0.5, h * 0.84);
    } else if (kind === 1) {
      // Summer Festival (しおかぜ夏祭り)
      ctx.fillStyle = '#fff3e2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#eb7763';
      ctx.fillRect(0, 0, w, 64);
      ctx.fillStyle = '#fff7ea';
      ctx.font = `900 24px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('しおかぜ夏祭り', w * 0.5, 42);

      // Paper lanterns
      const lx = [58, 128, 198];
      lx.forEach((x, i) => {
        ctx.fillStyle = i === 1 ? '#ff9d76' : '#f26d6d';
        ctx.beginPath();
        ctx.ellipse(x, 145, 28, 38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#243154';
        ctx.fillRect(x - 14, 102, 28, 8);
        ctx.fillRect(x - 14, 180, 28, 8);
      });
      ctx.fillStyle = '#243154';
      ctx.font = `800 26px ${FONT_JP}`;
      ctx.fillText('盆踊り・屋台', w * 0.5, 260);
      ctx.fillStyle = '#53a2d4';
      ctx.font = `700 20px ${FONT_JP}`;
      ctx.fillText('海岸広場にて', w * 0.5, 306);
    } else if (kind === 2) {
      // Shaved Ice (氷 かき氷)
      ctx.fillStyle = '#e7f6fd';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#5aa9d6';
      ctx.fillRect(0, h - 78, w, 78);
      // Red kanji 氷
      ctx.fillStyle = '#e05757';
      ctx.font = `900 120px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('氷', w * 0.5, 178);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 28px ${FONT_JP}`;
      ctx.fillText('かき氷フェア', w * 0.5, h - 30);
    } else if (kind === 3) {
      // Summer Beach Fair (なつ限定)
      ctx.fillStyle = '#7cd3b5';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff6e8';
      ctx.fillRect(18, 18, w - 36, h - 36);
      ctx.fillStyle = '#ff986c';
      ctx.beginPath();
      ctx.arc(w * 0.5, 130, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#243154';
      ctx.font = `900 28px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('夏限定グッズ', w * 0.5, 240);
      ctx.fillStyle = '#4e96c7';
      ctx.font = `700 20px ${FONT_JP}`;
      ctx.fillText('花火・うきわ入荷中', w * 0.5, 286);
    } else {
      // Community Notice (町内会)
      ctx.fillStyle = '#fcf8ef';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#4a8ec2';
      ctx.fillRect(20, 24, w - 40, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 22px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('町内会のお知らせ', w * 0.5, 53);
      ctx.fillStyle = '#4e5b78';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(30, 102 + i * 36, w - 60 - (i % 2) * 34, 12);
      }
      ctx.fillStyle = '#ff9d76';
      ctx.fillRect(30, 314, 96, 18);
    }
  });
}

/**
 * Hanging interior illuminated department signs.
 */
export function createInteriorSignTexture(title, subtitle, bgHex = '#53a2d4', accentHex = '#fff5e6') {
  return makeCanvasTexture(384, 96, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w * 0.5, h * 0.38);
    ctx.font = `700 17px ${FONT_JP}`;
    ctx.fillStyle = '#fff5e6';
    ctx.fillText(subtitle, w * 0.5, h * 0.72);
  });
}

/**
 * Floor guidance strip decals inside the store.
 */
export function createFloorDecalTexture(label, bgHex = '#53a2d4') {
  return makeCanvasTexture(256, 96, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, h * 0.5);
  });
}

/**
 * Classification trash bin labels.
 */
export function createTrashBinTexture(label, accentHex) {
  return makeCanvasTexture(128, 192, (ctx, w, h) => {
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, w, 48);
    ctx.fillStyle = '#243154';
    ctx.font = `800 19px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w * 0.5, 96);
    // Recycling symbol circle
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w * 0.5, 146, 20, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/**
 * Japanese road signs ("とまれ" stop sign & "うみへ →" beach sign).
 */
export function createRoadSignTexture(type = 'stop') {
  return makeCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    if (type === 'stop') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(14, 24);
      ctx.lineTo(w - 14, 24);
      ctx.lineTo(w * 0.5, h - 14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#dc4c4c';
      ctx.beginPath();
      ctx.moveTo(28, 34);
      ctx.lineTo(w - 28, 34);
      ctx.lineTo(w * 0.5, h - 28);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 44px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('とまれ', w * 0.5, 92);
    } else {
      // Blue directional beach sign
      ctx.fillStyle = '#3b7fc4';
      ctx.fillRect(10, 48, w - 20, h - 96);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(18, 56, w - 36, h - 112);

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 42px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('うみへ →', w * 0.5, h * 0.43);
      ctx.font = `700 22px ${FONT_JP}`;
      ctx.fillText('BEACH  15m', w * 0.5, h * 0.65);
    }
  });
}

/**
 * Magazine rack cover collage.
 */
export function createMagazineRackTexture() {
  return makeCanvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f5eee3';
    ctx.fillRect(0, 0, w, h);
    const cols = ['#ff9d76', '#5ea8d6', '#7cd3b5', '#f5cb6e', '#e78fa3', '#7db6e6'];
    const cw = 72;
    const ch = 100;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        const x = 18 + c * 80;
        const y = 18 + r * 116;
        ctx.fillStyle = cols[(r * 6 + c) % cols.length];
        ctx.fillRect(x, y, cw, ch);
        ctx.fillStyle = '#fff8ee';
        ctx.fillRect(x + 8, y + 10, cw - 16, 18);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(x + 12, y + 38, cw - 24, 42);
      }
    }
  });
}

/**
 * Packaged retail goods backing texture for interior shelves.
 */
export function createProductShelfTexture(variant = 0) {
  return makeCanvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff9f0';
    ctx.fillRect(0, 0, w, h);
    const sets = [
      ['#ff9d76', '#f7cf72', '#7cd3b5', '#5ea8d6'],
      ['#7cd3b5', '#fff0a8', '#e68c9a', '#6eb8e3'],
    ];
    const pal = sets[variant % sets.length];
    for (let i = 0; i < 8; i++) {
      const x = 8 + i * 31;
      ctx.fillStyle = pal[i % pal.length];
      ctx.fillRect(x, 18, 24, h - 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, 30, 18, 22);
      ctx.fillStyle = '#243154';
      ctx.fillRect(x + 5, 64, 14, 6);
    }
  });
}
