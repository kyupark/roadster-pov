import * as THREE from 'three';
import {makeMesh} from './field-geometry.js';

// World-locked optical scattering. One sorted layer for all source halos and
// light shafts, avoiding a full-resolution bloom pass in split-screen mode.
export class Glow {
  constructor(){this.p=[];this.uv=[];this.index=[];this.colors=[];this.meta=[]}
  add(x,y,z,color,size=1,brightness=1,kind=0,zone=0){
    const c=new THREE.Color(color);c.convertLinearToSRGB();
    const i=this.p.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      this.p.push(x,y,z);this.uv.push(u,v);
      this.colors.push(c.r,c.g,c.b);this.meta.push(size,brightness,kind,zone);
    }
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  build(group,uniforms){
    const mat=new THREE.ShaderMaterial({
      uniforms,depthWrite:false,blending:THREE.AdditiveBlending,transparent:true,
      vertexShader:`
        attribute vec4 meta;
        attribute vec3 tint;
        uniform float clock;
        uniform float stage;
        uniform float freeMix;
        varying vec2 p;
        varying vec3 color;
        varying float gain;
        varying float type;
        varying float seed;
        void main(){
          vec4 origin=modelViewMatrix*vec4(position,1.);
          float d=length(origin.xyz);
          p=uv;type=meta.z;
          float scale=meta.x;
          float power=meta.y;
          seed=position.x*.1+position.z*.164;
          if(meta.w==1.)power*=stage;
          else if(meta.w==2.)power*=.12+.88*freeMix;
          else if(meta.w==3.)power*=.36+.64*smoothstep(6.8,9.8,clock);
          else if(meta.w==4.)power*=.77+.23*sin(clock*4.5+seed*831.);
          else if(meta.w==5.)power*=.25+.75*pow(max(0.,sin(clock*2.+seed)),8.);
          if(type==0.){
            scale+=.0015*d;
            power*=min(1.,155./(d+9.));
          } else if(type==1.){
            scale+=.017*d;
            power*=min(1.,95./(d+8.));
          } else if(type==2.){
            scale+=.0028*d;
            power*=min(1.,73./(d+4.));
          } else if(type==3.){
            origin.x+=.8*sin(clock*.112+seed*.46);
            power*=smoothstep(3.,15.,d);
          }
          vec2 delta=uv*scale;
          if(type==2.)delta.y*=.129;
          if(type==3.)delta.y*=.23;
          origin.xy+=delta;
          origin.z+=min(.045,scale*.05);
          gain=power;color=tint;
          gl_Position=projectionMatrix*origin;
        }`,
      fragmentShader:`
        uniform sampler2D grain;
        uniform float clock;
        varying vec2 p;
        varying vec3 color;
        varying float gain;
        varying float type;
        varying float seed;
        void main(){
          float r=length(p);if(r>1.)discard;
          float a;
          if(type==0.) {
            a=exp(-22.*r*r)+.42*exp(-7.2*r);
          } else if(type==1.) {
            a=.61*exp(-26.*r*r)+.34*exp(-4.3*r)+.064*(1.-r);
            a+=.067*exp(-3.*abs(p.x)-31.*abs(p.y));
          } else if(type==2.) {
            a=pow(1.-abs(p.x),2.)*exp(-9.5*abs(p.y))+.051*exp(-6.*r*r);
          } else {
            vec2 q=vec2(p.x*.26,p.y*.09)+vec2(seed+.0095*clock,seed*.6+.002*clock);
            float cloud=texture2D(grain,q).g+.41*texture2D(grain,q*2.7).g;
            a=pow(1.-r*r,3.)*smoothstep(.33,.97,cloud);
          }
          gl_FragColor=sRGBTransferEOTF(vec4(color,clamp(gain*a,0.,1.)));
          #include <colorspace_fragment>
        }`
    });
    const fx=makeMesh(this.p,this.uv,this.index,mat);
    fx.geometry.setAttribute('tint',new THREE.Float32BufferAttribute(this.colors,3));
    fx.geometry.setAttribute('meta',new THREE.Float32BufferAttribute(this.meta,4));
    fx.name='Night optics • atmospheric light scatter';
    fx.frustumCulled=false;fx.renderOrder=2;
    group.add(fx);
  }
}

