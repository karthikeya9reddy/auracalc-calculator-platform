const menu = document.querySelector('#main-navigation');
const stage = document.querySelector('.opening-frame');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const switches = document.querySelector('.cover-switch');
const covers = [...stage.querySelectorAll('.art-cover')];
let activeCover = 0;
let turn;
function selectCover(index) {
  if (index === activeCover) return;
  turn?.cancel();
  activeCover = index;
  scrollPositionDirty = true;
  updatePrism();
  const incoming = covers[index];
  covers.forEach((cover, i) => {
    cover.hidden = i !== index;
    cover.inert = i !== index;
    cover.classList.toggle('front-cover', i === index);
    switches.children[i].setAttribute('aria-pressed', String(i === index));
  });
  if (!motion.matches || !incoming.animate) return;
  turn = incoming.animate([
    {opacity:.75,transform:'scale(1.015)'},
    {opacity:1,transform:'scale(1)'}
  ], {duration:240,easing:'cubic-bezier(.22,.78,.18,1)'});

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
  updatePrism();
  turn?.cancel();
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

// Each strip joins two cross-sections of the same twisted ribbon. Draw the
// back facets first so the edges occlude one another as the visitor turns it.
const surface = stage.querySelector('.prism-surface');
const desktopArt = matchMedia('(min-width: 801px) and (pointer:fine)');
const pen = desktopArt.matches ? surface.getContext('2d', {alpha:false}) : null;
const prismButton = stage.querySelector('.turn-prism');
if (!pen) switches.children[0].textContent='Artwork';
let angle = -.8;
let targetAngle = .95;
let scrollTurn = 0;
let scrollPositionDirty = true;
let elevation = 0;
let targetElevation = 0;
let visible = true;
let prismFrame = 0;
let previousTime = 0;
let width = 0;
let height = 0;
// A sampled reflection strip gives all facets the same enamel, copper and ice highlights.
const reflectionStops = [[14,29,49],[33,63,100],[52,123,152],[154,213,207],
  [245,235,198],[191,111,71],[95,61,82],[33,47,76],[14,29,49]];
const reflection = Array.from({length:256}, (_,i) => {
  const x = i/255*(reflectionStops.length-1);
  const low = reflectionStops[Math.floor(x)], high = reflectionStops[Math.ceil(x)];
  const rgb = low.map((c,j) => Math.round(c+(high[j]-c)*(x%1)));
  return 'rgb('+rgb.join(',')+')';
});
function paintPrism() {
  const backdrop = pen.createLinearGradient(0,0,width,height);
  backdrop.addColorStop(0,'#162f48');
  backdrop.addColorStop(.52,'#102333');
  backdrop.addColorStop(1,'#291e37');
  pen.fillStyle = backdrop;
  pen.fillRect(0,0,width,height);
  const bands = 9;
  const steps = Math.max(28, Math.min(54, Math.ceil(width / 25)));
  const facets = [];
  function section(t) {
    const phase = t*7.6 + angle + scrollTurn;
    const axisY = height*(.54 + .20*Math.sin(t*6.1 + elevation*.65));
    const radius = height*(.16 + .30*Math.pow(Math.sin(Math.PI*t),2));
    return Array.from({length:bands+1}, (_,j) => {
      const latitude = (j/bands-.5)*2;
      const turn = phase + latitude*.8;
      return [width*(t*1.26-.13) + radius*latitude*.36*Math.sin(turn),
        axisY + radius*latitude*Math.cos(turn), latitude*Math.sin(turn)];
    });
  }
  let left = section(0);
  for(let i=1;i<=steps;i++){
    const t=i/steps;
    const right=section(t);
    for(let j=0;j<bands;j++){
      const points=[left[j],right[j],right[j+1],left[j+1]];
      const phase=t*7.6+angle+scrollTurn+(j/bands-.5)*1.6;
      const reflectionAngle = phase + .36*Math.sin(phase*2.2+j*.11);
      const sample = Math.round(127.5*(1+Math.sin(reflectionAngle)));
      facets.push({points,depth:(left[j][2]+right[j+1][2])/2,color:reflection[sample]});
    }
    left=right;
  }
  facets.sort((a,b)=>a.depth-b.depth);
  pen.lineWidth=.65;
  for(const facet of facets){
    pen.beginPath();
    const [a,b,c,d] = facet.points;
    pen.moveTo(a[0],a[1]);
    pen.lineTo(b[0],b[1]);
    pen.lineTo(c[0],c[1]);
    pen.lineTo(d[0],d[1]);
    pen.closePath();
    pen.strokeStyle=pen.fillStyle=facet.color;
    pen.fill();pen.stroke();
  }
}
function updatePrism(){
  if(!desktopArt.matches || !pen || !width || !visible || activeCover || document.hidden){
    cancelAnimationFrame(prismFrame);prismFrame=previousTime=0;return;
  }
  if(!motion.matches){
    cancelAnimationFrame(prismFrame);prismFrame=previousTime=0;
    angle=targetAngle;elevation=targetElevation;scrollTurn=0;paintPrism();return;
  }
  if(!prismFrame)prismFrame=requestAnimationFrame(tickPrism);
}
function tickPrism(time){
  const elapsed=previousTime?Math.min(time-previousTime,64):16;
  previousTime=time;
  const fraction=1-Math.exp(-elapsed/230);
  angle+=(targetAngle-angle)*fraction;
  elevation+=(targetElevation-elevation)*fraction;
  if (scrollPositionDirty) {
    const bottom = stage.getBoundingClientRect().bottom + window.scrollY;
    scrollTurn = Math.max(0, Math.min(1, window.scrollY / Math.max(1, bottom))) * 2.8;
    scrollPositionDirty = false;
  }
  paintPrism();
  prismFrame=(Math.abs(targetAngle-angle)+Math.abs(targetElevation-elevation)>.003)
    ? requestAnimationFrame(tickPrism) : 0;
  if(!prismFrame)previousTime=0;
}
if(pen){
  const cover=surface.closest('.art-cover');
  function showAvailableArtwork() {
    const enabled = desktopArt.matches;
    if (!enabled && document.activeElement === prismButton) switches.children[0].focus({ preventScroll: true });
    cover.classList.toggle('has-prism', enabled);
    surface.hidden = !enabled;
    prismButton.hidden = !enabled;
    switches.children[0].textContent = enabled ? 'Prism' : 'Artwork';
    updatePrism();
  }
  showAvailableArtwork();
  desktopArt.addEventListener('change', showAvailableArtwork);
  new ResizeObserver(([entry])=>{
    width=entry.contentRect.width;height=entry.contentRect.height;
    scrollPositionDirty = true;
    if(!width||!height)return;
    const density=Math.min(devicePixelRatio,1.5);
    surface.width=Math.round(width*density);surface.height=Math.round(height*density);
    pen.setTransform(density,0,0,density,0,0);updatePrism();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;scrollPositionDirty=true;updatePrism()}).observe(stage);
  function steer(event){
    if(!motion.matches || event.target.closest('button'))return;
    const rect=stage.getBoundingClientRect();
    targetAngle=(event.clientX-rect.left)/rect.width*5-1.7;
    targetElevation=(event.clientY-rect.top)/rect.height*3-1.5;
    updatePrism();
  }
  cover.addEventListener('pointermove',steer,{passive:true});
  cover.addEventListener('pointerdown',steer,{passive:true});
  prismButton.addEventListener('click',()=>{targetAngle+=Math.PI*.7;updatePrism()});
  // Fold the ribbon with the page as its stage leaves the viewport.
  function requestScrollTurn() {
    scrollPositionDirty = true;
    if (motion.matches && visible && !activeCover && !document.hidden) updatePrism();
  }
  window.addEventListener('scroll',requestScrollTurn,{passive:true});
  document.addEventListener('visibilitychange',updatePrism);
}

if (!CSS.supports('animation-timeline:view()') && 'IntersectionObserver' in window) {
  const fields = document.querySelector('#fields');
  new IntersectionObserver(([entry]) => fields.classList.toggle('atlas-visible',entry.isIntersecting),
    {rootMargin:'0px 0px -15% 0px'}).observe(fields);
}

const shelfPreview = document.querySelector('.workspace-preview');
const shelfRows = [...document.querySelectorAll('.workspace-choices a')];
const shelfScenes = ['measure','studio','convert'];
function showWorkspace(row) {
  const index = shelfRows.indexOf(row);
  if(index >= 0) shelfPreview.dataset.scene = shelfScenes[index];
}
for(const row of shelfRows){
  row.addEventListener('pointerenter',()=>showWorkspace(row));
  row.addEventListener('focus',()=>showWorkspace(row));
}
if(shelfPreview && 'IntersectionObserver' in window){
  const shelfObserver = new IntersectionObserver(entries=>{
    if(shelfRows.some(row=>row.matches(':hover,:focus')))return;
    const entering=entries.filter(entry=>entry.isIntersecting);
    if(entering.length)showWorkspace(entering[0].target);
  },{rootMargin:'-45% 0px -45% 0px'});
  for(const row of shelfRows)shelfObserver.observe(row);
}
const expressionLinks = [...document.querySelectorAll('.expression-sheet a[data-example]')];
const expressionPlots = [...document.querySelectorAll('.science-plot')];
function previewExpression(link){
  for(const plot of expressionPlots) plot.hidden=plot.dataset.plot!==link.dataset.example;
  for(const item of expressionLinks) item.toggleAttribute('data-current',item===link);
}
for(const link of expressionLinks){
  link.addEventListener('focus',()=>previewExpression(link));
  link.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')previewExpression(link);});
}
if(expressionLinks.length) previewExpression(expressionLinks[0]);
