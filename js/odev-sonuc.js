/*
 * Ödev sonuçları: verilen ödevi öğrencinin içerik ilerleme kayıtlarıyla eşleştirir.
 * Öğretmen paneli ve öğrenci paneli aynı kuralları kullanır; öğrenci ödevi
 * "Tamamladım" demeden bitirse bile sınav puanı ya da okuma kaydı ödeve yansır.
 */
(function(root) {
  'use strict';

  var ID_PARAMS = ['id', 'examId', 'exam', 'metinId', 'textId', 'docId', 'dokuman', 'kitap', 'book', 'oyun', 'game', 'slug'];
  var DONE_ON_OPEN = { document: true, ebook: true, video: true };
  var DONE_STATUSES = { completed: true, watched: true };

  function clean(value) {
    return String(value === undefined || value === null ? '' : value).trim();
  }

  function normalizeType(value) {
    var raw = clean(value).toLowerCase();
    if (raw === 'sinav' || raw === 'exam') return 'exam';
    if (raw === 'okuma' || raw === 'reading' || raw === 'metin') return 'reading';
    if (raw === 'ebook' || raw === 'e-kitap' || raw === 'e_kitap') return 'ebook';
    if (raw === 'dokuman' || raw === 'document' || raw === 'pdf') return 'document';
    if (raw === 'worksheet' || raw === 'calisma-kagidi' || raw === 'calisma_kagidi') return 'worksheet';
    if (raw === 'video' || raw === 'ders-videosu') return 'video';
    if (raw === 'game' || raw === 'oyun') return 'game';
    return raw || 'content';
  }

  function normalizeStatus(value) {
    var raw = clean(value).toLowerCase();
    if (raw === 'completed' || raw === 'done' || raw === 'tamamlandi' || raw === 'solved') return 'completed';
    if (raw === 'watched' || raw === 'izlendi') return 'watched';
    return raw || 'read';
  }

  function baseOrigin() {
    return root && root.location && root.location.origin ? root.location.origin : 'https://kemalogretmenim.com.tr';
  }

  function parseUrl(value) {
    var raw = clean(value);
    if (!raw || /^<iframe/i.test(raw)) return null;
    try {
      return new URL(raw, baseOrigin());
    } catch (error) {
      return null;
    }
  }

  function isSiteHost(url) {
    if (!url) return false;
    var host = url.hostname.replace(/^www\./, '');
    return url.origin === baseOrigin() || host === 'kemalogretmenim.com.tr' || host === 'localhost' || host === '127.0.0.1';
  }

  // Aynı içeriğe giden farklı yazımları (index.html, .html, ek parametreler) tek biçime indirir.
  function normalizeHref(value) {
    var url = parseUrl(value);
    if (!url) return '';
    if (!isSiteHost(url)) return url.href.replace(/\/$/, '');
    var path = url.pathname.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    var parts = [];
    ID_PARAMS.forEach(function(key) {
      var param = url.searchParams.get(key);
      if (param) parts.push(key + '=' + param);
    });
    return path + (parts.length ? '?' + parts.join('&') : '');
  }

  function hrefIds(value) {
    var url = parseUrl(value);
    if (!url || !isSiteHost(url)) return [];
    var ids = [];
    ID_PARAMS.forEach(function(key) {
      var param = clean(url.searchParams.get(key));
      if (param && ids.indexOf(param) === -1) ids.push(param);
    });
    return ids;
  }

  // Uzak satır (user_content_progress) ya da yerel kayıt (kemalContentProgress) için ortak görünüm.
  function toRecord(row) {
    if (!row) return null;
    var detail = row.detail_json && typeof row.detail_json === 'object' ? row.detail_json : {};
    var meta = row.meta && typeof row.meta === 'object' ? row.meta : (detail.meta && typeof detail.meta === 'object' ? detail.meta : {});
    var scoreRaw = row.score !== undefined && row.score !== null ? row.score : (meta.score !== undefined ? meta.score : meta.score100);
    var score = scoreRaw === undefined || scoreRaw === null || scoreRaw === '' ? null : Number(scoreRaw);
    return {
      source: row,
      remoteId: row.user_id !== undefined ? clean(row.id) : clean(meta.remoteId),
      key: clean(row.key || detail.local_key),
      type: normalizeType(row.type || row.content_type),
      id: clean(row.content_id !== undefined ? row.content_id : row.id),
      href: clean(row.href),
      title: clean(row.title),
      status: normalizeStatus(row.status),
      score: Number.isFinite(score) ? Math.round(score * 10) / 10 : null,
      updatedAt: clean(row.updated_at || row.updatedAt || row.completed_at || row.created_at),
      meta: meta,
    };
  }

  function assignmentKeys(assignment) {
    var metadata = assignment && assignment.metadata && typeof assignment.metadata === 'object' ? assignment.metadata : {};
    var ref = clean(assignment && assignment.content_ref) || clean(metadata.href);
    var ids = [];
    [metadata.contentId].concat(hrefIds(ref)).forEach(function(id) {
      id = clean(id);
      if (id && ids.indexOf(id) === -1) ids.push(id);
    });
    return {
      type: normalizeType(assignment && assignment.content_type),
      uid: clean(metadata.contentUid),
      ids: ids,
      href: normalizeHref(ref),
    };
  }

  function recordMatches(keys, record) {
    if (!record) return false;
    if (keys.uid && record.key && keys.uid === record.key) return true;
    if (record.id && keys.ids.indexOf(record.id) !== -1) return true;
    var href = normalizeHref(record.href);
    if (keys.href && href && keys.href === href) return true;
    return hrefIds(record.href).some(function(id) { return keys.ids.indexOf(id) !== -1; });
  }

  function isRecordDone(record, assignmentType) {
    if (!record) return false;
    if (DONE_STATUSES[record.status]) return true;
    if (record.score !== null && (record.type === 'exam' || record.type === 'worksheet')) return true;
    return Boolean(DONE_ON_OPEN[assignmentType] || DONE_ON_OPEN[record.type]) && record.status === 'read';
  }

  function time(value) {
    var parsed = Date.parse(value || '');
    return Number.isFinite(parsed) ? parsed : 0;
  }

  // Bir öğrencinin kayıtları arasından ödeve en uygun olanı seçer: önce bitmiş, sonra en yeni.
  function findRecord(assignment, rows) {
    var keys = assignmentKeys(assignment);
    if (!keys.ids.length && !keys.href && !keys.uid) return null;
    var best = null;
    (rows || []).forEach(function(row) {
      var record = toRecord(row);
      if (!recordMatches(keys, record)) return;
      record.done = isRecordDone(record, keys.type);
      if (!best || (record.done && !best.done) || (record.done === best.done && time(record.updatedAt) > time(best.updatedAt))) {
        best = record;
      }
    });
    return best;
  }

  // Öğretmenin işaretlediği ilerleme satırı ile içerik kaydını birleştirir.
  function resolve(assignment, progressRow, rows) {
    var progress = progressRow && typeof progressRow === 'object' ? progressRow : {};
    var record = findRecord(assignment, rows);
    var manualDone = progress.status === 'completed';
    var progressScore = progress.score !== undefined && progress.score !== null && progress.score !== '' ? Number(progress.score) : null;
    var score = record && record.score !== null ? record.score : (Number.isFinite(progressScore) ? progressScore : null);
    var done = manualDone || Boolean(record && record.done);
    var state = done ? 'completed' : (progress.status === 'excused' ? 'excused' : (record || progress.status === 'started' ? 'started' : 'assigned'));
    var completedAt = clean(progress.completed_at) || (record && record.done ? record.updatedAt : '');
    var due = clean(assignment && assignment.due_at);
    var late = Boolean(done && due && completedAt && completedAt.slice(0, 10) > due);
    return {
      done: done,
      state: state,
      late: late,
      auto: Boolean(done && !manualDone),
      score: score,
      completedAt: completedAt,
      record: record,
      progress: progressRow || null,
    };
  }

  function summarize(results) {
    var list = results || [];
    var done = list.filter(function(item) { return item && item.done; });
    var scores = done.map(function(item) { return item.score; }).filter(function(value) { return value !== null && Number.isFinite(value); });
    var average = scores.length ? Math.round(scores.reduce(function(a, b) { return a + b; }, 0) / scores.length) : null;
    return {
      total: list.length,
      done: done.length,
      started: list.filter(function(item) { return item && item.state === 'started'; }).length,
      waiting: list.filter(function(item) { return item && !item.done && item.state !== 'started' && item.state !== 'excused'; }).length,
      late: done.filter(function(item) { return item.late; }).length,
      ratio: list.length ? Math.round((done.length / list.length) * 100) : 0,
      scored: scores.length,
      average: average,
      min: scores.length ? Math.min.apply(null, scores) : null,
      max: scores.length ? Math.max.apply(null, scores) : null,
    };
  }

  // İçerik sayfasından gelen bağlantıyı öğretmen panelindeki "Ödev Ver" formu için çözer.
  function readAssignParams(search) {
    var params;
    try {
      params = new URLSearchParams(search || '');
    } catch (error) {
      return null;
    }
    if (params.get('ata') !== '1') return null;
    var href = clean(params.get('icerik'));
    var url = parseUrl(href);
    if (!url || !isSiteHost(url)) return null;
    return {
      href: url.pathname + url.search,
      title: clean(params.get('baslik')).slice(0, 160),
      type: normalizeType(params.get('tur')),
      id: clean(params.get('kimlik')).slice(0, 200),
    };
  }

  var api = {
    normalizeHref: normalizeHref,
    normalizeType: normalizeType,
    hrefIds: hrefIds,
    toRecord: toRecord,
    findRecord: findRecord,
    resolve: resolve,
    summarize: summarize,
    readAssignParams: readAssignParams,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.kemalAssignmentResults = api;
  }
})(typeof window !== 'undefined' ? window : null);
