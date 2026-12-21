import { expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { buildTree } from '../../src/graphics/geometry/RootSystem'
import { buildMesh, stride } from '../../src/graphics/geometry/MeshBuilder'
import { sample } from '../../src/graphics/geometry/Curve'
import { growAt, crownTime } from '../../src/graphics/effects/Growth'
it('интерполирует концы и середину кривой', () => {
  const nodes = [
    [0, 2, 3],
    [1, 5, -2],
    [8, 1, 2],
  ]
  expect(sample(nodes, -1)).toEqual(nodes[0])
  expect(sample(nodes, 0.5)).toEqual(nodes[1])
  expect(sample(nodes, 2)).toEqual(nodes[2])
  expect(sample([[0], [2]], 0.5)).toEqual([1])
})
it('сохраняет время роста оси и верхушки', () => {
  expect(growAt(-1)).toBeCloseTo(1.1905)
  expect(crownTime(29, 29)).toBe(4.0705)
  expect(crownTime(39, 29)).toBeCloseTo(4.778)
})
// Сравниваем независимые построения, общие точки и протяжённость по графу.
it.each([
  [1603, 901],
  [390, 844],
])('связность дерева и повторяемость %i×%i', (width, height) => {
  const tree = () => buildTree(width / height, width < 600)
  const branches = tree()
  const axis = branches.find((b) => b.axis)!
  const forks = branches.filter((b) => b.project)
  expect(forks.map((b) => b.project)).toEqual(['kod', 'sweetshop', 'hide', 'hackathon'])
  expect(new Set(forks.map((b) => b.rows[0].path)).size).toBe(4)
  for (const fork of forks) {
    expect(fork.parent).toBe(axis)
    expect(axis.rows.some((r) => r.o.every((x, i) => Math.abs(x - fork.rows[0].o[i]) < 1e-8))).toBe(true)
    expect(fork.from).toBeGreaterThan(growAt(fork.rows[0].o[1]))
  }
  const [top, bottom] = branches.filter((b) => b.finalShoot)
  expect(branches.filter((b) => b.kind && b.finalShoot)).toHaveLength(16)
  expect(branches.filter((b) => b.capillary).length).toBeGreaterThan(10)
  expect(top.rows[0].o).toEqual(bottom.rows[0].o)
  expect(axis.rows.some((r) => r.o.every((x, i) => Math.abs(x - top.rows[0].o[i]) < 1e-9))).toBe(true)
  for (const b of branches) {
    const first = b.rows[0],
      last = b.rows.at(-1)!
    if (b.detail) {
      expect(
        b.parent!.rows.some(
          (r) =>
            r.o.every((x, i) => Math.abs(x - first.o[i]) < 1e-8) && Math.abs(r.path - first.path) < 1e-7,
        ),
      ).toBe(true)
      expect(last.path).toBeLessThan(first.path)
    } else expect(last.path).toBeGreaterThan(first.path)
    expect(b.rows.every((r) => r.base >= 0 && Math.abs(Math.hypot(...r.b) - 1) < 1e-5)).toBe(true)
  }
  const mesh = buildMesh(branches)
  expect(mesh.vertices.every(Number.isFinite)).toBe(true)
  expect(mesh.vertices.length % stride).toBe(0)
  expect(mesh.batches.length).toBeLessThan(branches.length - 20)
  const fingerprint = (v: Float32Array) => createHash('sha256').update(v).digest('hex')
  expect(fingerprint(mesh.vertices)).toEqual(fingerprint(buildMesh(tree()).vertices))
  expect(buildMesh(branches, 0.56).vertices.length).toBeLessThan(mesh.vertices.length)
})
