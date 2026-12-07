(function() {
  'use strict';
  window.KemalAgendaFamily = {mount};
  function mount(adapter) {
    const V = window.KemalFamilyView;
    const button = document.getElementById('familyShareBtn');
    if (!button || !V) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'family-dialog family-workspace';
    dialog.setAttribute('aria-label','Veli karne paylaşımı');
    document.body.append(dialog);
    let context, overview, busy = false, generation = 0;
    const recipientChoices = new Map();
    const esc = V.esc;
    const relation = {mother:'Anne',father:'Baba',guardian:'Vasi'};
    async function rpc(name, args) {
      const now = adapter.context();
      if (!context || now.userId !== context.userId || now.classId !== context.classId || !now.client) throw new Error('Hesap veya sınıf değişti. Pencereyi yeniden açın.');
      const result = await now.client.rpc(name,args);
      if (result.error) throw result.error;
      if (adapter.context().userId !== context.userId || adapter.context().classId !== context.classId) throw new Error('Hesap veya sınıf değişti.');
      return result.data;
    }
    function selectedStudents() { return Array.from(dialog.querySelectorAll('[data-family-student]:checked'), x => x.value); }
    function selectionToolbar(kind, label) {
      return `<div class="family-selection-toolbar"><label class="family-check"><input type="checkbox" data-family-select-all="${kind}">${label}</label><span class="family-muted" role="status" aria-live="polite" data-family-selection-count="${kind}"></span></div>`;
    }
    function syncSelection(kind) {
      if (!['student','exam'].includes(kind)) return;
      const items = Array.from(dialog.querySelectorAll(`[data-family-${kind}]`));
      const count = items.filter(item => item.checked).length;
      const all = dialog.querySelector(`[data-family-select-all="${kind}"]`);
      if (!all) return;
      all.checked = items.length > 0 && count === items.length;
      all.indeterminate = count > 0 && count < items.length;
      all.disabled = busy || !items.length;
      dialog.querySelector(`[data-family-selection-count="${kind}"]`).textContent = `${count} / ${items.length} seçili`;
    }
    function render() {
      const students = context.students;
      const links = overview.links || [], reports = overview.reports || [];
      dialog.innerHTML = `<div class="family-dialog-head"><h2>Veliyle Paylaş · ${esc(context.className)}</h2><button type="button" data-family-close aria-label="Paylaşımı kapat">✕</button></div>
        <div class="family-actions"><strong>Sınıf daveti</strong><span class="family-code">${esc(overview.invite?.code || 'Henüz oluşturulmadı')}</span><button type="button" data-family-invite>${overview.invite ? 'Kodu Yenile' : 'Davet Kodu Oluştur'}</button>${overview.invite ? `<button type="button" data-family-copy>Kopyala</button><button type="button" data-family-toggle>${overview.invite.enabled ? 'Başvuruları Kapat' : 'Başvuruları Aç'}</button>` : ''}</div>
        <section class="family-section"><h3>Veli Eşleştirmeleri</h3><div class="family-list">${links.length ? links.map(l => `<div class="family-row"><div><strong>${esc(l.parent_name || 'Veli')} · ${esc(relation[l.relationship] || 'Veli')}</strong><p>${esc(l.email)}</p><small>Bildirdiği öğrenci: ${esc(l.claim)} · No: ${esc(l.school_no || '—')}</small><p class="family-status">${esc({pending:'Onay bekliyor',active:l.allowed?'Onaylı':'Yeniden doğrulama gerekli',rejected:'Reddedildi',revoked:'Bağlantı kaldırıldı'}[l.status])}</p></div><div class="family-actions">${l.status==='active'&&l.allowed ? `<button type="button" class="family-danger" data-family-remove="${esc(l.id)}">Bağlantıyı Kaldır</button>` : `<label>Öğrenci<select data-family-match="${esc(l.id)}"><option value="">Öğrenci seçin</option>${students.map(s=>`<option value="${esc(s.id)}" ${s.id===l.student_id?'selected':''}>${esc(s.name)} · ${esc(s.schoolNo || '—')}</option>`).join('')}</select></label><button type="button" data-family-approve="${esc(l.id)}" ${l.email_confirmed?'':'disabled'}>Eşleştir ve Onayla</button>${l.status==='pending'?`<button type="button" class="family-danger" data-family-reject="${esc(l.id)}">Reddet</button>`:''}`}</div></div>`).join('') : '<p class="family-empty">Henüz veli başvurusu yok.</p>'}</div></section>
        <section class="family-section"><h3>Karne Paylaşımı</h3><fieldset><legend>Öğrenciler</legend>${selectionToolbar('student','Tüm öğrencileri seç')}<div class="family-checks">${students.map(s=>`<label class="family-check"><input type="checkbox" data-family-student value="${esc(s.id)}" ${context.selectedStudent==='__all__'||context.selectedStudent===s.id?'checked':''}>${esc(s.name)}</label>`).join('')}</div></fieldset>
        <fieldset><legend>Sınavlar ve Kitap Değerlendirmeleri</legend>${selectionToolbar('exam','Tüm değerlendirmeleri seç')}<div class="family-checks">${context.exams.map(e=>`<label class="family-check"><input type="checkbox" data-family-exam value="${esc(e.id)}" ${context.selectedExams.includes(e.id)?'checked':''}>${e.book?'Kitap · ':''}${esc(e.name)} · ${V.date(e.date)}</label>`).join('') || '<p>Henüz değerlendirme yok.</p>'}</div></fieldset>
        <fieldset><legend>Paylaşılacak Veriler</legend><div class="family-checks">${[['counts','Doğru / yanlış / boş ve net',true],['score','Puan',true],['subjects','Ders ayrıntıları',true],['class_average','Anonim sınıf ortalaması',false],['rank','Sınıf sırası',false],['note','Veliye özel not',false]].map(([key,label,on])=>`<label class="family-check"><input type="checkbox" data-family-field="${key}" ${on?'checked':''}>${label}</label>`).join('')}</div></fieldset>
        <label>Veliye özel not<textarea data-family-note maxlength="2000"></textarea></label><h3>Alıcı Veliler</h3><div data-family-recipients></div>
        <label class="family-check"><input type="checkbox" data-family-notify checked>E-posta bildirimini açan velilere haber ver</label>
        <div class="family-callout">Yalnızca seçili öğrencinin bireysel sonuçları paylaşılır. Diğer öğrencilerin kimlikleri, iletişim ve sağlık bilgileri, ajanda iç notları paylaşılmaz. Başarı yüzdesi her karnede yer alır. Sınıf ortalaması ve sırası en az 5 geçerli sonuçta gösterilir.</div>
        <div class="family-actions"><button type="button" class="family-primary" data-family-publish>Seçilen Karneleri Onayla ve Paylaş</button></div></section>
        <section class="family-section"><h3>Paylaşım Geçmişi</h3>${reports.length ? reports.map(r=>`<div class="family-row"><div><strong>${esc(r.student_name)} · ${esc(r.title)}</strong><p>${V.date(r.published_at)} · Sürüm ${r.revision} · ${r.recipients} alıcı</p><span class="family-status">${r.status==='published'?'Paylaşımda':'Geri çekildi'}</span></div>${r.status==='published'?`<button type="button" class="family-danger" data-family-revoke="${esc(r.id)}">Paylaşımı Geri Çek</button>`:''}</div>`).join('') : '<p class="family-empty">Henüz yayımlanan karne yok.</p>'}</section><p class="family-error" role="status" data-family-status></p>`;
      syncSelection('student'); syncSelection('exam'); renderRecipients();
    }
    function renderRecipients() {
      const ids = selectedStudents();
      const links = (overview.links || []).filter(l=>l.status==='active' && l.allowed && ids.includes(l.student_id));
      dialog.querySelector('[data-family-recipients]').innerHTML = links.map(l=>`<label class="family-check family-recipient"><input type="checkbox" data-family-recipient value="${esc(l.id)}" ${recipientChoices.get(l.id)===false?'':'checked'}><span>${esc(context.students.find(s=>s.id===l.student_id)?.name)} · ${esc(l.parent_name || 'Veli')} · ${esc(l.email)} (${esc(relation[l.relationship])})</span></label>`).join('') || '<p class="family-empty">Seçili öğrenciler için onaylı veli yok.</p>';
    }
    async function reload() { overview = await rpc('agenda_family_teacher',{p_class_id:context.classId}); render(); }
    async function openSharing(book) {
      if (busy || dialog.open) return;
      recipientChoices.clear();
      context = adapter.context();
      if (book && context.students.some(student => student.id === book.studentId) &&
        context.exams.some(exam => exam.id === book.examId && exam.book)) {
        context = {...context, selectedStudent:book.studentId, selectedExams:[book.examId]};
      }
      dialog.innerHTML = '<div class="family-dialog-head"><h2>Veli Karne Paylaşımı</h2><button type="button" data-family-close aria-label="Kapat">✕</button></div><p role="status">Bağlantılar yükleniyor…</p>';
      dialog.showModal();
      const id = ++generation;
      try {
        if (!context.client || !context.userId) throw new Error('Önce onaylı öğretmen hesabıyla giriş yapın.');
        overview = await rpc('agenda_family_teacher',{p_class_id:context.classId});
        if (id===generation && dialog.open) render();
      } catch(e) { if(id===generation && dialog.open) dialog.insertAdjacentHTML('beforeend',`<p class="family-error">${esc(V.error(e))}</p>`); }
    }
    button.addEventListener('click', () => void openSharing());
    button.addEventListener('agenda-book-share', event => void openSharing(event.detail));
    dialog.addEventListener('change',e=>{
      if (busy) return;
      const kind = e.target.dataset.familySelectAll;
      if (['student','exam'].includes(kind)) {
        dialog.querySelectorAll(`[data-family-${kind}]`).forEach(item=>{item.checked=e.target.checked;});
        syncSelection(kind);
        if (kind==='student') renderRecipients();
      } else if(e.target.matches('[data-family-student]')) { syncSelection('student'); renderRecipients(); }
      else if(e.target.matches('[data-family-exam]')) syncSelection('exam');
      else if(e.target.matches('[data-family-recipient]')) recipientChoices.set(e.target.value,e.target.checked);
    });
    window.addEventListener('kemal-user-auth-changed',event=>{
      if(context && (event.detail?.user?.id!==context.userId || event.detail?.profile?.role!=='teacher')) {
        generation++;dialog.close();dialog.replaceChildren();overview=null;
      }
    });
    window.setInterval(()=>{
      if(dialog.open && context && (adapter.context().userId!==context.userId || adapter.context().classId!==context.classId)) {
        generation++;dialog.close();dialog.replaceChildren();overview=null;
      }
    },1000);
    dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else generation++;});
    dialog.addEventListener('click',async e=>{
      const target=e.target.closest('button');
      if(!target||busy)return;
      if(target.hasAttribute('data-family-close')) {generation++;dialog.close();return;}
      const notice=dialog.querySelector('[data-family-status]');
      busy=true;dialog.querySelectorAll('button,input,select,textarea').forEach(b=>b.disabled=true);
      try {
        if(target.hasAttribute('data-family-copy')) {
          await navigator.clipboard.writeText(overview.invite.code); notice.textContent='Davet kodu kopyalandı.';
        } else if(target.hasAttribute('data-family-invite')||target.hasAttribute('data-family-toggle')) {
          if(target.hasAttribute('data-family-invite') && overview.invite && !confirm('Eski davet kodu geçersiz olsun mu? Onaylı bağlantılar korunur.'))return;
          if(!await adapter.save())throw new Error('Ajanda buluta kaydedilemedi. Paylaşım yapılmadı.');
          await rpc('agenda_family_invite',{p_class_id:context.classId,p_rotate:target.hasAttribute('data-family-invite')&&!!overview.invite,p_enabled:target.hasAttribute('data-family-toggle')?!overview.invite.enabled:true});await reload();
        } else if(target.dataset.familyApprove) {
          const id=target.dataset.familyApprove, link=overview.links.find(l=>l.id===id);
          const student=dialog.querySelector(`[data-family-match="${id}"]`).value;
          if(!student)throw new Error('Önce eşleştirilecek öğrenciyi seçin.');
          if(!confirm(`${link.email} hesabının ${context.students.find(s=>s.id===student)?.name} öğrencisinin velisine ait olduğunu doğruladınız mı?`))return;
          if(!await adapter.save())throw new Error('Önce bulut kaydını tamamlayın.');
          await rpc('agenda_family_review',{p_link_id:id,p_student_id:student,p_status:'active'});await reload();
        } else if(target.dataset.familyRemove || target.dataset.familyReject) {
          if(!confirm('Veli bağlantısı kapatılsın mı? Karne erişimi duracaktır.'))return;
          await rpc('agenda_family_review',{p_link_id:target.dataset.familyRemove||target.dataset.familyReject,p_student_id:null,p_status:target.dataset.familyRemove?'revoked':'rejected'});await reload();
        } else if(target.dataset.familyRevoke) {
          if(!confirm('Bu karne paylaşımı geri çekilsin mi?'))return;
          await rpc('agenda_family_revoke',{p_report_id:target.dataset.familyRevoke});await reload();
        } else if(target.hasAttribute('data-family-publish')) {
          const students=selectedStudents(),exams=Array.from(dialog.querySelectorAll('[data-family-exam]:checked'),x=>x.value),links=Array.from(dialog.querySelectorAll('[data-family-recipient]:checked'),x=>x.value);
          if(!students.length||!exams.length||!links.length)throw new Error('Öğrenci, sınav ve onaylı alıcı seçin.');
          if(!confirm(`${exams.length} değerlendirmenin bireysel sonuçları, seçtiğiniz ${links.length} veli bağlantısına yayımlansın mı? Önceden paylaşılmış karneler güncellenir.`))return;
          const fields=Object.fromEntries(Array.from(dialog.querySelectorAll('[data-family-field]'),x=>[x.dataset.familyField,x.checked]));
          const note=dialog.querySelector('[data-family-note]').value,notify=dialog.querySelector('[data-family-notify]').checked;
          if(!await adapter.save())throw new Error('Ajanda buluta kaydedilemedi. Paylaşım yapılmadı.');
          const result=await rpc('agenda_family_publish',{p_class_id:context.classId,p_student_ids:students,p_exam_ids:exams,p_link_ids:links,p_fields:fields,p_note:note,p_revision:adapter.context().revision,p_notify:notify});
          await reload();dialog.querySelector('[data-family-status]').textContent=`${result.published} karne yayımlandı. ${result.recipients} veli teslimi oluşturuldu.`;
        }
      } catch(error) { (dialog.querySelector('[data-family-status]')||notice).textContent=V.error(error); }
      finally {
        busy=false;dialog.querySelectorAll('button,input,select,textarea').forEach(b=>b.disabled=false);
        syncSelection('student'); syncSelection('exam');
        dialog.querySelectorAll('[data-family-approve]').forEach(b=>{b.disabled=!overview?.links.find(l=>l.id===b.dataset.familyApprove)?.email_confirmed;});
      }
    });
  }
})();
