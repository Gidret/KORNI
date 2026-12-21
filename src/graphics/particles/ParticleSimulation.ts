import { particles as cfg } from './ParticleConfig'
import type { Cloud } from './SVGSampler'
import { clamp, smooth } from '../../utils/math'

export interface Field {
  x: number
  y: number
  lastX: number
  lastY: number
  vx: number
  vy: number
  radius: number
  power: number
}
export const floats = 8
// Только активные частицы имеют ненулевое смещение. Возврат и новое наведение
// меняют силы непрерывно, координаты, скорость и глубина сохраняются.
export class ParticleSimulation {
  readonly active: Uint32Array
  readonly awake: Uint8Array
  readonly motion: Float32Array
  readonly vertices: Float32Array
  size = 0
  visible = 0
  constructor(readonly cloud: Cloud) {
    this.active = new Uint32Array(cloud.count)
    this.awake = new Uint8Array(cloud.count)
    this.motion = new Float32Array(cloud.count * 6)
    this.vertices = new Float32Array(cloud.count * floats)
  }
  reset() {
    this.visible = this.size = 0
    this.motion.fill(0)
    this.awake.fill(0)
  }
  private activate(f: Field) {
    const { x, y, count, spacing } = this.cloud
    const left = Math.min(f.x, f.lastX) - f.radius - spacing,
      right = Math.max(f.x, f.lastX) + f.radius + spacing
    const top = Math.min(f.y, f.lastY) - f.radius,
      bottom = Math.max(f.y, f.lastY) + f.radius
    let lo = 0,
      hi = count
    while (lo < hi) {
      const k = (lo + hi) >> 1
      if (x[k] < left) lo = k + 1
      else hi = k
    }
    for (let i = lo; i < count && x[i] < right; i++) {
      if (this.awake[i] || y[i] < top || y[i] > bottom) continue
      this.awake[i] = 1
      this.active[this.size++] = i
    }
  }
  step(f: Field, dt: number, clock: number, scale: number) {
    if (f.power > 0) this.activate(f)
    const { x, y, seed } = this.cloud
    const m = this.motion,
      out = this.vertices
    const dx = f.x - f.lastX,
      dy = f.y - f.lastY,
      span = dx * dx + dy * dy
    const max = cfg.maxDisplacement * scale
    const steps = Math.max(1, Math.ceil(Math.min(0.06, dt) * 120)),
      h = Math.min(0.06, dt) / steps
    const speed = clamp(Math.sqrt(f.vx * f.vx + f.vy * f.vy) / 1550)
    let kept = 0
    this.visible = 0
    for (let j = 0; j < this.size; j++) {
      const i = this.active[j],
        k = i * 6,
        a = seed[i],
        b = (a * 79.73) % 1
      const u = x[i] - f.lastX,
        v = y[i] - f.lastY
      const s = span ? clamp((u * dx + v * dy) / span) : 1
      const rx = u - s * dx,
        ry = v - s * dy
      const d = Math.sqrt(rx * rx + ry * ry) || 0.001
      const fall = smooth(1 - d / f.radius) ** cfg.falloff
      const power = f.power * fall * (1 - (1 - s) * (0.74 - 0.37 * cfg.trail))
      let px = m[k],
        py = m[k + 1],
        pz = m[k + 2],
        vx = m[k + 3],
        vy = m[k + 4],
        vz = m[k + 5]
      if (!power && !px && !py && !pz && !vx && !vy && !vz) {
        this.awake[i] = 0
        continue
      }
      const inv = 1 / (cfg.mass * (0.8 + 0.4 * b))
      const stiffness = cfg.stiffness * (0.93 + 0.14 * a) * (power ? 1 : cfg.returnSpeed)
      const damping = cfg.damping * (1.08 - cfg.overshoot * 0.5) * (0.96 + b * 0.08)
      let tx = 0,
        ty = 0,
        tz = 0
      if (power) {
        const nx = rx / d,
          ny = ry / d
        // Завихрение направлено по касательной с учётом стороны прохода мыши.
        const swirl = cfg.tangent * (0.45 * (b - 0.5) + 0.94 * Math.tanh((f.vy * nx - f.vx * ny) / 420))
        const lift = a > 0.964 ? 1.42 : 1
        const drive = power * f.radius * cfg.repulsion * (0.42 + 0.18 * a) * lift * (1 + 0.45 * speed)
        const drag = cfg.velocity * cfg.inertia * power * scale * 0.018
        const curl = cfg.turbulence * power * scale * (2 + speed * 3.6)
        tx =
          drive * (nx - ny * swirl) + f.vx * drag + curl * Math.cos(y[i] * 0.086 + clock * 2.1 + a * 8)
        ty =
          drive * (ny + nx * swirl) + f.vy * drag - curl * Math.sin(x[i] * 0.074 + clock * 2.1 + b * 6)
        tz = cfg.depthRange * cfg.depth * (2 * b - 1) * power * scale
      }
      // Полунеявный Эйлер. Подшаг не длиннее 1/120 секунды при низком FPS.
      for (let n = 0; n < steps; n++) {
        vx += ((tx - px) * stiffness - vx * damping) * inv * h
        vy += ((ty - py) * stiffness - vy * damping) * inv * h
        vz += ((tz - pz) * stiffness - vz * damping) * inv * h
        px += vx * h
        py += vy * h
        pz += vz * h
      }
      const dist = Math.sqrt(px * px + py * py)
      if (dist > max) {
        px *= max / dist
        py *= max / dist
        vx *= 0.45
        vy *= 0.45
      }
      const velocity = Math.sqrt(vx * vx + vy * vy)
      if (!power && dist < 0.08 && Math.abs(pz) < 0.12 && velocity < 1.3 && Math.abs(vz) < 1.5) {
        this.awake[i] = 0
        m.fill(0, k, k + 6)
        continue
      }
      m[k] = px
      m[k + 1] = py
      m[k + 2] = pz
      m[k + 3] = vx
      m[k + 4] = vy
      m[k + 5] = vz
      this.active[kept++] = i
      // Завершаем возврат в физике, но не отправляем на GPU почти невидимые точки.
      const opacity = smooth(dist / Math.max(0.65, scale * 8))
      if (opacity < 1 / 255) continue
      const o = this.visible++ * floats
      out[o] = x[i]
      out[o + 1] = y[i]
      out[o + 2] = px
      out[o + 3] = py
      out[o + 4] = pz
      out[o + 5] = a
      out[o + 6] = opacity
      out[o + 7] = clamp(velocity / 600)
    }
    this.size = kept
  }
}
