import { stages } from '../data/stages'
import type { Store } from '../state/store'
import { get, make } from '../utils/dom'

export class Process {
  private readonly track = get('#steps')
  private readonly me = get('#me')
  private readonly you = get('#you')
  private readonly buttons = stages.map(({ name }, i) => {
    const button = make('button'),
      dot = make('span', undefined, 'dot')
    dot.setAttribute('aria-hidden', 'true')
    button.append(dot, name)
    button.onclick = () => this.select(i)
    return { button, dot }
  })
  private readonly observer = new ResizeObserver(() => this.resize())
  constructor(private readonly state: Store) {}
  init() {
    this.track.replaceChildren(...this.buttons.map((b) => b.button))
    this.observer.observe(this.track)
    this.buttons.forEach(({ button }) => this.observer.observe(button))
    this.select(this.state.step)
  }
  private select(i: number) {
    this.state.step = i
    this.buttons.forEach(({ button }, j) => button.setAttribute('aria-pressed', String(i === j)))
    this.me.textContent = stages[i].me
    this.you.textContent = stages[i].you
    this.resize()
  }
  resize() {
    // Подписи имеют разную ширину. Доля индекса здесь дала бы неверную длину.
    const center = (index: number) => {
      const r = this.buttons[index].dot.getBoundingClientRect()
      return r.left + r.width / 2
    }
    const start = center(0),
      span = center(this.buttons.length - 1) - start
    const portion = span > 0 ? (center(this.state.step) - start) / span : 0
    this.track.style.setProperty('--portion', String(portion))
  }
  destroy() {
    this.observer.disconnect()
    this.track.replaceChildren()
  }
}
