// ============================================================
// PROCEDURAL PBR TEXTURE ENGINE & FLOOR & DECOR TILE SYSTEM
// ============================================================

const TextureEngine = (() => {
  const cache = new Map();
  const imageCache = new Map(); // imageDataUrl -> HTMLImageElement (kept out of state JSON!)

  function isDrawableImage(img) {
    if (!img) return false;
    if (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) {
      return img.complete && img.naturalWidth > 0;
    }
    if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
      return img.width > 0 && img.height > 0;
    }
    return false;
  }

  function getCachedTileImage(tileSpec) {
    if (!tileSpec || !tileSpec.imageDataUrl) return null;
    const cached = imageCache.get(tileSpec.imageDataUrl);
    return isDrawableImage(cached) ? cached : null;
  }

  function loadTileImageAsync(tileSpec, onLoaded) {
    if (!tileSpec || !tileSpec.imageDataUrl) return;
    const url = tileSpec.imageDataUrl;
    const existing = imageCache.get(url);
    if (isDrawableImage(existing)) {
      if (onLoaded) onLoaded(existing);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) {
        imageCache.set(url, img);
        if (onLoaded) onLoaded(img);
      }
    };
    img.onerror = () => {};
    img.src = url;
  }

  function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function hexToRgb(hex) {
    const h = (hex || '#ffffff').replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbStr(r, g, b, a = 1) {
    const cr = Math.max(0, Math.min(255, Math.round(r)));
    const cg = Math.max(0, Math.min(255, Math.round(g)));
    const cb = Math.max(0, Math.min(255, Math.round(b)));
    return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
  }

  function lerpColor(c1, c2, t) {
    return {
      r: c1.r + (c2.r - c1.r) * t,
      g: c1.g + (c2.g - c1.g) * t,
      b: c1.b + (c2.b - c1.b) * t
    };
  }

  function makeCanvasTexture(canvas, repeatX = 1, repeatY = 1, isSRGB = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isSRGB && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  // ------------------------------------------------------------
  // 1. REALISTIC RUNNING-BOND BRICK VENEER (Natural / Limewash / Painted)
  // ------------------------------------------------------------
  function createBrickMaps(opts) {
    const {
      baseColor = '#8f4734',
      accentColor = '#5b3328',
      mortarColor = '#b9b2a4',
      paintColor = '#ebe7df',
      paintOpacity = 0, // 0 = natural brick, 0.45 = limewash, 1 = fully painted
      variation = 0.45
    } = opts;

    const key = `brick:${baseColor}:${accentColor}:${mortarColor}:${paintColor}:${paintOpacity}:${variation}`;
    if (cache.has(key)) return cache.get(key);

    const size = 512;
    const diff = document.createElement('canvas');
    const bump = document.createElement('canvas');
    diff.width = bump.width = size;
    diff.height = bump.height = size;
    const dctx = diff.getContext('2d');
    const bctx = bump.getContext('2d');

    const base = hexToRgb(baseColor);
    const acc = hexToRgb(accentColor);
    const mort = hexToRgb(mortarColor);
    const paint = hexToRgb(paintColor);
    const rand = seededRand(7508);

    // Mortar base
    const effMort = lerpColor(mort, paint, paintOpacity);
    dctx.fillStyle = rgbStr(effMort.r, effMort.g, effMort.b);
    dctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#303030';
    bctx.fillRect(0, 0, size, size);

    // 16 courses tall (16 * 2.67" ~= 42.7" -> ~3.55 ft repeat Y), 4 bricks wide (~32" -> 2.67 ft repeat X)
    const rows = 16;
    const cols = 4;
    const mortarPx = 4;
    const rowH = size / rows;
    const brickW = size / cols;

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2 === 1) ? brickW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const bx = c * brickW + offset + mortarPx * 0.5;
        const by = r * rowH + mortarPx * 0.5;
        const bw = brickW - mortarPx;
        const bh = rowH - mortarPx;

        // Realistic mid-century Pacific NW variegated brick tones (occasional dark clinker bricks!)
        const pick = rand();
        let col = { ...base };
        if (pick < 0.14 * variation) {
          col = lerpColor(base, acc, 0.65 + rand() * 0.35);
        } else if (pick < 0.35 * variation) {
          col = lerpColor(base, { r: Math.min(255, base.r + 36), g: Math.min(255, base.g + 24), b: Math.min(255, base.b + 16) }, rand() * 0.55);
        } else {
          const j = (rand() - 0.5) * 34 * variation;
          col = { r: base.r + j, g: base.g + j * 0.85, b: base.b + j * 0.7 };
        }

        // Apply limewash/paint blend with subtle organic unevenness
        const localPaint = Math.max(0, Math.min(1, paintOpacity + (paintOpacity > 0.05 && paintOpacity < 0.95 ? (rand() - 0.5) * 0.25 : 0)));
        col = lerpColor(col, paint, localPaint);

        dctx.fillStyle = rgbStr(col.r, col.g, col.b);
        dctx.fillRect(bx, by, bw, bh);

        // Brick subtle grain & edge shadow
        for (let s = 0; s < 14; s++) {
          const sx = bx + rand() * bw;
          const sy = by + rand() * bh;
          const sw = 3 + rand() * 14;
          const sh = 2 + rand() * 5;
          const delta = (rand() - 0.5) * 26 * (1 - localPaint * 0.65);
          dctx.fillStyle = rgbStr(col.r + delta, col.g + delta, col.b + delta, 0.35);
          dctx.fillRect(sx, sy, sw, sh);
        }

        // Top highlight & bottom edge depth
        dctx.fillStyle = 'rgba(255,255,255,0.08)';
        dctx.fillRect(bx, by, bw, 2);
        dctx.fillStyle = 'rgba(0,0,0,0.16)';
        dctx.fillRect(bx, by + bh - 2, bw, 2);

        // Bump map (raised brick face)
        const bVal = Math.round(195 + (rand() - 0.5) * 30);
        bctx.fillStyle = rgbStr(bVal, bVal, bVal);
        bctx.fillRect(bx, by, bw, bh);
        bctx.strokeStyle = '#999999';
        bctx.lineWidth = 1.5;
        bctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      }
    }

    const res = {
      map: makeCanvasTexture(diff, 1, 1, true),
      bumpMap: makeCanvasTexture(bump, 1, 1, false),
      tileW: 2.67, // feet per repeat X
      tileH: 3.55  // feet per repeat Y
    };
    cache.set(key, res);
    return res;
  }

  // ------------------------------------------------------------
  // 2. REALISTIC BEVELED HORIZONTAL LAP SIDING (4", 6", 8" reveal)
  // ------------------------------------------------------------
  function createLapSidingMaps(opts) {
    const {
      color = '#eaedf0',
      lapInches = 7, // 4, 6, 7, 8 inch exposure
      woodGrain = 0.25
    } = opts;

    const key = `siding:${color}:${lapInches}:${woodGrain}`;
    if (cache.has(key)) return cache.get(key);

    const size = 512;
    const diff = document.createElement('canvas');
    const bump = document.createElement('canvas');
    diff.width = bump.width = size;
    diff.height = bump.height = size;
    const dctx = diff.getContext('2d');
    const bctx = bump.getContext('2d');

    const base = hexToRgb(color);
    const rand = seededRand(5608);
    // 8 lap courses in 512px texture
    const courses = 8;
    const courseH = size / courses;
    const tileH = (courses * lapInches) / 12; // feet per vertical repeat
    const tileW = 6.0;

    for (let i = 0; i < courses; i++) {
      const y0 = i * courseH;
      // Bevel gradient: top of plank tucked under upper plank shadow, bottom sticks out catching light
      const grad = dctx.createLinearGradient(0, y0, 0, y0 + courseH);
      const topShade = 0.87;
      const midShade = 1.00;
      const botShade = 1.04;
      grad.addColorStop(0.0, rgbStr(base.r * 0.56, base.g * 0.56, base.b * 0.56)); // crisp cast shadow under lap above
      grad.addColorStop(0.09, rgbStr(base.r * topShade, base.g * topShade, base.b * topShade));
      grad.addColorStop(0.55, rgbStr(base.r * midShade, base.g * midShade, base.b * midShade));
      grad.addColorStop(0.93, rgbStr(base.r * botShade, base.g * botShade, base.b * botShade));
      grad.addColorStop(0.96, rgbStr(base.r * 0.62, base.g * 0.62, base.b * 0.62)); // crisp bottom lip bevel
      grad.addColorStop(1.0, rgbStr(base.r * 0.42, base.g * 0.42, base.b * 0.42));
      dctx.fillStyle = grad;
      dctx.fillRect(0, y0, size, courseH);

      // Subtle wood grain & board seam
      if (woodGrain > 0.01) {
        for (let g = 0; g < 18; g++) {
          const gy = y0 + 5 + rand() * (courseH - 9);
          const alpha = (0.04 + rand() * 0.06) * woodGrain;
          dctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
          dctx.fillRect(0, gy, size, 1 + rand() * 1.5);
        }
      }
      // Subtle butt joint seam
      const seamX = Math.floor(rand() * size);
      dctx.fillStyle = 'rgba(0,0,0,0.16)';
      dctx.fillRect(seamX, y0 + 2, 1.5, courseH - 4);

      // Bump map: sloped bevel ramp (dark at top, bright at bottom edge, sharp drop at lap!)
      const bgrad = bctx.createLinearGradient(0, y0, 0, y0 + courseH);
      bgrad.addColorStop(0.0, '#181818');
      bgrad.addColorStop(0.06, '#707070');
      bgrad.addColorStop(0.92, '#f0f0f0');
      bgrad.addColorStop(0.96, '#808080');
      bgrad.addColorStop(1.0, '#121212');
      bctx.fillStyle = bgrad;
      bctx.fillRect(0, y0, size, courseH);
    }

    const res = {
      map: makeCanvasTexture(diff, 1, 1, true),
      bumpMap: makeCanvasTexture(bump, 1, 1, false),
      tileW,
      tileH
    };
    cache.set(key, res);
    return res;
  }

  // ------------------------------------------------------------
  // 3. ARCHITECTURAL SHINGLE ROOF TEXTURE
  // ------------------------------------------------------------
  function createRoofMaps(color = '#3b4046') {
    const key = `roof:${color}`;
    if (cache.has(key)) return cache.get(key);
    const size = 512;
    const diff = document.createElement('canvas');
    const bump = document.createElement('canvas');
    diff.width = bump.width = size;
    diff.height = bump.height = size;
    const dctx = diff.getContext('2d');
    const bctx = bump.getContext('2d');
    const base = hexToRgb(color);
    const rand = seededRand(98115);

    dctx.fillStyle = color;
    dctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#555555';
    bctx.fillRect(0, 0, size, size);

    const rows = 12;
    const rowH = size / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      let x = -(rand() * 40);
      while (x < size) {
        const w = 36 + rand() * 54;
        const delta = (rand() - 0.5) * 26;
        const grad = dctx.createLinearGradient(0, y, 0, y + rowH);
        grad.addColorStop(0, rgbStr(base.r + delta - 16, base.g + delta - 16, base.b + delta - 16));
        grad.addColorStop(0.85, rgbStr(base.r + delta + 6, base.g + delta + 6, base.b + delta + 6));
        grad.addColorStop(1, rgbStr(base.r - 30, base.g - 30, base.b - 30));
        dctx.fillStyle = grad;
        dctx.fillRect(x, y, w - 2, rowH - 1);

        const bv = Math.round(140 + rand() * 80);
        bctx.fillStyle = rgbStr(bv, bv, bv);
        bctx.fillRect(x, y, w - 2, rowH - 2);
        x += w;
      }
      dctx.fillStyle = 'rgba(0,0,0,0.35)';
      dctx.fillRect(0, y + rowH - 2, size, 2);
    }

    // Subtle granule noise
    for (let i = 0; i < 2500; i++) {
      const gx = rand() * size;
      const gy = rand() * size;
      dctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
      dctx.fillRect(gx, gy, 2, 2);
    }

    const res = {
      map: makeCanvasTexture(diff, 1, 1, true),
      bumpMap: makeCanvasTexture(bump, 1, 1, false),
      tileW: 5.5,
      tileH: 5.5
    };
    cache.set(key, res);
    return res;
  }

  // ------------------------------------------------------------
  // 4. CONCRETE & HARDWOOD BASE TEXTURES
  // ------------------------------------------------------------
  function createConcreteMap(color = '#9fa4a8') {
    const key = `conc:${color}`;
    if (cache.has(key)) return cache.get(key);
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const base = hexToRgb(color);
    const rand = seededRand(404);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const d = (rand() - 0.5) * 26;
      ctx.fillStyle = rgbStr(base.r + d, base.g + d, base.b + d, 0.28);
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 14, 1 + rand() * 6);
    }
    // Subtle form board lines
    for (let y = 0; y < size; y += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.fillRect(0, y, size, 2);
    }
    const tex = makeCanvasTexture(c, 1, 1, true);
    cache.set(key, tex);
    return tex;
  }

  // ------------------------------------------------------------
  // 5. FLOOR & DECOR TILE TEXTURE GENERATOR (Procedural + Uploaded Image!)
  // ------------------------------------------------------------
  // tileSpec: {
  //   id, name, style ('marble'|'wood'|'zellige'|'stone'|'terrazzo'|'concrete'|'solid'|'image'),
  //   baseColor, veinColor, groutColor, groutWidth (0..1),
  //   tileW (inches), tileH (inches),
  //   pattern ('grid'|'running'|'offset33'|'vertical'|'herringbone'|'hex'|'diagonal'),
  //   finish ('polished'|'satin'|'matte'|'textured'),
  //   imageDataUrl (optional real Floor & Decor swatch image),
  //   sourceUrl (optional Floor & Decor link)
  // }
  function renderTileCanvas(tileSpec, outSize = 512, loadedImg = null) {
    const diff = document.createElement('canvas');
    const bump = document.createElement('canvas');
    diff.width = bump.width = outSize;
    diff.height = bump.height = outSize;
    const ctx = diff.getContext('2d');
    const bctx = bump.getContext('2d');

    const base = hexToRgb(tileSpec.baseColor || '#ece9e2');
    const vein = hexToRgb(tileSpec.veinColor || '#b7b2a8');
    const grout = tileSpec.groutColor || '#cfc9be';
    const rand = seededRand((tileSpec.id || 'tile').split('').reduce((a, ch) => a + ch.charCodeAt(0) * 31, 17));

    // Fill grout background
    ctx.fillStyle = grout;
    ctx.fillRect(0, 0, outSize, outSize);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, 0, outSize, outSize);

    const pattern = tileSpec.pattern || 'running';
    const wIn = Math.max(2, Number(tileSpec.tileW) || 12);
    const hIn = Math.max(2, Number(tileSpec.tileH) || 24);
    const groutPx = Math.max(1, Math.round((tileSpec.groutWidth ?? 0.35) * 8));

    // Helper to paint a single tile body inside current clipped region (x,y,w,h)
    function paintTileFace(x, y, w, h, tileIdx) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      if (isDrawableImage(loadedImg)) {
        // Slight per-tile flip/crop variation so tiled swatch feels authentic
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        if (tileIdx % 2 === 1) ctx.scale(-1, 1);
        if (tileIdx % 4 === 2) ctx.scale(1, -1);
        try {
          ctx.drawImage(loadedImg, -w / 2, -h / 2, w, h);
        } catch (_) {
          ctx.fillStyle = tileSpec.baseColor || '#ece9e2';
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();
      } else {
        const style = tileSpec.style || 'marble';
        // Subtle per-tile tonal variation (stronger for zellige/stone/wood)
        const varyAmt = style === 'zellige' ? 28 : style === 'wood' ? 22 : style === 'stone' ? 18 : 10;
        const j = (rand() - 0.5) * varyAmt;
        const c = { r: base.r + j, g: base.g + j * 0.95, b: base.b + j * 0.9 };
        ctx.fillStyle = rgbStr(c.r, c.g, c.b);
        ctx.fillRect(x, y, w, h);

        if (style === 'marble') {
          // Soft marble clouding + diagonal veins
          for (let k = 0; k < 4; k++) {
            const cx = x + rand() * w;
            const cy = y + rand() * h;
            const rad = Math.max(w, h) * (0.25 + rand() * 0.45);
            const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
            g.addColorStop(0, rgbStr(vein.r, vein.g, vein.b, 0.14));
            g.addColorStop(1, rgbStr(vein.r, vein.g, vein.b, 0));
            ctx.fillStyle = g;
            ctx.fillRect(x, y, w, h);
          }
          const veins = 2 + Math.floor(rand() * 3);
          for (let v = 0; v < veins; v++) {
            ctx.beginPath();
            let vx = x + rand() * w;
            let vy = y + rand() * h * 0.3;
            ctx.moveTo(vx, vy);
            const steps = 6;
            for (let s = 1; s <= steps; s++) {
              vx += (rand() - 0.35) * (w * 0.35);
              vy += (h / steps) * (0.7 + rand() * 0.5);
              ctx.lineTo(vx, vy);
            }
            ctx.strokeStyle = rgbStr(vein.r, vein.g, vein.b, 0.35 + rand() * 0.35);
            ctx.lineWidth = 0.8 + rand() * 2.4;
            ctx.stroke();
          }
        } else if (style === 'wood') {
          const horiz = w >= h;
          const lines = 22;
          for (let l = 0; l < lines; l++) {
            const frac = l / lines;
            const delta = (rand() - 0.5) * 26;
            ctx.strokeStyle = rgbStr(c.r + delta, c.g + delta * 0.85, c.b + delta * 0.7, 0.35);
            ctx.lineWidth = 1 + rand() * 2;
            ctx.beginPath();
            if (horiz) {
              const ly = y + frac * h;
              ctx.moveTo(x, ly);
              ctx.bezierCurveTo(x + w * 0.33, ly + (rand() - 0.5) * 6, x + w * 0.66, ly + (rand() - 0.5) * 6, x + w, ly);
            } else {
              const lx = x + frac * w;
              ctx.moveTo(lx, y);
              ctx.bezierCurveTo(lx + (rand() - 0.5) * 6, y + h * 0.33, lx + (rand() - 0.5) * 6, y + h * 0.66, lx, y + h);
            }
            ctx.stroke();
          }
        } else if (style === 'zellige') {
          // Handmade glossy ceramic subtle ripple & edge glaze
          const g = ctx.createLinearGradient(x, y, x + w, y + h);
          g.addColorStop(0, 'rgba(255,255,255,0.18)');
          g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
          g.addColorStop(1, 'rgba(0,0,0,0.14)');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, w, h);
        } else if (style === 'terrazzo') {
          const palette = [vein, { r: 215, g: 165, b: 120 }, { r: 95, g: 105, b: 112 }, { r: 235, g: 230, b: 220 }];
          const chips = Math.max(12, Math.round((w * h) / 480));
          for (let k = 0; k < chips; k++) {
            const pc = palette[Math.floor(rand() * palette.length)];
            const cx = x + rand() * w;
            const cy = y + rand() * h;
            const cr = 2 + rand() * 7;
            ctx.fillStyle = rgbStr(pc.r, pc.g, pc.b, 0.82);
            ctx.beginPath();
            ctx.moveTo(cx + cr, cy);
            for (let p = 1; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2 + rand() * 0.4;
              const rr = cr * (0.6 + rand() * 0.55);
              ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fill();
          }
        } else if (style === 'stone' || style === 'concrete') {
          const specks = Math.max(30, Math.round((w * h) / 220));
          for (let k = 0; k < specks; k++) {
            const d = (rand() - 0.5) * 34;
            ctx.fillStyle = rgbStr(c.r + d, c.g + d, c.b + d, 0.25);
            ctx.fillRect(x + rand() * w, y + rand() * h, 2 + rand() * 14, 2 + rand() * 10);
          }
        }
      }

      // Subtle bevel edge highlight for realism
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx.restore();

      // Bump face
      bctx.fillStyle = tileSpec.style === 'zellige' ? rgbStr(205 + (rand() - 0.5) * 35, 205, 205) : '#e2e2e2';
      bctx.fillRect(x, y, w, h);
    }

    // Determine physical coverage of this repeating canvas (in inches)
    let spanWIn = 48;
    let spanHIn = 48;

    if (pattern === 'hex') {
      // Hexagon mosaic
      const cols = 6;
      const hexR = outSize / (cols * Math.sqrt(3));
      const dx = Math.sqrt(3) * hexR;
      const dy = 1.5 * hexR;
      const rows = Math.ceil(outSize / dy) + 2;
      spanWIn = cols * Math.max(2, Math.min(wIn, 10));
      spanHIn = spanWIn;

      let idx = 0;
      for (let r = -1; r < rows; r++) {
        for (let c = -1; c <= cols + 1; c++) {
          const cx = c * dx + (r % 2 === 0 ? 0 : dx * 0.5);
          const cy = r * dy;
          const rDraw = hexR - groutPx * 0.55;
          ctx.save();
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k - Math.PI / 6;
            const px = cx + Math.cos(a) * rDraw;
            const py = cy + Math.sin(a) * rDraw;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.clip();
          paintTileFace(cx - rDraw, cy - rDraw, rDraw * 2, rDraw * 2, idx++);
          ctx.restore();

          bctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (Math.PI / 3) * k - Math.PI / 6;
            const px = cx + Math.cos(a) * rDraw;
            const py = cy + Math.sin(a) * rDraw;
            if (k === 0) bctx.moveTo(px, py); else bctx.lineTo(px, py);
          }
          bctx.closePath();
          bctx.fillStyle = '#e0e0e0';
          bctx.fill();
        }
      }
    } else if (pattern === 'herringbone') {
      // Crisp 90-degree interlocking herringbone
      const ratio = Math.max(2, Math.min(5, Math.round(Math.max(wIn, hIn) / Math.min(wIn, hIn)) || 3));
      const units = 12; // canvas subdivided into 12x12 minor grid cells
      const u = outSize / units;
      spanWIn = units * Math.min(wIn, hIn);
      spanHIn = spanWIn;
      let idx = 0;
      for (let gy = -ratio; gy < units + ratio; gy++) {
        for (let gx = -ratio; gx < units + ratio; gx++) {
          const phase = ((gx - gy) % (ratio * 2) + ratio * 2) % (ratio * 2);
          if (phase === 0) {
            // Horizontal plank (ratio x 1)
            paintTileFace(gx * u + groutPx * 0.5, gy * u + groutPx * 0.5, ratio * u - groutPx, u - groutPx, idx++);
          } else if (phase === ratio) {
            // Vertical plank (1 x ratio)
            paintTileFace(gx * u + groutPx * 0.5, gy * u + groutPx * 0.5, u - groutPx, ratio * u - groutPx, idx++);
          }
        }
      }
    } else {
      // Grid, Running Bond (50%), Offset 1/3, Vertical Stack, or Diagonal
      // Respect explicit W x H orientation (e.g., 3x12 vertical vs 12x3 horizontal, 36x12 wide slab);
      // pattern === 'vertical' always forces tall orientation.
      const isVert = pattern === 'vertical';
      const tw = isVert ? Math.min(wIn, hIn) : wIn;
      const th = isVert ? Math.max(wIn, hIn) : hIn;
      // Choose clean integer counts so both small (3x12) and large (36x12) tiles scale accurately!
      const targetSpanIn = Math.max(36, Math.min(72, Math.max(tw, th) * 2));
      const cols = Math.max(2, Math.min(12, Math.round(targetSpanIn / tw)));
      const rows = Math.max(2, Math.min(12, Math.round(targetSpanIn / th)));
      spanWIn = cols * tw;
      spanHIn = rows * th;

      const cellW = outSize / cols;
      const cellH = outSize / rows;
      const shiftFrac = pattern === 'running' ? 0.5 : pattern === 'offset33' ? (1 / 3) : 0;

      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const shift = ((r * shiftFrac) % 1) * cellW;
        for (let c = -1; c <= cols; c++) {
          const tx = c * cellW + shift + groutPx * 0.5;
          const ty = r * cellH + groutPx * 0.5;
          paintTileFace(tx, ty, cellW - groutPx, cellH - groutPx, idx++);
        }
      }
    }

    return {
      diffCanvas: diff,
      bumpCanvas: bump,
      spanWFt: spanWIn / 12,
      spanHFt: spanHIn / 12,
      diagonal: pattern === 'diagonal'
    };
  }

  function createTileMaterial(tileSpec, surfaceWFt, surfaceHFt, onAsyncUpdate) {
    const roughnessMap = { polished: 0.14, satin: 0.38, matte: 0.68, textured: 0.85 };
    const roughness = roughnessMap[tileSpec.finish] ?? 0.45;
    const bumpScale = tileSpec.finish === 'textured' ? 0.055 : tileSpec.style === 'zellige' ? 0.04 : 0.022;

    const buildMatFromCanvas = (rendered) => {
      const rx = Math.max(0.25, surfaceWFt / rendered.spanWFt);
      const ry = Math.max(0.25, surfaceHFt / rendered.spanHFt);
      const map = makeCanvasTexture(rendered.diffCanvas, rx, ry, true);
      const bump = makeCanvasTexture(rendered.bumpCanvas, rx, ry, false);
      if (rendered.diagonal) {
        map.center.set(0.5, 0.5);
        map.rotation = Math.PI / 4;
        bump.center.set(0.5, 0.5);
        bump.rotation = Math.PI / 4;
      }
      return { map, bump };
    };

    const cachedImg = getCachedTileImage(tileSpec);
    const rendered = renderTileCanvas(tileSpec, 512, cachedImg);
    const { map, bump } = buildMatFromCanvas(rendered);

    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale,
      roughness,
      metalness: tileSpec.finish === 'polished' ? 0.08 : 0.02
    });

    // If tile has an imageDataUrl or remote URL not yet loaded into Image, load asynchronously
    if (tileSpec.imageDataUrl && !cachedImg) {
      loadTileImageAsync(tileSpec, (img) => {
        const r2 = renderTileCanvas(tileSpec, 512, img);
        const maps2 = buildMatFromCanvas(r2);
        mat.map = maps2.map;
        mat.bumpMap = maps2.bump;
        mat.needsUpdate = true;
        if (onAsyncUpdate) onAsyncUpdate();
      });
    }

    return mat;
  }

  function createTileThumbnail(tileSpec, onAsyncThumb) {
    const cachedImg = getCachedTileImage(tileSpec);
    const rendered = renderTileCanvas(tileSpec, 160, cachedImg);
    if (tileSpec && tileSpec.imageDataUrl && !cachedImg && onAsyncThumb) {
      loadTileImageAsync(tileSpec, (img) => {
        const r2 = renderTileCanvas(tileSpec, 160, img);
        onAsyncThumb(r2.diffCanvas.toDataURL('image/jpeg', 0.82));
      });
    }
    return rendered.diffCanvas.toDataURL('image/jpeg', 0.82);
  }

  // ------------------------------------------------------------
  // 6. SMART FLOOR & DECOR URL PARSER (Works 100% Offline + Image URLs!)
  // ------------------------------------------------------------
  function parseFloorAndDecorUrl(rawUrl) {
    const urlStr = (rawUrl || '').trim();
    if (!urlStr) return null;

    // Check if it's a direct image URL (right-click "Copy Image Address")
    const isDirectImage = /\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(urlStr) || urlStr.includes('images.flooranddecor.com') || urlStr.includes('scene7.com/is/image');

    let slug = urlStr;
    try {
      const cleaned = urlStr.replace(/^https?:\/\/[^/]+\//i, '').split('?')[0].split('#')[0];
      const parts = cleaned.split('/').filter(Boolean);
      slug = parts[parts.length - 1] || parts[0] || urlStr;
      slug = slug.replace(/\.html?$/i, '');
    } catch (_) {
      // Allow pasting just a product name or slug too!
    }

    const lower = (urlStr + ' ' + slug).toLowerCase();

    // Extract SKU (Floor & Decor 9-digit product IDs like 100999234)
    const skuMatch = slug.match(/(\d{7,10})/);
    const sku = skuMatch ? skuMatch[1] : '';

    // Pretty display name from slug
    const cleanName = slug
      .replace(/-\d{7,10}$/, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, ch => ch.toUpperCase())
      .trim() || 'Floor & Decor Tile';

    // Detect finish
    let finish = 'matte';
    if (/(polished|glossy|shiny|glazed|glass|lappato)/i.test(lower)) finish = 'polished';
    else if (/(honed|satin|semi)/i.test(lower)) finish = 'satin';
    else if (/(textured|rustic|cleft|split|tumbled|slate|fluted)/i.test(lower)) finish = 'textured';

    // Detect style & default colors
    let style = 'marble';
    let baseColor = '#ebe7df';
    let veinColor = '#b3ada3';
    let groutColor = '#d6d1c7';

    if (/(wood|oak|walnut|maple|hickory|plank|ash|birch|teak|pine|cherry|mahogany|driftwood|acacia|bamboo)/i.test(lower)) {
      style = 'wood';
      baseColor = '#c59d6f';
      veinColor = '#936e45';
      groutColor = '#8a6b4a';
    } else if (/(zellige|handmade|artisan|cloe|artisan|ceramic|subway|metro|picket)/i.test(lower)) {
      style = 'zellige';
      baseColor = '#eceae4';
      veinColor = '#d3cfc6';
      groutColor = '#d8d5ce';
    } else if (/(terrazzo|venetian|speckle)/i.test(lower)) {
      style = 'terrazzo';
      baseColor = '#e6e2da';
      veinColor = '#7d7a74';
      groutColor = '#cbc6bc';
    } else if (/(terracotta|cotto|clay|saltillo|brick)/i.test(lower)) {
      style = 'stone';
      baseColor = '#b96747';
      veinColor = '#8e452b';
      groutColor = '#9e8d7e';
    } else if (/(slate|basalt|limestone|travertine|quartzite|sandstone|stone)/i.test(lower)) {
      style = 'stone';
      baseColor = '#707478';
      veinColor = '#4e5256';
      groutColor = '#66696c';
    } else if (/(concrete|cement|industrial|urban)/i.test(lower)) {
      style = 'concrete';
      baseColor = '#9fa2a4';
      veinColor = '#7f8386';
      groutColor = '#8b8e90';
    } else if (/(calacatta|carrara|statuario|marble|onyx|nero|marquina|bianco|dolomite)/i.test(lower)) {
      style = 'marble';
      baseColor = '#f1efe9';
      veinColor = '#b4b1ab';
      groutColor = '#e2dfd9';
    }

    // Refine color from keywords in the Floor & Decor URL!
    if (/(calacatta.*gold|gold|oro|warm.*marble)/i.test(lower)) { baseColor = '#f4f0e8'; veinColor = '#bfa271'; }
    else if (/(carrara|bianco|white|snow|ivory|alabaster|pearl|ice|arctic)/i.test(lower)) {
      if (style === 'wood') { baseColor = '#d8c5a8'; veinColor = '#b69f7d'; }
      else { baseColor = '#f2f0ec'; veinColor = '#bab8b4'; }
    } else if (/(black|nero|marquina|charcoal|obsidian|midnight|ebony|graphite|anthracite)/i.test(lower)) {
      baseColor = '#2d3136'; veinColor = '#6a7078'; groutColor = '#25282c';
    } else if (/(navy|cobalt|indigo|midnight.*blue|marine|sapphire)/i.test(lower)) {
      baseColor = '#223a56'; veinColor = '#182b42'; groutColor = '#cfd4da';
    } else if (/(blue|sky|ocean|denim|slate.*blue|aqua|teal)/i.test(lower)) {
      baseColor = '#4b738a'; veinColor = '#345568'; groutColor = '#d7dde2';
    } else if (/(emerald|forest|hunter|pine.*green|jade|dark.*green)/i.test(lower)) {
      baseColor = '#245243'; veinColor = '#183b2f'; groutColor = '#cfd6d2';
    } else if (/(sage|olive|mint|eucalyptus|moss|green|celadon)/i.test(lower)) {
      baseColor = '#7b9482'; veinColor = '#5e7665'; groutColor = '#d9ddd8';
    } else if (/(walnut|espresso|dark.*oak|smoked|chocolate|cocoa)/i.test(lower)) {
      baseColor = '#6b4d37'; veinColor = '#4a3322'; groutColor = '#553c2a';
    } else if (/(honey|natural.*oak|amber|golden.*oak|warm.*oak)/i.test(lower)) {
      baseColor = '#c69963'; veinColor = '#9b7243'; groutColor = '#9f7c51';
    } else if (/(gray|grey|silver|ash|pewter|fog|mist|dove)/i.test(lower)) {
      baseColor = '#999da1'; veinColor = '#73777b'; groutColor = '#8d9195';
    } else if (/(beige|cream|sand|taupe|greige|travertine|ivory|almond|bone|champagne|linen|oat)/i.test(lower)) {
      baseColor = '#d8cbb8'; veinColor = '#b5a48e'; groutColor = '#c9bda9';
    } else if (/(pink|blush|rose|coral|terracotta|rust|rustic.*red)/i.test(lower)) {
      baseColor = '#c47963'; veinColor = '#9c5945'; groutColor = '#c9b7ad';
    }

    // Detect size & pattern from URL!
    let pattern = 'running';
    let tileW = 12;
    let tileH = 24;

    if (/(herringbone|chevron)/i.test(lower)) { pattern = 'herringbone'; tileW = 3; tileH = 12; }
    else if (/(hex|hexagon|honeycomb)/i.test(lower)) { pattern = 'hex'; tileW = 4; tileH = 4; }
    else if (/(penny|round)/i.test(lower)) { pattern = 'hex'; tileW = 2; tileH = 2; }
    else if (/(subway|3x12|3-x-12|4x12|4-x-12|3x6|2x8|picket)/i.test(lower)) { pattern = 'running'; tileW = 12; tileH = 3; }
    else if (/(stacked|vertical)/i.test(lower)) { pattern = 'vertical'; tileW = 4; tileH = 12; }
    else if (style === 'wood') { pattern = 'offset33'; tileW = 36; tileH = 7; }
    else if (style === 'zellige') { pattern = 'grid'; tileW = 5; tileH = 5; }

    // Explicit dimension match like 24x48, 12x24, 8x48, 6x36, 4x12, 24-x-24
    const dimMatch = lower.match(/(\d{1,2})\s*(?:in)?\s*[-_]?x[-_]?\s*(\d{1,2})/);
    if (dimMatch) {
      const a = parseInt(dimMatch[1], 10);
      const b = parseInt(dimMatch[2], 10);
      if (a >= 2 && a <= 48 && b >= 2 && b <= 60) {
        tileW = Math.max(a, b);
        tileH = Math.min(a, b);
        if (a === b && pattern === 'running') pattern = 'grid';
      }
    }

    return {
      id: 'fd_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      name: cleanName + (sku ? ` (#${sku})` : ''),
      style: isDirectImage ? 'image' : style,
      baseColor,
      veinColor,
      groutColor,
      groutWidth: style === 'wood' ? 0.12 : style === 'zellige' ? 0.25 : 0.3,
      tileW,
      tileH,
      pattern,
      finish,
      imageDataUrl: isDirectImage ? urlStr : null,
      sourceUrl: urlStr.startsWith('http') ? urlStr : ''
    };
  }

  return {
    createBrickMaps,
    createLapSidingMaps,
    createRoofMaps,
    createConcreteMap,
    createTileMaterial,
    createTileThumbnail,
    parseFloorAndDecorUrl
  };
})();
