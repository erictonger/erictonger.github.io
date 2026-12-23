function setRefractionMap(nav: HTMLElement, lens: HTMLElement) {
  if (!CSS.supports('backdrop-filter','url("#nav-refraction")')) return;
  const canvas = document.createElement('canvas');
  const width = canvas.width = 120;
  const height = canvas.height = 50;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const picture = ctx.createImageData(width,height);
  const radius = height / 2;
  // Keep the middle neutral; bend the backdrop inward along the curved rim.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const nx = x + .5 - Math.max(radius,Math.min(width - radius,x + .5));
      const ny = y + .5 - radius;
      const distance = Math.hypot(nx,ny);
      const edge = Math.max(0,Math.min(1, (distance - radius + 6) / 6));
      const bend = edge * edge * (3 - 2 * edge) * 120 / (distance || 1);
      const p = (y * width + x) * 4;
      picture.data[p] = 128 - nx * bend;
      picture.data[p + 1] = 128 - ny * bend;
      picture.data[p + 3] = 255;
    }
  }
  ctx.putImageData(picture,0,0);
  nav.querySelector('#nav-refraction-map')?.setAttribute('href',canvas.toDataURL());
  lens.setAttribute('data-refract','');
}

export function setupNavLens(nav: HTMLElement, compact: MediaQueryList, reduced: MediaQueryList) {
  const lens = nav.querySelector<HTMLElement>('.nav-lens')!;
  const items = [...nav.querySelectorAll<HTMLAnchorElement>('a[data-id]')];
  const itemFor = (element: EventTarget | null) => element instanceof Element
    ? items.find(link => (link.closest('.nav-dropdown') ?? link).contains(element))
    : undefined;
  let hovered: HTMLAnchorElement | undefined;
  let seam: [HTMLAnchorElement,HTMLAnchorElement] | undefined;
  let animation: Animation | undefined;
  let destination = '';
  const prepareRefraction = () => {
    if (!compact.matches && !lens.hasAttribute('data-refract')) setRefractionMap(nav,lens);
  };

  function sync(instant = false) {
    const keyboard = nav.querySelector(':focus-visible');
    const target = hovered ?? itemFor(keyboard) ?? nav.querySelector<HTMLAnchorElement>('[data-open] a[data-id]')
      ?? items.find(link => link.hasAttribute('aria-current'));
    const between = compact.matches ? undefined : seam;
    const to = (between?.[0] ?? target)?.getBoundingClientRect();
    if (!to?.width) {
      animation?.cancel();
      lens.removeAttribute('data-visible');
      lens.removeAttribute('data-travelling');
      destination = '';
      return;
    }
    const bounds = nav.getBoundingClientRect();
    const scale = nav.closest('.site-header[data-viewport-zoom]') ? 1 / (window.visualViewport?.scale ?? 1) : 1;
    const left = bounds.left + nav.clientLeft * scale;
    const top = bounds.top + (nav.clientTop - nav.scrollTop) * scale;
    const padX = compact.matches ? 1 : 3, padY = compact.matches ? 0 : 3;
    const neighbor = between?.[1].getBoundingClientRect();
    const center = neighbor ? (to.right + neighbor.left) / 2 : to.x + to.width / 2;
    const width = neighbor ? (to.width + neighbor.width) / 2 : to.width;
    const end = { x: (center - width / 2 - left) / scale - padX, y: (to.y - top) / scale - padY, w: width / scale + 2*padX, h: to.height / scale + 2*padY };
    const next = JSON.stringify(end);
    if (destination === next && !instant) return;

    const from = lens.getBoundingClientRect();
    const start = { x: (from.x - left) / scale, y: (from.y - top) / scale, w: from.width / scale, h: from.height / scale };
    const visible = lens.hasAttribute('data-visible');
    const frame = (progress: number, stretch = 0, lift = 0) => {
      const mix = (a: number, b: number) => a + (b - a) * progress;
      const w = mix(start.w, end.w), h = mix(start.h, end.h);
      const extraX = compact.matches ? 0 : stretch;
      const extraY = compact.matches ? stretch : lift;
      return {
        left: mix(start.x, end.x) - extraX / 2 + 'px',
        top: mix(start.y, end.y) - extraY / 2 + 'px',
        width: w + extraX + 'px',
        height: h + extraY + 'px',
      };
    };
    animation?.cancel();
    Object.assign(lens.style, frame(1));
    prepareRefraction();
    lens.setAttribute('data-visible','');
    destination = next;
    if (instant || !visible || reduced.matches) {
      lens.removeAttribute('data-travelling');
      return;
    }

    const travel = compact.matches ? end.y - start.y : end.x - start.x;
    const stretch = Math.min(compact.matches ? 12 : 29, Math.abs(travel) * 0.34);
    lens.setAttribute('data-travelling','');
    const motion = animation = lens.animate([
      { ...frame(0), offset: 0, easing: 'cubic-bezier(.3,.15,.5,1)' },
      { ...frame(.59, stretch, -3), offset: .34, easing: 'ease-out' },
      { ...frame(1.035, -stretch * .16, 2), offset: .68, easing: 'ease-in-out' },
      { ...frame(.995, stretch * .08), offset: .85, easing: 'ease-out' },
      { ...frame(1), offset: 1 },
    ], { duration: 460 });
    void motion.finished.then(() => {
      if (animation === motion) lens.removeAttribute('data-travelling');
    }, () => {});
  }

  const trackPointer = (event: PointerEvent) => {
    if (compact.matches || event.pointerType !== 'mouse') return;
    const row = nav.getBoundingClientRect();
    seam = undefined;
    if (event.clientY >= row.top && event.clientY <= row.bottom) {
      // Let the pointer hold the lens between neighboring links, even when it is
      // over their padding. The original link hit areas are left intact.
      for (let i = 1; i < items.length; i++) {
        const first = items[i - 1].getBoundingClientRect();
        const second = items[i].getBoundingClientRect();
        const boundary = (first.right + second.left) / 2;
        if (Math.abs(event.clientX - boundary) <= 13) {
          seam = [items[i - 1],items[i]];
          break;
        }
      }
    }
    hovered = itemFor(event.target);
    sync();
  };
  nav.addEventListener('pointerover',trackPointer);
  nav.addEventListener('pointermove',trackPointer);
  const clearPointer = () => { hovered = undefined; seam = undefined; };
  nav.addEventListener('pointerleave', () => { clearPointer(); sync(); });
  nav.addEventListener('focusin', () => sync());
  nav.addEventListener('focusout', () => queueMicrotask(() => sync()));
  compact.addEventListener('change', () => { clearPointer(); sync(true); });
  reduced.addEventListener('change', () => sync(true));
  new ResizeObserver(() => sync()).observe(nav);
  return () => sync();
}
