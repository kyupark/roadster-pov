import {random} from './field-geometry.js';

// Industrial buildings sit beyond the playable perimeter. Each bay gets its own
// loading aperture, mullions, standing seams and lights so the far horizon
// resolves into a working airfield instead of a wall of identical dark boxes.
export function hangar(b,g,x,z,w,d,h,orientation=0) {
  const rnd=random(Math.round(1000+x*15+z*73));
  const portal=orientation%2===0?1:-1;
  const turn=orientation>1;
  const point=(u,y,v)=>turn?[x+v*portal,y,z+u]:[x+u,y,z+v*portal];
  const box=(u,y,v,bw,bh,bd,k)=>b.box(...point(u,y,v),turn?bd:bw,bh,turn?bw:bd,k);
  const line=(a,c,t,k)=>b.beam(point(...a),point(...c),t,k);
  const face=(a,c,e,f,k,a1=1)=>b.quad(point(...a),point(...c),point(...e),point(...f),k,a1);
  const front=d/2, peak=h*.17, wall=0x1d2832,steel=0x343b47;
  box(0,h*.5,0,w,h,d,wall);
  for(const sign of [-1,1]){
    const u=(w*.5+.37)*sign;
    face([u,h,front+.4],[0,h+peak,front+.4],[0,h+peak,-front-.4],[u,h,-front-.4],steel,sign>0?.49:.24);
    face([u,h-.05,front+.04],[0,h+peak,front+.04],[0,h-.12,front+.04],[u,h-.19,front+.04],0x323b46,.68);
    line([u,h,front+.42],[0,h+peak,front+.42],.22,0x505963);
    line([u,h,front+.42],[u,h,-front-.42],.20,0x313542);
    for(let k=0;k<5;k++){
      const v=(k/5-.5)*d;
      line([u,h,v],[0,h+peak,v],.069,0x333d48);
    }
    box(sign*(w/2-.24),h*.46,front+.041,.31,h*.94,.25,0x42505a);
    box(sign*(w/2-.86),.98,front+.22,.65,1.96,.24,0x526072);
    box(sign*(w/2-.86),2.22,front+.22,.71,.14,.32,0xf2bf87);
    g.add(...point(sign*(w/2-.86),2.22,front+.55),0xfada9f,2.35,.43,1,3);
  }
  const bays=w>42?3:w>28?2:1,width=(w-4.3)/bays;
  for(let i=0;i<bays;i++){
    const a=(.5-bays*.5+i)*width,open=rnd()>.68,glass=rnd()>.43?0xa8bec7:0xc59b76;
    box(a,h*.382,front+.104,width-.49,h*.762,.119,open?0x11161e:0x2a343d);
    for(let j=-1;j<=1;j++){
      const u=a+j*(width/2-.42);
      box(u,h*.386,front+.216,.175,h*.764,.204,0x43515f);
    }
    for(let j=0;j<7;j++){
      const y=(j+1)*.091*h;
      box(a,y,front+.166,width-.73,.062,.109,open?0x131c23:0x1c2735);
    }
    if(open) {
      box(a,h*.095,front+.185,width-.88,h*.178,.055,0x415461);
      box(a,h*.17,front+.207,width-.88,.13,.077,glass);
      box(a,h*.063,front+.235,width-.88,.49,.12,0x182530);
    }
    const sign=rnd()>.5;
    for(let j=0;j<8;j++){
      const u=a+(j-3.5)*(width-1.01)/8;
      box(u,h*.858,front+.113,(width-1.37)/8-.09,h*.076,.155,rnd()>.19&&sign?glass:0x253745);
    }
    box(a,h*.776,front+.28,width-.32,.124,.93,0x424b54);
    box(a,h*.766,front+.7,width*.68,.076,.13,0xc6d8df);
    const pos=point(a,h*.75,front+.81);
    g.add(...pos,0xabcbe8,3.02,.47,1,3);
    g.add(...pos,0xabcbe8,6.38,.44,2,3);
  }
  for(let j=0;j<3;j++){
    const u=(j-1)*w*.39;
    box(u,h+peak*.27,.01,1.056,.84,1.056,0x202732);
    if(j===1)continue;
    g.add(...point(u,h+peak*.47+.45,.01),0xee331b,.94,.82,0,5);
  }
}
export function signalTower(b,g,x,z){
  // Offset upper observation deck and illuminated glazing.
  b.box(x,9.2,z,4.97,18.4,5.1,0x27323b);
  b.box(x,3.3,z,7.1,6.6,7.1,0x212a33);
  b.box(x,16.98,z,7.2,2.64,7.2,0x2e3945);
  b.box(x,18.8,z,9.76,1.09,9.76,0x202936);
  b.box(x,20.58,z,8.75,2.74,8.75,0x7e9ead);
  b.box(x,21.89,z,10.04,.46,10.04,0x51545c);
  b.box(x,22.35,z,5.4,.71,5.4,0x28313e);
  for(let j=0;j<4;j++){
    const angle=j*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
    const v=(u,y,d)=>[x+u*c+d*s,y,z+u*s-d*c];
    for(let i=0;i<7;i++){
      const q=(i-3)*1.46;
      b.beam(v(q,19.15,4.42),v(q,21.91,4.42),.144,0x192331);
    }
    b.beam(v(-4.89,18.87,4.91),v(4.89,18.87,4.91),.114,0x82a9be);
    g.add(...v(0,20.3,4.53),0x93d0eb,7.6,.39,2,3);
  }
  b.box(x,26,z,.115,7.32,.155,0x6c737b);
  b.box(x+2.16,24.68,z,.255,5.4,.25,0x415366);
  g.add(x,29.75,z,0xff2b1d,1.69,.97,0,5);
  g.add(x,29.75,z,0xff2b1d,3.38,.53,1,5);
  g.add(x,19.8,z-5.03,0x94d0f0,7.71,.17,3,3);
}
