import { initFloatingMusicPlayer } from "../js/components/floating-music-player.js?v=20260609-flow";

const asset = name => new URL("./turntable/" + name, import.meta.url).href;
const position = (x,y,w) => `style="--x:${x/9}%;--y:${y/5.56}%;--w:${w/9}%"`;
const image = (name,x,y,w,cls="") => `<img class="deck-layer ${cls}" ${position(x,y,w)} src="${asset(name+".svg")}" alt="" draggable="false">`;
const key = (name,label,x,y,w) => `<button class="deck-layer deck-key deck-${name}" ${position(x,y,w)} type="button" aria-label="${label}" disabled><img alt="" src="${asset(name+".svg")}"></button>`;

export const deckMarkup = `
<section class="record-deck record-turntable" data-design-id="latest" aria-label="音乐播放器">
  <div class="deck-panel">
    <div class="deck-machine">
      ${image("platter",23,3,484)}
      <div class="deck-layer deck-disc" ${position(40,20,450)} aria-hidden="true">
        <img alt="" src="${asset("vinyl.svg")}"><img class="deck-label" alt="" src="${asset("label.webp")}">
      </div>
      ${image("reflection",40,20,450)}
      ${image("hub",245,225,40)}
      <i class="deck-layer deck-mark" ${position(262,11,6)}></i>
      ${image("bearing",461,14,124)}
      ${image("arm",0,0,900,"deck-arm")}
    </div>
    <div class="deck-layer deck-info" ${position(617,55,249)}>
      <span>33⅓ RPM</span><h3>正在读取音乐</h3><p></p>
    </div>
    <div class="deck-layer deck-volume" ${position(643,185,180)}>
      <img src="${asset("scale.svg")}" alt="">
      <div class="deck-knob" tabindex="0" role="slider" aria-label="音量" aria-valuemin="0" aria-valuemax="100">
        <img src="${asset("dial.svg")}" alt=""><i class="deck-tick"></i>
      </div>
      <button class="deck-minus" type="button" aria-label="降低音量">−</button>
      <button class="deck-plus" type="button" aria-label="提高音量">+</button>
      <button class="deck-mute" type="button" aria-label="静音" aria-pressed="false">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M2 12h6l9-8v24l-9-8H2Z"/><path class="deck-waves" d="M21 10Q27 16 21 22M25 6Q35 16 25 26" stroke="currentColor" stroke-width="2" fill="none"/></svg>
      </button>
    </div>
    <div class="deck-controls">${key("prev","上一首",550,366,78)}${key("play","播放",654,364,99)}${key("next","下一首",777,366,78)}</div>
    <div class="deck-layer deck-seek" ${position(78,507,745)}><span>0:00</span><input type="range" min="0" max="1" value="0" step="0.01" aria-label="播放进度" disabled><span>0:00</span></div>
  </div>
</section>`;

const turnSpeed = 2 * Math.PI / 1.8;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const clock = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2,"0");

function bindRotation(element, signal, { start, delta, end }) {
  let gesture;
  function polar(event) {
    const {x,y,radius} = gesture;
    const dx=event.clientX-x, dy=event.clientY-y;
    return Math.hypot(dx,dy)<radius*.16 ? null : Math.atan2(dy,dx);
  }
  element.addEventListener("pointerdown", event => {
    if (event.button !== 0 || gesture) return;
    const box=element.getBoundingClientRect();
    gesture={id:event.pointerId,x:box.left+box.width/2,y:box.top+box.height/2,radius:box.width/2};
    gesture.angle=polar(event);
    element.setPointerCapture(event.pointerId);
    start?.();
  },{signal});
  element.addEventListener("pointermove", event => {
    if (gesture?.id !== event.pointerId) return;
    const angle=polar(event);
    if (angle !== null && gesture.angle !== null) {
      const turn=angle-gesture.angle;
      delta(Math.atan2(Math.sin(turn),Math.cos(turn)));
    }
    gesture.angle=angle;
  },{signal});
  element.addEventListener("lostpointercapture", event => {
    if (gesture?.id !== event.pointerId) return;
    gesture=undefined;
    end?.();
  },{signal});
}

