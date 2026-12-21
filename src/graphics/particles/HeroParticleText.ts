import { ParticleMask } from './ParticleMask'
import { get } from '../../utils/dom'
import { clamp, smooth } from '../../utils/math'
import { timing } from '../../config/animation'
import type { Quality } from '../../config/visual'
import { particleRenderer } from './ParticleRenderer'
import { describeSVG, sampleSVG, type Cloud } from './SVGSampler'
import { particles as cfg } from './ParticleConfig'
import { ParticleSimulation } from './ParticleSimulation'

export class HeroParticleText {
  private readonly svg = get<SVGSVGElement>('h1 svg')
  private readonly field = { x: 0, y: 0, lastX: 0, lastY: 0, vx: 0, vy: 0, radius: 1, power: 0 }
  private readonly trail = Array.from({ length: 10 }, () => ({ x: 0, y: 0, amount: 0, radius: 0 }))
  private renderer?: ReturnType<typeof particleRenderer>
  simulation?: ParticleSimulation
  cloud?: Cloud
  private maskLayer?: ParticleMask
  private worker?: Worker
  private cooling = 0
  private dt = 0
  private time = 0
  get diagnosticBuffer() {
    return this.initialized ? this.renderer?.state?.inspect?.() : undefined
  }
  private prepare() {
    if (!this.renderer || !this.width || !this.height || this.worker || this.cloud) return
    const shape = describeSVG(this.svg, this.width, this.height, this.tier)
    const ready = (cloud: Cloud) => {
      this.worker?.terminate()
      this.worker = undefined
      this.cloud = cloud
      if (this.renderer?.state) this.renderer.state.prepare(cloud)
      else this.simulation = new ParticleSimulation(cloud)
    }
    const fallback = () => ready(sampleSVG(shape, document.createElement('canvas')))
    if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined') return fallback()
    try {
      const worker = (this.worker = new Worker(new URL('./sampler.worker.ts', import.meta.url), {
        type: 'module',
      }))
      worker.onmessage = (e: MessageEvent<Cloud>) => {
        if (worker === this.worker) ready(e.data)
      }
      worker.onerror = (e) => {
        e.preventDefault()
        if (worker === this.worker) fallback()
      }
      worker.postMessage(shape)
    } catch {
      fallback()
    }
  }
  private discard() {
    this.worker?.terminate()
    this.worker = undefined
    this.cloud = undefined
    this.simulation = undefined
  }
  private left = 0
  private top = 0
  private width = 0
  private height = 0
  private scale = 1
  private tier: Quality = 'high'
  private pointer = false
  private seen = false
  private touch = false
  private touchUntil = 0
  private tapPending = false
  private stamp = 0
  private sx = 0
  private sy = 0
  private vx = 0
  private vy = 0
  private envelope = 0
  private initialized = false
  private wasVisible = true
  private lastPulse = -1
  transfer = 0
  private alpha = 0
  private shift = 0
  private readonly viewport = { width: 1, height: 1 }
  get originX() {
    return this.left
  }
  get originY() {
    return this.top + this.shift
  }
  private dirty = false
  get active() {
    return this.simulation?.size ?? 0
  }
  get pending() {
    return this.dirty || this.cooling > 0 || this.active > 0 || this.envelope > 0
  }
  get interaction() {
    return this.field
  }
  constructor(signal: AbortSignal) {
    const point = (e: PointerEvent) => {
      if (!this.wasVisible || !e.isPrimary || !cfg.enabled) return
      if (e.target instanceof Element && e.target.closest('dialog,[data-tools]')) return
      const dt = (e.timeStamp - this.stamp) * 0.001
      if (dt > 0.0001 && dt < 0.16) {
        const w = 1 - Math.exp(-dt * 31)
        this.vx += (Math.max(-2600, Math.min(2600, (e.clientX - this.sx) / dt)) - this.vx) * w
        this.vy += (Math.max(-2600, Math.min(2600, (e.clientY - this.sy) / dt)) - this.vy) * w
      } else if (dt >= 0.16) {
        this.vx = this.vy = 0
      }
      this.sx = e.clientX
      this.sy = e.clientY
      this.stamp = e.timeStamp
      this.pointer = true
      this.touch = e.pointerType === 'touch'
      if (this.touch) {
        this.tapPending = true
        this.touchUntil = performance.now() + 170
      }
    }
    const exit = () => {
      this.pointer = false
      this.tapPending = false
      this.touchUntil = 0
      this.seen = false
      this.vx = this.vy = 0
    }
    window.addEventListener('pointermove', point, { signal, passive: true })
    window.addEventListener('pointerdown', point, { signal, passive: true })
    window.addEventListener(
      'pointerup',
      (e) => {
        if (e.pointerType !== 'mouse') this.pointer = false
      },
      { signal, passive: true },
    )
    window.addEventListener('pointercancel', exit, { signal })
    document.addEventListener('pointerleave', exit, { signal })
    window.addEventListener('blur', exit, { signal })
    document.addEventListener('visibilitychange', exit, { signal })
  }
  attach(gl: WebGLRenderingContext) {
    try {
      this.renderer = particleRenderer(gl)
    } catch (e) {
      console.warn('Сохранена векторная надпись', e)
    }
  }
  resize(tier: Quality, force = false) {
    this.viewport.width = innerWidth
    this.viewport.height = innerHeight
    const target =
      cfg.mode === 'auto'
        ? matchMedia('(pointer:coarse)').matches && tier === 'high'
          ? 'medium'
          : tier
        : cfg.mode
    const r = this.svg.getBoundingClientRect()
    if (
      !force &&
      this.width === r.width &&
      this.height === r.height &&
      this.tier === target &&
      this.left === r.left &&
      Math.abs(this.top - (r.top - this.shift)) < 0.2
    )
      return
    const keepPointer = this.pointer
    this.reset()
    this.pointer = keepPointer
    this.left = r.left
    this.top =
      r.top - new DOMMatrixReadOnly(getComputedStyle(this.svg.closest('section')!).transform).m42
    this.width = r.width
    this.height = r.height
    this.tier = target
    this.scale = Math.max(0.21, Math.min(1.32, r.height / 213))
    this.discard()
  }
  reset() {
    this.renderer?.state?.reset()
    this.cooling = 0
    this.simulation?.reset()
    this.envelope = 0
    this.seen = false
    this.initialized = false
    this.transfer = 0
    this.pointer = false
    this.touchUntil = 0
    this.tapPending = false
    for (const t of this.trail) t.amount = 0
    this.maskLayer?.reset()
    this.dirty = true
  }
  private mask() {
    const f = this.field
    const mask = (this.maskLayer ??= new ParticleMask(this.svg, this.trail.length + 1))
    mask.begin()
    const limit = this.tier === 'low' ? 3 : this.trail.length
    for (let j = 0; j < limit; j++) {
      const t = this.trail[j]
      if (t.amount > 0.01) mask.push(t.x, t.y, t.radius, t.amount, this.width, this.height)
    }
    if (this.envelope > 0.002)
      mask.push(
        f.x,
        f.y,
        f.radius * (0.59 + 0.32 * this.envelope),
        smooth(this.envelope),
        this.width,
        this.height,
      )
    mask.end()
  }
  update(progress: number, time: number, dt: number, reduced: boolean) {
    const visible = progress >= 0 && progress < timing.hero.delay + timing.hero.fade
    if (visible) this.shift = (progress * this.viewport.height * timing.hero.travel) / 100
    if (!visible || !this.renderer || reduced || !cfg.enabled) {
      if (this.wasVisible || this.active) this.reset()
      this.wasVisible = false
      return
    }
    this.wasVisible = true
    if (!this.cloud) {
      this.prepare()
      return
    }
    const f = this.field,
      px = this.sx - this.left,
      py = this.sy - this.top - this.shift
    const speed = clamp(Math.hypot(this.vx, this.vy) / 1600)
    const radius = cfg.radius * this.scale * (1 + 0.17 * speed) * (this.touch ? 0.84 : 1)
    const input = this.pointer || this.tapPending || this.touchUntil > performance.now()
    this.tapPending = false
    const inside =
      input && px >= -radius && px <= this.width + radius && py >= -radius && py <= this.height + radius
    if (!inside && !this.cooling && !this.active && !this.envelope) {
      this.seen = false
      return
    }
    this.alpha = 1 - clamp((progress - timing.hero.delay) / timing.hero.fade)
    const power = inside ? 1 - smooth(progress / 0.23) : 0
    f.lastX = this.seen ? f.x : px
    f.lastY = this.seen ? f.y : py
    if (inside) {
      f.x = px
      f.y = py
    } else {
      f.lastX = f.x
      f.lastY = f.y
    }
    f.radius = radius
    f.power = power
    f.vx = this.vx
    f.vy = this.vy
    this.vx *= Math.exp(-dt * 13)
    this.vy *= Math.exp(-dt * 13)
    for (const t of this.trail) t.amount *= Math.exp((-dt * 11) / Math.max(0.1, cfg.trail))
    const dist = Math.hypot(f.lastX - f.x, f.lastY - f.y)
    if (this.seen && dist > radius * 0.14) {
      const n = Math.min(this.tier === 'low' ? 3 : this.trail.length, Math.ceil(dist / (radius * 0.38)))
      for (let j = 0; j < n; j++) {
        const trail = this.trail.pop()!
        trail.x = f.lastX + ((f.x - f.lastX) * j) / n
        trail.y = f.lastY + ((f.y - f.lastY) * j) / n
        trail.amount = this.envelope * (0.52 + (0.36 * j) / n)
        trail.radius = radius * 0.84
        this.trail.unshift(trail)
      }
    }
    this.seen = inside
    this.envelope += (power - this.envelope) * (1 - Math.exp(-dt * (power > this.envelope ? 22 : 9)))
    this.dt = dt
    this.time = time
    if (this.renderer.state) {
      this.cooling =
        power > 0 ? Math.max(0.88, (1.5 * cfg.mass * 12) / cfg.damping) : Math.max(0, this.cooling - dt)
    }
    this.simulation?.step(f, dt, time, this.scale)
    if (!this.cooling && !this.active && this.envelope < 0.005) {
      this.reset()
      return
    }
    this.dirty = true
    this.initialized = true
    this.mask()
    this.transfer *= Math.exp(-dt * 6)
    if (
      power > 0.45 &&
      time - this.lastPulse > 0.54 &&
      (speed > 0.15 || this.envelope < 0.86) &&
      (this.renderer.state ? this.nearInk(this.cloud) : this.active > 60)
    ) {
      this.transfer = 0.88
      this.lastPulse = time
    }
  }
  private nearInk(cloud: Cloud) {
    const { x, y, radius } = this.field
    let lo = 0,
      hi = cloud.count,
      n = 0
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cloud.x[mid] < x - radius) lo = mid + 1
      else hi = mid
    }
    for (let i = lo; i < cloud.count && cloud.x[i] < x + radius; i++) {
      if ((cloud.x[i] - x) ** 2 + (cloud.y[i] - y) ** 2 < radius * radius && ++n > 60) return true
    }
    return false
  }
  draw() {
    this.dirty = false
    if (
      !this.cloud ||
      !this.initialized ||
      !this.renderer ||
      (!this.renderer.state && !this.simulation?.visible)
    )
      return 0
    this.renderer.draw(
      this.cloud,
      this.viewport,
      this.simulation,
      this.left,
      this.top + this.shift,
      this.alpha,
      this.tier === 'low',
      this.field,
      this.dt,
      this.time,
      this.scale,
    )
    this.dt = 0
    return 1
  }
  detach() {
    this.reset()
    this.maskLayer?.destroy()
    this.maskLayer = undefined
    this.renderer?.destroy()
    this.renderer = undefined
    this.discard()
  }
}
