import '../core/pageTransition'
import { get } from '../utils/dom'
import { readDraft, saveDraft } from '../state/draft'
import { briefURL, copyMessage } from '../utils/message'
import { briefCopy } from '../data/copy'
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function buttons(selector: string, select: (index: number) => void) {
  const group = Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
  function choose(index: number) {
    group.forEach((button, j) => button.setAttribute('aria-pressed', String(index === j)))
    select(index)
  }
  group.forEach((button, index) => (button.onclick = () => choose(index)))
  return choose
}
const steps = document.querySelectorAll<HTMLElement>('.step')
export const highlight = buttons('.nodes button', (i) =>
  steps.forEach((step, j) => (step.hidden = i !== j)),
)
const shots = document.querySelectorAll<HTMLElement>('.shots a')
buttons('.shots button', (i) => shots.forEach((shot, j) => (shot.hidden = i !== j)))
const back = get<HTMLAnchorElement>('#back')
const home = new URL('../../', location.href)
const ref = document.referrer && new URL(document.referrer)
if (
  !history.state?.fromWorks &&
  history.length > 1 &&
  ref &&
  ref.origin === home.origin &&
  [home.pathname, home.pathname + 'index.html'].includes(ref.pathname)
)
  history.replaceState({ ...history.state, fromWorks: true }, '')
back.onclick = (e) => {
  if (e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
  e.preventDefault()

  if (history.state?.fromWorks) history.back()
  else location.replace(back.href)
}
// Keep section jumps out of history so one Back returns to the work.
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
  a.addEventListener('click', (e) => {
    if (e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    e.preventDefault()
    const target = get(a.hash)
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' })
  })
}
const dialog = get<HTMLDialogElement>('#brief')
const body = get<HTMLTextAreaElement>('textarea', dialog)
const deadline = get<HTMLInputElement>('[name=deadline]', dialog)
const budget = get<HTMLInputElement>('[name=budget]', dialog)
const tg = get<HTMLAnchorElement>('#tg')
const status = get('[role=status]', dialog)
const draft = readDraft()
const name = get('h1').textContent
function message() {
  return body.value.trim()
    ? [
        briefCopy.greeting,
        'Хочу обсудить проект по примеру «' + name + '».',
        body.value.trim(),
        deadline.value.trim() && briefCopy.deadline + deadline.value.trim(),
        budget.value.trim() && briefCopy.budget + budget.value.trim(),
      ]
        .filter(Boolean)
        .join('\n')
    : ''
}
function refresh() {
  status.textContent = ''
  tg.href = briefURL(message())
}
dialog.addEventListener('input', () => {
  Object.assign(draft, { body: body.value, deadline: deadline.value, budget: budget.value })
  saveDraft(draft)
  refresh()
})
get('#discuss').onclick = () => {
  Object.assign(draft, readDraft())
  body.value = draft.body || body.placeholder
  deadline.value = draft.deadline
  budget.value = draft.budget
  refresh()
  dialog.showModal()
}
function validate() {
  if (message()) return true
  status.textContent = briefCopy.required
  body.focus()
  return false
}
tg.onclick = (e) => {
  if (!validate()) e.preventDefault()
}
get('#copy').onclick = () => {
  if (validate()) void copyMessage(message(), status)
}
