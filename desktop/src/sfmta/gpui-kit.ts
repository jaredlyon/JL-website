export interface Context { notify(): void }
type Hover = (hovered: boolean, cx: Context) => void;
type Child = Element | string;
type Property = 'left' | 'opacity';
interface Transition { duration: number; easing?: string }
interface Loop { from: number; to: number; period: number; easing?: string }

let reducedMotion = false;
export function setReducedMotion(value: boolean): void { reducedMotion = value; }

export function opacityKeyframes(from: number, to: number): Array<{ offset: number; opacity: number }> {
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  const offsets = [0, 1];
  if (from !== to) {
    for (const boundary of [0, 1]) {
      const offset = (boundary - from) / (to - from);
      if (offset > 0 && offset < 1) offsets.push(offset);
    }
  }
  return offsets.sort((a, b) => a - b).map(offset => ({
    offset, opacity: clamp(from + (to - from) * offset),
  }));
}

export class Element {
  readonly styles: Record<string, string> = {};
  readonly loops = new Map<Property, Loop>();
  readonly transitions = new Map<Property, Transition>();
  readonly content: Child[] = [];
  key: string | null = null;
  hover?: Hover;
  click?: () => void;
  constructor(readonly tag: 'div' | 'img', readonly src?: string) {}
  private style(name: string, value: string): this { this.styles[name] = value; return this; }
  absolute(): this { return this.style('position', 'absolute'); }
  relative(): this { return this.style('position', 'relative'); }
  left(n: number): this { return this.style('left', `${n}px`); }
  top(n: number): this { return this.style('top', `${n}px`); }
  w(n: number): this { return this.style('width', `${n}px`); }
  h(n: number): this { return this.style('height', `${n}px`); }
  w_full(): this { return this.style('width', '100%'); }
  size_full(): this { return this.w_full().style('height', '100%'); }
  bg(color: string): this { return this.style('background', color); }
  opacity(n: number): this { return this.style('opacity', String(n)); }
  loop(prop: Property, options: Loop): this { this.loops.set(prop, options); return this; }
  transition(prop: Property, options: Transition): this { this.transitions.set(prop, options); return this; }
  id(key: string): this { this.key = key; return this; }
  child(child: Child): this { this.content.push(child); return this; }
  children(children: Child[]): this { this.content.push(...children); return this; }
  flex(): this { return this.style('display', 'flex'); }
  flex_row(): this { return this.style('flex-direction', 'row'); }
  flex_col(): this { return this.style('flex-direction', 'column'); }
  justify_center(): this { return this.style('justify-content', 'center'); }
  justify_between(): this { return this.style('justify-content', 'space-between'); }
  items_center(): this { return this.style('align-items', 'center'); }
  px(n: number): this { return this.style('padding-left', `${n}px`).style('padding-right', `${n}px`); }
  py(n: number): this { return this.style('padding-top', `${n}px`).style('padding-bottom', `${n}px`); }
  rounded(n: number): this { return this.style('border-radius', `${n}px`); }
  text_color(color: string): this { return this.style('color', color); }
  text_size(n: number): this { return this.style('font-size', `${n}px`); }
  whitespace_nowrap(): this { return this.style('white-space', 'nowrap'); }
  overflow_hidden(): this { return this.style('overflow', 'hidden'); }
  cursor_pointer(): this { return this.style('cursor', 'pointer'); }
  on_hover(fn: Hover): this { this.hover = fn; return this; }
  on_click(fn: () => void): this { this.click = fn; return this; }
}

