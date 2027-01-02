import { getSupabaseClient } from "../lib/supabase-client.js";

// Trusted deployment origin only. Never accept a destination from URL parameters.
const SHARE_ORIGIN = "https://share.zoey-pages.workers.dev";
const dialog = document.querySelector("#articleShare");
const status = dialog.querySelector("output");
const field = dialog.querySelector("input");
const preview = dialog.querySelector("a");
let articleId;
let busy = false;

// Decode only trusted project objects. Re-encoding pixels discards EXIF and filenames.
export async function encodePhoto(src,origin) {
  if(new URL(src).origin!==origin) throw Error('unexpected source');
  const res=await fetch(src,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!res.ok || !/^image\/(jpeg|png|gif|webp)$/i.test(res.headers.get('content-type')?.split(';')[0])) throw Error('image');
  const blob=await res.blob();
  if(blob.size>20000000) throw Error('size');
  const image=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  try {
    const scale=Math.min(1,2200/Math.max(image.width,image.height));
    canvas.width=Math.max(1,Math.round(image.width*scale));
    canvas.height=Math.max(1,Math.round(image.height*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('encode')),'image/jpeg',.88));
  } finally { image.close(); canvas.width=canvas.height=1; }
}

function display(url = "") {
  field.value = url;
  field.hidden = preview.hidden = !url;
  if (url) preview.href = url;
  else preview.removeAttribute("href");
}

export function openShare(id, title) {
  if (busy) return;
  articleId = id;
  dialog.querySelector("h2").textContent = title || "独立分享";
  display();
  status.textContent = !id ? "请先保存文章。" : !SHARE_ORIGIN ? "尚未配置分享域名。" : "";
  dialog.querySelectorAll("[data-share]").forEach(b => b.disabled = !id || !SHARE_ORIGIN);
  dialog.showModal();
}

dialog.addEventListener("close", () => display());
dialog.addEventListener("click", async event => {
  const action = event.target.closest("[data-share]")?.dataset.share;
  if (!action || busy) return;
  if (action === "rotate" && !confirm("旧链接立即失效，并使用最新保存的文章生成新链接。继续吗？")) return;
  if (action === "revoke" && !confirm("撤销后，旧链接和图片地址均不可访问。继续吗？")) return;
  busy = true;
  display();
  status.textContent = "处理中，请稍候…";
  dialog.querySelectorAll("[data-share]").forEach(b => b.disabled = true);
  try {
    if (!SHARE_ORIGIN.startsWith("https://") || new URL(SHARE_ORIGIN).origin !== SHARE_ORIGIN) throw Error();
    const client=getSupabaseClient();
    const call=async (upload,file,index)=>{
      const {data:{session}}=await client.auth.getSession();
      if(!session) throw Error('session');
      const metadata=JSON.stringify({id:articleId,action,upload,index});
      const headers={Authorization:'Bearer '+session.access_token};
      let body=metadata;
      if(file){
        body=new FormData();
        body.append('metadata',metadata);
        body.append('photo',file,'photo.jpg');
      } else headers['Content-Type']='application/json';
      return fetch(SHARE_ORIGIN+'/manage/article',{
        method:'POST',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit',
        headers,body
      });
    };
    let res=await call();
    let result=await res.json();
    if(res.status===202){
      if(result.protocol!==2) {
        status.textContent='请先升级分享服务，再上传图片。';
        return;
      }
      try {
        for(const [i,src] of result.images.entries()){
          status.textContent='正在处理图片 '+(i+1)+' / '+result.images.length;
          const file=await encodePhoto(src,new URL(window.__ZOEY_SITE_CONFIG__.SUPABASE_URL).origin);
          const response=await call(result.upload,file,i);
          if(!response.ok || !(await response.json()).stored) throw Error('upload');
        }
      } catch {
        status.textContent='图片处理或上传失败，原分享未更改。';
        return;
      }
      // Do not delete on an ambiguous network failure after commit.
      res=await call(result.upload);
      result=await res.json();

    }
    if (!dialog.open) return;
    if (!res.ok) { status.textContent = result.error || "操作失败"; return; }
    if (result.revoked) { status.textContent = "已撤销分享"; return; }
    if (new URL(result.url).origin !== SHARE_ORIGIN || !/^\/s\/[a-f0-9]{64}\/$/.test(new URL(result.url).pathname)) throw Error();
    display(result.url);
    status.textContent = action === "update" ? "快照已更新，原链接不变。" : "链接已就绪";
    if (action !== "update" && action !== "preview") {
      try { await navigator.clipboard.writeText(result.url); status.textContent = "已复制分享链接"; }
      catch { field.select(); status.textContent = "请手动复制已选中的链接。"; }
    }
    if (action === "preview") preview.click();
  } catch {
    status.textContent = "无法连接分享服务，请检查域名、登录状态和网络。";
  } finally {
    busy = false;
    dialog.querySelectorAll("[data-share]").forEach(b => b.disabled = false);
  }
});
