// Parametric interpretation of the white, wheel-faired flight demonstrator.
// Origin between the axles on the contact plane, nose down -Z. Units in metres.
// Shape reference: Tesla's ramp sequence, particularly 1.98 s and 5.90 s,
// plus the overhead silhouette and rear port array in Tesla's product film.
import * as THREE from 'three';
import {workshop, spline, clip, mix, point} from './body-mesh.js';

const halfPI = Math.PI/2, tau = Math.PI*2;
const sides = [-1,1], axles = [-1.410,1.568], tyreRadius = .364;
const rearNozzles = [-.345,-.115,.115,.345].map(x=>[x,.465,2.275]);
const jets = {
  rear: rearNozzles,
  lift: sides.flatMap(s=>sides.map(d=>[s*.78,.14,d*1.04])),
  side: sides.flatMap(s=>[-1.90,2.035].map(z=>[s*.90,.435,z])),
};

function finishes() {
  const steel=(name,color,metalness,roughness,options={})=>new THREE.MeshStandardMaterial({
    name, color, metalness,roughness,side:THREE.DoubleSide,...options
  });
  const light=(name,color)=>new THREE.MeshBasicMaterial({name,color,side:THREE.DoubleSide,toneMapped:false});
  return {
    white: new THREE.MeshPhysicalMaterial({name:'Ano white satin',color:0xe9edf3,metalness:.29,roughness:.3,clearcoat:.55,clearcoatRoughness:.17,side:THREE.DoubleSide}),
    whiteShade: steel('Bumper returns',0xaeb8c6,.34,.38),
    glass: new THREE.MeshPhysicalMaterial({name:'Copper-coated canopy',color:0x171923,metalness:.65,roughness:.175,clearcoat:1,clearcoatRoughness:.06,side:THREE.DoubleSide,specularColor:0xffd1ab}),
    bronze: steel('Titanium',0x98795e,.72,.3),
    chrome:steel('Machined alloy',0xb3b9c5,.77,.26),
    cowl:steel('Graphite',0x23262b,.57,.32),
    carbon:steel('Underbody',0x1c2027,.35,.5),
    rubber:steel('Sidewall',0x191a20,.05,.74),
    black:steel('Cavity',0x030407,.05,.8),
    lens:steel('Optical trim',0x15141c,.42,.13),
    crimson:steel('Brake lens',0x66040b,.42,.2,{emissive:0xa4070f,emissiveIntensity:.86}),
    brake:light('Rear signature',0xff2036),
    hotspot:light('Brake filament',0xffad9a),
    day:light('Forward lighting',0xe8f8ff),
    amber:light('Marker',0xff8c25),
  };
}

// Cross sections (z, width/2, outer chine, window sill, centre crown,
// inner glass reveal x, outer glass reveal x, crown fall). The change in
// slope just over the rear tyre is the white sail panel beside the roof.
const skin = spline([
  [-2.265,.615,.473,.481,.50,.404,.545,.010],
  [-2.215,.729,.524,.531,.535,.446,.60,.007],
  [-2.075,.832,.607,.602,.571,.507,.674,-.009],
  [-1.805,.910,.720,.704,.670,.593,.752,-.016],
  [-1.51,.963,.780,.766,.737,.65,.800,-.015],
  [-1.32,.972,.799,.782,.766,.686,.801,-.008],
  [-1.16,.966,.797,.791,.790,.709,.794,.001],
  [-1.03,.956,.795,.794,.832,.719,.801,.021],
  [-.75,.946,.791,.800,.943,.701,.828,.046],
  [-.41,.940,.792,.816,1.068,.663,.844,.054],
  [-.135,.936,.798,.839,1.147,.623,.846,.053],
  [.125,.936,.805,.862,1.184,.583,.840,.047],
  [.365,.939,.813,.887,1.189,.544,.825,.044],
  [.705,.959,.825,.917,1.154,.484,.793,.040],
  [.985,.981,.843,.945,1.106,.446,.748,.036],
  [1.19,1.001,.856,.952,1.056,.396,.69,.031],
  [1.51,1.008,.875,.936,.983,.315,.603,.025],
  [1.78,.985,.883,.899,.923,.246,.537,.014],
  [2.025,.941,.875,.876,.892,.219,.48,.010],
  [2.155,.874,.854,.862,.878,.198,.46,.011],
  [2.24,.807,.843,.852,.866,.186,.436,.009],
]);

