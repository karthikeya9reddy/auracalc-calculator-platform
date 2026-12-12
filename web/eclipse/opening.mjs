const menu = document.querySelector('#main-navigation');
const stage = document.querySelector('#opening-art');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const switches = document.querySelector('.cover-switch');
const covers = [...stage.querySelectorAll('.art-cover')];
const reel = stage.querySelector('.plate-reel');
let activeCover = 0;
function selectCover(index) {
  if (index === activeCover) return;
  activeCover = index;
  reel.dataset.selection = String(index);
  covers.forEach((cover, i) => {
    cover.hidden = i !== index;
    cover.inert = i !== index;
    switches.children[i].setAttribute('aria-pressed', String(i === index));
  });
}
switches.hidden = false;
[...switches.children].forEach((button,i) => button.addEventListener('click', () => selectCover(i)));
let touchStart;
stage.addEventListener('touchstart', e => {
  touchStart = e.touches.length === 1 ? [e.touches[0].clientX,e.touches[0].clientY] : null;
}, {passive:true});
stage.addEventListener('touchend', e => {
  if (!touchStart) return;
  const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];
  if (Math.abs(dx)>60 && Math.abs(dx)>2*Math.abs(dy)) selectCover(Math.max(0,Math.min(covers.length-1,activeCover-Math.sign(dx))));
  touchStart=null;
}, {passive:true});
stage.addEventListener('touchcancel', () => {touchStart=null;});
let library;
let menuAnimation;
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

const observer = new MutationObserver(async () => {
  menuAnimation?.kill();
  if (!menu.classList.contains('open') || !motion.matches) return;
  const gsap = await loadMotion();
  if (!gsap || !menu.classList.contains('open') || !motion.matches) return;
  menuAnimation = gsap.fromTo(menu.querySelectorAll('a'), { rotation: -9, y: 21, transformOrigin:'0% 100%' },
    { rotation:0, y:0, duration:.42, stagger:.045, ease:'power3.out', clearProps:'transform,transformOrigin' });
});
observer.observe(menu, { attributes: true, attributeFilter: ['class'] });
motion.addEventListener('change', () => {
  covers.forEach((cover,i) => { cover.hidden = i !== activeCover; });
  menuAnimation?.progress(1).kill();
});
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

if (!CSS.supports('animation-timeline:view()') && 'IntersectionObserver' in window) {
  const fields = document.querySelector('#fields');
  new IntersectionObserver(([entry]) => fields.classList.toggle('atlas-visible',entry.isIntersecting),
    {rootMargin:'0px 0px -15% 0px'}).observe(fields);
}

