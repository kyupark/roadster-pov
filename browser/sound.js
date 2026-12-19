// Roadster sound design. Browser worklet and the offline WAV render use the
// very same stateful source. No recordings or network assets are involved.
const PI2 = 2 * Math.PI;
const sat = x => Math.min(1, Math.max(0, x));
const finite = x => Number.isFinite(x) ? x : 0;
const pole = (hz, rate) => 1 - Math.exp(-PI2 * hz / rate);
const decay = (seconds, rate) => Math.exp(-1 / (seconds * rate));
const wrapped = x => Math.atan2(Math.sin(x), Math.cos(x));
const sine = Math.sin;

function controls(s) {
  const altitude = Math.max(0, finite(s.altitude));
  return {
    t: finite(s.t), speed: Math.min(160, Math.abs(finite(s.speed))),
    climb: Math.max(-70, Math.min(70, finite(s.climb))), altitude,
    steer: Math.max(-1, Math.min(1, finite(s.steer))),
    pitch: finite(s.pitch), roll: finite(s.roll), thrust: sat(finite(s.thrust)),
    contact: s.contact == null ? altitude < .08 : !!s.contact,
    outside: s.view === 'chase' ? 1 : s.view === 'split' ? .58 : 0,
    free: s.mode === 'free',
  };
}

