import { caseCopy, navigationCopy } from '../data/copy'
import { keyDirection } from '../core/timeline'
import type { SceneConfig } from '../config/scenes'
import { telegram, telegramURL } from '../config/site'
import { services } from '../data/services'
import { projects as experiments, type Project } from '../data/experiments'
import type { Store } from '../state/store'
import { get, make, externalURL } from '../utils/dom'
import { openBrief } from './BriefForm'
import type { Modal } from './Modal'
import type { Services } from './Services'

function projectDetails(project: Project, modal: Modal, order: (id: string) => void) {
  const study = project.caseStudy
  const body: HTMLElement[] = [make('div', study.kind, 'tag'), make('h2', project.title)]
  for (const [title, value] of [
    [caseCopy.task, study.task],
    [caseCopy.solution, study.solution],
    [caseCopy.usage, study.usage],
  ]) {
    body.push(make('b', title), make('p', value))
  }
  if (project.technologies.length)
    body.push(make('b', caseCopy.technologies), make('p', project.technologies.join(', ')))
  for (const src of project.gallery) {
    const image = make('img')
    image.alt = project.title
    image.loading = 'lazy'
    image.src = externalURL(src)
    image.onerror = () => image.remove()
    body.push(image)
  }
  for (const entry of project.links) {
    const a = make('a', entry.title, 'direct')
    a.href = externalURL(entry.url)
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    body.push(a)
  }
  const button = make('button', caseCopy.order, 'primary')
  button.onclick = () => order(study.service)
  modal.open('case', ...body, button)
}

export function bindNavigation(
  state: Store,
  scenes: SceneConfig[],
  selector: Services,
  modal: Modal,
  go: (id: string) => void,
  signal: AbortSignal,
) {
  const menu = get('#menu'),
    nav = get('nav')
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-telegram]')) {
    a.href = telegramURL
    if (a.classList.contains('direct')) a.textContent = '@' + telegram
  }
  const logo = get<HTMLImageElement>('.brand img')
  const showText = () => logo.parentElement?.replaceChildren('KORNI')
  if (logo.complete && !logo.naturalWidth) showText()
  else logo.addEventListener('error', showText, { signal, once: true })
  const toggle = (open: boolean) => {
    state.menu = open
    nav.classList.toggle('open', open)
    menu.setAttribute('aria-expanded', String(open))
  }
  function order(id: string) {
    selector.select(id)
    openBrief(modal, state, selector)
  }
  function navigate(id: string) {
    toggle(false)
    modal.close()
    go(id)
  }
  menu.addEventListener('click', () => toggle(!state.menu), { signal })
  document.addEventListener(
    'keydown',
    (e) => {
      if (state.menu && (e.key === 'Escape' || keyDirection(e))) {
        toggle(false)
        menu.focus({ preventScroll: true })
      }
    },
    { signal },
  )
  get('#map').addEventListener(
    'click',
    () => {
      toggle(false)
      modal.options(
        'map',
        navigationCopy.map,
        scenes.map((s) => s.label),
        (i) => navigate(scenes[i].id),
        scenes.findIndex((s) => s.id === state.active),
      )
    },
    { signal },
  )
  get('#matcher').addEventListener(
    'click',
    () => {
      toggle(false)
      const unknown = make('button', navigationCopy.unsure, 'link')
      unknown.onclick = () => openBrief(modal, state, selector, false)
      modal.options(
        'matcher',
        navigationCopy.matcher,
        services.map((s) => s.goal),
        (i) => {
          selector.select(services[i].id)
          navigate('services')
        },
        undefined,
        unknown,
      )
    },
    { signal },
  )
  document.addEventListener(
    'click',
    (e) => {
      if (!(e.target instanceof Element)) return
      const button = e.target.closest<HTMLButtonElement>('button')
      if (!button || button === menu || button.closest('dialog')) return
      const data = button.dataset
      if (data.go) {
        navigate(data.go)
        return
      }
      toggle(false)
      if (data.order) order(data.order)
      if (data.case) {
        const project = experiments.find((s) => s.id === data.case)
        if (project) projectDetails(project, modal, order)
      }
      if (button.id === 'pick' || button.hasAttribute('data-brief')) {
        openBrief(
          modal,
          state,
          selector,
          state.active === 'services' || state.active === 'preparation' || state.chosen,
        )
      }
    },
    { signal },
  )
}
