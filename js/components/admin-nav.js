const paths={
 dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 notes:'M4 4h16v13H9l-5 4z M8 9h8 M8 13h5',
 gallery:'M3 4h18v16H3z M3 17l6-6 5 5 3-3 4 4 M16 8h.5v.5H16z',
 music:'M9 17V6l11-3v13 M9 10l11-3 M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M20 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 posts:'M5 3h14v18H5z M9 8h6 M9 12h6 M9 16h4',
 plus:'M12 5v14 M5 12h14', signout:'M10 4H4v16h6 M9 12h12 M16 7l5 5-5 5',
 trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
 magic:'M10 4Q10 12 2 12Q10 12 10 20Q10 12 18 12Q10 12 10 4 M19 2v6 M16 5h6',
 folder:'M2 6h8l2 3h10v11H2z M2 10h20',back:'M20 12H4 M11 5l-7 7 7 7',
 up:'M5 15l7-7 7 7',down:'M5 9l7 7 7-7',
 export:'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',import:'M12 15V3 M7 8l5-5 5 5 M4 16v5h16v-5',
 edit:'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4'
};
export function icon(name){
 return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
}
export function iconize(button,name,label=button.textContent.trim()){
 button.title=label;
 button.setAttribute('aria-label',label);
 button.classList.add('icon-button');
 button.innerHTML=icon(name);
 const hint=document.createElement('span');
 hint.textContent=button.id==='scan'?'识别截图':label;
 hint.className=button.id==='adminSignOut'?'rail-label':'action-label';
 button.append(hint);
}
export function initAdminNavigation(){
 const nav=document.querySelector('#admin-nav');
 const brand=document.querySelector('.admin-topbar .brand');
 const wordmark=document.createElement('span');
 wordmark.className='rail-label';wordmark.textContent='Zoey';
 brand.append(wordmark);
 const active=location.pathname.split('/').pop().split('.')[0];
 for(const [id,label] of Object.entries({dashboard:'总览',notes:'碎碎念',gallery:'视觉',music:'音乐',posts:'文章'})){
  const page=id==='dashboard'?'index':id;
  const link=document.createElement('a');
  link.href=page+'.html';link.title=label;link.setAttribute('aria-label',label);
  if(page===(active||'index'))link.setAttribute('aria-current','page');
  link.innerHTML=icon(id);
  const caption=document.createElement('span');
  caption.className='rail-label';caption.textContent=label;
  link.append(caption);nav.append(link);
 }
 const actions={adminSignOut:'signout',createNewRecord:'plus',deleteRecord:'trash',deleteItem:'trash',
 deleteBackgroundMusicRecord:'trash',deleteReviewRecord:'trash',regenerateNoteTitle:'magic',galleryBack:'back'};
 for(const [id,name] of Object.entries(actions)){
  const button=document.getElementById(id);
  if(button)iconize(button,name);
 }
 document.querySelectorAll('[data-action="import-photos"]').forEach(button=>iconize(button,'folder'));
 const list=document.querySelector('#adminRecordList');
 if(list){
  const search=document.createElement('input');
  search.type='search';search.placeholder='搜索';search.setAttribute('aria-label','搜索内容');
  list.before(search);
  const filter=()=>{for(const row of list.children)row.hidden=!row.textContent.toLowerCase().includes(search.value.trim().toLowerCase())};
  search.oninput=filter;
  new MutationObserver(filter).observe(list,{childList:true});
 }
}

// Keep the native file input accessible and allow both dropping and keyboard selection.
export function uploadControls(){
 for(const input of document.querySelectorAll('label input[type=file]:not([hidden])')){
  const label=input.closest('label');
  const name=label.textContent.trim().replace('上传','').replace('新封面','封面');
  const area=document.createElement('div');
  const text=document.createElement('span');
  area.className='file-target';
  area.innerHTML=icon(input.accept.includes('audio')?'music':'gallery');
  input.setAttribute('aria-label',name);
  label.replaceChildren(area);area.append(text,input);
  function render(){
   const files=input.files;
   text.textContent=files.length>1?files.length+' 首':files[0]?.name||name;
   area.title=text.textContent;
  }
  input.addEventListener('change',render);
  input.form?.addEventListener('reset',()=>queueMicrotask(render));
  input.addEventListener('studio:reset',render);
  render();
 }
}
