/* /sitemap-icerik.xml: lists every active reading text and published exam through their
   share pages (/okuma/:id, /sinav/:id), so search engines can find content that otherwise
   only lives behind ?id= addresses. Read-only, public data with the same public keys the
   share functions already use. */
const SUPABASE_URL = 'https://mwxcvlyrkptxrwgkmqum.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable__nk391uzfRC4bg3HQFHjlA_tH5kzmDY';
const FIREBASE_PROJECT_ID = 'kemalogretmen-2c986';
const FIREBASE_WEB_API_KEY = 'AIzaSyBs2RPc-Vr7tETmkta5xXt6YDs70JnutxI';
const SITE_ORIGIN = 'https://kemalogretmenim.com.tr';
const ID_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;

function isoDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

async function fetchReadingTexts(fetchImpl) {
  // Supabase returns at most 100 rows per request on this project, so read page by page.
  const pageSize = 100;
  const rows = [];
  for (let offset = 0; offset < 20000; offset += pageSize) {
    const query = new URLSearchParams({ select: 'id,olusturma_tarihi', aktif: 'eq.true', order: 'olusturma_tarihi.desc',
      limit: String(pageSize), offset: String(offset) });
    const response = await fetchImpl(SUPABASE_URL + '/rest/v1/metinler?' + query.toString(), {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY },
    });
    if (!response.ok) throw new Error('metinler ' + response.status);
    const page = await response.json();
    if (!Array.isArray(page)) break;
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows
    .filter((row) => ID_PATTERN.test(String(row.id || '')))
    .map((row) => ({ loc: SITE_ORIGIN + '/okuma/' + row.id, lastmod: isoDate(row.olusturma_tarihi) }));
}

async function fetchExams(fetchImpl) {
  const endpoint = 'https://firestore.googleapis.com/v1/projects/' + FIREBASE_PROJECT_ID
    + '/databases/(default)/documents:runQuery?key=' + encodeURIComponent(FIREBASE_WEB_API_KEY);
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'exams' }],
      where: { fieldFilter: { field: { fieldPath: 'published' }, op: 'EQUAL', value: { booleanValue: true } } },
      limit: 5000,
    } }),
  });
  if (!response.ok) throw new Error('exams ' + response.status);
  const rows = await response.json();
  return (Array.isArray(rows) ? rows : [])
    .map((row) => row && row.document)
    .filter(Boolean)
    .filter((doc) => {
      const status = doc.fields && doc.fields.status && doc.fields.status.stringValue;
      return !status || status === 'active';
    })
    .map((doc) => ({ id: String(doc.name || '').split('/').pop(), updated: doc.updateTime }))
    .filter((exam) => ID_PATTERN.test(exam.id))
    .map((exam) => ({ loc: SITE_ORIGIN + '/sinav/' + exam.id, lastmod: isoDate(exam.updated) }));
}

function renderSitemap(entries) {
  const rows = entries.map((entry) => '  <url>\n    <loc>' + entry.loc + '</loc>\n'
    + (entry.lastmod ? '    <lastmod>' + entry.lastmod + '</lastmod>\n' : '') + '  </url>');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + rows.join('\n') + (rows.length ? '\n' : '') + '</urlset>\n';
}

async function buildContentSitemap(fetchImpl = fetch) {
  // One source failing must not empty the whole sitemap.
  const results = await Promise.allSettled([fetchReadingTexts(fetchImpl), fetchExams(fetchImpl)]);
  const entries = [];
  for (const result of results) {
    if (result.status === 'fulfilled') entries.push(...result.value);
    else console.error('Content sitemap source failed:', result.reason && result.reason.message);
  }
  return renderSitemap(entries);
}

exports.buildContentSitemap = buildContentSitemap;
exports.renderSitemap = renderSitemap;
exports.handler = async function handler() {
  try {
    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400',
      },
      body: await buildContentSitemap(),
    };
  } catch (error) {
    console.error('Content sitemap failed:', error);
    return { statusCode: 503, body: 'Site haritası şu an hazırlanamadı.' };
  }
};
