function mountZoeyCat(svg){
const ears=[0,1].map(i=>svg.querySelector('#ear-'+i)),eyes=[0,1].map(i=>svg.querySelector('#pupil-'+i))
const transitions=ears.flatMap(el=>Array.from(el.children,(path,j)=>{
const start=path.getAttribute('d'),end=el.getAttribute(j?'data-rough':'data-flat')
const re=/[-0-9]+/g,from=start.match(re).map(Number),to=end.match(re).map(Number)
return t=>{let k=0;path.setAttribute('d',start.replace(re,()=>{let i=k++;return (from[i]+(to[i]-from[i])*t).toFixed(1)}))}
}))
let prev=-1
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let x=0,y=18,a=0,X=x,Y=y,A=0,id=0,last=0
function tick(t){
const dt=Math.min(50,t-last||16);last=t
const f=motion.matches?1:1-Math.exp(-dt/74),g=motion.matches?1:1-Math.exp(-dt/110)
x+=(X-x)*f;y+=(Y-y)*f;a+=(A-a)*g
eyes.forEach(el=>el.setAttribute('transform','translate('+x+' '+y+')'))
if(Math.abs(prev-a)>.0002){transitions.forEach(fn=>fn(a));prev=a}
id=Math.abs(x-X)+Math.abs(y-Y)+Math.abs(A-a)*100>.025?requestAnimationFrame(tick):0}
function go(){if(visible && !editing() && !id){last=performance.now();id=requestAnimationFrame(tick)}}
let visible=false, pointer=null
const main=svg.closest('main')
const editing=()=>main?.hasAttribute('data-design-editing')
function move(e){
pointer={clientX:e.clientX,clientY:e.clientY}
if(!visible || editing())return
const m=svg.getScreenCTM();if(!m)return
const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
const dx=pt.x-400,dy=pt.y-263,r=Math.hypot(dx,dy)
X=20*dx/Math.max(165,r);Y=17*dy/Math.max(165,r)
const q=Math.max(0,Math.min(1,(550-Math.hypot(dx,pt.y-220))/250))
A=q*q*(3-2*q);go()}
function reset(){pointer=null;X=A=0;Y=18;go()}
const ac=new AbortController(),opts={signal:ac.signal,passive:true}
window.addEventListener('pointermove',move,opts);window.addEventListener('pointerdown',move,opts)
document.documentElement.addEventListener('pointerleave',reset,opts);window.addEventListener('blur',reset,opts)
window.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')reset()},opts)
function refresh(){
  if (!visible || editing()) {cancelAnimationFrame(id);id=0;return}
  if(pointer)move(pointer);else reset()
}
const visibility=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()})
visibility.observe(svg)
const observer=new MutationObserver(refresh)
if(main)observer.observe(main,{attributes:true,attributeFilter:['data-design-editing']})
window.addEventListener('scroll',refresh,opts)
window.addEventListener('resize',refresh,opts)
return ()=>{visibility.disconnect();observer.disconnect();ac.abort();cancelAnimationFrame(id)}
}
export {mountZoeyCat}