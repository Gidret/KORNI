import type { cake } from './cake'
import { get } from '../utils/dom'
import { buttons, highlight, reduced } from './shared'
const names = ['Клубничный мусс', 'Лаванда и черника', 'Фисташка и лайм', 'Персик и малина']
const labels = [...names]
const canvas = get<HTMLCanvasElement>('canvas')
const layers = get('#layers')
const reset = get('#reset')
const poster = get('#poster')
const splitButton = get('#split')
let angle = -0.3,
  split = 0,
  flavor = 0,
  manual: boolean | undefined,
  frame = 0
let model: ReturnType<typeof cake> | undefined
const studio = get('.studio')
const mobile = matchMedia('(max-width:850px),(max-height:620px)')
let previous = 0,
  time = 0,
  pitch = 0.295,
  targetPitch = pitch,
  targetAngle = angle
let tiltX = 0,
  tiltZ = 0,
  targetX = 0,
  targetZ = 0
const cover = get('.cover')
cover.onpointermove = (e) => {
  if (e.pointerType === 'touch' || reduced.matches) return
  const rect = cover.getBoundingClientRect()
  targetX = (((e.clientY - rect.top) / rect.height) * 2 - 1) * 0.075
  targetZ = -(((e.clientX - rect.left) / rect.width) * 2 - 1) * 0.075
}
cover.onpointerleave = () => {
  targetX = targetZ = 0
}
function draw(now: number) {
  frame = 0
  if (!visible || document.hidden) return
  const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 0
  previous = now
  if (!reduced.matches) {
    time += dt
    if (!drag) {
      angle += dt * 0.3
      targetAngle += dt * 0.3
    }
  } else {
    targetX = targetZ = 0
  }
  const ease = reduced.matches ? 1 : 1 - Math.pow(0.94, dt * 60)
  tiltX += (targetX - tiltX) * ease
  tiltZ += (targetZ - tiltZ) * ease
  const damping = reduced.matches ? 1 : 1 - Math.pow(0.95, dt * 60)
  angle += (targetAngle - angle) * damping
  pitch += (targetPitch - pitch) * damping
  const start = mobile.matches
    ? get('.stage').getBoundingClientRect().top - innerHeight * 0.25
    : studio.getBoundingClientRect().top
  const scroll = reduced.matches
    ? 0
    : Math.min(1, Math.max(0, -start / (innerHeight * (mobile.matches ? 0.17 : 0.32))))
  const target = manual === undefined ? scroll : Number(manual)
  split = reduced.matches || Math.abs(target - split) < 0.005 ? target : split + (target - split) * 0.18
  model?.paint(angle, split, flavor, pitch, tiltX, tiltZ, time)
  if (layers.hidden !== split < 0.45) {
    layers.hidden = split < 0.45
    splitButton.setAttribute('aria-pressed', String(!layers.hidden))
    splitButton.textContent = layers.hidden ? 'Показать начинку' : 'Собрать торт'
  }
  if (split !== target || (model && !canvas.hidden && !reduced.matches)) invalidate()
}
function invalidate() {
  if (!frame) frame = requestAnimationFrame(draw)
}
function fallback() {
  canvas.hidden = reset.hidden = true
  poster.hidden = false
  get('#gesture').textContent = 'Статичный вид торта. Начинка и палитры показаны на схеме.'
}
async function mount() {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return fallback()
  try {
    const { cake } = await import('./cake')
    model = cake(canvas, context)
    canvas.hidden = reset.hidden = false
    poster.hidden = true
    get('#gesture').textContent = 'Потяните торт мышью или проведите пальцем в сторону.'
    invalidate()
  } catch {
    fallback()
  }
}
void mount()
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  fallback()
})
canvas.addEventListener('webglcontextrestored', () => {
  model?.dispose()
  void mount()
})
const observer = new ResizeObserver(invalidate)
observer.observe(get('.stage'))
window.addEventListener('pagehide', (e) => {
  cancelAnimationFrame(frame)
  frame = 0
  if (!e.persisted) {
    observer.disconnect()
    model?.dispose()
  }
})
window.addEventListener('pageshow', invalidate)
let visible = true
document.addEventListener('visibilitychange', invalidate)
reduced.addEventListener('change', invalidate)
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting
  if (visible) invalidate()
}).observe(cover)
window.addEventListener(
  'scroll',
  () => {
    if (visible && manual === undefined && !reduced.matches) invalidate()
  },
  { passive: true },
)
let drag: { x: number; y: number; angle: number; pitch: number } | undefined
canvas.onpointerdown = (e) => {
  if (e.isPrimary) {
    drag = { x: e.clientX, y: e.clientY, angle, pitch }
    canvas.setPointerCapture(e.pointerId)
  }
}
canvas.onpointermove = (e) => {
  if (!drag || !e.isPrimary) return
  const dx = e.clientX - drag.x
  const dy = e.clientY - drag.y
  if (e.pointerType !== 'touch')
    targetPitch = Math.max(
      -0.02 * Math.PI,
      Math.min(0.28 * Math.PI, drag.pitch + (dy * 2 * Math.PI) / canvas.clientHeight),
    )
  targetAngle = drag.angle + (dx * 2 * Math.PI) / canvas.clientHeight
  invalidate()
}
canvas.onlostpointercapture = () => (drag = undefined)
canvas.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
  e.preventDefault()
  targetAngle += e.key === 'ArrowLeft' ? -0.22 : 0.22
  invalidate()
}
splitButton.onclick = () => {
  manual = manual === undefined ? layers.hidden : !manual
  invalidate()
}
reset.onclick = () => {
  angle = targetAngle = -0.3
  pitch = targetPitch = 0.295
  manual = undefined
  invalidate()
}

