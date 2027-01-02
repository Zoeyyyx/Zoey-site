import {escape} from './articles.js';
export function render({title,html}) {
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>
<style>
body{background:white;color:#303640;margin:auto;padding:32px 22px 70px;max-width:720px;font:17px/1.85 Georgia,"Songti SC","SimSun",serif;overflow-wrap:anywhere}
header{display:flex;align-items:center;gap:10px;color:#2455d6;font:22px Georgia}header svg{width:36px;height:36px}
h1,h2,h3,h4{color:#14171c;font-family:system-ui,sans-serif;font-weight:600;line-height:1.45;margin:1.8em 0 .6em}
h1{font-size:clamp(28px,5vw,36px);margin:48px 0 32px}h2{font-size:1.35em}h3{font-size:1.15em}
p{margin:1.2em 0}p:not(:has(br,img)){text-indent:2em}img{display:block;max-width:100%;max-height:76vh;margin:22px auto;border-radius:6px}
figure{margin:1.5em 0}figcaption{font:14px system-ui;color:#707985;text-align:center}
blockquote,pre{margin:1.5em 0;background:#f7f9fc;padding:12px 20px;border-radius:6px}
table,pre{display:block;overflow:auto}td,th{padding:6px;border-bottom:1px solid #e9edf2}
math{max-width:100%;overflow:auto}a{display:grid;place-items:center;width:56px;height:56px;margin:44px auto;color:#303640;border-radius:10px}a:hover{background:#edf3ff}
</style><body id="top"><header><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 1280" width="512" height="512">
<title>Zoey Z</title>
<g fill="none" stroke="#1039B6" stroke-width="32" stroke-linejoin="miter" stroke-miterlimit="6">
<path d="M874 384H145L285 174H929L847 491L1112 395L703 787C678 811 657 820 628 820A68 68 0 1 0 668.8 942.4C691.2 925.6 709 920 739 920H1135L1019 1094H112L737 384"/>
<path stroke-width="20" d="M250 226.5H915M215 279H902M180 331.5H888"/>
<path stroke-width="20" d="M112 1094L564.85 913.21"/>
</g>
<path fill="#FFBA00" d="M963 172L1150 348L895 440Z"/>
</svg>
 Zoey</header><main><h1>${escape(title)}</h1>${html}</main><a href="#top" aria-label="回到顶部"><svg width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M13 24V3M4 12l9-9 9 9"/></svg></a></body></html>`;
}

