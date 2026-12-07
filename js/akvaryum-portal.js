(function(){
 'use strict';
 const Family=window.AquariumFamily,auth=window.kemalUserAuth,$=id=>document.getElementById(id);
 let identity='',requestId=0,loading=false;
 const message=text=>$('portalMessage').textContent=text;
 const current=()=>auth.getState();
 function apiError(error){return ['PGRST202','42883','42P01'].includes(error?.code)?'Yeni aile ekranı henüz sitede etkinleştirilmemiş. Öğretmeninizin kişisel koduyla balığınızı izleyebilirsiniz.':'Balıklar şu anda alınamadı. Bağlantınızı kontrol edip yeniden deneyin.';}
 async function loadFish(){
  if(loading)return;const state=current();if(state.error||!['parent','student'].includes(state.profile?.role)||state.profile?.active===false)return;
  const ticket=++requestId,userId=state.user.id;loading=true;$('portalRefresh').disabled=true;
  try{
   const {data,error}=await auth.getClient().rpc('my_aquarium_fish');if(error)throw error;
   if(ticket!==requestId||current().user?.id!==userId)return;
   const list=$('portalFishList');list.replaceChildren();
   if(!Array.isArray(data)||!data.length){const empty=document.createElement('p');empty.className='portal-empty';empty.textContent='Henüz bağlı bir deniz dostun yok. Öğretmeninin kişiye özel kodunu aşağıya girerek balığını hesabına bağlayabilirsin.';list.append(empty);}
   for(const row of (Array.isArray(data)?data:[]).slice(0,120)){
    const token=Family.parseCode(row.token);if(!token)continue;
    const link=document.createElement('a');link.className='portal-fish-card';link.href='/ogretmen/akvaryum.html?cocuk='+encodeURIComponent(token);
    const image=document.createElement('img');image.src=Family.image(row.species);image.alt='';image.loading='lazy';const text=document.createElement('div');
    const name=document.createElement('strong');name.textContent=row.name||'Deniz dostum';const cls=document.createElement('small');cls.textContent=row.className||'Sınıf akvaryumu';const action=document.createElement('span');action.textContent='Balığımı gör →';text.append(name,cls,action);link.append(image,text);list.append(link);
   }
  }catch(error){if(ticket===requestId)message(apiError(error));}
  finally{if(ticket===requestId){loading=false;$('portalRefresh').disabled=false;}}
 }
 function render(){
  const state=current(),valid=!!state.user&&!!state.profile&&!state.error&&state.profile.active!==false;
  const role=state.profile?.role,accountKey=valid?state.user.id+':'+role:'';
  $('portalLogin').hidden=valid||!!state.error;$('portalLogout').hidden=!state.user;$('portalRetry').hidden=!state.error;
  $('portalTeacher').hidden=!valid||role!=='teacher'||state.profile.approval_status!=='active';
  $('portalFishSection').hidden=!valid||!['parent','student'].includes(role);
  $('portalIdentity').textContent=state.error?'Oturum korunuyor; bağlantı yeniden deneniyor.':valid?(auth.getDisplayName()||'Hesabım')+' · '+({teacher:'Öğretmen',student:'Öğrenci',parent:'Veli'}[role]||'Hesap'):'Kişisel bağlantınla da devam edebilirsin.';
  $('portalAccountTitle').textContent=valid?'Hoş geldin, deniz dostu.':'Akvaryumuna giriş yap';
  $('portalAccountNote').textContent=valid?(role==='teacher'?'Sınıfını yönetebilir; öğrenci ve veli balık seçimi iznini ayarlardan açabilirsin.':'Bağlı balıklarını burada bulabilirsin. Birden fazla çocuğun varsa her birini kendi koduyla ekleyebilirsin.'):'Kendi hesabınla giriş yap; bağlı balıkların bir sonraki açılışta burada hazır olsun.';
  $('portalCodeSubmit').textContent=valid&&['parent','student'].includes(role)?'Balığımı hesabıma bağla':'Deniz dostuma git';
  if(identity!==accountKey){identity=accountKey;++requestId;loading=false;$('portalFishList').replaceChildren();if(valid&&['parent','student'].includes(role))void loadFish();}
 }
 $('portalCodeForm').addEventListener('submit',async event=>{
  event.preventDefault();const token=Family.parseCode($('portalCode').value,location.origin);if(!token){message('Öğretmeninizin verdiği kişiye özel kodu veya bağlantıyı girin.');return;}
  const state=current();$('portalCodeSubmit').disabled=true;message('');
  try{
   if(state.user&&state.profile&&!state.error&&state.profile.active!==false&&['parent','student'].includes(state.profile.role)){
    const {error}=await auth.getClient().rpc('bind_my_aquarium_fish',{p_token:token});if(error)throw error;
   }
   location.href='/ogretmen/akvaryum.html?cocuk='+encodeURIComponent(token);
  }catch(error){message(error?.code==='42501'?'Bu kod kapatılmış veya hesabınız için kullanılamıyor. Öğretmeninizden kişiye özel kod isteyin.':apiError(error));}
  finally{$('portalCodeSubmit').disabled=false;}
 });
 $('portalRetry').addEventListener('click',async()=>{$('portalRetry').disabled=true;try{await auth.retry();render();}finally{$('portalRetry').disabled=false;}});
 $('portalRefresh').addEventListener('click',()=>{message('');void loadFish();});
 $('portalLogout').addEventListener('click',async()=>{try{await auth.signOut();message('Bu cihazdaki oturum kapatıldı.');render();}catch(_){message('Çıkış tamamlanamadı. Bağlantınızı kontrol edin.');}});
 window.addEventListener('kemal-user-auth-changed',render);
 void auth.ready().then(render);
})();
