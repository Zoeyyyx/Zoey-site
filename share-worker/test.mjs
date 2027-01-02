import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import sharp from 'sharp';
import worker from './src/index.js';
import {snapshot} from './src/articles.js';

test('PostgreSQL snapshot, access, image isolation and revocation',async t=>{
 const db=new PGlite();
 const files=new Map(), realFetch=global.fetch;
 t.after(async()=>{global.fetch=realFetch;await db.close()});
 const env={ADMIN_ORIGIN:'https://owner.github.io',SHARE_ORIGIN:'https://reader.test',SUPABASE_URL:'https://project.supabase.co',
   RPC_SECRET:'test',TOKEN_KEY:'sample',ANON_KEY:'anon',
   READER_EMAIL:'bot@example.invalid',READER_PASSWORD:'test'};
 await db.exec(`create role anon; create role authenticated;
 create schema storage;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values('11111111-1111-1111-1111-111111111111');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text primary key);
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to anon,authenticated;
 grant all on storage.objects to anon,authenticated;
 create function public.is_admin() returns boolean language sql as $$select current_setting('test.admin')='yes'$$;
 create table public.posts(id uuid primary key,title text,content_html text,cover_image_url text,updated_at timestamptz default now());`);
 await db.exec(readFileSync('migration.sql','utf8'));
 await db.exec("insert into share_private.access_key(digest) values(encode(sha256(convert_to('test','UTF8')),'hex'))");
 await db.exec("update share_private.access_key set reader_id='11111111-1111-1111-1111-111111111111'");
 const id=crypto.randomUUID(), src=env.SUPABASE_URL+'/storage/v1/object/public/covers/posts/img.jpg';
 const body='<p data-id="abc">中文正文 <a href="https://owner.github.io">文字</a></p><script>alert(1)</script><!--hidden--><p>$x^2$</p><pre>code</pre>';
 await db.query('insert into public.posts values($1,$2,$3,$4,now())',[id,'独立阅读',body,src]);
 await db.exec('set role anon');
 await assert.rejects(db.query('select * from article_shares'));
 await db.exec('reset role');
 const jpeg=await sharp({create:{width:32,height:24,channels:3,background:'blue'}}).withMetadata().jpeg().toBuffer();
 assert((await sharp(jpeg).metadata()).exif);
 global.fetch=async (url,init)=>{
   if(url.endsWith('/auth/v1/token?grant_type=password'))return Response.json({access_token:'reader',expires_in:3600});
   if(init.method==='DELETE'){
     assert.equal(init.headers.Authorization,'Bearer admin');
     for(const key of JSON.parse(init.body).prefixes)files.delete(key);
     return Response.json([]);
   }
   const dest=env.SUPABASE_URL+'/storage/v1/object/article-share-private/';
   if(url.startsWith(dest)){
     assert.equal(init.headers.Authorization,'Bearer admin');
     const key=url.slice(dest.length);
     assert(key.startsWith(id+'/')&&key.endsWith('/0.jpg'));
     await db.exec("set role authenticated; set test.admin='yes'");
     await db.query("insert into storage.objects values('article-share-private',$1)",[key]);
     await db.exec("reset role");
     files.set(key,Buffer.from(await init.body.arrayBuffer()));
     return Response.json({});
   }
   const prefix=env.SUPABASE_URL+'/storage/v1/object/authenticated/article-share-private/';
   if(url.startsWith(prefix)){
     assert.equal(init.headers.Authorization,'Bearer reader');
     const key=url.slice(prefix.length);
     await db.exec("set role authenticated; set test.admin='no'; set test.uid='11111111-1111-1111-1111-111111111111'");
     const rows=await db.query('select name from storage.objects where name=$1',[key]);
     await db.exec("reset role; set test.uid=''");
     return rows.rows.length?new Response(files.get(key),{headers:{'Content-Type':'image/jpeg','x-upstream':'private'}}):new Response(null,{status:403});
   }
   assert.equal(url,env.SUPABASE_URL+'/rest/v1/rpc/article_share_api');
   const {op,credential,args}=JSON.parse(init.body);
   const admin=init.headers.Authorization==='Bearer admin';
   await db.exec(admin?"set role authenticated; set test.admin='yes'":"set role anon; set test.admin='no'");
   try{return Response.json((await db.query('select article_share_api($1,$2,$3) as result',[op,credential,JSON.stringify(args)])).rows[0].result)}
   finally{await db.exec('reset role')}
 };
 const get=(url,init)=>worker.fetch(new Request(url,init),env,{waitUntil(){}});
 const manage=(action,auth='admin',upload)=>get(env.SHARE_ORIGIN+'/manage/article',{method:'POST',headers:{origin:env.ADMIN_ORIGIN,authorization:'Bearer '+auth},body:JSON.stringify({action,id,upload})});
 assert.equal((await manage('copy','guest')).status,403);
 const link=async action=>{let r=await manage(action);
   if(r.status===202){
     const {assets,upload,images}=await r.json();
     assert.deepEqual(images,[src]);
     assert.notEqual((await manage(action,'admin',upload)).status,200);
     assert.equal((await manage(action,'admin',{...upload,batch:crypto.randomUUID()})).status,409);
     assert.equal(assets,undefined);
     const send=async (index,auth='admin',plan=upload)=>{
       const form=new FormData();
       form.append('metadata',JSON.stringify({action,id,upload:plan,index}));
       form.append('photo',new Blob([await sharp(jpeg).jpeg().toBuffer()],{type:'image/jpeg'}),'photo.jpg');
       return get(env.SHARE_ORIGIN+'/manage/article',{method:'POST',headers:{origin:env.ADMIN_ORIGIN,authorization:'Bearer '+auth},body:form});
     };
     assert.equal((await send(0,'guest')).status,403);
     assert.equal((await send(1)).status,404);
     assert.equal((await send(0,'admin',{...upload,proof:'bad'})).status,409);
     assert.equal((await send(0)).status,200);
     r=await manage(action,'admin',upload);
   }
   assert.equal(r.status,200);return (await r.json()).url};
 const url=await link('copy');
 assert.equal(await link('copy'),url);
 assert.equal((await (await manage('preview')).json()).url,url);
 const stale=await (await manage('update')).json();
 await db.exec("update posts set updated_at=clock_timestamp()");
 assert.equal((await manage('update','admin',stale.upload)).status,409);
 const page=await get(url),html=await page.text();
 assert.match(html,/<math>/);assert.match(html,/中文正文/);
 assert.doesNotMatch(html,/owner|project|github|supabase|data-id|hidden|<script/i);
 assert.equal(page.headers.get('cache-control'),'private, no-store');
 assert.equal((await get(url+'0')).headers.get('x-upstream'),null);
 await db.exec("set role anon");
 assert.equal((await db.query("select * from storage.objects")).rows.length,0);
 await db.exec("set role authenticated;set test.admin='no'");
 assert.equal((await db.query("select * from storage.objects")).rows.length,0);
 await db.exec("reset role");
 const photo=await (await get(url+'0')).arrayBuffer();
 assert.equal((await sharp(photo).metadata()).exif,undefined);
 for(const invalid of [env.SHARE_ORIGIN,url+'1',env.SHARE_ORIGIN+'/s/'+'0'.repeat(64)+'/'])assert.equal((await get(invalid)).status,404);
 await db.exec("update posts set title='修改后'");
 assert.equal(await (await get(url)).text(),html);
 assert.equal(await link('update'),url);
 assert.match(await (await get(url)).text(),/修改后/);
 const next=await link('rotate');
 assert.notEqual(next,url);
 for(const path of [url,url+'0'])assert.equal((await get(path)).status,404);
 assert.equal((await manage('revoke')).status,200);
 for(const path of [next,next+'0'])assert.equal((await get(path)).status,404);
 const md=snapshot({title:'A',body:'## Test\\n\\n- a\\n- b'},env);
 assert.match(md.html,/<h2>/);
});
