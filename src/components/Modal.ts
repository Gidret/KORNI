import { get, make } from '../utils/dom'
import type { Panel, Store } from '../state/store'

export class Modal {
  private readonly dialog = get<HTMLDialogElement>('#modal')
  private readonly closeButton = get('.close')
  private readonly panel = get('#panel')
  private opener: HTMLElement | null = null
  constructor(
    private readonly state: Store,
    signal: AbortSignal,
    private readonly sync: () => void,
  ) {
    this.closeButton.addEventListener('click', this.close, { signal })
    this.dialog.addEventListener(
      'close',
      () => {
        if (!this.dialog.open) this.finish()
      },
      { signal },
    )
    this.dialog.addEventListener(
      'click',
      (e) => {
        if (e.target !== this.dialog) return
        const r = this.dialog.getBoundingClientRect()
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
          this.close()
      },
      { signal },
    )
  }
  open(kind: Panel, ...nodes: Node[]) {
    this.panel.replaceChildren(...nodes)
    get('h2', this.panel).id = 'panel-title'
    this.state.modal = kind
    if (!this.dialog.open) {
      this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
      this.dialog.showModal()
      document.documentElement.classList.add('locked')
    }
    this.dialog.scrollTop = 0
    this.closeButton.focus({ preventScroll: true })
    this.sync()
  }
  options(
    kind: 'matcher' | 'map',
    title: string,
    items: string[],
    select: (i: number) => void,
    active?: number,
    extra?: HTMLElement,
  ) {
    const options = make('div', undefined, 'options')
    items.forEach((name, i) => {
      const b = make('button', name)
      if (i === active) b.setAttribute('aria-current', 'true')
      b.onclick = () => select(i)
      options.append(b)
    })
    this.open(kind, make('h2', title), options, ...(extra ? [extra] : []))
  }
  private finish() {
    if (!this.state.modal) return
    this.state.modal = null
    document.documentElement.classList.remove('locked')
    this.panel.replaceChildren()
    this.opener?.focus({ preventScroll: true })
    this.opener = null
    this.sync()
  }
  close = () => {
    if (this.dialog.open) this.dialog.close()
    this.finish()
  }
}
