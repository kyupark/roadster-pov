import * as T from 'three';
import {createRoadster} from './roadster.js';
import {supportVehicles} from './support.js';
import {createSite} from './site.js';
import {createCockpit} from './cockpit.js';
import {ramp,clamp,smooth,replay} from './flight.js';
import {axisQuat} from './free.js';
import {createExhaust,contactShadow} from './exhaust.js';

const pi=Math.PI,V=T.Vector3;
const y=new V(0,1,0);
const front=new V(0,0,-1);
function studio(renderer,scene){
  const sky=new T.Scene();
  sky.background=new T.Color(0x172130);
  const rect=(x,y,z,w,h,power,tint)=>{
    const m=new T.MeshBasicMaterial({color:new T.Color(tint).multiplyScalar(power),side:T.DoubleSide});
    const plane=new T.Mesh(new T.PlaneGeometry(w,h),m);
    plane.position.set(x,y,z);plane.lookAt(0,0,0);sky.add(plane);
  };
  rect(-4,6,2,10,1.1,5.5,0xf5fcff);rect(1,7,-3,14,2.3,3.3,0xe1efff);
  rect(5,2,2,1.2,6,5.2,0xf4f7ff);rect(-8,1,0,16,.35,3,0xb5d4fc);
  rect(3,-1,7,11,.26,1.6,0xff5654);rect(-1,1,-8,9,.21,6,0xdce9ff);
  const gen=new T.PMREMGenerator(renderer);
  const env=gen.fromScene(sky,.015,.1,30);
  scene.environment=env.texture;scene.environmentIntensity=.86;
  gen.dispose();sky.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});
  scene.add(new T.HemisphereLight(0xe1efff,0x47556c,1.28));
  const key=new T.DirectionalLight(0xf6faff,2.08);key.position.set(4,7,2);
  const rim=new T.DirectionalLight(0xc1ddff,1.1);rim.position.set(-4,2,-6);
  scene.add(key,rim);
}
export function createWorld(){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,16/9,.022,1500);
  scene.add(camera);studio(renderer,scene);
  const site=createSite(scene,ramp),car=createRoadster(),cockpit=createCockpit();
  camera.add(cockpit.root);scene.add(car.root);supportVehicles(scene,car,site);
  const exhaust=createExhaust(scene),shade=contactShadow(scene);
  const pivot=new V(),camBack=new V(),target=new V(),up=new V();
  const size=new T.Vector2();
  let lastView='';
  function setCamera(s,view,aspect,look){
    const onboard=view==='cockpit'||view==='split';
    const {x,y:height,z,q,t}=s;
    pivot.set(x,height,z);
    cockpit.root.visible=onboard;car.root.visible=!onboard;
    camera.aspect=aspect;
    if(onboard){
      // Pitch follows the car. On the curve look into the bend and just below the horizon on release.
      const r=s.mode==='replay';
      const gaze=r?smooth(-5,.7,s.rampS)*(1-smooth(25,33,s.rampS))*.143:-.082-.10*smooth(3,17,s.altitude);
      const down=r?smooth(32,40,s.rampS)*(.071+.275*smooth(8.5,9.7,s.sourceT)*(1-smooth(10.87,12.60,s.sourceT))):0;
      const rumble=s.thrust*.004+Math.min(.0013,s.speed*.00012)*(s.contact?1:.2);
      const jolt=(r?.043:0)*Math.exp(-Math.pow((s.sourceT-13.68)/.09,2));
      camera.position.set(-.025,1.016-jolt+Math.sin(t*55)*rumble,.037).applyQuaternion(q).add(pivot);
      camera.quaternion.copy(axisQuat(down,0,0)).multiply(q).multiply(axisQuat(gaze+Math.sin(t*47)*rumble*.35+look.pitch,look.yaw,0));
      camera.fov=aspect<.72?78:aspect<1.25?69:64;
      cockpit.update(s,aspect,camera.fov,look);
    }else if(view==='observer'){
      // Use tracking calibration when supplied. A second angle can be inspected without affecting physics.
      const proj=s.observer;
      if(proj){
        camera.position.fromArray(proj.position);
        camera.rotation.set(proj.pitch,proj.yaw,proj.roll,'YXZ');
        camera.fov=T.MathUtils.radToDeg(2*Math.atan(540/proj.focal));
      }else{
        camera.position.set(25,3,57);camera.up.copy(y);camera.lookAt(0,10,0);
        camera.fov=27;
      }
    }else{
      const isFree=s.mode==='free';
      const dist=aspect<1?7.9:6.35;
      if(isFree){
        const onFilm=s.edit==='free';
        const move=onFilm?smooth(3.58,8.85,t):0;
        const pull=onFilm?smooth(3.32,5.28,t)*(1-smooth(5.38,8.87,t)):0;
        const orbit=1.96*move;
        const bankRoom=(1-Math.cos(s.roll))*.5;
        const qa=axisQuat(0,s.yaw+look.yaw+orbit,0);
        camBack.set(.5,2.58+s.speed*.04+look.pitch*5+pull*9.6-move*.82,dist+.048*s.speed+pull*1.55+1.16*bankRoom).applyQuaternion(qa).add(pivot);
        target.set(0,.70-.19*move-2.34*pull,-1.40*(1-move)).applyQuaternion(qa).add(pivot);
        camera.up.set(-s.bank*.18,1,0).applyQuaternion(qa).normalize();
      }else{
        // Chase around the bend, then swing off the roll axis to keep the horizon readable.
        const u=smooth(7.95,10.43,s.sourceT);
        const pitch=s.pitch;
        const bodyUp=new V(0,1,0).applyAxisAngle(new V(1,0,0),pitch);
        const base=new V(0,0,1).applyAxisAngle(new V(1,0,0),pitch);
        const arm=3.48+1.5*Math.sin(pitch);
        const side=1.35+3.8*smooth(3.25,6.1,s.sourceT);
        camBack.copy(pivot).addScaledVector(base,dist).addScaledVector(bodyUp,arm).addScaledVector(new V(1,0,0),side);
        const open=new V(6.4,2.85,-6.9).add(pivot);
        camBack.lerp(open,u);
        target.copy(pivot).addScaledVector(base,-1.3).addScaledVector(bodyUp,.49*(1-u));
        camera.up.set(Math.sin(pitch)*.7,1,-.22*Math.sin(pitch)).normalize();
        if(look.yaw||look.pitch)camBack.sub(pivot).applyAxisAngle(y,look.yaw).add(pivot).y+=look.pitch*6;
      }
      camBack.y=Math.max(.65,camBack.y);camera.position.copy(camBack);camera.lookAt(target);
      camera.fov=isFree?48:43;
    }
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    lastView=view;
  }
  function render(s,w,h,view,look={yaw:0,pitch:0}){
    renderer.getSize(size);if(size.x!==w||size.y!==h)renderer.setSize(w,h,false);
    // Control coordinates refer to an upright contact patch. Rotate around
    // the cabin center instead of dragging the whole vehicle below the axle.
    let body=s;
    if(s.mode==='free'){
      const delta=new V(0,.55,0).sub(new V(0,.55,0).applyQuaternion(s.q));
      body={...s,x:s.x+delta.x,y:s.y+delta.y,z:s.z+delta.z};
    }
    car.root.position.set(body.x,body.y,body.z);car.root.quaternion.copy(s.q);car.update(s);
    setCamera(view==='chase'?s:body,view,w/h,look);site.update(body,camera);shade(s);exhaust.update(body);
    renderer.render(scene,camera);
    return renderer.domElement;
  }
  return {render,renderer,camera,scene,site,car,cockpit};
}
