const byId = (id: string) => document.getElementById(id)!;
const stage = document.querySelector<HTMLElement>('.journey')!;
const panels = [byId('inicio'), byId('perfil'), stage];
const archive = document.getElementById('project-list');
if (archive) panels.push(archive);
panels.push(byId('contacto'));

const stops = [
  { id: 'inicio', panel: panels[0], progress: 0 },
  { id: 'perfil', panel: panels[1], progress: 0 },
  { id: 'coleccion', panel: stage, progress: 0 },
  { id: 'boveda', panel: stage, progress: .39 },
  { id: 'proyectos', panel: stage, progress: 1 },
  ...(archive ? [{ id: 'project-list', panel: archive, progress: 1 }] : []),
  { id: 'contacto', panel: byId('contacto'), progress: 1 },
];
const previous = byId('tour-back') as HTMLButtonElement;
const next = byId('tour-next') as HTMLButtonElement;
const reducedMotion = matchMedia('(prefers-reduced-motion:reduce)');
let current = -1;
let progress = 0;
let animation = 0;

function show(index: number) {
  const stop = stops[index];
  if (!stop) return;
  const lastPanel = stops[current]?.panel;
  current = index;
  document.documentElement.dataset.tour = stop.id;
  for (const panel of panels) {
    panel.dataset.panel = '';
    panel.tabIndex = -1;
    panel.inert = panel !== stop.panel;
  }
  if (lastPanel !== stop.panel) {
    stop.panel.scrollTop = 0;
    if (lastPanel) stop.panel.focus({preventScroll:true});
  }
  previous.disabled = index === 0;
  next.disabled = index === stops.length - 1;
  cancelAnimationFrame(animation);
  const from = progress;
  const started = performance.now();
  const animate = lastPanel === stage && stop.panel === stage && !reducedMotion.matches;
  function paint(now: number) {
    const t = animate ? Math.min(1,(now-started)/540) : 1;
    progress = from + (stop.progress-from)*t*t*(3-2*t);
    dispatchEvent(new CustomEvent('museum-progress',{detail:progress}));
    if (t < 1) animation = requestAnimationFrame(paint);
  }
  animation = requestAnimationFrame(paint);
}

function route() {
  const id = location.hash.slice(1);
  const article = id.startsWith('project-') && archive?.contains(byId(id)) ? byId(id) : null;
  const index = stops.findIndex(s => s.id === (article ? 'project-list' : id));
  show(Math.max(0,index));
  if (article && archive && article !== archive) archive.scrollTop = article.offsetTop;
}

function step(direction: number) {
  const index = current + direction;
  if (!stops[index]) return;
  history.replaceState(null,'','#'+stops[index].id);
  show(index);
}

previous.onclick = () => step(-1);
next.onclick = () => step(1);
addEventListener('hashchange',route);
route();

// Un panel largo conserva su desplazamiento local hasta llegar al borde.
function canReadMore(direction: number) {
  const panel = stops[current].panel;
  return direction < 0 ? panel.scrollTop > 1 :
    panel.scrollTop + panel.clientHeight < panel.scrollHeight - 1;
}
const isControl = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest('select,input,textarea,[contenteditable=true]');
let lastWheel = -Infinity;
let wheelDistance = 0;
let usedGesture = false;
addEventListener('wheel',event => {
  if (event.ctrlKey || isControl(event.target) || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
  const now = performance.now();
  if (now-lastWheel > 180) {wheelDistance=0; usedGesture=false}
  lastWheel = now;
  if (canReadMore(Math.sign(event.deltaY)) && !usedGesture) return;
  event.preventDefault();
  if (usedGesture) return;
  wheelDistance += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
  if (Math.abs(wheelDistance)>=32) {usedGesture=true; step(Math.sign(wheelDistance))}
},{passive:false});

let swipe: {x:number,y:number,up:boolean,down:boolean} | null = null;
addEventListener('touchstart',event => {
  const finger = event.touches[0];
  swipe = event.touches.length === 1 && !isControl(event.target)
    ? {x:finger.clientX,y:finger.clientY,up:!canReadMore(-1),down:!canReadMore(1)} : null;
},{passive:true});
addEventListener('touchcancel',() => {swipe=null});
addEventListener('touchend',event => {
  if (!swipe) return;
  const finger = event.changedTouches[0];
  const dy = swipe.y-finger.clientY;
  if (Math.abs(dy)>45 && Math.abs(dy)>Math.abs(finger.clientX-swipe.x) &&
      (dy>0 ? swipe.down : swipe.up)) step(Math.sign(dy));
  swipe=null;
},{passive:true});
addEventListener('keydown',event => {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isControl(event.target)) return;
  const dir = ['ArrowDown','PageDown','ArrowRight'].includes(event.key) ? 1 :
    ['ArrowUp','PageUp','ArrowLeft'].includes(event.key) ? -1 : 0;
  if (!dir || (!['ArrowRight','ArrowLeft'].includes(event.key) && canReadMore(dir))) return;
  event.preventDefault();
  if (!event.repeat) step(dir);
});
