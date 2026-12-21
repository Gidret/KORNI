import { get, make } from '../utils/dom'
import { highlight, reduced } from './shared'
// Fictional fixtures. Dates belong to the demonstration, independent of the visitor's clock.
const calendarDay = '2027-03-01'
const a = [
  {
    name: 'Интерфейс за выходные',
    direction: 'Фронтенд',
    prize: 'Стажировка',
    date: '14.03.2027',
    free: true,
  },
  { name: 'Атлас данных', direction: 'Данные', date: '07.03.2027', free: true },
  { name: 'Архив форм', direction: 'Дизайн', date: '27.02.2027', free: true },
]
const b = [
  { title: 'Город в деталях', track: 'Дизайн', prize: 'Денежный приз', march: 23, fee: 0 },
  { title: 'Лаборатория анимации', track: 'Фронтенд', march: 29, fee: 500 },
]
const records = [
  ...a.map((x) => ({
    title: x.name,
    track: x.direction,
    raw: x.date,
    day: x.date.split('.').reverse().join('-'),
    prize: x.prize,
    free: x.free,
    source: 'Афиша А',
  })),
  ...b.map((x) => ({
    title: x.title,
    track: x.track,
    raw: x.march + ' марта 2027',
    day: '2027-03-' + x.march,
    prize: x.prize,
    free: x.fee === 0,
    source: 'Афиша Б',
  })),
]
type Contest = (typeof records)[number]
const catalog = records.filter((x) => x.day >= calendarDay).sort((x, y) => x.day.localeCompare(y.day))
function date(item: Contest) {
  return item.day.split('-').reverse().join('.')
}
const stages = document.querySelectorAll('#stages span')
const collect = get<HTMLButtonElement>('#collect')
const result = get('#result')
const stream = get('#stream')
function show(step: number) {
  stages.forEach((s, i) => s.classList.toggle('active', i === step))
  stream.replaceChildren(
    ...(step === 3 ? catalog : records).map((x) => {
      const row = make('div')
      row.classList.toggle('expired', step === 2 && x.day < calendarDay)
      row.classList.toggle('enter', step === 3)
      row.append(make('span', x.source), make('b', x.title), make('time', step ? date(x) : x.raw))
      return row
    }),
  )
  result.textContent = [
    'Записи двух площадок до обработки.',
    'У каждой записи теперь одинаковый формат даты.',
    'У одной записи регистрация уже закрыта.',
    'В каталог попали ' + catalog.length + ' события. Ближайший срок идёт первым.',
  ][step]
}
let run = 0
collect.onclick = () => {
  clearTimeout(run)
  function advance(i: number) {
    show(i)
    highlight(i)
    if (i < 3) run = window.setTimeout(() => advance(i + 1), reduced.matches ? 220 : 850)
    else collect.textContent = 'Повторить сбор'
  }
  advance(0)
}
show(0)

const track = get<HTMLSelectElement>('#track'),
  source = get<HTMLSelectElement>('#source'),
  prizes = get<HTMLInputElement>('#prizes'),
  due = get<HTMLSelectElement>('#due'),
  free = get<HTMLInputElement>('#free')
const favorites = get('#favorites')
const selected = new Set<string>()
const storageKey = 'kornev:demo:contests:1'
try {
  const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
  if (Array.isArray(saved)) {
    for (const event of catalog) if (saved.includes(event.title)) selected.add(event.title)
  }
} catch {
  // The demo still works in memory if browser storage is unavailable.
}
const dialog = get<HTMLDialogElement>('#contest'),
  save = get('#save')
let only = false,
  current = catalog[0]
function saveText() {
  const has = selected.has(current.title)
  save.textContent = has ? 'Убрать из избранного' : 'В избранное'
  save.setAttribute('aria-pressed', String(has))
}
function details(x: Contest) {
  current = x
  highlight(3)
  get('h2', dialog).textContent = x.title
  get('p', dialog).textContent =
    x.track +
    ' · ' +
    (x.free ? 'Бесплатно' : 'Платно') +
    (x.prize ? ' · ' + x.prize : '') +
    '. Регистрация до ' +
    date(x) +
    ' включительно.'
  saveText()
  dialog.showModal()
}
function render() {
  favorites.setAttribute('aria-pressed', String(only))
  favorites.textContent = 'Избранное (' + selected.size + ')'
  const rows = catalog.filter(
    (x) =>
      (!only || selected.has(x.title)) &&
      (!track.value || track.value === x.track) &&
      (!source.value || source.value === x.source) &&
      (!prizes.checked || !!x.prize) &&
      (!due.value || x.day <= due.value) &&
      (!free.checked || x.free),
  )
  get('#total').textContent = 'Найдено событий — ' + rows.length
  get('#empty').hidden = rows.length > 0
  get('#empty p').textContent =
    only && !selected.size
      ? 'Откройте карточку и добавьте событие в избранное.'
      : 'Снимите одно из условий поиска или сбросьте фильтры.'
  get('#cards').replaceChildren(
    ...rows.map((x) => {
      const button = make('button')
      button.dataset.open = x.day
      button.append(
        make('small', x.source + (selected.has(x.title) ? ' · В избранном' : '')),
        make('b', x.title),
        make(
          'p',
          x.track + ' · ' + (x.free ? 'Бесплатно' : 'Платно') + (x.prize ? ' · ' + x.prize : ''),
        ),
        make('p', 'Регистрация до ' + date(x)),
        make('span', 'Открыть карточку  ↗'),
      )
      button.onclick = () => details(x)
      return button
    }),
  )
}
function filter() {
  clearTimeout(run)
  render()
  highlight(3)
}
for (const field of [track, source, due, free, prizes]) field.onchange = filter
favorites.onclick = () => {
  only = !only
  filter()
  highlight(4)
}
get('#clear').onclick = get('#empty button').onclick = () => {
  only = prizes.checked = free.checked = false
  track.value = source.value = due.value = ''
  filter()
  track.focus()
}
save.onclick = () => {
  if (selected.has(current.title)) selected.delete(current.title)
  else selected.add(current.title)
  try {
    localStorage.setItem(storageKey, JSON.stringify([...selected]))
  } catch {
    // Keep the current selection even if writing is denied.
  }
  saveText()
  highlight(4)
}
dialog.onclose = () => {
  render()
  const card = document.querySelector<HTMLElement>('[data-open="' + current.day + '"]')
  ;(card || favorites).focus({ preventScroll: true })
}
get('#calendar').onclick = () => {
  highlight(5)
  const day = current.day.replaceAll('-', '')
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const data = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KORNI//Demo//RU',
    'BEGIN:VEVENT',
    'UID:' + day + '-demo@kornev.invalid',
    'DTSTAMP:' + stamp,
    'DTSTART;VALUE=DATE:' + day,
    'SUMMARY:Тест — ' + current.title,
    'DESCRIPTION:Последний день регистрации',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Тестовое напоминание',
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
  const link = make('a')
  link.href = URL.createObjectURL(new Blob([data], { type: 'text/calendar;charset=utf-8' }))
  link.download = 'demo-' + day + '.ics'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
render()
