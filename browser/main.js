import {createComposer} from './composer.js';
import {fly} from './free.js';
import {length,events,replay,controlStart,clamp} from './flight.js';
import {createLiveAudio} from './sound.js';

const $=id=>document.getElementById(id);
const renderMode=new URL(location.href).searchParams.has('capture');
const canvas=$('output'),video=$('source'),audio=createLiveAudio();
let activeView='split',flight=null,paused=false,muted=true,speed=1,dirty=true,drag=null;
let lastTime=0,toastTimer,openPlaying=false,shown;
const keys=new Set(),look={yaw:0,pitch:0};
const isTouch=matchMedia('(pointer: coarse)').matches;
const stamps=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(1).padStart(4,'0');
function toast(text,ms=2500){$('toast').hidden=false;$('toast').textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,ms)}
function fail(e){window.appError=String(e?.stack||e);console.error(e);$('loading').hidden=false;$('loading').textContent='Flight player failed to start. '+(e?.message||e)}
window.addEventListener('unhandledrejection',e=>fail(e.reason));
// iPhone Safari can hold back video data until playback starts. Muted inline playback needs no tap; when the system
// refuses it anyway (Low Power Mode), the loading label asks for a tap and the first tap starts it.
function videoLoaded(){
  const broken=()=>new Error('The flight video could not be loaded. Reload the page to try again.');
  if(video.readyState>=2)return Promise.resolve();
  if(video.error)return Promise.reject(broken());
  return new Promise((ok,bad)=>{
    const taps=['pointerup','touchend','click'],label=$('loading').querySelector('strong');
    let slow,attempt=0;
    const arm=()=>{clearTimeout(slow);slow=setTimeout(()=>{if(label.textContent==='Preparing the flight')label.textContent='Still loading the flight video…'},10000)};
    // Only the newest play() call may ask for a tap: one tap fires several of the events below.
    const nudge=()=>{if(renderMode)return;const mine=++attempt;video.play().catch(e=>{if(e.name==='NotAllowedError'&&mine===attempt){clearTimeout(slow);label.textContent='Tap to start the flight'}})};
    const tap=()=>{if(label.textContent==='Tap to start the flight'){label.textContent='Preparing the flight';arm()}nudge()};
    const settle=()=>{clearTimeout(slow);for(const t of taps)removeEventListener(t,tap,true)};
    video.addEventListener('loadeddata',()=>{settle();video.pause();ok()},{once:true});
    video.addEventListener('error',()=>{settle();bad(broken())},{once:true});
    for(const t of taps)addEventListener(t,tap,true);
    arm();nudge();
  });
}
async function boot(){
  await videoLoaded();
  const app=createComposer(canvas,video);
  window.flightLab={...app,status:()=>({view:activeView,mode:flight?'free':'replay',time:shown?.t,position:shown&&[shown.x,shown.y,shown.z],paused,muted,speed,controls:[...keys],phase:shown?.phase,stats:app.world.renderer.info.render})};
  if(renderMode){$('loading').hidden=true;window.ready=true;return}
  function resize(){
    const {width,height}=$('stage').getBoundingClientRect();
    const ratio=Math.min(devicePixelRatio||1,1.6,1920/width,1152/height);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);dirty=true;
  }
  const observer=new ResizeObserver(resize);observer.observe($('stage'));resize();
  function setView(view){
    if(flight&&view==='split')return;
    activeView=view;look.yaw=look.pitch=0;dirty=true;
    for(const b of $('views').children){
      b.setAttribute('aria-pressed',b.dataset.view===view);
      b.disabled=!!flight&&b.dataset.view==='split';
    }
  }
  function playback(stop){
    paused=stop;
    if(!flight&&!stop)video.play().catch(e=>{if(e.name!=='AbortError')playback(true)});
    else video.pause();
    audio.mute(muted||paused);
    $('play').setAttribute('aria-label',paused?'Play':'Pause');
    $('play').querySelector('path').setAttribute('d',paused?'M6 3v18l15-9Z':'M6 4h4v16H6zm8 0h4v16h-4z');
    dirty=true;
  }
  function jump(t){video.currentTime=clamp(t,0,length);dirty=true}
  function freeMode(enter){
    keys.clear();flight=enter?controlStart():null;
    $('lab').classList.toggle('free',enter);$('touch').hidden=!(enter&&isTouch);
    $('pilot').innerHTML=enter?'Replay <span>↩</span>':'Take control <span>↗</span>';
    $('timeline').hidden=$('rate').hidden=enter;$('instructions').hidden=!enter;
    $('seek').disabled=enter;
    if(enter){
      setView(activeView==='chase'?'chase':'cockpit');
      toast(isTouch?'Auto-hovering · follow the arrow to the pad':'Hold W to fly forward  ·  Space to climb',isTouch?4200:2500);
    }else{setView('split');jump(0)}
    playback(false);
  }
  function restart(){
    if(flight){flight=controlStart();look.yaw=look.pitch=0;keys.clear()}else jump(0);
    playback(false);
  }
  function sound(){
    muted=!muted;
    if(!muted)audio.enable().then(()=>audio.mute(paused||muted)).catch(()=>{toast('Audio unavailable');muted=true});
    else audio.mute(true);
    $('sound').setAttribute('aria-label',muted?'Enable audio':'Mute audio');
    $('speaker').setAttribute('d',muted?'m16 9 6 6m0-6-6 6':'M15 8q4 4 0 8m3-11q7 7 0 14');
  }
  function speedCycle(){speed=speed===1?.5:speed===.5?.25:1;video.playbackRate=speed;$('rate').textContent=speed+'×'}
  $('play').onclick=()=>playback(!paused);$('sound').onclick=sound;$('restart').onclick=restart;
  $('rate').onclick=speedCycle;$('pilot').onclick=()=>freeMode(!flight);
  for(const b of $('views').children)b.onclick=()=>setView(b.dataset.view);
  if(!($('lab').requestFullscreen&&document.fullscreenEnabled))$('expand').hidden=true;
  $('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await $('lab').requestFullscreen()}catch{toast('Full screen isn’t available in this browser')}};
  $('help').onclick=()=>{openPlaying=!paused;playback(true);keys.clear();$('info').showModal()};
  $('dismiss').onclick=()=>$('info').close();$('info').onclose=()=>{if(openPlaying)playback(false)};
  $('seek').max=length;
  $('seek').oninput=e=>jump(+e.target.value);
  for(const [at,name] of events){
    const button=document.createElement('button');button.style.left=(100*at/length)+'%';
    button.textContent=name;button.dataset.at=at;button.onclick=()=>jump(at>0 ? at+.012 : 0);$('markers').appendChild(button);
  }
  const pilotKeys=['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','KeyE','KeyQ','KeyF'];
  const alias={ArrowUp:'KeyW',ArrowLeft:'KeyA',ArrowDown:'KeyS',ArrowRight:'KeyD',ShiftRight:'ShiftLeft'};
  addEventListener('keydown',e=>{
    if($('info').open||e.metaKey||e.ctrlKey||e.altKey)return;
    const k=alias[e.code]||e.code;
    if(flight&&pilotKeys.includes(k)){e.preventDefault();keys.add(k);return}
    if(e.repeat)return;
    const bindings={Digit1:()=>setView('split'),Digit2:()=>setView('cockpit'),Digit3:()=>setView('chase'),
      KeyP:()=>freeMode(!flight),KeyR:restart,KeyM:sound,KeyK:()=>playback(!paused),Space:()=>playback(!paused)};
    if(bindings[k]){e.preventDefault();bindings[k]()}
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();jump(video.currentTime+(e.code==='ArrowLeft'?-.5:.5))}
  });
  addEventListener('keyup',e=>keys.delete(alias[e.code]||e.code));addEventListener('blur',()=>{keys.clear();drag=null});
  for(const b of $('touch').querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);b.classList.add('pressed')};
    b.onlostpointercapture=()=>{keys.delete(b.dataset.key);b.classList.remove('pressed')};
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY}};
  canvas.onpointermove=e=>{
    if(!drag)return;
    const cap=activeView==='chase'?3.15:.64;
    look.yaw=clamp(look.yaw-(e.clientX-drag.x)*.005,-cap,cap);
    look.pitch=clamp(look.pitch-(e.clientY-drag.y)*.003,-.4,.4);drag={x:e.clientX,y:e.clientY};dirty=true;
  };
  canvas.onlostpointercapture=()=>{drag=null;dirty=true};
  video.addEventListener('seeked',()=>dirty=true);
  video.addEventListener('ended',()=>{if(!flight&&!paused){jump(0);playback(false)}});
  function animate(now){
    const dt=clamp((now-lastTime)/1000,0,.075);lastTime=now;
    if(!flight&&!paused&&video.currentTime>=length&&!video.seeking)jump(0);
    if(!drag&&(Math.abs(look.yaw)+Math.abs(look.pitch)>.0001)){
      const gain=Math.exp(-8*dt);look.yaw*=gain;look.pitch*=gain;dirty=true;
    }
    if(!paused||dirty){
      dirty=false;
      if(flight&&!paused)fly(flight,keys,dt,app.world.site);
      const s=flight||replay(video.currentTime);
      s.view=activeView;s.keys=[...keys];shown=s;
      app.draw(s,{look});audio.update(s);
      $('clock').textContent=flight?stamps(s.t):stamps(s.t)+'  /  '+stamps(length);
      $('phase').textContent=s.phase;
      $('readouts').textContent='SIM  ·  '+Math.round(s.speed*3.6)+' km/h  ·  '+s.altitude.toFixed(1)+' m';
      if(!flight){
        $('seek').value=s.t;$('progress').style.width=(100*s.t/length)+'%';
        for(const b of $('markers').children)b.classList.toggle('current',b.textContent.toUpperCase()===s.phase);
      }
    }
    requestAnimationFrame(animate);
  }
  await app.seek(.74);
  $('lab').classList.remove('loading');
  for(const el of $('lab').querySelectorAll('header button, footer button, #seek'))el.disabled=false;
  setView('split');playback(false);$('loading').hidden=true;
  window.ready=true;animate(performance.now());
}
boot().catch(fail);
