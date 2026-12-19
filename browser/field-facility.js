import * as THREE from 'three';
import {Batch,random,fieldVertex,makeMesh,outputColor} from './field-geometry.js';
import {hangar,signalTower} from './field-hangars.js';
import {addRunway} from './field-runway.js';
import {Glow,lightBeams} from './field-fx.js';

function landscape(group) {
  const rand=random(1729);
  // Two continuous ridgelines outside the flying area. The angular profiles
  // keep the background quiet enough for the LED edges of the ramp to read.
  for(let row=0;row<2;row++){
    const pos=[],uv=[],idx=[],N=570;
    for(let i=0;i<=N;i++){
      const a=i/N*Math.PI*2;
      const r=row===0?324:428;
      const h=(row===0?8:14)+(row===0?3.7:6.3)*
        (Math.sin(a*3.0+row*4)+.54*Math.sin(a*7.+.7+row*6)+.31*Math.cos(a*16.)+.28*Math.cos(a*29.+row)+.14*Math.sin(a*39.)+rand()*.34);
      const x=r*Math.cos(a),z=r*Math.sin(a)+110;
      pos.push(x,-4,z,x,h,z);uv.push(i/N,0,i/N,1);
      if(i)idx.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);
    }
    const m=makeMesh(pos,uv,idx,new THREE.ShaderMaterial({
      side:THREE.DoubleSide,vertexShader:fieldVertex,
      fragmentShader:`
        varying vec2 st;
        void main(){
          vec3 col=mix(vec3(.021,.032,.048),vec3(.018,.024,.035),st.y)*${row===0?'1.0':'1.75'};
          `+outputColor+`
        }
      `}));
    m.name='Distant ridge';group.add(m);
  }
}
function hangars(b,g){
  const rand=random(12236);
  for(const sign of [-1,1])for(let i=0;i<15;i++){
    const x=sign*(153+rand()*47),z=-95+i*31+rand()*5;
    const w=rand()*16+18,d=rand()*18+11,h=rand()*8+4.5;
    if(i%3!==0) {
      hangar(b,g,x,z,d+5.6,w,Math.max(h,8.5),sign<0?2:3);
      continue;
    }
    b.box(x,h/2,z,w,h,d,0x131920);
    b.box(x,h+.15,z,w+.4,.364,d+.4,0x202a36);
    b.box(x-sign*w*.5,h*.3,z,.09,h*.59,d*.6,0x18232f);
    for(let j=0;j<7;j++)b.box(x-sign*(w*.5+.078),h*.62,z+(j-3)*d*.105,.082,h*.063,.117*d,rand()>.64?0xe3bca2:0x253141);
    b.box(x-sign*(w*.5+.12),h*.72,z,.11,.042,.67*d,0x89acbc);
    if(i%2)g.add(x-sign*(w*.5+.19),h*.73,z,0x91c1da,4,.61);
    if(i%3===0){
      b.box(x,h+3,z,.32,6,.32,0x30323a);
      g.add(x,h+6,z,0xff4b36,.9,.82,0,5);
    }
    if(i%4===0)for(let j=0;j<3;j++){
      const X=x+sign*(w*.5+4), Z=z+(j-1)*5;
      b.box(X,h*.63,Z,3.4,h*1.26,3.4,0x212835);
      b.box(X,h*1.27,Z,3.65,.39,3.65,0x374351);
      b.box(X,h*1.33,Z,1.2,.93,1.2,0x141f30);
    }
  }
  // Sheds and mast beacons beyond the runway.
  signalTower(b,g,-73,341);
  signalTower(b,g,168,87);
  for(let n=0;n<5;n++)hangar(b,g,(-2+n)*45+15,351+(n%2)*13,40,29,10+n%3,1);
  for(let n=0;n<5;n++)hangar(b,g,(n-2)*44,-149,40,34,9.6+n%2,0);
  for(let i=0;i<16;i++){
    const x=rand()*305-147,z=i%2?387+rand()*24:-179-rand()*40;
    let h=3+rand()*9;
    b.box(x,h*.5,z,13+rand()*11,h,16,0x10151c);
    if(i%2===0){b.box(x,h+3.5,z,.22,7,.2,0x20232e);g.add(x,h+7,z,0xf02e1b,.74,.72,0,5)}
    g.add(x,h*.64,z-Math.sign(z)*8.3,rand()>.5?0xffc582:0x96c4e7,1.85,.58,0,4);
  }
  for(let j=0;j<16;j++){
    const x=(rand()-.5)*372, z=rand()*456-106;
    if(x>-127 && x<140)continue;
    const h=17+rand()*21;
    for(let i=0;i<3;i++){
      const a=2*Math.PI/3*i;
      b.beam([x+1.4*Math.cos(a),0,z+1.4*Math.sin(a)],[x,h,z],.148,0x222932);
    }
    for(let i=0;i<6;i++)b.box(x,h*i/6,z,2*.9*(1-i/7),.113,.96,0x161e2a);
    g.add(x,h,z,0xff4930,1.4,.86,0,5);
  }
}

