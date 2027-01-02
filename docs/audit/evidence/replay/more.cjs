function used(x){let a=new Uint8Array(x.source?.length||0);for(let r of x.functions.flatMap(f=>f.ranges).sort((a,b)=>(b.endOffset-b.startOffset)-(a.endOffset-a.startOffset)))a.fill(+!!r.count,r.startOffset,r.endOffset);return a.reduce((x,y)=>x+y,0)}
const {chromium}=require('playwright'),fs=require('fs')
process.chdir(__dirname+'/out')
const base='http://127.0.0.1:4891/Zoey-site/',dev='http://127.0.0.1:4892/'
const routes=['','notes.html','writing.html','post.html','music.html','gallery.html','tools.html','admin/','admin/login.html','admin/posts.html','admin/gallery.html','admin/notes.html','admin/music.html','articles/amy-1st-solo-album.html','articles/northwest-sand-part-1.html']
const sdk=`window.calls=[];window.supabase={createClient(){return {auth:{getSession:async()=>({data:{session:{user:{id:'fake',email:'reader@example.invalid'}}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from(table){let a=table==='admin_users'?{user_id:'fake'}:table==='background_music_tracks'?[1,2].map(i=>({title:'Silent'+i,artist:'Test',audio_url:'test'+i+'.wav'})):table==='notes'?[{id:'sample',title:'测试',publish_date:new Date().toISOString(),content:'本地测试',tags:['测试'],is_published:true}]:[];let q=new Proxy({}, {get(_,n){if(n==='then')return f=>{calls.push(table);f({data:a})};return ()=>q}});return q}}}}`
async function run(b,width,r,no=false,interactive=false){
const c=await b.newContext({viewport:{width,height:width===390?844:900},javaScriptEnabled:!no})
let p=await c.newPage(),errors=[],external=[],name=(r.startsWith('admin')?'studio-':'')+(no?'off-':'')+width+'-'+(r.replace(/\W/g,'_')||'home'),log={errors,external}
p.setDefaultTimeout(3000)
await c.route('**/*',route=>{let u=new URL(route.request().url());if(u.hostname==='127.0.0.1'&&route.request().method()==='GET'){if(u.pathname.endsWith('.wav'))return route.fulfill({path:'silence.wav',contentType:'audio/wav'});return route.continue()}
external.push(u.hostname);return u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase')?route.fulfill({body:sdk,contentType:'text/javascript'}):route.abort()})
p.on('pageerror',e=>errors.push(e.message.slice(0,130))).on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().replace(/https?:\S+/g,'URL').slice(0,120))}).on('response',res=>{if(res.status()>=400)errors.push(res.status()+new URL(res.url()).pathname)}).on('requestfailed',req=>{if(req.url().startsWith('http://127'))errors.push(req.failure()?.errorText+new URL(req.url()).pathname)})
const wait=ms=>p.waitForTimeout(ms),shot=async s=>{await wait(350);await p.screenshot({path:name+s+'.png',timeout:10000})}
try{
if(!no)await p.addInitScript(()=>{let A=Audio;window.Audio=class extends A{constructor(){super();window.track=this}};window.perf={cls:0,long:[]};for(let type of ['largest-contentful-paint','layout-shift','longtask'])new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.entryType==='layout-shift'){if(!e.hadRecentInput)perf.cls+=e.value}else if(e.entryType==='longtask')perf.long.push(e.duration);else perf.lcp=[e.startTime,e.element?.className]})).observe({type,buffered:true})})
let cov=!no&&width===1440&&!interactive
if(cov)await Promise.all([p.coverage.startCSSCoverage(),p.coverage.startJSCoverage()])
log.status=(await p.goto((r.includes('demo')?dev:base)+r,{timeout:20000})).status()
await wait(900)
log.url=new URL(p.url()).pathname
log.info=await p.evaluate(()=>({text:document.body.innerText.trim().slice(0,110),wide:document.documentElement.scrollWidth,perf:window.perf,calls:window.calls,load:performance.getEntriesByType('navigation')[0].loadEventEnd,paint:performance.getEntriesByType('paint').map(x=>x.startTime),res:performance.getEntriesByType('resource').filter(x=>x.name.startsWith(location.origin)).map(x=>[new URL(x.name).pathname,x.transferSize,x.encodedBodySize,Math.round(x.duration)]),style:[...document.querySelectorAll('header,main,.nav-sound,.hero-copy__title,.hero-copy__actions,[data-notes-control],[data-view-panel],.global-header-menu,#homeHeroImage,.home-recent-grid,.subpage-sidebar-left,footer')].map(e=>{let s=getComputedStyle(e);return [e.className,s.display,s.position,s.fontFamily,s.fontSize,s.color,s.opacity,s.transform,s.marginTop,s.marginBottom,s.lineHeight,e.getBoundingClientRect().toJSON()]})}))
if(cov){log.coverage=[];for(let list of await Promise.all([p.coverage.stopCSSCoverage(),p.coverage.stopJSCoverage()]))for(let x of list)if(x.url.startsWith(base))log.coverage.push([new URL(x.url).pathname,(x.text??x.source??"").length,x.ranges?x.ranges.reduce((a,r)=>a+r.end-r.start,0):used(x)])}
await shot('')
if(width===1440&&r==='notes.html'){
await p.locator('[data-detail-tag=测试]').first().click();await shot('-tag');await p.fill('[data-notes-search]','本地');await shot('-search')
for(let v of ['cards','graph']){await p.click('[data-view-target='+v+']');await shot('-'+v)}
}
if(interactive&&!r){}else if(interactive&&r){
let click=async sel=>{await p.locator(sel).first().click();await wait(500);(log.steps??=[]).push([sel,await p.locator('[data-viewer-counter]').textContent(),await p.locator('[data-album-viewer]').isVisible(),await p.locator('[data-album-detail]').innerText().catch(()=> '')]);await shot('-'+log.steps.length)}
await click('[data-album-cover=fixture-4]');await click('[data-viewer-next]');await click('[data-viewer-filmstrip] button');await click('[data-viewer-back]')
}else if(!no&&!r){
if(width===390){await p.click('.global-header-menu');await shot('-menu')}
if(false){let btn=p.locator('.nav-sound button');await btn.click();await wait(400);let state=()=>p.evaluate(()=>[document.body.dataset.page,document.querySelector('.nav-sound button').getAttribute('aria-label'),localStorage.getItem('zoey:background-music'),window.calls,window.track?.currentTime,window.track?.paused]);log.music=[await state()];await btn.hover();await p.mouse.wheel(0,130);await wait(500);log.music.push(await state());await btn.press('ArrowRight');await wait(500);log.music.push(await state());await p.locator('[data-icon-key=notes]').hover();await shot('-nav');await p.locator('[data-day]:enabled').first().click();await shot('-calendar');await p.locator('header a[href*="notes"]').first().click();await wait(800);log.music.push(await state());await shot('-swap');await p.click('.nav-sound button');log.music.push(await state())}
}
}catch(e){log.fail=e.message.slice(0,260)}
fs.writeFileSync(name+'.json',JSON.stringify(log,null,1));console.log(name,log.status,log.fail?.slice(0,70));await c.close()
}
;(async()=>{let b=await chromium.launch({channel:'chrome'});console.log(b.version());await run(b,1440,'notes.html')
for(let w of [1440,390,768,1024])for(let r of ['admin/index.html','admin/posts.html','admin/gallery.html','admin/notes.html','admin/music.html','?style'])await run(b,w,r)
await b.close()})()