(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.AquariumParentAccess=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const clean=value=>String(value||'').replace(/\s+/g,' ').trim().slice(0,80);
  function message(access){
    return 'Merhaba,\n'+clean(access.studentName)+' için '+clean(access.className)+' Sınıf Akvaryumu veli erişimi:\n\nVeli kodu: '+access.code+'\nBağlantı: '+access.url+'\n\nBu kod yalnızca ilgili veliye özeldir. Lütfen başkalarıyla paylaşmayın.';
  }
  function copyText(access,format='message'){
    return format==='code'?access.code:format==='url'?access.url:message(access);
  }
  // Anonymous visitor reads never use or renew a teacher session. A request
  // deadline covers both headers and JSON; concurrent callers share one read.
  function createViewReader({config,token,child=false,fetcher=fetch,timeoutMs=15000,setTimer=setTimeout,clearTimer=clearTimeout,online=()=>true,checkpoint=true}){
    let pending=null,useCheckpoint=checkpoint,version=null,lastData=null,generation=0;
    function failure(message,retryable,code){const error=Error(message);error.retryable=retryable;error.code=code;return error;}
    function read(){
      if(pending)return pending;
      if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(token||''))return Promise.reject(failure('Geçersiz izleme bağlantısı. Öğretmeninizden bağlantıyı yeniden isteyin.',false,'invalid-link'));
      if(online()===false)return Promise.reject(failure('İnternet bağlantısı bekleniyor. Bağlantı geldiğinde akvaryum otomatik açılacak.',true,'offline'));
      const controller=new AbortController(),requestId=++generation;let timer;
      function current(){if(controller.signal.aborted||requestId!==generation)throw failure('Bağlantı yeniden kontrol ediliyor.',true,'stale');}
      pending=(async()=>{
        try{
          const request=(async()=>{
            async function send(name,body){return fetcher(config.supabaseUrl+'/rest/v1/rpc/'+name,{
              method:'POST',cache:'no-store',signal:controller.signal,headers:{apikey:config.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify(body)});}
            let response=await send(useCheckpoint?'aquarium_view_checkpoint':(child?'view_aquarium_child':'view_aquarium'),useCheckpoint?{p_token:token,p_child:child,p_version:version}:{p_token:token});
            current();
            // Deploy the SQL first. Older servers fall back once per page;
            // revoked/denied access and server overload must never fall back.
            if(useCheckpoint&&response.status===404){
              const missing=await response.json();current();
              if(missing?.code==='PGRST202'){useCheckpoint=false;version=null;lastData=null;response=await send(child?'view_aquarium_child':'view_aquarium',{p_token:token});}
            }
            if(!response.ok){
              const transient=response.status===408||response.status===425||response.status===429||response.status>=500;
              throw failure(transient?'Akvaryum bağlantısı geçici olarak gecikti. Otomatik olarak yeniden deneniyor.':'Bu izleme bağlantısına erişim doğrulanamadı. Öğretmeninizden bağlantıyı kontrol etmesini isteyin.',transient,'http-'+response.status);
            }
            let data=await response.json();current();
            if(useCheckpoint&&data!==null){
              if(data.unchanged===true&&typeof data.version==='string'&&data.version===version&&lastData)return lastData;
              if(data.unchanged!==false||typeof data.version!=='string'||data.version.length>128||!data.data||!Array.isArray(data.data.students))throw failure('Akvaryum yanıtı tamamlanamadı. Otomatik olarak yeniden deneniyor.',true,'invalid-response');
              version=data.version;data=data.data;
            }
            if(data===null)throw failure('Bu akvaryum izlemeye kapalı veya bağlantı yenilenmiş. Öğretmeninizden bağlantıyı kontrol etmesini isteyin.',false,'closed-link');
            if(!data||!Array.isArray(data.students))throw failure('Akvaryum yanıtı tamamlanamadı. Otomatik olarak yeniden deneniyor.',true,'invalid-response');
            lastData=data;return data;
          })();
          return await Promise.race([request,new Promise((_,reject)=>{timer=setTimer(()=>{
            reject(failure('Akvaryum bağlantısı zaman aşımına uğradı. Otomatik olarak yeniden deneniyor; sayfayı yenilemeniz gerekmiyor.',true,'timeout'));controller.abort();
          },timeoutMs);})]);
        }catch(error){
          if(requestId===generation){generation++;version=null;lastData=null;}
          if(typeof error?.retryable==='boolean')throw error;
          throw failure('Akvaryum bağlantısı kesildi. Otomatik olarak yeniden deneniyor; sayfayı yenilemeniz gerekmiyor.',true,controller.signal.aborted||error?.name==='AbortError'?'aborted':'network');
        }finally{clearTimer(timer);}
      })().finally(()=>{pending=null;});
      return pending;
    }
    return {read,getCheckpoint:()=>useCheckpoint?version:null};
  }
  return {message,copyText,createViewReader};
});
