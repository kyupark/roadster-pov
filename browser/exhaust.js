import * as T from 'three';
import { replay,clamp,smooth,ramp } from './flight.js';
const sin=Math.sin,cos=Math.cos,pi=Math.PI;
const rand=i=>{const n=sin(i*127.1+311.7)*43758.5453123;return n-Math.floor(n)};
const v=new T.Vector3(),normal=new T.Vector3();
function billows(){
  // Tileable fractal substrate. Every puff is sampled at a different scale and rotation.
  const size=256, pixels=new Uint8Array(size*size*4);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    let sum=0;
    for(let s=4;s<=128;s*=2){
      const x=i/size*s,y=j/size*s,a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),w=smooth(0,1,y-b);
      const h=(xx,yy)=>rand((xx%s)+s*(yy%s)+s*245);
      sum+=((h(a,b)*(1-u)+h(a+1,b)*u)*(1-w)+(h(a,b+1)*(1-u)+h(a+1,b+1)*u)*w)*Math.pow(4/s,.74);
    }
    const k=(j*size+i)*4;pixels[k]=clamp(sum*.45)*255;pixels[k+3]=255;
  }
  const t=new T.DataTexture(pixels,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;
  t.minFilter=t.magFilter=T.LinearFilter;return t;
}
export function createExhaust(scene){
  const N=560,geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(1,1);
  geo.index=quad.index;geo.setAttribute('position',quad.attributes.position);geo.setAttribute('uv',quad.attributes.uv);
  const add=(name,dim)=>{const a=new T.InstancedBufferAttribute(new Float32Array(N*dim),dim).setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a);return a};
  const loc=add('center',3),detail=add('detail',4),ink=add('ink',4);
  const mat=new T.ShaderMaterial({uniforms:{smoke:{value:billows()}},transparent:true,depthWrite:false,
    vertexShader:`
    attribute vec3 center; attribute vec4 detail,ink;
    varying vec4 tint; varying vec2 st,phase; varying float groundFade;
    void main(){
      vec4 p=modelViewMatrix*vec4(center,1.);
      float c=cos(detail.y),s=sin(detail.y);
      vec2 offset=mat2(c,-s,s,c)*position.xy*detail.x;
      p.xy+=offset;
      groundFade=(center.y+dot(viewMatrix[1].xy,offset))/max(.06,min(.58,.32*detail.x));
      gl_Position=projectionMatrix*p;
      st=uv;phase=detail.zw;
      tint=ink;tint.a*=smoothstep(.3,1.5,-p.z);
    }`,
    fragmentShader:`
    uniform sampler2D smoke;
    varying vec4 tint; varying vec2 st,phase; varying float groundFade;
    void main(){
      vec2 r=2.*st-1.;
      float n=texture2D(smoke,st*.64+phase).r;
      float d=dot(r,r);
      float alpha=tint.a*smoothstep(0.,1.,groundFade)*smoothstep(0.,.72,.73-d+n*.37)*smoothstep(.02,.84,n);
      if(alpha<.002)discard;
      gl_FragColor=vec4(tint.rgb*(.66+.50*n),alpha);
    }`});
  const cloud=new T.Mesh(geo,mat);cloud.frustumCulled=false;cloud.renderOrder=4;scene.add(cloud);
  const history=[];
  function update(s){
    if(s.mode==='free'){
      if(history.length && s.t<history.at(-1).t)history.length=0;
      if(!history.length||s.t-history.at(-1).t>1/70)history.push({...s,q:s.q.clone()});
      while(history[0]?.t<s.t-3.5)history.shift();
    }else history.length=0;
    let count=0;
    const put=(x,y,z,d,spin,m,alpha,red=.76,green=.88,blue=.96)=>{
      if(alpha<.003||count>=N||d<.002)return;
      loc.setXYZ(count,x,y,z);detail.setXYZW(count,d,spin,rand(m),rand(m+7));ink.setXYZW(count++,red,green,blue,alpha);
    };
    const poseAt=(age)=>{
      const time=s.t-age;
      for(let i=history.length-1;i>=0;i--){
        const a=history[i],b=history[i+1]||s;
        if(a.t>time)continue;
        const f=clamp((time-a.t)/Math.max(.00001,b.t-a.t));
        return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:a.z+(b.z-a.z)*f,q:a.q.clone().slerp(b.q,f)};
      }
      return history[0]||s;
    };
    const atAge=a=>{
      if(s.mode==='replay')return replay(s.t-a);
      for(let i=history.length-1;i>=0;i--)if(history[i].t<=s.t-a)return history[i];
      return history[0]||s;
    };
    const t=s.t;
    // Condensation streaks. These follow the body during roll, then break up.
    if(s.thrust>.015){
      const power=s.thrust;
      for(let k=0;k<4;k++){
        const side=(k%2)*2-1;
        v.set(.78*side,.14,1.04*(k<2?-1:1)).applyQuaternion(s.q);
        normal.set(0,-1,0).applyQuaternion(s.q);
        const len=(s.mode==='free'?3.7:6.8)*power;
        for(let j=0;j<38;j++){
          const u=(j+((t*6+k*.31)%1))/38,m=k*219+j,dist=u*len;
          const e=s.mode==='free'?poseAt(.094*u):s;
          if(e!==s){
            v.set(.78*side,.14,1.04*(k<2?-1:1)).applyQuaternion(e.q);
            normal.set(0,-1,0).applyQuaternion(e.q);
          }
          const x=e.x+v.x+normal.x*dist,y=e.y+v.y+normal.y*dist,z=e.z+v.z+normal.z*dist;
          if(y<0)break;
          const d=.11+u*(.37+power*.63),w=.078*u;
          put(x+w*sin(8*m+t*13),y,z+w*cos(m+t*24),d,rand(m)*6,m+11,(1-u)*.60*power+.02,.58,.81,.99);
        }
      }
      const rolling=s.mode==='replay'?smooth(9.36,9.72,s.sourceT)*(1-smooth(10.7,11.35,s.sourceT)):s.spinTime>=0?.65:0;
      if(rolling>.01 && (s.view==='chase'||s.view==='observer'))for(let k=0;k<2;k++){
        const side=k?1:-1;
        v.set(side*.90,.435,k?2.035:-1.90).applyQuaternion(s.q);
        normal.set(side,0,0).applyQuaternion(s.q);
        for(let j=0;j<72;j++){
          const u=j/72,d=u*(1.4+1.6*rolling);
          const e=s.mode==='free'?poseAt(.132*u):s;
          v.set(side*.90,.435,k?2.035:-1.90).applyQuaternion(e.q);
          normal.set(side,0,0).applyQuaternion(e.q);
          put(e.x+v.x+normal.x*d,e.y+v.y+normal.y*d,e.z+v.z+normal.z*d,.16+u*.48,
            t+k+j*.14,402+k*31+Math.floor(j/4),.235*rolling*(1-u),.64,.82,.94);
        }
      }
    }
    // World-space wake with expanding pressure rings, red runway backscatter and lofted mist.
    const rate=72;
    if(s.mode==='free'||(s.sourceT>10.4 && s.sourceT<17)){
      const limit=s.mode==='free'?Math.min(t,2.6):Math.min(3.7,s.sourceT-10.4);
      for(let i=Math.floor(t*rate);i>=0 && i>(t-limit)*rate;i--){
        const age=t-i/rate,old=atAge(age),strength=old.thrust*(1-smooth(3,11,old.y));
        if(strength<.02)continue;
        const a=rand(i*6)*2*pi;const radial=(.3+rand(i+5)*.95)*(1.1+age*3.6),h=rand(i+12);
        const x=old.x+cos(a)*radial+age*1.6,z=old.z+sin(a)*radial+age*1.3;
        const size=(.55+rand(i+93)*.6)*(1.2+age*3.8);
        const y=.14+age*(.5+2.5*h)+h*.64;
        const al=strength*.49*(1-smooth(.65,3.3,age))*(.35+h);
        const hot=clamp(1-Math.abs(x+3)/6)*.42;
        put(x,y,z,size,a+age*(h-.5),i,al,.77+hot*.35,.85-hot*.36,.93-hot*.39);
      }
    }
    // Tire-height clouds curl past the nose on the real touchdown. The rear
    // track remains dense for a few seconds after the last jet has stopped.
    if(s.mode==='replay' && s.sourceT>11.9){
      const cloudStrength=smooth(11.9,12.89,s.sourceT)*(1-smooth(13.74,14.92,s.sourceT));
      const surge=smooth(12.40,12.92,s.sourceT)*(1-smooth(13.32,13.86,s.sourceT));
      for(let j=0;j<65 && cloudStrength>.001;j++){
        const a=rand(j+3), b=rand(j+18),m=j+523;
        const age=(s.sourceT-12.3)*(.63+rand(m)*.4);
        const side=(j%2)?1:-1;
        const x=side*(.8+5.4*a+.46*sin(age*2+j)),z=s.z+2.4+4.8*b+1.9*cos(j*.187+age*1.5);
        const height=.27+rand(m+77)*(1.55+.64*sin(age*1.9+j));
        const size=2.51+rand(j+70)*2.4+surge*1.7;
        put(x*(1-.48*surge),height+.8*surge,z,size,j*1.16-age*.49,m,cloudStrength*(.105+.24*a+.165*surge),.77+.13*a,.84-.04*a,.92);
      }
    }
    geo.instanceCount=count;cloud.visible=count>0;
    for(const a of [loc,detail,ink])a.needsUpdate=true;
  }
  return {update};
}

export function contactShadow(scene){
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{opacity:{value:1}},
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float opacity;void main(){float b=pow(abs(v.x),3.2)+pow(abs(v.y),3.2);gl_FragColor=vec4(.004,.006,.009,opacity*(1.-smoothstep(.11,1.,b)));}`}));
  shadow.renderOrder=1;scene.add(shadow);
  return s=>{
    const onRamp=s.mode==='replay'&&s.contact&&s.pitch>0&&s.sourceT<9.6;
    const a=onRamp?s.pitch:0;
    shadow.rotation.set(a-pi/2,s.mode==='free'?s.yaw:0,0,'YXZ');
    const height=onRamp?0:s.y;
    shadow.position.set(s.x+height*.12,onRamp?s.y+.015*cos(a):.022,s.z+.02*sin(a));
    shadow.scale.set(3.6+height*.28,6.3+height*.22,1);
    shadow.material.uniforms.opacity.value=.96*Math.exp(-height*.135);
    shadow.visible=!onRamp;
  };
}