const windowCut = spline([
  [-1.16,0],[-1.055,0],[-.985,.49],[-.69,.842],[-.35,.868],
  [.28,.852],[.665,.784],[.933,.64],[1.008,.49],[1.087,0]
]);
const skirtCut = spline([
  [-2.265,.213],[-1.87,.199],[-1.15,.218],[-.89,.233],
  [-.37,.267],[.39,.335],[.991,.416],[1.48,.46],[1.87,.507],[1.97,.542],[2.24,.666]
]);
function arch(z) {
  const d=Math.min(...axles.map(a=>Math.abs(z-a)));
  const r=.394;
  if(d>=r+.017) return .123;
  if(d>=r) return mix(.351,.123,(d-r)/.017);
  return .351+Math.sqrt(Math.max(0,r*r-d*d));
}
function section(z) {
  const [w,b,s,h,g,d,f]=skin(z);
  const coast = Math.max(skirtCut(z)[0],arch(z));
  const lower = Math.max(.123+.01*clip((-z-1.91)/.356)+.29*clip((z-1.966)/.275)**.72,arch(z));
  const T = (x,y)=>[x,y,z];
  const roof = u => T(g*u,h-f*(.28*u*u+.72*u**4));
  const r = roof(1);
  const foot=T(d,s);
  const glaze = u => {
    const p = point(r,foot,u);
    p[0] += Math.max(0,h-s)*.076*Math.sin(Math.PI*u);
    p[1] += Math.min(.014,Math.max(0,h-s)*.03)*Math.sin(Math.PI*u);
    return p;
  };
  const chine=T(w,b);
  const upper=u=> {
    const p=point(foot,chine,u);
    p[1] += .008*Math.sin(u*Math.PI);
    return p;
  };
  const sideAt=y=>{
    const u=clip((b-y)/(b-skirtCut(z)[0]+1e-6));
    const waist = Math.max(0,1-Math.abs(z+.15)/1.45);
    return T(w+(.013+.012*waist)*Math.sin(u*Math.PI)-u*(.012+.016*waist),y);
  };
  const side = u=>sideAt(mix(b,coast,u));
  const sill = u=>point(side(1),T(side(1)[0]-.024-.032*clip((z-1.962)/.275),lower),u);
  return {w,b,s,h,g,d,roof,glaze,upper,side,sill,sideAt,coast,lower};
}
function mirror(p,s) { return [p[0]*s,p[1],p[2]]; }
const samples=(n,a,b,f)=>Array.from({length:n+1},(_,i)=>f(mix(a,b,i/n),i));

