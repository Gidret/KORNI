import { navigationCopy } from '../data/copy'
import { timing } from '../config/animation'
import type { SceneConfig } from '../config/scenes'
import type { Store } from '../state/store'
import { get } from '../utils/dom'
import { clamp, num } from '../utils/math'
import { projectCard } from '../components/ProjectCard'
import { pose, timeline } from './timeline'

export interface Lifecycle {
  init?(): void
  enter?(): void
  leave?(): void
  resize?(): void
  destroy?(): void
  update?(progress: number): void
}
export class SceneManager {
  private readonly nodes: HTMLElement[]
  private readonly intro = get('.intro')
  private readonly shade = get('.shade')
  private readonly status = get('#status')
  private readonly counter = get('#map span')
  private readonly forward = get('#forward span')
  private readonly nav = Array.from(document.querySelectorAll<HTMLElement>('nav [data-go]'))
  private readonly projectGroup: SceneConfig[]
  private readonly hero: number
  private previous = -1
  private active = -1
  private readonly priming: HTMLElement[] = []
  phase = 0
  intensity = 1
  constructor(
    private readonly list: SceneConfig[],
    private readonly store: Store,
    private readonly hooks: Record<string, Lifecycle>,
  ) {
    this.nodes = list.map((s) =>
      s.project
        ? projectCard(s.project)
        : get<HTMLElement>('section[data-scene="' + CSS.escape(s.id) + '"]'),
    )
    this.hero = list.findIndex((s) => s.id === 'hero')
    this.projectGroup = list.filter((s) => s.project)
    get('main').replaceChildren(...this.nodes)
    get('#map span:last-child').textContent = num(list.length)
    this.nodes.forEach((node, i) => {
      node.inert = true
      node.setAttribute('aria-label', list[i].label)
      hooks[list[i].id]?.init?.()
    })
  }
  update(p: number) {
    if (this.priming.length) {
      for (const node of this.priming) {
        node.style.opacity = '0'
        node.style.visibility = 'hidden'
      }
      this.priming.length = 0
    }
    if (p === this.previous) return
    const { current, phase, intensity } = timeline(this.list, p)
    this.phase = phase
    this.intensity = intensity
    const h = Math.max(0, p - this.hero)
    this.intro.style.opacity = String(Math.max(0, 1 - h / timing.hero.introEnd))
    const inert = h >= timing.hero.introEnd
    if (this.intro.inert !== inert) this.intro.inert = inert
    this.shade.style.opacity = String(
      timing.hero.shade + (1 - timing.hero.shade) * clamp(h * timing.hero.shadeSpeed),
    )
    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i]
      if (this.previous >= 0 && Math.abs(i - p) > 1 && Math.abs(i - this.previous) > 1) continue
      const { alpha, offset, progress } = pose(this.list, i, p)
      const visibility = alpha ? 'visible' : 'hidden'
      if (node.style.visibility !== visibility) node.style.visibility = visibility
      node.style.opacity = String(alpha)
      node.style.transform = 'translateY(' + offset + '%)'
      if (current !== this.active) node.classList.toggle('active', i === current)
      const inactive = i !== current || alpha < timing.transition.minInteractiveOpacity
      if (node.inert !== inactive) node.inert = inactive
      // Compile the costly gradient and shadow pipelines on the first paint.
      // Exact zero skips rasterization until scroll (up to 90 ms on Intel).
      // These inert layers are below one output step and hidden next frame.
      if (
        this.previous < 0 &&
        p === 0 &&
        !this.store.reduced &&
        !alpha &&
        (this.list[i].project || ['automation', 'preparation'].includes(this.list[i].id))
      ) {
        this.priming.push(node)
        node.style.transform = 'translateY(0%)'
        node.style.visibility = 'visible'
        node.style.opacity = '0.000005'
      }
      this.hooks[this.list[i].id]?.update?.(progress)
    }
    if (current !== this.active) {
      const scene = this.list[current]
      if (this.active >= 0) this.hooks[this.store.active]?.leave?.()
      this.store.active = scene.id
      this.active = current
      this.hooks[scene.id]?.enter?.()
      for (const b of this.nav) {
        if (b.dataset.go === (scene.nav ?? scene.id)) b.setAttribute('aria-current', 'true')
        else b.removeAttribute('aria-current')
      }
      this.status.textContent =
        scene.id === 'hero'
          ? navigationCopy.hero
          : scene.project
            ? navigationCopy.projects(
                num(this.projectGroup.indexOf(scene) + 1),
                num(this.projectGroup.length),
              )
            : scene.label
      this.counter.textContent = num(current + 1)
    }
    const action =
      p >= this.list.length - 1 - timing.tolerance ? navigationCopy.top : navigationCopy.more
    if (this.forward.textContent !== action) this.forward.textContent = action
    this.previous = p
  }
  resize() {
    for (const hook of Object.values(this.hooks)) hook.resize?.()
  }
  destroy() {
    this.hooks[this.store.active]?.leave?.()
    for (const hook of Object.values(this.hooks)) hook.destroy?.()
  }
}
