const assert = require('node:assert/strict');
const { test } = require('node:test');
const Geo = require('../js/poster-yazici/geometry.js');
const Pdf = require('../js/poster-yazici/pdf-writer.js');

test('Poster yazdırırken ve PDF oluştururken komşu işaretler aynı bindirme noktasını gösterir', async (t) => {
  const layout = Geo.computeLayout({
    paperSize: 'a4', orientation: 'portrait', cols: 2, rows: 2,
    imgW: 1001, imgH: 1501, marginMm: 10, overlapMm: 8,
  });
  const source = { width: 1001, height: 1501 };
  const options = { cutMarks: true, overlapGuides: true };
  globalThis.document = {
    createElement() {
      const ticks = [];
      const noop = () => {};
      const context = new Proxy({
        moveTo(x, y) {
          if (this.strokeStyle === '#D97706') ticks.push([x, y]);
        },
      }, { get: (target, key) => target[key] ?? noop });
      return {
        ticks,
        getContext: () => context,
        toBlob: callback => callback(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })),
      };
    },
  };
  t.after(() => { delete globalThis.document; });

  const previewMarks = layout.tiles.map(tile => (
    Pdf.renderSheetCanvas(source, tile, layout, options, layout.paperW).ticks
  ));

  const pdf = await Pdf.buildPosterPdf(source, layout, options);
  const stream = Buffer.from(await pdf.arrayBuffer()).toString('latin1');
  const pdfMarks = Array.from(stream.matchAll(/0\.55 w 0\.85 0\.46 0\.02 RG\n([^Q]+)Q/g), ([, commands]) => (
    Array.from(commands.matchAll(/([\d.]+) ([\d.]+) m/g), ([, x, y]) => (
      [Number(x) / Geo.PT_PER_MM, layout.paperH - Number(y) / Geo.PT_PER_MM]
    ))
  ));

  const roundMm = mm => Math.round(mm * 100) / 100;
  for (const marks of [previewMarks, pdfMarks]) {
    assert.equal(marks.length, 4);
    const xInPoster = (tile, tick) => roundMm(marks[tile][tick][0] - layout.margin + layout.tiles[tile].tileX0);
    const yInPoster = (tile, tick) => roundMm(marks[tile][tick][1] - layout.margin + layout.tiles[tile].tileY0);
    assert.equal(xInPoster(0, 0), xInPoster(1, 0), 'üst sırada aynı dikey işaret');
    assert.equal(xInPoster(2, 0), xInPoster(3, 0), 'sağ alt parça soldakiyle hizalanır');
    assert.equal(yInPoster(0, 2), yInPoster(2, 2), 'sol sütunda aynı yatay işaret');
    assert.equal(yInPoster(1, 2), yInPoster(3, 2), 'sağ alt parça üsttekiyle hizalanır');
    assert.equal(xInPoster(3, 0), layout.stepX + layout.overlap / 2);
    assert.equal(yInPoster(3, 2), layout.stepY + layout.overlap / 2);
  }
});
