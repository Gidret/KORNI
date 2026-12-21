import type { Camera } from '../camera/Camera'
import type { Branch, Row } from '../geometry/RootSystem'
import { visual } from '../../config/visual'
import { clamp, smooth } from '../../utils/math'
import { rendering } from '../../config/rendering'

// Два профиля света генерируются один раз. В каждом кадре рисуем только
// небольшие ореолы в проекциях живых сечений и кончиков.
function sprite(core: boolean) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const ctx = tile.getContext('2d')!,
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  const colors = rendering.glow
  g.addColorStop(0, core ? colors.core : colors.halo)
  g.addColorStop(0.115, core ? colors.inner : colors.outer)
  g.addColorStop(0.25, colors.falloff[0])
  g.addColorStop(0.53, colors.falloff[1])
  g.addColorStop(1, colors.falloff[2])
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return tile
}
export function createGlow(ctx: CanvasRenderingContext2D, c: Camera, branches: Branch[]) {
  const core = sprite(true),
    halo = sprite(false)
  const unit = Math.max(0.5, Math.min(c.width / 1000, c.height / 840))
  const pos = [0, 0, 0]
  function dot(x: number, y: number, r: number, alpha: number, sharp = false) {
    const l = visual.lighting
    if (x < -r || y < -r || x > c.width + r || y > c.height + r || alpha < 0.008) return
    if (!sharp) {
      alpha *= smooth(alpha / Math.max(0.01, l.bloomThreshold))
      r *= l.bloomRadius * c.glowScale
    }
    ctx.globalAlpha = clamp(alpha * l.glow)
    ctx.drawImage(sharp ? core : halo, x - r, y - r, 2 * r, 2 * r)
  }
  function at(a: Row, b: Row, f: number) {
    for (let k = 0; k < 3; k++) pos[k] = a.o[k] + (b.o[k] - a.o[k]) * f
    return c.project(pos, a.path + (b.path - a.path) * f, a.flex + (b.flex - a.flex) * f)
  }
  return () => {
    const { time: t, phase: p } = c
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.globalCompositeOperation = 'lighter'
    const e = visual.energy
    for (const ob of branches) {
      if (ob.braid) continue
      const rows = ob.rows,
        start = rows[0],
        end = rows[rows.length - 1]
      if ((ob.detail && p > 1.35) || (!ob.axis && p < start.at - 0.048)) continue
      if (ob.tip) {
        const [x, y] = c.project(end.o, end.path, end.flex)
        const pulse = 0.5 + 0.5 * Math.cos(2 * Math.PI * (end.path * e.density - t * e.speed))
        dot(
          x,
          y,
          (ob.capillary ? 5 : 10 + pulse * 3) * unit,
          ob.capillary ? 0.48 : 0.74 + 0.17 * pulse,
          true,
        )
      }
      if (ob.detail || ob.axis) {
        const low = Math.min(start.path, end.path),
          high = Math.max(start.path, end.path)
        for (
          let n = Math.ceil(low * e.density - t * e.speed);
          n <= high * e.density - t * e.speed;
          n++
        ) {
          const path = (n + t * e.speed) / e.density
          let lo = 0,
            hi = rows.length - 1
          while (hi - lo > 1) {
            const m = (hi + lo) >> 1
            if (rows[m].path < path !== !!ob.detail) lo = m
            else hi = m
          }
          const a = rows[lo],
            b = rows[hi]
          if (a.at > p) continue
          const [x, y] = at(a, b, clamp((path - a.path) / (b.path - a.path || 1)))
          dot(x, y, (ob.axis ? 29 : 14) * unit, 0.37 * e.brightness, false)
        }
      }
      if (ob.detail) continue
      const front = p + 0.024
      let i = 1
      while (i < rows.length - 1 && rows[i].at < front) i++
      const a = rows[i - 1],
        b = rows[i]
      const [x, y] = at(a, b, clamp((front - a.at) / (b.at - a.at || 1)))
      const near = 1 - smooth((front - end.at) / 0.12)
      const power =
        (ob.axis ? 0.97 : ob.kind ? 0.63 : 0.47) *
        (0.22 + 0.78 * near) *
        smooth((front - start.at) / 0.04)
      dot(x, y, (ob.axis ? 48 : 27) * unit, power)
      dot(x, y, (ob.axis ? 16 : 8) * unit, power, true)
      if (ob.kind && p > start.at) {
        const r = rows[Math.floor(i * 0.6)],
          [u, v] = c.project(r.o, r.path, r.flex)
        dot(u, v, unit * (46 + 4 * Math.sin(t * 1.42 + ob.q)), 0.29 + 0.14 * near)
      }
    }
  }
}
