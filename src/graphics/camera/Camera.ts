import { rendering } from '../../config/rendering'
import { visual } from '../../config/visual'
import { shots } from '../../config/camera'
import { clamp, lerp } from '../../utils/math'
const cfg = rendering.projection
export function cameraAt(p: number) {
  const start = rendering.crownStart
  if (p <= start) return p
  const q = clamp(p - start)
  return start + q + q * q * (1 - q) * (2 - q)
}
// Малая инерционная поправка отделена от абсолютной позиции прокрутки.
export class Spring {
  value = 0
  velocity = 0
  step(goal: number, dt: number) {
    const { stiffness, damping } = visual.physics
    const n = Math.ceil(dt * 120)
    for (let i = 0; i < n; i++) {
      const h = dt / n
      this.velocity += ((goal - this.value) * stiffness - this.velocity * damping) * h
      this.value += this.velocity * h
    }
    return this.value
  }
}
export class Camera {
  phase = 0
  position = 0
  time = 0
  x = 0
  y = 0
  cos = 1
  sin = 0
  zoom = 1
  pan = 0
  lift = 0
  parallax = 0
  windTime = 0
  gust = 0
  bend = 0
  breath = 0
  touchX = 0
  touchY = 0
  touch = 0
  transfer = 0
  excitement = 0
  flash = 0
  wave = 0
  fiberLimit = 5
  glowScale = 1
  private readonly spring = new Spring()
  private readonly point = [0, 0, 0]
  constructor(
    public readonly width: number,
    public readonly height: number,
    public readonly aspect = width / height,
  ) {}
  update(phase: number, time: number, x: number, y: number, dt: number) {
    const cam = visual.camera,
      physics = visual.physics
    const rate = dt && time ? Math.max(-2, Math.min(2, (phase - this.phase) / dt)) : 0
    this.phase = phase
    this.time = time
    this.x = x
    this.y = y
    this.position = cameraAt(phase)
    let i = 0
    while (i < shots.length - 2 && phase > shots[i + 1].phase) i++
    const a = shots[i],
      b = shots[i + 1],
      t = b.easing((phase - a.phase) / (b.phase - a.phase))
    const focus = lerp(a.focus, b.focus, t) * cam.focus
    const drift = time ? this.spring.step(rate, dt) : 0
    const duration = lerp(a.duration, b.duration, t)
    const angle =
      x * cfg.POINTER_TILT +
      cfg.SWAY * Math.sin(phase * cfg.TURN) +
      cam.rotation +
      lerp(a.rotation, b.rotation, t) +
      drift * 0.004 * duration * cam.smoothing
    this.cos = Math.cos(angle)
    this.sin = Math.sin(angle)
    this.zoom = cam.zoom * lerp(a.zoom, b.zoom, t) * (1 + 0.01 * (focus - 1))
    this.pan = lerp(a.position[0], b.position[0], t) + lerp(a.target, b.target, t) * 0.009
    this.lift = lerp(a.position[1], b.position[1], t) + drift * 0.0016 * duration * cam.smoothing
    this.parallax = (x * lerp(a.parallax, b.parallax, t) * cam.parallax) / focus
    const still = 1 - 0.68 * Math.exp(-((phase - 3.9) ** 2) / 0.006)
    this.windTime = time * physics.frequency
    this.gust = time ? 0.00265 * physics.wind * still : 0
    this.bend = drift * 0.0026 * physics.inertia
    this.breath = time ? 0.0019 * physics.breath * still : 0
  }
  // Та же проекция, что в GLSL. Результат временный до следующего вызова.
  project(o: number[], path = 0, flex = 0) {
    const [u, v, depth] = o,
      z = depth * this.cos - u * this.sin,
      scale = (1 + z * cfg.DEPTH) * this.zoom
    const sway = flex * (this.gust * Math.sin(this.windTime - path * 4.8 - flex * 0.8) + this.bend)
    const qx =
      ((u * this.cos + depth * this.sin) / this.aspect) * scale +
      this.pan +
      z * this.parallax +
      this.breath * Math.sin(this.time * 0.81 + v * 5 + u * 4) +
      sway / this.aspect
    const qy =
      (v + this.position - 0.5 + z * this.y * cfg.VERTICAL) * scale +
      this.lift +
      this.breath * 0.8 * Math.cos(this.time * 0.81 + u * 4) +
      sway * 0.35
    const dx = this.touchX * 0.5 - qx,
      dy = this.touchY * 0.5 - qy
    const force =
      this.touch *
      Math.exp(-60 * (dx * dx * this.aspect * this.aspect + dy * dy)) *
      (0.036 + 0.047 * flex)
    this.point[0] = (qx + dx * force + 0.5) * this.width
    this.point[1] = (qy + dy * force + 0.5) * this.height
    this.point[2] = scale
    return this.point
  }
}
