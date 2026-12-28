import { ringMotion } from './ring.ts';

const STEP_MS = 8000;

const SIDE_COUNT = 4;

const ZOOM_DURATION = 220;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export function wireCarousel(root: HTMLElement): void {
  const track = root.querySelector<HTMLElement>('[data-shots]');
  const list = track?.querySelector('ul');
  const zoom = root.querySelector<HTMLElement>('[data-zoom]');
  if (!track || !list || !zoom) return;
  let motions: readonly Animation[] = [];
  let focused = false;
  let zoomed = false;
  const update = (): void => {
    if (track.dataset.flowing === undefined) return;
    for (const motion of motions) {
      if (focused || zoomed) motion.pause();
      else motion.play();
    }
  };
  wireZoom(track, zoom, (open) => {
    zoomed = open;
    update();
  });
  const reduced = globalThis.matchMedia(REDUCED_MOTION);
  if (reduced.matches) return;
  arrangeRing(list);
  motions = turnRing(list);
  track.dataset.flowing = 'true';
  track.addEventListener('focus', () => {
    focused = track.matches(':focus-visible');
    update();
  });
  track.addEventListener('blur', () => {
    focused = false;
    update();
  });
  reduced.addEventListener('change', () => {
    for (const motion of motions) motion.cancel();
    delete track.dataset.flowing;
  });
}

function turnRing(list: HTMLElement): Animation[] {
  const count = list.children.length;
  const { keyframes, length } = ringMotion();
  list.style.setProperty(
    '--shot-ring',
    `calc((var(--shot-width) + 1.5rem) * ${String(count / length)})`,
  );
  return [...list.children].map((item, index) =>
    item.animate(keyframes, {
      duration: count * STEP_MS,
      iterations: Infinity,
      iterationStart: (count - index) / count,
    }),
  );
}

function arrangeRing(list: HTMLElement): void {
  const items = [...list.children].filter((item) => item instanceof HTMLElement);
  const count = items.length;
  items.forEach((item, index) => {
    item.hidden = index > SIDE_COUNT && index < count - SIDE_COUNT;
  });
  const startedAt = performance.now();
  const timer = setInterval(() => {
    const reached = (performance.now() - startedAt) / STEP_MS + SIDE_COUNT + 1;
    const waiting = items.filter((item) => item.hidden);
    for (const item of waiting) item.hidden = items.indexOf(item) > reached;
    if (waiting.length === 0) clearInterval(timer);
  }, STEP_MS / 2);
}

function wireZoom(track: HTMLElement, zoom: HTMLElement, onToggle: (open: boolean) => void): void {
  let shown: Element | null = null;
  let motion: Animation | undefined;
  const show = (picture: Element): void => {
    shown = picture;
    motion?.cancel();
    zoom.querySelector('picture')?.remove();
    zoom.prepend(picture.cloneNode(true));
    zoom.hidden = false;
    zoom.inert = false;
    motion = animateFrom(picture, zoom, 'normal');
    onToggle(true);
  };
  const hide = (): void => {
    const picture = shown;
    if (picture === null) return;
    shown = null;
    motion?.cancel();
    zoom.inert = true;
    motion = animateFrom(picture, zoom, 'reverse');
    motion.onfinish = () => {
      zoom.hidden = true;
    };
    onToggle(false);
  };
  document.addEventListener('click', ({ target }) => {
    const item = target instanceof Element && track.contains(target) ? target.closest('li') : null;
    const picture = item?.querySelector('picture') ?? null;
    if (picture === null || picture === shown) hide();
    else show(picture);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') hide();
  });
}

function animateFrom(
  picture: Element,
  zoom: HTMLElement,
  direction: 'normal' | 'reverse',
): Animation {
  const from = picture.getBoundingClientRect();
  const to = zoom.getBoundingClientRect();
  const scale = to.width === 0 ? 1 : from.width / to.width;
  const x = from.left - to.left;
  const y = from.top - to.top;
  const start = `translate(${String(x)}px, ${String(y)}px) scale(${String(scale)})`;
  const still = globalThis.matchMedia(REDUCED_MOTION).matches;
  return zoom.animate([{ transform: start }, { transform: 'none' }], {
    duration: still ? 0 : ZOOM_DURATION,
    easing: 'ease-out',
    direction,
  });
}
