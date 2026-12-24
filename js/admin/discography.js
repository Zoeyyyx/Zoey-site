import {meta} from './catalog.js';
import {iconize} from '../components/admin-nav.js';
import {setAdminNotice} from './shared.js';
import {localTime} from './writing.js';
import {saveMusicItem,saveBackgroundMusicTrack,listAdminBackgroundMusicTracks} from '../services/music-service.js';
import {STORAGE_BUCKETS,uploadPublicAsset,validateAsset} from '../services/storage.js';
import {parseMusicInput} from './music-review-autofill.js';

const byId=id=>document.getElementById(id);
const form=byId('adminEditorForm'), fields=form.elements;
const batch=byId('albumForm'), controls=batch.elements;
const read=row=>meta('music:'+row.id);
const filter=byId('trackFilter');
export function filtered(rows){
 const groups=[...new Set(rows.map(r=>read(r).album).filter(Boolean))].sort();
 byId('albums').replaceChildren(...groups.map(name=>new Option(name,name)));
 const value=filter.value;
 filter.replaceChildren(new Option('全部曲目',''),new Option('原创','original'),new Option('收藏','collection'),
  ...groups.map(name=>new Option(name,'album:'+name)));
 filter.value=value; if(filter.selectedIndex<0)filter.selectedIndex=0;
 return rows.filter(row=>{
  const info=read(row);
  if(!filter.value)return true;
  if(filter.value.startsWith('album:'))return info.album===filter.value.slice(6);
  return info.original===(filter.value==='original');
 });
}
export function fillTrack(row,background){
 const info=row?read(row):{};
 fields.album.value=info.album||'';
 fields.original.checked=!!info.original;
 fields.source.value=info.source||'';
 fields.background.checked=!!row?.audio_url&&background.some(b=>b.audio_url===row.audio_url&&b.is_published);
 fields.background.dataset.before=fields.background.checked?'on':'off';
 fields.background.indeterminate=false;
 fields.audio_file.value=fields.cover_file.value='';
 for(const el of [fields.audio_file,fields.cover_file])el.dispatchEvent(new Event('studio:reset'));
}
export async function syncTrack(row,previousUrl,info,enabled){
 meta('music:'+row.id,info);
 if(!enabled&&(!previousUrl||fields.background.dataset.before!=='on'))return;
 const queue=await listAdminBackgroundMusicTracks();
 const existing=queue.find(b=>b.audio_url===(previousUrl||row.audio_url));
 if(!enabled){
  if(previousUrl&&existing?.is_published)await saveBackgroundMusicTrack({...existing,is_published:false});
  return;
 }
 if(!row.audio_url)throw Error('请先上传音频');
 if(!existing&&queue.some(b=>b.audio_url===row.audio_url&&b.is_published))return;
 await saveBackgroundMusicTrack({...existing,title:row.title,artist:row.artist,audio_url:row.audio_url,
  lyrics_or_notes:existing?.lyrics_or_notes??row.lyrics_or_notes,publish_date:existing?.publish_date||row.publish_date,
  sort_order:existing?.sort_order??row.sort_order,is_published:true});
}
async function recognize(file){
 const module=await import('https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.esm.min.js');
 const worker=await (module.default||module).createWorker(['chi_sim','eng']);
 try{return (await worker.recognize(file)).data.text}finally{await worker.terminate()}
}
export function metadata(text){
 const match=pattern=>text.match(pattern)?.[1]?.trim();
 const parsed=parseMusicInput(text);
 const date=text.match(/(\d{4})[年./-](\d{1,2})[月./-](\d{1,2})/);
 const title=match(/(?:歌曲名|歌名|单曲)\s*[:：]\s*([^\n]+)/)||match(/《([^》]+)》/)||
  (/https?:/.test(text)?'':text.split('\n').length===1?parsed.song_name_guess:text.split('\n')[0].trim());
 return {title,artist:match(/(?:歌手|艺术家|音乐人|歌 手)\s*[:：]\s*([^\n]+)/)||match(/分享(.+?)的单曲/)||parsed.artist_guess,
  album:match(/(?:专辑|专 辑)\s*[:：]\s*([^\n]+)/),
  publish_date:date&&[date[1],date[2].padStart(2,'0'),date[3].padStart(2,'0')].join('-')+'T00:00'};
}
function fill(text){
 if(!text.trim())return;
 const info=metadata(text.trim());
 for(const [key,value] of Object.entries(info))if(value)fields[key].value=value;
 const url=text.match(/https?:\/\/(?:[\w-]+\.)*(?:163\.com|126\.net)\/[^\s]+/)?.[0];
 if(url)fields.source.value=url;
 if(url&&!info.title)setAdminNotice('链接已记录，请粘贴分享文字或截图补全曲目信息。');
}
export function setupLibrary({records,refresh,mode,reload,review}){
 filter.onchange=refresh;
 fields.source.onchange=()=>fill(fields.source.value);
 const scan=byId('scan');
 iconize(scan,'gallery','识别网易云截图');
 scan.onclick=()=>byId('shot').click();
 async function scanImage(file){
  if(!file||scan.disabled)return;
  const id=fields.id.value;
  scan.disabled=true;setAdminNotice('识别中…');
  try{
   const text=await recognize(file);
   if(id!==fields.id.value||form.closest('section').hidden)return;
   fill(text.replace(/([\u3400-\u9fff])[ \t]+(?=[\u3400-\u9fff])/g,'$1'));setAdminNotice('请核对识别结果');
  }catch{setAdminNotice('截图识别失败，请检查网络或粘贴分享文字。','error')}
  finally{scan.disabled=false;byId('shot').value=''}
 }
 byId('shot').onchange=e=>scanImage(e.target.files[0]);
 form.onpaste=e=>{const image=e.clipboardData.files[0];if(image?.type.startsWith('image/')){e.preventDefault();scanImage(image)}};
 fields.audio_file.onchange=()=>{if(!fields.title.value&&fields.audio_file.files.length)fields.title.value=fields.audio_file.files[0].name.replace(/\.[^.]+$/,'')};
 byId('writeReview').onclick=()=>review(fields);
 let removed=[],tracks=[],cover='',saving=false,initialArtist='',initialDate='';
 const list=byId('tracks');
 function render(){
  list.replaceChildren();
  tracks.forEach((track,i)=>{
   const row=document.createElement('div');row.className='album-track';
   const input=document.createElement('input');input.value=track.title;input.required=true;
   input.setAttribute('aria-label','曲目 '+(i+1));
   input.oninput=()=>track.title=input.value;
   row.append(String(i+1).padStart(2,'0'),input);
   for(const [icon,label,step] of [['up','上移',-1],['down','下移',1],['trash','移出专辑',0]]){
    const b=document.createElement('button');b.type='button';iconize(b,icon,label);
    b.disabled=!!step&&!tracks[i+step];
    b.onclick=()=>{tracks.splice(i,1);if(step)tracks.splice(i+step,0,track);else if(track.id)removed.push(track);render()};
    row.append(b);
   }
   list.append(row);
  });
 }
 function open(name){
  if(saving)return;
  batch.reset();removed=[];tracks=[];controls.original.indeterminate=controls.is_published.indeterminate=false;cover='';
  if(name){
   tracks=records().filter(row=>read(row).album===name).map(row=>({...row}));
   if(tracks.length){
    const first=tracks[0];
    controls.album.value=name;controls.artist.value=first.artist||'';
    cover=first.cover_image_url||'';
    controls.publish_date.value=localTime(first.publish_date);
    controls.original.checked=!!read(first).original;
    controls.is_published.checked=first.is_published;
    for(const field of ['original','is_published']){
     const check=controls[field];
     check.indeterminate=tracks.some(t=>Boolean(field==='original'?read(t).original:t.is_published)!==check.checked);
    }
   }
  }else controls.publish_date.value=localTime();
  initialArtist=controls.artist.value;initialDate=controls.publish_date.value;
  render();
 }
 byId('albumMode').onclick=()=>{mode('album');open(filter.value.startsWith('album:')?filter.value.slice(6):'')};
 controls.files_input.onchange=()=>{
  for(const file of [...controls.files_input.files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}))){
   if(!tracks.some(t=>t.file?.name===file.name&&t.file.size===file.size))tracks.push({file,title:file.name.replace(/\.[^.]+$/,'')});
  }
  controls.files_input.value='';controls.files_input.dispatchEvent(new Event('studio:reset'));render();
 };
 controls.cover_file.onchange=()=>cover='';
 batch.onsubmit=async e=>{
  e.preventDefault();if(saving)return;
  const album=controls.album.value.trim();
  if((!tracks.length&&!removed.length)||!album||tracks.some(t=>!t.title.trim()))return setAdminNotice('请补全专辑和曲目。','error');

  if(records().some(t=>read(t).album===album&&![...tracks,...removed].some(r=>r.id===t.id)))return setAdminNotice('已有同名专辑，请从列表打开后追加。','error');
  const artist=controls.artist.value.trim();
  const date=controls.publish_date.value;
  const coverFile=controls.cover_file.files[0];
  saving=true;
  const locked=[...document.querySelectorAll('button,input,select,textarea')].filter(el=>!el.disabled);
  locked.forEach(el=>el.disabled=true);
  try{
   if(coverFile)validateAsset("covers",coverFile);
   for(const t of tracks)if(t.file&&!t.audio_url)validateAsset("audio",t.file);
   if(!cover&&coverFile)cover=(await uploadPublicAsset({bucket:STORAGE_BUCKETS.covers,file:coverFile,folder:'music-covers',baseName:album})).url;
   for(const [i,t] of tracks.entries()){
    setAdminNotice('保存 '+(i+1)+' / '+tracks.length);
    if(!t.audio_url&&t.file)t.audio_url=(await uploadPublicAsset({bucket:STORAGE_BUCKETS.audio,file:t.file,folder:'tracks',baseName:t.title})).url;
    const info=t.id?read(t):{};
    const row=await saveMusicItem({...t,title:t.title.trim(),artist:t.id&&artist===initialArtist?t.artist:artist,
     cover_image_url:coverFile?cover:t.cover_image_url||cover,
     publish_date:date&&(!t.id||date!==initialDate)?new Date(date).toISOString():t.publish_date,
     sort_order:i+1,is_published:controls.is_published.indeterminate?!!t.is_published:controls.is_published.checked});
    Object.assign(t,row);
    meta('music:'+row.id,{...info,album,original:controls.original.indeterminate?!!info.original:controls.original.checked});
   }
   for(const track of removed)meta('music:'+track.id,{...read(track),album:''});
   await reload();filter.value='album:'+album;mode('items');setAdminNotice('专辑已保存','success');
  }catch(err){setAdminNotice('已处理的曲目会保留，可重试。'+err.message,'error')}
  finally{saving=false;locked.forEach(el=>el.disabled=false)}
 };
 return {open};
}
