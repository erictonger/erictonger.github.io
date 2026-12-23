import type { ShaderMount } from '@paper-design/shaders';
import { homeTypeGroups } from '../data/home-typography';

type Palette = [red: number, green: number, blue: number, redShift: number, blueShift: number];
const palettes = {
  silver: [0.96, 0.98, 1, 0.04, 0.13],
  cobalt: [0.42, 0.62, 1, 0.07, 0.31],
  amber: [1, 0.72, 0.39, 0.18, 0.04],
  pearl: [0.96, 0.89, 1, 0.55, 0.69],
} satisfies Record<string, Palette>;
type Material = keyof typeof palettes;
const validMaterial = (value: string | null | undefined): value is Material =>
  typeof value === 'string' && Object.hasOwn(palettes,value);
const paletteUniforms = ([r,g,b,redShift,blueShift]: Palette) => ({
  u_colorTint:[r,g,b,1], u_shiftRed:redShift, u_shiftBlue:blueShift,
});

export function setupMaterialHeading(root: HTMLElement) {
  const wordmark = root.querySelector<HTMLElement>('.metal-wordmark')!;
  const letters = root.querySelector<HTMLElement>('.metal-letters')!;
  const baseline = root.querySelector<HTMLElement>('.metal-baseline')!;
  const reflection = root.querySelector<HTMLElement>('.metal-reflection')!;
  const heading = root.querySelector<HTMLElement>('#greeting')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forced = matchMedia('(forced-colors: active)');
  let shader: ShaderMount | undefined;
  let transitionFrame = 0;
  let material = root.dataset.material ?? homeTypeGroups.greeting.finish;
  let current: Palette = validMaterial(material) ? palettes[material] : palettes.silver;
  let maskObserver: ResizeObserver | undefined;

  const updatePalette = (next: Palette) => {
    current = next;
    shader?.setUniforms(paletteUniforms(next));
  };
  const animatePalette = (next: Palette) => {
    cancelAnimationFrame(transitionFrame);
    if (!shader || reduced.matches || forced.matches) {
      updatePalette(next);
      return;
    }
    const start = current;
    const startTime = performance.now();
    const draw = (now: number) => {
      const t = Math.min(1,(now - startTime) / 650);
      const eased = t * t * (3 - 2 * t);
      updatePalette(start.map((channel,index) => channel + (next[index] - channel) * eased) as Palette);
      if (t < 1) transitionFrame = requestAnimationFrame(draw);
    };
    transitionFrame = requestAnimationFrame(draw);
  };
  root.setAttribute('data-material-ready','');

  // Use the same font, tracking and measured baseline as the accessible HTML title.
  const mask = document.createElement('canvas');
  const ctx = mask.getContext('2d');
  function fitTitle() {
    wordmark.style.removeProperty('font-size');
    const width = wordmark.getBoundingClientRect().width;
    if (heading.clientWidth > 0 && width > heading.clientWidth) {
      const fontSize = Number.parseFloat(getComputedStyle(heading).fontSize);
      wordmark.style.fontSize = `${fontSize * heading.clientWidth / width * .99}px`;
    }
  }
  function drawMask() {
    if (!ctx || !('letterSpacing' in ctx)) return false;
    const box = reflection.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const type = getComputedStyle(letters);
    const ratio = Math.min(3,Math.max(2,devicePixelRatio));
    mask.width = Math.ceil(box.width * ratio);
    mask.height = Math.ceil(box.height * ratio);
    ctx.scale(mask.width / box.width,mask.height / box.height);
    ctx.font = `${type.fontWeight} ${type.fontSize} ${type.fontFamily}`;
    ctx.letterSpacing = type.letterSpacing;
    ctx.fillStyle = '#fff';
    ctx.fillText(letters.textContent,letters.getBoundingClientRect().left - box.left,
      baseline.getBoundingClientRect().top - box.top);
    reflection.style.maskImage = `url("${mask.toDataURL()}")`;
    return true;
  }

  function syncMotion() {
    const still = reduced.matches || forced.matches;
    if (still || !validMaterial(material)) {
      cancelAnimationFrame(transitionFrame);
      if (validMaterial(material)) updatePalette(palettes[material]);
    }
    shader?.setSpeed(still || !validMaterial(material) ? 0 : .19);
  }
  const settingsObserver = new MutationObserver(() => {
    const next = root.dataset.material;
    if (next && next !== material) {
      material = next;
      syncMotion();
      if (validMaterial(next)) animatePalette(palettes[next]);
    }
    fitTitle();
    if (shader) drawMask();
  });
  settingsObserver.observe(root,{attributes:true,attributeFilter:['data-material']});
  settingsObserver.observe(heading,{attributes:true,attributeFilter:['style']});
  const fitObserver = new ResizeObserver(() => {
    fitTitle();
    if (shader) drawMask();
  });
  fitObserver.observe(heading);
  reduced.addEventListener('change',syncMotion);
  forced.addEventListener('change',syncMotion);

  function unmount() {
    cancelAnimationFrame(transitionFrame);
    maskObserver?.disconnect();
    shader?.dispose();
    shader = undefined;
    root.removeAttribute('data-metal-shader');
    reflection.replaceChildren();
  }

  async function mount() {
    try {
      if (forced.matches || !CSS.supports('mask-image','url("")')) return;
      await document.fonts.ready;
      fitTitle();
      if (!drawMask()) return;
      const { ShaderMount, liquidMetalFragmentShader, LiquidMetalShapes, ShaderFitOptions } =
        await import('@paper-design/shaders');
      shader = new ShaderMount(reflection,liquidMetalFragmentShader,{
        ...paletteUniforms(current),
        u_colorBack:[0,0,0,0], u_shape:LiquidMetalShapes.none, u_isImage:false,
        u_repetition:1.85, u_contour:.35, u_distortion:.085, u_softness:.23, u_angle:56,
        u_fit:ShaderFitOptions.none, u_scale:1, u_rotation:0,
        u_originX:.5, u_originY:.5, u_offsetX:0, u_offsetY:0, u_worldWidth:0, u_worldHeight:0,
      }, {powerPreference:'low-power'}, 0, 840, 1.5, 270_000);
      shader.canvasElement.addEventListener('webglcontextlost',unmount,{once:true});
      root.setAttribute('data-metal-shader','');
      syncMotion();
      maskObserver = new ResizeObserver(() => drawMask());
      maskObserver.observe(wordmark);
    } catch {
      unmount();
    }
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    void mount();
  });
  observer.observe(wordmark);
}
