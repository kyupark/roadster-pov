import * as T from 'three';
import {Batch} from './field-geometry.js';

// The elevated take shows a second car and tractor at rest along the diagonal axis.
// Positions are inverse projections. The shapes are code-built stand-ins.
export function supportVehicles(scene,car,site){
  const parked=car.root.clone(true);
  parked.name='Waiting vehicle';
  parked.position.set(20.1,.005,8.05);
  parked.rotation.y=2.57;
  // Keep only a restrained reflected fill on the parked car.
  parked.traverse(o=>{
    if(!o.isMesh)return;
    if(o.material?.isMeshStandardMaterial){
      o.material=o.material.clone();o.material.color.multiplyScalar(.62);o.material.envMapIntensity=.5;
    }
  });
  scene.add(parked);
  const tractor=new T.Group();
  tractor.position.set(-28.7,.005,84.22);tractor.rotation.y=2.56;tractor.name='Support cab';
  const b=new Batch(),w=1.22;
  const cabin=[[-2.53,.37],[-2.59,1.3],[-1.92,2.6],[-1.15,3.6],[-.8,3.76],[1.25,3.77],[1.3,.52]];
  const side=(v,s)=>[s*w,v[1],v[0]];
  for(let i=0;i<cabin.length-1;i++){
    const a=cabin[i],d=cabin[i+1];
    b.quad(side(a,-1),side(a,1),side(d,1),side(d,-1),i===1||i===2?0x19222d:0x616d77);
  }
  for(const sign of [-1,1]){
    const p=([z,y])=>[sign*(w+.01),y,z];
    b.quad(...[cabin[0],cabin[1],[1.3,1.4],cabin[6]].map(p),0x69717c);
    b.quad(...[cabin[1],cabin[3],[.05,3.55],[.19,1.4]].map(p),0x222b33);
    b.quad(...[[.19,1.4],[.05,3.55],cabin[5],[1.3,1.4]].map(p),0x54606c);
    b.quad(...[cabin[3],cabin[4],cabin[5],[.05,3.55]].map(p),0x899095);
    b.box(sign*1.28,2.11,-1.1,.19,.41,.2,0x20252e);
    b.box(sign*.92,1.04,-2.645,.4,.05,.035,0xbac5d1);
  }
  b.box(0,.61,1.04,2.5,.47,6.88,0x23292e);b.box(0,1.98,1.27,2.41,3.32,.12,0x454e58);
  b.box(0,.7,4.55,2.4,.08,.04,0x6d2d23);
  const tires=new T.InstancedMesh(new T.CylinderGeometry(.52,.52,.33,18),new T.MeshStandardMaterial({color:0x10131a}),6);
  let n=0;
  for(const a of [1,-1])for(const k of [-1.15,2.58,3.85]){
    const m=new T.Matrix4().makeRotationZ(Math.PI/2);m.setPosition(a*1.17,.52,k);tires.setMatrixAt(n++,m);
  }
  tractor.add(tires);b.addTo(tractor,'tractor surfaces');scene.add(tractor);
  site.blockers?.push({x:20.1,z:8.05,w:3.6,h:1.24,d:4.55},{x:-28.7,z:84.22,w:5,h:3.8,d:7.6});
}