// Cheap multiplicative smoothing and independent short-delay paths keep
// control-rate discontinuities away from the driver and the reflections.
function engine(rate) {
  const inv = 1 / rate, tau = PI2 / rate;
  let seed = 0x4be321f1;
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed / 2147483648;
  }
  const delay = seconds => new Float32Array(Math.round(seconds * rate));
  const slapL = delay(.0733), slapR = delay(.1047);
  const tailL = delay(.2339), tailR = delay(.2821);
  let sl = 0, sr = 0, tl = 0, tr = 0, echoL=0, echoR=0;
  const low = pole(96, rate), body = pole(300, rate), hiss = pole(2800, rate);
  const mid = pole(1200, rate), sub = pole(28, rate), lag = pole(12, rate);
  const slow = pole(3.4, rate), smooth = pole(7.7, rate), fast = pole(85, rate);
  const edge = pole(5700, rate), dc = pole(22, rate), flap = pole(33, rate);
  const powerDown = decay(.092, rate), ventDown = decay(.34,rate);
  const shotDown = decay(.104,rate), snapDown = decay(.017,rate);
  const slamDown = decay(.115,rate), rubberDown = decay(.026,rate);
  const fall = decay(.28,rate), grain = decay(.006,rate);
  let aim = controls({}), prev, physical = 0, side = 0, speed = 0, fan = 0;
  let targetFan = 0, air = 0, outside = 0, power = 0, compression = 0;
  let gas = 0, vent = 0, strike = 0, latch = 0, impact = 0, skid = 0;
  let secondHit = 0, secondGain = 0, avgFall = 0, freeAge = 0, cooldown = 0;
  let vL=0, vR=0, wL=0, wR=0, rL=0, rR=0, hL=0, hR=0, gL=0, gR=0;
  let dampL=0, dampR=0, dcL=0, dcR=0;
  let pFan=0,pMotor=0,pGas=0,pHit=0,pRack=0,pFlutter=0,pSlip=0;
  let gust=0, density=0, warp=0, jitter=0, flut=0, grit=0;
  let motor=0, travel=0, grainEnv=0, load=0, pitchShift=0, orientation=0;
  let surge=0, doppler=0, servo=0, velocity=0, launch=0;
  let spinLatch=false, spoolDown=0, pRotor=0, pValve=0, pDrive=0, thrustNote=0;
  let weakJet=0, highJet=0, pulse=0, rollEnvelope=0, pBoost=0;
  const pulseDecay=decay(.21,rate), relax=decay(.58,rate);
  let input = false;
  function push(s) {
    const f=controls(s);
    const dt=prev ? f.t-prev.t : 0;
    const cut = !prev || dt < -.001 || dt > .45 || prev.free !== f.free;
    const dtime = Math.max(.008,dt);
    if(!input){
      speed = f.speed;
      outside = f.outside;
      fan = .12 + .35*sat(speed/24);
      physical = +f.contact;
      input = true;
    }
    if(cut) {
      avgFall = freeAge = 0;
      load = orientation = 0; spinLatch=false; pitchShift=0;
      if(f.thrust > .15) {
        gas = Math.max(gas,.64*f.thrust);
        strike = Math.max(strike,.65*f.thrust);
      }
      // Brief inverter precharge when the driver takes over.
      if(f.free) {servo=.8; launch=.48;}
    } else if(dt>0){
      const turn = wrapped(f.roll-prev.roll) / dtime;
      const tilt = wrapped(f.pitch-prev.pitch) / dtime;
      orientation = sat(Math.hypot(turn,tilt)/3.4);
      load = sat(Math.abs(f.speed-prev.speed)/dtime/17);
      pitchShift = Math.max(-1, Math.min(1, turn*.35 + tilt*.1));
      // A brief corrective puff at the start and the braking side of a roll.
      if(!f.contact && orientation>.55 && !spinLatch){
        pulse=1; spinLatch=true; rollEnvelope=1;
      } else if(spinLatch && orientation<.31){
        pulse=.71; spinLatch=false;
      }
      if(prev.contact && !f.contact){
        latch = 1;
        vent = Math.max(vent,.65);
        freeAge = 0;
        avgFall = 0;
        gas = Math.max(gas,.38);
      }
      if(f.contact && !prev.contact && freeAge>.062){
        // Use the incoming descent. The first grounded frame is normally
        // clamped to zero vertical velocity by the vehicle solver.
        const gain = .32+.68*sat((Math.max(avgFall,-prev.climb)+.7)/7.7);
        impact = gain; skid=gain; pHit=0; pRack=0;
        secondGain = gain*.57;
        secondHit = Math.round((.052+.045*(1-sat(f.speed/25)))*rate);
        vent = Math.max(vent,.66*gain);
      }
      if ((f.thrust>.15 && prev.thrust<=.15) || f.thrust-prev.thrust>.27) {
        if(cooldown<=0) {
          gas = Math.max(gas, .48+.52*f.thrust);
          strike = Math.max(strike, .46+.26*f.thrust);
          pGas=0;
          cooldown=.20;
        }
      }
      if(prev.thrust - f.thrust > .18 || (prev.thrust>.1 && f.thrust<=.1)){
        vent=Math.max(vent, .24+.73*compression);
        spoolDown=Math.max(spoolDown,compression);
      }
      if(prev.speed<1.2 && f.speed>=1.2) launch=.8;
    }
    const suction = Math.sqrt(Math.max(0, (1 - Math.cos(f.pitch)*Math.cos(f.roll))*.5));
    targetFan = f.contact ? .105+.41*sat(f.speed/27)+.57*suction : .09;
    aim=f;
    prev = f;
  }

  function render(left,right,from=0,to=left.length){
    if(!input)return;
    const goalAir = sat((Math.hypot(aim.speed,aim.climb)*.92+orientation*7)/43);
    const goalMotor = aim.contact ? sat(aim.speed/8)*(.55+.43*load) : .12+.34*goalAir;
    const goalSurge = sat(Math.abs(aim.climb)/9 + .48*load + .52*orientation);
    const goalSide = aim.steer*.29 + pitchShift*.31 + Math.sin(aim.roll)*.34;
    const goalDoppler = Math.min(.085,Math.max(-.085,-aim.climb/172)) * aim.outside;
    const goalVel = sat(aim.speed/32);
    const near = 1/(1+.079*aim.altitude);
    const goalTouch = +aim.contact;
    for(let i=from;i<to;i++){
      physical += smooth*(goalTouch-physical);
      speed += lag*(aim.speed-speed);
      outside += slow*(aim.outside-outside);
      fan += (aim.contact ? poleFanUp : poleFanDown)*(targetFan-fan);
      air += slow*(goalAir-air);
      motor += slow*(goalMotor-motor);
      velocity += slow*(goalVel-velocity);
      side += slow*(goalSide-side);
      doppler += slow*(goalDoppler-doppler);
      power += (aim.thrust>power ? fast : lag)*(aim.thrust-power);
      surge += slow*(goalSurge - surge);
      thrustNote += slow*(power - thrustNote);
      compression += smooth*(power-compression);
      if(!aim.contact){
        avgFall = Math.max(avgFall*fall,-aim.climb);
        freeAge += inv;
      }
      cooldown -= inv;
      if(secondHit>0 && --secondHit===0){
        impact+=secondGain; skid+=secondGain*.91;
        pRack=0;
      }
      const nL=random(), nR=random(), n=random();
      // Noise decomposed into physical bands. The shared low rumble stays
      // mono at the subwoofer, while the two window streams decorrelate.
      vL += low*(nL-vL); vR += low*(nR-vR);
      wL += body*(nL-wL); wR += body*(nR-wR);
      rL += mid*(nL-rL); rR += mid*(nR-rR);
      hL += hiss*(nL-hL); hR += hiss*(nR-hR);
      gL += edge*(nL-gL); gR += edge*(nR-gR);
      gust += sub*(n-gust); density += low*(n-density);
      warp += slow*(n-warp);
      jitter += flap*(nL-jitter);
      flut += lag*(nR-flut);
      grit += mid*(n-grit);
      const turb=Math.max(.33, 1 + 4.8*flut + 3.6*jitter + 8.4*warp);
      const d=1+doppler;
      pBoost += tau*(57 + 72*fan + 67*fan*fan + 2.1*surge + 16*flut)*d;
      pDrive += tau*(29+17*thrustNote+18*air+6*surge+11*warp)*d;
      pRotor += tau*(11.5+power*22+speed*.12+surge*7.2+12*flut);
      pValve += tau*(368+155*thrustNote+86*surge+212*spoolDown+140*pulse+111*warp)*d;
      weakJet += polePlume*(n-weakJet);
      highJet += poleJet*(n-highJet);
      pFlutter += tau*(6.2 + 11.3*fan + 1.4*flut);
      pFan += tau*(19.6+70*fan+warp*31+jitter*8)*d;
      pMotor += tau*(64+speed*10.45+warp*63+jitter*11)*d;
      pGas += tau*(38.4+47.8*gas+73*strike+5.3*power);
      pHit += tau*(33.3+42*impact);
      pRack += tau*(108+99*skid);
      pSlip += tau*(1010-432*servo+55*warp+81*skid);
      travel += speed*inv;
      if(travel>3.82){
        travel-=3.82;
        grainEnv=physical*velocity*(.44+.22*n);
      }

      // Axial fan, blade pass and bearing overtones. Cross modulating the
      // blade and motor phases avoids an organ-like set of fixed harmonics.
      const phase = pFan + .09*sine(pFlutter) + .12*warp;
      const blade = sine(phase*5+.23*sine(phase*2)) + .46*sine(phase*10+.67*sine(pFlutter*.51));
      const spool = fan*(.040*sine(phase)+.021*sine(phase*2.019)+.013*blade)
                      *(.90+.11*sine(pFlutter)+2*flut);
      const whine = motor*(.033*sine(pMotor+.53*sine(phase)) +
                        .014*sine(2.96*pMotor+.25*sine(pFlutter)) +
                        .005*sine(6.1*pMotor+.43*sine(phase*3.1)));
      const valve = (.018*spoolDown+.008*thrustNote+.022*pulse+.013*servo)*
          (sine(pValve+.73*sine(pRotor))+.35*sine(pValve*1.96+flut*10));
      const resonance = (.04*thrustNote+.015*surge+.014*rollEnvelope+.023*pulse)*
          (sine(pDrive+.24*sine(pRotor*.5))+.65*sine(2.026*pDrive+.31*sine(pRotor))+
          .34*sine(3.23*pDrive+.18*sine(pValve*.22)));
      // Whistle climbs with suction load as the road climbs over the yoke.
      const blower = fan*fan*(.039*sine(pBoost+.1*sine(phase))+
                        .022*sine(3.02*pBoost+.32*sine(pRotor))+.010*sine(4.95*pBoost));
      const drive = 1.26*valve + resonance + blower + 1.26*spool + 1.42*whine + .022*servo*sine(pSlip) +
                   .019*launch*sine(.47*pMotor+2.1*launch);
      // Airfield, traction and undertray sound independent of gas pressure.
      const road = physical*velocity;
      const dim = .65+.35*outside;
      const bass = (density-gust)*(.094+.36*fan+.69*road+.32*air) +
                   gust*(.21+1.31*road+.72*air) + grit*grainEnv*.11;
      const wash = (.038+.15*fan+.21*road+.25*air)*(.94+3*warp);
      const fly = (.004+.048*air+.022*fan+.035*road)*dim;
      // Cold-gas exhaust. A valve click, a rapid pressure-drop impulse,
      // the turbulent jet and a softer shutoff plume have separate lives.
      // Continuous hover is considerably quieter than firing the control jets.
      const pressure = .29+.29*power+.24*surge+.14*near;
      const puff = .48*pulse+.24*gas+.10*vent;
      const flutter = 1+(.088+.15*rollEnvelope)*sine(pRotor+.34*sine(pFlutter));
      const plume = (pressure*power+puff+.24*vent)*turb*flutter;
      const subJet = (.165*gas+.046*strike+.10*pulse)*sine(pGas) +
                     (.27*compression+.14*pulse)*(highJet-weakJet)*flutter +
                     (.75+near*.45)*plume*(1.26*(density-gust)+.76*gust);
      const slam = impact*(.32*sine(pHit)+.13*sine(1.79*pHit+.68)+.36*density) +
                   skid*(.16*sine(pRack)+.48*grit) +
                   latch*(.07*sine(phase*3.1)+.37*grit);
      const mech = strike*.095+latch*.078+skid*.16+grainEnv*.027;
      const hot = (.076*plume+.048*strike+.032*vent+.005*launch)*(.55+.45*outside);
      const lowJet = .58*plume + .11*vent + .39*impact;
      const midJet = .18*plume + .087*vent;
      const lr = side*(.55+.60*outside);
      const common = (bass+drive)*(.89+.12*outside)+1.06*slam+subJet;
      const leftBody = wash*vL + fly*(hL-wL) +
                       (1-lr)*(lowJet*(wL-vL)+midJet*(rL-wL)+hot*(gL-rL)+mech*(nL-rL));
      const rightBody = wash*vR + fly*(hR-wR) +
                       (1+lr)*(lowJet*(wR-vR)+midJet*(rR-wR)+hot*(gR-rR)+mech*(nR-rR));
      let outL = common + leftBody + .051*power*lr*sine(phase*2.5);
      let outR = common + rightBody - .051*power*lr*sine(phase*2.5);
      // Two early wall returns feed a cross-coupled, low-passed airfield
      // tail. No pitch changes or resets when the camera switches views.
      const aL=slapL[sl], aR=slapR[sr], bL=tailL[tl], bR=tailR[tr];
      const send = .45+.17*outside+.18*near;
      slapL[sl]=outL*send; slapR[sr]=outR*send;
      echoL += hiss*(aR + .37*bR+.21*bL-echoL);
      echoR += hiss*(aL + .33*bL-.21*bR-echoR);
      tailL[tl]=echoL; tailR[tr]=echoR;
      if(++sl===slapL.length)sl=0;
      if(++sr===slapR.length)sr=0;
      if(++tl===tailL.length)tl=0;
      if(++tr===tailR.length)tr=0;
      const wet=.17+.16*outside;
      outL+=wet*(aL+.68*bL+.18*bR);
      outR+=wet*(aR+.68*bR+.18*bL);
      dampL+=hiss*(outL-dampL); dampR+=hiss*(outR-dampR);
      const glass=.68*(1-outside);
      outL+=glass*(dampL-outL); outR+=glass*(dampR-outR);
      dcL+=dc*(outL-dcL); dcR+=dc*(outR-dcR);
      left[i]=.865*Math.tanh((outL-dcL)*2.47);
      right[i]=.865*Math.tanh((outR-dcR)*2.47);
      gas*=shotDown; vent*=ventDown; latch*=snapDown; strike*=snapDown;
      impact*=slamDown; skid*=rubberDown; grainEnv*=grain;
      servo*=powerDown; launch*=fall; pulse*=pulseDecay; rollEnvelope*=relax; spoolDown*=pulseDecay;
    }
  }
  const polePlume=pole(220,rate), poleJet=pole(690,rate);
  const poleFanUp=pole(1.86,rate), poleFanDown=pole(.84,rate);
  return {push,render};
}

