import type { Branch } from './RootSystem'
import { visual } from '../../config/visual'
export const stride = 20
export interface Batch {
  first: number
  count: number
  low: number
  high: number
  onset: number
}
export interface Mesh {
  vertices: Float32Array
  batches: Batch[]
}
function sides(ob: Branch, detail: number) {
  if (ob.capillary) return 4
  const n = ob.kind ? 16 : ob.axis ? 22 : ob.r < 0.004 ? 6 : ob.r < 0.008 ? 9 : 18
  return Math.max(5, Math.round(n * detail))
}
// Вырожденные вершины соединяют полосы без разрыва и без отдельного вызова на корешок.
export function buildMesh(branches: Branch[], detail = 1): Mesh {
  // Общие крайние сечения сохраняют непрерывность при отсечении ярусов оси.
  const objects: Branch[] = []
  for (const branch of branches) {
    const step = detail < 0.68 && !branch.kind && branch.rows.length > 24 ? 2 : 1
    if (!branch.axis && step === 1) {
      objects.push(branch)
      continue
    }
    const rows = branch.rows.filter((_, i) => i % step === 0 || i === branch.rows.length - 1)
    const chunk = branch.axis ? Math.ceil(95 / step) : rows.length
    for (let i = 0; i < rows.length - 1; i += chunk)
      objects.push({ ...branch, rows: rows.slice(i, i + chunk + 1) })
  }
  let count = 0
  const batches: Batch[] = []
  for (const ob of objects) count += sides(ob, detail) * (ob.rows.length * 2 + 2)
  const vertices = new Float32Array(count * stride)
  let cursor = 0
  for (const ob of objects) {
    const first = cursor / stride,
      n = sides(ob, detail)
    let low = Infinity,
      high = -Infinity,
      onset = Infinity
    for (const row of ob.rows) {
      low = Math.min(low, row.o[1])
      high = Math.max(high, row.o[1])
      onset = Math.min(onset, row.at)
    }
    for (let j = 0; j < n; j++) {
      const start = cursor
      cursor += stride
      for (const row of ob.rows) {
        for (let z = 0; z < 2; z++) {
          const a = ((j + z) * 2 * Math.PI) / n,
            ph = row.phase,
            ca = Math.cos(a),
            sa = Math.sin(a)
          // Нерегулярная оболочка. Производная профиля даёт нормаль без плоских граней.
          const r =
            1 +
            0.089 * Math.sin(3 * a + ph) +
            0.067 * Math.sin(2 * a - ph * 0.65) +
            0.028 * Math.cos(a + row.path * 12)
          const dr =
            0.267 * Math.cos(3 * a + ph) +
            0.134 * Math.cos(2 * a - ph * 0.65) -
            0.028 * Math.sin(a + row.path * 12)
          const arch = ob.kind ? visual.geometry.curvature * Math.sin(Math.PI * row.s) : 0
          const u = ob.kind ? ca * (1 + 0.12 * ca * Math.sin(ph)) : ca * r
          const v = ob.kind ? sa * 0.21 + arch * (1 - ca * ca) : sa * r
          const nx = ob.kind ? ca * 0.21 + 2 * arch * ca * sa : r * ca + dr * sa
          const ny = ob.kind ? sa : r * sa - dr * ca
          for (let i = 0; i < 3; i++) vertices[cursor++] = row.o[i]
          for (let i = 0; i < 3; i++) vertices[cursor++] = row.b[i] * u + row.c[i] * v
          vertices[cursor++] = row.base
          vertices[cursor++] = row.s
          vertices[cursor++] = row.at
          vertices[cursor++] = ob.q
          vertices[cursor++] = row.path
          vertices[cursor++] = ob.leaf
          vertices[cursor++] = ob.kind
          vertices[cursor++] = ca
          vertices[cursor++] = sa
          vertices[cursor++] = row.flex
          vertices[cursor++] = ob.braid ? 1 : 0
          for (let i = 0; i < 3; i++) vertices[cursor++] = row.b[i] * nx + row.c[i] * ny
        }
      }
      vertices.copyWithin(start, start + stride, start + stride * 2)
      vertices.copyWithin(cursor, cursor - stride, cursor)
      cursor += stride
    }
    const prev = batches.at(-1)
    if (ob.detail && prev && prev.onset < 0 && prev.high - prev.low < 1.5) {
      prev.count = cursor / stride - prev.first
      prev.low = Math.min(prev.low, low)
      prev.high = Math.max(prev.high, high)
      prev.onset = Math.min(prev.onset, onset)
    } else batches.push({ first, count: cursor / stride - first, low, high, onset })
  }
  return { vertices, batches }
}
