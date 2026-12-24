import {iconize} from '../components/admin-nav.js';
import {setAdminNotice} from './shared.js';

// The existing site_settings table is public. Keep private labels on this workstation.
let key,cache,invalid=false;
window.addEventListener('storage',event=>{if(event.key===key||event.key===null)cache=undefined});
export function catalog(user){
 key='zoey.studio.v1:'+location.pathname.split('/admin/')[0]+':'+user.id;
 const read=()=>JSON.parse(localStorage.getItem(key)||'{}');
 const actions=document.querySelector('.admin-titlebar-actions');
 if(document.body.dataset.adminPage!=='dashboard')return;
 const file=document.createElement('input');
 file.type='file';file.accept='.json';file.hidden=true;
 function action(name,label,run){
  const button=document.createElement('button');
  button.type='button';iconize(button,name,label);button.onclick=run;actions.append(button);
 }
 action('export','备份本机专辑与作品分类',()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'}));
  link.download='zoey-studio.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 });
 action('import','导入本机专辑与作品分类',()=>file.click());
 file.onchange=async()=>{
  try{
   const data=JSON.parse(await file.files[0].text());
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error();
   for(const [id,row] of Object.entries(data)){
    if(!/^(music|art):[\w-]+$/.test(id)||!row||typeof row!=='object'||Array.isArray(row))throw Error();
    if(Object.entries(row).some(([k,v])=>!['album','original','source','kind'].includes(k)||typeof v!==(k==='original'?'boolean':'string')))throw Error();
   }
   if(confirm('合并分类并覆盖同名记录？')){localStorage.setItem(key,JSON.stringify({...read(),...data}));setAdminNotice('已导入','success')}
  }catch{setAdminNotice('无法导入，请检查备份文件。','error')}
  file.value='';
 };
 actions.append(file);
}
export function meta(id,value){
 if(!cache){
  try{cache=JSON.parse(localStorage.getItem(key)||'{}');if(!cache||typeof cache!=='object'||Array.isArray(cache))throw Error()}
  catch{invalid=true;cache={};setAdminNotice('无法读取本机分类，请检查浏览器存储或导入备份。','error')}
 }
 const data=cache;
 if(value!==undefined){
  if(invalid)throw Error("本机分类文件异常，未覆盖，请先恢复备份。");
  const next={...data};
  if(value===null)delete next[id];else next[id]=value;
  try{localStorage.setItem(key,JSON.stringify(next))}catch{throw Error("本机分类未保存，请检查浏览器存储空间。")}
  cache=next;
 }
 return cache[id]||{};
}
