// These controls are authored for play. They are deliberately separate from the fitted camera take.
import { Euler, Quaternion, Vector3 } from 'three';
const clamp=(x,l,h)=>Math.min(h,Math.max(x,l)), mix=(a,b,t)=>a+(b-a)*t;
const exp=(x,y,rate,dt)=>mix(x,y,1-Math.exp(-rate*dt));
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const tau=2*Math.PI;
const identity=new Quaternion();
export const pad={x:30,z:120,radius:6};
export const axisQuat = (pitch=0,yaw=0,roll=0) => new Quaternion().setFromEuler(new Euler(pitch,yaw,roll,'YXZ'));
export function newFlight(from){
  const q=from.q?.clone() || axisQuat(from.pitch,from.yaw,from.roll);
  const f=new Vector3(0,0,-1).applyQuaternion(q);
  // Near vertical we keep the direction across the lip instead of guessing a yaw from noise.
  const yaw=Math.hypot(f.x,f.z)>.15?Math.atan2(-f.x,-f.z):Math.PI;
  const alt=Math.max(0,from.y);
  return {...from,mode:'free',phase:'PILOT',t:0,elapsed:0,sourceT:0,
    launch:alt<.2,landing:'',altitude:alt,contact:alt<.025,
    x:from.x || 0,y:alt,z:from.z,vx:f.x*from.speed,vy:clamp(from.climb || 0,-4,6),vz:f.z*from.speed,
    pitch:0,yaw,roll:0,steer:0,thrust:.5,q,offset:q.clone().premultiply(axisQuat(0,yaw,0).invert()),
    spinTime:-1,spinHeld:false,edge:false,score:0,turn:0,distance:from.distance || 0,bank:0,collect:0};
}
export function fly(s,keys,dt,world={}){
  // Fixed substeps keep low frame rates and high frame rates on the same trajectory.
  const steps=Math.max(1,Math.ceil(dt*120-1e-7));
  for(let i=0;i<steps;i++)advance(s,keys,dt/steps,world);
  return s;
}
const down=(a,k)=>Number(a.has(k));
function advance(s,k,h,world){
  s.t+=h;s.elapsed=s.t;
  const steer=down(k,'KeyD')-down(k,'KeyA');
  const throttle=down(k,'KeyW')-down(k,'KeyS');
  const side=down(k,'KeyE')-down(k,'KeyQ');
  const up=down(k,'Space'), drop=down(k,'ShiftLeft');
  if(up||drop)s.launch=false;
  const autopop=s.launch && s.t<1.5;
  if(s.launch&&s.t>1.5)s.launch=false;
  s.steer=exp(s.steer,steer,5,h);
  s.turn=exp(s.turn,s.steer*(1.05+.22*Math.min(s.speed/12,1)),4,h);
  s.yaw=wrap(s.yaw-s.turn*h);
  const fx=-Math.sin(s.yaw),fz=-Math.cos(s.yaw);
  const forward=s.vx*fx+s.vz*fz, strafe=s.vx*-fz+s.vz*fx;
  const fTarget=throttle>0?32:throttle<0?(forward>1?-4:-9):0;
  const long=exp(forward,fTarget,throttle<0?.85:throttle>0?.62:.45,h);
  const lat=exp(strafe,side*12,side?2.3:1.94,h);
  s.vx=fx*long-fz*lat;s.vz=fz*long+fx*lat;
  s.vy=exp(s.vy,(up||autopop?8:0)-(drop?(s.y<2?1.65:6.8):0),3.35,h);
  if(s.y<2.2 && drop)s.vy=Math.max(s.vy,-Math.max(1.2,s.y*2.3));
  // A low-altitude roll must finish before the suspension can meet the pavement.
  if(s.spinTime>=0 && s.y<2.5)s.vy=Math.max(s.vy,-Math.max(0,s.y-1.65)*4);
  if(s.y>39)s.vy=Math.min(s.vy,(44-s.y)*2.0);
  s.x+=s.vx*h;s.z+=s.vz*h;s.y=Math.max(0,s.y+s.vy*h);
  s.edge=false;
  const limits=[['x','vx',-105,132],['z','vz',-94,322]];
  for(const [a,v,lo,hi] of limits){
    if(s[a]<lo || s[a]>hi){s[a]=clamp(s[a],lo,hi);s[v]*=-.22;s.edge=true}
  }
  if(world.avoid)world.avoid(s,h);
  if(s.y<=.001){s.y=0;s.vy=Math.max(0,s.vy)}
  s.contact=s.y<=.012;s.altitude=s.y;
  // The free-air drag model alone left the car sliding on the landing mark.
  // Add tire friction at rest, leaving steering, reverse and launch available.
  if(s.contact && !throttle && !side && !up && !autopop){
    const groundSpeed=Math.hypot(s.vx,s.vz);
    const retain=groundSpeed>.012?Math.max(0,1-1.9*h/groundSpeed):0;
    s.vx*=retain;s.vz*=retain;
  }
  s.speed=Math.hypot(s.vx,s.vy,s.vz);s.climb=s.vy;s.distance+=h*s.speed;
  const p=Math.min(1,s.y/3);
  s.pitch=exp(s.pitch,p*(.026*s.vy-.075*throttle),5.2,h);
  s.bank=exp(s.bank,p*(-.38*s.steer-.16*side),4.8,h);
  if(k.has('KeyF')&&!s.spinHeld&&s.y>=4.2&&s.spinTime<0)s.spinTime=0;
  s.spinHeld=k.has('KeyF');
  s.roll=s.bank;
  if(s.spinTime>=0){
    s.spinTime+=h;
    const u=clamp(s.spinTime/1.32,0,1);
    s.roll-=tau*u*u*(3-2*u);
    if(u>=1)s.spinTime=-1;
  }
  const transition=clamp(s.t/.85,0,1);
  const off=s.offset.clone().slerp(identity,transition*transition*(3-2*transition));
  s.q=axisQuat(s.pitch,s.yaw,s.roll).multiply(off);
  s.thrust=exp(s.thrust,s.contact?0:clamp(.46+.28*(up||autopop)+.11*Math.abs(throttle)-.15*drop+.08*Math.abs(s.turn),0,1),7,h);
  s.range=Math.hypot(pad.x-s.x,pad.z-s.z);
  s.targetBearing=wrap(Math.atan2(pad.x-s.x,-(pad.z-s.z))+s.yaw);
  if(s.contact && s.range<pad.radius && s.speed<2)s.landing='ON TARGET';
  else if(!s.contact || s.range>=pad.radius)s.landing='';
  s.phase=s.landing||(s.contact?'ON GROUND':s.spinTime>=0?'ROLL':s.climb>1?'CLIMB':s.climb< -1?'DESCEND':'FREE FLIGHT');
}
// The recorded input pass uses the same public controls as a human pilot.
export function demoKeys(t){
  const keys=new Set();
  if(t<2.4675)keys.add('KeyW');
  if(t<2.54)keys.add('Space');
  if(t>.16 && t<.65917)keys.add('KeyA');
  if(t>2.24 && t<2.43)keys.add('KeyF');
  if(t>2.83 && t<5.02)keys.add('KeyS');
  if(t>3.60 && t<7.96)keys.add('ShiftLeft');
  return keys;
}
