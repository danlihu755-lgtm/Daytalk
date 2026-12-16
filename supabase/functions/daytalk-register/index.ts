// Only provision password accounts in a reserved, non-deliverable namespace.
// A real email address is never accepted or marked as verified by this endpoint.
const origins = new Set(['https://daytalk-7days-hu.slopedhaven64.chatgpt.site','https://daytalk.danlihu755.workers.dev'])
const clientKey = 'sb_publishable_gAMIcOvhP_DbyKpMHz7COQ__6AwYbMH'
const serverKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const base = Deno.env.get('SUPABASE_URL')!
const post = (path:string, data:unknown) => fetch(base+path, {
  method:'POST', headers:{'content-type':'application/json',apikey:serverKey,Authorization:'Bearer '+serverKey},
  body:JSON.stringify(data)
})
Deno.serve(async request => {
  const origin=request.headers.get('origin')||''
  const headers:Record<string,string>={'cache-control':'no-store',vary:'Origin','access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type,apikey,authorization'}
  if(origins.has(origin)) headers['access-control-allow-origin']=origin
  const send=(status:number,code:string)=>Response.json({code},{status,headers})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(request.method!=='POST'||request.headers.get('apikey')!==clientKey)return send(403,'forbidden')
  if(Number(request.headers.get('content-length')||0)>1500)return send(413,'invalid')
  try{
    const {username,password}=await request.json()
    if(typeof username!=='string'||!/^[a-z0-9_]{4,24}$/.test(username)||
       typeof password!=='string'||password.trim().length<8||new TextEncoder().encode(password).length>72)
       return send(400,'invalid')
    const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unavailable'
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(serverKey+ip))
    const gate=await post('/rest/v1/rpc/daytalk_admit',{k:btoa(String.fromCharCode(...new Uint8Array(hash)))})
    if(!gate.ok)return send(503,'busy')
    if(await gate.json()!==true)return send(429,'slow')
    const response=await post('/auth/v1/admin/users',{email:username+'@accounts.daytalk.invalid',password,email_confirm:true})
    if(response.ok){await response.body?.cancel();return send(201,'registered')}
    const err=await response.json()
    if(['email_exists','user_already_exists'].includes(err.error_code)||response.status===409)return send(409,'taken')
    return send(400,err.error_code==='weak_password'?'weak':'invalid')
  }catch{return send(503,'busy')}
})