function bodywork(b,m) {
  // Roof strips share centre normals and keep the roof spine reflection unbroken.
  for(const [lo,hi,coat] of [[-2.265,-1.145,m.white],[-1.145,1.786,m.glass],[1.786,2.24,m.white]]) {
    b.surface(coat,16,Math.ceil((hi-lo)*20),(u,v)=>{
      const z=mix(lo,hi,v);
      return section(z).roof(2*u-1);
    });
  }
  for(const sign of sides) {
    const S = p=>mirror(p,sign);
    function strip(mat,a,d,n,cols,fn) {
      const rows=samples(n,a,d,z=>[section(z),z]);
      b.surface(mat,cols,n,(u,v,i,j)=>S(fn(rows[j][0],u,rows[j][1])));
    }
    for (const [a,d] of [[-2.265,-1.055],[1.087,2.24]]) strip(m.white,a,d,38,6,(q,u)=>q.glaze(u));
    // Tapered side glass set into a narrow painted structural border.
    const rim = z=>.097+.044*clip((z-.4)/.67);
    strip(m.white,-1.055,1.087,64,2,(q,u,z)=>q.glaze(u*rim(z)));
    strip(m.glass,-1.055,1.087,64,7,(q,u,z)=>q.glaze(rim(z)+windowCut(z)[0]*u));
    strip(m.white,-1.055,1.087,64,2,(q,u,z)=>q.glaze(mix(rim(z)+windowCut(z)[0],1,u)));
    strip(m.white,-2.265,2.24,85,3,(q,u)=>q.upper(u));
    const stations = [...new Set([...samples(97,-2.265,2.24,z=>z), ...axles.flatMap(z=>[z-.411,z+.411,...samples(42,-halfPI,halfPI,t=>z+Math.sin(t)*.394)])])].sort((a,d)=>a-d).map(section);
    const band=(mat,cols,fn)=>b.surface(mat,cols,stations.length-1,(u,v,i,j)=>S(fn(stations[j],u)));
    band(m.white,4,(q,u)=>q.side(u));
    band(m.carbon,1,(q,u)=>q.sill(u));
    band(m.black,1,(q,u)=>{
      const p=q.sill(1); p[0]=mix(p[0],.618,u); p[1]-=u*.016*clip((p[1]-.35)/.34);return p;
    });
    for(const zc of axles) {
      strip(m.carbon,zc-.408,zc+.408,60,1,(q,u)=> {
        const p=q.sill(1); return [.619,mix(p[1]-.016*clip((p[1]-.35)/.34),.123,u),p[2]];
      });
      // Raised cut edge catches a narrow line of light around the fairing.
      const lip=samples(52,-halfPI,halfPI,t=>{
        const z=zc+.394*Math.sin(t);
        const q=section(z),p=q.side(1);p[0]+=.001;p[1]+=.002;
        return S(p);
      });
      b.edge(m.whiteShade,lip,.0045,5);
    }
    const trace=(mat,pts,r)=>b.edge(mat,pts.map(S),r);
    trace(m.lens,samples(42,-1.143,1.782,z=>section(z).roof(1)),.0044);
    trace(m.chrome,samples(42,-1.05,1.08,z=>section(z).glaze(rim(z))),.003);
    trace(m.black,samples(42,-1.05,1.08,z=>section(z).glaze(rim(z)+windowCut(z)[0])),.004);
    trace(m.black,samples(42,-.961,1.067,z=>section(z).side(1)),.0054);
    trace(m.cowl,samples(16,-2.19,-1.149,z=>section(z).glaze(.06)),.0031);
    // Door seams continue through the character line and the narrow sill.
    for(const [a,d] of [[-.889,-.825],[.376,.543]]) {
      const q=section(a);
      const lines=[
        ...samples(6,.0,1,u=>q.glaze(u)),
        ...samples(3,.0,1,u=>q.upper(u)),
        ...samples(12,0,1,u=>section(mix(a,d,u)).side(u))
      ];
      trace(m.cowl,lines,.0026);
    }
    // Small angled vent just aft of the front wheel, including its amber marker.
    const slot = (z,y)=>{
      const p=section(z).sideAt(y); p[0]+=.004;return S(p);
    };
    b.face(m.lens,slot(-1.141,.75),slot(-.885,.728),slot(-.882,.677),slot(-.985,.718));
    b.edge(m.amber,[slot(-.981,.722),slot(-.902,.713)],.005,6);
    b.edge(m.brake,[slot(1.961,.539),slot(2.001,.556)],.0045);
    const rocker=samples(20,-.933,1.018,z=>[section(z).sill(1)[0],.134,z]);
    trace(m.cowl,rocker,.016);
    trace(m.chrome,samples(20,-.928,1.012,z=>[section(z).sill(1)[0]+.009,.149,z]),.0027);
  }
  for(const z of [-1.145,1.786]) b.edge(m.lens,samples(22,-1,1,u=>section(z).roof(u)),.0045);
  // Two shallow breaks in the continuous glass roof, as in the top camera.
  for(const z of [-.10,.388]) b.edge(m.lens,samples(18,-1,1,u=>section(z).roof(u)),.0025);
}

