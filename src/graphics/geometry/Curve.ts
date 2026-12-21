import { clamp } from '../../utils/math'
// Кубический Эрмит с центральными разностями. Крайние узлы повторяются.
// Четвёртая координата, когда она есть, интерполирует радиус вместе с осью.
export function sample(nodes: number[][], s: number) {
  const f = clamp(s) * (nodes.length - 1),
    i = Math.min(nodes.length - 2, Math.floor(f)),
    u = f - i
  return nodes[i].map((a, k) => {
    const b = nodes[i + 1][k],
      m = (b - (nodes[i - 1] || nodes[i])[k]) * 0.5,
      n = ((nodes[i + 2] || nodes[i + 1])[k] - a) * 0.5
    return a + (m + (3 * (b - a) - 2 * m - n + (2 * (a - b) + m + n) * u) * u) * u
  })
}
export const norm = (v: number[]) => {
    const l = Math.hypot(...v) || 1
    return v.map((x) => x / l)
  },
  cross = ([x, y, z]: number[], [i, j, k]: number[]) => [y * k - z * j, z * i - x * k, x * j - y * i]

// Минимальное вращение между касательными. При повороте к камере
// рамка не перескакивает через полюс, в отличие от cross(t, Z).
export function transport(b: number[], a: number[], t: number[]) {
  const v = cross(a, t),
    w = cross(v, b),
    z = cross(v, w)
  const denominator = Math.max(1e-7, 1 + a[0] * t[0] + a[1] * t[1] + a[2] * t[2])
  const next = b.map((x, i) => x + w[i] + z[i] / denominator)
  return norm(cross(cross(t, next), t))
}
export function bezier(a: number[], b: number[], c: number[], d: number[], s: number) {
  const f = 1 - s
  return a.map((x, k) => f * f * f * x + 3 * f * f * s * b[k] + 3 * f * s * s * c[k] + s * s * s * d[k])
}
