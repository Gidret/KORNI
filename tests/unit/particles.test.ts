import { it, expect } from 'vitest'
import { ParticleSimulation, type Field } from '../../src/graphics/particles/ParticleSimulation'
import { QualityController } from '../../src/graphics/renderer/Quality'
import { Spring } from '../../src/graphics/camera/Camera'
function simulation() {
  const x = new Float32Array([12, 100, 192, 306, 500, 900])
  return new ParticleSimulation({
    x,
    y: new Float32Array(x.length).fill(54),
    count: x.length,
    seed: new Float32Array([0.12, 0.4, 0.1, 0.6, 0.89, 0.71]),
    spacing: 1,
  })
}
const field: Field = { x: 202, y: 64, lastX: 202, lastY: 64, radius: 99, power: 1, vx: 0, vy: 0 }
it.each([30, 60, 120, 144])('реакция, удержание, новый импульс и покой при %i Гц', (fps) => {
  const sim = simulation()
  for (let i = 0; i < fps / 2; i++) sim.step(field, 1 / fps, i / fps, 1)
  expect(sim.size).toBe(1)
  const dx = sim.motion[12],
    dy = sim.motion[13]
  expect(Math.hypot(dx, dy)).toBeGreaterThan(30)
  expect(Math.hypot(dx, dy)).toBeLessThan(68)
  const exit = { ...field, power: 0 }
  sim.step(exit, 1 / fps, 0.5, 1)
  sim.step(field, 1 / fps, 0.54, 1)
  expect(sim.size).toBeGreaterThan(0)
  for (let i = 0; i < fps; i++) sim.step(exit, 1 / fps, 0.55 + i / fps, 1)
  expect(sim.size).toBe(0)
  expect(sim.motion.every((v) => v === 0)).toBe(true)
})
it('быстрый проход активирует промежуточные частицы, не затрагивает соседний участок', () => {
  const sim = simulation()
  sim.step({ ...field, lastX: 0, x: 540, vx: 2000 }, 0.016, 1, 1)
  expect(sim.size).toBe(5)
  expect(sim.awake[5]).toBe(0)
  sim.reset()
  expect(sim.size).toBe(0)
})
it('не меняет качество по одиночному выбросу и поднимает его только после устойчивого запаса', () => {
  const quality = new QualityController()
  quality.sample(0.06)
  expect(quality.level).toBe('high')
  for (let i = 0; i < 50; i++) quality.sample(0.05)
  expect(quality.level).toBe('medium')
  for (let i = 0; i < 120; i++) quality.sample(0.05)
  expect(quality.level).toBe('low')
  for (let i = 0; i < 120; i++) quality.sample(0.012)
  expect(quality.level).toBe('low')
  for (let i = 0; i < 1000; i++) quality.sample(0.012)
  expect(quality.level).toBe('high')
})
it('пружина успокаивается при смене направления даже на редких кадрах', () => {
  const spring = new Spring()
  for (const target of [1, -1, 0]) for (let i = 0; i < 30; i++) spring.step(target, 0.06)
  expect(Math.abs(spring.value)).toBeLessThan(0.001)
})
