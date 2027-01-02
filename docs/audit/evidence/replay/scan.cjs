const fs=require('fs'),path=require('path').posix,postcss=require('./astro-site/node_modules/postcss'),parser=require('./astro-site/node_modules/@babel/parser')
const files=require('./files.json'),o={css:{},media:{},dup:[],repeat:[],script:{},error:[],unused:[],exports:[],edges:[],long:[],cycles:[]}
let sources={},edges={},names={}
for(let f of files.filter(x=>!x.startsWith('archive/')&&!x.includes('vendor/')&&/\.(css|js|mjs|ts|astro|html)$/.test(x))){
let s=sources[f]=fs.readFileSync(f,'utf8')
if(f.endsWith('.css')){
let root=postcss.parse(s),v=o.css[f]={rules:0,imp:0,hidden:0,inline:0},seen={}
root.walkAtRules('media',a=>{o.media[a.params]=(o.media[a.params]||0)+1})
root.walkRules(r=>{v.rules++;let k=r.selector,p=r.parent;while(p.type!=='root'){k=p.params+' '+k;p=p.parent}
if(seen[k])o.repeat.push([f,seen[k],r.source.start.line,k]);seen[k]=r.source.start.line
let d={};r.each(a=>{if(a.type!=='decl')return;if(a.important)v.imp++;if(a.prop==='display'&&a.value==='none')v.hidden++;if(d[a.prop])o.dup.push([f,d[a.prop],a.source.start.line,a.prop,a.value]);d[a.prop]=a.source.start.line})
});continue}
if(!/\.(js|mjs|ts)$/.test(f))continue
try{
let tree=parser.parse(s,{sourceType:'unambiguous',plugins:['typescript','importAttributes']})
let count={},decl=[],exp=[],e=edges[f]=[]
function walk(n){
if(!n||typeof n!='object')return
if(n.type==='Identifier')count[n.name]=(count[n.name]||0)+1
if(n.type==='FunctionDeclaration'||n.type==='VariableDeclarator'||n.type?.startsWith('Import')&&n.local){let id=n.id||n.local;if(id?.name)decl.push([id.name,n.loc.start.line,n.type])}
if(n.type?.includes('Function')&&n.loc.end.line-n.loc.start.line>70)o.long.push([f,n.loc.start.line,n.loc.end.line,n.id?.name])
if(n.type==='ExportNamedDeclaration'){let a=n.declaration;for(let x of [a?.id,...(a?.declarations||[]).map(i=>i.id),...n.specifiers.map(i=>i.exported)])if(x?.name)exp.push([x.name,n.loc.start.line])}
if(n.type==='ImportDeclaration'||n.callee?.type==='Import'){let x=(n.source||n.arguments[0]).value;if(x?.startsWith('.')){let y=path.join(path.dirname(f),x.split('?')[0]).replace('astro-site/public/js/','js/');e.push(y);o.edges.push([f,n.loc.start.line,y])}}
for(let [k,v] of Object.entries(n))if(!['loc','start','end','comments'].includes(k))walk(v)}
walk(tree.program);for(let [x,l,t] of decl)if(count[x]===1&&!exp.some(i=>i[0]===x))o.unused.push([f,l,x,t])
names[f]=exp;o.script[f]={listeners:(s.match(/addEventListener/g)||[]).length,raf:(s.match(/requestAnimationFrame/g)||[]).length,markers:s.split('\n').flatMap((l,i)=>/console\.|TODO|FIXME|debugger/.test(l)?[i+1]:[])}
}catch(e){o.error.push([f,e.message])}}
let done=new Set;function visit(f,a=[]){if(a.includes(f)){o.cycles.push([...a,f]);return}if(done.has(f))return;done.add(f);for(let y of edges[f]||[])visit(y,[...a,f])}
for(let f in edges)visit(f)
for(let f in names)for(let [x,l] of names[f])if(!Object.keys(sources).some(y=>f!==y&&sources[y].includes(x)))o.exports.push([f,l,x])
fs.writeFileSync('out/static.json',JSON.stringify(o,null,1))
console.log(o.error,o.cycles,o.unused.length,o.exports.length,o.repeat.length,o.dup.length,o.long.sort((a,b)=>b[2]-b[1]-a[2]+a[1]).slice(0,7),o.unused.slice(0,15),o.dup.slice(0,6))
