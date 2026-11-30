(function () {
  'use strict';

  const { SHAPES, COLORS } = window.BilsemBank;
  const palette = ['#7443d9', '#e96b21', '#2782d6', '#16836c', '#d34483', '#f1bb36'];
  const ink = '#242845';
  const line = '#c8cde4';
  const pale = '#f1f1fa';

  function polygon(ctx, points, fill, stroke) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function circle(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function label(ctx, text, x, y, size, fill = ink) {
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  function drawSymbol(ctx, item, x, y, size, solid = false) {
    const color = solid ? ink : palette[item.color];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 2, size / 2);
    ctx.save();
    ctx.rotate(item.turn * Math.PI / 2);
    switch (item.shape) {
      case 0: circle(ctx, 0, 0, .91, color); break;
      case 1: polygon(ctx, [[-.77,-.77],[.77,-.77],[.77,.77],[-.77,.77]], color); break;
      case 2: polygon(ctx, [[0,-.95],[.94,.8],[-.94,.8]], color); break;
      case 3: polygon(ctx, [[0,-1],[.95,0],[0,1],[-.95,0]], color); break;
      case 4: polygon(ctx, Array.from({ length: 10 }, (_, i) => {
        const a = i * Math.PI / 5 - Math.PI / 2;
        return [Math.cos(a) * (i % 2 ? .47 : .98), Math.sin(a) * (i % 2 ? .47 : .98)];
      }), color); break;
      case 5: polygon(ctx, [[0,-.98],[.88,-.1],[.35,-.1],[.35,.86],[-.35,.86],[-.35,-.1],[-.88,-.1]], color); break;
      case 6: polygon(ctx, [[-.74,-.87],[-.15,-.87],[-.15,.28],[.8,.28],[.8,.87],[-.74,.87]], color); break;
      case 7: polygon(ctx, [[-.94,-.6],[-.6,-.94],[0,-.34],[.6,-.94],[.94,-.6],[.34,0],[.94,.6],[.6,.94],[0,.34],[-.6,.94],[-.94,.6],[-.34,0]], color); break;
      case 8:
        ctx.beginPath();
        ctx.arc(0, .25, .87, Math.PI, 2 * Math.PI);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        break;
    }
    ctx.restore();
    for (let dot = 0; dot < item.dots; dot++) {
      const dx = (dot - (item.dots - 1) / 2) * .36;
      circle(ctx, dx, 1, .14, ink);
    }
    ctx.restore();
  }

  function grid(ctx, picture, width, height) {
    const { kind, cells, axis, solid } = picture;
    const cols = picture.cols || picture.size;
    const rows = Math.ceil(cells.length / cols);
    const tile = Math.min((width - 22) / cols, (height - 18) / rows, width <= 210 ? 62 : 86);
    const left = (width - tile * cols) / 2 - (axis === 'dikey' ? 10 : 0);
    const top = (height - tile * rows) / 2 - (axis === 'yatay' ? 10 : 0);
    cells.forEach((item, i) => {
      const x = left + i % cols * tile, y = top + Math.floor(i / cols) * tile;
      ctx.fillStyle = kind === 'pixels' && item >= 0 ? palette[item] : item === '?' || item === -2 ? '#e3dbff' : pale;
      ctx.fillRect(x, y, tile, tile);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, tile, tile);
      if (item === '?') label(ctx, '?', x + tile / 2, y + tile / 2, tile * .48);
      if (item && typeof item === 'object') drawSymbol(ctx, item, x + tile / 2, y + tile * .47, tile * .58, solid);
      if (item === -2) {
        ctx.strokeStyle = '#a58add';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(x + 3, y + 3, tile - 6, tile - 6);
        ctx.setLineDash([]);
      }
    });
    if (axis) {
      const x = left + (axis === 'dikey' ? cols * tile + 8 : 0);
      const y = top + (axis === 'yatay' ? rows * tile + 8 : 0);
      ctx.fillStyle = '#7443d9';
      ctx.fillRect(x, y, axis === 'dikey' ? 4 : tile * cols, axis === 'dikey' ? tile * rows : 4);
    }
  }

  function paper(ctx, picture, width, height) {
    const { size, cells, axes = [] } = picture;
    const tile = Math.min((height - 28) / size, (width - 28) / size, 42);
    const x0 = (width - size * tile) / 2, y0 = (height - size * tile) / 2;
    for (let i = 0; i < size * size; i++) {
      const col = i % size, row = Math.floor(i / size);
      const x = x0 + col * tile, y = y0 + row * tile;
      const foldedAway = (axes.includes('x') && col < size / 2) || (axes.includes('y') && row < size / 2);
      ctx.fillStyle = foldedAway ? '#f4f4fa' : '#dfd1ff';
      ctx.fillRect(x, y, tile, tile);
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#b4a9d0';
      ctx.strokeRect(x, y, tile, tile);
      if (cells.includes(i)) circle(ctx, x + tile / 2, y + tile / 2, tile * .23, ink);
    }
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#7143bd';
    ctx.setLineDash([5, 3]);
    axes.forEach(axis => {
      ctx.beginPath();
      const half = size * tile / 2;
      ctx.moveTo(x0 + (axis === 'x' ? half : 0), y0 + (axis === 'y' ? half : 0));
      ctx.lineTo(x0 + (axis === 'x' ? half : half * 2), y0 + (axis === 'y' ? half : half * 2));
      ctx.stroke();
    });
    ctx.setLineDash([]);
  }

  function blocks(ctx, picture, width, height) {
    const { size, heights, view } = picture;
    const origin = [width / 2, height * .57];
    const unit = Math.min((width - 90) / (size * 2.6), (height - 35) / (2.45 * size + 1.15));
    function point(x, y, z = 0) {
      return [origin[0] + (x - y) * unit * 1.25,
        origin[1] + ((x + y - size + 1) * .46 - z * .83) * unit];
    }
    const shades = ['#89e2ce', '#258b7c', '#41aa97'];
    ctx.lineWidth = 1.2;
    heights.forEach((amount, i) => {
      const x = i % size, y = Math.floor(i / size);
      polygon(ctx, [point(x-.5,y-.5),point(x+.5,y-.5),point(x+.5,y+.5),point(x-.5,y+.5)], '#f0eefb', '#c9c3e5');
    });
    const towers = heights.map((amount, i) => ({ amount, x: i % size, y: Math.floor(i / size) }))
      .sort((a, b) => a.x + a.y - b.x - b.y);
    towers.forEach(({ amount, x, y }) => {
      const a = x - .21, b = x + .21, c = y - .21, d = y + .21;
      for (let z = 0; z < amount; z++) {
        polygon(ctx, [point(a,d,z),point(b,d,z),point(b,d,z+1),point(a,d,z+1)], shades[2], '#23675f');
        polygon(ctx, [point(b,c,z),point(b,d,z),point(b,d,z+1),point(b,c,z+1)], shades[1], '#23675f');
        polygon(ctx, [point(a,c,z+1),point(b,c,z+1),point(b,d,z+1),point(a,d,z+1)], shades[0], '#23675f');
      }
    });
    if (view === 1 || view === 2) {
      const middle = (size - 1) / 2;
      const from = view === 1 ? point(middle, size + .48) : point(size + .48, middle);
      const to = view === 1 ? point(middle, size - .43) : point(size - .43, middle);
      const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...to);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#6940b7';
      ctx.stroke();
      polygon(ctx, [to, ...[-.52,.52].map(delta => [
        to[0] - Math.cos(angle + delta) * 11, to[1] - Math.sin(angle + delta) * 11
      ])], '#6940b7');
      label(ctx, view === 1 ? 'ÖN' : 'SAĞ', from[0], from[1] + 13, 13);
    }
  }

  function codeKey(ctx, { entries, values }, width, height) {
    const item = Math.min(96, (width - 20) / Math.max(entries.length, values.length));
    entries.forEach(([shape, number], i) => {
      const x = (width - entries.length * item) / 2 + i * item;
      ctx.fillStyle = pale;
      ctx.fillRect(x + 3, height * .18, item - 6, item * .59);
      drawSymbol(ctx, shape, x + item * .26, height * .18 + item * .3, item * .31);
      label(ctx, '↔', x + item * .55, height * .18 + item * .3, item * .17);
      label(ctx, number, x + item * .79, height * .18 + item * .3, item * .25);
    });
    values.forEach((shape, i) => drawSymbol(ctx, shape,
      (width - values.length * item) / 2 + (i + .5) * item, height * .75, item * .51));
  }

  function describe(picture) {
    if (picture.kind === 'text') return picture.text;
    if (picture.kind === 'blocks') return `Küp kuleleri, satırlar önden arkaya: ${rowsOf(picture.heights, picture.size).reverse().join('; ')}`;
    if (picture.kind === 'holes') {
      const where = picture.cells.map(i => `${Math.floor(i / picture.size) + 1}. satır ${i % picture.size + 1}. sütun`);
      return `${picture.size} satır ve ${picture.size} sütunlu kâğıt. ${picture.axes?.length || 0} kat çizgisi. Delikler: ${where.join(', ')}`;
    }
    if (picture.kind === 'code') {
      return `Anahtar: ${picture.entries.map(([shape, n]) => `${describeCell(shape)} eşittir ${n}`).join(', ')}. Dizi: ${picture.values.map(s => describeCell(s)).join(', ')}`;
    }
    const cells = picture.cells.map(cell => describeCell(cell, picture.solid));
    return rowsOf(cells, picture.cols).join('; ');
  }

  function rowsOf(cells, cols) {
    return Array.from({ length: Math.ceil(cells.length / cols) }, (_, i) =>
      cells.slice(i * cols, i * cols + cols).join(', '));
  }

  function describeCell(cell, solid) {
    if (cell === '?') return 'soru işareti';
    if (cell === -2) return 'eksik parça';
    if (cell === null || cell === -1) return 'boş';
    if (typeof cell === 'number') return COLORS[cell];
    const angle = cell.shape >= 5 && cell.shape !== 7 ? `, yön ${[0, 90, 180, 270][cell.turn]} derece` : '';
    return `${solid ? '' : COLORS[cell.color] + ' '}${SHAPES[cell.shape]}${angle}${cell.dots ? ', ' + cell.dots + ' nokta' : ''}`;
  }

  function render(picture, compact = false) {
    if (picture.kind === 'text') {
      const text = document.createElement('span');
      text.className = 'visual-number';
      text.textContent = picture.text;
      return text;
    }
    const canvas = document.createElement('canvas');
    const width = compact ? 200 : 560;
    const height = compact ? 118 : picture.kind === 'symbols' && picture.cols > 4 ? 112 : picture.kind === 'blocks' ? 280 : 252;
    const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.style.width = width + 'px';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', describe(picture));
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    if (picture.kind === 'blocks') blocks(ctx, picture, width, height);
    else if (picture.kind === 'holes') paper(ctx, picture, width, height);
    else if (picture.kind === 'code') codeKey(ctx, picture, width, height);
    else grid(ctx, picture, width, height);
    return canvas;
  }

  window.BilsemVisual = { render };
})();
