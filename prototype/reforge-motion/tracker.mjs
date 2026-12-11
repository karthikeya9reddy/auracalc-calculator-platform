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
  let best;
  for(let y=Math.max(half,lock.y-radius);y<=Math.min(height-half-1,lock.y+radius);y++) {
    for(let x=Math.max(half,lock.x-radius);x<=Math.min(width-half-1,lock.x+radius);x++) {
      let sum=0,squares=0,k=0;
      for(let j=-half;j<=half;j++) for(let i=-half;i<=half;i++) {
        const d=frame[(y+j)*width+x+i]-lock.patch[k++];
        sum+=d; squares+=d*d;
      }
      const candidate = {x,y,error:Math.sqrt(Math.max(0,squares/k-(sum/k)**2))};
      candidates.push(candidate);
      if (!best || candidate.error < best.error) best = candidate;
    }
  }
  if (!best || best.error > 20) return null;
  const distinct = candidates.filter(p => (p.x-best.x)**2 + (p.y-best.y)**2 > 4);
  if (!distinct.length || distinct.some(p => p.error < best.error + 4)) return null;
  return {...lock,x:best.x,y:best.y};
}
export function relativeSpeed(previous,current,dt) {
  if (!Number.isFinite(dt) || dt<=0 || dt>0.25) return null;
  const dx=(current.target.x-previous.target.x)-(current.anchor.x-previous.anchor.x);
  const dy=(current.target.y-previous.target.y)-(current.anchor.y-previous.anchor.y);
  return Math.hypot(dx,dy)/dt;
}

// Solve the eight projective coefficients that map four image corners to a unit square.
// Input coordinates are translated and scaled first so pivot tests are scale independent.
function solveTransform(rows) {
  for (let column = 0; column < 8; column++) {
    let pivot = column;
    for (let row = column + 1; row < 8; row++) {
      if (Math.abs(rows[row][column]) > Math.abs(rows[pivot][column])) pivot = row;
    }
    const divisor = rows[pivot][column];
    if (Math.abs(divisor) < 1e-8) return null;
    [rows[column], rows[pivot]] = [rows[pivot], rows[column]];
    for (let k = column; k < 9; k++) rows[column][k] /= divisor;
    for (let row = 0; row < 8; row++) {
      if (row === column) continue;
      const factor = rows[row][column];
      for (let k = column; k < 9; k++) rows[row][k] -= factor * rows[column][k];
    }
  }
  return rows.map(row => row[8]);
}

const unitCorners = [[0, 0], [1, 0], [1, 1], [0, 1]];
const edgeLength = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

export function rectangleProjector(corners) {
  if (corners.length !== 4 || corners.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const [origin] = corners;
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4], c = corners[(i + 2) % 4];
    const edge = edgeLength(a, b);
    // Require a clockwise convex quadrilateral with useful pixel separation.
    if (edge < 24 || cross(a, b, c) / edge < 12) return null;
  }
  const scale = Math.max(...corners.map(point => edgeLength(origin, point)));
  const normalized = point => [(point.x - origin.x) / scale, (point.y - origin.y) / scale];
  const equations = corners.flatMap((point, i) => {
    const [x, y] = normalized(point), [u, v] = unitCorners[i];
    return [[x, y, 1, 0, 0, 0, -u*x, -u*y, u], [0, 0, 0, x, y, 1, -v*x, -v*y, v]];
  });
  const transform = solveTransform(equations);
  if (!transform) return null;
  const [a, b, c, d, e, f, g, h] = transform;
  return point => {
    const [x, y] = normalized(point);
    const w = g*x + h*y + 1;
    if (!Number.isFinite(w) || w < 1e-8) return null;
    const u = (a*x + b*y + c) / w, v = (d*x + e*y + f) / w;
    const slack = 1e-8;
    if (![u, v].every(value => Number.isFinite(value) && value >= -slack && value <= 1 + slack)) return null;
    return { x: Math.min(1, Math.max(0, u)), y: Math.min(1, Math.max(0, v)) };
  };
}

export function planarSpeed(previous, current, widthMetres, heightMetres, dt) {
  if (![widthMetres, heightMetres, dt].every(value => Number.isFinite(value) && value > 0) || dt > 0.25) return null;
  const a = rectangleProjector(previous.corners)?.(previous.target);
  const b = rectangleProjector(current.corners)?.(current.target);
  if (!a || !b) return null;
  const speed = Math.hypot((b.x-a.x)*widthMetres, (b.y-a.y)*heightMetres) / dt;
  return Number.isFinite(speed) ? speed : null;
}
