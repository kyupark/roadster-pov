import * as THREE from 'three';
import { makeAvoid } from './field-collision.js';
import { makeGrain } from './field-geometry.js';
import { addGround } from './field-ground.js';
import { addRamp } from './field-ramp.js';
import { addAirfield } from './field-lights.js';

export const SITE = Object.freeze({
  radius:10, width:3.66, top:10, bottom:7, crossing:40, crossSlope:.88,
  pad:{x:30,z:120,radius:6}, asphalt:{xMin:-27,xMax:55,zMin:-55,zMax:350}
});

export function createSite(scene,config={}){
  const cfg={...SITE,...config};
  const root = new THREE.Group();
  root.name='Night test facility';
  scene.add(root);
  scene.background=new THREE.Color(0x05080e);
  scene.fog = new THREE.FogExp2(0x101825,.00435);
  const uniforms={
    grain:{value:makeGrain()},
    car:{value:new THREE.Vector3(0,0,6)},axis:{value:new THREE.Vector3(0,0,-1)},
    clock:{value:0},run:{value:-6},trail:{value:-12},freeMix:{value:0},
    crossing:{value:cfg.crossing},crossSlope:{value:cfg.crossSlope},launch:{value:0},stage:{value:0}
  };
  addGround(root,uniforms);
  addRamp(root,cfg,uniforms);
  const field=addAirfield(root,cfg,uniforms);
  const ease=THREE.MathUtils.smoothstep;
  function update(state,camera){
    const {t=0,x=0,y=0,z=0,sourceT=t+2.127,mode='replay',q}=state;
    const free=mode==='free';
    const useTime=free?17.4+t:sourceT;
    uniforms.clock.value=useTime;
    uniforms.car.value.set(x,y,z);
    const f=uniforms.axis.value;
    f.set(0,0,-1);
    if(q)f.applyQuaternion(q);
    else f.applyEuler(new THREE.Euler(state.pitch??0,state.yaw??0,state.roll??0,'YXZ'));
    uniforms.run.value=free?-20:(state.rampS??-z);
    uniforms.stage.value=ease(useTime,6.1,6.78);
    uniforms.trail.value=free?-10:
      -cfg.bottom-1+(cfg.bottom+cfg.radius*Math.PI+cfg.top+4)*Math.max(0,(useTime-6.72)/3.38);
    uniforms.freeMix.value=free?ease(t,0,1.3):0;
    field.update?.(state,camera);
  }
  return {root,update,config:cfg,blockers:field.blockers,avoid:makeAvoid(cfg,field.blockers)};
}
