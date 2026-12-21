import { briefURL, copyMessage } from '../utils/message'
export { briefURL } from '../utils/message'
import { readDraft, saveDraft } from '../state/draft'
import { briefCopy } from '../data/copy'
import type { Draft, Store } from '../state/store'
import { telegram } from '../config/site'
import { get, template } from '../utils/dom'
import type { Modal } from './Modal'
import { serviceOptions, type Services } from './Services'

export function compose(draft: Draft, name?: string, materials: string[] = []) {
  const { body, deadline, budget } = draft
  if (!body.trim()) return ''
  return [
    briefCopy.greeting,
    name ? briefCopy.service(name) : briefCopy.question,
    body.trim(),
    name && materials.length ? briefCopy.materials(materials) : '',
    deadline.trim() && briefCopy.deadline + deadline.trim(),
    budget.trim() && briefCopy.budget + budget.trim(),
  ]
    .filter(Boolean)
    .join('\n')
}
export function openBrief(modal: Modal, state: Store, services: Services, selected = state.chosen) {
  const form = template('brief-template')
  const select = get<HTMLSelectElement>('#kind', form),
    body = get<HTMLTextAreaElement>('textarea', form)
  const [deadline, budget] = form.querySelectorAll<HTMLInputElement>('#extra input')
  const feedback = get('#feedback', form),
    link = get<HTMLAnchorElement>('#tg', form)
  const hint = get('#hint', form),
    materials = get('#materials', form)
  feedback.textContent = feedback.textContent!.replace('{account}', '@' + telegram)
  select.append(...serviceOptions())
  select.value = selected ? state.service.id : '-1'
  Object.assign(state.draft, readDraft())
  body.value = state.draft.body
  deadline.value = state.draft.deadline
  budget.value = state.draft.budget
  function message() {
    return compose(
      state.draft,
      select.value === '-1' ? undefined : state.service.name,
      state.materials(),
    )
  }
  function refresh() {
    const service = select.value === '-1' ? undefined : state.service
    hint.textContent = service?.needs ?? briefCopy.hint
    body.placeholder = service?.example ?? briefCopy.example
    materials.textContent = service && state.checked.size ? briefCopy.materials(state.materials()) : ''
    link.href = briefURL(message())
  }
  select.onchange = () => {
    if (select.value === '-1') state.chosen = false
    else services.select(select.value)
    feedback.textContent = ''
    refresh()
  }
  for (const field of [body, deadline, budget])
    field.oninput = () => {
      state.draft.body = body.value
      state.draft.deadline = deadline.value
      state.draft.budget = budget.value
      saveDraft(state.draft)
      feedback.textContent = ''
      body.removeAttribute('aria-invalid')
      link.href = briefURL(message())
    }
  function validate() {
    const text = message()
    if (!text) {
      feedback.textContent = briefCopy.required
      body.setAttribute('aria-invalid', 'true')
      body.focus()
    }
    return text
  }
  link.onclick = (e) => {
    const text = validate()
    if (!text) e.preventDefault()
    else link.href = briefURL(text)
  }
  get('#copy', form).onclick = () => {
    const text = validate()
    if (text) void copyMessage(text, feedback)
  }
  refresh()
  modal.open('brief', form)
}
