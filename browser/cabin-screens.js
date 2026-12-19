import * as THREE from 'three';
import { Detail } from './cabin-geometry.js';

const red = '#ff3945', white = '#f4f7fb', soft = '#acb4c1';
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=(ctx,x,y,w,h,r,fill) => {
  ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
};
function word(ctx,str,x,y,size,col=white,weight=500,align='left',spacing=0){
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=weight+' '+size+'px "Helvetica Neue", Arial, sans-serif';
  ctx.fillStyle=col;ctx.letterSpacing=spacing+'px';ctx.fillText(str,x,y);
}
function line(ctx,points,col,w=1.8) {
  ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...points[0]);for(const pt of points.slice(1))ctx.lineTo(...pt);ctx.stroke();
}
function glass(ctx,w,h){
  const g=ctx.createLinearGradient(.1*w,0,.65*w,h);
  g.addColorStop(0,'rgba(180,201,228,.135)');g.addColorStop(.45,'rgba(110,148,206,.035)');g.addColorStop(.48,'rgba(77,106,150,.048)');g.addColorStop(.485,'rgba(77,106,150,.014)');g.addColorStop(1,'rgba(35,51,77,.06)');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
}
function eyes(ctx,s) {
  const h=188,w=908;
  ctx.fillStyle='#03060a';ctx.fillRect(0,0,w,h);
  ctx.save();
  const grad=ctx.createLinearGradient(0,2,0,h);
  grad.addColorStop(0,'#151820');grad.addColorStop(.07,'#0b0e14');grad.addColorStop(.86,'#06080c');grad.addColorStop(1,'#12090e');
  ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  const speed=Math.min(999,Math.round(Math.abs(s.speed)*3.6)),height=limit(s.altitude,0,999);
  for(let side=0;side<2;side++){
    const val=side?(height>0 && height<1?'<1':String(Math.round(height))):String(speed);
    const l=side?560:6, anchor=l+(side?185:164);
    word(ctx,val,anchor,75,108,white,550,'right',-3);
    word(ctx,side?'m':'km/h',anchor+10,80,side?79:65,'#eef5ff',650,'left',0);
    const steps=29,level=limit(side?height/45:speed/125,0,1);
    for(let k=0;k<steps;k++){
      const b=k/steps<=level&&level>.001;
      round(ctx,l+15+k*10.1,147-(k%7===0?6:0),6.8,k%7===0?17:11,1,b?red:'#363c47');
    }
    line(ctx,[[l+12,169],[l+306,169]],'#51242d',1.75);
  }
  // Project the ground plane instead of pinning a strip at the display edge.
  // Close to vertical the entire instrument shows sky as the bank basis changes.
  let bank=s.roll||0,pitch=s.pitch||0;
  if(s.q){
    const {x,y,z,w}=s.q,ax=2*(x*y+w*z),ay=1-2*(x*x+z*z),az=2*(y*z-w*x);
    bank=Math.atan2(ax,ay);pitch=Math.asin(limit(-az,-1,1));
  }
  ctx.save();ctx.translate(454,77);
  ctx.beginPath();ctx.arc(0,0,63,0,Math.PI*2);ctx.clip();ctx.rotate(bank);
  const shift=limit(48*Math.tan(pitch),-160,160);
  ctx.fillStyle='#192633';ctx.fillRect(-70,-70,140,140);ctx.fillStyle='#32131a';ctx.fillRect(-70,shift,140,240);
  line(ctx,[[-65,shift],[65,shift]],'#ff5f64',4.5);
  for(let j=-2;j<=2;j++)if(j!==0){
    const d=(j%2===0)?17:9;line(ctx,[[-d,shift+18*j],[d,shift+18*j]],'#838e9d',2.5);
  }
  ctx.restore();
  line(ctx,[[396,77],[429,77],[437,89]],white,5);
  line(ctx,[[512,77],[479,77],[471,89]],white,5);
  round(ctx,449,72,10,10,3,white);
  for(let x of [348,560])line(ctx,[[x,21],[x,163]],'#282b32',2);
  glass(ctx,w,h);ctx.restore();
}

function disk(ctx,x,y,r,fill) {
  ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
}

// A moving horizon gives a continuous cue through pitch, inversion and roll.
function centre(ctx,s) {
  const w=884,h=526;
  ctx.fillStyle='#060c14';ctx.fillRect(0,0,w,h);
  const up=new THREE.Vector3(0,1,0).applyQuaternion((s.q||new THREE.Quaternion()).clone().invert());
  ctx.save();ctx.translate(w/2,h/2);
  ctx.rotate(Math.atan2(up.x,up.y));
  const y=limit(-up.z*188/Math.max(1e-5,Math.hypot(up.x,up.y)),-880,880);
  ctx.fillStyle='#1a3245';ctx.fillRect(-920,-920,1840,920+y);
  ctx.fillStyle='#391e22';ctx.fillRect(-920,y,1840,920-y);
  line(ctx,[[-625,y],[625,y]],'#ff785a',9);
  for(let i=-5;i<=5;i++)if(i)line(ctx,[[-(i%2?48:90),y+i*48],[(i%2?48:90),y+i*48]],'#adc3d2',3.5);
  ctx.restore();
  line(ctx,[[172,258],[354,258],[397,292]],white,12);
  line(ctx,[[712,258],[530,258],[487,292]],white,12);
  disk(ctx,442,264,13,white);glass(ctx,w,h);
}

export function monitor(mat,main=false) {
  const c=document.createElement('canvas'), ctx=c.getContext('2d',{alpha:false});
  c.width=main?884:908;c.height=main?526:188;
  const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;tx.anisotropy=4;
  const w=main ? .343 : .403,h=w*c.height/c.width;
  const b=new Detail(),r=.012,m=.006;
  b.plate(0,0,-.003,w+m*2.2,h+m*2.2,r,.023,.0025,'darkmetal');
  b.plate(0,0,-.0007,w+m*2,h+m*2,r,.011,.002,'black');
  if(!main){
    b.box(0,-h/2-.01,-.016,w+.028,.015,.059,'ink');
    b.plate(0,-h/2-.004,-.001,w*.28,.0014,.0003,.001,0,'ghost');
  }else{
    b.panel([[-.073,-.08],[.07,-.08],[.065,-.197],[-.065,-.197]],-.051,.026,.014,.004,'darkmetal');
    b.plate(0,-.145,-.047,.116,.099,.011,.006,.001,'recess');
  }
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx,toneMapped:false,fog:false}));
  const root=new THREE.Group();root.add(b.mesh(mat),screen);
  let lastKey='';
  const draw=s=>{
    const key = main
      ? [s.mode,s.phase,Math.round((s.roll||0)*150),Math.round((s.climb||0)*10),Math.round((s.pitch||0)*50),
          Math.round((s.thrust||0)*100),s.thrust>.02 ? Math.round((s.t||0)*30) : 0].join('/')
      : [Math.round((s.speed||0)*3.6),Math.round((s.altitude||0)*10),
          Math.round((s.roll||0)*150),Math.round((s.pitch||0)*150),
          ...(s.q? [s.q.x,s.q.y,s.q.z,s.q.w].map(v=>Math.round(v*150)) : [])].join('/');
    if(key===lastKey)return;
    lastKey=key;
    (main?centre:eyes)(ctx,s);tx.needsUpdate=true;
  };
  return {root,draw,w,h};
}
