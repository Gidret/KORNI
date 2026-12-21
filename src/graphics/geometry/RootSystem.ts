import { projects } from '../../data/projects'
import { connect } from './Network'
import { sample, norm, cross, transport } from './Curve'
import { tree, trunkShape, roots, crown, leaves } from '../../config/tree'
import { growAt, crownTime } from '../effects/Growth'
import { clamp, smooth } from '../../utils/math'
const { sin, cos, PI, pow } = Math
// o — центр сечения, b и c — оси нормальной плоскости. at — фаза появления.
export interface Row {
  s: number
  o: number[]
  b: number[]
  c: number[]
  base: number
  phase: number
  path: number
  flex: number
  at: number
}
export interface Branch {
  length?: number
  parent?: Branch
  project?: string
  capillary?: boolean
  rows: Row[]
  kind: number
  leaf: number
  r: number
  q: number
  from: number
  axis?: boolean
  tip?: boolean
  detail?: boolean
  braid?: boolean
  finalShoot?: boolean
}
export function buildTree(A: number, mobile: boolean, serviceCount = 6, detail = 1) {
  const objects: Branch[] = []
  const parents = new Map<number[][], Branch>()
  let seed = tree.seed
  // Порядок выборки Park–Miller фиксирует фазу рельефа каждой ветви.
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function make(
    nodes: number[][],
    r: number,
    end: number,
    from: number,
    to: number,
    kind = 0,
    leaf = -1,
  ) {
    const curve = nodes.map(([x, y, z = 0]) => [(x - 0.5) * A, y, z])
    // Тонким ветвям достаточно 10 сечений на интервал, крупным нужны 19.
    // Сохраняем каждый узел оси, уменьшаем избыток сечений на тонких волокнах.
    const steps =
      nodes.length > 45
        ? Math.max(2, Math.round(4 * detail))
        : r > 0.008
          ? 19
          : Math.max(5, Math.round(10 * detail))
    const segments = Math.max(14, (curve.length - 1) * steps),
      q = rand() * 6.28,
      rows: Row[] = []
    let lastT: number[] = []
    for (let j = 0; j <= segments; j++) {
      // Касательная по соседним образцам на расстоянии 0,001 вдоль кривой.
      const s = j / segments,
        o = sample(curve, s),
        d = sample(curve, s + 0.001),
        a = sample(curve, s - 0.001),
        t = norm(d.map((v, k) => v - a[k])),
        b = kind || !j ? norm(cross(t, [0, 0, 1])) : transport(rows[j - 1].b, lastT, t),
        c = cross(t, b)
      lastT = t
      const phase = 13 * s + q
      let base = (end + (r - end) * pow(1 - s, 0.83)) * (1 + 0.105 * sin(phase) + 0.06 * cos(s * 21 - q))
      if (kind === 1) base = r * pow(sin(s * PI), 0.86) + 0.0001
      rows.push({ path: 0, flex: 0, s, o, b, c, base, phase, at: from + (to - from) * s })
    }
    const branch: Branch = { rows, kind, leaf, r, q, from }
    objects.push(branch)
    return branch
  }

  const { trunk, crownPoint, crotch, neck, size } = trunkShape(mobile)
  // Сжимаем верхнюю часть корня на узких экранах и плавно сводим поправку к нулю у побега.
  function devicePoint([x, y, z = 0, r = 0]: number[]) {
    const m = mobile ? smooth((y + 0.3) / 0.37) : 0
    return [
      0.5 + (x - 0.5) * (1 + 0.22 * m),
      y * (1 - 0.29 * m) + 0.024 * m,
      z * (1 - 0.46 * m),
      r * (1 - 0.47 * m),
    ]
  }
  const spine = trunk.map(devicePoint)
  function axisPoint(n: number) {
    return sample(trunk, n / (trunk.length - 1))
  }
  // Real branching splines, anchored at the same world points as the stem.
  // Radii, depth and twist vary along their lengths. No baked background.
  function limb(parent: number[][], start: number, r: number, path: number[][], tip = true) {
    const a = sample(parent, start / (parent.length - 1))
    const pts = [a, ...path.map(([x, y, z = 0]) => [x, y, z, 0])]
    const ob = make(pts.map(devicePoint), r * size * tree.rootRadius, 0.00048, -1, -0.35)
    ob.parent = parents.get(parent)
    parents.set(pts, ob)
    ob.tip = tip
    ob.detail = true
    for (const row of ob.rows) {
      row.base *=
        (0.46 + 0.54 * smooth(row.s * 5)) *
        (0.77 + 0.25 * cos(row.s * 8 + ob.q) + 0.08 * sin(row.s * 17))
      row.phase = 12 * row.s + ob.q
    }
    return pts
  }

  roots(trunk, limb)
  // Echoes braided along the central strand. They grow with it and do not
  // float free on camera moves or when scrolling backwards.
  const stalk = make(spine, 0.05, 0.014, -1, 4.5)
  stalk.axis = true
  for (const row of stalk.rows) {
    const i = row.s * (spine.length - 1)
    row.at = i >= neck ? crownTime(i, neck) : growAt(row.o[1])
    row.base = sample(spine, row.s)[3] * (1 + 0.1 * sin(i * 2.21) + 0.065 * cos(i * 4.2))
    row.phase = i * 2.12
  }
  for (let n = 0; n < 5; n++) {
    const points = []
    for (let j = 0; j <= 56; j++) {
      const u = j / 56,
        i = 0.25 + u * 16.78,
        pt = axisPoint(i),
        ph = n * 1.25664 + u * (15 + n * 1.61)
      const reach = pt[3] * (1.08 + 0.31 * cos(19 * u + n)) * pow(sin(PI * u), 0.45)
      points.push(
        devicePoint([
          pt[0] + sin(ph) * reach * 0.4,
          pt[1] + sin(ph) * reach * 0.97,
          pt[2] + cos(ph) * reach,
        ]),
      )
    }
    const braid = make(points, 0.007, 0.004, -1, 0)
    braid.braid = true
    for (const row of braid.rows) {
      row.at = growAt(row.o[1])
      row.base =
        size * (0.002 + 0.0021 * n) * pow(sin(PI * row.s), 0.62) * (0.78 + 0.22 * cos(row.s * 42 + n))
      row.phase = row.s * 33 + n
    }
  }
  // The first unfurling leaves are born from the curved portion of the shoot.
  const joint = spine[14],
    xj = joint[0],
    yj = joint[1],
    m = mobile ? 0.69 : 1
  const sprig = [
    joint,
    [xj + 0.024, yj - 0.039, 0.022],
    [xj + 0.055, yj - 0.097, 0.019],
    [xj + 0.096, yj - 0.169, 0.003],
  ]
  make(sprig, 0.026 * m, 0.0002, 0.206, 0.402, 1)
  make(sprig, 0.0025 * m, 0.0001, 0.206, 0.402)
  const lowerBud = [
    spine[15],
    [0.649, yj + 0.016, -0.012],
    [0.61, yj + 0.045, -0.023],
    [0.54, yj + 0.061, -0.016],
  ]
  make(lowerBud, 0.02 * m, 0.0002, 0.33, 0.495, 1)
  make(lowerBud, 0.002 * m, 0.0001, 0.33, 0.495)

  // The four forks share exact control points with the trunk. The existing crown
  // keeps its random stream even if another work is added.
  const forkSeed = seed
  for (const { id, scene, branch } of projects) {
    const joint = spine[branch.knot],
      [x, y] = joint
    const direction = mobile ? (x > 0.5 ? -1 : 1) : scene.flipped ? -1 : 1
    const dy = branch.arc
    const fork = make(
      [
        joint,
        [x + direction * 0.037, y - 0.067, 0.024],
        [x + direction * 0.12, y - dy, 0.047],
        [x + direction * 0.235, y - dy + 0.026, -0.018],
        [mobile ? 0.48 : x + direction * 0.34, (mobile ? 0.32 : 0.48) - scene.phase, 0.015],
      ],
      branch.radius * m,
      0.0006,
      Math.max(growAt(y) + 0.024, scene.phase - 0.405),
      scene.phase - 0.02,
    )
    fork.project = id
    fork.parent = stalk
    for (const row of fork.rows) row.base *= 0.45 + 0.55 * smooth(6 * row.s)
  }
  seed = forkSeed
  rand()
  rand()
  for (let i = 0; i < serviceCount; i++) {
    const v = i / Math.max(1, serviceCount - 1),
      [xx, yy, zz] = sample(spine, (24 + 1.71 * v) / (spine.length - 1))
    const tip = mobile ? 0.32 : 0.415 - 0.055 * Math.sin(i * 5)
    make(
      [
        [xx, yy, zz],
        [xx + 0.045, yy - 0.02],
        [tip, yy - 0.143],
      ],
      0.004,
      0.0005,
      2.41 + v * 0.38,
      2.59 + v * 0.4,
      0,
      i,
    )
    make(
      [
        [xx + 0.045, yy - 0.02],
        [tip - 0.087, yy - 0.103, 0.035],
        [tip, yy - 0.143],
      ],
      mobile ? 0.03 : 0.046,
      0,
      2.5 + v * 0.3,
      2.66 + v * 0.32,
      1,
      i,
    )
  }
  for (let i = 0; i < 8; i++)
    make(
      [
        [0.72, -3.88],
        [0.67 + rand() * 0.12, -3.64, 0.08 * sin(i)],
        [0.78 + 0.085 * cos(i), -3.45],
        [0.68 + 0.08 * cos(2 * i), -3.27, 0.08 * cos(i)],
        [0.68, -3.14],
      ],
      0.007,
      0.003,
      3.89,
      3.25,
    )
  function shoot(start: number[], knots: number[][], width: number, from: number, to: number, kind = 0) {
    const path = [start, ...knots.map((k) => crownPoint(k[0], k[1], k[2]))]
    const ob = make(path, width * size * tree.branchWidth, 0.00028, from, to, kind)
    ob.finalShoot = true
    if (!kind) {
      for (const row of ob.rows) row.base *= 0.18 + 0.82 * smooth(row.s * 6)
    }
    // Pick attachments on the actual tessellated curve, including its depth.
    return (s: number) => {
      const [u, v, z] = ob.rows[Math.round(clamp(s) * (ob.rows.length - 1))].o
      return [0.5 + u / A, v, z]
    }
  }

  const twigs = crown(spine, crotch, shoot)
  // Carry the same glass fibres up from the previous section.
  for (let i = 0; i < 3; i++) {
    const strand = []
    const onset = []
    for (let j = 0; j <= 48; j++) {
      const along = neck + ((spine.length - 1 - neck) * j) / 48
      const [x, y, z, r] = sample(spine, along / (spine.length - 1))
      const a = i * 2.094 + along * 1.37
      const spread = r * 1.08 * sin((PI * j) / 48)
      strand.push([x + (spread * sin(a)) / A, y, z + spread * cos(a)])
      onset.push(crownTime(along, neck))
    }
    const ob = make(strand, 0.004 * size, 0.0001, 4.07, 4.79)
    ob.braid = true
    for (const row of ob.rows) {
      const u = row.s * 48,
        j = Math.min(47, Math.floor(u))
      row.at = onset[j] + (onset[j + 1] - onset[j]) * (u - j)
      row.base *= sin(row.s * PI)
    }
  }
  // Each blade opens from an existing node, following the growth of its twig.
  function blade(
    twig: (s: number) => number[],
    along: number,
    mid: number[],
    tip: number[],
    width: number,
    at: number,
  ) {
    const base = twig(along)
    const path = [base, crownPoint(mid[0], mid[1], mid[2]), crownPoint(tip[0], tip[1], tip[2])]
    const leaf = make(path, width * size * tree.leafWidth, 0, at, Math.min(4.905, at + 0.073), 1)
    leaf.finalShoot = true
    // Taper the tips and give the two edges a small asymmetric twist.
    for (const row of leaf.rows) {
      row.base *= 1.1 - 0.32 * row.s
      const tilt = 0.42 * sin(row.s * PI + leaf.q)
      const b = row.b,
        c = row.c
      row.b = b.map((v, i) => v * cos(tilt) + c[i] * sin(tilt))
      row.c = c.map((v, i) => v * cos(tilt) - b[i] * sin(tilt))
    }
  }

  leaves(twigs, blade)
  connect(objects, stalk, detail)
  return objects
}
