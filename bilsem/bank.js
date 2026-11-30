(function (root) {
  'use strict';

  const TYPES = {
    perspective: 'Perspektif',
    pieces: 'Parça–bütün',
    mirror: 'Yansıma',
    fold: 'Katlama',
    matrix: 'Matris',
    cubes: 'Küpler',
    shadow: 'Gölge bulma',
    sequence: 'Dizilim',
    code: 'Şifreleme',
    memory: 'Kısa süreli bellek'
  };
  const TYPES_LIST = Object.keys(TYPES);
  const TITLES = ['İlk Adım', 'Şekil İzleri', 'Gizli Kurallar', 'Keşif Parkuru'];
  const SHAPES = ['daire', 'kare', 'üçgen', 'eşkenar dörtgen', 'yıldız', 'ok', 'L şekli', 'çapraz', 'yarım daire'];
  const COLORS = ['mor', 'turuncu', 'mavi', 'yeşil', 'pembe', 'sarı'];

  function seeded(seed) {
    return function (limit) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * limit);
    };
  }

  function shuffle(items, pick) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const range = length => Array.from({ length }, (_, i) => i);
  const sample = (items, size, pick) => shuffle(items, pick).slice(0, size);
  const symbol = (shape, color, turn = 0, dots = 0) => ({ shape, color, turn, dots });
  const symbols = (cells, cols) => ({ kind: 'symbols', cells, cols });
  const pixels = (cells, cols) => ({ kind: 'pixels', cells, cols });
  const holes = (cells, size) => ({ kind: 'holes', cells: cells.slice().sort((a, b) => a - b), size });
  const asText = text => ({ kind: 'text', text: String(text) });
  const key = value => JSON.stringify(value);
  const unique = values => [...new Map(values.map(value => [key(value), value])).values()];
  const replace = (items, index, value) => items.map((item, i) => i === index ? value : item);

  function question(prompt, visual, correct, distractors, explanation, extra = {}) {
    const wrong = unique(distractors).filter(option => key(option) !== key(correct));
    if (wrong.length < 3) return null;
    return { prompt, visual, correct, wrong: wrong.slice(0, 3), explanation, ...extra };
  }

  function blockHeights(grade, pick, separated = false) {
    const size = grade === 1 ? 2 : 3;
    const heights = range(size * size).map(() => pick(grade + 2));
    if (separated) {
      const usedDiagonals = new Set();
      shuffle(range(heights.length), pick).forEach(i => {
        const diagonal = i % size - Math.floor(i / size);
        if (usedDiagonals.has(diagonal)) heights[i] = 0;
        if (heights[i]) usedDiagonals.add(diagonal);
      });
    }
    if (heights.filter(Boolean).length < 2) return null;
    return { kind: 'blocks', size, heights, separated };
  }

  function perspective(grade, round, pick) {
    const figure = blockHeights(grade, pick, true);
    if (!figure) return null;
    const { size, heights } = figure;
    const view = grade === 1 ? round % 2 : round;
    const top = heights.map(height => height ? 3 : -1);
    const columns = range(size).map(i => Math.max(...range(size).map(j =>
      heights[view === 1 ? j * size + i : (size - 1 - i) * size + j])));
    const rows = grade + 1;
    const values = view === 0 ? top : range(size * rows).map(i =>
      rows - Math.floor(i / size) <= columns[i % size] ? 3 : -1);
    const flips = values.map((_, i) => values[Math.floor(i / size) * size + size - 1 - i % size]);
    const candidates = shuffle(range(values.length), pick).map(i => replace(values, i, values[i] === -1 ? 3 : -1));
    const names = ['Tepeden', 'Önden', 'Sağdan'];
    figure.view = view;
    return question(
      `${names[view]} bakınca hangi görünüş oluşur?`, figure, pixels(values, size),
      [flips, ...candidates].map(cells => pixels(cells, size)),
      view === 0 ? 'Tepeden bakınca küp bulunan her taban karesi bir kare olarak görünür.'
        : 'Bakış yönünde üst üste gelen kulelerden en yüksek olanı, o sütunun yüksekliğini belirler.'
    );
  }

  function pieces(grade, round, pick) {
    const size = grade === 1 ? 2 : 3;
    const side = size + 1;
    const target = range(side * side).map(() => pick(COLORS.length));
    const row = pick(2), col = pick(2);
    const indexes = range(size * size).map(i => (row + Math.floor(i / size)) * side + col + i % size);
    const part = indexes.map(i => target[i]);
    const source = target.map((color, i) => indexes.includes(i) ? -2 : color);
    // The cropped tile meets these stripes across one vertical and one horizontal edge.
    const match = range(size).flatMap(i => [
      [i * size + (col ? 0 : size - 1), (row + i) * side + (col ? 0 : side - 1)],
      [(row ? 0 : size - 1) * size + i, (row ? 0 : side - 1) * side + col + i]
    ]);
    const shared = new Map();
    match.forEach(([tile, board]) => {
      if (shared.has(tile)) source[board] = shared.get(tile);
      shared.set(tile, source[board]);
    });
    match.forEach(([tile, board]) => { part[tile] = source[board]; });
    const wrong = shuffle(match.map(pair => pair[0]), pick).map(i => replace(part, i, (part[i] + 1) % COLORS.length));
    return question('Boş parçayı seç. Kenardaki renkler aynı çizgide devam etmeli.', pixels(source, side),
      pixels(part, size), wrong.map(cells => pixels(cells, size)),
      'Boşluğun yanındaki renkler, parçanın temas eden kenarlarında aynı sırayla devam eder.');
  }

  function mirror(grade, round, pick) {
    const cols = grade === 1 ? 2 : 3;
    const rows = grade === 3 ? 3 : 2;
    const axis = grade > 1 && round % 2 ? 'yatay' : 'dikey';
    const cells = range(cols * rows).map(() => pick(grade === 1 ? 4 : 5) ? pick(COLORS.length) : -1);
    const reflect = (i, across) => across === 'dikey'
      ? Math.floor(i / cols) * cols + cols - 1 - i % cols
      : (rows - 1 - Math.floor(i / cols)) * cols + i % cols;
    const reflected = cells.map((_, i) => cells[reflect(i, axis)]);
    const alternate = cells.map((_, i) => cells[reflect(i, axis === 'dikey' ? 'yatay' : 'dikey')]);
    return question(`${axis === 'dikey' ? 'Sağdaki' : 'Alttaki'} aynada şekil nasıl görünür?`,
      { ...pixels(cells, cols), axis }, pixels(reflected, cols),
      [cells, alternate, cells.slice().reverse(), ...range(cells.length).map(i => replace(reflected, i, (reflected[i] + 1) % COLORS.length))]
        .map(option => pixels(option, cols)),
      axis === 'dikey' ? 'Dikey aynada sağ ve sol yer değiştirir. Satırlar aynı kalır.'
        : 'Yatay aynada üst ve alt yer değiştirir. Sütunlar aynı kalır.');
  }

  function fold(grade, round, pick) {
    const size = grade === 1 ? 4 : 6;
    const twice = grade === 3 || grade === 2 && round > 0;
    const axes = twice ? ['x', 'y'] : [round % 2 ? 'y' : 'x'];
    const kept = range(size * size).filter(i =>
      (!axes.includes('x') || i % size >= size / 2) &&
      (!axes.includes('y') || Math.floor(i / size) >= size / 2));
    const punched = sample(kept, grade === 1 ? 1 : round === 0 ? 1 : 2, pick);
    const flip = (i, axis) => axis === 'x' ? Math.floor(i / size) * size + size - 1 - i % size
      : (size - 1 - Math.floor(i / size)) * size + i % size;
    const opened = axes.reduce((cells, axis) => cells.concat(cells.map(i => flip(i, axis))), punched);
    const candidates = [punched, punched.concat(punched.map(i => flip(i, axes[0]))),
      ...shuffle(range(size * size).filter(i => !opened.includes(i)), pick).map(i => replace(opened, 0, i))];
    return question('Kâğıt açılınca delikler nerelerde olur?', { ...holes(punched, size), axes },
      holes(opened, size), candidates.map(cells => holes(cells, size)),
      'Kâğıt açıldığında her delik kat çizgisinin diğer yanına, çizgiye eşit uzaklıkta yansır.');
  }

  function matrix(grade, round, pick) {
    const size = grade === 1 ? 2 : 3;
    const mode = grade === 1 ? round % 2 : round;
    const shapes = sample(range(5), size, pick);
    const colors = sample(range(COLORS.length), size, pick);
    const initial = pick(4);
    const cells = range(size * size).map(i => {
      const col = i % size, row = Math.floor(i / size);
      if (mode === 0) return symbol(shapes[row], colors[col]);
      if (mode === 1) return symbol(shapes[row], colors[row], 0, col);
      return symbol(5 + row % 2, colors[row], (initial + row + col) % 4, grade === 3 ? col : 0);
    });
    const last = cells.at(-1);
    const wrong = [...cells.slice(0, -1).reverse(),
      { ...last, color: (last.color + 1) % COLORS.length }, { ...last, shape: (last.shape + 1) % SHAPES.length }];
    return question('Tabloda eksik olan kutu hangisi?', symbols(replace(cells, cells.length - 1, '?'), size),
      symbols([last], 1), wrong.map(cell => symbols([cell], 1)),
      ['Her satırda şekil, her sütunda renk aynıdır.',
        'Satırda ilerlerken şekil aynı kalır ve nokta sayısı her kutuda bir artar.',
        grade === 3 ? 'Her adımda şekil bir çeyrek tur döner ve bir nokta eklenir.'
          : 'Her adımda şekil aynı yönde bir çeyrek tur döner.'][mode]);
  }

  function cubes(grade, round, pick) {
    const figure = blockHeights(grade, pick, true);
    if (!figure) return null;
    const count = figure.heights.reduce((sum, h) => sum + h, 0);
    const tallest = Math.max(...figure.heights);
    const variant = grade === 1 ? round % 2 : round;
    const answer = [count, tallest, figure.heights.filter(h => h === tallest).length][variant];
    return question(['Toplam kaç birim küp var?', 'En yüksek kule kaç küpten oluşuyor?',
      'En yüksek kulelerden kaç tane var?'][variant], figure, asText(answer),
    shuffle([-2, -1, 1, 2, 3, 4], pick).map(diff => answer + diff).filter(n => n >= 1).map(asText),
    ['Her kuledeki birim küpleri sayıp çıkan sayıları toplarız.', 'Kulelerdeki küp sayılarını karşılaştırırız.',
      'Önce en yüksek kuleyi buluruz, sonra o yükseklikteki tüm kuleleri sayarız.'][variant]);
  }

  function shadow(grade, round, pick) {
    const count = grade === 1 ? 2 : 3;
    const slots = sample(range(9), count, pick).sort((a, b) => a - b);
    const shapes = sample(range(SHAPES.length), count, pick);
    const pieces = slots.map((slot, i) => symbol(shapes[i], pick(COLORS.length), shapes[i] >= 5 ? pick(4) : 0));
    function makeView(parts, positions, solid) {
      const cells = range(9).map(i => positions.includes(i) ? parts[positions.indexOf(i)] : null);
      return { kind: 'shadow', cells, cols: 3, solid };
    }
    const wrong = range(3).map(i => makeView(replace(pieces, i % count,
      symbol((shapes[i % count] + i + 1) % SHAPES.length, 0)), slots, true));
    return question('Bu şekillerin gölgesinde dış çizgiler nasıl görünür?', makeView(pieces, slots, false),
      makeView(pieces, slots, true), wrong, 'Gölgede renkler kaybolur. Şekillerin dış çizgisi, yeri ve yönü aynı kalır.');
  }

  function sequence(grade, round, pick) {
    const double = grade === 3 && round > 0;
    const period = grade === 1 ? 2 + (round === 2 ? 1 : 0) : 3 + (round === 2 ? 1 : 0);
    const mixedShapes = sample(range(SHAPES.length), double ? 2 : period, pick);
    const mixedColors = sample(range(COLORS.length), double ? 3 : period, pick);
    const cycle = double ? 6 : period;
    const cells = range(double ? 9 : cycle * 2 + 1).map(i =>
      symbol(mixedShapes[i % mixedShapes.length], mixedColors[i % mixedColors.length]));
    const blank = round === 1 ? cells.length - 2 : cells.length - 1;
    const last = cells[blank];
    const wrong = unique(cells).concat(
      { ...last, color: (last.color + 1) % COLORS.length },
      { ...last, shape: (last.shape + 1) % SHAPES.length });
    return question('Dizideki boş yere hangi şekil gelmeli?', symbols(replace(cells, blank, '?'), cells.length),
      symbols([last], 1), wrong.map(cell => symbols([cell], 1)),
      double ? 'Şekiller ikili, renkler üçlü bir sırayla tekrar eder. İki sırayı ayrı ayrı izle.'
        : `Şekiller ve renkler ${cycle} kutuda bir aynı sırayla tekrar eder.`);
  }

  function code(grade, round, pick) {
    const shapes = sample(range(SHAPES.length), grade + 2, pick);
    const digits = sample(range(9).map(i => i + 1), shapes.length, pick);
    const entries = shapes.map((shape, i) => [symbol(shape, i), digits[i]]);
    const indexes = sample(range(shapes.length), grade + 1, pick);
    if (grade === 3 && round > 0) indexes.splice(2, 0, indexes[pick(2)]);
    const numbers = indexes.map(i => digits[i]);
    const values = indexes.map(i => entries[i][0]);
    const turn = numbers.slice(1).concat(numbers[0]);
    const distractors = [numbers.slice().reverse(), turn, ...range(numbers.length).map(i =>
      replace(numbers, i, digits.find(n => n !== numbers[i])))];
    return question('Anahtara göre şekillerin sayı şifresi nedir?', { kind: 'code', entries, values },
      asText(numbers.join(' ')), distractors.map(n => asText(n.join(' '))),
      'Anahtarda her şeklin karşısındaki sayıyı bul ve soldan sağa yaz.');
  }

  function memory(grade, round, pick) {
    const cols = grade === 1 ? 2 : 3;
    const count = grade + 1 + (round === 2 ? 1 : 0);
    const slots = sample(range(cols * (grade === 3 ? 3 : 2)), count, pick);
    const pieces = sample(range(SHAPES.length), count, pick).map(id => symbol(id, pick(COLORS.length)));
    const cells = range(cols * (grade === 3 ? 3 : 2)).map(i => slots.includes(i) ? pieces[slots.indexOf(i)] : null);
    const extra = { cue: symbols(cells, cols), exposure: 10 };
    if (round === 0 || grade === 1 && round === 1) {
      const target = pick(pieces.length);
      const choices = range(SHAPES.length).filter(i => !pieces.some(piece => piece.shape === i))
        .map(i => symbols([symbol(i, pieces[target].color)], 1));
      return question('Az önce hangi şekli gördün?', null, symbols([pieces[target]], 1),
        shuffle(choices, pick), 'Gösterilen kartta bu şekil vardı.', extra);
    }
    if (grade === 3 && round === 1) {
      const slot = slots[pick(slots.length)];
      return question('İşaretli kutuda hangi şekil vardı?', symbols(cells.map((_, i) => i === slot ? '?' : null), cols),
        symbols([cells[slot]], 1), pieces.map(piece => symbols([piece], 1)),
        'İşaret, az önceki tablonun aynı kutusunu gösterir.', extra);
    }
    const wrong = pieces.slice(1).map((piece, i) => {
      const swap = cells.slice();
      swap[slots[0]] = piece;
      swap[slots[i + 1]] = pieces[0];
      return swap;
    });
    const free = range(cells.length).filter(i => !cells[i]);
    free.forEach(i => wrong.push(replace(replace(cells, slots[0], null), i, pieces[0])));
    // In a full 2×2 grid, swapping the final pair makes an additional distractor.
    const reversed = cells.slice().reverse();
    return question('Az önce gördüğün yerleşim hangisiydi?', null, symbols(cells, cols),
      [...wrong, reversed].map(option => symbols(option, cols)), 'Şekillerin yerleri gösterilen kartla aynı olmalı.', extra);
  }

  const make = { perspective, pieces, mirror, fold, matrix, cubes, shadow, sequence, code, memory };
  const catalog = [];
  const questionsByExam = new Map();
  const seen = new Set();

  for (const grade of [1, 2, 3]) {
    TITLES.forEach((title, examIndex) => {
      const id = `${grade}-${examIndex + 1}`;
      const pick = seeded(27061 + grade * 1033 + examIndex * 7919);
      const questions = [];
      range(3).forEach(round => {
        const order = shuffle(TYPES_LIST, pick);
        if (order[0] === questions.at(-1)?.type) order.push(order.shift());
        order.forEach(type => {
          let item;
          for (let attempt = 0; attempt < 200; attempt++) {
            const built = make[type](grade, round, pick);
            if (!built) continue;
            const fingerprint = key([type, built.prompt, built.visual, built.cue, built.correct]);
            if (seen.has(fingerprint)) continue;
            seen.add(fingerprint);
            const options = shuffle([built.correct, ...built.wrong], pick);
            const { wrong, correct, ...content } = built;
            item = { ...content, options, answer: options.indexOf(correct), type, id: `${id}-${questions.length + 1}` };
            break;
          }
          if (!item) throw new Error(`Soru üretilemedi: ${id} ${type} ${round}`);
          questions.push(item);
        });
      });
      catalog.push({ id, grade, title, number: examIndex + 1, minutes: 45, count: questions.length });
      questionsByExam.set(id, questions);
    });
  }

  const api = { TYPES, SHAPES, COLORS, catalog, questionsFor: id => questionsByExam.get(id) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemBank = api;
})(globalThis);
