// Directory handles are local and read-only. Request access only on a user gesture.
async function directory(key,handle){
 const db=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('zoey-studio-folders',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('folders');
  open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
 });
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('folders',handle?'readwrite':'readonly');
   const store=tx.objectStore('folders');
   const req=handle?store.put(handle,key):store.get(key);
   tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
  });
 }finally{db.close()}
}
export function bindFolders(button,read,notify){
 let key,selected;
 button.onclick=async()=>{
  const handle=selected;
  if(!handle)return;
  try{
   if(await handle.requestPermission({mode:'read'})==='granted'&&selected===handle)await read(handle);
  }catch{notify('目录不可用，请重新选择。')}
 };
 function show(handle){
  selected=handle;button.hidden=!handle;button.title=handle?.name||'';
 }
 return {
  async open(id){
   key=id;show(null);
   if(!id)return;
   const handle=await directory(id).catch(()=>null);
   if(key===id&&!selected)show(handle);
  },
  choose(handle){show(handle)},
  async save(id){
   key=id;
   if(selected)await directory(id,selected).catch(()=>notify('浏览器无法记住该目录。'));
  }
 };
}