function fascia(b,m) {
  for(const sign of sides){
    const S=p=>mirror(p,sign);
    const quad=(mat,...pts)=>b.face(mat,...pts.map(S));
    const seam=(mat,pts,r)=>b.edge(mat,pts.map(S),r);
    const front = section(-2.265);
    const rear = section(2.24);
    // Close the faces at the end of each loft without flattening the upper corners.
    for(const [q,isFront,to] of [[front,true,.445],[rear,false,.810]]){
      for(const fn of [q.roof,q.glaze,q.upper]) {
        b.surface(m.white,9,1,(u,v)=>{
          const p=fn(u);p[1]=mix(p[1],to,v);p[2]+=v*(isFront?-.003:.002);
          return S(p);
        });
      }
    }
    // Recessed combined cooling duct, narrow chin splitter and tucked floor.
    quad(m.lens,[0,.445,-2.267],[.615,.445,-2.267],[.623,.353,-2.257],[0,.353,-2.257]);
    quad(m.carbon,[0,.354,-2.257],[.623,.354,-2.257],[.650,.219,-2.224],[0,.219,-2.224]);
    quad(m.black,[0,.319,-2.25],[.60,.319,-2.25],[.631,.225,-2.233],[0,.225,-2.233]);
    quad(m.carbon,[0,.221,-2.229],[.650,.221,-2.229],[.671,.125,-2.24],[0,.125,-2.24]);
    quad(m.white,[.615,.473,-2.265],[.605,.211,-2.265],[.671,.21,-2.224],[.623,.353,-2.257]);
    quad(m.carbon,[.653,.219,-2.225],[.605,.211,-2.265],[.58,.133,-2.265],[.689,.125,-2.24]);
    quad(m.cowl,[0,.125,-2.24],[.689,.125,-2.24],[.722,.107,-2.274],[0,.107,-2.274]);
    quad(m.black,[0,.107,-2.272],[.722,.107,-2.272],[.793,.13,-2.009],[0,.128,-2.009]);
    for (let k=0;k<3;k++) seam(m.cowl,[[0,.239+.029*k,-2.239-.005*k],[.6,.239+.029*k,-2.239-.005*k]],.002);
    quad(m.cowl,[.29,.305,-2.254],[.34,.305,-2.254],[.374,.218,-2.236],[.322,.218,-2.236]);
    quad(m.chrome,[0,.264,-2.251],[.221,.264,-2.251],[.27,.219,-2.24],[0,.219,-2.24]);
    for(let k=0;k<5;k++) seam(m.cowl,[[.012+.043*k,.256,-2.255],[.026+.043*k,.223,-2.25]],.006);
    seam(m.day,[[0,.457,-2.273],[.607,.457,-2.273]],.0085);
    const head = (z,u) => {
      const p=section(z).glaze(u);p[1]+=.002;return S(p);
    };
    b.surface(m.lens,5,13,(u,v)=>head(mix(-2.192,-1.715,v),mix(.073,.962-.889*v,u)));
    b.surface(m.chrome,4,9,(u,v)=>head(mix(-2.181,-1.728,v),mix(.099,.944-.845*v,u)).map((a,i)=>a+(i===1?.0025:0)));
    b.surface(m.day,3,4,(u,v)=>head(mix(-2.185,-2.079,v),mix(.11,.937-.827*v,u)).map((a,i)=>a+(i===1?.005:0)));
    b.edge(m.day,[head(-2.179,.10),head(-2.179,.928)],.011,6);
    for(let k=0;k<5;k++) {
      const p=head(-2.155,.16+.15*k);p[1]+=.007;
      b.box(m.day,[.016,.011,.015],p);
    }
    // Rear lamp bridge, valance and the upper edge of the graphite diffuser.
    quad(m.lens,[0,.811,2.242],[.807,.811,2.242],[.817,.716,2.246],[0,.716,2.246]);
    quad(m.white,[0,.717,2.247],[.817,.717,2.247],[.817,.691,2.250],[0,.68,2.247]);
    b.surface(m.whiteShade,18,7,(u,v)=>{
      const lip = Math.pow(clip((u-.38)/.22),2);
      const shoulder = Math.sin(Math.PI*clip((u-.37)/.63));
      return S([mix(.817,.791,v)*u, mix(.68+.011*u,.56-.02*lip,v), mix(2.247+.003*u,2.197-.005*lip,v)
        +.009*Math.sin(v*Math.PI)-.031*shoulder*clip(v/.62)]);
    });
    quad(m.cowl,[0,.561,2.197],[.373,.561,2.197],[.461,.54,2.192],[.79,.54,2.192],[.717,.43,2.197],[.48,.405,2.246],[0,.405,2.246]);
    // Build around the actual chine so the rear three-quarter seam remains
    // closed as it turns the corner. White above the slash, graphite below.
    const q=section(2.24);
    b.surface(m.whiteShade,1,9,(u,v)=>S(point(q.side(v),v<.82?
      point([.807,.843,2.24],[.817,.691,2.25],v/.82):
      point([.817,.691,2.25],[.791,.54,2.192],(v-.82)/.18),u)));
    b.surface(m.cowl,1,6,(u,v)=>S(point(q.sill(v),point([.791,.54,2.192],[.733,.411,2.24],v),u)));
    quad(m.cowl,[.791,.54,2.192],[.733,.411,2.24],[.601,.378,2.113],[.531,.406,2.24]);
    quad(m.black,[.52,.419,2.234],[.60,.4,2.20],[.692,.4,2.059],[.633,.162,2.047],[.562,.151,2.187]);
    quad(m.whiteShade,[.807,.843,2.24],[.807,.810,2.242],[.817,.716,2.246],[.817,.691,2.25]);
    seam(m.lens,[[.803,.72,2.249],[.807,.806,2.246]],.004);
    // Suspension struts visible inside the two cutaway outer buttresses.
    const damper=[.753*sign,.303,2.014];
    b.cylinder(m.cowl,.045,.218,damper,[0,0,0],20);
    b.cylinder(m.chrome,.029,.106,[.753*sign,.224,2.014],[0,0,0],20);
    for(let k=0;k<4;k++) b.ring(m.chrome,.041,.004,[.753*sign,.307+k*.02,2.014],[halfPI,0,0],16);
    seam(m.cowl,[[.574,.164,1.936],[.765,.205,2.028],[.847,.343,1.862]],.02);
    quad(m.black,[0,.418,2.245],[.533,.418,2.245],[.52,.168,2.024],[0,.168,2.024]);
    quad(m.carbon,[.533,.422,2.24],[.567,.422,2.202],[.574,.15,2.183],[.524,.145,2.226]);
    quad(m.carbon,[.533,.418,2.245],[.524,.145,2.226],[.52,.168,2.024]);
    seam(m.crimson,[[0,.766,2.249],[.793,.765,2.248]],.016);
    seam(m.brake,[[0,.766,2.257],[.792,.765,2.256]],.010);
    seam(m.hotspot,[[0,.768,2.265],[.785,.767,2.264]],.0042);
    seam(m.brake,[[0,.794,2.248],[.343,.794,2.248]],.0067);
    seam(m.hotspot,[[0,.794,2.253],[.34,.794,2.253]],.002);
    for(let k=0;k<9;k++)b.box(m.crimson,[.005,.013,.004],[sign*(.375+.046*k),.762,2.265]);
    for(const x of [.228,.464]) {
      const y=.133+.035*x;
      const fin=[[x,.408,2.235],[x,.407,1.756],[x,.16,1.37],[x,y,2.184]];
      for(const inset of [0,.015])quad(m.carbon,...fin.map(([a,q,p])=>[a-inset,q,p]));
      seam(m.cowl,[[x,.404,2.237],[x,y,2.184],[x,.162,1.39]],.008);
    }
    for(const x of [.109,.352]) {
      b.lathe(m.cowl,[[.024,.023],[.033,.011],[.044,-.036],[.055,-.075]],[sign*x,.322,2.173],[halfPI+.33,0,0],20);
      b.ring(m.chrome,.023,.0025,[sign*x,.315,2.195],[.33,0,0],20);
      b.cylinder(m.black,.021,.025,[sign*x,.321,2.174],[halfPI+.33,0,0],20);
    }
    seam(m.chrome,[[.011,.561,2.206],[.364,.559,2.206],[.52,.501,2.222]],.004);
  }
  // Centre vane between, rather than through, the two low reaction jets.
  b.face(m.carbon,[0,.409,2.235],[0,.407,1.756],[0,.16,1.37],[0,.137,2.184]);
  b.edge(m.cowl,[[0,.404,2.237],[0,.137,2.184],[0,.162,1.39]],.008);
  // Four concave cold-gas nozzles with a turned lip and recessed bore.
  b.box(m.carbon,[1.024,.106,.055],[0,.461,2.211]);
  for(const [x,y,z] of rearNozzles){
    b.cylinder(m.black,.052,.008,[x,y,z-.029],[halfPI,0,0]);
    b.lathe(m.cowl,[[.022,-.032],[.039,-.006],[.043,0],[.05,-.003],[.055,-.015],[.056,-.041]],[x,y,z],[halfPI,0,0],32);
    b.ring(m.chrome,.043,.0034,[x,y,z],[0,0,0],32);
    b.ring(m.black,.031,.003,[x,y,z-.013],[0,0,0],28);
  }
  for(const x of [-.235,0,.235]) b.cylinder(m.lens,.019,.01,[x,.465,2.244],[halfPI,0,0],16);
  b.box(m.lens,[.315,.151,.027],[0,.612,2.233]);
  b.box(m.chrome,[.296,.137,.017],[0,.614,2.25]);
  b.box(m.white,[.284,.128,.007],[0,.614,2.261]);
  // RDSTR plate. Small extruded stroke lettering avoids an image or web font.
  const glyphs = [
    [[0,0],[0,1],[.76,1],[1,.87],[1,.61],[.75,.49],[0,.49],[.64,.49],[1,0]],
    [[0,0],[0,1],[.75,1],[1,.85],[1,.15],[.75,0],[0,0]],
    [[1,.88],[.82,1],[.2,1],[0,.88],[0,.61],[.22,.5],[.8,.5],[1,.39],[1,.12],[.79,0],[.15,0],[0,.1]],
    [[0,1],[1,1],[.5,1],[.5,0]],
  ];
  for(const [i,index] of [0,1,2,3,0].entries()){
    const pts=glyphs[index].map(([x,y])=>[(i-2)*.039+(x-.5)*.024,.58+y*.071,2.266]);
    for(let j=1;j<pts.length;j++) b.edge(m.cowl,pts.slice(j-1,j+1),.0021,4);
  }
  for(const x of [-.13,.13]) b.cylinder(m.cowl,.004,.006,[x,.663,2.265],[halfPI,0,0],10);
  b.box(m.lens,[.072,.014,.026],[0,.687,2.258]);
  for (const s of sides) b.box(m.day,[.019,.003,.008],[s*.101,.682,2.25]);
  b.cylinder(m.chrome,.006,.009,[0,.687,2.27],[halfPI,0,0],12);
}

