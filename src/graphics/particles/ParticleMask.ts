import { particles as cfg } from './ParticleConfig'

const ns = 'http://www.w3.org/2000/svg'
function add<K extends keyof SVGElementTagNameMap>(
  node: SVGElement,
  tag: K,
  attrs: Record<string, string>,
) {
  const el = document.createElementNS(ns, tag)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  node.appendChild(el)
  return el
}

// Black over white with source-over compositing gives the same product of
// alpha values as intersecting the original stack of full-size CSS masks.
export class ParticleMask {
  private readonly host: HTMLElement
  private readonly defs: SVGDefsElement
  private readonly inner: SVGStopElement
  private readonly discs: { circle: SVGCircleElement; transform: SVGTransform; alpha: number }[]
  private readonly matrix: DOMMatrix
  private previous = 0
  private used = 0
  private edge = -1
  constructor(svg: SVGSVGElement, capacity: number) {
    // Firefox applies a mask on the outer SVG in unscaled viewBox units.
    // The heading wraps the SVG exactly and uses the same CSS box as the pointer.
    this.host = svg.parentElement!
    const defs = (this.defs = add(svg, 'defs', {}))
    const falloff = add(defs, 'radialGradient', { id: 'dust-falloff' })
    this.inner = add(falloff, 'stop', { 'stop-color': 'black', offset: '50%' })
    add(falloff, 'stop', { 'stop-color': 'black', offset: '100%', 'stop-opacity': '0' })
    const mask = add(defs, 'mask', {
      id: 'dust-field',
      maskUnits: 'objectBoundingBox',
      maskContentUnits: 'objectBoundingBox',
      x: '0',
      y: '0',
      width: '1',
      height: '1',
    })
    add(mask, 'rect', { width: '1', height: '1', fill: 'white' })
    this.matrix = svg.createSVGMatrix()
    this.discs = Array.from({ length: capacity }, () => {
      const circle = add(mask, 'circle', { r: '1', fill: 'url(#dust-falloff)', opacity: '0' })
      const transform = circle.transform.baseVal.initialize(svg.createSVGTransform())
      return { circle, transform, alpha: 0 }
    })
  }
  begin() {
    this.used = 0
    if (this.edge !== cfg.maskWidth) {
      this.edge = cfg.maskWidth
      this.inner.setAttribute('offset', String(1 - this.edge))
    }
  }
  push(x: number, y: number, r: number, alpha: number, w: number, h: number) {
    const disc = this.discs[this.used++]
    // setMatrix copies all six components. Avoid parsing a new transform
    // attribute for each sample in the pointer trail on every frame.
    const m = this.matrix
    m.a = r / w
    m.d = r / h
    m.e = x / w
    m.f = y / h
    disc.transform.setMatrix(m)
    const opacity = Math.round(alpha * 1000)
    if (opacity !== disc.alpha) {
      disc.alpha = opacity
      disc.circle.setAttribute('opacity', String(opacity / 1000))
    }
  }
  end() {
    for (let j = this.used; j < this.previous; j++) {
      this.discs[j].alpha = 0
      this.discs[j].circle.setAttribute('opacity', '0')
    }
    this.previous = this.used
    // The last particles can still be settling behind a fully white mask.
    // HeroParticleText.reset removes it together with the final draw.
    if (this.used && !this.host.style.maskImage) this.host.style.maskImage = 'url("#dust-field")'
  }
  reset() {
    this.host.style.removeProperty('mask-image')
  }
  destroy() {
    this.reset()
    this.defs.remove()
  }
}
