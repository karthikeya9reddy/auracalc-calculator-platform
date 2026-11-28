const menu = document.querySelector('#main-navigation');
const stage = document.querySelector('.opening-frame');
const picture = stage.querySelector('picture');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const pointer = matchMedia('(hover: hover) and (pointer: fine)');
let library;
let menuAnimation;
let horizontal;
let vertical;
let bounds;

function loadMotion() {
  if (!library) library = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = '/vendor/gsap.min.js';
    script.onload = () => resolve(window.gsap);
    script.onerror = () => resolve(null);
    document.head.append(script);
  });
  return library;
}

function resetArtwork() {
  horizontal?.tween.kill();
  vertical?.tween.kill();
  horizontal = vertical = null;
  bounds = null;
  if (window.gsap) window.gsap.set(picture, { clearProps: 'transform' });
}

stage.addEventListener('pointerenter', async () => {
  if (!motion.matches || !pointer.matches) return;
  const gsap = await loadMotion();
  if (!gsap || !motion.matches || !pointer.matches || !stage.matches(':hover')) return;
  bounds = stage.getBoundingClientRect();
  gsap.set(picture, { scale: 1.025 });
  horizontal = gsap.quickTo(picture, 'x', { duration: .42, ease: 'power2.out' });
  vertical = gsap.quickTo(picture, 'y', { duration: .42, ease: 'power2.out' });
});
stage.addEventListener('pointermove', event => {
  if (!bounds) return;
  horizontal(6 * (2 * event.offsetX / bounds.width - 1));
  vertical(3 * (2 * event.offsetY / bounds.height - 1));
});
stage.addEventListener('pointerleave', resetArtwork);

const observer = new MutationObserver(async () => {
  menuAnimation?.kill();
  if (!menu.classList.contains('open') || !motion.matches) return;
  const gsap = await loadMotion();
  if (!gsap || !menu.classList.contains('open') || !motion.matches) return;
  menuAnimation = gsap.fromTo(menu.children, { x: -5, opacity: .72 },
    { x: 0, opacity: 1, duration: .2, stagger: .025, clearProps: 'transform,opacity' });
});
observer.observe(menu, { attributes: true, attributeFilter: ['class'] });
motion.addEventListener('change', () => {
  resetArtwork();
  menuAnimation?.progress(1).kill();
});
pointer.addEventListener('change', resetArtwork);
window.addEventListener('pagehide', resetArtwork);

// Let the heading lead and the explanation follow as each chapter arrives.
// Observe stable sections only; search results can rerender independently.
if ('IntersectionObserver' in window && typeof Element.prototype.animate === 'function') {
  const chapters = new Map([
    ['#explore', ['#catalog-title', '.section-note']],
    ['#fields', ['#fields-title', '.section-note']],
    ['#workflow', ['#workflow-title', '.workflow-caption']],
    ['#feedback', ['#feedback-title', '#feedback-privacy']],
  ]);
  const seen = new Set();
  const running = new Set();
  const observer = new IntersectionObserver(records => {
    for (const { target, isIntersecting } of records) {
      if (!isIntersecting || !motion.matches) continue;
      observer.unobserve(target);
      seen.add(target);
      chapters.get('#' + target.id).forEach((selector, index) => {
        const element = target.querySelector(selector);
        const animation = element.animate([
          { transform: index ? 'translateY(16px)' : 'translateX(-.45em)', opacity: index ? .55 : .72 },
          { transform: 'none', opacity: 1 },
        ], { duration: index ? 520 : 680, delay: index * 90, easing: 'cubic-bezier(.18,.82,.22,1)', fill: 'backwards' });
        running.add(animation);
        animation.onfinish = animation.oncancel = () => running.delete(animation);
      });
    }
  }, { rootMargin: '0px 0px -7% 0px' });
  function stopChapters() {
    observer.disconnect();
    for (const animation of running) animation.cancel();
    running.clear();
  }
  function watchChapters() {
    stopChapters();
    if (!motion.matches) return;
    for (const selector of chapters.keys()) {
      const section = document.querySelector(selector);
      if (section && !seen.has(section)) observer.observe(section);
    }
  }
  watchChapters();
  motion.addEventListener('change', watchChapters);
  window.addEventListener('pagehide', stopChapters);
  window.addEventListener('pageshow', event => { if (event.persisted) watchChapters(); });
}

// Browsers without view timelines get one entrance per section. Observing
// only three elements keeps this independent of catalog size and scroll rate.
if (!CSS.supports('animation-timeline: view()') && 'IntersectionObserver' in window) {
  const entries = new IntersectionObserver(records => {
    for (const record of records) {
      if (record.isIntersecting) {
        record.target.classList.add('entered');
        entries.unobserve(record.target);
      }
    }
  });
  const scenes = document.querySelectorAll('.catalog-section .section-intro, .field-grid, .feedback-section > div:first-child');
  function observeScenes() {
    entries.disconnect();
    if (motion.matches) {
      for (const scene of scenes) if (!scene.classList.contains('entered')) entries.observe(scene);
    }
  }
  observeScenes();
  motion.addEventListener('change', observeScenes);
  window.addEventListener('pagehide', () => entries.disconnect());
  window.addEventListener('pageshow', observeScenes);
}
