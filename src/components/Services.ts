import { services } from '../data/services'
import { questions } from '../data/faq'
import type { Store } from '../state/store'
import { get, make } from '../utils/dom'

export function serviceOptions() {
  return services.map((s) => new Option(s.name, s.id))
}
export class Services {
  private readonly choices = get('#choices')
  private readonly prep = get<HTMLSelectElement>('#prepType')
  private readonly checklist = get('#checklist')
  private readonly faq = get('#faqs')
  private readonly description = get('#desc')
  private readonly output = get('#output')
  private readonly needs = get('#needs')
  private readonly num = get('#num')
  private readonly completion = get<SVGCircleElement>('#completion')
  private readonly buttons = services.map((s) => {
    const b = make('button', s.name)
    b.onclick = () => this.select(s.id)
    return b
  })
  private readonly answers = questions.map(() => make('p'))
  constructor(
    private readonly state: Store,
    private readonly invalidate: () => void,
  ) {}
  init() {
    this.choices.replaceChildren(...this.buttons)
    this.prep.replaceChildren(...serviceOptions())
    this.prep.onchange = () => this.select(this.prep.value)
    this.faq.replaceChildren(
      ...questions.map(({ question }, i) => {
        const details = make('details')
        details.name = 'faq'
        details.open = i === 0
        details.append(make('summary', question), this.answers[i])
        return details
      }),
    )
    this.select(this.state.service.id, false)
  }
  private updateCount() {
    this.num.textContent = this.state.checked.size + ' / ' + this.state.service.list.length
    this.completion.style.strokeDasharray = this.state.progress + ' 100'
  }
  select(id: string, manual = true) {
    const s = services.find((item) => item.id === id)
    if (!s) throw Error('Неизвестная услуга ' + id)
    if (manual) this.state.chosen = true
    this.state.service = s
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(services[i] === s)))
    this.description.textContent = s.description
    this.output.textContent = s.result
    this.needs.textContent = s.needs
    this.prep.value = id
    this.checklist.replaceChildren(
      ...s.list.map((text, i) => {
        const label = make('label'),
          box = make('input')
        box.type = 'checkbox'
        box.checked = this.state.checked.has(i)
        box.onchange = () => {
          this.state.chosen = true
          if (box.checked) this.state.checked.add(i)
          else this.state.checked.delete(i)
          this.updateCount()
        }
        label.append(box, make('span', text))
        return label
      }),
    )
    this.updateCount()
    questions.forEach(({ answer }, i) => {
      this.answers[i].textContent = typeof answer === 'string' ? answer : answer(s)
    })
    this.invalidate()
  }
  destroy() {
    this.prep.onchange = null
    this.choices.replaceChildren()
    this.checklist.replaceChildren()
    this.faq.replaceChildren()
  }
}