function undertray(b,m) {
  // Body floor, channelled vacuum plenum, and metallic protective frames.
  b.box(m.carbon,[1.27,.14,4.145],[0,.216,-.079]);
  b.box(m.black,[1.41,.043,1.95],[0,.147,.025]);
  b.box(m.cowl,[1.66,.039,1.812],[0,.143,.037]);
  b.box(m.carbon,[1.49,.029,1.744],[0,.118,.041]);
  for(let j=0;j<4;j++) for(let i=0;i<3;i++) {
    const z=-.607+.433*j, x=(i-1)*.479;
    b.box(m.black,[.419,.015,.375],[x,.101,z]);
    b.box(m.carbon,[.386,.01,.338],[x,.093,z]);
    for(let k=-2;k<=2;k++) b.box(m.cowl,[.302,.009,.015],[x,.086,z+k*.051]);
  }
  for(const s of sides) {
    b.box(m.cowl,[.11,.11,1.803],[s*.839,.167,.045]);
    b.box(m.chrome,[.012,.012,1.685],[s*.822,.112,.045]);
    for(const zc of axles) {
      b.cylinder(m.cowl,.062,.57,[s*.564,.338,zc],[0,0,halfPI],20);
      b.edge(m.chrome,[[s*.48,.165,zc-.19],[s*.86,.303,zc],[s*.48,.165,zc+.19]],.014,6);
      b.edge(m.cowl,[[s*.52,.168,zc-.26],[s*.82,.271,zc],[s*.52,.168,zc+.26]],.024,6);
    }
    for(const z of [-1.82,-1.52,-1.22,1.06,1.265,1.492,1.69]) {
      b.box(m.cowl,[.57,.021,.12],[s*.31,.144,z]);
      b.cylinder(m.chrome,.012,.01,[s*.565,.132,z],[0,0,0],8);
    }
    for(let i=0;i<10;i++) b.cylinder(m.chrome,.01,.012,[s*.681,.121,-.79+.18*i],[0,0,0],8);
  }
  // Roll ports sit past the tyre envelopes. The recessed nozzle ends at the
  // local position used by the side-plume simulation.
  for(const [x,y,z] of jets.side) {
    const sign=Math.sign(x), rot=[0,0,-halfPI*sign];
    b.cylinder(m.cowl,.031,.048,[x-sign*.015,y,z],rot,24,.044);
    b.ring(m.bronze,.029,.003,[x+sign*.009,y,z],[0,halfPI,0],20);
    b.cylinder(m.black,.026,.004,[x+sign*.01,y,z],rot,24);
    b.ring(m.cowl,.016,.002,[x+sign*.012,y,z],[0,halfPI,0],18);
  }
  for(const [x,y,z] of jets.lift) {
    b.cylinder(m.cowl,.106,.104,[x,y+.011,z],[0,0,0],28,.066);
    b.ring(m.chrome,.061,.005,[x,y-.041,z],[halfPI,0,0],24);
    b.cylinder(m.black,.056,.01,[x,y-.042,z],[0,0,0],28);
  }
}

