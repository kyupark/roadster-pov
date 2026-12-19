import { Vector3 } from 'three';
import { axisQuat,newFlight,fly,demoKeys } from './free.js';
const PI=Math.PI;
export const fps=24000/1001, sourceStart=51/fps, length=324/fps;
export const ramp={radius:10,width:3.66,top:10,bottom:7,landingZ:56.87,crossSlope:.65};
const arc=PI*ramp.radius;
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const smooth=(l,h,s)=>{let v=clamp((s-l)/(h-l));return v*v*(3-2*v)};

// Shape-preserving cubic Hermite interpolation. Time is always absolute source time.
export function curve(arr){
  const d=arr.slice(1).map(([t,v],i)=>(v-arr[i][1])/(t-arr[i][0]));
  const m=arr.map(([t],i)=>{
    if(i===0)return d[0];
    if(i===arr.length-1)return d[i-1];
    if(d[i-1]*d[i]<=0)return 0;
    let a=arr[i+1][0]-t, b=t-arr[i-1][0], w=2*a+b,u=a+2*b;
    return (w+u)/(w/d[i-1]+u/d[i]);
  });
  return t=>{
    if(t<=arr[0][0])return arr[0][1];
    let i=arr.findIndex(row=>row[0]>=t);
    if(i<0)return arr.at(-1)[1];
    const [l,a]=arr[i-1],[r,b]=arr[i],u=(t-l)/(r-l);
    return a+(b-a)*u*u*(3-2*u)+(r-l)*u*(1-u)*(m[i-1]*(1-u)-m[i]*u);
  };
}
// Time series below are in the camera's edited time. Physical flight time can differ.
const release=9.41, touchdown=13.67;
const arclength=curve([[2.12,-.95],[2.65,-.95],[3,-.59],[3.32,.19],[3.63,1.12],[3.96,2.42],[4.18,3.62],[4.34,4.71],[4.67,7.63],[5,10.4],[5.34,13.01],[5.67,15.39],[6.01,17.55],[6.34,19.57],[6.67,21.5],[7.01,23.44],[7.34,25.45],[7.67,27.57],[8.01,29.85],[8.20,31.42],[8.51,33.91],[8.84,36.73],[9.18,39.66],[release,arc+ramp.top],[9.75,arc+13.78],[10.25,arc+19.55],[10.75,arc+25.53],[11.25,arc+31.56],[11.75,arc+37.45],[12.25,arc+42.93],[12.75,arc+48.15],[13.25,arc+53.08],[touchdown,arc+56.87],[14.25,arc+61.56],[15.8,arc+72.3]]);
const airHeight=curve([[9.41,19.45],[9.64,19.34],[9.98,18.26],[10.49,14.42],[10.99,8.92],[11.49,4.69],[11.96,3.23],[12.5,2.49],[12.99,1.44],[13.34,.82],[touchdown,.55],[15.8,.55]]);
const rotation=curve([[9.66,0],[9.73,2.8],[9.86,15.1],[9.96,34.2],[10.06,58.7],[10.16,76.4],[10.23,92.1],[10.36,112.5],[10.46,133.1],[10.56,153.6],[10.66,167],[10.76,180.1],[10.89,186.1],[11.06,182.6],[11.46,180]].map(([t,deg])=>[t-.108,deg/180]));
const jet=curve([[9.4,0],[9.69,.5],[9.87,.24],[10.05,.18],[10.44,.31],[10.72,.58],[11.1,1],[11.47,.96],[11.94,.74],[12.7,.66],[13.35,.56],[13.63,.2],[13.72,0]]);
export const events=[
  [0,'Run-up'],[3.25-sourceStart,'Climb'],[8.20-sourceStart,'Inverted'],[release-sourceStart,'Release'],[10.65-sourceStart,'Braking'],[touchdown-sourceStart,'Touchdown']
];
function pose(v){
  const s=arclength(v);
  const pitch=clamp(s/ramp.radius,0,PI);
  const roll=PI*rotation(v);
  const q=axisQuat(pitch,0,roll);
  let p;
  if(v<=release){
    const inset=.10*smooth(0,2.5,s)*(1-smooth(arc-2.5,arc,s));
    p=new Vector3(0,ramp.radius-(ramp.radius-inset)*Math.cos(pitch),-ramp.radius*Math.sin(pitch));
    if(s<0)p.z=-s;
    if(s>arc)p.z=s-arc;
  } else {
    p=new Vector3(0,airHeight(v),s-arc);
    p.sub(new Vector3(0,.55,0).applyQuaternion(q));
    p.y=Math.max(0,p.y);
  }
  return {p,q,pitch,roll,s};
}
export function replay(t){
  t=clamp(t,0,length);
  const v=sourceStart+t;
  const {p,q,pitch,roll,s}=pose(v),a=pose(v-.016).p,b=pose(v+.016).p;
  const velocity=b.sub(a).multiplyScalar(1/.032);
  const phase=events.filter(e=>t>=e[0]).at(-1)[1].toUpperCase();
  return {mode:'replay',t,sourceT:v,x:p.x,y:p.y,z:p.z,q,altitude:p.y,speed:velocity.length(),climb:velocity.y,
    pitch,roll,yaw:0,steer:0,thrust:jet(v),contact:v<release||v>=touchdown,distance:s-arclength(sourceStart),
    rampS:s,phase,velocity};
}
// With this framing the original frame remains intact vertically. The horizontal crop follows Tesla's own pan.
export const cropCenter=curve([[2.1,.496],[4,.507],[5.7,.538],[7.1,.537],[8.05,.508],[9.23,.455],[9.61,.448],[10.22,.486],[11.51,.50],[12.61,.445],[13.83,.437],[15.78,.484]]);
export function controlStart(){
  const s=replay(13.99-sourceStart);s.speed=6.2;s.climb=0;
  return newFlight(s);
}
export const cut={hook:1.75,offset:2.61-sourceStart,tail:14.92-sourceStart,free:9};
cut.split=cut.tail-cut.offset;cut.startFree=cut.hook+cut.split;cut.end=cut.startFree+cut.free;
const playback=[controlStart()];
function demoAt(t) {
  const frame=Math.round(t*120);
  while(playback.length<=frame){
    const prev=playback.at(-1);
    const next={...prev,q:prev.q.clone()};
    fly(next,demoKeys(prev.t),1/120);
    playback.push(next);
  }
  const s=playback[frame];return {...s,q:s.q.clone()};
}
export function film(t){
  if(t<cut.hook)return {...replay(9.41-sourceStart+t),view:'split',edit:'hook'};
  if(t<cut.startFree)return {...replay(cut.offset+t-cut.hook),view:'split',edit:'take'};
  const u=t-cut.startFree;
  return {...demoAt(u),view:u<2.05?'cockpit':'chase',edit:'free',keys:[...demoKeys(u)]};
}