const order = get('#order')
const count = get('#count')
const minus = get<HTMLButtonElement>('#minus')
const plus = get<HTMLButtonElement>('#plus')
let step = 0,
  quantity = 1
function update() {
  highlight(step)
  get('#stage-name').textContent = ['Витрина', 'Товар', 'Корзина', 'Оформление', 'Готово'][step]
  get('#product').textContent = labels[flavor]
  get('#quantity').hidden = step !== 2
  count.textContent = String(quantity)
  minus.disabled = quantity <= 1
  plus.disabled = quantity >= 9
  const price = 2400 + flavor * 150
  get('#cart-copy').textContent = [
    'Откройте десерт в выбранной палитре.',
    names[flavor] + ' · 1,2 кг · ' + price + ' ₽',
    quantity + ' шт. на сумму ' + quantity * price + ' ₽',
    'Проверьте количество и сумму. ' + quantity + ' шт. · ' + quantity * price + ' ₽',
    'Тестовый заказ собран. Корзина очищена.',
  ][step]
  get('#restart').hidden = step === 0 || step === 4
  order.textContent = [
    'Открыть товар',
    'В корзину',
    'Оформить',
    'Подтвердить пример',
    'Выбрать другой вкус',
  ][step]
}
buttons('#flavors button', (i) => {
  flavor = i
  get('#taste').textContent = get('#filling').textContent = names[i]
  poster.style.filter = ['none', 'hue-rotate(-60deg)', 'hue-rotate(55deg)', 'hue-rotate(27deg)'][i]
  invalidate()
  start()
})
minus.onclick = () => {
  quantity = Math.max(1, quantity - 1)
  update()
}
plus.onclick = () => {
  quantity = Math.min(9, quantity + 1)
  update()
}
function start() {
  step = 0
  quantity = 1
  update()
}
get('#restart').onclick = start
order.onclick = () => {
  if (step === 4) {
    start()
    get('#flavors button').focus()
    return
  }
  step++
  update()
}
get('#list-product').onclick = () => {
  const name = get<HTMLInputElement>('#listing').value.trim()
  if (name) {
    labels[flavor] = name
    start()
  }
  get('#listed').textContent = name ? 'На витрине — ' + name : 'Введите название десерта.'
}
start()