function wheelAssembly(m,front) {
  const wheel = new THREE.Group();
  wheel.name=front?'Front fairing':'Rear fairing';
  const b=workshop(wheel);
  const depth=front?.135:.148, rot=[0,0,-halfPI];
  const zero=[0,0,0];
  b.lathe(m.rubber,[
    [.259,-depth+.014],[.306,-depth+.009],[.337,-depth+.018],[.356,-depth+.03],
    [.364,-depth+.049],[.364,depth-.043],[.356,depth-.024],[.333,depth-.006],
    [.316,depth],[.279,depth-.002],[.263,depth-.011],[.263,-depth+.014],
  ],zero,rot,56);
  for(const off of [-.069,-.023,.023,.069]) {
    b.add(m.black,new THREE.CylinderGeometry(.364,.364,.005,56,1,true),[off,0,0],rot);
  }
  b.cylinder(m.cowl,.27,.216,zero,rot,56);
  b.lathe(m.cowl,[[.0,depth+.016],[.18,depth+.008],[.25,depth+.004],[.272,depth-.002],[.283,depth-.01],[.279,depth-.035]],zero,rot,56);
  b.ring(m.black,.263,.011,[depth+.003,0,0],[0,halfPI,0],48);
  b.ring(m.bronze,.277,.003,[depth+.003,0,0],[0,halfPI,0],56);
  b.ring(m.bronze,.246,.0032,[depth+.008,0,0],[0,halfPI,0],56);
  b.ring(m.black,.33,.003,[depth-.003,0,0],[0,halfPI,0],40);
  b.cylinder(m.lens,.044,.012,[depth+.017,0,0],rot,28,.057);
  b.cylinder(m.cowl,.024,.011,[depth+.027,0,0],rot,24,.044);
  b.cylinder(m.black,.013,.003,[depth+.033,0,0],rot,20);
  for(let i=0;i<14;i++) {
    const a=i*tau/14;
    b.box(m.cowl,[.013,.016,.027],[depth+.004,.263*Math.cos(a),.263*Math.sin(a)],[a,0,0]);
    if(i%2===0)b.cylinder(m.bronze,.004,.007,[depth+.012,.223*Math.cos(a),.223*Math.sin(a)],rot,8);
  }
  b.finish();
  return wheel;
}

