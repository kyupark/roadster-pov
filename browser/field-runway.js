import * as THREE from 'three';
import { makeMesh,fieldVertex } from './field-geometry.js';

// A few lines converge on the actual center marking. The outer illuminated
// bank and a low row of guidance lights make the horizon visible during roll.
export function addRunway(group,uniforms,b,g,bank,rand){
  const points=[],uv=[],ids=[];
  function rail(x,z0,z1,h,width){
    const i=points.length/3;
    points.push(x-width,h,z0, x+width,h,z0, x+width,h,z1, x-width,h,z1);
    uv.push(-1,0,1,0,1,1,-1,1);
    ids.push(i,i+1,i+2,i,i+2,i+3);
  }
  // Light bank with a red, flush inlaid strip and white/amber sources.
  rail(-12.1,41,153,.02,.55);
  rail(-24,-4,48,.15,.65);
  for(let j=0;j<39;j++){
    const z=41+j*2.93,x=-12.1;
    b.box(x,.023,z,.114,.045,1.85,0x622022);
    g.add(x,.085,z,0xff2105,1.67,.83,0,1);
    g.add(x,.065,z,0xff0c05,3.22,.32,1,1);
    if(j%2===0){
      g.add(x-.42,.118,z,0xffb45d,1.51,.97,0,1);
      g.add(x-.42,.128,z,0xf18440,4.87,.39,1,1);
    }
  }
  const lineMat=new THREE.ShaderMaterial({
    uniforms,depthWrite:false,side:THREE.DoubleSide,transparent:true,blending:THREE.AdditiveBlending,
    vertexShader:fieldVertex,fragmentShader:`
      uniform float stage;
      varying vec2 st;
      void main(){
        float d=abs(st.x),aa=max(.001,fwidth(st.x));
        float core=(1.-smoothstep(.086-aa,.086+aa,d))*min(1.,.31/aa);
        vec3 col=vec3(1.,.037,.008)*exp(-4.3*d)+vec3(1.,.52,.33)*core;
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(col,0.,1.),stage));
        #include <colorspace_fragment>
      }
    `});
  const rails=makeMesh(points,uv,ids,lineMat);rails.name='Perimeter • red inlay';group.add(rails);

  // Frosted lenses and industrial vapor pools below the far floodlights.
  for(const [x,z,h,width] of [[-19.2,76,4.4,5],[-18.8,112,3.7,5],[-20,146,5,5],[-22.8,182,4.1,4],[52,95,3.5,3],[53,193,5.6,5],[51,234,6.2,5]]){
    bank(x,h,z,true,width,3);
    g.add(x,h,z-.32,0xfff7de,2.81,.75,0,3);
    g.add(x,h,z-.32,0xccdeff,11.2,.43,1,3);
    g.add(x,h,z-.32,0xafd6ff,17,.37,2,3);
    g.add(x,h-.8,z-.37,0xc8d6f0,19,.255,3,3);
  }
  // Low amber running lights and neutral floodlit landing cones.
  for(let j=0;j<42;j++) {
    const z=55+j*5.69,x=10.9;
    g.add(x,.098,z,j%6===0?0xff3b19:0xffcf7d,1.21,1.1,0,3);
    g.add(x,.112,z,0xffb566,3.17,.35,1,3);
    b.box(x,.034,z,.229,.068,.168,0x9b673a);
    if(j%3===2)g.add(x,1.13,z,0xfeb872,7.2,.19,3,3);
  }
  for(let i=0;i<27;i++){
    const x=(i-13)*3.8,z=167+rand()*3;
    if(Math.abs(x-30)<7)continue;
    g.add(x,.22,z,0xf95436,.94,1.27,0,3);
    g.add(x,.22,z,0xff5732,3.23,.34,1,3);
  }
  for(let i=0;i<5;i++){
    const x=4.41+.53*i,z=174;
    g.add(x,.37,z,0xc9f2ff,1.89,.89,0,3);
    g.add(x,.37,z,0xc8e4ff,5.6,.31,1,3);
  }
  g.add(5.37,.39,174,0xc8f0ff,25,.63,2,3);
  g.add(5.37,2.31,174,0xadd4e8,28,.5,3,3);
  g.add(5.37,.39,174,0x95c4ef,20,.52,1,3);
  for(let j=0;j<12;j++){
    const x=-123+j*20.85,z=326+rand()*5;
    g.add(x,1.8,z,0xffab71,17,.18,3,3);
    for(let k=0;k<7;k++){
      const X=x+k*2.79,Z=z,Y=2.31+.58*(j%3);
      b.box(X,Y*.5,Z,.109,Y,.116,0x262e39);
      b.box(X,Y,Z,.42,.245,.322,0xcdac76);
      g.add(X,Y,Z,rand()>.5?0xffde9c:0xffa466,.67+rand()*.32,.74,0,3);
      g.add(X,Y,Z,0xff9865,3.26,.31,1,3);
    }
  }
}
