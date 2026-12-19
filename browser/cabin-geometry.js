// The entire cabin is modelled in camera space. Shapes and section curves are
// accumulated into one geometry per moving part, with per-vertex trim data.
import * as THREE from 'three';

const V = THREE.Vector3;
const materials = {
  suede: ['#444856', .105, 1], soft: ['#252b35', .12, 1], shadow: ['#0e1118', .095, 1],
  grip: ['#c6c9d1', .18, 1], hand: ['#363d48', .17, 2], hub: ['#303641', .155, 2],
  trim: ['#1d232d', .26, 0], black: ['#0a0e15', .21, 0], carbon: ['#292e39', .2, 3],
  recess: ['#070910', .065, 0], smoked: ['#11131c', .36, 0], satin: ['#8d949c', .6, 0],
  bright: ['#afb6bf', .76, 0], brass: ['#958479', .65, 0], darkmetal: ['#404653', .5, 0],
  stitch: ['#686d78', .13, 0], red: ['#f5303c', 0, 4], warm: ['#fe928b', 0, 4],
  white: ['#cdd5e1', 0, 4], ghost: ['#742633', .22, 4], ink: ['#080a10', .06, 0]
};
const colors = Object.fromEntries(Object.entries(materials).map(([name,[hex,spec,kind]]) =>
  [name, [...new THREE.Color(hex).convertLinearToSRGB().toArray(),spec,kind]]));

