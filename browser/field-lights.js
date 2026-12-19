import * as THREE from 'three';
import { addFacility } from './field-facility.js';
import {fieldVertex,outputColor} from './field-geometry.js';

export function addAirfield(root,cfg,uniforms){
  const sky=new THREE.Mesh(new THREE.SphereGeometry(510,48,24),new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,vertexShader:fieldVertex,
    fragmentShader:`
      varying vec3 wp;uniform float freeMix;uniform float stage;uniform sampler2D grain;
      void main() {
        vec3 v=normalize(wp-cameraPosition);
        vec2 p=v.xz/(.28+max(.0,v.y));
        float h=exp(-5.2*max(.0,v.y));
        float cloud=(texture2D(grain,p*.1494).g-.49)+.58*(texture2D(grain,p*.2843).b-.45);
        vec3 col=mix(vec3(.008,.013,.027),vec3(.056,.076,.104),h);
        col+=vec3(.039,.050,.057)*cloud*h;
        col+=vec3(.064,.111,.139)*h*freeMix;
        float horizon=exp(-8.1*abs(v.y))*(.74+.68*cloud);
        col+=vec3(.035,.064,.072)*horizon;
        col+=vec3(.116,.122,.142)*horizon*max(.0,v.z);
        float ember=exp(-2.1*length(v.xz-vec2(-.313,.95)));
        col+=vec3(.174,.077,.019)*horizon*ember*stage;
        `+outputColor+`
      }
    `}));
  sky.name='Night envelope';sky.renderOrder=-10;sky.frustumCulled=false;
  root.add(sky);
  return {blockers:addFacility(root,cfg,uniforms),update(s,camera){if(camera)camera.getWorldPosition(sky.position)}};
}
