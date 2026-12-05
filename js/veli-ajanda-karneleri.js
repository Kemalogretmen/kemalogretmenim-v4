(function() {
  'use strict';
  const V=window.KemalFamilyView, $=id=>document.getElementById(id);
  let client, owner='', data={links:[],reports:[],email_enabled:false},page=0,loading=false,request=0,activeReportId='';
  const dialog=document.createElement('dialog');
  dialog.className='family-dialog family-workspace';dialog.setAttribute('aria-label','Öğretmen onaylı karne');
  document.body.append(dialog);
  function clear() {request++;activeReportId='';data={links:[],reports:[],email_enabled:false};dialog.close();dialog.replaceChildren();render();}
  async function rpc(name,args) {
    const auth=await window.kemalUserAuth.ready();
    if(!owner || auth.user?.id!==owner || auth.profile?.role!=='parent') {clear();throw new Error('Veli hesabıyla yeniden giriş yapın.');}
    const result=await client.rpc(name,args);
    if(result.error)throw result.error;
    return result.data;
  }
  function render() {
    const esc=V.esc,filter=$('familyChildFilter');
    const selected=filter.value;
    filter.innerHTML='<option value="">Tüm çocuklarım</option>'+data.links.filter(l=>l.allowed).map(l=>`<option value="${esc(l.id)}">${esc(l.student_name || l.claim)}</option>`).join('');
    if(Array.from(filter.options).some(x=>x.value===selected))filter.value=selected;
    const search=$('familyReportSearch').value.toLocaleLowerCase('tr-TR');
    const rows=data.reports.filter(r=>(!filter.value||r.link_id===filter.value)&&String(r.title).toLocaleLowerCase('tr-TR').includes(search));
    const pages=Math.max(1,Math.ceil(rows.length/10));page=Math.min(page,pages-1);
    $('familyParentReports').innerHTML=rows.slice(page*10,page*10+10).map(r=>`<div class="family-row ${r.unread?'is-unread':'is-read'}"><div><strong>${esc(r.title)}</strong><p>${esc(r.student_name)} · ${V.date(r.exam_date)}</p><small>${r.unread?'Yeni karne':'Okundu'} · Paylaşım: ${V.date(r.published_at)}</small></div><button type="button" data-family-open="${esc(r.id)}">Karneyi Aç</button></div>`).join('')||'<p class="family-empty">Bu seçim için öğretmenin paylaştığı karne yok.</p>';
    $('familyPageLabel').textContent=`${page+1} / ${pages} · ${rows.length} karne`;
    $('familyPrevious').disabled=page===0;$('familyNext').disabled=page>=pages-1;
    $('familyEmailPreference').checked=data.email_enabled;
    const unread=data.reports.filter(r=>r.unread).length;
    document.querySelectorAll('.family-badge').forEach(b=>{b.hidden=!unread;b.textContent=String(unread);});
    $('familyChildLinks').innerHTML=data.links.map(l=>`<div class="family-row"><div><strong>${esc(l.student_name||l.claim)}</strong><p>${esc({pending:'Öğretmen onayı bekleniyor',active:l.allowed?'Öğretmen tarafından doğrulandı':'Hesap veya sınıf yeniden doğrulanmalı',rejected:'Başvuru reddedildi',revoked:'Bağlantı kaldırıldı'}[l.status])}</p></div><div class="family-actions">${l.allowed?`<button type="button" data-family-child="${esc(l.id)}">Karneleri Gör</button>`:''}${['pending','active'].includes(l.status)?`<button type="button" class="family-danger" data-family-leave="${esc(l.id)}">Bağlantıyı Kaldır</button>`:''}</div></div>`).join('');
  }
  async function load() {
    if(!client||loading)return;
    loading=true;const id=++request;
    try {const next=await rpc('agenda_family_parent');if(id!==request)return;data=next;render();$('familyParentStatus').textContent='';}
    catch(e){if(id===request){data={links:[],reports:[],email_enabled:false};dialog.close();dialog.replaceChildren();render();$('familyParentStatus').textContent=V.error(e);}}
    finally{loading=false;}
  }
  function showFamily() { document.querySelector('.parent-tab[data-tab="family"]').click(); }
  async function init() {
    if(!$('familyParentWorkspace')||!V)return;
    const auth=await window.kemalUserAuth.ready();
    if(!auth.user||auth.profile?.role!=='parent')return;
    owner=auth.user.id;client=window.kemalUserAuth.getClient();
    $('familyParentRefresh').addEventListener('click',load);
    $('parentRefreshBtn').addEventListener('click',load);
    $('familyReportSearch').addEventListener('input',()=>{page=0;render();});
    $('familyChildFilter').addEventListener('change',()=>{page=0;render();});
    $('familyPrevious').addEventListener('click',()=>{page--;render();});
    $('familyNext').addEventListener('click',()=>{page++;render();});
    $('familyEmailPreference').addEventListener('change',async e=>{
      const input=e.target;input.disabled=true;
      try {await rpc('agenda_family_preference',{p_email_enabled:input.checked});data.email_enabled=input.checked;$('familyParentStatus').textContent=input.checked?'E-posta tercihi kaydedildi. Gönderim hizmeti etkinse yeni paylaşımlar için bildirim alırsınız.':'E-posta bildirimleri kapalı.';}
      catch(e){input.checked=data.email_enabled;$('familyParentStatus').textContent=V.error(e);}finally{input.disabled=false;}
    });
    $('familyJoinForm').addEventListener('submit',async e=>{
      e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;
      try {await rpc('agenda_family_request',{p_code:$('familyJoinCode').value,p_child_name:$('familyJoinName').value,p_school_no:$('familyJoinNumber').value,p_relationship:$('familyJoinRelation').value});e.target.reset();$('familyJoinStatus').textContent='Başvurunuz öğretmene iletildi. Eşleştirme onayından sonra paylaşılan karneleri görebilirsiniz.';await load();}
      catch(e){$('familyJoinStatus').textContent=V.error(e);}finally{button.disabled=false;}
    });
    document.addEventListener('click',async e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.tab==='family')void load();
      if(b.dataset.familyChild){$('familyChildFilter').value=b.dataset.familyChild;page=0;showFamily();render();}
      if(b.hasAttribute('data-family-close')){request++;activeReportId='';dialog.close();dialog.replaceChildren();}
      if(b.dataset.familyLeave){
        if(!confirm('Bu öğrenci bağlantısı kaldırılsın mı? Karne erişimi duracaktır.'))return;
        b.disabled=true;try{await rpc('agenda_family_leave',{p_link_id:b.dataset.familyLeave});await load();}catch(e){$('familyJoinStatus').textContent=V.error(e);}finally{b.disabled=false;}
      }
      if(b.dataset.familyOpen){
        const id=++request;activeReportId=b.dataset.familyOpen;b.disabled=true;
        dialog.innerHTML='<div class="family-dialog-head"><h2>Karne</h2><button type="button" data-family-close aria-label="Karneyi kapat">✕</button></div><p role="status">Yükleniyor…</p>';dialog.showModal();
        try {const snapshot=await rpc('agenda_family_read',{p_report_id:b.dataset.familyOpen});if(id!==request||!dialog.open)return;
          dialog.innerHTML=`<div class="family-dialog-head"><h2>Bireysel Karne</h2><button type="button" data-family-close aria-label="Karneyi kapat">✕</button></div>${V.report(snapshot)}`;
          const row=data.reports.find(r=>r.id===b.dataset.familyOpen);if(row)row.unread=false;render();
        }catch(e){if(id===request&&dialog.open)dialog.insertAdjacentHTML('beforeend',`<p class="family-error">${V.esc(V.error(e))}</p>`);}finally{b.disabled=false;}
      }
    });
    dialog.addEventListener('cancel',()=>{request++;activeReportId='';dialog.replaceChildren();});
    client.auth.onAuthStateChange((event,session)=>{if(owner&&session?.user?.id!==owner){owner='';clear();}});
    // A visible, open report is re-authorized periodically. No offline report cache.
    window.setInterval(async()=>{
      if(document.hidden)return;
      if(!dialog.open || !activeReportId){void load();return;}
      const id=request;
      try {await rpc('agenda_family_read',{p_report_id:activeReportId});}
      catch(e){if(id===request){activeReportId='';dialog.close();dialog.replaceChildren();$('familyParentStatus').textContent=V.error(e);void load();}}
    },60000);
    document.addEventListener('visibilitychange',()=>{if(document.hidden){request++;activeReportId='';dialog.close();dialog.replaceChildren();}else void load();});
    await load();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else void init();
})();
