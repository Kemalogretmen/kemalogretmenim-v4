(function(root) {
  'use strict';
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const number = value => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('tr-TR', {maximumFractionDigits:2}) : '—';
  const date = value => { const d = new Date(value); return value && Number.isFinite(d.getTime()) ? d.toLocaleDateString('tr-TR') : '—'; };
  function metrics(value) {
    const v = value || {};
    return `<dl class="family-metrics"><div><dt>Başarı</dt><dd>%${number(v.percent)}</dd></div>${['d','y','b','net'].filter(k => typeof v[k] === 'number').map(k => `<div><dt>${{d:'Doğru',y:'Yanlış',b:'Boş',net:'Net'}[k]}</dt><dd>${number(v[k])}</dd></div>`).join('')}${typeof v.score === 'number' ? `<div><dt>Puan</dt><dd>${number(v.score)} / ${number(v.maxScore)}</dd></div>` : ''}</dl>`;
  }
  function report(snapshot) {
    const s = snapshot || {};
    const book = s.exam_type === 'Kitap değerlendirmesi';
    const questions = book && ['d','y','b'].every(key => Number.isSafeInteger(s.total?.[key])) ? s.total.d + s.total.y + s.total.b : null;
    return `<article class="family-report"><header><span class="family-kicker">${book ? 'Öğretmen onaylı kitap değerlendirmesi' : 'Öğretmen onaylı karne'}</span><h2>${esc(s.exam_name)}</h2><p>${esc(s.student_name)} · ${esc(s.class_name)} · ${date(s.exam_date)}${questions !== null ? ` · ${questions} soru` : ''}</p></header>${metrics(s.total)}
      ${typeof s.class_average === 'number' ? `<p>Sınıf ortalaması: <strong>%${number(s.class_average)}</strong></p>` : ''}
      ${typeof s.rank === 'number' ? `<p>Sınıf sırası: <strong>${number(s.rank)} / ${number(s.participant_count)}</strong></p>` : ''}
      ${book ? '' : `<div class="family-subjects">${Object.entries(s.subjects || {}).map(([name, v]) => `<section><h3>${esc(name)}</h3><div class="family-progress" role="img" aria-label="Başarı yüzde ${esc(number(v.percent))}"><i style="width:${typeof v.percent === 'number' ? Math.max(0,Math.min(100,v.percent)) : 0}%"></i></div>${metrics(v)}</section>`).join('')}</div>`}
      ${s.note ? `<section class="family-note"><h3>Öğretmenin notu</h3><p>${esc(s.note)}</p></section>` : ''}<footer>Paylaşım: ${date(s.published_at)} · Sürüm ${number(s.revision)}</footer></article>`;
  }
  function error(error) {
    if (/PGRST202|42883/.test(String(error?.code)) || /function.*does not exist|schema cache/i.test(String(error?.message))) return 'Veli karne paylaşımı henüz kurulmamış. supabase-ajanda-veli-karne-20261206.sql güncellemesi gerekli.';
    return error?.message || 'İşlem tamamlanamadı. Yeniden deneyin.';
  }
  root.KemalFamilyView = {esc,number,date,report,error};
  if (typeof module === 'object' && module.exports) module.exports = root.KemalFamilyView;
})(typeof window === 'undefined' ? globalThis : window);