export const div = (): Element => new Element('div');
export const image = (path: string): Element => new Element('img', path.replace(/^mods\/herdr-sfmta\/art\//, '/sfmta/art/'));

interface Mounted {
  node: HTMLElement | Text;
  spec: Child;
  children: Mounted[];
  styles: Record<string, string>;
  animationKey: string;
}
interface Renderer {
  children: Mounted[];
  rules: Map<string, string>;
  stylesheet: HTMLStyleElement;
  notify(): void;
}
const renderers = new WeakMap<HTMLElement, Renderer>();
let nextAnimationId = 0;
function animationName(renderer: Renderer, prop: Property, options: Loop): string {
  const key = JSON.stringify([prop, options.from, options.to, options.easing ?? 'linear']);
  const known = renderer.rules.get(key);
  if (known) return known;
  const name = `sfmta-loop-${nextAnimationId++}`;
  // Linear opacity must clamp along the swing, not just at the two endpoints.
  const frames = prop === 'opacity' && (!options.easing || options.easing === 'linear')
    ? opacityKeyframes(options.from, options.to).map(f => `${f.offset * 100}%{opacity:${f.opacity}}`).join('')
    : `from{${prop}:${options.from}${prop === 'left' ? 'px' : ''}}to{${prop}:${options.to}${prop === 'left' ? 'px' : ''}}`;
  renderer.stylesheet.sheet?.insertRule(`@keyframes ${name}{${frames}}`);
  renderer.rules.set(key, name);
  return name;
}

function patch(mounted: Mounted, spec: Element, renderer: Renderer): void {
  const node = mounted.node as HTMLElement;
  const styles: Record<string, string> = { ...spec.styles };
  styles.transition = [...spec.transitions].map(([prop, t]) => `${prop} ${reducedMotion ? 0 : t.duration}ms ${t.easing ?? 'linear'}`).join(', ');
  const animationKey = JSON.stringify([reducedMotion, [...spec.loops]]);
  if (animationKey !== mounted.animationKey) {
    const animations: string[] = [];
    const delays: string[] = [];
    for (const [prop, loop] of spec.loops) {
      if (reducedMotion) {
        styles[prop] = `${prop === 'opacity' ? Math.max(0, Math.min(1, loop.from)) : loop.from}${prop === 'left' ? 'px' : ''}`;
      } else {
        animations.push(`${animationName(renderer, prop, loop)} ${loop.period / 2}ms ${loop.easing ?? 'linear'} infinite alternate both`);
        delays.push(`${-(performance.now() % loop.period)}ms`);
      }
    }
    styles.animation = animations.join(', ');
    styles['animation-delay'] = delays.join(', ');
    mounted.animationKey = animationKey;
  } else {
    styles.animation = mounted.styles.animation ?? '';
    styles['animation-delay'] = mounted.styles['animation-delay'] ?? '';
    if (reducedMotion) for (const [prop, loop] of spec.loops) {
      styles[prop] = `${prop === 'opacity' ? Math.max(0, Math.min(1, loop.from)) : loop.from}${prop === 'left' ? 'px' : ''}`;
    }
  }
  for (const name of Object.keys(mounted.styles)) if (!(name in styles)) node.style.removeProperty(name);
  for (const [name, value] of Object.entries(styles)) {
    if (mounted.styles[name] !== value) node.style.setProperty(name, value);
  }
  mounted.styles = styles;
  if (spec.key !== null) node.dataset.sfmtaId = spec.key;
  else delete node.dataset.sfmtaId;
  if (spec.src && node.getAttribute('src') !== spec.src) node.setAttribute('src', spec.src);
  node.onpointerenter = spec.hover ? event => {
    if (event.pointerType !== 'touch') spec.hover?.(true, renderer);
  } : null;
  node.onpointerleave = spec.hover ? event => {
    if (event.pointerType !== 'touch') spec.hover?.(false, renderer);
  } : null;
  node.onclick = spec.click ? event => { event.stopPropagation(); spec.click?.(); } : null;
  if (spec.click) {
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    node.setAttribute('aria-label', label(spec));
    node.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); spec.click?.(); }
    };
    node.onfocus = () => spec.hover?.(true, renderer);
    node.onblur = () => spec.hover?.(false, renderer);
  } else {
    node.removeAttribute('tabindex');
    node.removeAttribute('role');
    node.removeAttribute('aria-label');
    node.onkeydown = null;
    node.onfocus = null;
    node.onblur = null;
  }
  mounted.children = reconcile(node, mounted.children, spec.content, renderer);
  mounted.spec = spec;
}

function label(spec: Element): string {
  if (spec.key === 'coconut') return 'Coconut: show the next agent needing attention';
  const text = spec.content.map(child => typeof child === 'string' ? child : label(child)).filter(Boolean).join(' ');
  return text || (spec.click ? 'Show agent details' : '');
}

function reconcile(parent: HTMLElement, previous: Mounted[], specs: Child[], renderer: Renderer): Mounted[] {
  const keyed = new Map<string, Mounted>();
  const unkeyed: Mounted[] = [];
  for (const mounted of previous) {
    const key = typeof mounted.spec === 'string' ? null : mounted.spec.key;
    if (key !== null) keyed.set(key, mounted);
    else unkeyed.push(mounted);
  }
  let position = 0;
  const used = new Set<Mounted>();
  const next = specs.map(spec => {
    const key = typeof spec === 'string' ? null : spec.key;
    let mounted = key === null ? unkeyed[position++] : keyed.get(key);
    const compatible = mounted && (typeof spec === 'string'
      ? mounted.node.nodeType === 3
      : mounted.node.nodeName.toLowerCase() === spec.tag);
    if (!compatible) {
      const node = typeof spec === 'string' ? document.createTextNode(spec) : document.createElement(spec.tag);
      if (node instanceof HTMLImageElement) { node.alt = ''; node.draggable = false; }
      mounted = { node, spec, children: [], styles: {}, animationKey: '' };
    }
    const current = mounted!;
    used.add(current);
    if (typeof spec === 'string') {
      if (current.node.nodeValue !== spec) current.node.nodeValue = spec;
      current.spec = spec;
    } else patch(current, spec, renderer);
    return current;
  });
  for (const old of previous) if (!used.has(old)) old.node.remove();
  const movable = parent as HTMLElement & { moveBefore?: (node: Node, reference: Node | null) => void };
  // Older browsers lack state-preserving moves; absolute scene layers can use paint order instead.
  const paintOrder = !movable.moveBefore && next.every(mounted =>
    typeof mounted.spec !== 'string' && mounted.spec.styles.position === 'absolute');
  let cursor: ChildNode | null = parent.firstChild;
  next.forEach((mounted, index) => {
    if (mounted.node instanceof HTMLElement) mounted.node.style.zIndex = paintOrder ? String(index) : '';
    if (paintOrder) {
      if (mounted.node.parentNode !== parent) parent.append(mounted.node);
    } else {
      if (mounted.node !== cursor) {
        if (movable.moveBefore && mounted.node.parentNode === parent && parent.isConnected) movable.moveBefore(mounted.node, cursor);
        else parent.insertBefore(mounted.node, cursor);
      }
      cursor = mounted.node.nextSibling;
    }
  });
  return next;
}

export function render(container: HTMLElement, children: Element[]): void {
  let renderer = renderers.get(container);
  if (!renderer) {
    const stylesheet = document.createElement('style');
    document.head.append(stylesheet);
    renderer = { children: [], rules: new Map(), stylesheet,
      notify: () => container.dispatchEvent(new Event('sfmta:notify')) };
    renderers.set(container, renderer);
  }
  renderer.children = reconcile(container, renderer.children, children, renderer);
  if (!children.length) {
    renderer.stylesheet.remove();
    renderers.delete(container);
  }
}
