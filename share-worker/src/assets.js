const bucket='article-share-private';
const object=/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/(?:[0-9]|[1-3][0-9])\.jpg$/;
export function approvedSource(env,src) {
  const url=new URL(src);
  if(url.origin!==env.SUPABASE_URL||url.username||url.password||url.search||url.hash||
    !/^\/storage\/v1\/object\/public\/(?:covers\/(?:legacy\/)?posts|images\/legacy\/images\/articles)\/[\w%./-]+\.(?:jpg|jpeg|png|webp|gif)$/i.test(url.pathname)||
    /%(?:2e|2f|5c|25)/i.test(url.pathname)) throw Error('image not allowed');
  return url.href;
}

// This Auth account is not an administrator. Cache its short-lived JWT per isolate.
let session;
async function reader(env){
  if(!env.READER_EMAIL||!env.READER_PASSWORD)throw Error('missing reader');
  if(!session||session.until<Date.now()||session.origin!==env.SUPABASE_URL){
    const entry={origin:env.SUPABASE_URL,until:Date.now()+30000};
    session=entry;
    entry.promise=fetch(env.SUPABASE_URL+'/auth/v1/token?grant_type=password',{
      method:'POST',redirect:'manual',headers:{apikey:env.ANON_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({email:env.READER_EMAIL,password:env.READER_PASSWORD})
    }).then(async res=>{
      if(!res.ok)throw Error('reader unavailable');
      const data=await res.json();
      if(!data.access_token||!data.expires_in)throw Error('invalid session');
      entry.until=Date.now()+Math.max(0,data.expires_in-60)*1000;
      return data.access_token;
    });
  }
  return session.promise;
}

export async function loadImage(env,key){
  if(typeof key!=='string'||!object.test(key))return null;
  const jwt=await reader(env);
  const res=await fetch(env.SUPABASE_URL+'/storage/v1/object/authenticated/'+bucket+'/'+key,{
    redirect:'manual',headers:{apikey:env.ANON_KEY,Authorization:'Bearer '+jwt}
  });
  if(res.status===401) session=null;
  if(res.status!==200||res.headers.get('content-type')?.split(';')[0]!=='image/jpeg')return null;
  return res.body;
}

export async function discard(env,auth,keys){
  const prefixes=keys.filter(key=>object.test(key));
  if(!prefixes.length)return;
  await fetch(env.SUPABASE_URL+'/storage/v1/object/'+bucket,{
    method:'DELETE',redirect:'manual',headers:{apikey:env.ANON_KEY,Authorization:auth,'Content-Type':'application/json'},
    body:JSON.stringify({prefixes})
  });
}

// Only the server derives the destination from a verified plan. Never upsert.
export async function storeImage(env,auth,key,file){
  if(!object.test(key)||!(file instanceof File)||file.type!=='image/jpeg'||file.size>10485760)
    throw Error('invalid photo');
  const prefix=new Uint8Array(await file.slice(0,3).arrayBuffer());
  if(prefix[0]!==255||prefix[1]!==216||prefix[2]!==255)throw Error('invalid jpeg');
  const res=await fetch(env.SUPABASE_URL+'/storage/v1/object/'+bucket+'/'+key,{
    method:'POST',redirect:'manual',body:file,
    headers:{apikey:env.ANON_KEY,Authorization:auth,'Content-Type':'image/jpeg','x-upsert':'false','Cache-Control':'max-age=0'}
  });
  if(!res.ok)throw Error('storage');
}
