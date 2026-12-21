import { demoCopy } from '../data/copy'
import type { Store } from '../state/store'
import { get } from '../utils/dom'
import { timing } from '../config/animation'

export class Automation {
  private timer?: number

  private readonly flow = get('#flow')
  private readonly row = get('#row')
  private readonly notice = get('#notice')
  private readonly button = get<HTMLButtonElement>('#simulate')
  constructor(private readonly state: Store) {}
  init() {
    this.button.onclick = () => {
      const n = ++this.state.demo
      const duration = this.state.reduced ? timing.reducedDemoMs : timing.demoMs
      this.button.disabled = true
      this.flow.className = 'first'
      this.row.textContent = demoCopy.writing
      this.notice.textContent = demoCopy.waiting
      this.timer = window.setTimeout(() => {
        this.flow.className = 'second'
        this.row.textContent = demoCopy.row(n)
        this.notice.textContent = demoCopy.preparing
        this.timer = window.setTimeout(() => {
          this.flow.className = 'done'
          this.notice.textContent = demoCopy.notice(n)
          this.button.disabled = false
          this.button.textContent = demoCopy.again
        }, duration)
      }, duration)
    }
  }
  destroy() {
    clearTimeout(this.timer)
    this.button.onclick = null
    this.button.disabled = false
  }
}
