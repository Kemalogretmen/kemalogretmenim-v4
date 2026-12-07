(function (root) {
  'use strict';

  const ART = root.BilsemArtwork || (typeof require === 'function' ? require('./artwork.js') : null);
  const PAL = ART.PALETTE;
  const INK = ART.INK;
  const SHAPES = ART.SHAPES;
  const COLORS = ART.COLORS;
  const OBJECT_META = ART.OBJECT_META;
  const BANK = root.BilsemBank || (typeof require === 'function' ? require('./bank.js') : null);
  const PHOTO_NAMES = BANK.PHOTO_NAMES;
  const PHOTO_CELL = 200;
  let photoAtlas;

  function poly(ctx, pts, fill, stroke, lw = 1.6) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  function txt(ctx, str, x, y, size, fill = INK, weight = 800) {
    ctx.font = `${weight} ${size}px "Nunito", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fill;
    ctx.fillText(String(str), x, y);
  }

  function roundBox(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
    const rad = Math.min(r, w / 2, h / 2);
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
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function drawMirrorBar(ctx, axis, left, top, gridW, gridH) {
    ctx.save();
    if (axis === 'dikey') {
      const mx = left + gridW + 12;
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(mx - 3, top - 4, 6, gridH + 8);
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - 3, top - 4, 6, gridH + 8);
      // Mirror hatch marks
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      for (let yy = top + 6; yy < top + gridH; yy += 14) {
        ctx.beginPath();
        ctx.moveTo(mx + 4, yy);
        ctx.lineTo(mx + 11, yy - 6);
        ctx.stroke();
      }
    } else {
      const my = top + gridH + 12;
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(left - 4, my - 3, gridW + 8, 6);
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(left - 4, my - 3, gridW + 8, 6);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      for (let xx = left + 6; xx < left + gridW; xx += 14) {
        ctx.beginPath();
        ctx.moveTo(xx, my + 4);
        ctx.lineTo(xx - 6, my + 11);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSymbols(ctx, pic, w, h, compact) {
    const { cells, cols, strip, matrix, sequence, axis, solid } = pic;
    const rows = Math.ceil(cells.length / cols);

    // Strip mode (Image 1 style: clean touching/tightly aligned outlined shapes!)
    if (strip && rows === 1) {
      const padX = compact ? 10 : 24;
      const cellS = Math.min((w - padX * 2) / cols, h * (compact ? 0.72 : 0.76));
      const startX = (w - cellS * cols) / 2;
      const cy = h / 2;
      cells.forEach((item, i) => {
        if (item && typeof item === 'object') {
          ART.drawSymbol(ctx, item, startX + (i + 0.5) * cellS, cy, cellS * 0.86, !!solid);
        }
      });
      return;
    }

    // Sequence mode (framed boxes with flow connectors)
    if (sequence && rows === 1) {
      const gap = compact ? 4 : 8;
      const tile = Math.min((w - 24 - gap * (cols - 1)) / cols, h * 0.72, 74);
      const totalW = tile * cols + gap * (cols - 1);
      const left = (w - totalW) / 2;
      const top = (h - tile) / 2;
      cells.forEach((item, i) => {
        const x = left + i * (tile + gap);
        const isQ = item === '?';
        roundBox(ctx, x, top, tile, tile, 8, isQ ? '#fef3c7' : '#f8fafc', isQ ? '#d97706' : '#94a3b8', isQ ? 2.4 : 1.6);
        if (isQ) txt(ctx, '?', x + tile / 2, top + tile / 2 + 1, tile * 0.56, '#b45309', 900);
        else if (item && typeof item === 'object') {
          ART.drawSymbol(ctx, item, x + tile / 2, top + tile * 0.48, tile * 0.64, !!solid);
        }
      });
      return;
    }

    // Standard / Matrix / Shadow / Mirror symbol grid
    const padX = axis === 'dikey' ? 38 : 20;
    const padY = axis === 'yatay' ? 34 : 16;
    const tile = Math.min((w - padX) / cols, (h - padY) / rows, compact ? 92 : 76);
    const gridW = tile * cols, gridH = tile * rows;
    const left = (w - gridW) / 2 - (axis === 'dikey' ? 10 : 0);
    const top = (h - gridH) / 2 - (axis === 'yatay' ? 8 : 0);

    // Single symbol (option card!) — extra vertical room when dots sit underneath
    if (cells.length === 1 && cells[0] && typeof cells[0] === 'object') {
      const hasDots = !!cells[0].dots;
      ART.drawSymbol(ctx, cells[0], w / 2, hasDots ? h * 0.44 : h / 2, Math.min(w, h) * (hasDots ? 0.62 : 0.68), !!solid);
      return;
    }

    cells.forEach((item, i) => {
      const x = left + (i % cols) * tile;
      const y = top + Math.floor(i / cols) * tile;
      const isQ = item === '?';
      ctx.fillStyle = isQ ? '#fef3c7' : matrix ? '#ffffff' : '#f8fafc';
      ctx.fillRect(x, y, tile, tile);
      ctx.strokeStyle = matrix ? '#334155' : '#cbd5e1';
      ctx.lineWidth = matrix ? 2 : 1.4;
      ctx.strokeRect(x, y, tile, tile);
      if (isQ) {
        txt(ctx, '?', x + tile / 2, y + tile / 2 + 1, tile * 0.54, '#b45309', 900);
      } else if (item && typeof item === 'object') {
        ART.drawSymbol(ctx, item, x + tile / 2, y + tile * 0.48, tile * 0.64, !!solid);
      }
    });

    if (matrix) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.strokeRect(left, top, gridW, gridH);
    }
    if (axis) drawMirrorBar(ctx, axis, left, top, gridW, gridH);
  }

  function drawPixels(ctx, pic, w, h, compact) {
    const { cells, cols, axis } = pic;
    const rows = Math.ceil(cells.length / cols);
    const padX = axis === 'dikey' ? 38 : 20;
    const padY = axis === 'yatay' ? 34 : 16;
    const tile = Math.min((w - padX) / cols, (h - padY) / rows, compact ? 54 : 64);
    const gridW = tile * cols, gridH = tile * rows;
    const left = (w - gridW) / 2 - (axis === 'dikey' ? 10 : 0);
    const top = (h - gridH) / 2 - (axis === 'yatay' ? 8 : 0);

    cells.forEach((val, i) => {
      const x = left + (i % cols) * tile;
      const y = top + Math.floor(i / cols) * tile;
      const isMissing = val === -2;
      ctx.fillStyle = val >= 0 ? PAL[val % PAL.length].fill : isMissing ? '#fef3c7' : '#f1f5f9';
      ctx.fillRect(x, y, tile, tile);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, tile, tile);
      if (isMissing) {
        ctx.save();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x + 2, y + 2, tile - 4, tile - 4);
        ctx.restore();
      }
    });
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(left, top, gridW, gridH);

    // Put a single crisp '?' centered over the missing cutout region if present
    const missingIdxs = cells.map((v, i) => (v === -2 ? i : -1)).filter(i => i >= 0);
    if (missingIdxs.length) {
      const xs = missingIdxs.map(i => left + (i % cols + 0.5) * tile);
      const ys = missingIdxs.map(i => top + (Math.floor(i / cols) + 0.5) * tile);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      txt(ctx, '?', cx, cy + 2, tile * 0.9, '#b45309', 900);
    }

    if (axis) drawMirrorBar(ctx, axis, left, top, gridW, gridH);
    if (pic.frontEdge) {
      ctx.fillStyle = INK;
      ctx.fillRect(left, top + gridH - 1, gridW, 5);
    }
  }

  function drawPatternBoard(ctx, pic, w, h) {
    const { size, tiles } = pic;
    const tileS = Math.min((w - 28) / size, (h - 20) / size, 96);
    const total = tileS * size;
    const left = (w - total) / 2;
    const top = (h - total) / 2;

    tiles.forEach((tile, i) => {
      const x = left + (i % size) * tileS;
      const y = top + Math.floor(i / size) * tileS;
      if (!tile) {
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(x, y, tileS, tileS);
        ctx.save();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(x + 3, y + 3, tileS - 6, tileS - 6);
        ctx.restore();
        txt(ctx, '?', x + tileS / 2, y + tileS / 2 + 2, tileS * 0.5, '#b45309', 900);
      } else {
        ART.drawPatternTile(ctx, tile, x, y, tileS);
      }
    });
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(left, top, total, total);
  }

  function drawPatternSingle(ctx, pic, w, h) {
    const s = Math.min(w - 24, h - 18, 152);
    ART.drawPatternTile(ctx, pic.tile, (w - s) / 2, (h - s) / 2, s);
  }

  function drawMiniDots(ctx, pic, x, y, s) {
    const cell = s / 3;
    const col = PAL[pic.color % PAL.length].fill;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, s, s);
    for (let i = 0; i < 9; i++) {
      const cx = x + (i % 3) * cell;
      const cy = y + Math.floor(i / 3) * cell;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx, cy, cell, cell);
      if (pic.dots.includes(i)) {
        ctx.fillStyle = col;
        ctx.fillRect(cx + 2, cy + 2, cell - 4, cell - 4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
      }
    }
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x, y, s, s);
  }

  function drawMiniMatrix(ctx, pic, w, h) {
    const tile = Math.min((w - 36) / 3, (h - 24) / 3, 68);
    const gap = 6;
    const total = tile * 3 + gap * 2;
    const left = (w - total) / 2;
    const top = (h - total) / 2;
    pic.cells.forEach((cell, i) => {
      const x = left + (i % 3) * (tile + gap);
      const y = top + Math.floor(i / 3) * (tile + gap);
      if (cell === '?') {
        roundBox(ctx, x, y, tile, tile, 6, '#fef3c7', '#d97706', 2.4);
        txt(ctx, '?', x + tile / 2, y + tile / 2 + 2, tile * 0.56, '#b45309', 900);
      } else {
        drawMiniDots(ctx, cell, x, y, tile);
      }
    });
  }

  // Canonical clean dot layout inside a card for counts 1..12
  function drawDotCard(ctx, count, colorIdx, x, y, s) {
    roundBox(ctx, x, y, s, s, 8, '#ffffff', '#334155', 2);
    const col = PAL[colorIdx % PAL.length].fill;
    const layouts = {
      1: [[0.5, 0.5]],
      2: [[0.3, 0.3], [0.7, 0.7]],
      3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
      4: [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]],
      5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
      6: [[0.3, 0.24], [0.7, 0.24], [0.3, 0.5], [0.7, 0.5], [0.3, 0.76], [0.7, 0.76]],
      7: [[0.26, 0.22], [0.74, 0.22], [0.26, 0.5], [0.5, 0.5], [0.74, 0.5], [0.26, 0.78], [0.74, 0.78]],
      8: [[0.24, 0.24], [0.5, 0.24], [0.76, 0.24], [0.24, 0.5], [0.76, 0.5], [0.24, 0.76], [0.5, 0.76], [0.76, 0.76]],
      9: [[0.24, 0.24], [0.5, 0.24], [0.76, 0.24], [0.24, 0.5], [0.5, 0.5], [0.76, 0.5], [0.24, 0.76], [0.5, 0.76], [0.76, 0.76]]
    };
    let pts = layouts[count];
    if (!pts) {
      const cols = 4, rows = Math.ceil(count / 4);
      pts = Array.from({ length: count }, (_, i) => [
        0.18 + (i % cols) * (0.64 / (cols - 1)),
        0.22 + Math.floor(i / cols) * (0.56 / Math.max(1, rows - 1))
      ]);
    }
    const r = count > 6 ? s * 0.085 : s * 0.11;
    pts.forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(x + px * s, y + py * s, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    });
  }

  function drawDotSequence(ctx, pic, w, h) {
    const n = pic.cells.length;
    const gap = 8;
    const tile = Math.min((w - 24 - gap * (n - 1)) / n, h * 0.72, 76);
    const totalW = tile * n + gap * (n - 1);
    const left = (w - totalW) / 2;
    const top = (h - tile) / 2;
    pic.cells.forEach((cell, i) => {
      const x = left + i * (tile + gap);
      if (cell === '?') {
        roundBox(ctx, x, top, tile, tile, 8, '#fef3c7', '#d97706', 2.4);
        txt(ctx, '?', x + tile / 2, top + tile / 2 + 2, tile * 0.56, '#b45309', 900);
      } else {
        drawDotCard(ctx, cell.count, cell.color, x, top, tile);
      }
    });
  }

  function drawPaperHoles(ctx, pic, w, h, compact) {
    const { size, cells, axes = [], punchShape = 'circle' } = pic;
    const tile = Math.min((h - 18) / size, (w - 28) / size, compact ? 27 : 34);
    const x0 = (w - size * tile) / 2;
    const y0 = (h - size * tile) / 2;

    for (let i = 0; i < size * size; i++) {
      const col = i % size, row = Math.floor(i / size);
      const x = x0 + col * tile, y = y0 + row * tile;
      const foldedAway = (axes.includes('x') && col < size / 2) || (axes.includes('y') && row < size / 2);
      ctx.fillStyle = foldedAway ? '#f1f5f9' : '#dbeafe';
      ctx.fillRect(x, y, tile, tile);
      ctx.lineWidth = 1;
      ctx.strokeStyle = foldedAway ? '#cbd5e1' : '#93c5fd';
      ctx.strokeRect(x, y, tile, tile);

      if (cells.includes(i)) {
        const cx = x + tile / 2, cy = y + tile / 2, r = tile * 0.34;
        ctx.fillStyle = INK;
        ctx.beginPath();
        if (punchShape === 'diamond') {
          ctx.moveTo(cx, cy - r * 1.15);
          ctx.lineTo(cx + r * 1.15, cy);
          ctx.lineTo(cx, cy + r * 1.15);
          ctx.lineTo(cx - r * 1.15, cy);
          ctx.closePath();
        } else if (punchShape === 'square') {
          ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
        } else {
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }

    // Outer paper border
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(x0, y0, size * tile, size * tile);

    // Bold dashed fold lines
    if (axes.length) {
      ctx.save();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = '#dc2626';
      ctx.setLineDash([6, 4]);
      const half = (size * tile) / 2;
      axes.forEach(ax => {
        ctx.beginPath();
        ctx.moveTo(x0 + (ax === 'x' ? half : -6), y0 + (ax === 'y' ? half : -6));
        ctx.lineTo(x0 + (ax === 'x' ? half : size * tile + 6), y0 + (ax === 'y' ? half : size * tile + 6));
        ctx.stroke();
      });
      ctx.restore();
    }
  }

  function drawBlocks(ctx, pic, w, h) {
    const { size, heights, view, topColors, frontEdge } = pic;
    const origin = [w / 2, h * (frontEdge ? 0.56 : 0.6)];
    const heightUnits = frontEdge ? 1.25 * size + 1.8 : 2.5 * size + 1.4;
    const unit = Math.min((w - 86) / (size * 2.7), (h - 42) / heightUnits);
    const pt = (x, y, z = 0) => [
      origin[0] + (x - y) * unit * 1.24,
      origin[1] + ((x + y - size + 1) * 0.48 - z * 0.84) * unit
    ];
    const shades = ['#67e8f9', '#0284c7', '#38bdf8']; // bright cheerful BİLSEM sky-teal cubes!

    // Base grid
    heights.forEach((_, i) => {
      const x = i % size, y = Math.floor(i / size);
      poly(ctx, [pt(x - 0.5, y - 0.5), pt(x + 0.5, y - 0.5), pt(x + 0.5, y + 0.5), pt(x - 0.5, y + 0.5)], '#f1f5f9', '#cbd5e1', 1.2);
    });
    if (frontEdge) {
      const near = size - 0.5;
      poly(ctx, [pt(-0.5, near), pt(near, near), pt(near, near + 0.09), pt(-0.5, near + 0.09)], INK, INK, 3);
    }

    // Draw towers back-to-front
    const towers = heights.map((amount, i) => ({ amount, x: i % size, y: Math.floor(i / size) }))
      .sort((a, b) => (a.x + a.y) - (b.x + b.y));
    towers.forEach(({ amount, x, y }) => {
      const a = x - 0.32, b = x + 0.32, c = y - 0.32, d = y + 0.32;
      const color = topColors && PAL[topColors[y * size + x]];
      for (let z = 0; z < amount; z++) {
        poly(ctx, [pt(a, d, z), pt(b, d, z), pt(b, d, z + 1), pt(a, d, z + 1)], color?.light || shades[2], '#0f172a', 1.3);
        poly(ctx, [pt(b, c, z), pt(b, d, z), pt(b, d, z + 1), pt(b, c, z + 1)], color?.dark || shades[1], '#0f172a', 1.3);
        poly(ctx, [pt(a, c, z + 1), pt(b, c, z + 1), pt(b, d, z + 1), pt(a, d, z + 1)], color?.fill || shades[0], '#0f172a', 1.3);
      }
    });

    if (view === 1 || view === 2) {
      const mid = (size - 1) / 2;
      const from = view === 1 ? pt(mid, size + 0.62) : pt(size + 0.62, mid);
      const to = view === 1 ? pt(mid, size - 0.32) : pt(size - 0.32, mid);
      const ang = Math.atan2(to[1] - from[1], to[0] - from[0]);
      ctx.beginPath();
      ctx.moveTo(from[0], from[1]);
      ctx.lineTo(to[0], to[1]);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#e11d48';
      ctx.stroke();
      poly(ctx, [
        to,
        [to[0] - Math.cos(ang - 0.5) * 12, to[1] - Math.sin(ang - 0.5) * 12],
        [to[0] - Math.cos(ang + 0.5) * 12, to[1] - Math.sin(ang + 0.5) * 12]
      ], '#e11d48', null, 0);
      txt(ctx, view === 1 ? 'ÖN' : 'SAĞ', from[0], from[1] + 15, 13, '#be123c', 900);
    }
  }

  function drawCodeLegend(ctx, pic, w, h) {
    const { entries, values } = pic;
    const itemW = Math.min(106, (w - 28) / Math.max(entries.length, values.length));
    const startE = (w - entries.length * itemW) / 2;
    entries.forEach(([shape, token], i) => {
      const x = startE + i * itemW;
      roundBox(ctx, x + 4, h * 0.12, itemW - 8, h * 0.36, 10, '#f1f5f9', '#94a3b8', 1.6);
      ART.drawSymbol(ctx, shape, x + itemW * 0.28, h * 0.3, Math.min(itemW * 0.34, h * 0.25));
      txt(ctx, '=', x + itemW * 0.54, h * 0.3, Math.min(18, itemW * 0.2), '#64748b', 800);
      txt(ctx, token, x + itemW * 0.77, h * 0.3, Math.min(26, itemW * 0.28), INK, 900);
    });
    // Query strip below
    const startV = (w - values.length * itemW) / 2;
    roundBox(ctx, startV - 6, h * 0.58, values.length * itemW + 12, h * 0.34, 10, '#fefce8', '#eab308', 2);
    values.forEach((shape, i) => {
      ART.drawSymbol(ctx, shape, startV + (i + 0.5) * itemW, h * 0.75, Math.min(itemW * 0.48, h * 0.25));
    });
  }

  function drawDeduceCode(ctx, pic, w, h) {
    const { rows, query } = pic;
    const totalRows = rows.length + 1;
    const rowH = Math.min(52, (h - 20) / totalRows);
    const startY = (h - totalRows * rowH) / 2;
    const symSize = Math.min(34, rowH * 0.72);
    const colGap = symSize + 10;
    const leftBlockW = query.length * colGap;
    const totalW = leftBlockW + 145;
    const leftX = (w - totalW) / 2;

    rows.forEach((r, idx) => {
      const cy = startY + (idx + 0.5) * rowH;
      roundBox(ctx, leftX - 8, cy - rowH * 0.44, totalW + 16, rowH * 0.88, 9, '#f8fafc', '#cbd5e1', 1.5);
      r.symbols.forEach((s, si) => {
        ART.drawSymbol(ctx, s, leftX + (si + 0.5) * colGap, cy, symSize * 0.88);
      });
      txt(ctx, '➜', leftX + leftBlockW + 24, cy, 20, '#0284c7', 900);
      txt(ctx, r.code, leftX + leftBlockW + 96, cy + 1, 22, INK, 900);
    });

    // Target query row
    const qy = startY + (totalRows - 0.5) * rowH;
    roundBox(ctx, leftX - 8, qy - rowH * 0.44, totalW + 16, rowH * 0.88, 9, '#fef3c7', '#d97706', 2.2);
    query.forEach((s, si) => {
      ART.drawSymbol(ctx, s, leftX + (si + 0.5) * colGap, qy, symSize * 0.88);
    });
    txt(ctx, '➜', leftX + leftBlockW + 24, qy, 20, '#d97706', 900);
    txt(ctx, '?', leftX + leftBlockW + 96, qy + 1, 26, '#b45309', 900);
  }

  function drawItemInRect(ctx, item, x, y, w, h) {
    if (!item) return;
    if (item.kind === 'object') {
      ART.drawObject(ctx, item.objectId, x + w / 2, y + h / 2, Math.min(w, h) * 0.82, item);
    } else if (item.kind === 'symbols') {
      ctx.save();
      ctx.translate(x, y);
      drawSymbols(ctx, item, w, h, true);
      ctx.restore();
    }
  }

  function drawAnalogy(ctx, pic, w, h) {
    // 2 rows: [A] -> [B]  and  [C] -> [?]
    const boxS = Math.min((w - 120) / 2.2, (h - 28) / 2.1, 86);
    const arrowW = 48;
    const rowW = boxS * 2 + arrowW;
    const left = (w - rowW) / 2;
    const top1 = h / 2 - boxS - 7;
    const top2 = h / 2 + 7;

    // Row 1: A -> B
    roundBox(ctx, left, top1, boxS, boxS, 10, '#ffffff', '#334155', 2);
    drawItemInRect(ctx, pic.a, left + 4, top1 + 4, boxS - 8, boxS - 8);
    txt(ctx, '➜', left + boxS + arrowW / 2, top1 + boxS / 2, 26, '#16a34a', 900);
    roundBox(ctx, left + boxS + arrowW, top1, boxS, boxS, 10, '#ffffff', '#334155', 2);
    drawItemInRect(ctx, pic.b, left + boxS + arrowW + 4, top1 + 4, boxS - 8, boxS - 8);

    // Row 2: C -> ?
    roundBox(ctx, left, top2, boxS, boxS, 10, '#ffffff', '#334155', 2);
    drawItemInRect(ctx, pic.c, left + 4, top2 + 4, boxS - 8, boxS - 8);
    txt(ctx, '➜', left + boxS + arrowW / 2, top2 + boxS / 2, 26, '#d97706', 900);
    roundBox(ctx, left + boxS + arrowW, top2, boxS, boxS, 10, '#fef3c7', '#d97706', 2.4);
    txt(ctx, '?', left + boxS + arrowW + boxS / 2, top2 + boxS / 2 + 2, boxS * 0.56, '#b45309', 900);
  }

  function drawTangram(ctx, pic, w, h, compact) {
    const c = idx => PAL[idx % PAL.length].fill;
    const [c0, c1, c2] = pic.colors.map(c);
    const isParts = pic.kind === 'tangramParts';

    if (isParts) {
      // Render 3 separated colorful pieces with '+' signs between them
      const partS = Math.min((w - 90) / 3.3, h * 0.62, 74);
      const gap = 36;
      const totalW = partS * 3 + gap * 2;
      const startX = (w - totalW) / 2;
      const cy = h / 2;

      const drawPiece = (idx, cx) => {
        const r = partS / 2;
        if (pic.style === 'splitSquare') {
          if (idx === 0) poly(ctx, [[cx - r, cy - r], [cx + r, cy - r], [cx - r, cy + r]], c0, INK, 2);
          else if (idx === 1) poly(ctx, [[cx + r, cy - r], [cx + r, cy], [cx, cy]], c1, INK, 2);
          else poly(ctx, [[cx - r, cy + r], [cx + r, cy + r], [cx + r, cy], [cx, cy]], c2, INK, 2);
        } else if (pic.style === 'houseTower') {
          if (idx === 0) poly(ctx, [[cx, cy - r], [cx + r, cy + r * 0.4], [cx - r, cy + r * 0.4]], c0, INK, 2);
          else if (idx === 1) roundBox(ctx, cx - r * 0.78, cy - r * 0.6, r * 1.56, r * 1.2, 2, c1, INK, 2);
          else roundBox(ctx, cx - r * 0.34, cy - r * 0.5, r * 0.68, r * 1.0, 2, c2, INK, 2);
        } else if (pic.style === 'twinTri') {
          if (idx === 0) poly(ctx, [[cx - r, cy - r * 0.7], [cx + r, cy], [cx - r, cy + r * 0.7]], c0, INK, 2);
          else if (idx === 1) poly(ctx, [[cx + r, cy - r * 0.7], [cx - r, cy], [cx + r, cy + r * 0.7]], c1, INK, 2);
          else poly(ctx, [[cx, cy - r * 0.7], [cx + r * 0.7, cy], [cx, cy + r * 0.7], [cx - r * 0.7, cy]], c2, INK, 2);
        } else {
          // bandBlock: top bar, left column, bottom-right square
          if (idx === 0) roundBox(ctx, cx - r, cy - r * 0.36, r * 2, r * 0.72, 2, c0, INK, 2);
          else if (idx === 1) roundBox(ctx, cx - r * 0.38, cy - r * 0.85, r * 0.76, r * 1.7, 2, c1, INK, 2);
          else roundBox(ctx, cx - r * 0.56, cy - r * 0.56, r * 1.12, r * 1.12, 2, c2, INK, 2);
        }
      };

      for (let i = 0; i < 3; i++) {
        const cx = startX + i * (partS + gap) + partS / 2;
        drawPiece(i, cx);
        if (i < 2) txt(ctx, '+', cx + partS / 2 + gap / 2, cy, 24, '#475569', 900);
      }
      return;
    }

    // Assembled Whole Option Card!
    const s = Math.min(w - 28, h - 18, compact ? 104 : 136);
    const x0 = (w - s) / 2, y0 = (h - s) / 2;
    const x1 = x0 + s, y1 = y0 + s, xm = x0 + s / 2, ym = y0 + s / 2;

    if (pic.style === 'splitSquare') {
      poly(ctx, [[x0, y0], [x1, y0], [x0, y1]], c0, INK, 2);
      poly(ctx, [[x1, y0], [x1, ym], [xm, ym]], c1, INK, 2);
      poly(ctx, [[x0, y1], [x1, y1], [x1, ym], [xm, ym]], c2, INK, 2);
    } else if (pic.style === 'houseTower') {
      poly(ctx, [[xm, y0], [x1, y0 + s * 0.44], [x0, y0 + s * 0.44]], c0, INK, 2);
      roundBox(ctx, x0 + s * 0.12, y0 + s * 0.44, s * 0.76, s * 0.56, 2, c1, INK, 2);
      roundBox(ctx, xm - s * 0.16, y0 + s * 0.58, s * 0.32, s * 0.42, 2, c2, INK, 2);
    } else if (pic.style === 'twinTri') {
      poly(ctx, [[x0, y0 + s * 0.1], [xm, ym], [x0, y1 - s * 0.1]], c0, INK, 2);
      poly(ctx, [[x1, y0 + s * 0.1], [xm, ym], [x1, y1 - s * 0.1]], c1, INK, 2);
      poly(ctx, [[xm, y0 + s * 0.1], [x0 + s * 0.78, ym], [xm, y1 - s * 0.1], [x0 + s * 0.22, ym]], c2, INK, 2);
    } else {
      // bandBlock
      roundBox(ctx, x0, y0, s, s * 0.34, 2, c0, INK, 2);
      roundBox(ctx, x0, y0 + s * 0.34, s * 0.36, s * 0.66, 2, c1, INK, 2);
      roundBox(ctx, x0 + s * 0.36, y0 + s * 0.34, s * 0.64, s * 0.66, 2, c2, INK, 2);
    }
  }

  function drawPhotoVisual(ctx, pic, w, h) {
    function paint(atlas, unavailable = false) {
      ctx.clearRect(0, 0, w, h);
      const draw = (id, x, y, size, crop = PHOTO_CELL, selected = false) => {
        const margin = (PHOTO_CELL - crop) / 2;
        roundBox(ctx, x, y, size, size, 8, '#fff', selected ? '#b45309' : '#90a4ae', selected ? 5 : 1.5);
        if (atlas) {
          const side = size - 12;
          ctx.drawImage(atlas, id % 4 * PHOTO_CELL + margin, Math.floor(id / 4) * PHOTO_CELL + margin,
            crop, crop, x + 6, y + 6, side, side);
        } else if (unavailable) {
          txt(ctx, crop === PHOTO_CELL ? PHOTO_NAMES[id] : 'Görsel yok', x + size / 2, y + size / 2,
            Math.min(15, size / 8), '#475569');
        }
      };

      if (pic.kind === 'photo') {
        const size = Math.min(w - 18, h - 12);
        draw(pic.id, (w - size) / 2, (h - size) / 2, size, pic.crop);
      } else if (pic.kind === 'photoGrid') {
        const rows = Math.ceil(pic.items.length / pic.cols);
        const gap = 8;
        const s = Math.min((w - 14 - gap * (pic.cols - 1)) / pic.cols, (h - 14 - gap * (rows - 1)) / rows, 128);
        const left = (w - s * pic.cols - gap * (pic.cols - 1)) / 2;
        const top = (h - s * rows - gap * (rows - 1)) / 2;
        pic.items.forEach((id, i) => draw(id, left + i % pic.cols * (s + gap),
          top + Math.floor(i / pic.cols) * (s + gap), s, PHOTO_CELL, pic.marked.includes(i)));
      } else {
        const s = Math.min(74, (w - 30) / pic.items.length);
        const legendX = (w - pic.entries.length * s) / 2;
        pic.entries.forEach(([id, token], i) => {
          const x = legendX + i * s;
          draw(id, x + 3, 8, s - 6);
          txt(ctx, token, x + s / 2, s + 23, 24, '#0f172a');
        });
        ctx.fillStyle = '#89a7ad';
        ctx.fillRect(20, h * 0.54, w - 40, 2);
        const rowX = (w - pic.items.length * s) / 2;
        pic.items.forEach((id, i) => draw(id, rowX + i * s + 3, h * 0.58, s - 6));
      }
    }

    // Paint the whole card from one local asset so a strip never mixes loading and loaded tiles.
    if (!photoAtlas && root.Image) {
      photoAtlas = new root.Image();
      photoAtlas.src = '/bilsem/nesne-fotograflari.webp';
    }
    if (!photoAtlas || photoAtlas.complete) {
      paint(photoAtlas?.naturalWidth ? photoAtlas : null, true);
      return;
    }
    paint(null);
    photoAtlas.addEventListener('load', () => paint(photoAtlas), { once: true });
    photoAtlas.addEventListener('error', () => paint(null, true), { once: true });
  }

  function drawCubeNet(ctx, { positions, faces, highlighted }, w, h) {
    const cols = Math.max(...positions.map(([x]) => x)) + 1;
    const rows = Math.max(...positions.map(([, y]) => y)) + 1;
    const s = Math.min((w - 24) / cols, (h - 22) / rows, 78);
    const left = (w - cols * s) / 2;
    const top = (h - rows * s) / 2;
    positions.forEach(([x, y], i) => {
      const a = left + x * s;
      const b = top + y * s;
      const selected = highlighted.includes(i);
      ctx.fillStyle = selected ? '#ffedc6' : '#ffffff';
      ctx.fillRect(a, b, s, s);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(a, b, s, s);
      ART.drawSymbol(ctx, faces[i], a + s / 2, b + s / 2, s * 0.54);
    });
  }

  function drawNumberCells(ctx, cells, cols, w, h) {
    const rows = Math.ceil(cells.length / cols);
    const gap = 4;
    const s = Math.min((w - 12 - gap * (cols - 1)) / cols, (h - 14 - gap * (rows - 1)) / rows, 69);
    const left = (w - s * cols - gap * (cols - 1)) / 2;
    const top = (h - s * rows - gap * (rows - 1)) / 2;
    cells.forEach((value, i) => {
      const x = left + i % cols * (s + gap);
      const y = top + Math.floor(i / cols) * (s + gap);
      const missing = value === '?';
      roundBox(ctx, x, y, s, s, 5, missing ? '#ffedc6' : '#fff', missing ? '#b45309' : '#7794a0', 1.8);
      txt(ctx, value, x + s / 2, y + s / 2, s * 0.65, missing ? '#92400e' : '#173842');
    });
  }

  function describe(pic) {
    if (!pic) return '';
    if (pic.kind === 'text') return pic.text;
    if (pic.kind === 'questionMark') return 'Soru işareti';
    if (pic.kind === 'photo') return pic.crop ? 'Bir nesne fotoğrafından ayrıntı' : PHOTO_NAMES[pic.id];
    if (pic.kind === 'photoGrid') {
      return pic.items.map((id, i) =>
        `${1 + Math.floor(i / pic.cols)}. satır ${1 + i % pic.cols}. sütun: ${PHOTO_NAMES[id]}${pic.marked.includes(i) ? ' (çerçeveli)' : ''}`
      ).join(', ');
    }
    if (pic.kind === 'photoCode') {
      return `Anahtar: ${pic.entries.map(([id, token]) => PHOTO_NAMES[id] + ' ' + token).join(', ')}. Sıra: ${pic.items.map(id => PHOTO_NAMES[id]).join(', ')}`;
    }
    if (pic.kind === 'cubeNet') {
      return 'Küp açınımı: ' + pic.positions.map(([x, y], i) =>
        `${y + 1}. satır, ${x + 1}. sütun: ${SHAPES[pic.faces[i].shape]}`).join('; ');
    }
    if (pic.kind === 'tokenStrip') return pic.tokens.join(', ');
    if (pic.kind === 'numberTable') {
      return [0, 3, 6].map((start, i) => `${i + 1}. satır: ${pic.cells.slice(start, start + 3).join(', ')}`).join('; ');
    }
    const plan = pic.topColors || (pic.frontEdge && pic.cells);
    if (plan) {
      const cols = pic.size || pic.cols;
      return plan.map((c, i) =>
        `${1 + Math.floor(i / cols)}. satır ${1 + i % cols}. sütun: ${COLORS[c] || 'boş'}`).join(', ') + '. Koyu kenar önde.';
    }
    if (pic.kind === 'object') {
      const meta = OBJECT_META[pic.objectId];
      return `${meta ? meta.label : pic.objectId}${pic.silhouette ? ' gölgesi' : ''}`;
    }
    if (pic.kind === 'objectRow') {
      return pic.objects.map(id => OBJECT_META[id]?.label || id).join(', ');
    }
    if (pic.kind === 'objectScene') {
      return pic.items.map(it => OBJECT_META[it.id]?.label || it.id).join(' ve ') + (pic.silhouette ? ' gölgesi' : '');
    }
    if (pic.kind === 'patternBoard') return `${pic.size}×${pic.size} eksik parçalı geometrik desen`;
    if (pic.kind === 'patternTile') return 'Geometrik desen parçası';
    if (pic.kind === 'blocks') return `3 boyutlu küp yapısı, kule yükseklikleri: ${pic.heights.join(', ')}`;
    if (pic.kind === 'holes') {
      const folds = (pic.axes || []).map(axis => axis === 'x' ? 'dikey' : 'yatay');
      const holes = pic.cells.map(i => `${1 + Math.floor(i / pic.size)}. satır ${1 + i % pic.size}. sütun`);
      return `${pic.size}×${pic.size} kâğıt${folds.length ? ', kat çizgileri ' + folds.join(' ve ') : ''}. Delikler: ${holes.join(', ')}`;
    }
    if (pic.kind === 'code') return `Şifre anahtarı ve ${pic.values.length} şekillik dizi`;
    if (pic.kind === 'deduceCode') return `Örnek şifre satırları ve soru dizisi`;
    if (pic.kind === 'analogy') return 'Görsel benzeşim ilişkisi';
    if (pic.kind === 'miniMatrix') return '3×3 nokta birleştirme matrisi';
    if (pic.kind === 'miniDots') return `${pic.dots.length} kareli mini tablo`;
    if (pic.kind === 'dotSequence') return 'Nokta örüntüsü';
    if (pic.kind === 'dotCard') return `${pic.count} noktalı kart`;
    if (pic.kind === 'tangramParts') return 'Birleştirilecek 3 geometrik parça';
    if (pic.kind === 'tangramWhole') return 'Birleştirilmiş bütün şekil';
    if (pic.kind === 'symbols') {
      return pic.cells.map(c => {
        if (c === '?') return 'soru işareti';
        if (!c) return 'boş';
        const fill = !pic.solid && { hollow: ' içi boş', striped: ' çizgili', half: ' yarısı boyalı' }[c.fill] || '';
        const direction = c.turn && [2, 4, 5, 6, 8, 9, 10, 11].includes(c.shape) ? `, ${90 * c.turn} derece dönük` : '';
        const flipped = [c.flipX && 'yatay çevrilmiş', c.flipY && 'dikey çevrilmiş'].filter(Boolean);
        const dots = c.dots && !pic.solid ? `, ${c.dots} nokta` : '';
        const inner = c.inner && !pic.solid ? `, içinde ${COLORS[c.inner.color]} ${SHAPES[c.inner.shape]}` : '';
        return `${pic.solid ? '' : COLORS[c.color] + ' '}${SHAPES[c.shape]}${fill}${direction}${flipped.length ? ', ' + flipped.join(', ') : ''}${dots}${inner}`;
      }).join(', ');
    }
    if (pic.kind === 'pixels') return `${pic.cols} sütunlu renkli kare deseni`;
    return 'Görsel soru';
  }

  function render(pic, compact = false) {
    if (!pic) {
      const span = document.createElement('span');
      return span;
    }
    if (pic.kind === 'text') {
      const el = document.createElement('span');
      el.className = 'bilsem-text-option';
      el.textContent = pic.text;
      return el;
    }

    const canvas = document.createElement('canvas');
    let width = compact ? 220 : 440;
    let height = compact ? 132 : 210;

    if (!compact) {
      if (pic.kind === 'symbols' && (pic.strip || pic.sequence)) { width = 520; height = 136; }
      else if (pic.kind === 'dotSequence') { width = 520; height = 136; }
      else if (pic.kind === 'objectRow') { width = 520; height = 154; }
      else if (pic.kind === 'object') { width = 340; height = 196; }
      else if (pic.kind === 'objectScene') { width = 420; height = 186; }
      else if (pic.kind === 'patternBoard') { width = 340; height = 224; }
      else if (pic.kind === 'patternTile') { width = 260; height = 196; }
      else if (pic.kind === 'blocks') { width = 400; height = 236; }
      else if (pic.kind === 'deduceCode') { width = 460; height = 216; }
      else if (pic.kind === 'code') { width = 480; height = 198; }
      else if (pic.kind === 'analogy') { width = 420; height = 216; }
      else if (pic.kind === 'miniMatrix') { width = 360; height = 224; }
      else if (pic.kind === 'tangramParts') { width = 440; height = 176; }
      else if (pic.kind === 'questionMark') { width = 340; height = 190; }
      else if (pic.kind === 'tokenStrip') { width = 470; height = 116; }
      else if (pic.kind === 'photoCode') { width = 415; height = 205; }
      else if (pic.kind === 'numberTable') { width = 252; height = 220; }
      else { width = 380; height = 218; }
    } else {
      if (pic.kind === 'symbols' && pic.strip) { width = 236; height = 112; }
      else if (pic.kind === 'objectScene') { width = 236; height = 122; }
      else if (pic.kind === 'tokenStrip') { width = pic.tokens.length * 39 + 16; height = 60; }
      else if (pic.kind === 'photo') { width = 132; }
      else if (pic.kind === 'photoGrid') { width = pic.cols === 3 ? 185 : 144; }
    }

    const ratio = Math.max(1, Math.min(3, root.devicePixelRatio || 2));
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = width + 'px';
    canvas.style.maxWidth = '100%';
    canvas.style.height = 'auto';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', describe(pic));

    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;
    ctx.scale(ratio, ratio);

    switch (pic.kind) {
      case 'photo':
      case 'photoGrid':
      case 'photoCode':
        drawPhotoVisual(ctx, pic, width, height);
        break;
      case 'cubeNet':
        drawCubeNet(ctx, pic, width, height);
        break;
      case 'tokenStrip':
        drawNumberCells(ctx, pic.tokens, pic.tokens.length, width, height);
        break;
      case 'numberTable':
        drawNumberCells(ctx, pic.cells, 3, width, height);
        break;
      case 'questionMark':
        txt(ctx, '?', width / 2, height / 2 + 8, Math.min(width, height) * 0.72, '#111827', 900);
        break;
      case 'object':
        ART.drawObject(ctx, pic.objectId, width / 2, height / 2, Math.min(width, height) * (compact ? 0.78 : 0.8), pic);
        break;
      case 'objectRow': {
        const n = pic.objects.length;
        const s = Math.min((width - 24) / n, height * 0.78);
        const startX = (width - n * s) / 2;
        pic.objects.forEach((id, i) => {
          ART.drawObject(ctx, id, startX + (i + 0.5) * s, height / 2, s * 0.82, {});
        });
        break;
      }
      case 'objectScene': {
        const s = Math.min((width - 20) / 2, height * 0.82);
        const startX = (width - 2 * s) / 2;
        pic.items.forEach((it, i) => {
          ART.drawObject(ctx, it.id, startX + (i + 0.5) * s, height / 2, s * 0.84, {
            silhouette: pic.silhouette,
            variant: it.v,
            flipX: it.flipX
          });
        });
        break;
      }
      case 'patternBoard':
        drawPatternBoard(ctx, pic, width, height);
        break;
      case 'patternTile':
        drawPatternSingle(ctx, pic, width, height);
        break;
      case 'symbols':
        drawSymbols(ctx, pic, width, height, compact);
        break;
      case 'pixels':
        drawPixels(ctx, pic, width, height, compact);
        break;
      case 'holes':
        drawPaperHoles(ctx, pic, width, height, compact);
        break;
      case 'blocks':
        drawBlocks(ctx, pic, width, height);
        break;
      case 'code':
        drawCodeLegend(ctx, pic, width, height);
        break;
      case 'deduceCode':
        drawDeduceCode(ctx, pic, width, height);
        break;
      case 'analogy':
        drawAnalogy(ctx, pic, width, height);
        break;
      case 'miniMatrix':
        drawMiniMatrix(ctx, pic, width, height);
        break;
      case 'miniDots': {
        const s = Math.min(width - 24, height - 18, 108);
        drawMiniDots(ctx, pic, (width - s) / 2, (height - s) / 2, s);
        break;
      }
      case 'dotSequence':
        drawDotSequence(ctx, pic, width, height);
        break;
      case 'dotCard': {
        const s = Math.min(width - 24, height - 18, 104);
        drawDotCard(ctx, pic.count, pic.color, (width - s) / 2, (height - s) / 2, s);
        break;
      }
      case 'tangramParts':
      case 'tangramWhole':
        drawTangram(ctx, pic, width, height, compact);
        break;
    }

    return canvas;
  }

  const api = { render, describe };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemVisual = api;
})(globalThis);