export function addFacility(group,cfg,uniforms) {
  const b=new Batch(), g=new Glow(), rand=random(765801);
  const blockers=[];
  landscape(group);hangars(b,g);
  const rig=0x151b22, edge=0x282e39;
  function bank(x,y,z,alongX,width,zone){
    const count=width, dx=alongX?1:0,dz=alongX?0:1;
    const normalX=alongX?0:-Math.sign(x),normalZ=alongX?-Math.sign(z-25):0;
    const stand=y>3;
    b.box(x,.12,z,stand?1.45:.58,.24,stand?1.45:.61,0x14141a);
    b.box(x,y/2,z,.116,y,.14,rig);
    if(stand){
      b.box(x+.066,y*.37,z,.188,y*.74,.179,0x252832);
      b.box(x,y-2.1,z,.26,.32,.25,edge);
      b.box(x,y-.19,z,.38,.21,.34,edge);
      b.beam([x-1.33*dx,0,z-1.33*dz],[x,1.4,z],.074,edge);
      b.beam([x+1.33*dx,0,z+1.33*dz],[x,1.4,z],.074,edge);
    }
    b.box(x,y,z,.25+dx*count*.46,.44,.25+dz*count*.46,rig);
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*.472;
      const X=x+dx*u+normalX*.155,Z=z+dz*u+normalZ*.155;
      b.box(X,y,Z,.28,.284,.263,edge);
      const a=X+.16*normalX,c=Z+.16*normalZ;
      b.box(a,y,c,.04+dx*.18,.16,.04+dz*.18,0xf6fcff);
      g.add(a,y,c,0xf7ffff,1.08,1.21,0,zone);
      g.add(a,y,c,0xd6eaff,2.15,.31,1,zone);
    }
    g.add(x,y,z,0x92bdff,8.7,.275,1,zone);
    g.add(x,y,z,0xe6f6ff,6,.66,2,zone);
    blockers.push({x,z,h:y+.33,w:Math.max(1.24,dx*count*.47),d:Math.max(1.24,dz*count*.47)});
  }
  bank(-24.55,.84,4,false,4,1);bank(-24.55,.84,42,false,5,1);
  bank(-32,21.4,-27,false,4,2);bank(37,20.1,-39,false,4,2);
  bank(-28,16.2,52,false,4,3);bank(55,12.7,0,false,4,0);
  bank(55,12.7,52,false,4,0);
  bank(-17,11,124,false,3,2);bank(57,11.65,155,false,4,2);
  bank(-25.3,8.8,209,false,3,2);bank(59,12.2,259,false,4,2);
  bank(14,10.5,338,true,4,2);
  // Small stage points are deliberately low enough to overfly.
  for(let j=0;j<34;j++){
    const z=-3.5+j*1.54;
    b.box(-24.23,.14,z,.34,.28,.241,edge);
    g.add(-23.94,.395,z,0xe2f4ff,.46,.88,0,1);
    g.add(-24,.14,z,0xff210b,1.44,.36,0,1);
  }
  const led=makeMesh([-24,.07,-4,-24,.07,48,-24,.145,48,-24,.145,-4],
    [0,0,1,0,1,1,0,1],[0,1,2,0,2,3],new THREE.ShaderMaterial({
      uniforms,side:THREE.DoubleSide,vertexShader:fieldVertex,transparent:true,
      fragmentShader:`
        uniform float stage;
        varying vec2 st;
        void main(){
          vec3 rgb=mix(vec3(1.,.15,.084),vec3(1.,.71,.66),1.-abs(st.y*2.-1.));
          gl_FragColor=sRGBTransferEOTF(vec4(rgb,stage));
          #include <colorspace_fragment>
        }`}));
  led.name='Launch line • red LED barrier';group.add(led);
  for(const sign of [-1,1]){
    for(let j=0;j<18;j++){
      const x=sign*(j>5?22:3.15+j*.46), z=j<6?j*.83-3:18+j*5.1;
      b.box(x,.103,z,.245,.207,.22,rig);
      g.add(x,.22,z,0xdbe8ff,.46,j<6?.75:.5,0,j<6?0:3);
    }
    for(let i=0;i<40;i++){
      const x=30+sign*6.65,z=36+i*6;
      if(Math.abs(z-120)<8)continue;
      b.box(x,.013,z,.087,.026,.53,0x496877);
      g.add(x,.063,z,i%5===0?0xff572a:0x89daff,1.12,1.0,0,2);
      g.add(x,.048,z,0x83d5fe,1.94,.245,1,2);
    }
    for(let i=0;i<72;i++){
      const z=-30+i*5.05,x=sign<0?-26.55:54.4;
      g.add(x,.18,z,i%6===0?0xff562a:0x6fa6e9,.64,.57,0,2);
    }
    for(let i=0;i<45;i++){
      const z=35+rand()*148,x=sign<0?-39-rand()*4:61+rand()*6;
      g.add(x,1.1+rand()*1.1,z,rand()>.83?0xe6fbff:0x7a8aff,.25,.68,0,4);
    }
  }
  for(let j=0;j<32;j++){
    const a=j/32*Math.PI*2,x=30+6.14*Math.cos(a),z=120+6.14*Math.sin(a);
    g.add(x,.064,z,0x87edff,.91,.89,0,2);
  }
  for(let k=0;k<13;k++){
    const x=k%2?-31:62;
    g.add(x,1.9+rand()*2.8,rand()*214-14,0x8fafda,14+rand()*9,.15,3);
  }
  for(let i=0;i<240;i++){
    const a=rand()*Math.PI*2;
    g.add(Math.cos(a)*223,1+rand()*5,Math.sin(a)*249+74,rand()>.7?0xf5c487:0xcfe9ff,rand()*.88+.42,.49,0,4);
  }
  addRunway(group,uniforms,b,g,bank,rand);
  b.addTo(group,'Lighting trusses, runway lights and hangars');
  lightBeams(group,uniforms);g.build(group,uniforms);
  return blockers;
}
