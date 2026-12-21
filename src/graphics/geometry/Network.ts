import type { Branch, Row } from './RootSystem'
import { bezier, norm, cross } from './Curve'
import { smooth } from '../../utils/math'
import { visual } from '../../config/visual'

function distance(a: number[], b: number[]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}
// Каждое сочленение наследует расстояние вдоль родителя и его подвижность.
// Отрицательный знак меняет направление течения от капилляров к стволу.
function measure(ob: Branch, parent?: Row) {
  let arc = 0
  const sign = ob.detail ? -1 : 1
  for (const [i, row] of ob.rows.entries()) {
    if (i) arc += distance(row.o, ob.rows[i - 1].o)
    row.path = (parent?.path ?? 0) + arc * sign
  }
  ob.length = arc
  const softness = Math.min(1, 0.006 / (ob.r + 0.001))
  for (const row of ob.rows) {
    const u = arc ? Math.abs(row.path - (parent?.path ?? 0)) / arc : 0
    row.flex = (parent?.flex ?? 0) + (ob.axis ? 0 : (ob.kind ? 0.72 : softness) * smooth(u))
    if (ob.detail) row.base *= 1 - 0.28 * smooth((u - 0.68) / 0.32)
  }
}
function nearest(branch: Branch, p: number[]) {
  let best = branch.rows[0],
    error = Infinity
  for (const row of branch.rows) {
    const d = distance(p, row.o)
    if (d < error) {
      error = d
      best = row
    }
  }
  return best
}

export function connect(branches: Branch[], axis: Branch, detail: number) {
  measure(axis)
  const linked = [axis]
  for (const ob of branches) {
    if (ob.axis) continue
    const p = ob.rows[0].o
    // Прикрепление выбирается один раз на CPU. Контрольные точки корней и К
    // привязаны к родителю явно, для молодых побегов ищем ближайший узел.
    let anchor = nearest(ob.parent ?? axis, p)
    if (!ob.parent && !ob.braid && !ob.detail) {
      let best = distance(p, anchor.o)
      if (best > 1e-7)
        for (const b of linked) {
          if (b.braid || b.detail || b.kind) continue
          const r = nearest(b, p),
            d = distance(p, r.o)
          if (d < best) {
            anchor = r
            best = d
            ob.parent = b
          }
        }
    }
    ob.parent ??= axis
    if (ob.detail) {
      // Точный узел соединения даже после нелинейного преобразования mobile.
      const offset = p.map((v, i) => anchor.o[i] - v)
      for (const r of ob.rows) for (let k = 0; k < 3; k++) r.o[k] += offset[k] * (1 - smooth(r.s * 5))
    }
    measure(ob, anchor)
    linked.push(ob)
  }
  // Мелкие окончания наследуют направление и глубину конкретного корня.
  // Отдельная последовательность не сдвигает seed основной геометрии.
  const extra: Branch[] = []
  for (const [i, parent] of branches.entries()) {
    if (!parent.detail || !parent.tip || i % 3 === 1 || (detail < 0.65 && i % 2)) continue
    const rows = parent.rows,
      index = Math.floor((rows.length - 1) * (0.67 + 0.14 * Math.sin(i * 13)))
    const node = rows[index],
      p = node.o,
      t = norm(rows[index + 1].o.map((x, k) => x - p[k]))
    const side = i % 2 ? -1 : 1,
      len = (0.026 + 0.013 * Math.sin(i * 1.4)) * (detail + 0.25)
    const point = (u: number, v: number, z: number) =>
      p.map((x, k) => x + len * (u * t[k] + v * side * node.b[k] + z * node.c[k]))
    const a = point(0.3, 0.025, 0),
      b = point(0.54, 0.49, 0.14),
      end = point(0.98, 0.54, 0.08)
    const cap: Branch = {
      parent,
      detail: true,
      tip: true,
      capillary: true,
      rows: [],
      kind: 0,
      leaf: -1,
      r: 0.00115,
      q: parent.q + i,
      from: -1,
    }
    for (let k = 0; k <= 10; k++) {
      const s = k / 10,
        o = bezier(p, a, b, end, s),
        next = bezier(p, a, b, end, s + 0.001)
      const tangent = norm(next.map((x, j) => x - o[j]))
      const normal = norm(cross(tangent, [0, 0, 1]))
      cap.rows.push({
        o,
        s,
        b: normal,
        c: cross(tangent, normal),
        phase: s * 5,
        base: cap.r * (1 - 0.89 * s),
        at: -0.45,
        path: 0,
        flex: 0,
      })
    }
    measure(cap, node)
    extra.push(cap)
  }
  branches.push(...extra)
  for (const ob of branches) {
    const scale = ob.detail ? visual.geometry.root : ob.axis ? 1 : visual.geometry.branch
    for (const row of ob.rows) row.base *= scale
  }
}
