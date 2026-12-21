import type { Quality } from '../../config/visual'
import { particles as cfg, budgets } from './ParticleConfig'
export interface Cloud {
  x: Float32Array
  y: Float32Array
  seed: Float32Array
  count: number
  spacing: number
}
// Path2D использует исходную командную строку path и правило заливки каждого контура.
// Разбиение по столбцам позволяет находить только затронутую полосу бинарным поиском.
export function describeSVG(svg: SVGSVGElement, width: number, height: number, tier: Quality) {
  const { width: w, height: h } = svg.viewBox.baseVal
  return {
    width,
    height,
    dpr: Math.min(2, Math.max(devicePixelRatio, 1.5)),
    box: { width: w, height: h },
    paths: Array.from(svg.querySelectorAll('path'), (p) => ({
      d: p.getAttribute('d')!,
      evenodd: p.getAttribute('fill-rule') === 'evenodd',
    })),
    limit: Math.min(cfg.count, budgets[tier]),
    density: cfg.density,
    initialSeed: cfg.seed,
  }
}
export type Shape = ReturnType<typeof describeSVG>
export function sampleSVG(
  { width, height, dpr, box, paths, limit, density, initialSeed }: Shape,
  canvas: HTMLCanvasElement | OffscreenCanvas,
): Cloud {
  canvas.width = Math.ceil(width * dpr)
  canvas.height = Math.ceil(height * dpr)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.setTransform(canvas.width / box.width, 0, 0, canvas.height / box.height, 0, 0)
  for (const path of paths) {
    ctx.fill(new Path2D(path.d), path.evenodd ? 'evenodd' : 'nonzero')
  }
  const mask = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  let filled = 0
  for (let i = 3; i < mask.length; i += 4) filled += mask[i] / 255
  const area = (filled * width * height) / (canvas.width * canvas.height)
  const target = Math.min(limit, Math.max(10500, area * density * 0.84 * Math.min(1.4, dpr)))
  const spacing = Math.sqrt(area / target)
  const capacity = Math.ceil(target * 1.07 + 100)
  const x = new Float32Array(capacity),
    y = new Float32Array(capacity),
    seed = new Float32Array(capacity)
  let random = initialSeed || 1,
    count = 0
  const unit = () => {
    random = (random * 16807) % 2147483647
    return random / 2147483647
  }
  for (let u = 0; u < width; u += spacing)
    for (let v = 0; v < height; v += spacing) {
      const a = u + spacing * (0.04 + 0.92 * unit()),
        b = v + spacing * (0.04 + 0.92 * unit())
      if (a >= width || b >= height) continue
      const k =
        Math.floor((b * canvas.height) / height) * canvas.width + Math.floor((a * canvas.width) / width)
      if (mask[k * 4 + 3] / 255 <= unit() || count === capacity) continue
      x[count] = a
      y[count] = b
      seed[count++] = unit()
    }
  return { x, y, seed, count, spacing }
}