function lensScatter(root) {
  const points=[],colors=[],params=[],indices=[];
  const flare=(x,y,z,w,h,rgb,tail=0,flat=0)=>{
    const n=points.length/3;
    for (const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
      points.push(x+i*w,y+j*h,z+j*h*flat);
      colors.push(...rgb);params.push(i,j,tail);
    }
    indices.push(n,n+1,n+2,n+2,n+1,n+3);
  };
  flare(0,.766,2.272,.912,.11,[.50,.022,.012],.86);
  flare(0,.79,2.272,.45,.088,[.32,.018,.012],.74);
  flare(0,.457,-2.278,.78,.113,[.255,.29,.32],.76);
  for(const s of sides){
    flare(.51*s,.557,-2.185,.279,.207,[.75,.88,1.0],0,.665);
    flare(.51*s,.557,-2.185,.36,.025,[.22,.25,.33],0,.35);
    flare(.104*s,.666,2.274,.14,.113,[.40,.455,.55],0);
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data] of [['position',points],['irradiance',colors],['beam',params]]) g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
  g.setIndex(indices);
  const material=new THREE.ShaderMaterial({
    name:'Lens scatter',uniforms:{outputGain:{value:1}},side:THREE.DoubleSide,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
    vertexShader:`
      attribute vec3 irradiance, beam;
      varying vec3 intensity, vBeam;
      void main() {
        vec4 p=modelViewMatrix * vec4(position,1.);
        vec3 axis = normalize(mat3(modelViewMatrix)*vec3(0.,0.,sign(position.z)));
        float f=clamp(dot(axis,-normalize(p.xyz)),0.,1.);
        intensity=irradiance*smoothstep(.025,.78,f);
        vBeam=beam;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 intensity,vBeam;
      uniform float outputGain;
      void main() {
        vec2 p=vec2(max(0.,abs(vBeam.x)-vBeam.z)/(1.-vBeam.z),vBeam.y);
        float d=dot(p,p);
        gl_FragColor=vec4(outputGain*intensity*(.72*exp(-23.*d)+.28*exp(-5.*d)),1.);
      }`,
  });
  const mesh=new THREE.Mesh(g,material);
  mesh.name=material.name;
  root.add(mesh);
  return material;
}