/** Output comprises exactly one video frame interval per input state. */
export function synthesize(states, sampleRate=48000, fps=60){
  if(!Array.isArray(states) || !Number.isFinite(sampleRate) || sampleRate<8000 ||
     !Number.isFinite(fps) || fps<=0) throw new TypeError('Invalid flight audio timeline');
  const n=Math.round(states.length*sampleRate/fps);
  const left=new Float32Array(n), right=new Float32Array(n);
  const source=engine(sampleRate);
  let start=0;
  for(let i=0;i<states.length;i++){
    source.push(states[i]);
    const stop=Math.round((i+1)*sampleRate/fps);
    source.render(left,right,start,stop);
    start=stop;
  }
  const release=Math.min(Math.floor(n/2),Math.floor(sampleRate*.16));
  const fadeIn=Math.min(release,Math.round(sampleRate*.009));
  for(const c of [left,right]){
    for(let i=0;i<fadeIn;i++) c[i]*=Math.sin(i/fadeIn*Math.PI*.5)**2;
    for(let i=0;i<release;i++) c[n-i-1]*=Math.sin(i/release*Math.PI*.5)**2;
  }
  return [left,right];
}

const processorName='roadster-airfield-v1';
if(typeof registerProcessor==='function' && typeof AudioWorkletProcessor!=='undefined'){
  registerProcessor(processorName,class extends AudioWorkletProcessor {
    constructor(){
      super();
      this.source=engine(sampleRate);
      this.disposed=false;
      this.port.onmessage=({data})=>{
        if(data.stop) this.disposed=true;
        else this.source.push(data);
      };
    }
    process(inputs,outputs){
      if(this.disposed)return false;
      this.source.render(outputs[0][0],outputs[0][1]);
      return true;
    }
  });
}

