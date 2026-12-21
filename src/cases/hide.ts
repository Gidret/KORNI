import { get, make } from '../utils/dom'
import { buttons, highlight } from './shared'
const forum = get<HTMLImageElement>('#forum')
buttons('.views button', (i) => {
  forum.src = '../../work/hide/' + (i ? 'editor' : 'feed') + '.webp'
  forum.alt = i ? 'Редактор тестовой темы' : 'Общая лента с тестовыми темами'
})
const form = get<HTMLFormElement>('#editor')
const subject = get<HTMLInputElement>('#subject')
const section = get<HTMLSelectElement>('#section')
const when = get<HTMLSelectElement>('#schedule')
const fast = get<HTMLButtonElement>('#fast')
const service = get('#service')
const feed = get('#feed')
const publish = get<HTMLButtonElement>('#publish')
let saved = false,
  late = false,
  timer = 0
function render() {
  const immediate = when.value === '09:00'
  const live = saved && (immediate || late)
  const status = !saved ? 'Черновик' : live ? 'published' : 'scheduled'
  get('#status-line').textContent = status
  get('#status-head').textContent = !saved
    ? 'Пока только в редакторе'
    : live
      ? 'Тема доступна всем'
      : 'Тема сохранена в MySQL'
  get('#status-detail').textContent = !saved
    ? 'При публикации сервис проверит раздел и время.'
    : live
      ? immediate
        ? 'Время уже наступило, сервис сразу открыл тему.'
        : 'Планировщик нашёл запись с истёкшим сроком и изменил статус. Теперь тема попадает в общую выборку.'
      : 'До ' + when.value + ' тема видна автору. Планировщик проверяет, какие записи пора открыть.'
  get('#owner').textContent = !saved
    ? 'Новая тема ещё не сохранена.'
    : live
      ? 'Тема опубликована в ' + when.value + '.'
      : 'Тема есть в «Моих темах». Выход запланирован на ' + when.value + '.'
  get('time').textContent = late ? when.value : '09:00'
  feed.replaceChildren(
    ...(live
      ? [make('small', section.value), make('h3', subject.value.trim())]
      : [make('p', 'Здесь пока нет новой темы.')]),
  )
  fast.disabled = !saved || immediate
  fast.textContent = late ? 'Вернуть время назад' : 'Перемотать время'
  publish.disabled = saved
  publish.textContent = saved ? (live ? 'Опубликовано' : 'Запланировано') : 'Опубликовать'
  highlight(!saved ? 0 : live ? 5 : 3)
}
const mode = buttons('.modes button', (i) => {
  form.hidden = !!i
  service.hidden = !i
  render()
})
form.oninput = () => {
  subject.setCustomValidity('')
  clearTimeout(timer)
  saved = late = false
  render()
}
form.onsubmit = (e) => {
  e.preventDefault()
  if (!subject.value.trim()) {
    subject.setCustomValidity('Напишите заголовок')
    subject.reportValidity()
    return
  }
  saved = true
  render()
  highlight(1)
  timer = window.setTimeout(() => {
    highlight(2)
    timer = window.setTimeout(render, 350)
  }, 310)
}
fast.onclick = () => {
  clearTimeout(timer)
  late = !late
  render()
  if (late) {
    highlight(4)
    timer = window.setTimeout(() => highlight(5), 440)
  }
}
get('#again').onclick = () => {
  clearTimeout(timer)
  form.reset()
  subject.setCustomValidity('')
  saved = late = false
  mode(0)
  subject.focus()
}
render()
