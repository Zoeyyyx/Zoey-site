import {snapshot} from './articles.js';
import {approvedSource,discard,loadImage,storeImage} from './assets.js';
import {render} from './render.js';

const headers={
  'X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer',
  'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
};
const missing=()=>new Response('404',{status:404,headers});
const bytes=s=>new TextEncoder().encode(s);
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const digest=s=>crypto.subtle.digest('SHA-256',bytes(s)).then(hex);
async function token(key,nonce) {
  const k=await crypto.subtle.importKey('raw',bytes(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',k,bytes('article:'+nonce)));
}
async function rpc(env,auth,op,args) {
  const res=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/article_share_api',{
    method:'POST',redirect:'manual',headers:{apikey:env.ANON_KEY,...(auth?{Authorization:auth}:{}),'Content-Type':'application/json'},
    body:JSON.stringify({op,args,credential:env.RPC_SECRET})
  });
  if(!res.ok){
    const err=await res.json().catch(()=>({}));
    const reason=err.message==='denied'?'denied':err.message==='stale'?'stale':
      ['PGRST202','PGRST301','42501','P0002','42P01','42703','P0001'].includes(err.code)?err.code:String(res.status);
    throw Error('rpc-'+op+'-'+reason);
  }
  return res.json().catch(()=>{throw Error('rpc-'+op+'-json')});
}
async function manage(req,env,ctx) {
  const cors={...headers,'Access-Control-Allow-Origin':env.ADMIN_ORIGIN,'Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'POST','Vary':'Origin'};
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  const auth=req.headers.get('authorization');
  if(req.method!=='POST'||!auth?.startsWith('Bearer '))return missing();
  const reply=(data,status=200)=>Response.json(data,{status,headers:cors});
  try {
    const multipart=req.headers.get('content-type')?.startsWith('multipart/form-data;');
    if(Number(req.headers.get('content-length'))>11*1024*1024)return reply({error:'文件过大'},413);
    const form=multipart?await req.formData():null;
    const {id,action,upload,index}=form?JSON.parse(form.get('metadata')):await req.json();
    if(!/^[a-f0-9-]{36}$/.test(id))return missing();
    if(form&&(!upload||!Number.isInteger(index)||!['copy','update','rotate'].includes(action)))return missing();
    if(!['copy','preview','update','rotate','revoke'].includes(action)) return missing();
    const query=(op,args)=>rpc(env,auth,op,{...args,id});
    const record=await query('get');
    if(!record?.version)return reply({error:'未取得文章版本'},409);
    const guard={revision:record.revision,version:record.version};
    const clean=keys=>{if(keys.length)ctx.waitUntil(discard(env,auth,keys).catch(()=>{}))};
    if(action==='revoke'){
      clean(await query('revoke',guard));
      return reply({revoked:true});
    }
    if(['preview','update'].includes(action)&&!record.active)return reply({error:'请先生成分享链接'},409);
    const reuse=record.active&&action!=='rotate';
    if(upload && reuse && action!=='update')return reply({error:'已有新分享，请重新复制'},409);
    const nonce=reuse?record.nonce:hex(crypto.getRandomValues(new Uint8Array(32)));
    const raw=await token(env.TOKEN_KEY,nonce);
    const hash=await digest(raw);
    if(reuse&&hash!==record.digest)return reply({error:'恢复密钥已变更，请重新生成'},409);
    if(!reuse||action==='update') {
      const data=snapshot(record,env);
      const batch=upload?.batch||crypto.randomUUID();
      if(!/^[0-9a-f-]{36}$/.test(batch))return missing();
      const assets=data.images.map((_,i)=>id+'/'+batch+'/'+i+'.jpg');
      // Bind this upload to one saved version, operation and previous revision.
      const proof=await token(env.TOKEN_KEY,JSON.stringify([id,action,guard,batch]));
      if(assets.length&&!upload){
        const images=data.images.map(src=>approvedSource(env,src));
        return reply({protocol:2,upload:{batch,proof},images},202);
      }
      if(upload&&upload.proof!==proof)return reply({error:'文章或快照已变更，请重新操作'},409);
      if(form){
        if(index<0||index>=assets.length)return missing();
        await storeImage(env,auth,assets[index],form.get('photo'));
        return reply({stored:true});
      }
      const previous=await query('save',{...guard,nonce,digest:hash,title:data.title,html:data.html,assets,batch});
      clean(previous);
    }
    return reply({url:env.SHARE_ORIGIN+'/s/'+raw+'/'});
  } catch(error){
    const code=error.message || '';
    const reason=/^rpc-(get|save|revoke)-[a-zA-Z0-9]+$/.test(code) ? code :
      ['identity','image not allowed','too many images','size','depth','storage','invalid photo','invalid jpeg'].includes(code)?code:'request';
    return reply({error:'分享操作失败（'+reason+'）'},403);
  }
}
export default {
  async fetch(req,env,ctx) {
    try {
      const url=new URL(req.url);
      if(url.origin!==env.SHARE_ORIGIN||url.search||!env.RPC_SECRET||!env.TOKEN_KEY)return missing();
      if(url.pathname==='/manage/article'&&req.headers.get('origin')===env.ADMIN_ORIGIN)
        return await manage(req,env,ctx);
      const path=/^\/s\/([0-9a-f]{64})\/(0|[1-9]|[1-3][0-9])?$/.exec(url.pathname);
      if(!path||req.method!=='GET')return missing();
      const data=await rpc(env,null,'read',{digest:await digest(path[1])});
      if(!data)return missing();
      if(path[2]){
        const key=data.assets[Number(path[2])];
        const file=await loadImage(env,key);
        return file?new Response(file,{headers:{...headers,'Content-Type':'image/jpeg'}}):missing();
      }
      return new Response(render(data),{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
    }catch{return missing()}
  }
};

