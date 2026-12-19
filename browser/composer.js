import {createWorld} from './world.js';
import {clamp,cropCenter,curve,smooth,length,cut,sourceStart,film,events,replay} from './flight.js';
const scale=curve([[2,1.02],[3.25,1.04],[4.7,1.08],[6,1.1],[7.3,1.04],[8.6,1],[9.35,1],[10.18,1.34],[11.53,1.28],[12.63,1.3],[14.85,1.2]]);
const vertical=curve([[2,.75],[4.4,.78],[5.6,.58],[6.8,.42],[8.65,.14],[9.35,.085],[10.4,.32],[11.5,.63],[12.6,.67],[15.6,.72]]);
const mono='Menlo, Consolas, monospace', sans='"Helvetica Neue",Arial,sans-serif';
const splitColor='#ff5946';
function caption(c,str,x,y,px,color='#f1f5f9',weight=600,align='left',family=sans,spacing=0){
  c.font=weight+' '+px+'px '+family;c.textBaseline='middle';c.fillStyle=color;c.textAlign=align;
  c.letterSpacing=spacing+'px';c.fillText(str,x,y);c.letterSpacing='0px';
}
function bar(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function fade(c,x,y,w,h,top=0,bottom=.75){
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,'rgba(0,2,5,'+top+')');g.addColorStop(1,'rgba(0,2,5,'+bottom+')');
  bar(c,x,y,w,h,g);
}
function label(c,x,y,w,h,title,color,k,post){
  const a=post?26*k:Math.max(12,15*k),inset=Math.min(w*.047,32*k);
  fade(c,x,y,w,a*3.75,.58,0);
  c.save();c.shadowColor='#000';c.shadowBlur=7*k;
  const cy=y+inset*.8+a*.55;
  const fSize=Math.min(a,w/(title.length*.7+4));
  bar(c,x+inset,cy-fSize*.48,Math.max(2,k*4),fSize*.93,color);
  caption(c,title,x+inset+fSize*.61,cy,fSize,'#f8fafc',610,'left',sans,.8*k);
  c.restore();
}
// Follow the measured canopy in a separate view while keeping the ramp intact.
// The inset uses the same decoded source frame. Coordinates refer to the 1080p calibration.
const detailTrack=[[2.1, 958, 801], [2.7, 960, 809], [3.25, 966, 814], [3.75, 987, 815], [4.12, 1009, 809], [4.3377, 1021.2, 792.0], [4.5045, 1030.4, 778.1], [4.6713, 1039.4, 758.1], [4.8382, 1046.2, 736.8], [5.005, 1051.7, 713.0], [5.1718, 1056.2, 688.4], [5.3387, 1059.6, 662.9], [5.5055, 1061.9, 637.3], [5.6723, 1063.3, 612.3], [5.8392, 1064.1, 587.7], [6.006, 1063.9, 563.9], [6.1728, 1063.4, 540.3], [6.3397, 1062.4, 517.0], [6.5065, 1060.6, 494.5], [6.6733, 1058.3, 471.7], [6.8402, 1055.3, 449.1], [7.007, 1051.9, 426.3], [7.1738, 1047.7, 403.6], [7.3407, 1042.7, 380.9], [7.5075, 1037.0, 358.4], [7.6743, 1030.0, 335.9], [7.8412, 1021.9, 314.4], [8.008, 1012.2, 294.3], [8.1748, 1001.4, 273.2], [8.3417, 989.1, 250.7], [8.5085, 975.0, 226.8], [8.6753, 959.8, 200.6], [8.8422, 943.0, 171.9], [9.009, 924.7, 143.0], [9.1758, 905.2, 112.2], [9.36, 889, 100]];
const focusX=curve(detailTrack.map(([t,x])=>[t,x]));
const focusY=curve(detailTrack.map(([t,,y])=>[t,y]));
function detail(c,video,t,x,y,w,h){
  const strength=smooth(2.59,2.98,t)*(1-smooth(8.36,9.02,t));
  if(strength<=0 || w/h<.77)return;
  const k=Math.min(w/960,h/968),size=310*k,px=x+32*k,py=y+h*.425-size*.45;
  const sw=video.videoWidth/1920;
  const span=(151+24*smooth(3.22,4.7,t))*sw;
  c.save();c.globalAlpha=strength;
  plate(c,px-4*k,py-4*k,size+8*k,size+60*k,'#222d37');
  c.save();c.beginPath();c.roundRect(px,py,size,size,8*k);c.clip();
  c.drawImage(video,focusX(t)*sw-span/2,focusY(t)*sw-span/2,span,span,px,py,size,size);
  c.restore();
  caption(c,'DETAIL',px+size/2,py+size+28*k,34*k,'#edf5f9',650,'center',sans,2*k);
  c.restore();
}
function drawTape(c,video,sourceT,x,y,w,h,hook=false,post=false){
  if(!video.videoWidth||video.readyState<2){bar(c,x,y,w,h,'#05070a');return}
  const tw=video.videoWidth, th=video.videoHeight;
  const wide=hook?0:1-smooth(8.3,9.45,sourceT);
  const zoom=hook?scale(sourceT)*1.45:1+(scale(sourceT)-1)*(1-wide);
  const ch=Math.min(th,tw*h/w)/zoom,cw=ch*w/h;
  const cx=clamp(cropCenter(sourceT)*tw-(.5+.115*wide)*cw,0,tw-cw);
  const cy=clamp(vertical(sourceT)*th-ch/2,0,th-ch);
  const headroom=smooth(7.35,9.1,sourceT)*(1-smooth(9.75,10.27,sourceT))*(hook?.14:.075);
  if(headroom>0)bar(c,x,y,w,h*headroom+1,'#000');
  c.drawImage(video,cx,cy,cw,ch*(1-headroom),x,y+h*headroom,w,h*(1-headroom));
  if(post&&!hook)detail(c,video,sourceT,x,y,w,h);
}
// Editorial information lives outside the source image. The clock is the
// original film time, common to both panels and to the measurement ledger.
function phaseAt(t){
  if(t<3.95)return 'FROM THE START';
  if(t<5.34)return 'UP THE RAMP';
  if(t<6.13)return 'VERTICAL';
  if(t<8.20)return 'STILL CLIMBING';
  if(t<9.41)return 'INVERTED';
  if(t<10.65)return 'AIRBORNE ROLL';
  if(t<12.66)return 'SLOWING THE FALL';
  if(t<13.98)return 'IN THE VAPOR';
  return 'ROLLING OUT';
}
function strip(c,s,k){
  c.save();c.scale(k,k);
  bar(c,0,0,1920,112,'#090e14');
  bar(c,0,109,1920,3,'#363e49');
  bar(c,42,35,7,43,'#dce6ee');
  caption(c,'TESLA FILM',73,58,49,'#fafcfe',700);
  const hook=s.edit==='hook';
  caption(c,hook?'Flying Roadster':phaseAt(s.sourceT),922,hook?57:36,hook?65:45,'white',690,'center',sans,hook?-1.7:.8);
  if(!hook)caption(c,'FILM  '+s.sourceT.toFixed(1)+' s',922,85,34,'#adbecd',600,'center',sans,1);
  bar(c,1319,20,7,72,splitColor);
  caption(c,'MY COCKPIT REBUILD',1346,36,46,'#fff',700);
  caption(c,'Motion estimated from video',1346,83,36,'#f8b49f',550);
  if(!hook)bar(c,0,108,1920*clamp((s.t-cut.offset)/cut.split),4,splitColor);
  c.restore();
}
function plate(c,x,y,w,h,fill='#05090fea'){
  c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,12);c.fill();
}
function pilotGraphics(c,s,k){
  c.save();c.scale(k,k);
  const landing=!!s.landing;
  const on=s.keys||[];
  fade(c,0,0,1920,240,.83,0);
  plate(c,45,40,660,76);
  bar(c,66,60,8,37,landing?'#69eed3':splitColor);
  caption(c,landing?'LANDED ON TARGET':'MY FREE-FLIGHT SIM',96,80,50,landing?'#88f4db':'#fff',700);
  if(s.t<1.7){
    c.save();c.globalAlpha=1-smooth(1.36,1.7,s.t);
    plate(c,842,36,1028,159,'#060b13ec');
    caption(c,'The replay ends here.',1356,78,49,'#d9e4eb',530,'center',sans,-1);
    caption(c,'Now my own free flight',1356,148,68,'white',710,'center',sans,-2.7);
    c.restore();
  }
  const controls=[['KeyW','W',66],['KeyA','A',66],['KeyS','S',66],['KeyD','D',66],['Space','LIFT',113],['ShiftLeft','DOWN',143],['KeyF','ROLL',128]];
  let x=45;
  if(!landing)for(const [key,name,bw] of controls){
    // ROLL is a one-shot maneuver. Its lamp stays on while the roll executes.
    const lit=on.includes(key)||(key==='KeyF' && s.spinTime>=0);
    plate(c,x,130,bw,63,lit?'#d4432b':'#070d15db');
    c.strokeStyle=lit?'#ff8366':'#73808c';c.lineWidth=1.7;c.stroke();
    caption(c,name,x+bw/2,163,36,lit?'#fff':'#d7e0e8',660,'center');
    x+=bw+10;
  }
  if(s.view==='chase'){
    plate(c,1390,40,480,76);
    caption(c,Math.round(s.speed*3.6)+' km/h    '+s.altitude.toFixed(1)+' m',1630,81,46,'#fafcff',610,'center');
  }
  c.restore();
}
function stillTitle(c,title,w,h){
  // Use the existing middle title slot so the upper curl stays unobstructed.
  c.save();c.scale(w/1920,h/1080);
  bar(c,428,0,877,108,'#090e14');
  caption(c,title,900,56,80,'#fff',700,'center',sans,-1.8);
  c.restore();
}
function displayFree(c,s,w,h,k,post){
  if(post){pilotGraphics(c,s,k);return}
  const px=Math.min(w*.036,Math.max(12,18*k)),inset=px*1.4;
  {
    const bearing=s.targetBearing||0;
    c.save();c.translate(w*.5,inset+px);
    c.fillStyle='#080c14a8';c.beginPath();c.roundRect(-px*5.7,-px,px*11.4,px*2,px*.5);c.fill();
    if(!s.landing){
      c.save();c.translate(-px*4.5,0);c.rotate(bearing);c.fillStyle='#50dbd0';
      c.beginPath();c.moveTo(0,-px*.6);c.lineTo(px*.44,px*.5);c.lineTo(0,px*.28);c.lineTo(-px*.44,px*.5);c.closePath();c.fill();c.restore();
    }
    caption(c,s.landing||('PAD  '+Math.round(s.range||0)+' m'),0,0,px,'#e4fffc',550,'center',mono);
    c.restore();
  }
  if(s.view==='chase'&&w>460){
    if(w<h){
      const a=Math.min(w*.031,Math.max(11,14*k)),ry=inset+px*2.95+a*.55;
      const text=Math.round(3.6*s.speed)+' km/h  ·  '+s.altitude.toFixed(1)+' m';
      c.save();c.font='500 '+a+'px '+mono;c.letterSpacing=.5*k+'px';
      const rw=c.measureText(text).width+a*1.8;
      c.fillStyle='#080c14a8';c.beginPath();c.roundRect(w*.5-rw/2,ry-a*.95,rw,a*1.9,a*.45);c.fill();
      caption(c,text,w*.5,ry,a,'#f8faff',500,'center',mono,.5*k);
      c.restore();
    }else{
      const a=(post?25:16)*k;
      fade(c,0,h-a*5,w,a*5,0,.5);
      caption(c,'SIM   '+Math.round(3.6*s.speed)+' km/h     '+s.altitude.toFixed(1)+' m',w*.5,h-a*2,a,'#f8faff',500,'center',mono,1*k);
    }
  }
}
export function createComposer(canvas,video){
  const c=canvas.getContext('2d',{alpha:false});
  const world=createWorld();
  function draw(s,options={}){
    const {width:w,height:h}=canvas,k=options.post?w/1920:clamp(Math.max(w/1450,h/830),.77,1.7);
    const post=!!options.post,look=options.look||{yaw:0,pitch:0},view=s.view,compare=view==='split';
    const stack=compare&&w/h<1.07;
    const hd=compare&&post?Math.round(112*k):0;
    const simW=compare&&!stack?Math.ceil(w/2):w,simH=stack?Math.ceil(h/2):h-hd,ox=w-simW,oy=h-simH;
    c.save();c.imageSmoothingEnabled=true;c.imageSmoothingQuality=post?'high':'medium';
    if(compare)drawTape(c,video,s.sourceT,0,hd,stack?w:ox,stack?oy:simH,s.edit==='hook',post);
    const sim=world.render(s,simW,simH,view,look);
    c.drawImage(sim,ox,oy,simW,simH);
    if(!options.clean){
      if(compare){
        if(stack)bar(c,0,oy-1,w,2,'#b3bbc47a');else bar(c,ox-1,0,2,h,'#acbdcd7a');
        if(post)strip(c,s,k);
        else{
          label(c,0,0,simW,simH,'TESLA FILM','#d6dce3',k,false);
          label(c,ox,oy,simW,simH,'MY COCKPIT REBUILD',splitColor,k,false);
        }
      }
      if(s.mode==='free')displayFree(c,s,w,h,k,post);
    }
    c.restore();
  }
  async function seek(t){
    const target=clamp(t,0,length)+.00035;
    if(video.readyState>=2&&!video.seeking&&Math.abs(video.currentTime-target)<.0008)return;
    await new Promise((resolve,reject)=>{
      function done(){video.removeEventListener('seeked',done);video.removeEventListener('error',fail);resolve()}
      function fail(){reject(video.error||new Error('Video seek failed'))}
      video.addEventListener('seeked',done);video.addEventListener('error',fail,{once:true});video.currentTime=target;
    });
  }
  async function capture({t=0,view='split',w=1920,h=1080,post=false,clean=false}={}){
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
    const s=post?film(t):{...replay(t),view};
    if(s.view==='split')await seek(s.t);
    draw(s,{post,clean});
    return {t:s.t,z:s.z,y:s.y,speed:s.speed,phase:s.phase,view:s.view,at:video.currentTime};
  }
  // Save the very same render while the free-flight plume history still exists.
  function still(title){
    const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;
    const ctx=copy.getContext('2d');ctx.drawImage(canvas,0,0);
    if(title.includes('sim')){bar(ctx,0,0,copy.width,205,'#070d14');}
    if(title.includes('sim')){
      caption(ctx,title,960,108,80,'#fff',700,'center',sans,-1.7);
      bar(ctx,760,176,400,6,title.includes('target')?'#62e6cb':splitColor);
      if(title.includes('free flight')){
        plate(ctx,844,225,232,65,'#c83d2a');
        caption(ctx,'ROLL',960,259,40,'white',700,'center');
      }
    }else stillTitle(ctx,title,copy.width,copy.height);
    return copy.toDataURL('image/png').split(',')[1];
  }
  return {draw,world,capture,seek,still};
}
