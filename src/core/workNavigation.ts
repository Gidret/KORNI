import type { SceneConfig } from '../config/scenes'
import type { Store } from '../state/store'
import type { ScrollController } from './ScrollController'
import type { SceneManager } from './SceneManager'

export function workNavigation(
  list: SceneConfig[],
  state: Store,
  scroll: ScrollController,
  manager: SceneManager,
  signal: AbortSignal,
  illuminate: (id: string) => void,
) {
  const restore = () => {
    illuminate('')
    const saved = history.state?.work
    const hash = location.hash.match(/^#work-([a-z]+)$/)?.[1]
    const index = list.findIndex((s) => s.project && s.id === (hash ?? saved?.id))
    if (index < 0) return
    const offset = hash ? 0 : saved.offset
    history.replaceState(
      { ...history.state, work: hash ? { id: hash, offset: 0, preview: false } : saved },
      '',
      location.pathname + location.search,
    )
    scroll.restore(index + offset)
    manager.update(scroll.position)
    const selector = hash || !saved.preview ? '.primary' : '.art'
    document
      .querySelector<HTMLElement>('[data-scene="' + list[index].id + '"] ' + selector)
      ?.focus({ preventScroll: true })
  }
  history.scrollRestoration = 'manual'
  // The incoming snapshot precedes pageshow. Restore before the first paint,
  // and repeat only for documents revived from the back/forward cache.
  restore()
  window.addEventListener(
    'pageshow',
    (e) => {
      if (e.persisted) restore()
    },
    { signal },
  )
  window.addEventListener('hashchange', restore, { signal })
  const link = (e: Event) =>
    e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[data-work]') : null
  const energize = (e: Event) => {
    const a = link(e)
    if (
      !a ||
      (e instanceof MouseEvent && e.relatedTarget instanceof Node && a.contains(e.relatedTarget))
    )
      return
    state.pulse++
  }
  document.addEventListener('pointerover', energize, { signal })
  document.addEventListener('focusin', energize, { signal })
  document.addEventListener(
    'click',
    (e) => {
      const a = link(e)
      if (!a || e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.defaultPrevented)
        return
      const id = a.dataset.work
      const index = list.findIndex((s) => s.id === id)
      if (id && !state.reduced) illuminate(id)
      history.replaceState(
        {
          ...history.state,
          work: { id, offset: scroll.position - index, preview: a.classList.contains('art') },
        },
        '',
      )
    },
    { signal },
  )
}
