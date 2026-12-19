import * as THREE from 'three';
import { Detail } from './cabin-geometry.js';

function hubOutline(s){
  return [[-.045,.092],[.045,.092],[.089,.056],[.080,-.015],[.054,-.078],[-.054,-.078],[-.08,-.015],[-.089,.056]].map(([x,y])=>[x*s,y*s]);
}

export function steering(mat){
  const b=new Detail();
  const column=new THREE.CylinderGeometry(.063,.085,.39,40);
  column.rotateX(Math.PI*.5);column.translate(0,-.046,-.225);b.add(column,'black');
  for(const [z,r] of [[-.145,.069],[-.121,.072],[-.079,.078]]){
    const ring=new THREE.TorusGeometry(r,.002,5,40);ring.translate(0,.004,z);b.add(ring,'darkmetal');
  }
  for(const sign of [-1,1]){
    const xy=pts=>pts.map(([x,y])=>[x*sign,y]);
    const xyz=pts=>pts.map(([x,y,z])=>[x*sign,y,z]);
    const rib=(path,z,d,r,a,name)=>b.panel(xy(path),z,d,r,a,name);
    // A hollow metal paddle behind each pair of split carbon-fibre spokes.
    rib([[.108,.044],[.164,.096],[.190,.085],[.159,.018],[.177,-.057],[.146,-.053],[.118,-.012]],-.026,.012,.009,.002,'brass');
    rib([[.115,.038],[.165,.079],[.17,.073],[.147,.019],[.161,-.044],[.148,-.042],[.131,-.010]],-.022,.005,.003,.001,'trim');
    rib([[.058,.060],[.140,.099],[.199,.122],[.225,.088],[.187,.078],[.080,.041]],-.004,.038,.009,.0026,'carbon');
    rib([[.072,.053],[.145,.091],[.172,.097],[.165,.078],[.089,.046]],-.0002,.008,.003,.0013,'brass');
    rib([[.082,.053],[.145,.086],[.162,.091],[.157,.081],[.091,.051]],.001,.002,.0017,.0005,'black');
    rib([[.052,-.019],[.091,-.055],[.187,-.111],[.218,-.084],[.193,-.061],[.149,-.066],[.09,-.034]],-.009,.028,.011,.002,'trim');
    rib([[.077,-.040],[.15,-.071],[.167,-.078],[.154,-.087],[.099,-.061]],-.005,.014,.005,.001,'brass');
    rib([[.057,.022],[.195,.035],[.229,.025],[.225,-.009],[.180,-.016],[.062,-.023]],.013,.043,.012,.004,'black');
    rib([[.075,.016],[.198,.026],[.213,.024],[.208,-.006],[.077,-.015]],.017,.018,.004,.001,'darkmetal');
    rib([[.076,.014],[.199,.024],[.209,.022],[.202,-.003],[.074,-.012]],.019,.009,.005,.001,'smoked');
    b.plate(.136*sign,.005,.021,.030,.029,.008,.003,.001,'recess');
    const drum=new THREE.CylinderGeometry(.0095,.0095,.017,28);
    drum.rotateZ(Math.PI*.5);drum.translate(.136*sign,.005,.021);b.add(drum,'trim');
    for(let j=-4;j<=4;j++)b.tube(xyz([[.1275,.005+j*.0018,.021+Math.sqrt(.0095**2-(j*.0018)**2)],[.1445,.005+j*.0018,.021+Math.sqrt(.0095**2-(j*.0018)**2)]]),.00045,'darkmetal',2,5);
    const label=sign>0?'red':'white';
    b.tube(xyz([[.105,.003,.0204],[.102,.006,.0204],[.105,.009,.0204]]),.0007,label,4);
    b.tube(xyz([[.168,.007,.0205],[.171,.010,.0205],[.168,.013,.0205]]),.0007,'white',4);
    b.plate(.136*sign,.006,.031,.0013,.007,.0003,.0004,0,'ghost');
    // Wrap the thick, varying-section suede grip around a stitched black core.
    const shape=xyz([[.145,.092,-.014],[.181,.105,-.008],[.213,.109,-.002],[.235,.098,.003],[.248,.077,.0045],[.254,.033,.004],[.254,-.019,.005],[.249,-.061,.003],[.238,-.082,.001],[.21,-.092,-.003],[.173,-.092,-.007],[.144,-.079,-.018]]);
    const taper=t=>Math.sin(t*Math.PI)**.5*.5+.6;
    b.oval(shape,.018,.029,'grip',66,taper,24);
    const inner=shape.map(([x,y,z],i)=>[x*.946,y*.882,z+.003+.005*Math.sin(Math.PI*i/(shape.length-1))]);
    b.oval(inner,.014,.024,'hand',62,taper,20);
    b.tube(shape.map(([x,y,z],i)=>[x*.988,y*.98,z+(.0278*taper(i/(shape.length-1)))]),.0029,'satin',58,7);
    b.tube(shape.map(([x,y,z],i)=>[x*.979,y*.96,z+(.0292*taper(i/(shape.length-1)))]),.0011,'black',58,6);
    rib([[.186,-.010],[.207,.024],[.217,.049],[.231,.041],[.239,.002],[.23,-.042],[.213,-.041],[.208,-.022]],.023,.035,.011,.004,'hand');
    // A recessed line of perforations along the inner edge.
    for(let j=0;j<11;j++){
      b.box(sign*(.232+.0017*Math.cos((j-5)*.35)),.044-j*.008,.03,.0012,.003,.0008,'stitch',0,0,-sign*.08);
    }
  }
  b.panel(hubOutline(1.22),.027,.111,.021,.009,'black');
  b.panel(hubOutline(1.15),.041,.063,.023,.011,'hub');
  b.panel(hubOutline(.971),.044,.013,.020,.0023,'ink');
  b.panel(hubOutline(.946),.048,.013,.021,.0029,'darkmetal');
  b.panel(hubOutline(.936),.051,.011,.021,.0032,'hub');
  const badge=[[-.018,.023],[.018,.023],[.026,.016],[.021,-.003],[.008,-.020],[-.008,-.020],[-.021,-.003],[-.026,.016]];
  b.panel(badge,.0527,.003,.007,.001,'recess');
  b.panel(badge.map(([x,y])=>[x*.937,y*.938]),.0534,.003,.006,.0007,'hub');
  // Recessed, elongated pilot insignia.
  b.panel([[-.0065,.009],[-.003,.015],[.003,.015],[.0065,.009],[.005,-.006],[.002,-.012],[-.002,-.012],[-.005,-.006]],.0547,.002,.003,.0005,'darkmetal');
  b.panel([[-.0051,.008],[0,.014],[.0051,.008],[.003,-.006],[0,-.012],[-.003,-.006]],.0552,.001,.003,.0002,'trim');
  for(let j=-1;j<2;j++)b.box(j*.0023,-.013,.05565,.0008,.007,.0003,'darkmetal');
  const mesh=b.mesh(mat);mesh.name='Pilot yoke • rotary controls and paddles';
  return mesh;
}