// iPhone and iPad silence Web Audio while the ring/silent switch is set to silent, unless the page asks for a
// playback session. Call from a user gesture. Systems without the Audio Session API get a looping silent clip.
let silentLoop;
function playbackSession(){
  const nav=globalThis.navigator;
  if(!nav)return;
  if(nav.audioSession){try{nav.audioSession.type='playback'}catch{}return}
  const apple=/iP(hone|ad|od)/.test(nav.userAgent)||nav.platform==='MacIntel'&&nav.maxTouchPoints>1;
  if(!apple||silentLoop||!globalThis.document)return;
  silentLoop=document.createElement('audio');
  silentLoop.src='data:audio/mpeg;base64,//sQxAADwAABpAAAACAAADSAAAAETEFNRTQuMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUU0LjBVVVX/+xLEKYPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUU0LjBVVVX/+xDEU4PAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQuMFVVVf/7EsR9A8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQuMFVVVf/7EMSnA8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVV//sSxNCDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVV//sQxNYDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUU0LjBVVVX/+xLE1YPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/+xDE1gPAAAGkAAAAIAAANIAAAARVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7EsTVg8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/7EMTWA8AAAaQAAAAgAAA0gAAABFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sSxNWDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//sQxNYDwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=';
  silentLoop.loop=true;silentLoop.setAttribute('playsinline','');
  silentLoop.play().catch(()=>{silentLoop=undefined});
}
/** Call enable from a user gesture. No audio resources exist before then. */
export function createLiveAudio(){
  let context, output, source, boot, state, muted=false, closed=false;
  function setVolume(){
    if(closed || !context || !output || !source)return;
    output.gain.setTargetAtTime(muted?0:.92,context.currentTime,.012);
  }
  function enable(){
    if(closed)return Promise.resolve(false);
    muted=false;
    playbackSession();
    if(!context){
      const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
      if(!Audio)return Promise.resolve(false);
      context=new Audio({latencyHint:'interactive'});
      if(!context.audioWorklet){
        context.close();context=undefined;
        return Promise.resolve(false);
      }
      output=context.createGain();
      output.gain.value=0;
      output.connect(context.destination);
    }
    const awake=context.resume();
    if(!boot){
      boot=context.audioWorklet.addModule(import.meta.url).then(()=>{
        if(closed)return false;
        source=new AudioWorkletNode(context,processorName,{
          numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]
        });
        source.connect(output);
        if(state)source.port.postMessage(state);
        setVolume();
        return true;
      }).catch(error=>{
        boot=undefined;
        throw error;
      });
    }
    setVolume();
    return Promise.all([awake,boot]).then(([,loaded])=>loaded);
  }
  return {
    enable,
    update(s){
      if(closed || !s)return;
      // Only transfer scalar controls. The app may attach uncloneable Three.js objects.
      state={t:s.t,speed:s.speed,climb:s.climb,altitude:s.altitude,steer:s.steer,
        roll:s.roll,pitch:s.pitch,view:s.view,thrust:s.thrust,contact:s.contact,mode:s.mode};
      if(source)source.port.postMessage(state);
    },
    mute(value=true){
      if(muted===!!value)return;
      muted=!!value;setVolume();
    },
    dispose(){
      if(closed)return;
      closed=true;
      if(source){source.port.postMessage({stop:true});source.disconnect();source.port.close();}
      output?.disconnect();
      return context?.close();
    }
  };
}