// The illumination is local to the shell. This keeps all interior highlights and
// camera-facing reflections coherent when the outside vehicle rotates 180 degrees.
export function finishMaterial() {
  let seed = 2571;
  const noise = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const d = new Uint8Array(256*256*4);
  for(let i=0;i<d.length;i+=4) {
    d[i]=noise()*255;d[i+1]=noise()*255;d[i+2]=noise()*255;d[i+3]=255;
  }
  const grain = new THREE.DataTexture(d,256,256,THREE.RGBAFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.minFilter=THREE.LinearMipmapLinearFilter; grain.magFilter=THREE.LinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide, toneMapped:false,
    uniforms:{
      grain:{value:grain},pulse:{value:new THREE.Vector4(0,0,0,0)},
      cabin:{value:new THREE.Vector4(0,0,0,0)}, lighting:{value:new THREE.Vector4(0,0,0,0)}
    },
    vertexShader:`
      attribute vec3 dye; attribute vec2 finish;
      varying vec3 N, P, base, model; varying vec2 s;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        P=p.xyz; model=position; N=normalMatrix*normal; base=dye; s=finish;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D grain;
      uniform vec4 pulse, cabin, lighting;
      float sq(float v){return v*v;}
      float outside(vec2 p, vec2 size){return length(max(abs(p)-size,0.));}
      varying vec3 N, P, base, model;
      varying vec2 s;
      float lum(vec3 n,vec3 l) { return max(0., dot(n,normalize(l))); }
      float gloss(vec3 r,vec3 axis,float sharpness) {return pow(lum(r,axis),sharpness);}
      void main(){
        vec3 n=normalize(N), v=normalize(-P);
        if(dot(n,v)<0.)n=-n;
        float spec=s.x, kind=s.y;
        vec2 uv=model.xy + vec2(.33,.61)*model.z;
        vec3 micro=texture2D(grain,uv*3.4).rgb-.5;
        float fleck=texture2D(grain,uv*6.95).b-.5;
        float suede=texture2D(grain,uv*.155).r-.5;
        float cloudy=texture2D(grain,uv*.055).g-.5;
        float relief=.004, albedo=1.;
        if(kind>.5 && kind<1.5) {
          relief=.042;
          albedo+=.15*suede+.09*cloudy+.19*micro.g+.22*fleck;
        } else if(kind>1.5 && kind<2.5) {
          relief=.034;
          albedo+=.18*micro.b+.16*fleck+.072*suede;
        } else if(kind>2.5 && kind<3.5) {
          vec2 weave=vec2(uv.x+uv.y,uv.y-uv.x)*165.;
          float mesh=sin(weave.x*6.28)*sin(weave.y*3.14);
          albedo+=mesh*.26*(1.-smoothstep(.3,.96,length(fwidth(weave))))+.085*micro.r;
        }else if(kind>3.5){gl_FragColor=vec4(base*mix(.94,1.,pulse.y),1.);return;}
        n=normalize(n+(micro+fleck*.3)*relief);
        vec3 r=reflect(-v,n);
        float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
        float top=lum(n,vec3(-.43,.88,.25));
        float side=lum(n,vec3(.9,.43,.24));
        float front=lum(n,vec3(-.32,.15,.92));
        float grace=.61+.39*exp(-sq(3.2*P.x + .65*pulse.z));
        // Roof and open sky, side strip, and moving pools of light from the pad.
        vec2 ref=P.xy/(-P.z*cabin.w);
        float band=ref.x+.48*ref.y-.57*lighting.x;
        float windowLight=.72*exp(-sq(band/.29))+.18*exp(-sq((band-.30)/.086));
        float topOcclusion=1.-smoothstep(.16,.39,-ref.y);
        float outboard=smoothstep(.08,.57,abs(ref.x));
        float shift=.11*lighting.x;
        float rearSpec=exp(-sq((r.y+.13*r.x-shift-.10)/.14)) * smoothstep(.08,.59,r.z);
        float sash=exp(-sq((r.x-.22*r.y+shift+.24)/.075)) * smoothstep(.17,.83,r.z);
        vec3 diffuse=vec3(.21,.23,.29)+vec3(.67,.72,.79)*top
           +vec3(.18,.17,.175)*side+vec3(.27,.285,.31)*front;
        diffuse*=grace*(.72+.075*pulse.x+.29*windowLight);
        diffuse+=vec3(.11,.13,.16)*windowLight*top;
        float beam=gloss(r,vec3(-.53,.77,.12),14.)+.35*gloss(r,vec3(-.42,.6,.5),56.);
        float strip=exp(-420.*sq(r.y-.54+.14*r.x+.075*pulse.z))
           *smoothstep(-.9,.24,r.z)*(.56+.44*cos(4.*r.x));
        float slash=gloss(r,vec3(.86,.36,-.14),31.);
        vec3 shine=vec3(.77,.865,1.)*(beam*.92+strip*.9+rim*.53)
                  +vec3(.97,.96,.93)*slash*.44;
        shine+=vec3(.47,.50,.55)*rearSpec*(.24+.38*windowLight)
               +vec3(.40,.435,.50)*sash*(.2+.38*windowLight);
        float screen=sq(max(.0,dot(n,normalize(vec3(.75,.05,-.66)))));
        float warm=exp(-abs(P.x-.3)*5.)*(.017+.064*screen)*(.67+.33*pulse.y);
        // A broad reflected rectangle moves across dark leather, unlike the
        // sharper overhead strip caught by satin metal.
        float glowPanel=smoothstep(-.60,.06,r.x+shift)*(1.-smoothstep(.24,.92,r.x+shift))
                        *smoothstep(.26,.35,r.y)*(1.-smoothstep(.38,.78,r.y));
        shine+=vec3(.38,.42,.47)*glowPanel;
        if(kind>.5&&kind<2.5)shine*=.84;
        if(spec>.47){
          // Linear highlights of the small machined-metal steering controls.
          float brushed=exp(-sq((P.x*7.1+P.y*2.8+.16*lighting.x+.23)/.24));
          shine+=vec3(.84,.78,.72)*brushed*front+vec3(.045,.045,.05)*micro.b;
        }
        vec3 result=base*albedo*diffuse + shine*spec + warm*vec3(1.,.12,.085)
                  + vec3(.012,.014,.019)*top + vec3(.06,.064,.07)*rim;
        // Screen-space bounce of the red LED coves and the cold white ramp light.
        result+=vec3(.12,.009,.014)*exp(-abs(P.x+.44)*7.)*max(.0,-n.x)*(.24+.76*pulse.w);
        result+=vec3(.055,.069,.077)*pulse.x*(.52*front+.5*rim);
        // Soft contact shadows below the binnacle and behind the touchscreen.
        if(-P.z>.69){
          float column=exp(-sq((ref.x-cabin.x)/.236)-sq((ref.y+.35)/.134));
          float cowl=exp(-48.*outside(ref-vec2(cabin.x,-.223),vec2(.205*cabin.z,.048)));
          float tablet=exp(-24.*outside(ref-vec2(cabin.y,-.339),vec2(.16*cabin.z,.11)));
          result*=1.-.25*column-.46*cowl-.38*tablet;
          result+=vec3(.016,.017,.02)*windowLight*topOcclusion;
        }
        if(-P.z<.51 && -P.z>.32 && kind<3.5) {
          float cut=smoothstep(-.455,-.25,ref.y-.15*(ref.x-cabin.x));
          result*=.78+.22*cut;
          result+=vec3(.018,.02,.025)*front*windowLight*cut;
        }
        result*=1.-.22*outboard*(1.-topOcclusion);
        // As light grazes the steering rim and windshield surrounds, it catches
        // the raised fibres in the white upholstery.
        if(kind>.5&&kind<1.5)result+=vec3(.10,.115,.14)*(top*.54+rim)*base.r;
        if(-P.z>.51) {
          float slip=smoothstep(.18,.48,abs(ref.x))*(1.-smoothstep(.26,.36,-ref.y));
          result+=vec3(.043,.061,.072)*slip*rim*(.5+.5*windowLight);
        }
        gl_FragColor=sRGBTransferEOTF(vec4(clamp(result,0.,1.),1.));
        #include <colorspace_fragment>
      }`
  });
}

