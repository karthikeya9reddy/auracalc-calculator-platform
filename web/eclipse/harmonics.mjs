// Every ratio has a complete, static rendering. Decode before exchanging the
// image so a slow secondary request can never leave the instrument blank.
const figure = document.querySelector('.harmonic-study');
const image = figure?.querySelector('img');
const ratios = new Map([['2-3', [2, 3]], ['2-5', [2, 5]], ['3-4', [3, 4]]]);
let selection = 0;
figure?.addEventListener('click', async event => {
  const button = event.target.closest('button[data-winding]');
  if (!button || !ratios.has(button.dataset.winding)) return;
  const status = figure.querySelector('.winding-status');
  status.textContent = '';
  const ticket = ++selection;
  const ratio = button.dataset.winding;
  const replacement = new Image();
  replacement.src = '/eclipse/harmonic-' + ratio + '.webp';
  try {
    await replacement.decode();
  } catch {
    if (ticket === selection) status.textContent = 'This rendering is unavailable. Reconnect and try again.';
    return;
  }
  if (selection !== ticket) return;
  const [p, q] = ratios.get(ratio);
  image.src = replacement.src;
  image.alt = `A curve winds ${p} times around its axis and ${q} times around its tube.`;
  for (const option of figure.querySelectorAll('[data-winding]')) {
    option.setAttribute('aria-pressed', String(option === button));
  }
  if (!canvas.hidden) refreshTrace();
  if (canvas.hidden && !reduced.matches) {
    image.getAnimations().forEach(animation => animation.cancel());
    image.animate([{ opacity: .55, transform: 'rotate(-2deg) scale(.98)' }, { opacity: 1, transform: 'none' }],
      { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' });
  }
});

const canvas = figure.querySelector('#winding-canvas');
const toggle = figure.querySelector('.trace-switch');
const angle = figure.querySelector('#winding-angle');
const controls = figure.querySelector('#winding-controls');
const readout = figure.querySelector('#winding-readout');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let version = 0;
let sequence;
let library;
function loadMotion() {
  if (!library) library = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/gsap.min.js';
    script.onload = resolve;
    script.onerror = () => { library = null; script.remove(); reject(new Error('Motion library unavailable')); };
    document.head.append(script);
  });
  return library;
}
let draw;
function stopTrace() {
  version++;
  sequence?.kill();
  sequence = null;
}
function drawFrame(progress = 1) {
  if (canvas.hidden || !draw) return;
  const [p, q] = ratios.get(figure.querySelector('[data-winding][aria-pressed=true]').dataset.winding);
  draw(canvas, p, q, Number(angle.value), progress);
  const label = `${p} axial turns · ${q} tube turns · ${angle.value}°`;
  if (readout.textContent !== label) readout.textContent = label;
}
async function refreshTrace() {
  stopTrace();
  const ticket = version;
  drawFrame();
  if (reduced.matches || document.hidden) return;
  try { await loadMotion(); } catch { return; }
  if (version !== ticket || reduced.matches || document.hidden || canvas.hidden || !window.gsap) return;
  const pen = { progress: 0 };
  sequence = window.gsap.timeline().to(pen, {
    progress: 1, duration: 1.35, ease: 'power2.inOut', onUpdate: () => drawFrame(pen.progress),
  }).fromTo(readout, { opacity: .55 }, { opacity: 1, duration: .24, clearProps: 'opacity' }, .96);
}
if (canvas.getContext('2d')) toggle.hidden = false;
toggle.addEventListener('click', async () => {
  stopTrace();
  if (canvas.hidden) {
    const ticket = version;
    try { ({ drawWinding: draw } = await import('./winding-path.mjs')); } catch { return; }
    if (version !== ticket) return;
    canvas.hidden = controls.hidden = false;
    figure.classList.add('tracing');
    toggle.setAttribute('aria-pressed', 'true');
    refreshTrace();
  } else {
    canvas.hidden = controls.hidden = true;
    figure.classList.remove('tracing');
    toggle.setAttribute('aria-pressed', 'false');
  }
});
const finish = () => { stopTrace(); drawFrame(); readout.style.removeProperty('opacity'); };
angle.addEventListener('input', finish);
reduced.addEventListener('change', finish);
document.addEventListener('visibilitychange', () => { if (document.hidden) finish(); });
window.addEventListener('pagehide', finish);
if ('ResizeObserver' in window) new ResizeObserver(() => drawFrame()).observe(figure);
if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
  if (!entries[0].isIntersecting) finish();
}).observe(figure);
