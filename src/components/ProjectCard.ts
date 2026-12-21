import { caseCopy } from '../data/copy'
import type { Project } from '../data/projects'
import { make } from '../utils/dom'

export function projectCard(project: Project) {
  const { preview, id, scene } = project
  const section = make('section', undefined, 'project' + (scene.flipped ? ' flipped' : ''))
  section.dataset.scene = id
  section.style.setProperty('--work-tone', project.branch.tone)
  const copy = make('div', undefined, 'copy')
  const cta = make('a', caseCopy.open, 'primary')
  const art = make('a', undefined, 'art')
  art.href = cta.href = './projects/' + id + '/'
  cta.dataset.work = art.dataset.work = id
  art.setAttribute('aria-label', caseCopy.open + ' ' + project.title)
  copy.append(
    make('div', project.category, 'tag'),
    make('h2', project.title),
    make('p', project.description),
    cta,
  )
  const frame = make('span', undefined, 'work-frame')
  const img = make('img')
  img.src = './work/' + id + '/' + preview
  img.alt = ''
  img.decoding = 'async'
  img.onerror = () => frame.replaceChildren(make('span', project.title))
  frame.style.setProperty('--transition-name','work-' + id)
  const detail = make('img', undefined, 'work-detail')
  detail.alt = ''
  detail.decoding = 'async'
  const loadDetail = () => {
    if (!detail.hasAttribute('src')) detail.src = './work/' + id + '/' + project.detail
  }
  detail.onload = () => detail.classList.add('ready')
  section.addEventListener('pointerenter', loadDetail, { once: true })
  section.addEventListener('focusin', loadDetail, { once: true })
  frame.append(img, detail)
  art.append(frame)
  section.append(copy, art)
  return section
}
