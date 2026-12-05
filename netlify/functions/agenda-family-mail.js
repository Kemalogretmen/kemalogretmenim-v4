// Secrets stay in Netlify environment variables, never in the public bundle.
exports.config = {schedule: '*/10 * * * *'};
const headers = key => ({Authorization:`Bearer ${key}`,apikey:key,'Content-Type':'application/json'});
async function deliver({env=process.env,fetcher=fetch}={}) {
  const {SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,RESEND_API_KEY,FAMILY_MAIL_FROM}=env;
  if(!SUPABASE_URL||!SUPABASE_SERVICE_ROLE_KEY||!RESEND_API_KEY||!FAMILY_MAIL_FROM)return {configured:false,sent:0};
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(SUPABASE_URL))throw new Error('Invalid mail backend configuration');
  const base=SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/';
  async function rpc(name,args={}) {
    const response=await fetcher(base+name,{method:'POST',headers:headers(SUPABASE_SERVICE_ROLE_KEY),body:JSON.stringify(args),signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw new Error('Mail queue unavailable');
    return response.status===204?null:response.json();
  }
  const deadline=Date.now()+24000;
  const batch=await rpc('agenda_family_mail_claim');let sent=0;
  for(const item of batch) {
    // Stop before the scheduled-function limit. Unprocessed leases expire and
    // retry later; they are never marked as delivered.
    if(Date.now()>deadline-10000)break;
    let ok=false;
    try {
      const response=await fetcher('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':`agenda-family/${item.id}`},
        body:JSON.stringify({from:FAMILY_MAIL_FROM,to:[item.email],subject:'Yeni öğretmen karneniz hazır',text:'Öğretmeniniz hesabınızla bir karne paylaştı. Görüntülemek için kendi veli hesabınızla giriş yapın: https://kemalogretmenim.com.tr/veli-paneli.html\n\nBildirim tercihlerinizi Veli Paneli > Öğretmen Karneleri bölümünden değiştirebilirsiniz.'}),signal:AbortSignal.timeout(5000)});
      ok=response.ok;if(ok)sent++;
    } catch { /* The durable lease retries with the same idempotency key. */ }
    await rpc('agenda_family_mail_finish',{p_id:item.id,p_lease_id:item.lease_id,p_sent:ok});
    if(batch.length>1)await new Promise(resolve=>setTimeout(resolve,600));
  }
  return {configured:true,sent};
}
exports.deliver=deliver;
exports.handler=async()=>{
  try {const result=await deliver();return {statusCode:200,body:JSON.stringify(result)};}
  catch {return {statusCode:503,body:'Email queue temporarily unavailable'};}
};