const shelfPreview = document.querySelector('.workspace-preview');
const shelfRows = [...document.querySelectorAll('.workspace-choices a')];
const shelfLinks = [...shelfPreview.querySelectorAll('.specimen-nav a')];
const shelfScenes = ['measure','studio','convert'];
function showWorkspace(row) {
  const index = shelfRows.indexOf(row);
  if (index < 0 || shelfPreview.dataset.scene === shelfScenes[index]) return;
  shelfPreview.dataset.scene = shelfScenes[index];
  for (const [position, link] of shelfLinks.entries()) {
    if (position === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  const glyph = shelfPreview.querySelector('.specimen-glyph');
  glyph.textContent = ['∠', 'ƒ', '⇄'][index];
  shelfPreview.querySelector('.specimen-name').textContent = row.querySelector('strong').textContent;
  if (motion.matches) {
    const artwork = shelfPreview.querySelector('.specimen-art');
    artwork.getAnimations().forEach(animation => animation.cancel());
    artwork.animate([
      { transform: 'translateX(8%) rotateY(-22deg)', opacity: .56 },
      { transform: 'none', opacity: 1 },
    ], { duration: 410, easing: 'cubic-bezier(.22,.78,.18,1)' });
  }
}
for(const row of shelfRows){
  row.addEventListener('pointerenter',()=>showWorkspace(row));
  row.addEventListener('focus',()=>showWorkspace(row));
}
for (const [index, link] of shelfLinks.entries()) {
  link.addEventListener('click', () => showWorkspace(shelfRows[index]));
}
let shelfObserver;
function observeShelf() {
  shelfObserver?.disconnect();
  if (!('IntersectionObserver' in window)) return;
  // Vertical percentages in rootMargin are based on root width.
  const line = Math.round(innerHeight * .45);
  shelfObserver = new IntersectionObserver(entries => {
    if (shelfRows.some(row => row.matches(':hover,:focus'))) return;
    const entry = entries.find(item => item.isIntersecting);
    if (entry) showWorkspace(entry.target);
  }, { rootMargin: '-' + line + 'px 0px -' + Math.max(0, innerHeight - line - 4) + 'px 0px' });
  for (const row of shelfRows) shelfObserver.observe(row);
}
observeShelf();
window.addEventListener('resize', observeShelf);
window.addEventListener('pagehide', () => shelfObserver?.disconnect());
window.addEventListener('pageshow', event => { if (event.persisted) observeShelf(); });
const expressionLinks = [...document.querySelectorAll('.expression-sheet a[data-example]')];
const expressionPlots = [...document.querySelectorAll('.science-plot')];
let graphSwap;
let activeExample;
function previewExpression(link) {
  const example = link.dataset.example;
  if (example === activeExample) return;
  graphSwap?.cancel();
  let activePlot;
  for (const plot of expressionPlots) {
    plot.hidden = plot.dataset.plot !== example;
    if (!plot.hidden) activePlot = plot;
  }
  for (const item of expressionLinks) item.toggleAttribute('data-current', item === link);
  if (activeExample && activePlot && motion.matches) {
    graphSwap = activePlot.querySelector('svg').animate([
      { opacity: .48, translate: '7px 0' },
      { opacity: 1, translate: '0 0' },
    ], { duration: 275, easing: 'cubic-bezier(.22,.78,.18,1)' });
  }
  activeExample = example;
}
for (const link of expressionLinks) {
  link.addEventListener('focus', () => previewExpression(link));
  link.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') previewExpression(link);
  });
}
if (expressionLinks.length) previewExpression(expressionLinks[0]);

// Older browsers get a single entry without a scroll event loop.
if (!CSS.supports('animation-timeline:view()') && 'IntersectionObserver' in window) {
  const scienceStage = document.querySelector('.science-stage');
  let paperEntry = [];
  const scienceObserver = new IntersectionObserver((entries, observer) => {
    if (!entries.some(entry => entry.isIntersecting) || !motion.matches) return;
    observer.disconnect();
    const layers = [...scienceStage.querySelectorAll('.science-backing')];
    const plot = scienceStage.querySelector('.science-plot:not([hidden])');
    layers.push(plot.querySelector('.science-reading'), plot.querySelector('.science-graph'));
    paperEntry = layers.map((layer, index) => layer.animate([
      { translate: (index % 2 ? 18 : -18) + 'px ' + (index * 8 + 8) + 'px', opacity: .6 },
      { translate: '0 0', opacity: 1 },
    ], { duration: 460, delay: index * 40, easing: 'cubic-bezier(.22,.78,.18,1)' }));
  }, { threshold: .14 });
  function updateScienceMotion() {
    graphSwap?.cancel();
    paperEntry.forEach(animation => animation.cancel());
    if (motion.matches) scienceObserver.observe(scienceStage);
    else scienceObserver.disconnect();
  }
  updateScienceMotion();
  motion.addEventListener('change', updateScienceMotion);
  window.addEventListener('pagehide', () => scienceObserver.disconnect());
  window.addEventListener('pageshow', event => { if (event.persisted) updateScienceMotion(); });
} else {
  motion.addEventListener('change', () => graphSwap?.cancel());
}

function loadScrollMotion() {
  const scrollScript = document.createElement('script');
  return new Promise(resolve => {
    scrollScript.src = '/vendor/ScrollTrigger.min.js';
    scrollScript.onload = () => resolve(window.ScrollTrigger);
    scrollScript.onerror = () => resolve(null);
    document.head.append(scrollScript);
  });
}

