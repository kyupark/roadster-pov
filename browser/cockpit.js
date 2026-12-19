import * as THREE from 'three';
import { Detail, finishMaterial } from './cabin-geometry.js';
import { steering } from './cabin-yoke.js';
import { monitor } from './cabin-screens.js';

// Cabin-space y is a fraction of the viewing height at unit distance. The
// windshield frame and dashboard adapt to viewport width independently of the
// pilot controls. This leaves the same forward sight line in the split view.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const point=(x,h,d)=>[x*d,-h*d,-d];
const guide=(h,d,rise=0,cant=0) => Array.from({length:13},(_,j)=>{
  const x=(j-6)*.093,u=x*1.8;
  return point(x,h-rise*u*u,d*(1-cant*u*u));
});
function interior(mat){
  const b=new Detail();
  const row=(a,h,d,v=.025,c=.16)=>a.push(guide(h,d,v,c));
  let path=[];
  row(path,.178,1.20);row(path,.179,1.02);row(path,.187,.973);
  b.skin(path,'black');
  b.tube(guide(.18,1.048,.025,.16),.0022,'darkmetal',50);
  path=[];row(path,.187,.973);row(path,.189,.95);row(path,.211,.876);row(path,.245,.797);
  b.skin(path,'suede');path=[];
  row(path,.245,.797);row(path,.256,.764);row(path,.26,.754);row(path,.266,.751);row(path,.279,.747);
  b.skin(path,'soft');
  b.tube(guide(.248,.781,.025,.16),.0013,'shadow',66,6);
  // Dark rolled seam, dashboard cut-line, and a floating thin metal extrusion.
  for(let j=-74;j<74;j++){
    const seam=x=>point(x,.251-.025*(x*1.8)**2,.767*(1-.16*(x*1.8)**2));
    b.tube([seam(j/144),seam((j+.58)/144)],.00056,'stitch',2,4);
  }
  b.skin([guide(.277,.746,.025,.16),guide(.281,.747,.025,.16),guide(.297,.766,.025,.16)],'darkmetal');
  b.skin([guide(.297,.766,.025,.16),guide(.342,.806,.031,.19),guide(.402,.787,.04,.2)],'carbon');
  b.skin([guide(.311,.773,.026,.16),guide(.318,.767,.027,.16),guide(.342,.762,.031,.19)],'ink');
  b.tube(guide(.32,.758,.026,.17),.0019,'darkmetal',50,6);
  b.skin([guide(.374,.79,.032,.18),guide(.415,.82,.02,.23),guide(.62,.90,.03,.14)],'ink');
  b.tube(guide(.378,.765,.035,.19),.0014,'black',50);
  for(let sign of [-1,1]){
    const pts=(a)=>a.map(([x,h,d])=>point(sign*x,h,d));
    const door=(a)=>a.map(([x,h,d])=>point(sign*(sign>0 ? .29+.54*x : x),h,d));
    const pillar=pts([[.384,.185,.905],[.424,.041,.793],[.456,-.134,.686],[.499,-.346,.56],[.548,-.595,.418]]);
    const inner=pts([[.394,.184,.912],[.433,.041,.795],[.465,-.134,.683],[.51,-.344,.557],[.557,-.595,.420]]);
    const edge=pts([[.40,.184,.913],[.44,.042,.791],[.472,-.134,.681],[.517,-.341,.56],[.569,-.589,.423]]);
    b.oval(pillar,.0125,.016,'shadow',32);
    b.oval(inner,.0128,.0165,'soft',32);
    b.tube(edge,.0017,'darkmetal',36);
    b.tube(pillar,.0027,'stitch',32);
    b.skin([pts([[.453,.171,.854],[.492,-.02,.764],[.563,-.18,.621]]),pts([[.48,.206,.798],[.554,.093,.615],[.609,-.167,.601]])],'soft');
    const top=door([[.318,.237,.698],[.411,.194,.61],[.595,.104,.43]]);
    const lip=door([[.326,.268,.694],[.418,.236,.592],[.595,.154,.43]]);
    const mid=door([[.286,.369,.67],[.404,.311,.549],[.595,.193,.413]]);
    const light=door([[.301,.396,.616],[.386,.345,.524],[.595,.238,.405]]);
    const bottom=door([[.287,.51,.569],[.403,.475,.466],[.595,.325,.36]]);
    b.skin([top,lip],'suede');
    b.skin([lip,mid],'carbon');
    b.tube(lip,.0015,'darkmetal',35);
    b.skin([mid,light,bottom],'soft');
    b.skin([light,door([[.301,.412,.604],[.386,.362,.519],[.595,.256,.398]]),bottom],'hand');
    b.tube(light,.0031,'ghost',30);
    const glowEdge=light.map(([x,y,z])=>[x*.991,y*.991,z*.991]);
    b.tube(glowEdge,.0013,'red',35);
    b.skin([bottom,door([[.286,.64,.517],[.402,.578,.416],[.595,.436,.31]])],'grip');
    b.tube(bottom,.0017,'stitch',35);
    const edge2=door([[.256,.371,.719],[.342,.36,.627],[.409,.323,.55]]);
    b.tube(edge2,.0025,'darkmetal',28);
    b.tube(door([[.286,.384,.662],[.344,.369,.624],[.39,.342,.558]]),.0011,'ghost',24);
  }
  return b.mesh(mat);
}