export function createRoadster() {
  const root=new THREE.Group();
  root.name='Roadster • flight demonstrator';
  const paint=finishes();
  const b=workshop(root);
  bodywork(b,paint);
  fascia(b,paint);
  undertray(b,paint);
  b.finish();

  // Small lens scatter pass, with seams and materials left visible beneath it.
  // A single additive mesh carries both signatures; the shader tapers the
  // intensity by incidence angle so no bright rectangles appear from the side.
  const glow=lensScatter(root);

  const wheels=[];
  for (let i=0; i<2; i++) {
    const unit=wheelAssembly(paint,i===0);
    for(const s of sides) {
      const carrier=new THREE.Group(),wheel=s===1?unit:unit.clone();
      carrier.position.set(s*(i===0?.813:.842),tyreRadius,axles[i]);
      carrier.add(wheel);
      root.add(carrier);
      wheels.push({carrier,wheel,sign:s,front:i===0});
    }
  }
  function update({distance=0,steer=0,thrust=0,climb=0}={}) {
    for(const {carrier,wheel,sign,front} of wheels) {
      carrier.rotation.y=(sign<0?Math.PI:0)-(front?steer*.32:0);
      wheel.rotation.x=-distance*sign/tyreRadius;
    }
    glow.uniforms.outputGain.value=.85+clip(thrust)*.23;
    paint.crimson.emissiveIntensity=.78+clip(thrust)*.65+clip(-climb/12)*.36;
  }
  update();
  return {root,update,jets};
}