// Rounds every vertex down to fit its shorter adjoining edge.
function rounded(points,r) {
  const p=points.map(([x,y])=>new THREE.Vector2(x,y)), shape=new THREE.Shape();
  for(let i=0;i<p.length;i++){
    const c=p[i],a=p[(i+p.length-1)%p.length],b=p[(i+1)%p.length];
    const size=Math.min(Array.isArray(r)?r[i]:r,.475*c.distanceTo(a),.475*c.distanceTo(b));
    const from=c.clone().lerp(a,size/c.distanceTo(a)),to=c.clone().lerp(b,size/c.distanceTo(b));
    if(i===0)shape.moveTo(from.x,from.y);else shape.lineTo(from.x,from.y);
    shape.quadraticCurveTo(c.x,c.y,to.x,to.y);
  }
  shape.closePath();return shape;
}

export class Detail {
  constructor(){
    this.pos=[];this.norm=[];this.rgb=[];this.param=[];this.index=[];
  }
  add(geo,name,transform) {
    if (transform) geo.applyMatrix4(transform);
    const p=geo.attributes.position,n=geo.attributes.normal,idx=geo.index;
    const off=this.pos.length/3,c=colors[name];
    if(!c) throw new Error('Unknown interior finish '+name);
    for(let i=0;i<p.count;i++){
      this.pos.push(p.getX(i),p.getY(i),p.getZ(i));
      this.norm.push(n.getX(i),n.getY(i),n.getZ(i));
      this.rgb.push(c[0],c[1],c[2]);this.param.push(c[3],c[4]);
    }
    for(let i=0;i<(idx?idx.count:p.count);i++)this.index.push(off+(idx?idx.getX(i):i));
    geo.dispose();
    return this;
  }
  mesh(mat) {
    const g=new THREE.BufferGeometry();
    for(const [key,a,n] of [['position',this.pos,3],['normal',this.norm,3],['dye',this.rgb,3],['finish',this.param,2]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(a,n));
    g.setIndex(this.index);g.computeBoundingSphere();return new THREE.Mesh(g,mat);
  }
  panel(points,front,thickness,round,bevel,name) {
    const g=new THREE.ExtrudeGeometry(rounded(points,round),{
      depth:Math.max(.00005,thickness-2*bevel),curveSegments:5,bevelEnabled:bevel>0,
      bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,steps:1
    });
    // ExtrudeGeometry duplicates vertices between bevel facets. Sharing their
    // normals across an edge removes the visibly faceted specular rolloff.
    if(bevel>0) {
      const a=g.attributes.position,n=g.attributes.normal,shared=new Map();
      for(let i=0;i<a.count;i++){
        const k=[a.getX(i),a.getY(i),a.getZ(i)].map(x=>Math.round(x*1e6)).join('/');
        if(!shared.has(k))shared.set(k,[]);
        shared.get(k).push(i);
      }
      for(const indices of shared.values()){
        const normals=indices.map(i=>new V().fromBufferAttribute(n,i));
        for(let j=0;j<indices.length;j++){
          const normal=new V();
          for(const v of normals)if(v.dot(normals[j])>.74)normal.add(v);
          normal.normalize();n.setXYZ(indices[j],normal.x,normal.y,normal.z);
        }
      }
    }
    g.translate(0,0,front-thickness+bevel);
    return this.add(g,name);
  }
  plate(x,y,z,w,h,r,d,b,name){
    return this.panel([[x-w/2,y+h/2],[x+w/2,y+h/2],[x+w/2,y-h/2],[x-w/2,y-h/2]],z,d,r,b,name);
  }
  box(x,y,z,w,h,d,name,rx=0,ry=0,rz=0) {
    const g=new THREE.BoxGeometry(w,h,d);g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    return this.add(g,name);
  }
  tube(points,r,name,steps=20,sides=8) {
    const path=new THREE.CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)));
    return this.add(new THREE.TubeGeometry(path,steps,r,sides,false),name);
  }
  // Turn a sequence of sections into a tapered curved strip with smooth normals.
  skin(sections,name,segments=40) {
    const a=[],idx=[],curves=sections.map(path=>new THREE.CatmullRomCurve3(path.map(p=>new V(...p))));
    const n=curves.length;
    for(let i=0;i<=segments;i++){
      for(let j=0;j<n;j++){
        const v=curves[j].getPoint(i/segments);a.push(v.x,v.y,v.z);
        if(i&&j){const k=i*n+j; idx.push(k-n-1,k-1,k,k-n-1,k,k-n);}
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();
    return this.add(g,name);
  }
  oval(points,rx,rz,name,steps=52,taper=()=>1,sides=20) {
    const c=new THREE.CatmullRomCurve3(points.map(p=>new V(...p))),a=[],idx=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,m=c.getPoint(t),v=c.getTangent(t);
      const l=new V(v.y,-v.x,0).normalize(),z=l.clone().cross(v).normalize();
      for(let j=0;j<sides;j++){
        const h=j*Math.PI*2/sides,p=m.clone().addScaledVector(l,Math.cos(h)*rx*taper(t)).addScaledVector(z,Math.sin(h)*rz*taper(t));
        a.push(p.x,p.y,p.z);
        if(i){const k=i*sides+j,l=i*sides+(j+1)%sides;idx.push(k-sides,l-sides,l,k-sides,l,k);}
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(a,3));g.setIndex(idx);g.computeVertexNormals();
    return this.add(g,name);
  }
}
