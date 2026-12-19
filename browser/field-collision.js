// The controllable car has an oriented hull. Resolve radial ramp contact
// analytically, then push the shorter way out of supports and lighting rigs.
export function makeAvoid(cfg,blockers) {
  const R=cfg.radius, W=cfg.width*.5;
  function bounce(s,nx,ny,nz,overlap){
    if(!(overlap>0))return;
    s.x+=nx*overlap;s.y+=ny*overlap;s.z+=nz*overlap;
    const v=s.vx*nx+s.vy*ny+s.vz*nz;
    if(v<0){s.vx-=1.22*nx*v;s.vy-=1.22*ny*v;s.vz-=1.22*nz*v;}
    s.edge=true;
  }
  return function avoid(s,dt){
    const si=Math.sin(s.yaw||0),co=Math.cos(s.yaw||0);
    const ax=.94*Math.abs(co)+2.17*Math.abs(si);
    const az=.94*Math.abs(si)+2.17*Math.abs(co);
    const height=1.18+.48*Math.abs(Math.sin(s.roll||0));
    const xOverlap=W+ax-Math.abs(s.x);
    if(xOverlap>0 && s.z<cfg.top+az && s.z>-R-1.91-az && s.y<2*R+2.02){
      const xSign=s.x>=0?1:-1;
      const back=s.z+R+1.91+az;
      const roof=2*R+2.02-s.y;
      let pushY=0,pushZ=0,pen=0;
      const leading=s.z-az;
      if(leading<0){
        const cy=s.y+height*.5;
        const dy=cy<R?s.y-R:s.y+height-R;
        const radius=Math.hypot(dy,leading);
        if(radius>R) {
          pushY=-dy/radius;pushZ=-leading/radius;pen=radius-R;
        }
      } else if(s.y+height>2*R) {
        pen=s.y+height-2*R;pushY=-1;
        if(cfg.top-leading<pen){pen=cfg.top-leading;pushY=0;pushZ=1}
      }
      if(pen>0){
        const min=Math.min(pen,xOverlap,back,roof);
        if(min===xOverlap)bounce(s,xSign,0,0,min);
        else if(min===back)bounce(s,0,0,-1,min);
        else if(min===roof)bounce(s,0,1,0,min);
        else bounce(s,0,pushY,pushZ,min);
      }
    }
    for(const block of blockers){
      const dx=s.x-block.x, dz=s.z-block.z;
      if(Math.abs(dx)>block.w*.5+ax || Math.abs(dz)>block.d*.5+az || s.y>=block.h)continue;
      const px=block.w*.5+ax-Math.abs(dx), pz=block.d*.5+az-Math.abs(dz),py=block.h-s.y;
      const min=Math.min(px,pz,py);
      if(min===py)bounce(s,0,1,0,py);
      else if(min===px)bounce(s,Math.sign(dx)||1,0,0,px);
      else bounce(s,0,0,Math.sign(dz)||1,pz);
    }
    if(s.y<0){s.y=0;s.vy=Math.max(0,s.vy)}
  };
}