let scrollSetup;
let sceneMotion;
const desktopScenes = matchMedia('(min-width: 801px) and (pointer: fine)');
const nativeOpening = CSS.supports('animation-timeline:view()');
let sceneObserver;
async function registerScrollScenes() {
  if (!motion.matches || !desktopScenes.matches || sceneMotion) return;
  scrollSetup ??= loadMotion().then(async gsap => {
    const ScrollTrigger = gsap ? await loadScrollMotion() : null;
    return { gsap, ScrollTrigger };
  });
  const { gsap, ScrollTrigger } = await scrollSetup;
  if (!motion.matches || !desktopScenes.matches || sceneMotion || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  sceneMotion = gsap.context(() => {
    if (!nativeOpening) {
      const opening = document.querySelector('.opening');
      gsap.to('.opening-phrase', {
        yPercent: -27,
        ease: 'none',
        scrollTrigger: { trigger: opening, start: 'top top', end: 'bottom top', scrub: .25 },
      });
      gsap.to('.opening-depth', {
        xPercent: -18,
        yPercent: -26,
        ease: 'none',
        scrollTrigger: { trigger: opening, start: 'top top', end: 'bottom top', scrub: .24 },
      });
      gsap.to('.opening-frame picture', {
        yPercent: 12,
        ease: 'none',
        scrollTrigger: { trigger: opening, start: 'top top', end: 'bottom top', scrub: .25 },
      });
    }
    const drive = stage.querySelector('.plate-drive');
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: stage, start: 'top bottom', end: 'bottom top', scrub: .22 },
    })
      .fromTo(drive, { rotationY: -132, yPercent: 12 }, { rotationY: 0, yPercent: 0, duration: .43 })
      .to(drive, { rotationY: 0, yPercent: 0, duration: .15 })
      .to(drive, { rotationY: 118, yPercent: -12, duration: .42 });
    const register = document.querySelector('.print-register');
    const registerWord = register.querySelector('.print-register-stage > span');
    gsap.fromTo(registerWord, { x: 0 }, {
      x: () => Math.min(0, register.clientWidth - registerWord.offsetWidth),
      ease: 'none',
      scrollTrigger: { trigger: register, start: 'top top', end: 'bottom bottom', scrub: .36, invalidateOnRefresh: true },
    });
  }, document.querySelector('main'));
}
function stopScrollScenes() {
  sceneMotion?.revert();
  sceneMotion = null;
}
function startScrollScenes() {
  if (window.scrollY < 24 || !motion.matches || !desktopScenes.matches) return;
  window.removeEventListener('scroll', startScrollScenes);
  registerScrollScenes();
}
function watchScrollScenes() {
  sceneObserver?.disconnect();
  window.removeEventListener('scroll', startScrollScenes);
  if (!motion.matches || !desktopScenes.matches) {
    stopScrollScenes();
    return;
  }
  if (nativeOpening && 'IntersectionObserver' in window) {
    sceneObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        sceneObserver.disconnect();
        registerScrollScenes();
      }
    }, { rootMargin: '480px 0px' });
    sceneObserver.observe(stage);
    sceneObserver.observe(document.querySelector('.print-register'));
    return;
  }
  window.addEventListener('scroll', startScrollScenes, { passive: true });
  startScrollScenes();
}
motion.addEventListener('change', watchScrollScenes);
desktopScenes.addEventListener('change', watchScrollScenes);
window.addEventListener('pagehide', () => {
  sceneObserver?.disconnect();
  window.removeEventListener('scroll', startScrollScenes);
  stopScrollScenes();
});
window.addEventListener('pageshow', watchScrollScenes);
watchScrollScenes();

const chapterNavigation = document.querySelector('.print-chapters');
let chapterWipe;
chapterNavigation?.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.altKey || event.shiftKey || !motion.matches) return;
  chapterWipe?.remove();
  const curtain = document.createElement('div');
  curtain.className = 'chapter-wipe';
  curtain.setAttribute('aria-hidden', 'true');
  document.body.append(curtain);
  chapterWipe = curtain;
  curtain.addEventListener('animationend', () => curtain.remove(), { once: true });
});
motion.addEventListener('change', () => {
  if (!motion.matches) chapterWipe?.remove();
});
