const sessionKey='daytalk.session.v2';
const getLocal=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
function persist(k,obj){try{if(obj===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(obj));return true}catch{return false}}
let session=getLocal(sessionKey),active=false,refreshing;
const form=document.querySelector('#credentials'), alertText=document.querySelector('#authNote'), submitButton=document.querySelector('#enter');
const modes=document.querySelectorAll('[data-mode]');
let register=false;
const readable=id=>id?.endsWith('@accounts.daytalk.invalid')?id.split('@')[0]:id;
function showMode(signUp){
 register=signUp;
 modes.forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.mode==='register')===register)));
 form.elements.password.autocomplete=register?'new-password':'current-password';
 form.elements.username.placeholder=register?'4–24 位英文字母、数字或下划线':'输入用户名';
 form.elements.password.placeholder=register?'至少 8 位，请妥善保存':'输入密码';
 document.querySelector('#signupHelp').hidden=!register;
 submitButton.textContent=register?'注册并开始练习':'登录并继续学习';
 alertText.textContent='';
}
modes.forEach(b=>b.onclick=()=>showMode(b.dataset.mode==='register'));
function busy(on){for(const item of [...modes,...form.elements])item.disabled=on;form.ariaBusy=String(on)}
async function request(path,data,token,closing=false){
 const headers={apikey:publicKey,'Content-Type':'application/json'};
 if(token)headers.Authorization='Bearer '+token;
 const resp=await fetch(API+path,{method:data===undefined?'GET':'POST',headers,
  body:data===undefined?undefined:JSON.stringify(data),cache:'no-store',referrerPolicy:'no-referrer',
  signal:AbortSignal.timeout(18000),keepalive:closing&&JSON.stringify(data||{}).length<19000});
 const res=await resp.json().catch(()=>null);
 if(!resp.ok)throw Object.assign(new Error('request failed'),{status:resp.status,code:res?.error_code||res?.code});
 return res;
}
function remember(data){
 if(!data?.access_token||!data?.user?.id)throw Error('invalid session');
 session={access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at||Math.floor(Date.now()/1000)+data.expires_in,id:data.user.id,username:readable(data.user.email)};
 persist(sessionKey,session);
}
function clearSession(){if(getLocal(sessionKey)?.id===session?.id)persist(sessionKey,null);session=null}
async function renew(force=false){
 const id=session?.id;
 if(!id)throw {status:401};
 if(!force&&session.expires_at>Date.now()/1000+90)return;
 if(!refreshing){
  const run=async()=>{
   const other=getLocal(sessionKey);
   if(other&&other.id!==id)throw {status:401};
   if(other?.id===id&&other?.access_token!==session?.access_token&&other.expires_at>Date.now()/1000+60){session=other;return}
   const s=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token});
   if(s?.user?.id!==id||session?.id!==id)throw {status:401};
   remember(s);
  };
  refreshing=(navigator.locks?navigator.locks.request('daytalk.renew',run):run()).catch(e=>{
   if([400,401,403].includes(e.status)){clearSession();if(active)location.reload();throw {status:401}}
   throw e;
  }).finally(()=>{refreshing=null});
 }
 await refreshing;
}
async function api(path,body,closing=false){
 await renew();
 try{return await request(path,body,session.access_token,closing)}
 catch(e){if(e.status!==401)throw e;await renew(true);return request(path,body,session.access_token,closing)}
}
async function readState(){
 const id=session.id;
 const rows=await api('/rest/v1/daytalk_sync?select=revision,payload&user_id=eq.'+encodeURIComponent(id));
 if(!Array.isArray(rows))throw Error('invalid state');
 return {version:rows[0]?.revision||0,data:normalize(rows[0]?.payload)};
}
function failure(e){
 if(e.status===429)return '尝试次数较多，请稍后再试。';
 if(e.code==='taken'||e.status===409)return '这个用户名已被注册。请换一个名字，或直接登录。';
 if(e.code==='weak'||e.code==='invalid')return '请检查用户名和密码，或换一个更强的密码。';
 if(e.code==='invalid_credentials')return '用户名或密码不正确，请再试一次。';
 if(e.status===401)return '登录已过期，请重新登录。';
 return '暂时连不上学习账户。请检查网络后重试，已有记录会保留。';
}
form.onsubmit=async e=>{
 e.preventDefault();
 const username=form.elements.username.value.trim().toLowerCase(),password=form.elements.password.value;
 if(!/^[a-z0-9_]{4,24}$/.test(username)){alertText.textContent='用户名请用 4–24 位英文字母、数字或下划线。';return}
 if(register&&(password.trim().length<8||new TextEncoder().encode(password).length>72)){alertText.textContent='密码至少 8 位，最多 72 字节。';return}
 busy(true);alertText.textContent=register?'正在创建学习账户…':'正在登录…';
 try{
  if(register){
   await request('/functions/v1/daytalk-register',{username,password});
   showMode(false);alertText.textContent='账户已创建，正在登录…';
  }
  remember(await request('/auth/v1/token?grant_type=password',{email:username+'@accounts.daytalk.invalid',password}));
  form.reset();
  await boot();
 }catch(e){alertText.textContent=failure(e);busy(false)}
};
function cloudStore(remote){
 const id=session.id,key='daytalk.cache.'+id;
 const cache=getLocal(key);
 let base=remote.data,version=remote.version,working=base;
 if(cache?.pending&&cache.base&&cache.data)working=mergeChanges(normalize(cache.base),normalize(cache.data),base);
 let timer,inflight,dirty=!equal(working,base),display='已同步到云端',local=true,refreshUI;
 const status=s=>{
  display=s;
  const label=document.querySelector('#syncLabel');if(label)label.textContent=s;
  const profile=document.querySelector('.avatar');if(profile)profile.title=session?.username+' · '+s;
 };
 function cacheNow(){local=persist(key,{data:working,base,pending:dirty})}
 function schedule(delay){
  if(!timer)timer=setTimeout(()=>{timer=null;flush()},delay);
 }
 function changed(state,fast=false){
  // Keep an independent snapshot while the audio position continues to change.
  if(!equal(state,working)){
   working=structuredClone(state);dirty=true;cacheNow();
   status(local?'正在同步…':'本机存储不可用，正在同步…');
  }
  if(dirty){
   if(fast){clearTimeout(timer);timer=null}
   schedule(fast?320:6000);
  }
 }
 async function send(closing){
  for(let retries=0;dirty&&retries<4;retries++){
   const sent=working;
   const revision=await api('/rest/v1/rpc/daytalk_save',{expected_revision:version,next_state:sent,...details(sent,base)},closing);
   if(revision===-1){
    const latest=await readState();
    working=mergeChanges(base,working,latest.data);version=latest.version;base=latest.data;
    cacheNow();refreshUI?.(working);continue;
   }
   if(!Number.isInteger(revision)||revision<=0)throw Error('invalid response');
   base=sent;version=revision;dirty=!equal(working,sent);cacheNow();
   if(!dirty){status('已同步到云端');return true}
   if(!closing){schedule(1200);return false}
  }
  if(dirty)throw Error('sync conflict');
  return true;
 }
 async function flush(closing=false){
  clearTimeout(timer);timer=null;
  if(inflight){await inflight;if(!dirty)return true}
  if(!dirty)return true;
  if(inflight)return inflight;
  inflight=send(closing).catch(()=>{
    status(local?'待同步 · 已保存在本机':'同步失败，请保持页面开启');
    schedule(15000);return false;
  }).finally(()=>{inflight=null});
  return inflight;
 }
 async function pull(){
  if(document.hidden||!session||session.id!==id)return;
  if(dirty||inflight){await flush();return}
  try{
   const latest=await readState();
   if(dirty||inflight)return;
   if(latest.version>version){
    version=latest.version;base=working=latest.data;cacheNow();refreshUI?.(working);
   }
   status('已同步到云端');
  }catch{status('暂时离线 · 稍后重试')}
 }
 const previous=getLocal('daytalk.en.v1');
 const canImport=Array.isArray(previous?.progress)&&!getLocal('daytalk.imported')&&(
  previous.day||previous.dates?.length||previous.mistakes?.length||previous.words?.length||previous.stars?.length||previous.chats?.length||
  previous.progress.some(p=>p?.pos||p?.started||p?.done||p?.spoken?.length||p?.heard||p?.tab&&p.tab!=='quiz')||
  (previous.hour&&previous.hour!=='20:30')||(previous.speed&&previous.speed!==1));
 const cloud={start:structuredClone(working),changed,flush,pull,username:session.username,
  get display(){return display},get canImport(){return canImport&&!getLocal('daytalk.imported')},
  async import(){
   if(!cloud.canImport)return false;
   const old=normalize(previous);
   const merged=version?mergeChanges(normalize(),old,working):old;
   if(version){merged.start=working.start<old.start?working.start:old.start}
   changed(merged,true);refreshUI?.(merged);
   if(!await flush(true))return false;
   persist('daytalk.imported',true);return true;
  },
  async logout(){
    await flush(true);
    if(dirty&&!confirm('还有记录未上传。退出后需要在本机使用同一账户登录才能继续同步。确定退出？'))return;
    document.querySelector('#app').hidden=true;document.querySelector('#dialog').close();const token=session?.access_token;clearSession();clearTimeout(timer);
    if(!dirty)persist(key,null);
    if(token)await Promise.race([request('/auth/v1/logout?scope=local',{},token).catch(()=>{}),new Promise(r=>setTimeout(r,1700))]);
    history.replaceState(null,'',location.pathname);location.reload();
  },
  attach(fn){
    refreshUI=fn;
    if(!version||dirty){dirty=true;cacheNow();status('正在同步…');schedule(50)}
    addEventListener('online',pull);
    addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
    addEventListener('pagehide',()=>flush(true));
    addEventListener('storage',e=>{if(e.key===sessionKey&&getLocal(sessionKey)?.id!==id)location.reload()});
    document.addEventListener('visibilitychange',()=>document.hidden?flush(true):pull());
  }
 };
 return cloud;
}
async function boot(){
 if(!session?.id)return;
 busy(true);alertText.textContent='正在读取学习记录…';
 try{
  const remote=await readState();
  if(active)return;
  const cloud=cloudStore(remote);
  document.querySelector('#welcome').hidden=true;
  document.querySelector('#app').hidden=false;
  active=true;
  launch(cloud);
 }catch(err){
   if(active)throw err;
   busy(false);alertText.textContent=failure(err);
   if(session?.id)document.querySelector('#retryLogin').hidden=false;
 }
}
document.querySelector('#retryLogin').onclick=()=>boot();
showMode(false);boot();
