import * as THREE from 'three';
import {fieldBase,fieldVertex,makeMesh,outputColor} from './field-geometry.js';

// The ground is a single draw. Lane graphics are analytic so the center line
// stays sharp at the driver's feet and rolls off smoothly near the horizon.
export function addGround(group,uniforms){
  const m=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,vertexShader:fieldVertex,fragmentShader:fieldBase+`
      uniform float crossing;
      uniform float crossSlope;
      uniform float launch;
      uniform float stage;
      // Reflected silver highlights extend down the direction of view and
      // break into short, rough streaks across the asphalt aggregate.
      float pool(vec2 p,vec2 source,float height,vec2 noise){
        float h=max(.06,cameraPosition.y);
        vec2 view=source-cameraPosition.xz;
        float d=length(view)+.00001;
        vec2 q=normalize(view+vec2(.00001));
        vec2 image=cameraPosition.xz+view*(h/(height+h));
        vec2 delta=p-image;
        float lat=dot(delta,vec2(q.y,-q.x));
        float along=dot(delta,q);
        float r=.095+.013*d;
        float f=exp(-sq((lat+.37*noise.x)/r)-sq(along/(1.28+.225*d)));
        float core=exp(-sq((lat+.09*noise.y)/(.29*r))-sq(along/(.4+.151*d)));
        return (.74*f+.46*core)*min(1.,47./(21.+d));
      }
      void main(){
        vec2 p=wp.xz; float x=p.x,z=p.y;
        float d=distance(cameraPosition,wp);
        float pavement=1.-smoothstep(-.12,.1,max(abs(x-14.)-41.,abs(z-147.5)-202.5));
        vec4 n0=texture2D(grain,p*.085);
        vec4 n1=texture2D(grain,p*vec2(.69,.26));
        vec4 n2=texture2D(grain,p*vec2(.33,1.63));
        vec4 n3=texture2D(grain,p*vec2(1.14,.97));
        float grit=(n3.r-.5)*.67+(n2.r-.5)*.31+(n1.b-.5)*.35+(n0.g-.5)*.24+(n3.a-.5)*.66;
        float grainMoisture=satur(.4+.56*(n1.g-.5)+.34*(n0.g-.5)+.8*grit);
        float zLane=smoothstep(-.1,.1,z)*(1.-smoothstep(149.,155.,z));
        float dk=(x+crossSlope*(z-crossing))/sqrt(1.+crossSlope*crossSlope);
        float turn=(1.-smoothstep(22.,23.,abs(x)))*smoothstep(3.,6.,z);
        float xc=(x-30.),zc=z-120.;
        float rad=length(vec2(xc,zc));
        float pad=1.-smoothstep(6.,6.18,rad);
        float white=line(x,.057)*zLane;
        white=max(white,line(dk,.052)*turn);
        // Fine surveyor's crossbars along the launch line.
        white=max(white,line(mod(z-1.10,5.)-2.5,.03)*line(x,.206)*zLane);
        float pools=exp(-.013*sq(x)-.004*sq(z-crossing))*.56+
                  .52*exp(-.029*sq(x)-.009*sq(z-3.))+
                  .42*exp(-.018*sq(x)-.00035*sq(z-crossing-27.));
        float repeated=exp(-sq((mod(z+4.,8.)-4.)/2.9));
        float rowLights=exp(-sq((x+6.)/5.8))*repeated*smoothstep(5.,15.,z)*(1.-smoothstep(55.,75.,z));
        float lane=exp(-sq(xc/8.))*smoothstep(34.,67.,z)*(1.-smoothstep(256.,325.,z));
        float sideLane=lane*(.075+.23*freeMix);
        vec3 diff=wp-car;
        float along=dot(axis,diff),span=length(diff-axis*along);
        float head=exp(-sq((along-7.5)/6.7)-sq(span/(2.34+.099*max(0.,along))));
        head*=smoothstep(1.3,3.2,along);
        float key=pools+.22*rowLights+sideLane+.83*head;
        vec3 col=vec3(.049,.059,.071)+vec3(.209,.217,.216)*key;
        col+=.054*freeMix;
        float rake=smoothstep(37.,45.,z)*(1.-smoothstep(145.,157.,z))*stage;
        float lamps=exp(-sq((mod(z-41.+2.93,5.86)-2.93)/2.16));
        float sideWhite=exp(-sq((x+10.)/14.))*exp(-sq((mod(z-76.+18.,36.)-18.)/7.9));
        float vapor=exp(-sq((x-10.8)/3.7))*exp(-sq((mod(z-55.+2.845,5.69)-2.845)/1.83));
        col+=rake*(vec3(.138,.147,.168)*sideWhite+vec3(.211,.123,.041)*vapor);
        col+=rake*vec3(.91,.072,.031)*(.44+.29*lamps)*exp(-abs(x+12.1)*.63);
        col+=rake*vec3(.494,.237,.086)*lamps*exp(-abs(x+12.52)*.39);
        col*=.77+.23*pavement;
        col*=.96+.99*grit;
        // Hot-mix lanes, seams and dark rubber from repeated turns.
        float join=line(mod(x+2.515,5.03)-2.515,.011);
        col*=1.-.16*join;
        float tread=abs(abs(x+.035*sin(.63*z))-.837);
        col*=1.-(.102+.04*n0.b)*exp(-sq(tread/.19))*zLane;
        col*=1.-.048*exp(-sq((abs(length(vec2(x-8.,z-27.))-13.8)-.78)/.16));
        col=mix(col,vec3(.597,.636,.684)*(.54+.77*key+.38*grit),white*(.87+.11*n0.b));
        // The target and second strip belong to the playable extension.
        float dash=line(xc,.084)*(1.-smoothstep(1.49,1.53,abs(mod(z,7.5)-3.75)));
        float bands=line(abs(xc)-5.85,.045);
        
        float teeth=line(abs(xc)-5.55,.29)*line(abs(mod(z,1.25)-.625),.032);
        vec3 stripe=vec3(.44,.60,.69)*(.18+.54*freeMix);
        float road=(1.-pad)*smoothstep(33.,39.,z)*(1.-smoothstep(269.,276.,z));
        col=mix(col,stripe,max(max(bands,teeth),dash)*road);
        float bearing=atan(zc,xc+.0001);
        float gap=step(.09,abs(sin(bearing*4.)));
        float ring=max(line(rad-5.92,.082),line(rad-5.65,.021));
        float marks=max(max(line(rad-4.92,.106)*gap,line(rad-2.15,.035)),max(line(xc,.048)*line(zc,1.04),line(zc,.048)*line(xc,1.04)));
        col=mix(col,vec3(.14,.22,.25)*(1.+.52*grit),pad*.65);
        col+=vec3(.5,.83,.94)*(.17+.71*freeMix)*marks;
        col+=vec3(.58,.93,1.)*(.37+.57*freeMix)*ring;
        col+=vec3(.044,.144,.18)*exp(-abs(rad-5.93)*2.2)*freeMix;
        // Directional red strip spill, narrow specular streaks, runway pools.
        float edgeLit=smoothstep(-4.8,-4.,z)*(1.-smoothstep(48.,48.5,z))*stage;
        float red=exp(-.78*abs(x+24.))*edgeLit;
        col+=(.16+.48*grainMoisture)*vec3(.89,.074,.047)*red;
        vec2 noise=vec2(n2.g+n3.r-1.,n1.r+n2.b-1.);
        float spec=pool(p,vec2(-24.,4.),.78,noise)+pool(p,vec2(-24.,42.),.78,noise);
        spec+=pool(p,vec2(-19.2,76.),4.4,noise)*.98+pool(p,vec2(-18.8,112.),3.7,noise)*.87;
        spec+=pool(p,vec2(5.38,174.),.7,noise)*.79;
        col+=vec3(.681,.307,.194)*pool(p,vec2(10.9,83.),.15,noise)*(.28+.81*grainMoisture);
        spec+=pool(p,vec2(-19.,-7.),13.2,noise)*.23;
        col+=vec3(.441,.503,.543)*spec*(.12+.92*grainMoisture);
        vec2 eye=normalize(cameraPosition.xz-p+vec2(.0001));
        vec2 toLine=normalize(vec2(-24.,clamp(z,-4.,48.))-p+vec2(.0001));
        float glint=pow(.5-.5*clamp(dot(eye,toLine),-1.,1.),12.);
        col+=vec3(.3,.022,.012)*glint*max(0.,grainMoisture-.14)*exp(-.19*abs(x+24.))*edgeLit;
        float land=1.-pavement;
        col=mix(col,vec3(.044,.043,.045)*(.63+n1.g+.61*grit+.6*freeMix),land);
        col=aerial(col);
        `+outputColor+`
      }
    `});
  const q=makeMesh([-1050,0,-1050,1050,0,-1050,1050,0,1050,-1050,0,1050],[0,0,1,0,1,1,0,1],[0,2,1,0,3,2],m);
  q.name='Airstrip • asphalt, paint and reflected light';
  group.add(q);
}