export async function mountDeck(deck, signal) {
  const player=await initFloatingMusicPlayer();
  if (signal.aborted) return;
  const {audio, step, button}=player;
  const find = selector => deck.querySelector(selector);
  const disc=find(".deck-disc"), arm=find(".deck-arm"), knob=find(".deck-knob");
  const toggle=find(".deck-play"), range=find("input"), mute=find(".deck-mute");
  const [elapsed,total]=deck.querySelectorAll(".deck-seek span");
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  let angle=0, velocity=0, previous=0, frame=0, dragging=false, resume=false, scratchingTime=0;
  const duration=()=>Number.isFinite(audio.duration) ? audio.duration : 0;

  function progress() {
    const end=duration(), time=dragging ? scratchingTime : (audio.currentTime || 0);
    range.disabled=!end;
    range.max=end || 1;
    range.value=time;
    range.style.setProperty("--progress", (end ? time/end*100 : 0)+"%");
    elapsed.textContent=clock(time);
    total.textContent=clock(end);
    const radius=209-100*(end ? clamp(time/end,0,1) : 0);
    const d=Math.hypot(258,169), l=Math.hypot(134,281);
    const armAngle=Math.atan2(169,-258)-Math.acos((d*d+l*l-radius*radius)/(2*d*l))-Math.atan2(281,-134);
    arm.style.transform=`rotate(${armAngle}rad)`;
  }

  function turn(now) {
    frame=0;
    const dt=previous ? Math.min(.05,(now-previous)/1000) : 0;
    previous=now;
    const target=audio.paused || audio.ended ? 0 : turnSpeed;
    velocity+=(target-velocity)*(1-Math.exp(-dt/.16));
    angle+=velocity*dt;
    disc.style.rotate=angle+"rad";
    if (target || velocity>.005) schedule();
  }

  function stop() { cancelAnimationFrame(frame); frame=0; previous=0; }
  function schedule() {
    if (!frame && !signal.aborted && !dragging && !motion.matches && !document.hidden) {
      frame=requestAnimationFrame(turn);
    }
  }
  function paint() {
    const track=player.track;
    find(".deck-info h3").textContent=audio.error ? "暂无可播放音乐" : track.title || "未命名歌曲";
    find(".deck-info p").textContent=audio.error ? "" : track.artist || "";
    const playing=dragging ? resume : !audio.paused && !audio.ended;
    toggle.querySelector("img").src=asset(playing ? "pause.svg" : "play.svg");
    toggle.setAttribute("aria-label",playing ? "暂停" : "播放");
    toggle.disabled=Boolean(audio.error);
    progress();
    schedule();
  }
  function volume() {
    knob.setAttribute("aria-valuenow",Math.round(audio.volume*100));
    find(".deck-tick").style.rotate=(audio.volume*270-135)+"deg";
    mute.setAttribute("aria-pressed",String(audio.muted));
    mute.setAttribute("aria-label",audio.muted ? "取消静音" : "静音");
    find(".deck-waves").style.opacity=audio.muted || !audio.volume ? 0 : 1;
  }
  function setVolume(value) { audio.volume=clamp(value,0,1); }
  function seek(value) { if(duration()) audio.currentTime=clamp(value,0,duration()); }

  bindRotation(disc,signal,{
    start() {
      resume=!audio.paused && !audio.ended;
      scratchingTime=audio.currentTime || 0;
      dragging=true;
      velocity=0;
      stop();
      if (resume) audio.pause();
    },
    delta(radians) {
      angle+=radians;
      disc.style.rotate=angle+"rad";
      scratchingTime=clamp(scratchingTime+radians/turnSpeed,0,duration());
      seek(scratchingTime);
      progress();
    },
    end() {
      dragging=false;
      if (resume) audio.play().catch(paint);
      paint();
    }
  });
  bindRotation(knob,signal,{delta:radians=>setVolume(audio.volume+radians/(1.5*Math.PI))});
  knob.addEventListener("wheel", event => {
    event.preventDefault();
    setVolume(audio.volume-Math.sign(event.deltaY)*.03);
  },{passive:false,signal});
  knob.addEventListener("keydown",event=>{
    const offsets={ArrowUp:.02,ArrowRight:.02,ArrowDown:-.02,ArrowLeft:-.02};
    if (!(event.key in offsets)) return;
    event.preventDefault();
    setVolume(audio.volume+offsets[event.key]);
  },{signal});
  mute.onclick=()=>{audio.muted=!audio.muted;};
  find(".deck-minus").onclick=()=>setVolume(audio.volume-.05);
  find(".deck-plus").onclick=()=>setVolume(audio.volume+.05);
  find(".deck-prev").onclick=()=>step(-1);
  find(".deck-next").onclick=()=>step(1);
  find(".deck-prev").disabled=find(".deck-next").disabled=false;
  toggle.onclick=()=>button.click();
  range.oninput=()=>{seek(range.valueAsNumber);progress();};
  for (const event of ["loadedmetadata","durationchange","play","pause","ended","error","loadstart"]) {
    audio.addEventListener(event,paint,{signal});
  }
  audio.addEventListener("volumechange",volume,{signal});
  audio.addEventListener("timeupdate",progress,{signal});
  document.addEventListener("visibilitychange",()=>document.hidden ? stop() : schedule(),{signal});
  motion.addEventListener("change",()=>motion.matches ? stop() : schedule(),{signal});
  signal.addEventListener("abort",()=>{
    stop();
    if (dragging && resume) audio.play().catch(()=>{});
  },{once:true});
  volume();
  paint();
}
