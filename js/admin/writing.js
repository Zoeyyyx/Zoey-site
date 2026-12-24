import {escapeHtml,normalizeTagsInput} from '../lib/utils.js';
import {iconize} from '../components/admin-nav.js';
import {setAdminNotice} from './shared.js';
import {STORAGE_BUCKETS,uploadPublicAsset} from '../services/storage.js';
export function localTime(value){
 const d=value?new Date(value):new Date();
 return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
export const tidy=text=>text.trim().replace(/\r\n?/g,'\n').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n');
export function tags(input,records){
 let strip=document.querySelector('.tag-strip');
 if(!strip){
  strip=document.createElement('div');strip.className='tag-strip';input.parentElement.after(strip);
 }
 const options=new Set(records.flatMap(row=>row.tags||[]));
 const paint=()=>{
  const selected=new Set(normalizeTagsInput(input.value));
  strip.replaceChildren();
  for(const tag of options){
   const b=document.createElement('button');b.type='button';b.textContent=tag;
   b.setAttribute('aria-pressed',selected.has(tag));
   b.onclick=()=>{if(selected.has(tag))selected.delete(tag);else selected.add(tag);input.value=[...selected].join(', ');paint()};
   strip.append(b);
  }
 };
 input.oninput=paint;paint();
}
const inlineImages=new Map();
export function editArticle(html){
 inlineImages.clear();
 const source=html.replace(/<img loading="lazy" style="max-width:100%;height:auto" alt="" src="https?:[^"]+">/g,tag=>{
  const token='【插图 '+(inlineImages.size+1)+'】';
  inlineImages.set(token,tag);
  return token;
 });
 // Convert only paragraphs produced by this editor. Preserve authored HTML.
 if(!/^<p>(?:(?!<\/p>)[^<]|<br>)*<\/p>(?:\n<p>(?:[^<]|<br>)*<\/p>)*$/.test(source))return source;
 const plain=source.slice(3,-4).replaceAll('</p>\n<p>','\n\n').replaceAll('<br>','\n')
  .replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&amp;','&');
 return /<\/?[a-z]/i.test(plain)?source:plain;
}
export function article(text){
 let html=paragraphs(text);
 for(const [token,tag] of inlineImages)html=html.replaceAll(token,()=>tag);
 return html;
}
function paragraphs(text){
 if(/<(p|h[1-6]|div|figure|img|ul|ol|blockquote|a|strong|br|pre|section|table|em)\b[^>]*>/i.test(text))return text.trim();
 return tidy(text).split(/\n{2,}/).map(line=>'<p>'+escapeHtml(line).replaceAll('\n','<br>')+'</p>').join('\n');
}
export function illustrations(form){
 const area=form.elements.content_html;
 const button=document.createElement('button');button.type='button';iconize(button,'gallery','插入正文图片');
 const file=document.createElement('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.hidden=true;
 const row=document.createElement('div');row.className='tool-row';area.parentElement.before(row);
 row.append(area.parentElement.querySelector('span'),button,file);
 area.setAttribute('aria-label','正文');
 button.onclick=()=>file.click();
 async function insert(image){
  if(button.disabled)return;
  const id=form.elements.id.value;
  button.disabled=true;form.querySelector('[type=submit]').disabled=true;
  const marker='【图片'+crypto.randomUUID()+'】';
  area.setRangeText(marker,area.selectionStart,area.selectionStart,'end');
  try{
   const {url}=await uploadPublicAsset({bucket:STORAGE_BUCKETS.covers,file:image,folder:'posts',baseName:form.elements.title.value||'image'});
   if(id!==form.elements.id.value||!area.value.includes(marker))return;
   const markup='<img loading="lazy" style="max-width:100%;height:auto" alt="" src="'+escapeHtml(url)+'">';
   const token='【插图 '+(inlineImages.size+1)+'】';
   inlineImages.set(token,markup);
   area.value=area.value.replace(marker,token);
  }catch(err){area.value=area.value.replace(marker,'');setAdminNotice(err.message,'error')}
  finally{button.disabled=false;form.querySelector('[type=submit]').disabled=false;file.value=''}
 }
 file.onchange=()=>file.files[0]&&insert(file.files[0]);
 area.onpaste=e=>{const image=e.clipboardData.files[0];if(image?.type.startsWith('image/')){e.preventDefault();insert(image)}};
}
