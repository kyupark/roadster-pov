import * as THREE from 'three';
import {Batch, fieldBase, fieldVertex, makeMesh, outputColor} from './field-geometry.js';

export function rampPoint(s, x, offset, cfg) {
  const R=cfg.radius;
  if(s<0)return [x,offset,-s];
  if(s>Math.PI*R)return [x,2*R-offset,s-Math.PI*R];
  // Positive offset points toward the car side of the pavement.
  const a=s/R;
  return [x,R-(R-offset)*Math.cos(a),-(R-offset)*Math.sin(a)];
}

function ribbon(start,end,section,cfg,mat,group,name) {
  const p=[],uv=[],index=[];
  const n=section.length;
  const arc=cfg.radius*Math.PI;
  const steps=[start,0];
  for(let i=1;i<=144;i++)steps.push(arc*i/144);
  steps.push(end);
  for(let i=0;i<steps.length;i++){
    const s=steps[i];
    for(let j=0;j<n;j++){
      const [x,b,u=x]=section[j];
      p.push(...rampPoint(s,x,b,cfg));uv.push(u,s);
      if(i*j===0)continue;
      const k=i*n+j;
      index.push(k-n-1,k-1,k,k-n-1,k,k-n);
    }
  }
  const mesh=makeMesh(p,uv,index,mat);mesh.name=name;group.add(mesh);return mesh;
}

