const fs=require('fs')
let code=fs.readFileSync('astro-site/public/app/notes.js','utf8').split(/\r?\n/).slice(194,208).join('\n')
const calc=new Function('normalized',code)
let rows={}
for(let n of [100,500,1000,2000]){
let data=Array.from({length:n},(_,i)=>({id:i,tags:['tag'+i%10],relatedRaw:[]}))
for(let i=0;i<3;i++)calc(data)
rows[n]=Array.from({length:9},()=>{let a=performance.now();calc(data);return +(performance.now()-a).toFixed(3)}).sort((a,b)=>a-b)
}
console.log(rows);fs.writeFileSync('reports/evidence/notes-bench.json',JSON.stringify(rows))

