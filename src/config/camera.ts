import { smooth } from '../utils/math'
// Позиция и цель задают небольшие поправки в долях кадра поверх исходной траектории.
function shot(
  phase: number,
  x: number,
  y: number,
  target: number,
  zoom: number,
  rotation: number,
  parallax: number,
  focus: number,
  duration: number,
) {
  return { phase, position: [x, y], target, zoom, rotation, parallax, focus, duration, easing: smooth }
}
export const shots = [
  shot(0, 0, 0, 0, 1, 0, 0.025, 1, 0.65),
  shot(1, -0.002, 0, 0.18, 1.016, -0.012, 0.046, 1.06, 0.7),
  shot(2, 0.003, -0.002, -0.16, 1.012, 0.016, 0.042, 1.04, 0.68),
  shot(2.44, 0, 0, 0, 1.005, 0.005, 0.024, 1, 0.48),
  shot(3, 0, 0, 0.12, 1.012, -0.012, 0.034, 1.05, 0.6),
  shot(3.33, 0, 0.001, 0, 1.004, 0, 0.022, 1, 0.55),
  shot(3.72, 0, 0, 0, 1, 0.008, 0.018, 1, 0.6),
  shot(3.9, 0, 0, 0, 1, 0.002, 0.008, 1, 0.7),
  shot(4, -0.001, 0.002, 0.14, 1.012, 0.011, 0.028, 1.06, 0.67),
  shot(5, 0, 0, 0, 1, 0, 0.018, 1, 0.85),
]