export function lightBeams(group,uniforms) {
  const p=[],uv=[],idx=[],axes=[],tints=[];
  function beam(start,end,radius,gain,type,tint){
    const i=p.length/3;
    const [x,y,z]=start;
    const c=new THREE.Color(tint).convertLinearToSRGB();
    for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
      p.push(x,y,z);uv.push(u,v);
      axes.push(...end,radius);tints.push(c.r*gain,c.g*gain,c.b*gain,type);
    }
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  // The ramp reveal uses a fan of cool, narrow moving lights behind each foot.
  for(const sign of [-1,1]) for(let i=0;i<5;i++) {
    const x=sign*(3.5+2*i);
    beam([x,.32,-11.8],[x+sign*(.94+i*3.5),26-i*2.1,-13.8-i],.63+.14*i,.24,0,0x7db6e8);
  }
  for(let i=0;i<4;i++){
    const side=i<2?-1:1, z=i%2?52:0;
    beam([side<0?-24:55,12.7,z],[side<0?2:25,.1,z+7],4.2,.075,1,0xc4e5ff);
  }
  for(const z of [76,112,146]){
    for(const delta of [-.46,.46]){
      beam([-19.3+delta,4.3,z],[2,1.7,z-14+delta*5],2.78,.18,1,0xf8f2db);
    }
  }
  for(let i=-2;i<=2;i++)beam([5.4,.58,174],[i*18+6.2,16.-Math.abs(i)*3.,110],1.8,.21,1,0xc9eafa);
  const shader=new THREE.ShaderMaterial({
    uniforms,transparent:true,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false,
    vertexShader:`
      attribute vec4 axisBeam;
      attribute vec4 tint;
      uniform float clock;
      uniform float freeMix;
      varying vec2 st;
      varying vec3 beamColor;
      varying float halfSpan;
      void main(){
        vec3 start=position;
        vec3 end=axisBeam.xyz;
        if(tint.a<.5)end.x+=1.8*sin(clock*.52+position.x*.2);
        vec3 dir=normalize(end-start);
        vec3 side=normalize(cross(dir,normalize(cameraPosition-start)));
        float k=mix(.084,axisBeam.w,uv.y);
        vec3 pt=mix(start,end,uv.y)+side*uv.x*k;
        halfSpan=k;st=vec2(uv.x*k,uv.y);
        float weight=tint.a<.5?.63*(1.-smoothstep(5.,9.,clock))+.27+.71*freeMix:1.;
        beamColor=tint.rgb*weight;
        gl_Position=projectionMatrix*viewMatrix*vec4(pt,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      varying vec3 beamColor;
      varying float halfSpan;
      uniform sampler2D grain;
      uniform float clock;
      void main(){
        float lateral=st.x/max(halfSpan,.00001);
        float haze=texture2D(grain,vec2(lateral*.073+st.y*.1,st.y+clock*.035)).g;
        float a=exp(-5.*lateral*lateral)*(1.-st.y)*(.56+1.1*haze)*smoothstep(0.,.135,st.y);
        gl_FragColor=sRGBTransferEOTF(vec4(beamColor,a));
        #include <colorspace_fragment>
      }`
  });
  const m=makeMesh(p,uv,idx,shader);
  m.geometry.setAttribute('axisBeam',new THREE.Float32BufferAttribute(axes,4));
  m.geometry.setAttribute('tint',new THREE.Float32BufferAttribute(tints,4));
  m.frustumCulled=false;m.name='Fanned stage beams';group.add(m);
}