export function addRamp(group,cfg,uniforms){
  const {radius:R,width,top,bottom}=cfg;
  const W=width/2,S=Math.PI*R,E=S+top;
  const start=-Math.max(.01,bottom);
  const truss=new Batch();
  const surface=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{...uniforms,halfWidth:{value:W},arcLength:{value:S}},
    vertexShader:fieldVertex,
    fragmentShader:fieldBase+`
      uniform float halfWidth;
      uniform float arcLength;
      uniform float trail;
      void main() {
        float x=st.x,s=st.y;
        vec2 p=vec2(x,s);
        float ed=halfWidth-abs(x);
        vec4 dust=texture2D(grain,p*vec2(.42,.39));
        vec4 grit=texture2D(grain,p*vec2(1.9,1.2));
        vec4 stains=texture2D(grain,p*vec2(.25,.134));
        vec4 flakes=texture2D(grain,p.yx*vec2(.84,1.67));
        vec3 col=vec3(.462,.475,.477);
        float seam=abs(mod(s+.61,1.22)-.61);
        float joint=abs(mod(s+1.22,2.44)-1.22);
        float speck=(grit.r-.5)*.150+(flakes.a-.5)*.22;
        float flecks=(dust.g-.5)*.068+(dust.b-.5)*.066+(stains.b-.5)*.044+
                   (flakes.b-.5)*.043+(stains.g-.5)*.077;
        col+=vec3(speck+flecks-.041*line(seam,.003)-.028*line(joint,.006));
        float tread=abs(abs(x)-.825);
        float rubber=.68+.65*(stains.b-.48)+.14*sin(271.*x)*(.62+.38*grit.g);
        col-=.046*exp(-sq(tread/.15))*rubber;
        // Break the edge of each concrete panel with darker retaining screws.
        float hairline=abs(mod(x+.456,.912)-.456);
        float seams=1.-smoothstep(.0004,.0014+fwidth(x),hairline);
        col-=(.018+.034*dust.g)*seams;
        float trowel=texture2D(grain,p*vec2(.313,5.02)).b;
        col+=(trowel-.5)*.06;
        float bolt=length(vec2(mod(x+.1525,.305)-.1525,abs(seam-.066)));
        col-=.159*line(bolt,.0055);
        col=mix(col,vec3(.749,.758,.743)+(.15*(grit.g-.45)+.67*flecks+.61*speck),
                line(x+.002*(dust.b-.5),.048)*.92);
        float f=max(0.,s-run);
        float d1=sq((x-.64)/(1.+.08*f))+sq((f-3.85)/2.18);
        float d2=sq((x+.64)/(1.+.08*f))+sq((f-3.85)/2.18);
        float lit=min(1.,exp(-d1)+exp(-d2));
        lit*=smoothstep(-8.,-1.8,run)*(1.-smoothstep(arcLength+7.,arcLength+10.,run));
        float glow=1.-smoothstep(.0,.22,ed);
        float bulb=1.-smoothstep(trail-.13,trail+.13,s);
        vec3 led=mix(vec3(1.,.156,.062),vec3(.75,.89,1.),bulb);
        col*=.901+.083*cos(.27*s)+.037*sin(s*.44)+.054*cos(2.25*x);
        col+=vec3(.29,.315,.336)*lit;
        col+=.16*glow*glow*led+.046*glow;
        float ao=pow(abs(x)/1.52,3.)+pow(abs(s-run)/2.9,4.);
        col*=1.-.82*(1.-smoothstep(.21,1.,ao))*(1.-smoothstep(arcLength+9.3,arcLength+12.,run));
        if(ed<.021)col=led;
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(col,0.,1.),1.));
        #include <colorspace_fragment>
      }
    `});
  ribbon(start,E,[[-W,.004],[W,.004]],cfg,surface,group,'Ramp • cast concrete');
  const shell=new THREE.MeshBasicMaterial({color:0x363a40,side:THREE.DoubleSide});
  ribbon(start,E,[[-W,.0],[-W,-.136],[W,-.136],[W,0]],cfg,shell,group,'Steel deck');
  const rim=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,vertexShader:fieldVertex,
    fragmentShader:fieldBase+`
      uniform float trail;
      void main(){
        float lit=1.-smoothstep(trail-.20,trail+.2,st.y);
        vec3 hot=mix(vec3(1.,.23,.14),vec3(.8,.91,1.),lit);
        vec3 col=mix(hot*.83,hot+vec3(.03,.17,.12),st.x);
        `+outputColor+`
      }
    `});
  const flare=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:fieldVertex,fragmentShader:fieldBase+`
      uniform float trail;
      void main(){
        float lit=1.-smoothstep(trail-.23,trail+.23,st.y);
        vec3 col=mix(vec3(1.,.112,.026),vec3(.5,.73,1.),lit);
        float a=exp(-6.1*abs(st.x))*.27;
        gl_FragColor=sRGBTransferEOTF(vec4(col,a));
        #include <colorspace_fragment>
      }
    `});
  for(const sign of [-1,1]){
    const x=sign*W;
    ribbon(start,E,[[x-sign*.015,.008,1],[x+sign*.028,.009,.97],
      [x+sign*.028,-.038,.37],[x,-.058,0]],cfg,rim,group,'Tracking strip');
    ribbon(start,E,[[x-sign*.19,.013,-1],[x,.017,0],[x+sign*.22,.017,1]],cfg,flare,group,'Edge bloom');
    ribbon(start,E,[[x+sign*.031,-.23,-1],[x+sign*.031,.008,0],[x+sign*.031,.18,1]],cfg,flare,group,'Side bloom');
  }

  const steel=0x515960, iron=0x393e42, grey=0x65696d;
  // Beneath the rolled roadway, longitudinal girders and regular transverse ties.
  const sec=Math.ceil(S/1.25);
  for(let j=0;j<sec;j++){
    const s=S*j/sec,s1=S*(j+1)/sec;
    const point=(t,x)=>rampPoint(t,x,-.202,cfg);
    for(const x of [-W+.1,0,W-.1])truss.beam(point(s,x),point(s1,x),.131,steel,.187);
    truss.beam(point(s,-W),point(s,W),.094,iron,.123);
  }
  for(const side of [-1,1]){
    const X=side*(W-.13),back=-R-1.55;
    // Vertical mast, feet and web, including the diagonal compression members.
    const strut=(a,b,w=.081,c=steel)=>truss.beam([X,...a],[X,...b],w,c);
    const row=12;
    const ride=y=>-Math.sqrt(Math.max(0,(R+.41)**2-(R-y)**2));
    const nodes=[];
    for(let j=0;j<=row;j++){
      const h=.08+j*(2*R-.08)/row;
      const a=[h,back], b=[h,ride(h)];
      nodes.push([a,b]);strut(a,b,.089,iron);
      if(j>0){
        const [u,v]=nodes[j-1];
        strut(u,a,.166);strut(v,b,.083);
        strut(j%2===0?v:u,j%2===0?a:b,.068,grey);
      }
      if(side<0){
        truss.beam([X,h,back],[-X,h,back],.099,iron);
        if(j>0)truss.beam([X*(j%2?1:-1),h,back],[-X*(j%2?1:-1),h-(2*R-.08)/row,back],.07,iron);
      }
      truss.box(X,h,back,.17,.229,.245,grey);
    }
    for(const z of [back,back+2.4,-3.1]){
      truss.box(X,.045,z,.79,.09,.9,iron);
      truss.box(X,.13,z,.352,.17,.44,steel);
    }
    truss.box(X,.105,(back-.37-2.45)/2,.21,.21,-2.45+.37-back,steel);
    strut([2*R,back],[2*R+.39,back],.16);
    strut([2*R+.155,ride(2*R)],[2*R+.155,top],.12);
    const capz=[back,-R*.7,-R*.33,0,top*.26,top*.55,top*.79,top-.075];
    const crown=z=>2*R+.39+1.556*Math.sin(Math.PI*(z-back)/(top-back));
    let prev;
    for(let j=0;j<capz.length;j++){
      const z=capz[j],b=[crown(z),z];
      const a=[z<0? R+Math.sqrt(Math.max(0,(R+.182)**2-z*z)):2*R+.182,z];
      strut(a,b,.104);
      if(prev){strut(prev[1],b,.126);strut(j%2?prev[0]:prev[1],j%2?b:a,.074,grey)}
      if(side<0)truss.beam([X,b[0],z],[-X,b[0],z],.134,iron);
      prev=[a,b];
    }
    for(let j=0;j<=9;j++){
      const z=j*top/9;
      if(side<0)truss.beam([X,2*R+.17,z],[-X,2*R+.17,z],.108,steel);
      truss.box(X,2*R+.24,z,.145,.2,.11,grey);
    }
  }
  truss.addTo(group,'Welded lattice and catwalk');
}
