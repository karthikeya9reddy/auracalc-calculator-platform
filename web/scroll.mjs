// Desktop wheel enhancement. The document remains the real scroll surface.
const motion = matchMedia('(prefers-reduced-motion: no-preference) and (any-pointer: fine)');
const root = document.documentElement;
let active = false;
let driver;
let load;
let frame = 0;
let previousFrame = 0;
let animationTime = 1;

function advance(time) {
  frame = 0;
  if (previousFrame) animationTime += Math.min(time - previousFrame, 50);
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
      prevent: element => root.classList.contains('home-menu-open') ||
        element.matches('dialog,select,textarea,input[type="number"],input[type="range"],.nav-links.open,.topic-list,.transfer-list,.workspace-sections,.case-scroll,#focused-tool,.specimen-detail,.tool-specimen'),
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
