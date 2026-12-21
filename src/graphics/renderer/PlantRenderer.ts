import { workLight } from '../effects/WorkLight'
import { projects } from '../../data/projects'
import { HeroParticleText } from '../particles/HeroParticleText'
import { visual, levels } from '../../config/visual'
import type { Store } from '../../state/store'
import { QualityController } from './Quality'
import { Energy } from '../effects/Energy'
import { timing } from '../../config/animation'
import { rendering } from '../../config/rendering'
import { portraitQuery } from '../../config/site'
import { smooth } from '../../utils/math'
import { get, make } from '../../utils/dom'
import { Camera } from '../camera/Camera'
import { buildTree, type Branch } from '../geometry/RootSystem'
import { buildMesh, type Mesh, stride } from '../geometry/MeshBuilder'
import { createGlow } from '../effects/Glow'
import { createWebGLRenderer } from './WebGLRenderer'
import { createCanvasRenderer } from './CanvasRenderer'

export class PlantRenderer {
  readonly hero: HeroParticleText
  private readonly surface = get<HTMLCanvasElement>('#glass')
  private readonly light = get<HTMLCanvasElement>('#light')
  private readonly glowContext = this.light.getContext('2d')
  private readonly portrait = matchMedia(portraitQuery)
  private readonly spare = make('canvas', undefined, 'fallback')
  private gpu?: ReturnType<typeof createWebGLRenderer>
  private fallback?: ReturnType<typeof createCanvasRenderer>
  private glow?: ReturnType<typeof createGlow>
  private camera?: Camera
  private branches: Branch[] = []
  private mesh?: Mesh
  private mobile = false
  readonly quality = new QualityController()
  private level = levels.high
  private energy?: Energy
  private detail = 0
  calls = 0
  get vertices() {
    return (this.mesh?.vertices.length ?? 0) / stride
  }
  private readonly workForks = new Map<string, Branch>()
  private outgoing = ''
  private lightWork(id: string, opening: boolean) {
    const fork = this.workForks.get(id)
    if (!this.camera || !fork || !this.glowContext) return
    const work = projects.find((p) => p.id === id)
    if (work) workLight(this.glowContext, this.camera, fork, work, opening)
  }
  openWork(id: string) {
    this.outgoing = id
    if (id) this.lightWork(id, true)
    this.refresh()
  }
  refresh() {
    this.dirty = true
    this.invalidate()
  }
  rebuild() {
    this.detail = 0
    this.resize()
    this.invalidate()
  }
  private lastChoice = 0
  private previous = 0
  private changed = 0
  private lastTime = -Infinity
  private lastMotion = -Infinity
  private intensity = -1
  private dirty = true
  particleRate = 1
  constructor(
    private readonly count: number,
    signal: AbortSignal,
    private readonly invalidate: () => void,
  ) {
    this.hero = new HeroParticleText(signal)
    this.spare.setAttribute('aria-hidden', 'true')
    this.surface.addEventListener(
      'webglcontextlost',
      (e) => {
        e.preventDefault()
        this.gpu = undefined
        this.useCanvas()
      },
      { signal },
    )
    this.surface.addEventListener('webglcontextrestored', () => this.initGPU(), { signal })
    this.initGPU()
  }
  private initGPU() {
    try {
      const options: WebGLContextAttributes = {
        antialias: rendering.antialias,
        alpha: true,
        premultipliedAlpha: true,
      }
      const gl = this.surface.getContext('webgl2', options) ?? this.surface.getContext('webgl', options)
      if (!gl) {
        this.useCanvas()
        return
      }
      this.gpu = createWebGLRenderer(gl)
      this.hero.attach(gl)
      this.upload()
      this.spare.remove()
      this.fallback = undefined
      this.surface.hidden = false
      this.dirty = true
      this.invalidate()
    } catch (error) {
      this.useCanvas(error)
    }
  }
  private upload() {
    if (!this.gpu || !this.branches.length) return
    this.mesh ??= buildMesh(this.branches, this.detail)
    this.gpu.upload(this.mesh)
  }
  private useCanvas(error?: unknown) {
    this.hero.detach()
    if (error) console.warn('Используется Canvas 2D', error)
    this.gpu?.destroy()
    this.gpu = undefined
    // После получения WebGL тот же canvas уже не выдаст 2D-контекст.
    this.surface.hidden = true
    if (!this.spare.isConnected) this.surface.after(this.spare)
    const context = this.spare.getContext('2d')
    if (context && this.camera) this.fallback = createCanvasRenderer(context, this.camera, this.branches)
    this.dirty = true
    this.invalidate()
  }
  resize() {
    this.hero.resize(this.quality.level)
    this.level = levels[this.quality.level]
    const detail = this.level.detail * visual.geometry.detail
    const d = Math.min(devicePixelRatio || 1, this.level.dpr) * this.level.resolution
    const w = Math.max(1, Math.floor(innerWidth * d)),
      h = Math.max(1, Math.floor(innerHeight * d))
    const mobile = this.portrait.matches
    if (
      w === this.camera?.width &&
      h === this.camera.height &&
      this.mobile === mobile &&
      this.detail === detail
    )
      return
    const aspect = innerWidth / Math.max(1, innerHeight)
    const rebuild = this.camera?.aspect !== aspect || this.mobile !== mobile || !this.detail
    const remesh = rebuild || this.detail !== detail
    this.detail = detail
    this.camera = new Camera(w, h, aspect)
    this.mobile = mobile
    for (const canvas of [this.surface, this.spare, this.light]) {
      canvas.width = w
      canvas.height = h
    }
    if (rebuild) {
      this.branches = buildTree(aspect, mobile, this.count, visual.geometry.detail)
      this.workForks.clear()
      for (const b of this.branches) if (b.project) this.workForks.set(b.project, b)
      this.energy = new Energy(this.branches)
    }
    if (remesh) this.mesh = undefined
    if (this.glowContext) this.glow = createGlow(this.glowContext, this.camera, this.branches)
    if (!this.gpu) this.useCanvas()
    else if (remesh) {
      try {
        this.upload()
      } catch (error) {
        this.useCanvas(error)
      }
    }
    this.dirty = true
  }
  draw(
    phase: number,
    intensity: number,
    t: number,
    x: number,
    y: number,
    state: Store,
    dt: number,
    px: number,
    py: number,
    strength: number,
    progress: number,
  ) {
    const choice = state.leaf
    if (t && this.gpu) this.quality.sample(dt)
    if (this.level !== levels[this.quality.level]) this.resize()
    if (state.active === 'preparation') intensity *= 1 + state.progress * 0.0018
    if (state.active === 'faq') intensity *= 0.84
    if (!import.meta.env.DEV || this.particleRate > 0 || progress >= 0.38 || state.reduced)
      this.hero.update(progress, t, import.meta.env.DEV ? dt * this.particleRate : dt, state.reduced)
    const c = this.camera
    if (!c) return
    if (intensity !== this.intensity) {
      this.intensity = intensity
      this.surface.style.opacity =
        this.spare.style.opacity =
        this.light.style.opacity =
          String(intensity)
    }
    // Wheel deltas may arrive every second refresh. Keep rendering during
    // those gaps and while the spring and cursor are settling.
    if (phase !== c.phase || x !== c.x || y !== c.y || (this.gpu && this.hero.pending))
      this.lastMotion = t
    if (
      !this.dirty &&
      t - this.lastMotion > 0.32 &&
      phase === c.phase &&
      choice === this.lastChoice &&
      t >= this.lastTime &&
      t - this.lastTime < timing.idleFrame
    )
      return
    this.lastTime = t
    this.dirty = false
    c.update(phase, t, x, y, dt)
    c.touchX = px
    c.touchY = py
    c.touch = strength * visual.physics.cursor
    c.transfer = this.hero.transfer
    c.fiberLimit = this.level.fibers
    c.glowScale = this.level.glow
    this.energy?.update(c, state)
    this.glow?.()
    if (!state.reduced && (c.flash > 0 || this.outgoing))
      this.lightWork(state.active, this.outgoing === state.active)
    if (choice !== this.lastChoice) {
      this.changed = t
      this.previous = this.lastChoice
      this.lastChoice = choice
    }
    const opening = t ? smooth((t - this.changed) / visual.animation.leafOpening) : 1
    if (this.gpu && this.mesh) this.calls = this.gpu.draw(c, this.mesh, choice, this.previous, opening)
    else this.fallback?.(choice, this.previous, opening)
    if (this.gpu && this.hero.draw()) {
      this.calls++
      this.gpu.bind()
    }
  }
  destroy() {
    this.hero.detach()
    this.gpu?.destroy()
    this.gpu = undefined
    this.energy = undefined
    this.mesh = undefined
    this.branches = []
    this.glow = undefined
    this.fallback = undefined
    this.spare.remove()
    this.surface.hidden = false
  }
}
