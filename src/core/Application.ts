import { workNavigation } from './workNavigation'
import type { Panel } from '../dev/Panel'
import { sceneList } from '../config/scenes'
import { timing } from '../config/animation'
import { services } from '../data/services'
import { Store } from '../state/store'
import { AnimationLoop } from './AnimationLoop'
import { ScrollController } from './ScrollController'
import { SceneManager } from './SceneManager'
import { advance } from './timeline'
import { PlantRenderer } from '../graphics/renderer/PlantRenderer'
import { Services } from '../components/Services'
import { Automation } from '../components/Automation'
import { Process } from '../components/Process'
import { Modal } from '../components/Modal'
import { bindNavigation } from '../components/Navigation'

export class Application {
  private tools?: Panel
  private simTime = 0
  private lastClock = 0
  private readonly lifetime = new AbortController()
  private readonly motion = matchMedia('(prefers-reduced-motion: reduce)')
  private readonly state = new Store(this.motion.matches)
  private readonly list = sceneList()
  private readonly hero = this.list.findIndex((s) => s.id === 'hero')
  private readonly contact = this.list.findIndex((s) => s.id === 'contact')
  private readonly paused = () => document.hidden || this.state.modal !== null
  private readonly loop = new AnimationLoop(
    (time, dt) => this.frame(time, dt),
    this.paused,
    () => this.state.reduced,
  )
  private scroll!: ScrollController
  private manager!: SceneManager
  private plant!: PlantRenderer
  private modal!: Modal
  private hovering = false
  private strength = 0
  private x = 0
  private y = 0
  private targetX = 0
  private targetY = 0
  private position = 0
  private needsResize = true
  private sync = () => {
    this.loop.suspend()
    if (!this.paused()) this.loop.request()
  }
  init() {
    const { signal } = this.lifetime
    const { state, loop } = this
    try {
      this.scroll = new ScrollController(this.list, state, signal, loop.request)
      const selector = new Services(state, loop.request)
      this.manager = new SceneManager(this.list, state, {
        process: new Process(state),
        services: selector,
        automation: new Automation(state),
      })
      this.modal = new Modal(state, signal, this.sync)
      bindNavigation(state, this.list, selector, this.modal, this.scroll.go, signal)
      this.plant = new PlantRenderer(services.length, signal, loop.request)
      workNavigation(this.list, state, this.scroll, this.manager, signal, (id) =>
        this.plant.openWork(id),
      )
      if (import.meta.env.DEV)
        void import('../dev/Panel').then(({ Panel }) => {
          if (!signal.aborted) this.tools = new Panel(this.plant, this.list, this.scroll.go, signal)
        })
      const resize = () => {
        this.needsResize = true
        loop.request()
      }
      window.addEventListener('resize', resize, { signal })
      window.visualViewport?.addEventListener('resize', resize, { signal })
      document.fonts.addEventListener('loadingdone', resize, { signal })
      document.addEventListener('visibilitychange', this.sync, { signal })
      window.addEventListener(
        'pagehide',
        (e) => {
          if (e.persisted) loop.suspend()
          else this.destroy()
        },
        { signal },
      )
      window.addEventListener('pageshow', resize, { signal })
      this.motion.addEventListener(
        'change',
        () => {
          state.reduced = this.motion.matches
          if (state.reduced) this.x = this.y = 0
          this.sync()
        },
        { signal },
      )
      const track = (e: PointerEvent) => {
        if (!e.isPrimary || (e.target instanceof Element && e.target.closest('[data-tools],dialog')))
          return
        this.hovering = true
        this.targetX = (e.clientX / innerWidth) * 2 - 1
        this.targetY = (e.clientY / innerHeight) * 2 - 1
      }
      window.addEventListener('pointermove', track, { passive: true, signal })
      window.addEventListener('pointerdown', track, { passive: true, signal })
      document.addEventListener(
        'pointerleave',
        () => {
          this.hovering = false
          this.targetX = this.targetY = 0
        },
        { signal },
      )
      const release = () => {
        this.hovering = false
        this.targetX = this.targetY = 0
      }
      window.addEventListener('blur', release, { signal })
      window.addEventListener('pointercancel', release, { signal })
      window.addEventListener(
        'pointerup',
        (e) => {
          if (e.pointerType !== 'mouse') release()
        },
        { signal },
      )
      loop.request()
    } catch (error) {
      this.destroy()
      throw error
    }
  }
  private update(dt: number) {
    if (this.needsResize) {
      this.needsResize = false
      this.scroll.resize()
      this.manager.resize()
      this.plant.resize()
    }
    this.position = advance(this.scroll.position, this.position, dt, this.contact, this.state.reduced)
    // Экспоненциальное сглаживание с тем же откликом, что 0.075 за кадр при 60 Гц.
    const weight = 1 - (1 - timing.cursorAt60Hz) ** (dt * 60)
    if (!this.state.reduced) {
      this.x += (this.targetX - this.x) * weight
      this.y += (this.targetY - this.y) * weight
    }
    this.strength += ((this.hovering ? 1 : 0) - this.strength) * (1 - Math.exp(-dt * 12))
    this.manager.update(this.position)
  }
  private frame(time: number, dt: number) {
    if (import.meta.env.DEV && this.tools) {
      if (!this.lastClock) this.simTime = time
      if (!this.tools.paused) this.simTime += this.lastClock ? time - this.lastClock : 0
      else dt = 0
      this.lastClock = time
      time = this.state.reduced ? 0 : this.simTime
    }
    this.update(dt)
    this.plant.draw(
      this.manager.phase,
      this.manager.intensity,
      time,
      this.x,
      this.y,
      this.state,
      dt,
      this.targetX,
      this.targetY,
      this.state.reduced ? 0 : this.strength,
      this.position - this.hero,
    )
    if (import.meta.env.DEV) this.tools?.tick(this.position)
  }
  destroy() {
    if (this.lifetime.signal.aborted) return
    this.lifetime.abort()
    this.loop.destroy()
    this.modal?.close()
    this.scroll?.destroy()
    this.manager?.destroy()
    this.plant?.destroy()
  }
}
