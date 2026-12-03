// Coordinates are pixels in the analysis frame. Track against the original patch to limit drift.
const half = 4, radius = 9;
export function lockPatch(frame,width,height,x,y) {
  x=Math.round(x); y=Math.round(y);
  if (x<half || y<half || x>=width-half || y>=height-half) return null;
  const patch=[];
  for(let j=-half;j<=half;j++) for(let i=-half;i<=half;i++) patch.push(frame[(y+j)*width+x+i]);
  const mean=patch.reduce((a,b)=>a+b,0)/patch.length;
  const contrast=Math.sqrt(patch.reduce((s,v)=>s+(v-mean)**2,0)/patch.length);
  return contrast>=12 ? {x,y,patch,mean} : null;
}
export function follow(frame,width,height,lock) {
  const candidates=[];
  for(let y=Math.max(half,lock.y-radius);y<=Math.min(height-half-1,lock.y+radius);y++) {
    for(let x=Math.max(half,lock.x-radius);x<=Math.min(width-half-1,lock.x+radius);x++) {
      let sum=0,squares=0,k=0;
      for(let j=-half;j<=half;j++) for(let i=-half;i<=half;i++) {
        const d=frame[(y+j)*width+x+i]-lock.patch[k++];
        sum+=d; squares+=d*d;
      }
      candidates.push({x,y,error:Math.sqrt(Math.max(0,squares/k-(sum/k)**2))});
    }
  }
  candidates.sort((a,b)=>a.error-b.error);
  const best=candidates[0];
  const alternative=candidates.find(p=>Math.hypot(p.x-best.x,p.y-best.y)>2);
  if (!best || best.error>20 || !alternative || alternative.error<best.error+4) return null;
  return {...lock,x:best.x,y:best.y};
}
export function relativeSpeed(previous,current,dt) {
  if (!Number.isFinite(dt) || dt<=0 || dt>0.25) return null;
  const dx=(current.target.x-previous.target.x)-(current.anchor.x-previous.anchor.x);
  const dy=(current.target.y-previous.target.y)-(current.anchor.y-previous.anchor.y);
  return Math.hypot(dx,dy)/dt;
}

function normalizedTarget({anchor, reference, target}) {
  const ux=reference.x-anchor.x, uy=reference.y-anchor.y;
  const lengthSquared=ux*ux+uy*uy;
  if (!Number.isFinite(lengthSquared)||lengthSquared<24**2) return null;
  const x=target.x-anchor.x,y=target.y-anchor.y;
  return {x:(x*ux+y*uy)/lengthSquared,y:(y*ux-x*uy)/lengthSquared};
}

// Express both frames in their own landmark basis before differencing.
// Translation, in-plane rotation and uniform zoom cancel in this model.
export function planarSpeed(previous,current,metres,dt) {
  if (!Number.isFinite(metres)||metres<=0||!Number.isFinite(dt)||dt<=0||dt>.25) return null;
  const a=normalizedTarget(previous),b=normalizedTarget(current);
  if (!a||!b) return null;
  const speed=Math.hypot(b.x-a.x,b.y-a.y)*metres/dt;
  return Number.isFinite(speed)?speed:null;
}