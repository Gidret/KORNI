import { it, expect } from 'vitest'
import { estimate, estimates } from '../../src/config/estimates'
it.each([
  ['kod', 40, 60, 2, 3],
  ['sweetshop', 120, 180, 6, 9],
  ['hide', 140, 200, 7, 10],
  ['hackathon', 80, 120, 4, 6],
] as const)('оценка %s', (id, min, max, a, b) => {
  const plan = estimates[id]
  const quote = estimate(plan)
  expect(quote.hours).toEqual([min, max])
  expect(quote.price.replace(/\s/g, '')).toBe(min + '000–' + max + '000₽')
  expect(quote.duration.split(' ')[0]).toBe(a + '–' + b)
  expect(estimate(plan, { hourly: 500, hoursPerWeek: 10 }).duration.split(' ')[0]).toBe(
    a * 2 + '–' + b * 2,
  )
  expect(estimate({ ...plan, onRequest: true }).price).toBe('По запросу')
})
