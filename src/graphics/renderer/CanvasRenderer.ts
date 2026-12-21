import type { Camera } from '../camera/Camera'
import type { Branch } from '../geometry/RootSystem'
import { smooth } from '../../utils/math'
import { tree } from '../../config/tree'
const { sin, cos, pow } = Math
// Переиспользуем проекции сечений и градиентные полосы на всех кадрах.
export function createCanvasRenderer(ctx: CanvasRenderingContext2D, camera: Camera, objects: Branch[]) {
  const { width: W, height: H } = camera
  const projected = objects.map((ob) => ob.rows.map(() => [0, 0, 0]))
  return function draw(choice: number, prevLeaf: number, opening: number) {
    const { phase: p, time: t } = camera
    ctx.clearRect(0, 0, W, H)
    for (let index = 0; index < objects.length; index++) {
      const ob = objects[index]
      let opacity = 1
      if (ob.braid) opacity *= 0.68

      const factor =
        ob.leaf < 0
          ? 1
          : 0.27 + 0.73 * ((ob.leaf === choice ? opening : 0) + (ob.leaf === prevLeaf ? 1 - opening : 0))
      if (ob.detail && ob.rows[0].o[1] + p > 1.45) continue
      if (ob.from > p + 0.06 && !ob.axis) continue

      const coords = projected[index]
      let minY = Infinity,
        maxY = -Infinity
      for (let j = 0; j < ob.rows.length; j++) {
        const row = ob.rows[j],
          dest = coords[j]
        const [x, y, scale] = camera.project(row.o, row.path, row.flex)
        dest[0] = x
        dest[1] = y
        dest[2] = row.base * factor * H * smooth((p - row.at + 0.055) / 0.17) * scale
        minY = Math.min(minY, y)
        maxY = Math.max(maxY, y)
      }
      if (maxY < -50 || minY > H + 50) continue
      ctx.globalAlpha = opacity * (0.5 + 0.5 * factor)
      function ribbon(offset: number, width: number, color: string | CanvasGradient, twist: number) {
        if (width > 0.8 && ob.r > 0.007 && !ob.axis) {
          const start = coords[0],
            end = coords[coords.length - 1]
          const grad = ctx.createLinearGradient(start[0], start[1], end[0], end[1])
          for (let i = 0; i <= 12; i++) {
            const str = Math.pow(Math.abs(sin(i * 0.69 + t * 0.38 + ob.q)), 10)
            grad.addColorStop(
              i / 12,
              width > 1
                ? 'rgba(45,68,255,' + (0.04 + str * 0.16) + ')'
                : 'rgb(' + (11 + 120 * str) + ',' + (22 + 138 * str) + ',' + (72 + 172 * str) + ')',
            )
          }
          ctx.fillStyle = grad
        } else {
          ctx.fillStyle = color
        }
        ctx.beginPath()
        for (let i = 0; i < coords.length * 2; i++) {
          const j = i < coords.length ? i : coords.length * 2 - i - 1,
            [u, v, r] = coords[j],
            b = ob.rows[j].b
          const w = j / coords.length
          const phase =
            ob.q +
            (ob.axis
              ? (91 * (ob.rows.length - 1)) / tree.referenceSegments
              : ob.rows.length > 400
                ? 30
                : 10) *
              w +
            t * 0.39
          const d =
            r *
            (offset +
              twist * (0.83 * sin(phase) + 0.17 * sin(phase * 2.84 + 2.1)) +
              (i < coords.length ? width : -width) * (1 + 0.14 * sin(phase * 1.6)))
          ctx.lineTo(u + b[0] * d, v + b[1] * d)
        }
        ctx.closePath()
        ctx.fill()
      }
      if (ob.r < 0.008 && !ob.kind) {
        ribbon(0, 1.13, '#253360', 0)
        ribbon(0.13, 0.56, '#3657d7', 0.31)
        ribbon(-0.5, 0.18, '#adcaff', 0.33)
        ribbon(0.43, 0.13, '#d8e6ff', -0.48)
        continue
      }
      function gleam(bright: string, dim: number, frequency: number, phase: number, drift: number) {
        const c = coords[0],
          d = coords[ob.axis ? Math.floor(tree.referenceSegments * 0.43) : coords.length - 1]
        const g = ctx.createLinearGradient(c[0], c[1], d[0], d[1])
        const k = ob.axis ? 90 : 32
        for (let j = 0; j <= k; j++) {
          const f = j / k
          const amount = pow(
            0.5 + 0.5 * cos(f * frequency + phase - drift * t + 0.8 * sin(21 * f + phase)),
            4,
          )
          g.addColorStop(f, 'rgba(' + bright + ',' + (dim + (1 - dim) * amount) + ')')
        }
        return g
      }
      ribbon(0, 1.17, '#193ce822', 0)
      ribbon(0, 1, '#080e34', 0)
      ribbon(0, 0.92, '#0b1740', 0.07)
      const q = ob.q
      if (ob.axis || ob.detail) {
        ribbon(0, 0.945, gleam('14,47,203', 0.13, 15, q, 0.8), 0)
        ribbon(0.23, 0.31, gleam('33,72,255', 0.12, 27, q, 0.95), 0.44)
        ribbon(-0.09, 0.36, gleam('43,69,254', 0.04, 24, 3.2 + q, 0.88), -0.48)
      }
      ribbon(0, 0.81, gleam('43,78,218', 0.06, 28, q, 0.78), 0.08)
      ribbon(0.08, 0.47, '#030617bf', 0.41)
      ribbon(-0.06, 0.32, gleam('26,64,255', 0.38, 24, 0.8 + q, 1.6), -0.56)
      ribbon(-0.09, 0.13, gleam('114,177,255', 0.12, 27, 0.3 + q, 1.63), -0.58)
      ribbon(-0.08, 0.032, gleam('225,245,255', 0.16, 32, 0.4 + q, 1.73), -0.57)
      ribbon(0.8, 0.137, gleam('154,194,255', 0.08, 29, q, 0.78), 0.08)
      ribbon(-0.73, 0.17, gleam('190,215,255', 0.07, 43, q + 3, 1.2), 0.12)
      ribbon(-0.81, 0.055, gleam('248,252,255', 0.19, 38, q + 3, 1.2), 0.13)
      ribbon(0.84, 0.04, gleam('255,255,255', 0.18, 31, q, 0.78), 0.14)
      if (ob.axis || ob.detail) {
        ribbon(0.68, 0.07, gleam('89,115,255', 0.02, 21, 2 + q, 0.8), -0.22)
        ribbon(-0.33, 0.16, gleam('38,66,255', 0.04, 26, 3 + q, 1.3), -0.38)
        ribbon(-0.39, 0.018, gleam('193,230,255', 0.1, 31, 5 + q, 1.46), -0.42)
        ribbon(-0.09, 0.024, gleam('100,151,255', 0.14, 38, 4 + q, 1.83), 0.82)
      }
      ribbon(0.17, 0.094, gleam('162,195,255', 0.06, 18, 2 + q, 0.65), 0.52)
      ribbon(0.15, 0.031, gleam('255,255,255', 0.15, 19, 2.3 + q, 0.67), 0.55)
      ribbon(-0.93, 0.024, '#98aeff91', 0.055)
    }
  }
}
