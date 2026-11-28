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
