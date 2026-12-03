(function (root) {
  'use strict';

  // High-contrast palette for question cards.
  const PALETTE = [
    { name: 'kırmızı', fill: '#cc2629', light: '#ff6f60', dark: '#ab000d' },
    { name: 'sarı', fill: '#fdd835', light: '#fff176', dark: '#c6a700' },
    { name: 'mavi', fill: '#29b6f6', light: '#81d4fa', dark: '#0277bd' },
    { name: 'yeşil', fill: '#43a047', light: '#81c784', dark: '#1b5e20' },
    { name: 'turuncu', fill: '#fb8c00', light: '#ffb74d', dark: '#c25e00' },
    { name: 'mor', fill: '#8e24aa', light: '#ce93d8', dark: '#5c007a' },
    { name: 'pembe', fill: '#fa78b1', light: '#ffb5d3', dark: '#ad1457' },
    { name: 'lacivert', fill: '#3949ab', light: '#7986cb', dark: '#1a237e' }
  ];

  const COLORS = PALETTE.map(c => c.name);
  const INK = '#1c2432';
  const SILHOUETTE = '#1b2230';

  const SHAPES = [
    'daire', 'kare', 'üçgen', 'eşkenar dörtgen', 'yıldız', 'ok',
    'L şekli', 'çapraz', 'yarım daire', 'altıgen', 'hilal', 'bayrak'
  ];

  // Curated illustrated objects (used for Analogy, Matching, Attention, Shadow & Memory)
  const OBJECT_META = {
    hammer: { label: 'çekiç' },
    nails: { label: 'çiviler' },
    paintbrush: { label: 'boya fırçası' },
    paintbucket: { label: 'boya kovası' },
    key: { label: 'anahtar' },
    padlock: { label: 'asma kilit' },
    umbrella: { label: 'şemsiye' },
    raincloud: { label: 'yağmur bulutu' },
    pencil: { label: 'kalem' },
    notebook: { label: 'defter' },
    scissors: { label: 'makas' },
    paper: { label: 'kâğıt' },
    rocket: { label: 'roket' },
    planet: { label: 'gezegen' },
    sailboat: { label: 'yelkenli' },
    anchor: { label: 'çapa' },
    butterfly: { label: 'kelebek' },
    flower: { label: 'çiçek' },
    bird: { label: 'kuş' },
    nest: { label: 'kuş yuvası' },
    fish: { label: 'balık' },
    crown: { label: 'taç' },
    castle: { label: 'kale' },
    lamp: { label: 'masa lambası' },
    lightbulb: { label: 'ampul' },
    backpack: { label: 'okul çantası' },
    book: { label: 'kitap' },
    soccerball: { label: 'futbol topu' },
    skateboard: { label: 'kaykay' },
    bicycle: { label: 'bisiklet' },
    apple: { label: 'elma' },
    tree: { label: 'ağaç' },
    sun: { label: 'güneş' },
    sunglasses: { label: 'güneş gözlüğü' },
    house: { label: 'ev' },
    robot: { label: 'robot' },
    cat: { label: 'kedi' },
    teapot: { label: 'çaydanlık' },
    car: { label: 'araba' },
    clock: { label: 'saat' },
    bee: { label: 'arı' },
    honeycomb: { label: 'bal peteği' },
    bone: { label: 'kemik' },
    dog: { label: 'köpek' },
    drum: { label: 'davul' },
    musicnote: { label: 'nota' }
  };

  function poly(ctx, pts, fill, stroke = INK, lw = 0.065) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function disc(ctx, x, y, r, fill, stroke = INK, lw = 0.065) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function oval(ctx, x, y, rx, ry, rot, fill, stroke = INK, lw = 0.065) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function roundRect(ctx, x, y, w, h, r, fill, stroke = INK, lw = 0.065) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  function seg(ctx, x1, y1, x2, y2, stroke = INK, lw = 0.07) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // Build geometric shape path in [-1, 1] space
  function shapePath(ctx, shape) {
    ctx.beginPath();
    switch (shape) {
      case 0: // daire
        ctx.arc(0, 0, 0.86, 0, Math.PI * 2);
        break;
      case 1: // kare
        ctx.rect(-0.76, -0.76, 1.52, 1.52);
        break;
      case 2: // üçgen (pointing UP at turn=0, RIGHT at turn=1)
        ctx.moveTo(0, -0.9);
        ctx.lineTo(0.88, 0.78);
        ctx.lineTo(-0.88, 0.78);
        ctx.closePath();
        break;
      case 3: // eşkenar dörtgen
        ctx.moveTo(0, -0.92);
        ctx.lineTo(0.84, 0);
        ctx.lineTo(0, 0.92);
        ctx.lineTo(-0.84, 0);
        ctx.closePath();
        break;
      case 4: // yıldız
        for (let i = 0; i < 10; i++) {
          const a = i * Math.PI / 5 - Math.PI / 2;
          const r = i % 2 ? 0.43 : 0.92;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        break;
      case 5: // ok (pointing UP at turn=0)
        ctx.moveTo(0, -0.92);
        ctx.lineTo(0.82, -0.08);
        ctx.lineTo(0.34, -0.08);
        ctx.lineTo(0.34, 0.86);
        ctx.lineTo(-0.34, 0.86);
        ctx.lineTo(-0.34, -0.08);
        ctx.lineTo(-0.82, -0.08);
        ctx.closePath();
        break;
      case 6: // L şekli (asymmetric!)
        ctx.moveTo(-0.72, -0.84);
        ctx.lineTo(-0.14, -0.84);
        ctx.lineTo(-0.14, 0.24);
        ctx.lineTo(0.76, 0.24);
        ctx.lineTo(0.76, 0.84);
        ctx.lineTo(-0.72, 0.84);
        ctx.closePath();
        break;
      case 7: // çapraz / artı
        ctx.moveTo(-0.32, -0.86);
        ctx.lineTo(0.32, -0.86);
        ctx.lineTo(0.32, -0.32);
        ctx.lineTo(0.86, -0.32);
        ctx.lineTo(0.86, 0.32);
        ctx.lineTo(0.32, 0.32);
        ctx.lineTo(0.32, 0.86);
        ctx.lineTo(-0.32, 0.86);
        ctx.lineTo(-0.32, 0.32);
        ctx.lineTo(-0.86, 0.32);
        ctx.lineTo(-0.86, -0.32);
        ctx.lineTo(-0.32, -0.32);
        ctx.closePath();
        break;
      case 8: // yarım daire (dome UP at turn=0)
        ctx.arc(0, 0.28, 0.84, Math.PI, Math.PI * 2);
        ctx.closePath();
        break;
      case 9: // altıgen
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 - Math.PI / 6;
          if (i === 0) ctx.moveTo(Math.cos(a) * 0.88, Math.sin(a) * 0.88);
          else ctx.lineTo(Math.cos(a) * 0.88, Math.sin(a) * 0.88);
        }
        ctx.closePath();
        break;
      case 10: // hilal
        ctx.arc(0, 0, 0.85, 0.45, Math.PI * 2 - 0.45);
        ctx.arc(0.34, 0, 0.66, Math.PI * 2 - 0.72, 0.72, true);
        ctx.closePath();
        break;
      case 11: // bayrak (asymmetric pennant!)
        ctx.moveTo(-0.62, -0.86);
        ctx.lineTo(0.78, -0.36);
        ctx.lineTo(-0.32, 0.16);
        ctx.lineTo(-0.32, 0.86);
        ctx.lineTo(-0.62, 0.86);
        ctx.closePath();
        break;
      default:
        ctx.arc(0, 0, 0.84, 0, Math.PI * 2);
    }
  }

  // Crisp BİLSEM outlined geometric symbol renderer
  function drawSymbol(ctx, item, x, y, size, solid = false) {
    if (!item || typeof item !== 'object') return;
    const pal = PALETTE[item.color % PALETTE.length] || PALETTE[0];
    const scaleFactor = item.scale || 1;
    const fillStyle = item.fill || 'solid'; // 'solid' | 'hollow' | 'striped' | 'half'
    const baseColor = solid ? SILHOUETTE : pal.fill;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale((size / 2) * scaleFactor, (size / 2) * scaleFactor);

    ctx.save();
    if (item.flipX) ctx.scale(-1, 1);
    if (item.flipY) ctx.scale(1, -1);
    if (item.turn) ctx.rotate((item.turn * Math.PI) / 2);

    shapePath(ctx, item.shape);
    if (solid || fillStyle === 'solid') {
      ctx.fillStyle = baseColor;
      ctx.fill();
    } else if (fillStyle === 'hollow') {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pal.fill;
      ctx.lineWidth = 0.2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else if (fillStyle === 'striped') {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = pal.fill;
      ctx.lineWidth = 0.19;
      for (let t = -2; t <= 2; t += 0.42) {
        ctx.beginPath();
        ctx.moveTo(t - 1, -1.2);
        ctx.lineTo(t + 1, 1.2);
        ctx.stroke();
      }
      ctx.restore();
    } else if (fillStyle === 'half') {
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = pal.fill;
      ctx.fillRect(-1.2, -1.2, 1.2, 2.4);
      ctx.restore();
    }

    // Crisp BİLSEM black outline (just like reference Image 1!)
    shapePath(ctx, item.shape);
    ctx.strokeStyle = solid ? SILHOUETTE : INK;
    ctx.lineWidth = solid ? 0.04 : 0.085;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Optional inner mini shape (for advanced matrices & analogies)
    if (item.inner && !solid) {
      ctx.save();
      ctx.scale(0.42, 0.42);
      shapePath(ctx, item.inner.shape);
      ctx.fillStyle = PALETTE[item.inner.color % PALETTE.length].fill;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.14;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Optional dots beneath or inside
    if (item.dots && !solid) {
      for (let d = 0; d < item.dots; d++) {
        const dx = (d - (item.dots - 1) / 2) * 0.36;
        disc(ctx, dx, 1.04, 0.135, INK, '#ffffff', 0.04);
      }
    }
    ctx.restore();
  }

  // Rich parametric vector illustrations for 46 recognizable objects
  // Supports silhouette:true (shadow questions), flipX:true, and variant:0..3 (subtle visual differences!)
  function drawObject(ctx, id, x, y, size, opts = {}) {
    const sil = !!opts.silhouette;
    const v = opts.variant || 0; // 0 = canonical, 1..3 = subtle shape/color variants
    const c = (hex) => (sil ? SILHOUETTE : hex);
    const s = (hex = INK) => (sil ? SILHOUETTE : hex);
    const lw = sil ? 0.04 : 0.065;
    const material = color => {
      if (sil) return SILHOUETTE;
      if (!ctx.createLinearGradient || !/^#[a-f0-9]{6}$/i.test(color)) return color;
      const gradient = ctx.createLinearGradient(-.42, -.8, .52, .83);
      if (!gradient?.addColorStop) return color;
      const rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16));
      const tint = (target, amount) => `rgb(${rgb.map(channel => Math.round(channel + (target - channel) * amount)).join(',')})`;
      gradient.addColorStop(0, tint(255, .30));
      gradient.addColorStop(.52, color);
      gradient.addColorStop(1, tint(0, .23));
      return gradient;
    };
    const accent = (normal, alt1, alt2) => material(v === 1 && alt1 ? alt1 : v === 2 && alt2 ? alt2 : normal);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 2, size / 2);
    if (opts.flipX) ctx.scale(-1, 1);
    if (opts.rotate) ctx.rotate((opts.rotate * Math.PI) / 180);

    switch (id) {
      case 'hammer': {
        ctx.save();
        ctx.rotate(-0.62);
        // Handle
        roundRect(ctx, -0.11, -0.15, 0.22, 1.02, 0.08, accent('#263238', '#6d4c41', '#1565c0'), s(), lw);
        if (!sil) roundRect(ctx, -0.11, -0.2, 0.22, 0.28, 0.04, accent('#fbc02d', '#ef5350', '#66bb6a'), s(), lw * 0.8);
        // Metal head + claw
        const headPts = v === 1
          ? [[-0.54, -0.58], [0.54, -0.58], [0.54, -0.22], [-0.54, -0.22]]
          : [[-0.58, -0.52], [-0.28, -0.58], [0.22, -0.58], [0.64, -0.44], [0.52, -0.24], [0.15, -0.24], [-0.28, -0.24], [-0.58, -0.28]];
        poly(ctx, headPts, c('#b0bec5'), s(), lw);
        if (v === 2) roundRect(ctx, -0.68, -0.62, 0.22, 0.44, 0.05, c('#90a4ae'), s(), lw);
        ctx.restore();
        break;
      }
      case 'nails': {
        const angles = [[-0.3, -0.15, 0.45], [0.2, 0.05, -0.55], [-0.05, 0.1, 0.05], [0.35, -0.1, 0.85]];
        angles.forEach(([ox, oy, ang], idx) => {
          if (v === 1 && idx === 3) return;
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(ang);
          roundRect(ctx, -0.16, -0.68, 0.32, 0.1, 0.03, c('#cfd8dc'), s(), lw);
          poly(ctx, [[-0.06, -0.58], [0.06, -0.58], [0.05, 0.48], [0, 0.68], [-0.05, 0.48]], c('#b0bec5'), s(), lw);
          ctx.restore();
        });
        break;
      }
      case 'paintbucket': {
        poly(ctx, [[-0.58, -0.42], [0.58, -0.42], [0.46, 0.72], [-0.46, 0.72]], accent('#e53935', '#1e88e5', '#43a047'), s(), lw);
        oval(ctx, 0, -0.42, 0.58, 0.14, 0, accent('#b71c1c', '#0d47a1', '#1b5e20'), s(), lw);
        // Handle arc
        ctx.beginPath();
        if (v === 1) ctx.arc(0, -0.42, 0.66, Math.PI, 0);
        else ctx.arc(0, -0.16, 0.56, 0.12, Math.PI - 0.12);
        ctx.strokeStyle = c('#eceff1');
        ctx.lineWidth = 0.1;
        ctx.stroke();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw * 0.6;
        ctx.stroke();
        break;
      }
      case 'paintbrush': {
        ctx.save();
        ctx.rotate(0.68);
        // Wooden handle
        const handle = v === 2 ? .61 : .88;
        poly(ctx, [[-0.14, 0.15], [0.14, 0.15], [0.09, handle], [-0.09, handle]], accent('#d7995b', '#8d6e63', '#ffb74d'), s(), lw);
        // Metal ferrule
        roundRect(ctx, -0.32, -0.14, 0.64, 0.3, 0.05, c('#cfd8dc'), s(), lw);
        // Bristles + paint tip
        const tip = v === 1 ? -.48 : -.74;
        poly(ctx, [[-0.36, -0.74], [0.36, tip], [0.32, -0.14], [-0.32, -0.14]], material('#ffe0b2'), s(), lw);
        poly(ctx, [[-0.36, -0.74], [0.36, tip], [0.34, -0.34], [-0.34, -0.42]], accent('#e53935', '#29b6f6', '#43a047'), s(), lw * 0.8);
        if (!sil && v === 2) disc(ctx, 0, .49, .046, '#fff8e1', INK, .02);
        ctx.restore();
        break;
      }
      case 'backpack': {
        // Side straps
        roundRect(ctx, -0.7, -0.26, 0.24, 0.86, 0.12, c('#1565c0'), s(), lw);
        roundRect(ctx, 0.46, -0.26, 0.24, 0.86, 0.12, c('#1565c0'), s(), lw);
        // Top loop handle
        ctx.beginPath();
        ctx.arc(0, -0.62, 0.22, Math.PI, 0);
        ctx.strokeStyle = c('#1565c0');
        ctx.lineWidth = 0.14;
        ctx.stroke();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        // Main bag body
        roundRect(ctx, -0.58, -0.56, 1.16, 1.32, 0.38, accent('#2986cc', '#43a047', '#8e24aa'), s(), lw);
        // Front pocket
        roundRect(ctx, -0.4, 0.08, 0.8, 0.56, 0.14, accent('#e53935', '#fdd835', '#fb8c00'), s(), lw);
        roundRect(ctx, 0.46, v === 1 ? -0.62 : -0.05, 0.34, 0.55, 0.1, material('#4a83ac'), s(), lw);
        if (v === 2) roundRect(ctx, -0.8, 0.16, 0.30, 0.42, 0.07, material('#bd536e'), s(), lw);
        if (!sil) {
          seg(ctx, -0.34, 0.22, 0.34, 0.22, INK, 0.05);
          disc(ctx, v === 1 ? -0.24 : 0.22, 0.22, 0.065, '#fdd835', INK, 0.04);
          if (v === 2) disc(ctx, 0, -0.22, 0.14, '#fdd835', INK, 0.05);
        }
        break;
      }
      case 'soccerball': {
        disc(ctx, 0, 0, 0.78, c('#ffffff'), s(), lw);
        if (!sil) {
          const pent = (cx, cy, r) => {
            const pts = Array.from({ length: 5 }, (_, i) => {
              const a = i * Math.PI * 2 / 5 - Math.PI / 2;
              return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
            });
            poly(ctx, pts, accent('#263238', '#1565c0', '#c62828'), INK, 0.045);
          };
          pent(0, 0, 0.24);
          for (let i = 0; i < 5; i++) {
            const a = i * Math.PI * 2 / 5 - Math.PI / 2;
            const px = Math.cos(a) * 0.64, py = Math.sin(a) * 0.64;
            seg(ctx, Math.cos(a) * 0.24, Math.sin(a) * 0.24, px, py, INK, 0.045);
            pent(px, py, 0.17);
          }
          disc(ctx, 0, 0, 0.78, null, INK, lw);
        }
        break;
      }
      case 'skateboard': {
        // Wheels
        disc(ctx, -0.46, 0.28, 0.15, accent('#455a64', '#e53935', '#fbc02d'), s(), lw);
        disc(ctx, 0.46, 0.28, 0.15, accent('#455a64', '#e53935', '#fbc02d'), s(), lw);
        // Deck
        poly(ctx, [[-0.86, -0.06], [-0.62, 0.08], [0.62, 0.08], [0.86, -0.06], [0.8, -0.18], [0.56, -0.04], [-0.56, -0.04], [-0.8, -0.18]],
          accent('#e53935', '#29b6f6', '#43a047'), s(), lw);
        break;
      }
      case 'bicycle': {
        // Wheels
        disc(ctx, -0.52, 0.3, 0.34, sil ? SILHOUETTE : '#ffffff', s(), 0.08);
        disc(ctx, 0.52, 0.3, 0.34, sil ? SILHOUETTE : '#ffffff', s(), 0.08);
        if (!sil) {
          disc(ctx, -0.52, 0.3, 0.08, '#546e7a', INK, 0.04);
          disc(ctx, 0.52, 0.3, 0.08, '#546e7a', INK, 0.04);
        }
        // Frame
        const fCol = accent('#3949ab', '#e53935', '#00897b');
        seg(ctx, -0.52, 0.3, -0.12, -0.2, fCol, 0.085);
        seg(ctx, -0.12, -0.2, 0.38, -0.2, fCol, 0.085);
        seg(ctx, -0.52, 0.3, 0.02, 0.28, fCol, 0.085);
        seg(ctx, 0.02, 0.28, 0.38, -0.2, fCol, 0.085);
        seg(ctx, 0.02, 0.28, -0.12, -0.2, fCol, 0.085);
        // Fork + handlebar
        seg(ctx, 0.52, 0.3, 0.34, -0.46, fCol, 0.085);
        seg(ctx, 0.22, -0.46, 0.52, -0.46, s(), 0.09);
        // Seat
        seg(ctx, -0.12, -0.2, -0.18, -0.42, s(), 0.08);
        roundRect(ctx, -0.34, -0.48, 0.3, 0.1, 0.05, accent('#fb8c00', '#263238', '#e53935'), s(), lw);
        if (v === 1) roundRect(ctx, 0.44, -0.38, 0.3, 0.26, 0.04, c('#ffb74d'), s(), lw);
        break;
      }
      case 'lamp': {
        // Base
        disc(ctx, 0, 0.46, 0.32, accent('#42a5f5', '#ab47bc', '#66bb6a'), s(), lw);
        roundRect(ctx, -0.36, 0.72, 0.72, 0.12, 0.05, c('#1e88e5'), s(), lw);
        // Shade
        poly(ctx, [[-0.36, -0.68], [0.36, -0.68], [0.68, 0.18], [-0.68, 0.18]], accent('#ffee58', '#ff8a65', '#80deea'), s(), lw);
        if (!sil) {
          disc(ctx, -0.18, -0.22, 0.11, '#ec407a', INK, 0.04);
          disc(ctx, 0.2, -0.12, 0.11, '#29b6f6', INK, 0.04);
          disc(ctx, 0.04, -0.46, 0.09, '#ab47bc', INK, 0.04);
        }
        if (v === 1) roundRect(ctx, -0.1, -0.84, 0.2, 0.18, 0.05, c('#ffb300'), s(), lw);
        break;
      }
      case 'lightbulb': {
        disc(ctx, 0, -0.18, 0.52, accent('#fff176', '#80deea', '#ffcc80'), s(), lw);
        roundRect(ctx, -0.24, 0.28, 0.48, 0.34, 0.06, c('#b0bec5'), s(), lw);
        roundRect(ctx, -0.16, 0.62, 0.32, 0.14, 0.06, c('#78909c'), s(), lw);
        if (!sil) {
          seg(ctx, -0.14, 0.12, -0.06, -0.22, '#f57f17', 0.06);
          seg(ctx, 0.14, 0.12, 0.06, -0.22, '#f57f17', 0.06);
          seg(ctx, -0.08, -0.22, 0.08, -0.22, '#f57f17', 0.06);
          seg(ctx, -0.22, 0.44, 0.22, 0.44, INK, 0.05);
        }
        break;
      }
      case 'key': {
        disc(ctx, -0.44, 0, 0.38, accent('#fbc02d', '#b0bec5', '#fb8c00'), s(), lw);
        if (!sil) disc(ctx, -0.44, 0, 0.14, '#ffffff', s(), lw);
        roundRect(ctx, -0.1, -0.12, 0.96, 0.24, 0.08, accent('#fbc02d', '#b0bec5', '#fb8c00'), s(), lw);
        roundRect(ctx, 0.36, 0.1, 0.15, 0.28, 0.04, accent('#fbc02d', '#b0bec5', '#fb8c00'), s(), lw);
        if (v !== 1) roundRect(ctx, 0.62, 0.1, 0.15, 0.36, 0.04, accent('#fbc02d', '#b0bec5', '#fb8c00'), s(), lw);
        if (v === 2) roundRect(ctx, 0.12, 0.1, 0.14, 0.24, 0.04, accent('#fbc02d', '#b0bec5', '#fb8c00'), s(), lw);
        break;
      }
      case 'padlock': {
        ctx.beginPath();
        ctx.arc(0, -0.22, 0.38, Math.PI, 0);
        ctx.strokeStyle = c('#90a4ae');
        ctx.lineWidth = 0.18;
        ctx.stroke();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        roundRect(ctx, -0.56, -0.16, 1.12, 0.92, 0.18, accent('#ffb300', '#42a5f5', '#ef5350'), s(), lw);
        if (!sil) {
          disc(ctx, 0, 0.2, 0.13, INK, INK, 0.02);
          poly(ctx, [[-0.08, 0.24], [0.08, 0.24], [0.12, 0.54], [-0.12, 0.54]], INK, INK, 0.02);
        }
        break;
      }
      case 'umbrella': {
        // Shaft + hook handle
        seg(ctx, 0, -0.78, 0, 0.64, s(), 0.085);
        ctx.beginPath();
        if (v === 1) ctx.arc(-0.23, 0.62, 0.23, 0, Math.PI);
        else ctx.arc(0.18, 0.62, 0.18, 0, Math.PI);
        ctx.strokeStyle = c('#8d6e63');
        ctx.lineWidth = 0.11;
        ctx.stroke();
        // Canopy
        ctx.beginPath();
        ctx.arc(0, 0.02, 0.78, Math.PI, 0);
        ctx.closePath();
        ctx.fillStyle = accent('#e53935', '#29b6f6', '#8e24aa');
        ctx.fill();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        if (!sil) {
          poly(ctx, [[0, -0.76], [-0.28, 0.02], [0.28, 0.02]], accent('#fdd835', '#ffffff', '#ffb74d'), s(), lw * 0.8);
        }
        if (v === 2) disc(ctx, 0, -0.82, 0.13, c('#fdd835'), s(), lw);
        break;
      }
      case 'raincloud': {
        disc(ctx, -0.38, -0.16, 0.34, c('#90caf9'), s(), lw);
        disc(ctx, 0.38, -0.14, 0.32, c('#90caf9'), s(), lw);
        disc(ctx, 0, -0.34, 0.42, c('#bbdefb'), s(), lw);
        roundRect(ctx, -0.52, -0.22, 1.04, 0.4, 0.16, c('#90caf9'), null, 0);
        seg(ctx, -0.48, 0.18, 0.48, 0.18, s(), lw);
        // Raindrops
        [-0.36, 0, 0.36].forEach(rx => {
          poly(ctx, [[rx, 0.34], [rx + 0.1, 0.62], [rx, 0.74], [rx - 0.1, 0.62]], c('#0288d1'), s(), lw * 0.8);
        });
        break;
      }
      case 'pencil': {
        ctx.save();
        ctx.rotate(-0.65);
        roundRect(ctx, -0.18, -0.66, 0.36, 1.12, 0.04, accent('#fbc02d', '#42a5f5', '#66bb6a'), s(), lw);
        roundRect(ctx, -0.18, -0.84, 0.36, 0.22, 0.08, c('#f48fb1'), s(), lw);
        roundRect(ctx, -0.18, -0.68, 0.36, 0.12, 0.02, c('#cfd8dc'), s(), lw);
        poly(ctx, [[-0.18, 0.46], [0.18, 0.46], [0, 0.88]], c('#ffe0b2'), s(), lw);
        poly(ctx, [[-0.07, 0.72], [0.07, 0.72], [0, 0.88]], c('#263238'), s(), lw * 0.6);
        ctx.restore();
        break;
      }
      case 'notebook': {
        roundRect(ctx, -0.54, -0.74, 1.12, 1.48, 0.12, accent('#42a5f5', '#66bb6a', '#ab47bc'), s(), lw);
        roundRect(ctx, -0.34, -0.46, 0.72, 0.34, 0.06, c('#ffffff'), s(), lw * 0.8);
        for (let i = -3; i <= 3; i++) {
          roundRect(ctx, -0.68, i * 0.2 - 0.05, 0.24, 0.1, 0.04, c('#eceff1'), s(), lw * 0.75);
        }
        break;
      }
      case 'scissors': {
        poly(ctx, [[-0.08, -0.05], [0.76, -0.58], [0.68, -0.3], [0.04, 0.12]], c('#cfd8dc'), s(), lw);
        poly(ctx, [[-0.08, 0.05], [0.76, 0.58], [0.68, 0.3], [0.04, -0.12]], c('#b0bec5'), s(), lw);
        disc(ctx, -0.42, -0.36, 0.28, sil ? SILHOUETTE : '#ffffff', accent('#e53935', '#1e88e5', '#43a047'), 0.14);
        disc(ctx, -0.42, 0.36, 0.28, sil ? SILHOUETTE : '#ffffff', accent('#e53935', '#1e88e5', '#43a047'), 0.14);
        disc(ctx, 0.02, 0, 0.07, c('#455a64'), s(), lw * 0.6);
        break;
      }
      case 'paper': {
        poly(ctx, [[-0.56, -0.76], [0.24, -0.76], [0.56, -0.44], [0.56, 0.76], [-0.56, 0.76]], c('#ffffff'), s(), lw);
        poly(ctx, [[0.24, -0.76], [0.24, -0.44], [0.56, -0.44]], c('#e0e7ff'), s(), lw);
        if (!sil) {
          [-0.22, 0.04, 0.3, 0.52].forEach(ly => seg(ctx, -0.34, ly, 0.34, ly, '#90a4ae', 0.06));
        }
        break;
      }
      case 'rocket': {
        // Fins
        poly(ctx, [[-0.36, 0.16], [-0.76, 0.62], [-0.3, 0.56]], accent('#e53935', '#fb8c00', '#8e24aa'), s(), lw);
        poly(ctx, [[0.36, 0.16], [0.76, 0.62], [0.3, 0.56]], accent('#e53935', '#fb8c00', '#8e24aa'), s(), lw);
        if (v === 1) poly(ctx, [[-0.14, 0.52], [0.14, 0.52], [0, 0.94]], c('#fb8c00'), s(), lw);
        // Flame
        if (v !== 2) poly(ctx, [[-0.22, 0.56], [0.22, 0.56], [0, 0.92]], c('#ffb300'), s(), lw * 0.8);
        // Body
        oval(ctx, 0, -0.06, 0.38, 0.74, 0, c('#eceff1'), s(), lw);
        // Nose cone
        poly(ctx, [[-0.3, -0.42], [0.3, -0.42], [0, -0.88]], accent('#e53935', '#29b6f6', '#43a047'), s(), lw);
        if (!sil) disc(ctx, 0, -0.08, 0.18, '#29b6f6', s(), lw);
        break;
      }
      case 'planet': {
        // Back ring
        oval(ctx, 0, 0, 0.9, 0.24, -0.32, null, accent('#ffb74d', '#ce93d8', '#80deea'), 0.11);
        disc(ctx, 0, 0, 0.52, accent('#ab47bc', '#29b6f6', '#fb8c00'), s(), lw);
        if (!sil) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 0.9, 0.24, -0.32, 0.08, Math.PI - 0.08);
          ctx.strokeStyle = accent('#ffb74d', '#ce93d8', '#80deea');
          ctx.lineWidth = 0.11;
          ctx.stroke();
        }
        break;
      }
      case 'sailboat': {
        // Mast
        seg(ctx, 0, -0.78, 0, 0.34, s(), 0.08);
        // Main sail
        poly(ctx, [[0.04, -0.72], [0.68, 0.22], [0.04, 0.22]], accent('#e53935', '#29b6f6', '#fb8c00'), s(), lw);
        // Jib sail
        if (v !== 1) poly(ctx, [[-0.04, -0.52], [-0.54, 0.22], [-0.04, 0.22]], accent('#fdd835', '#ffffff', '#81c784'), s(), lw);
        // Flag at top
        if (v === 2) poly(ctx, [[0, -0.82], [-0.34, -0.72], [0, -0.62]], c('#43a047'), s(), lw * 0.8);
        // Hull
        poly(ctx, [[-0.76, 0.32], [0.76, 0.32], [0.54, 0.72], [-0.54, 0.72]], accent('#1e88e5', '#6d4c41', '#5c6bc0'), s(), lw);
        break;
      }
      case 'anchor': {
        disc(ctx, 0, -0.66, 0.16, sil ? SILHOUETTE : '#ffffff', s(), 0.09);
        seg(ctx, 0, -0.5, 0, 0.68, c('#37474f'), 0.12);
        seg(ctx, -0.44, -0.26, 0.44, -0.26, c('#37474f'), 0.11);
        ctx.beginPath();
        ctx.arc(0, 0.14, 0.56, 0.18, Math.PI - 0.18);
        ctx.strokeStyle = c('#37474f');
        ctx.lineWidth = 0.13;
        ctx.stroke();
        poly(ctx, [[-0.62, 0.1], [-0.4, 0.24], [-0.58, 0.4]], c('#37474f'), s(), lw * 0.6);
        poly(ctx, [[0.62, 0.1], [0.4, 0.24], [0.58, 0.4]], c('#37474f'), s(), lw * 0.6);
        break;
      }
      case 'butterfly': {
        // Upper wings
        oval(ctx, -0.44, -0.22, 0.42, 0.36, -0.35, accent('#fb8c00', '#ec407a', '#29b6f6'), s(), lw);
        oval(ctx, 0.44, -0.22, 0.42, 0.36, 0.35, accent('#fb8c00', '#ec407a', '#29b6f6'), s(), lw);
        // Lower wings
        oval(ctx, -0.34, 0.34, 0.3, 0.28, 0.3, accent('#fdd835', '#ab47bc', '#66bb6a'), s(), lw);
        oval(ctx, 0.34, 0.34, 0.3, 0.28, -0.3, accent('#fdd835', '#ab47bc', '#66bb6a'), s(), lw);
        // Body + antennae
        oval(ctx, 0, 0.08, 0.12, 0.56, 0, c('#37474f'), s(), lw);
        seg(ctx, -0.04, -0.46, v === 1 ? -0.44 : -0.26, -0.78, s(), 0.06);
        seg(ctx, 0.04, -0.46, v === 1 ? 0.44 : 0.26, -0.78, s(), 0.06);
        if (v === 2) {
          disc(ctx, -0.26, -0.78, 0.1, c('#e53935'), s(), lw * 0.7);
          disc(ctx, 0.26, -0.78, 0.1, c('#e53935'), s(), lw * 0.7);
        }
        if (!sil) {
          disc(ctx, -0.44, -0.22, 0.12, '#ffffff', s(), lw * 0.7);
          disc(ctx, 0.44, -0.22, 0.12, '#ffffff', s(), lw * 0.7);
        }
        break;
      }
      case 'flower': {
        // Stem + leaf
        seg(ctx, 0, 0.12, 0, 0.84, c('#43a047'), 0.1);
        oval(ctx, 0.28, 0.56, 0.26, 0.12, -0.45, c('#66bb6a'), s(), lw);
        if (v === 1) oval(ctx, -0.20, 0.61, 0.2, 0.095, 0.55, material('#66bb6a'), s(), lw);
        // Petals
        const count = v === 2 ? 5 : 6;
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count;
          disc(ctx, Math.cos(a) * 0.36, -0.22 + Math.sin(a) * 0.36, 0.24, accent('#ec407a', '#ab47bc', '#29b6f6'), s(), lw);
        }
        disc(ctx, 0, -0.22, 0.24, c('#fdd835'), s(), lw);
        break;
      }
      case 'bird': {
        // Tail
        const tail = v === 2 ? [[-.42, .12], [-.93, -.32], [-.87, .28], [-.62, .37]]
          : [[-.46, .12], [-.88, -.12], [-.8, .3]];
        poly(ctx, tail, accent('#1e88e5', '#e53935', '#43a047'), s(), lw);
        // Body
        oval(ctx, -0.06, 0.14, 0.52, 0.38, -0.1, accent('#29b6f6', '#ef5350', '#66bb6a'), s(), lw);
        // Head
        disc(ctx, 0.38, -0.24, 0.3, accent('#29b6f6', '#ef5350', '#66bb6a'), s(), lw);
        // Beak
        poly(ctx, [[0.64, -0.32], [0.92, -0.22], [0.64, -0.12]], c('#fb8c00'), s(), lw);
        // Crest variant
        if (v === 1) poly(ctx, [[0.24, -0.5], [0.38, -0.78], [0.5, -0.5]], c('#fdd835'), s(), lw);
        // Wing
        oval(ctx, -0.1, 0.16, 0.28, 0.18, 0.25, c('#81d4fa'), s(), lw * 0.8);
        // Legs
        seg(ctx, -0.06, 0.5, -0.06, 0.78, s(), 0.065);
        seg(ctx, 0.14, 0.5, 0.14, 0.78, s(), 0.065);
        if (!sil) disc(ctx, 0.46, -0.3, 0.06, INK, INK, 0.01);
        break;
      }
      case 'nest': {
        // Eggs
        oval(ctx, -0.24, -0.18, 0.18, 0.24, -0.15, c('#81d4fa'), s(), lw);
        oval(ctx, 0.02, -0.24, 0.18, 0.25, 0, c('#b3e5fc'), s(), lw);
        oval(ctx, 0.26, -0.16, 0.18, 0.24, 0.15, c('#81d4fa'), s(), lw);
        // Woven bowl
        ctx.beginPath();
        ctx.arc(0, -0.04, 0.74, 0, Math.PI);
        ctx.closePath();
        ctx.fillStyle = c('#8d6e63');
        ctx.fill();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        if (!sil) {
          seg(ctx, -0.58, 0.18, 0.58, 0.18, '#5d4037', 0.06);
          seg(ctx, -0.44, 0.4, 0.44, 0.4, '#5d4037', 0.06);
        }
        break;
      }
      case 'fish': {
        poly(ctx, [[-0.46, 0], [-0.88, -0.42], [-0.88, 0.42]], accent('#fb8c00', '#ec407a', '#29b6f6'), s(), lw);
        // Top fin
        if (v !== 1) poly(ctx, [[-0.14, -0.36], [0.14, -0.68], [0.28, -0.34]], accent('#fdd835', '#ab47bc', '#43a047'), s(), lw);
        // Bottom fin
        if (v === 2) poly(ctx, [[-0.12, 0.36], [0.12, 0.68], [0.24, 0.34]], c('#fdd835'), s(), lw);
        oval(ctx, 0.14, 0, 0.64, 0.42, 0, accent('#29b6f6', '#fb8c00', '#66bb6a'), s(), lw);
        if (!sil) {
          disc(ctx, 0.48, -0.1, 0.075, INK, '#ffffff', 0.03);
          ctx.beginPath();
          ctx.arc(0.24, 0, 0.24, -0.8, 0.8);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 0.05;
          ctx.stroke();
        }
        break;
      }
      case 'crown': {
        const pts = v === 1
          ? [[-0.74, 0.52], [-0.82, -0.42], [-0.26, 0.08], [0, -0.56], [0.26, 0.08], [0.82, -0.42], [0.74, 0.52]]
          : [[-0.72, 0.52], [-0.76, -0.34], [-0.36, 0.04], [0, -0.58], [0.36, 0.04], [0.76, -0.34], [0.72, 0.52]];
        poly(ctx, pts, accent('#fdd835', '#ffb300', '#ffe082'), s(), lw);
        if (v !== 2) {
          disc(ctx, -0.76, -0.38, 0.1, c('#e53935'), s(), lw * 0.8);
          disc(ctx, 0, -0.62, 0.11, c('#29b6f6'), s(), lw * 0.8);
          disc(ctx, 0.76, -0.38, 0.1, c('#e53935'), s(), lw * 0.8);
        }
        roundRect(ctx, -0.72, 0.34, 1.44, 0.24, 0.06, accent('#fb8c00', '#e53935', '#8e24aa'), s(), lw);
        break;
      }
      case 'castle': {
        roundRect(ctx, -0.68, -0.24, 1.36, 0.96, 0.04, c('#cfd8dc'), s(), lw);
        roundRect(ctx, -0.76, -0.56, 0.38, 1.28, 0.04, c('#b0bec5'), s(), lw);
        roundRect(ctx, 0.38, -0.56, 0.38, 1.28, 0.04, c('#b0bec5'), s(), lw);
        poly(ctx, [[-0.82, -0.56], [-0.57, -0.88], [-0.32, -0.56]], accent('#e53935', '#1e88e5', '#8e24aa'), s(), lw);
        poly(ctx, [[0.32, -0.56], [0.57, -0.88], [0.82, -0.56]], accent('#e53935', '#1e88e5', '#8e24aa'), s(), lw);
        // Gate
        ctx.beginPath();
        ctx.arc(0, 0.36, 0.24, Math.PI, 0);
        ctx.lineTo(0.24, 0.72);
        ctx.lineTo(-0.24, 0.72);
        ctx.closePath();
        ctx.fillStyle = c('#6d4c41');
        ctx.fill();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        break;
      }
      case 'book': {
        roundRect(ctx, -0.62, -0.72, 1.24, 1.44, 0.1, accent('#43a047', '#e53935', '#1e88e5'), s(), lw);
        roundRect(ctx, -0.62, -0.72, 0.22, 1.44, 0.06, accent('#1b5e20', '#b71c1c', '#0d47a1'), s(), lw);
        if (!sil) {
          roundRect(ctx, -0.24, -0.44, 0.68, 0.34, 0.06, '#fff8e1', INK, 0.05);
          seg(ctx, -0.14, -0.27, 0.34, -0.27, INK, 0.05);
        }
        break;
      }
      case 'apple': {
        const wide = v === 2 ? .78 : .64;
        const base = v === 2 ? .54 : .71;
        ctx.beginPath();
        ctx.moveTo(0, -.29);
        ctx.bezierCurveTo(-wide, -.67, -wide - .28, .29, -.29, base - .04);
        ctx.bezierCurveTo(-.13, base + .09, -.08, base - .02, .03, base - .03);
        ctx.bezierCurveTo(.22, base + .09, .42, base - .03, .56, base - .23);
        ctx.bezierCurveTo(wide + .28, -.01, wide, -.57, 0, -.29);
        ctx.closePath();
        ctx.fillStyle = accent('#cc2629', '#6e9b31', '#edaa24');
        ctx.fill();
        ctx.strokeStyle = s();
        ctx.lineWidth = lw;
        ctx.stroke();
        seg(ctx, 0, -.28, .07, -.78, c('#76503b'), .092);
        oval(ctx, v === 1 ? -.34 : .36, v === 2 ? -.84 : -.63,
          v === 2 ? .29 : .26, .12, v === 1 ? .37 : -.49, material('#508d3e'), s(), lw);
        if (!sil) oval(ctx, -.38, -.13, .09, .18, .48, '#ffdbc0', null, 0);
        break;
      }
      case 'tree': {
        roundRect(ctx, -0.18, 0.12, 0.36, 0.72, 0.06, c('#795548'), s(), lw);
        disc(ctx, 0, -0.34, 0.46, accent('#43a047', '#2e7d32', '#66bb6a'), s(), lw);
        disc(ctx, -.40, -.17, .40, accent('#43a047', '#2e7d32', '#66bb6a'), s(), lw);
        disc(ctx, .40, .08, v === 2 ? .48 : .33, accent('#43a047', '#2e7d32', '#66bb6a'), s(), lw);
        disc(ctx, 0, -0.06, 0.4, accent('#43a047', '#2e7d32', '#66bb6a'), null, 0);
        if (v === 1) disc(ctx, 0.56, -0.44, 0.22, c('#43a047'), s(), lw);
        if (!sil) {
          disc(ctx, -0.26, -0.12, 0.09, '#e53935', INK, 0.04);
          disc(ctx, 0.22, -0.34, 0.09, '#e53935', INK, 0.04);
          disc(ctx, 0.26, 0.04, 0.09, '#e53935', INK, 0.04);
        }
        break;
      }
      case 'sun': {
        const rays = v === 1 ? 6 : 8;
        for (let i = 0; i < rays; i++) {
          const a = (i * Math.PI * 2) / rays;
          seg(ctx, Math.cos(a) * 0.56, Math.sin(a) * 0.56, Math.cos(a) * 0.86, Math.sin(a) * 0.86, c('#fb8c00'), 0.11);
        }
        disc(ctx, 0, 0, 0.46, c('#fdd835'), s(), lw);
        break;
      }
      case 'sunglasses': {
        seg(ctx, -0.84, -0.14, 0.84, -0.14, s(), 0.09);
        roundRect(ctx, -0.8, -0.18, 0.66, 0.46, 0.18, accent('#263238', '#1565c0', '#6a1b9a'), s(), lw);
        roundRect(ctx, 0.14, -0.18, 0.66, 0.46, 0.18, accent('#263238', '#1565c0', '#6a1b9a'), s(), lw);
        if (!sil) {
          seg(ctx, -0.66, -0.04, -0.48, 0.16, '#80deea', 0.06);
          seg(ctx, 0.28, -0.04, 0.46, 0.16, '#80deea', 0.06);
        }
        break;
      }
      case 'house': {
        // Chimney (moves side in variant 1!)
        const chimX = v === 1 ? -0.59 : 0.22;
        if (v !== 2) roundRect(ctx, chimX, v === 1 ? -.92 : -.71, 0.20, 0.58, 0.03, material('#8d6e63'), s(), lw);
        // Walls
        roundRect(ctx, -0.6, -0.1, 1.2, 0.86, 0.05, accent('#fff3e0', '#e3f2fd', '#f3e5f5'), s(), lw);
        // Roof
        poly(ctx, [[-0.78, -0.08], [0, -0.78], [0.78, -0.08]], accent('#e53935', '#1e88e5', '#43a047'), s(), lw);
        roundRect(ctx, .55, .17, .2, .59, .045, material('#dbc4a7'), s(), lw);
        if (!sil) {
          // Door + window
          roundRect(ctx, -0.16, 0.24, 0.32, 0.52, 0.04, '#8d6e63', INK, 0.05);
          roundRect(ctx, -0.46, 0.06, 0.22, 0.22, 0.03, '#81d4fa', INK, 0.05);
          roundRect(ctx, 0.24, 0.06, 0.22, 0.22, 0.03, '#81d4fa', INK, 0.05);
        }
        break;
      }
      case 'robot': {
        // Antenna
        seg(ctx, 0, -0.6, 0, -0.84, s(), 0.07);
        if (v === 1) {
          seg(ctx, -0.26, -0.6, -0.4, -0.84, s(), 0.07);
          seg(ctx, 0.26, -0.6, 0.4, -0.84, s(), 0.07);
        } else {
          disc(ctx, 0, -0.84, 0.1, c('#e53935'), s(), lw);
        }
        // Head
        roundRect(ctx, -0.44, -0.62, 0.88, 0.54, 0.12, accent('#90a4ae', '#42a5f5', '#ab47bc'), s(), lw);
        // Body
        roundRect(ctx, -0.5, -0.04, 1.0, 0.66, 0.12, accent('#42a5f5', '#66bb6a', '#fb8c00'), s(), lw);
        // Arms
        roundRect(ctx, -0.78, 0.04, 0.24, 0.44, 0.08, c('#78909c'), s(), lw);
        roundRect(ctx, 0.54, 0.04, 0.24, 0.44, 0.08, c('#78909c'), s(), lw);
        // Legs
        roundRect(ctx, -0.34, 0.62, 0.24, 0.24, 0.05, c('#546e7a'), s(), lw);
        roundRect(ctx, 0.1, 0.62, 0.24, 0.24, 0.05, c('#546e7a'), s(), lw);
        if (!sil) {
          disc(ctx, -0.18, -0.36, 0.1, v === 2 ? '#e53935' : '#fdd835', INK, 0.04);
          disc(ctx, 0.18, -0.36, 0.1, v === 2 ? '#e53935' : '#fdd835', INK, 0.04);
          roundRect(ctx, -0.24, 0.12, 0.48, 0.3, 0.05, '#e0f7fa', INK, 0.04);
        }
        break;
      }
      case 'cat': {
        // Tail (curls right normally, left or high in variants!)
        ctx.beginPath();
        if (v === 1) {
          ctx.moveTo(0.38, 0.54);
          ctx.quadraticCurveTo(0.86, 0.44, 0.78, -0.12);
        } else {
          ctx.moveTo(0.38, 0.54);
          ctx.quadraticCurveTo(0.82, 0.64, 0.84, 0.18);
        }
        ctx.strokeStyle = accent('#fb8c00', '#78909c', '#8d6e63');
        ctx.lineWidth = 0.15;
        ctx.lineCap = 'round';
        ctx.stroke();
        // Body
        oval(ctx, 0, 0.34, 0.44, 0.46, 0, accent('#fb8c00', '#90a4ae', '#a1887f'), s(), lw);
        // Ears
        poly(ctx, [[-0.4, -0.34], [-0.46, -0.82], [-0.08, -0.52]], accent('#fb8c00', '#90a4ae', '#a1887f'), s(), lw);
        if (v !== 2) poly(ctx, [[0.4, -0.34], [0.46, -0.82], [0.08, -0.52]], accent('#fb8c00', '#90a4ae', '#a1887f'), s(), lw);
        // Head
        disc(ctx, 0, -0.22, 0.42, accent('#ffb74d', '#b0bec5', '#bcaaa4'), s(), lw);
        if (!sil) {
          disc(ctx, -0.14, -0.26, 0.06, INK, INK, 0.01);
          disc(ctx, 0.14, -0.26, 0.06, INK, INK, 0.01);
          poly(ctx, [[-0.06, -0.14], [0.06, -0.14], [0, -0.06]], '#ec407a', INK, 0.03);
        }
        break;
      }
      case 'teapot': {
        // Spout
        poly(ctx, [[0.42, 0.14], [0.88, -0.32], [0.82, -0.44], [0.34, -0.06]], accent('#29b6f6', '#ec407a', '#66bb6a'), s(), lw);
        // Handle
        ctx.beginPath();
        ctx.arc(-0.5, 0.08, v === 1 ? 0.38 : 0.28, Math.PI * 0.5, Math.PI * 1.5);
        ctx.strokeStyle = accent('#0288d1', '#c2185b', '#2e7d32');
        ctx.lineWidth = 0.14;
        ctx.stroke();
        // Body
        oval(ctx, 0, 0.16, 0.56, 0.48, 0, accent('#29b6f6', '#ec407a', '#66bb6a'), s(), lw);
        // Lid + knob
        oval(ctx, 0, -0.32, 0.36, 0.14, 0, c('#fdd835'), s(), lw);
        if (v !== 2) disc(ctx, 0, -0.52, 0.12, c('#fb8c00'), s(), lw);
        break;
      }
      case 'car': {
        // Cabin
        const roof = v === 2 ? -.63 : -.48;
        poly(ctx, [[-.57, -.04], [-.41, roof], [.18, roof], [.58, -.04]], accent('#e53935', '#29b6f6', '#43a047'), s(), lw);
        // Body
        roundRect(ctx, -0.82, -0.06, 1.64, 0.48, 0.14, accent('#e53935', '#29b6f6', '#43a047'), s(), lw);
        if (v === 1) roundRect(ctx, -.35, -.67, .36, .21, .05, material('#fdd835'), s(), lw);
        if (v === 2) roundRect(ctx, .67, .10, .29, .24, .06, material('#348358'), s(), lw);
        if (!sil) {
          poly(ctx, [[-0.36, -0.08], [-0.22, -0.38], [-0.02, -0.38], [-0.02, -0.08]], '#b3e5fc', INK, 0.04);
          poly(ctx, [[0.06, -0.08], [0.06, -0.38], [0.24, -0.38], [0.4, -0.08]], '#b3e5fc', INK, 0.04);
        }
        disc(ctx, -0.46, 0.44, 0.22, c('#263238'), s(), lw);
        disc(ctx, 0.46, 0.44, 0.22, c('#263238'), s(), lw);
        if (!sil) {
          disc(ctx, -0.46, 0.44, 0.09, '#cfd8dc', INK, 0.03);
          disc(ctx, 0.46, 0.44, 0.09, '#cfd8dc', INK, 0.03);
        }
        break;
      }
      case 'clock': {
        // Twin alarm bells
        disc(ctx, -0.52, -0.58, 0.2, accent('#e53935', '#29b6f6', '#fb8c00'), s(), lw);
        disc(ctx, 0.52, -0.58, 0.2, accent('#e53935', '#29b6f6', '#fb8c00'), s(), lw);
        // Feet
        seg(ctx, -0.42, 0.62, -0.58, 0.82, s(), 0.1);
        seg(ctx, 0.42, 0.62, 0.58, 0.82, s(), 0.1);
        disc(ctx, 0, 0.06, 0.68, accent('#e53935', '#29b6f6', '#43a047'), s(), lw);
        if (!sil) {
          disc(ctx, 0, 0.06, 0.54, '#ffffff', INK, 0.05);
          seg(ctx, 0, 0.06, 0, -0.3, INK, 0.07);
          seg(ctx, 0, 0.06, v === 1 ? -0.3 : 0.3, v === 2 ? -0.14 : 0.16, '#e53935', 0.07);
          disc(ctx, 0, 0.06, 0.06, INK, INK, 0.01);
        }
        break;
      }
      case 'bee': {
        oval(ctx, -0.12, -0.42, 0.26, 0.22, -0.4, c('#b3e5fc'), s(), lw);
        oval(ctx, 0.2, -0.42, 0.26, 0.22, 0.4, c('#b3e5fc'), s(), lw);
        oval(ctx, 0, 0.06, 0.62, 0.42, 0, c('#fdd835'), s(), lw);
        if (!sil) {
          roundRect(ctx, -0.26, -0.34, 0.16, 0.8, 0.04, '#263238', null, 0);
          roundRect(ctx, 0.06, -0.34, 0.16, 0.8, 0.04, '#263238', null, 0);
          oval(ctx, 0, 0.06, 0.62, 0.42, 0, null, INK, lw);
          disc(ctx, 0.38, -0.04, 0.07, INK, INK, 0.01);
        }
        poly(ctx, [[-0.6, 0.06], [-0.84, 0.06], [-0.58, 0.18]], c('#263238'), s(), lw * 0.6);
        break;
      }
      case 'honeycomb': {
        const hexAt = (hx, hy) => {
          const pts = Array.from({ length: 6 }, (_, i) => {
            const a = (i * Math.PI) / 3;
            return [hx + Math.cos(a) * 0.3, hy + Math.sin(a) * 0.3];
          });
          poly(ctx, pts, accent('#ffb300', '#fdd835', '#fb8c00'), s(), lw);
        };
        hexAt(0, -0.36);
        hexAt(-0.46, 0.16);
        hexAt(0.46, 0.16);
        hexAt(0, 0.42);
        break;
      }
      case 'dog': {
        oval(ctx, -0.48, -0.06, 0.2, 0.42, 0.25, accent('#8d6e63', '#ffb74d', '#78909c'), s(), lw);
        oval(ctx, 0.48, -0.06, 0.2, 0.42, -0.25, accent('#8d6e63', '#ffb74d', '#78909c'), s(), lw);
        disc(ctx, 0, -0.04, 0.54, accent('#d7a86e', '#ffe0b2', '#cfd8dc'), s(), lw);
        if (!sil) {
          oval(ctx, 0, 0.18, 0.28, 0.2, 0, '#fff8e1', INK, 0.04);
          disc(ctx, -0.2, -0.16, 0.07, INK, INK, 0.01);
          disc(ctx, 0.2, -0.16, 0.07, INK, INK, 0.01);
          oval(ctx, 0, 0.08, 0.12, 0.08, 0, '#263238', INK, 0.02);
        }
        break;
      }
      case 'bone': {
        disc(ctx, -0.56, -0.2, 0.22, c('#fff8e1'), s(), lw);
        disc(ctx, -0.56, 0.2, 0.22, c('#fff8e1'), s(), lw);
        disc(ctx, 0.56, -0.2, 0.22, c('#fff8e1'), s(), lw);
        disc(ctx, 0.56, 0.2, 0.22, c('#fff8e1'), s(), lw);
        roundRect(ctx, -0.56, -0.18, 1.12, 0.36, 0.04, c('#fff8e1'), null, 0);
        seg(ctx, -0.44, -0.18, 0.44, -0.18, s(), lw);
        seg(ctx, -0.44, 0.18, 0.44, 0.18, s(), lw);
        break;
      }
      case 'drum': {
        roundRect(ctx, -0.62, -0.26, 1.24, 0.86, 0.1, accent('#e53935', '#1e88e5', '#8e24aa'), s(), lw);
        oval(ctx, 0, -0.26, 0.62, 0.18, 0, c('#fff8e1'), s(), lw);
        if (!sil) {
          poly(ctx, [[-0.56, -0.12], [-0.28, 0.54], [0, -0.12], [0.28, 0.54], [0.56, -0.12]], null, '#fdd835', 0.07);
        }
        // Drumsticks
        seg(ctx, -0.56, -0.74, -0.06, -0.28, c('#8d6e63'), 0.08);
        seg(ctx, 0.56, -0.74, 0.06, -0.28, c('#8d6e63'), 0.08);
        disc(ctx, -0.06, -0.28, 0.09, c('#fdd835'), s(), lw * 0.7);
        disc(ctx, 0.06, -0.28, 0.09, c('#fdd835'), s(), lw * 0.7);
        break;
      }
      case 'musicnote': {
        oval(ctx, -0.34, 0.48, 0.24, 0.18, -0.3, accent('#8e24aa', '#e53935', '#1e88e5'), s(), lw);
        oval(ctx, 0.36, 0.36, 0.24, 0.18, -0.3, accent('#8e24aa', '#e53935', '#1e88e5'), s(), lw);
        seg(ctx, -0.14, 0.44, -0.14, -0.56, s(), 0.1);
        seg(ctx, 0.56, 0.32, 0.56, -0.72, s(), 0.1);
        poly(ctx, [[-0.18, -0.56], [0.6, -0.74], [0.6, -0.5], [-0.18, -0.32]], accent('#8e24aa', '#e53935', '#1e88e5'), s(), lw);
        break;
      }
      default:
        disc(ctx, 0, 0, 0.65, c('#29b6f6'), s(), lw);
    }
    ctx.restore();
  }

  // =========================================================================
  // GEOMETRIC PATTERN TILE RENDERER (for Desen Tamamlama — authentic BİLSEM!)
  // Draws a single square cell at (x, y, s) given a tile descriptor:
  //   { bg, motif, c1, c2, c3, rot (0..3), flipX, dot }
  // =========================================================================
  function drawPatternTile(ctx, tile, x, y, s) {
    if (!tile) return;
    ctx.save();
    ctx.translate(x + s / 2, y + s / 2);
    ctx.beginPath();
    ctx.rect(-s / 2, -s / 2, s, s);
    ctx.clip();

    if (tile.flipX) ctx.scale(-1, 1);
    if (tile.rot) ctx.rotate((tile.rot * Math.PI) / 2);

    const h = s / 2;
    const p = idx => PALETTE[idx % PALETTE.length].fill;
    const bg = tile.bg === -1 ? '#ffffff' : p(tile.bg);
    const c1 = p(tile.c1);
    const c2 = p(tile.c2);
    const c3 = tile.c3 != null ? p(tile.c3) : '#ffffff';

    ctx.fillStyle = bg;
    ctx.fillRect(-h, -h, s, s);

    switch (tile.motif) {
      case 'quarterArc': {
        // Concentric quarter-circles centered at bottom-right corner (+h, +h)
        ctx.beginPath();
        ctx.moveTo(h, h);
        ctx.arc(h, h, s * 0.96, Math.PI, Math.PI * 1.5);
        ctx.closePath();
        ctx.fillStyle = c1;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, s * 0.03);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(h, h);
        ctx.arc(h, h, s * 0.62, Math.PI, Math.PI * 1.5);
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(h, h);
        ctx.arc(h, h, s * 0.3, Math.PI, Math.PI * 1.5);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'diagSplit': {
        // Diagonal split triangle + stripe band
        ctx.beginPath();
        ctx.moveTo(-h, -h);
        ctx.lineTo(h, -h);
        ctx.lineTo(h, h);
        ctx.closePath();
        ctx.fillStyle = c1;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-h, h * 0.25);
        ctx.lineTo(h * 0.25, -h);
        ctx.lineTo(h * 0.72, -h);
        ctx.lineTo(-h, h * 0.72);
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();

        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.4, s * 0.028);
        ctx.beginPath();
        ctx.moveTo(-h, -h);
        ctx.lineTo(h, h);
        ctx.stroke();
        break;
      }
      case 'cornerFrame': {
        // Nested L-frame bands converging toward bottom-right
        ctx.fillStyle = c1;
        ctx.fillRect(-h, -h, s, s * 0.28);
        ctx.fillRect(-h, -h, s * 0.28, s);

        ctx.fillStyle = c2;
        ctx.fillRect(-h + s * 0.28, -h + s * 0.28, s * 0.72, s * 0.24);
        ctx.fillRect(-h + s * 0.28, -h + s * 0.28, s * 0.24, s * 0.72);

        // Corner diamond accent at top-left
        ctx.beginPath();
        ctx.moveTo(-h * 0.72, -h * 0.9);
        ctx.lineTo(-h * 0.54, -h * 0.72);
        ctx.lineTo(-h * 0.72, -h * 0.54);
        ctx.lineTo(-h * 0.9, -h * 0.72);
        ctx.closePath();
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.2, s * 0.025);
        ctx.stroke();
        break;
      }
      case 'petal': {
        // Radial geometric petal pointing toward bottom-right (+h, +h)
        ctx.beginPath();
        ctx.moveTo(-h, -h);
        ctx.lineTo(h, -h * 0.15);
        ctx.lineTo(h, h);
        ctx.lineTo(-h * 0.15, h);
        ctx.closePath();
        ctx.fillStyle = c1;
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.5, s * 0.03);
        ctx.stroke();

        // Inner triangle pointing to center
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(h, 0);
        ctx.lineTo(h, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fillStyle = c2;
        ctx.fill();
        ctx.stroke();

        // Outer corner circle
        ctx.beginPath();
        ctx.arc(-h * 0.52, -h * 0.52, s * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = c3;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'chevron': {
        // Multi-band diagonal chevron stripes
        const bands = [c1, c2, c3, c1];
        bands.forEach((col, bi) => {
          const off = -s + bi * (s * 0.48);
          ctx.beginPath();
          ctx.moveTo(-h, off);
          ctx.lineTo(h, off + s);
          ctx.lineTo(h, off + s + s * 0.26);
          ctx.lineTo(-h, off + s * 0.26);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
        });
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.2, s * 0.025);
        ctx.beginPath();
        ctx.moveTo(-h, -h);
        ctx.lineTo(h, h);
        ctx.stroke();
        break;
      }
      case 'kilim': {
        // Turkish kilim / mosaic 4-triangle tile
        const tris = [
          [[-h, -h], [h, -h], [0, 0], c1],
          [[h, -h], [h, h], [0, 0], c2],
          [[h, h], [-h, h], [0, 0], c3],
          [[-h, h], [-h, -h], [0, 0], bg]
        ];
        tris.forEach(([a, b, m, col]) => {
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(m[0], m[1]);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = Math.max(1.2, s * 0.025);
          ctx.stroke();
        });
        break;
      }
      case 'crossBand': {
        // Woven horizontal + vertical ribbon with center square (strictly chiral when c1 !== c2!)
        ctx.fillStyle = c1;
        ctx.fillRect(-h, -s * 0.2, s, s * 0.4);
        ctx.fillStyle = c2;
        ctx.fillRect(-s * 0.2, -h, s * 0.4, s);
        ctx.fillStyle = c3;
        ctx.fillRect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = Math.max(1.2, s * 0.025);
        ctx.strokeRect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4);
        // Corner marker for orientation
        ctx.beginPath();
        ctx.arc(-h * 0.62, -h * 0.62, s * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = c1;
        ctx.fill();
        ctx.stroke();
        break;
      }
      case 'pinwheel': {
        // Strictly chiral 4-blade pinwheel + asymmetric corner accent!
        const blades = [
          [[0, 0], [0, -h], [h, -h], c1],
          [[0, 0], [h, 0], [h, h], c2],
          [[0, 0], [0, h], [-h, h], c3],
          [[0, 0], [-h, 0], [-h, -h], c1]
        ];
        blades.forEach(([a, b, d, col]) => {
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.lineTo(d[0], d[1]);
          ctx.closePath();
          ctx.fillStyle = col;
          ctx.fill();
          ctx.strokeStyle = INK;
          ctx.lineWidth = Math.max(1.2, s * 0.025);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.arc(0, 0, s * 0.15, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
        break;
      }
    }

    if (tile.dot) {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
    }

    ctx.restore();

    // Crisp outer border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, s, s);
  }

  const api = {
    PALETTE,
    COLORS,
    SHAPES,
    OBJECT_META,
    INK,
    SILHOUETTE,
    drawSymbol,
    drawObject,
    drawPatternTile
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemArtwork = api;
})(globalThis);
