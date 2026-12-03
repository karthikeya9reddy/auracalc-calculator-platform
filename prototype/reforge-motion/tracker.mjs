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