export function createCockpit() {
  const root=new THREE.Group();root.name='Roadster • driver view';
  const trim=finishMaterial(),dash=interior(trim),yoke=steering(trim);
  const instruments=monitor(trim),screen=monitor(trim,true);
  const binnacle=new Detail();
  binnacle.panel([[-.245,.024],[-.210,.052],[.210,.052],[.245,.024],[.202,-.087],[-.202,-.087]],-.021,.032,.017,.005,'soft');
  binnacle.plate(0,.051,-.008,.418,.005,.002,.011,.001,'darkmetal');
  instruments.root.add(binnacle.mesh(trim));
  root.add(dash,instruments.root,screen.root,yoke);
  const update=(s,aspect=16/9,fov=66,look={})=>{
    const a=clamp(aspect,.4,3.2),mix=clamp((a-.87)/.83,0,1);
    const focal=2*Math.tan(THREE.MathUtils.degToRad(fov)*.5);
    root.scale.set(focal,focal,1);
    const narrow=clamp((a-.51)/.38,0,1);
    const hScale=a>.75 ? lerp(.71,1,narrow) : clamp(a*1.47,.68,1);
    dash.scale.x=a;
    const x=a>.75 ? lerp(-.105,-.023,mix)*narrow : 0;
    const pan=Math.tanh((look?.yaw||0)*2.45);
    const tilt=Math.tanh((look?.pitch||0)*2.9);
    // Head movement has a larger effect on the near rim than the far cowl.
    // Use a small translation instead of spinning the windshield into view.
    root.position.set(pan*.013*focal,-tilt*.007*focal,0);
    root.rotation.set(-.014*tilt,-.018*pan,0,'YXZ');
    const turn=clamp(s.steer||0,-1,1);
    const jet=clamp(s.thrust||0,0,1);
    const time=s.t||0, pitch=s.pitch||0, roll=s.roll||0;
    const bob=jet*(.0012*Math.sin(time*57)+.0009*Math.sin(time*92))+.0012*Math.sin(pitch)
      +.0018*Math.sin(roll)+.0023*(s.climb||0)/11;
    const shake=jet*.00095*Math.cos(time*64);
    const angle=-.34*turn+.014*Math.sin(roll*2)+.0025*Math.sin(time*23)*jet;
    const depth=.412;
    yoke.position.set((x+shake)*depth,(-.399+bob-.025*Math.abs(turn))*depth,-depth);
    yoke.rotation.set(-.092,.016*Math.sin(roll),angle,'YXZ');
    yoke.scale.setScalar(depth*lerp(.844,.975,mix)*hScale);
    const displayDepth=.678;
    instruments.root.position.set(x*displayDepth,-.193*displayDepth,-displayDepth);
    instruments.root.rotation.x=-.148;
    instruments.root.scale.setScalar(displayDepth*lerp(.885,1,mix)*hScale);
    const consoleDepth=.457;
    const sx=Math.min(a*.303,lerp(.274,.461,mix))*hScale;
    const screenSize=Math.min(lerp(.756,1.035,mix),.853*a)*hScale;
    screen.root.position.set((sx-pan*.024)*consoleDepth,(-.334+tilt*.017)*consoleDepth,-consoleDepth);
    screen.root.rotation.set(-.193,-.228-.12*mix,.009,'YXZ');
    screen.root.scale.setScalar(consoleDepth*screenSize);
    screen.root.visible=a>.75;
    instruments.draw(s);if(screen.root.visible)screen.draw(s);
    trim.uniforms.cabin.value.set(x,sx,hScale*lerp(.89,1,mix),focal);
    trim.uniforms.lighting.value.set(
      .83*Math.sin(.56*pitch-.4)+.79*Math.sin(roll)+.32*Math.sin(s.yaw||0),0,0,0);
    trim.uniforms.pulse.value.set(clamp(.14+.34*jet+.27*Math.sin(pitch)**2+.16*Math.cos(time*3),0,1),jet,Math.sin(roll)+.4*Math.sin(pitch),.4+.6*jet);
  };
  update({speed:0,altitude:0,t:0,phase:'RUN-UP'});
  return {root,update};
}
