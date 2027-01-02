const {spawn}=require('child_process')
let servers=['preview','dev'].map((arg,i)=>spawn(process.execPath,['serve.mjs',arg,String(4891+i)],{cwd:'astro-site',stdio:'inherit',windowsHide:true,env:{...process.env,SITE_BASE:i?'/':'/Zoey-site/'}}))
setTimeout(async()=>{try{for(let u of ['4891/Zoey-site/','4892/'])console.log((await fetch('http://127.0.0.1:'+u)).status)
let t=spawn(process.execPath,[process.argv[2]||'baseline.cjs'],{stdio:'inherit',windowsHide:true});await new Promise(r=>t.on('exit',r))}finally{servers.forEach(s=>s.kill())}},4500)


