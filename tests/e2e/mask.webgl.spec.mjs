import { expect, test } from '@playwright/test'
import { PNG } from 'pngjs'

test.use({ viewport: { width: 1864, height: 952 }, reducedMotion: 'no-preference' })

test('на широком экране маска R не обрезает нижнюю и правую части KORNI', async ({ page }) => {
  await page.goto('/')
  const title = page.locator('h1')
  const svg = title.locator('svg')
  const box = await svg.boundingBox()
  // Точки внутри заливки букв в координатах исходных контуров.
  const probes = [
    [25, 135],
    [239, 134],
    [360, 103],
    [545, 135],
    [724, 130],
  ]
  const [x, y] = probes[2]
  const sample = async () => {
    const { width, height, data } = PNG.sync.read(await title.screenshot())
    return probes.map(([u, v]) => {
      const i = 4 * (Math.floor((v * height) / 155) * width + Math.floor((u * width) / 749))
      return Math.min(data[i], data[i + 1], data[i + 2]) > 245
    })
  }
  const intact = probes.map(() => true)
  expect(box.width).toBeGreaterThan(749)
  expect(await sample()).toEqual(intact)
  await page.mouse.move(box.x + (x * box.width) / 749, box.y + (y * box.height) / 155)
  await expect(title).toHaveCSS('mask-image', /dust-field/)
  await expect(svg).toHaveCSS('mask-image', 'none')
  await expect.poll(sample).toEqual([true, true, false, true, true])
  await page.mouse.move(3, 3)
  await expect(title).toHaveCSS('mask-image', 'none')
  expect(await sample()).toEqual(intact)
})
