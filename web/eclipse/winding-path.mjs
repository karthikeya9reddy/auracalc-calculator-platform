// The rendering script and this projection share the same torus dimensions.
const TAU = Math.PI * 2;
const hypot = Math.hypot;
const view = [.28, -.64, .84];
const viewLength = hypot(...view);
const flat = hypot(view[0], view[1]);
const right = [-view[1]/flat, view[0]/flat, 0];
const up = [-view[2]*right[1]/viewLength, view[2]*right[0]/viewLength, flat/viewLength];

function project(t, p, q, angle) {
  const radius = 1.38 + .59*Math.cos(q*t);
  const x = radius*Math.cos(p*t + angle);
  const y = radius*Math.sin(p*t + angle);
  const z = .87*Math.sin(q*t);
  return [300 + 126*(x*right[0] + y*right[1]), 250 - 126*(x*up[0] + y*up[1] + z*up[2])];
}

export function drawWinding(canvas, p, q, azimuth, progress = 1) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = Math.min(1200, Math.max(320, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2))));
  const height = Math.round(width * 5/6);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(width/600, 0, 0, height/500, 0, 0);
  ctx.clearRect(0, 0, 600, 500);
  const phase = azimuth * Math.PI / 180;
  const points = Array.from({ length: 361 }, (_, i) => project(TAU*i/360, p, q, phase));
  const line = (path, color, thickness) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  };
  line(points, '#53676d', 1.3);
  const last = Math.min(360, Math.round(progress*360));
  const ink = ctx.createLinearGradient(70, 395, 490, 120);
  ink.addColorStop(0, '#e9b384'); ink.addColorStop(.54, '#e4daca'); ink.addColorStop(1, '#97dce1');
  line(points.slice(0, last + 1), ink, 3.5);
  const [x,y] = points[last];
  ctx.beginPath(); ctx.arc(x,y,5.5,0,TAU); ctx.fillStyle = '#fff2d7'; ctx.fill();
}

