// Compact, deterministic geometry and surface utilities shared by the airfield.
import * as THREE from 'three';

export function random(seed = 83917) {
  let n = seed >>> 0;
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296);
}

// RGBA channels = aggregate, surface modulation, cellular patches, fine pitting.
// Periodic value noise keeps large concrete sections continuous across UV seams.
export function makeGrain() {
  const size = 512, rand = random(48005), pixels = new Uint8Array(size * size * 4);
  const sample = (s) => {
    const noise = new Float32Array(s*s);
    for (let i=0;i<noise.length;i++) noise[i]=rand();
    const mask=s-1, r=s/size;
    return (i,j) => {
      const x=i*r,y=j*r,a=x|0,b=y|0;
      let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
      const c=(a+1)&mask, d=(b+1)&mask;
      return (1-v)*(noise[b*s+a]*(1-u)+noise[b*s+c]*u)+v*(noise[d*s+a]*(1-u)+noise[d*s+c]*u);
    };
  };
  const f=[4,8,16,32,64,128,256].map(sample);
  for (let j=0; j<size; j++) for (let i=0;i<size;i++){
    const k=(j*size+i)*4;
    const rough=rand(), n=rand();
    pixels[k]=(rough*.67 + f[6](i,j)*.33)*255;
    pixels[k+1]=(f[0](i,j)*.36+f[1](i,j)*.26+f[2](i,j)*.17+f[3](i,j)*.12+f[4](i,j)*.09)*255;
    pixels[k+2]=(f[2](i,j)*.40+f[3](i,j)*.24+f[4](i,j)*.18+f[5](i,j)*.12+f[6](i,j)*.06)*255;
    pixels[k+3]=(n>.972?0:n>.94?245:116+rand()*24);
  }
  const t=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
  t.generateMipmaps=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;
  t.needsUpdate=true;
  return t;
}

export function makeMesh(positions,uvs,indices,material) {
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  if(uvs?.length) g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  if(indices?.length) g.setIndex(indices);
  return new THREE.Mesh(g,material);
}

export class Batch {
  // Bake all faces of like-material fixtures into one mesh. Per-face ambient
  // shading avoids adding hundreds of lights to the car or cockpit shaders.
  constructor(){
    this.positions=[];this.colors=[];this.index=[];
    this.tempColor=new THREE.Color();
  }
  quad(a,b,c,d,color,k=1) {
    const n=this.positions.length/3;
    this.positions.push(...a,...b,...c,...d);
    const rgb=this.tempColor.set(color);
    for(let i=0;i<4;i++)this.colors.push(rgb.r*k,rgb.g*k,rgb.b*k);
    this.index.push(n,n+1,n+2,n,n+2,n+3);
  }
  beam(a,b,w,color,depth=w){
    const dir=new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    const x=new THREE.Vector3();
    if(Math.abs(dir.y)>.98)x.set(1,0,0);else x.set(0,1,0);
    x.cross(dir).normalize();
    const y=new THREE.Vector3().crossVectors(dir,x);
    x.multiplyScalar(w/2);y.multiplyScalar(depth/2);
    const corners=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>[p[0]+x.x*u+y.x*v,p[1]+x.y*u+y.y*v,p[2]+x.z*u+y.z*v]);
    const p=corners(a),q=corners(b);
    for (let i=0;i<4;i++) this.quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],color,[1.12,.49,.19,.76][i]);
    this.quad(...p,color,.78);this.quad(...q,color,.68);
  }
  box(x,y,z,w,h,d,color) {
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,a=z-d*.5,c=z+d*.5;
    const p=[[l,b,a],[r,b,a],[r,b,c],[l,b,c]], q=[[l,t,a],[r,t,a],[r,t,c],[l,t,c]];
    for(let i=0;i<4;i++)this.quad(p[i],p[(i+1)%4],q[(i+1)%4],q[i],color,[.49,.76,1,.65][i]);
    this.quad(...p,color,.26);this.quad(...q,color,1.41);
  }
  addTo(group,name){
    const m=makeMesh(this.positions,null,this.index,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true}));
    m.geometry.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    m.name=name;group.add(m);return m;
  }
}

// Shader inputs are specified as display-referred RGB so they can be matched
// to the exposure of the source take, then written in renderer color space.
export const outputColor=`
  gl_FragColor = sRGBTransferEOTF(vec4(clamp(col,0.0,1.0),1.0));
  #include <colorspace_fragment>
`;
export const fieldVertex=`
  varying vec3 wp;
  varying vec2 st;
  void main() {
    st=uv;
    vec4 p=modelMatrix*vec4(position,1.);
    wp=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
export const fieldBase=`
  varying vec3 wp;
  varying vec2 st;
  uniform sampler2D grain;
  uniform vec3 car;
  uniform vec3 axis;
  uniform float run;
  uniform float clock;
  uniform float freeMix;
  float sq(float t){return t*t;}
  float satur(float t){return clamp(t,0.,1.);}
  float line(float x,float halfWidth){
    float aa=max(0.0005,fwidth(x)*0.60);
    return (1.-smoothstep(-aa,aa,abs(x)-halfWidth))*min(1.,2.*halfWidth/aa);
  }
  vec3 aerial(vec3 base){
    float d=distance(cameraPosition,wp);
    float air=smoothstep(75.,410.,d);
    return mix(base,vec3(.044,.059,.079),air*.96);
  }
`;
