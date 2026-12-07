/* Only appearance edits to the pupil authorized by a private child code. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./akvaryum-core.js'),require('./akvaryum-cosmetics.js'));
 else root.AquariumFamily=factory(root.AquariumCore,root.AquariumCosmetics);
})(typeof window==='object'?window:this,function(C,Cos){
 'use strict';
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function parseCode(value,origin='https://kemalogretmenim.com.tr'){
  let text=String(value||'').trim();
  if(text.includes('://'))try{const url=new URL(text),host=new URL(origin);if(url.protocol!==host.protocol||url.hostname.replace(/^www\./,'')!==host.hostname.replace(/^www\./,'')||url.port!==host.port||url.username||url.password)return null;text=url.searchParams.get('cocuk')||'';}catch(_){return null;}
  return uuid.test(text)?text.toLowerCase():null;
 }
 const image=id=>{const file=C.species(id).file;return '/assets/akvaryum/canlilar/'+(file.endsWith('.svg')?file:'web-v1/'+file.replace(/\.png$/,'.webp'));};
 function choices(info){return C.SPECIES.map(kind=>({...kind,locked:!!kind.unlockAt&&!info?.characterUnlocked}));}
 function draft(info,id=info?.current?.species){return {species:C.species(id).id,cosmetics:Cos.normalize(info?.current?.cosmetics,id)};}
 function payload(token,info,value){
  if(!uuid.test(token||'')||info?.allowed!==true||!C.SPECIES.some(s=>s.id===value.species)||choices(info).find(s=>s.id===value.species)?.locked)throw Error('Bu balık seçimi şu an kullanılamıyor.');
  return {p_token:token,p_species:value.species,p_cosmetics:Cos.normalize(value.cosmetics,value.species),p_expected:info.current};
 }
 async function request(name,args,{fetcher=fetch,config=window.kemalSiteStore.getConfig()}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetcher(config.supabaseUrl+'/rest/v1/rpc/'+name,{method:'POST',cache:'no-store',signal:controller.signal,headers:{apikey:config.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify(args)});
   let data;try{data=await response.json();}catch(_){throw Error('Görünüm kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.');}
   if(!response.ok){const e=Error(data?.code==='PT409'?'Balığınız başka bir ekranda değişmiş. Pencereyi kapatıp güncel görünümle yeniden açın.':response.status===403?'Öğretmeniniz bu değişikliğe izin vermiyor veya bağlantı kapatılmış.':'Görünüm kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.');e.code=data?.code;throw e;}
   if(!data||!Array.isArray(data.students))throw Error('Bu kişisel bağlantı artık kullanılamıyor.');return data;
  }finally{clearTimeout(timer);}
 }
 function openEditor({document:doc=document,token,snapshot,onSaved=()=>{},requester=request}){
  const info=snapshot?.selfEdit,own=snapshot?.students?.find(s=>s.id==='my-child');
  if(!own||!info?.allowed)throw Error('Öğretmeniniz kişisel balık seçimini henüz açmadı.');
  doc.querySelector('.family-editor')?.remove();
  const returnFocus=doc.activeElement,dialog=doc.createElement('dialog');dialog.className='family-editor';dialog.setAttribute('aria-labelledby','familyEditorTitle');
  let value=draft(info),busy=false;const painter=Cos.createPainter?.(doc);
  dialog.innerHTML='<form class="family-editor-form"><header><div><p class="family-eyebrow">SANA ÖZEL BİR DENİZ DOSTU</p><h2 id="familyEditorTitle">Balığımı tasarla</h2></div><button type="button" class="family-close" aria-label="Pencereyi kapat">×</button></header><div class="family-editor-body"><aside class="family-preview"><div class="family-preview-art"><img class="family-preview-fish" alt=""><img class="family-preview-accessory" alt="" hidden></div><strong class="family-preview-name"></strong><p>Yalnızca kendi balığının görünümü değişir. Puanların ve geçmişin korunur.</p></aside><div><fieldset class="family-species"><legend>Deniz dostunu seç</legend>'+choices(info).map(s=>'<label class="family-species-card'+(s.locked?' is-locked':'')+'"><input type="radio" name="familySpecies" value="'+s.id+'" '+(s.id===value.species?'checked':'')+' '+(s.locked?'disabled':'')+'><img src="'+image(s.id)+'" alt="" loading="lazy"><span>'+esc(s.name)+'</span>'+(s.locked?'<small>100 puanla açılır</small>':'')+'</label>').join('')+'</fieldset><fieldset class="family-styles" '+(!info.styleEnabled?'disabled':'')+'><legend>Küçük bir aksesuar</legend><select name="familyAccessory" aria-label="Aksesuar">'+Cos.ACCESSORIES.map(a=>'<option value="'+a.id+'" '+(!Cos.available(a.id,info.collectionUnlocked)?'disabled':'')+'>'+esc(a.name)+(!Cos.available(a.id,info.collectionUnlocked)?' · Sınıf hedefiyle açılır':'')+'</option>').join('')+'</select><label>Renk dokunuşu<select name="familyPalette">'+Cos.PALETTES.map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join('')+'</select></label><p class="family-style-note"></p></fieldset></div></div><footer><p class="family-editor-message" role="status"></p><div><button type="button" class="family-cancel">Vazgeç</button><button type="submit" class="family-save">Görünümü kaydet</button></div></footer></form>';
  const q=s=>dialog.querySelector(s),form=q('form');
  function preview(){
   q('.family-preview-fish').src=image(value.species);q('.family-preview-fish').alt=C.species(value.species).name;q('.family-preview-name').textContent=own.name||'Deniz dostum';
   const eligible=!!Cos.PROFILES[value.species]&&info.styleEnabled;
   q('.family-styles').disabled=!eligible;
   for(const [name,choice] of [['familyAccessory',value.cosmetics.accessory],['familyPalette',value.cosmetics.palette]])for(const option of q('[name="'+name+'"]').options)option.selected=option.value===choice;
   q('.family-style-note').textContent=!info.styleEnabled?'Öğretmeniniz aksesuar ve renk dokunuşlarını henüz açmadı.':!eligible?'Bu deniz dostunun özgün görünümü korunuyor. Aksesuarlar ölçülendirilmiş balık türleri için hazır.':'Doğal görünümü koruyan hafif renkler ve küçük aksesuarlar.';
   const accessory=q('.family-preview-accessory'),profile=Cos.placement(value.species,value.cosmetics.accessory);
   accessory.hidden=!eligible||value.cosmetics.accessory==='none';
   if(!accessory.hidden){accessory.src=Cos.accessoryURL(value.cosmetics.accessory);accessory.style.cssText='left:'+(profile.x*100)+'%;top:'+(profile.y*100)+'%;width:'+(profile.width*100)+'%;transform:translate(-50%,-77%) rotate('+profile.tilt+'deg)';}
   if(painter&&eligible){const source=image(value.species),kind=value.species,palette=value.cosmetics.palette;q('.family-preview-fish').src=painter.source(source,kind,palette,()=>{if(dialog.isConnected&&value.species===kind&&value.cosmetics.palette===palette)q('.family-preview-fish').src=painter.source(source,kind,palette);});}
  }
  function close(){if(busy)return;if(typeof dialog.close==='function')dialog.close();dialog.remove();returnFocus?.focus?.();}
  q('.family-close').addEventListener('click',close);q('.family-cancel').addEventListener('click',close);
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});dialog.addEventListener('close',()=>{if(!busy)dialog.remove();});
  form.addEventListener('change',event=>{
   const name=event.target.name;
   if(name==='familySpecies'){value.species=event.target.value;value.cosmetics=Cos.normalize(value.cosmetics,value.species);}
   if(name==='familyAccessory'&&info.styleEnabled&&Cos.available(event.target.value,info.collectionUnlocked))value.cosmetics.accessory=event.target.value;
   if(name==='familyPalette'&&info.styleEnabled)value.cosmetics.palette=event.target.value;
   preview();
  });
  form.addEventListener('submit',async event=>{
   event.preventDefault();if(busy)return;busy=true;q('.family-save').disabled=true;q('.family-editor-message').textContent='Görünüm kaydediliyor…';
   try{const data=await requester('change_my_aquarium_fish',payload(token,info,value));onSaved(data);busy=false;close();}
   catch(error){q('.family-editor-message').textContent=error.name==='AbortError'?'Bağlantı gecikti. Güncel görünümü kontrol edip yeniden deneyin.':error.message;}
   finally{busy=false;q('.family-save').disabled=false;}
  });
  doc.body.append(dialog);preview();if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
  return dialog;
 }
 return {parseCode,image,choices,draft,payload,request,openEditor};
});
