import { get } from '../utils/dom'
import { buttons, highlight } from './shared'
const events = Array.from(document.querySelectorAll<HTMLButtonElement>('.agenda button'))
const descriptions = [
  'Орнамент на керамике, текстиле и других предметах культуры.',
  'Разговор о том, как искусство меняет восприятие городского пространства.',
  'Практическое занятие по работе с глиной.',
]
const eventDialog = get<HTMLDialogElement>('#event')
const room = get<HTMLImageElement>('.rooms img')
const spaces = ['gallery-wide', 'lecture-room', 'workshop', 'installation']
const switchRoom = buttons('.spaces button', (i) => {
  room.src = '../../work/kod/' + spaces[i] + '.webp'
  room.alt = get('.spaces [aria-pressed=true]').textContent!
})
let timer = 0
const filter = buttons('.categories button', (i) => {
  clearTimeout(timer)
  highlight(1)
  events.forEach((card, j) => (card.hidden = i !== 0 && j !== i - 1))
  get('#empty').hidden = i <= events.length
  if (i > 0 && i <= events.length) switchRoom(i - 1)
  if (i <= events.length) timer = window.setTimeout(() => highlight(2), 420)
})
get('#empty button').onclick = () => {
  filter(0)
  get('.categories button').focus()
}
events.forEach(
  (card, i) =>
    (card.onclick = () => {
      clearTimeout(timer)
      highlight(3)
      get('small', eventDialog).textContent = get('small', card).textContent
      get('h2', eventDialog).textContent = get('b', card).textContent
      get('p', eventDialog).textContent =
        descriptions[i] +
        ' Место — ' +
        document.querySelectorAll('.spaces button')[i].textContent!.toLowerCase() +
        '.'
      switchRoom(i)
      eventDialog.showModal()
    }),
)
