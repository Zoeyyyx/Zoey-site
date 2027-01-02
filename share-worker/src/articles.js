import {parseFragment} from 'parse5';
import {marked} from 'marked';
import katex from 'katex';

export const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const allowed = new Set('p div section article span h1 h2 h3 h4 h5 h6 br hr blockquote pre code strong b em i u s del mark sub sup ul ol li dl dt dd figure figcaption table thead tbody tfoot tr th td caption ruby rt math mrow mn mi mo mtext mfrac msup msub msubsup msqrt mroot munder mover munderover mtable mtr mtd'.split(' '));
const remove = new Set('script style iframe template object embed video audio picture-source svg form header footer address nav aside noscript annotation'.split(' '));
const urls = /(?:https?:\/\/|www\.|\/\/)[^\s<>"，。]+|[\w.+-]+@[\w.-]+|[\w-]+(?:\.[\w-]+)*\.(?:io|co|com|net|org|cn|dev|app|me)(?:\/[^\s，。]*)?|\/(?:Zoey-site|storage|images|assets|articles)\/\S*|[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}/gi;

export function snapshot(record,env) {
  const forbidden = [new URL(env.ADMIN_ORIGIN).hostname,new URL(env.SUPABASE_URL).hostname]
    .flatMap(host=>[host,host.split('.')[0]]).concat(['github.io','supabase','zoey-site']);
  const clean = value => {
    let s=value.replace(urls,'');
    for(const term of forbidden) s=s.replaceAll(new RegExp(term.replace(/[.*+?^$()|[\]\\]/g,'\\$&'),'gi'),'');
    return s;
  };
  const images=[];
  function image(url) {
    if(!url) return '';
    let i=images.indexOf(url);
    if(i<0) i=images.push(url)-1;
    if(i>=40) throw Error('too many images');
    return '<img src="./'+i+'" loading="lazy" alt="">';
  }
  function text(s,plain) {
    const value=clean(s);
    if(plain) return escape(value);
    return value.split(/(\$\$[\s\S]+?\$\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|\$[^$\n]+\$)/g).map((part,i)=>{
      if(i%2===0 || part.length>2048) return escape(part);
      const n=part.startsWith('$')&&!part.startsWith('$$')?1:2;
      try {
        // Rebuild even generated MathML through the same closed vocabulary.
        const math=katex.renderToString(part.slice(n,-n),{output:'mathml',trust:false,maxExpand:100,maxSize:10});
        return walk(parseFragment(math),true);
      } catch {return escape(part)}
    }).join('');
  }
  function walk(node,plain=false,depth=0) {
    if(depth>80) throw Error('depth');
    const tag=node.tagName;
    if(node.nodeName==='#text') return text(node.value,plain);
    const attr=name=>node.attrs?.find(a=>a.name===name)?.value;
    if(remove.has(tag)||attr('hidden')!=null||/author|byline|avatar|profile|signature|social/i.test(attr('class')||''))return '';
    if(tag==='img') return image(attr('src'));
    if(tag==='br'||tag==='hr')return '<'+tag+'>';
    const inside=(node.childNodes||[]).map(c=>walk(c,plain||tag==='code'||tag==='pre'||tag==='math',depth+1)).join('');
    return allowed.has(tag)?'<'+tag+'>'+inside+'</'+tag+'>':inside;
  }
  const src=record.body.trim();
  if(src.length>400000)throw Error('size');
  const root=parseFragment(/^<[a-z]/i.test(src)?src:marked.parse(src,{breaks:true}));
  const html=image(record.cover)+walk(root);
  const title=clean(record.title);
  const visible=(title+html.replace(/<[^>]*>/g,'')).normalize('NFKC').replace(/[\s\u200b-\u200f]/g,'').toLowerCase();
  if(forbidden.some(x=>visible.includes(x))) throw Error('identity');
  return {html,title,images};
}
