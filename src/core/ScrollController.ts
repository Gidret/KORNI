import { timing } from '../config/animation'
import type { SceneConfig } from '../config/scenes'
import type { Store } from '../state/store'
import { get } from '../utils/dom'
import { keyDirection, normalize } from './timeline'

export class ScrollController {
  private range = 0
  private lastY = window.scrollY
  private settleTimer?: number
  private readonly fine = matchMedia('(pointer:fine)')
  private readonly end: number
  private readonly contact: number
  private readonly hero: number
  private readonly snaps = get('#snaps')
  constructor(
    private readonly list: SceneConfig[],
    private readonly store: Store,
    signal: AbortSignal,
    private readonly invalidate: () => void,
  ) {
    this.end = list.length - 1
    this.contact = list.findIndex((s) => s.id === 'contact')
    this.hero = list.findIndex((s) => s.id === 'hero')
    this.snaps.replaceChildren(...list.map(() => document.createElement('div')))
    this.resize()
    // Колесо и touch двигают документ нативно. Направление определяем после прокрутки, включая инерцию.
    window.addEventListener('scroll', this.scroll, { passive: true, signal })
    window.addEventListener(
      'keydown',
      (e) => {
        if (store.modal) return
        const direction = keyDirection(e)
        if (direction) {
          e.preventDefault()
          this.step(direction)
        }
      },
      { signal },
    )
    get('#forward').addEventListener('click', () => this.step(1, true), { signal })
  }
  resize() {
    this.range = Math.max(0, this.snaps.offsetHeight - innerHeight)
    this.invalidate()
  }
  get position() {
    return normalize(scrollY, this.range) * this.end
  }
  restore(position: number) {
    clearTimeout(this.settleTimer)
    this.resize()
    this.lastY = Math.round((this.range * position) / this.end)
    scrollTo({ top: this.lastY, behavior: 'instant' })
  }
  go = (id: string) => {
    const target = this.list.findIndex((s) => (id === 'projects' ? s.nav === 'projects' : s.id === id))
    if (target < 0) return
    clearTimeout(this.settleTimer)
    scrollTo({
      top: (this.range * target) / Math.max(1, this.end),
      behavior: this.store.reduced ? 'instant' : 'smooth',
    })
    this.invalidate()
  }
  private step(dir: number, wrap = false) {
    const p = this.position
    let i = this.list.findIndex((s) => s.id === this.store.active) + dir
    if (this.hero >= 0 && p >= this.hero && p < this.hero + timing.hero.advanceAt)
      i = this.hero + (dir > 0 ? 1 : 0)
    if (p > this.contact - 1 && p < this.contact - timing.tolerance)
      i = this.contact + (dir > 0 ? 0 : -1)
    if (wrap && i > this.end) i = 0
    this.go(this.list[Math.max(0, Math.min(this.end, i))].id)
  }
  private scroll = () => {
    clearTimeout(this.settleTimer)
    if (this.lastY === scrollY) return
    const dir = Math.sign(scrollY - this.lastY)
    this.lastY = scrollY
    this.invalidate()
    if (!this.fine.matches || this.store.reduced || this.store.modal) return
    this.settleTimer = window.setTimeout(() => {
      const p = this.position,
        delta = Math.abs(p - Math.round(p))
      if (this.store.modal || this.store.reduced || delta <= timing.tolerance) return
      if (this.hero >= 0 && p >= this.hero && p < this.hero + timing.heroSnap) return
      if (p > this.contact - 1 && p < this.contact) {
        if (dir > 0 && p > this.contact - timing.finalSnap) this.go('contact')
        return
      }
      const index =
        delta < timing.settleThreshold ? Math.round(p) : dir > 0 ? Math.ceil(p) : Math.floor(p)
      this.go(this.list[index].id)
    }, timing.settleMs)
  }
  destroy() {
    clearTimeout(this.settleTimer)
  }
}
