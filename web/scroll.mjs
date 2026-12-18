// Desktop wheel enhancement. The document remains the real scroll surface.
const motion = matchMedia('(prefers-reduced-motion: no-preference) and (any-pointer: fine)');
const root = document.documentElement;
const isHome = document.body.classList.contains('home-page');
let active = false;
let driver;
let load;
let frame = 0;
let previousFrame = 0;
let animationTime = 1;
let lastWheelAt = -Infinity;
let nativeWheelGesture = false;

// A precision wheel already arrives as a stream of small pixel updates.
// Keep that whole gesture native so momentum does not compete with it.
function shouldEaseWheel({ event }) {
  if (event.type !== 'wheel' || event.ctrlKey || event.deltaY === 0) return false;
  if (event.timeStamp - lastWheelAt > 150) {
    const magnitude = Math.abs(event.deltaY);
    nativeWheelGesture = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL &&
      (magnitude < 40 || !Number.isInteger(magnitude));
  }
  lastWheelAt = event.timeStamp;
  if (nativeWheelGesture) stopMomentum();
  return !nativeWheelGesture;
}

function advance(time) {
  frame = 0;
  // Lenis damps by elapsed time. Clamping missed frames extends momentum
  // long after the gesture ends on browsers with a busy compositor.
  if (previousFrame) animationTime += time - previousFrame;
  previousFrame = time;
  driver?.raf(animationTime);
  if (driver?.isScrolling === 'smooth') frame = requestAnimationFrame(advance);
  else previousFrame = 0;
}

function stopMomentum() {
  if (driver?.isScrolling === 'smooth') {
    driver.scrollTo(window.scrollY, { immediate: true, force: true });
  }
}

function stop() {
  window.removeEventListener('pointermove', prepare);
  window.removeEventListener('wheel', prepare);
  cancelAnimationFrame(frame);
  frame = 0;
  previousFrame = 0;
  lastWheelAt = -Infinity;
  driver?.destroy();
  driver = undefined;
}

function prepare(event) {
  if (!active || !motion.matches || driver || event.pointerType === 'touch') return;
  window.removeEventListener('pointermove', prepare);
  window.removeEventListener('wheel', prepare);
  load ??= import('./vendor/lenis.mjs').catch(() => null);
  load.then(module => {
    if (!module || !active || !motion.matches || driver) return;
    driver = new module.default({
      autoRaf: false,
      syncTouch: false,
      lerp: .16,
      virtualScroll: isHome ? shouldEaseWheel : undefined,
      prevent: element => root.classList.contains('home-menu-open') ||
        element.matches('dialog,select,textarea,input[type="number"],input[type="range"],.nav-links.open,.topic-list,.transfer-list,.workspace-sections,.case-scroll,.specimen-detail,.tool-specimen'),
    });
    driver.on('virtual-scroll', ({ event }) => {
      if (event.type === 'wheel' && !event.ctrlKey && !frame) {
        frame = requestAnimationFrame(advance);
      }
    });
  });
}

function observeInput() {
  if (!active || !motion.matches) {
    stop();
    return;
  }
  for (const type of ['pointermove', 'wheel']) {
    window.addEventListener(type, prepare, { passive: true });
  }
}

// Native anchors, keyboard scrolling, controls and dialog focus can take over
// immediately, including while a wheel gesture is settling.
for (const type of ['pointerdown', 'keydown', 'hashchange', 'popstate', 'blur']) {
  window.addEventListener(type, stopMomentum, { capture: true, passive: true });
}
motion.addEventListener('change', observeInput);
window.addEventListener('pagehide', () => { active = false; stop(); });
window.addEventListener('pageshow', () => { active = true; observeInput(); });
active = true;
observeInput();

function installPageThumb() {
  const thumb = document.createElement('div');
  thumb.className = 'page-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  document.body.append(thumb);
  let travel = 0;
  let range = 0;
  let grabOffset = 0;

  function position() {
    const offset = range ? Math.max(0, Math.min(1, scrollY / range)) * travel : 0;
    thumb.style.transform = 'translateY(' + offset + 'px)';
  }

  function measure() {
    const height = root.clientHeight;
    range = Math.max(0, root.scrollHeight - height);
    const size = Math.max(44, height * height / root.scrollHeight);
    travel = height - size;
    thumb.hidden = range === 0 || travel <= 0;
    thumb.style.height = size + 'px';
    position();
  }

  thumb.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    grabOffset = event.clientY - thumb.getBoundingClientRect().top;
    thumb.setPointerCapture(event.pointerId);
  });
  thumb.addEventListener('pointermove', event => {
    if (!thumb.hasPointerCapture(event.pointerId) || travel <= 0) return;
    const progress = Math.min(1, Math.max(0, (event.clientY - grabOffset) / travel));
    window.scrollTo({top:progress * range, behavior:'instant'});
  });
  const observer = new ResizeObserver(measure);
  observer.observe(document.body);
  observer.observe(root);
  window.addEventListener('resize', measure);
  window.addEventListener('scroll', position, {passive:true});
  measure();
}

if (matchMedia('(any-pointer:fine) and (forced-colors:none)').matches && CSS.supports('selector(:has(*))')) {
  installPageThumb();
}
