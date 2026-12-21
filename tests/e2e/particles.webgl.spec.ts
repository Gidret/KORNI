import { test, expect, type Page } from '@playwright/test'

test.use({ viewport: { width: 840, height: 540 }, reducedMotion: 'no-preference' })
const active = (page: Page) =>
  page.locator('h1').evaluate((s) => s.style.maskImage.includes('dust-field'))
async function init(page: Page) {
  await page.addInitScript(() => {
    const samples = { dust: 0, triangles: 0, active: 0, feedback: 0 }
    Object.assign(window, { samples })
    const begin = WebGL2RenderingContext.prototype.beginTransformFeedback
    WebGL2RenderingContext.prototype.beginTransformFeedback = function (mode) {
      samples.feedback++
      return begin.call(this, mode)
    }
    for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
      const native = proto.drawArrays
      proto.drawArrays = function (
        this: WebGLRenderingContext,
        mode: number,
        first: number,
        count: number,
      ) {
        if (mode === this.POINTS) {
          samples.dust++
          samples.active = count
        } else samples.triangles++
        return native.call(this, mode, first, count)
      }
    }
  })
  await page.goto('/')
  await page.waitForFunction(() => Reflect.get(window, 'samples').triangles > 0)
  await expect(page.locator('[data-tools]')).toHaveCount(0)
}
test('пять букв, края, просвет O, реверс, выход, восстановление, прокрутка и масштаб', async ({
  page,
  context,
}) => {
  test.setTimeout(160000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await init(page)
  const title = page.locator('h1 svg')
  const original = await title.evaluate((svg) =>
    Array.from(svg.querySelectorAll('path'), (p) => p.getAttribute('d')),
  )
  const frame = await title.boundingBox()
  const move = async (u: number, y = 0.5) =>
    page.mouse.move(frame!.x + frame!.width * u, frame!.y + frame!.height * y)
  for (const u of [0.032, 0.23, 0.48, 0.73, 0.967, 0.01, 0.319]) {
    const before = await page.evaluate(() => Reflect.get(window, 'samples').dust)
    await move(u)
    // A previous GPU draw can complete while the pointer is moving. Check the
    // new draw and the SVG mask in the same frame, after the input is consumed.
    await page.waitForFunction(
      (previous) =>
        Reflect.get(window, 'samples').dust > previous &&
        document.querySelector('h1')!.style.maskImage.includes('dust-field'),
      before,
    )
  }
  expect(await page.evaluate(() => Reflect.get(window, 'samples').feedback)).toBeGreaterThan(0)
  await move(0.9)
  await move(0.13)
  await move(0.47)
  await page.evaluate(() => document.dispatchEvent(new PointerEvent('pointerleave')))
  await expect.poll(() => active(page)).toBe(false)
  const stopped = await page.evaluate(() => Reflect.get(window, 'samples').dust)
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  expect(await page.evaluate(() => Reflect.get(window, 'samples').dust)).toBe(stopped)
  await move(0.48)
  await expect.poll(() => active(page)).toBe(true)
  await page.mouse.move(2, 3)
  await move(0.385)
  await expect.poll(() => active(page)).toBe(true)
  await page.evaluate(() => scrollTo(0, innerHeight))
  await expect(page.locator('.project.active')).toBeVisible()
  await expect.poll(() => active(page)).toBe(false)
  await page.evaluate(() => scrollTo(0, 0))
  await expect(page.locator('.home.active')).toBeVisible()
  expect(await active(page)).toBe(false)
  await page.setViewportSize({ width: 720, height: 600 })
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.25 })
  const r = await title.boundingBox()
  await page.mouse.move(r!.x + r!.width * 0.027, r!.y + r!.height * 0.42)
  await expect.poll(() => active(page)).toBe(true)
  await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(() => active(page)).toBe(false)
  await move(0.23)
  await expect(page.locator('h1')).toHaveCSS('mask-image', 'none')
  expect(
    await title.evaluate((svg) => Array.from(svg.querySelectorAll('path'), (p) => p.getAttribute('d'))),
  ).toEqual(original)
  expect(errors).toEqual([])
})
test('WebGL 1 сохраняет взаимодействие с буквами без transform feedback', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...rest: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(get, this, [type, ...rest])
      },
    })
  })
  await init(page)
  const r = await page.locator('h1 svg').boundingBox()
  await page.mouse.move(r!.x + r!.width * 0.48, r!.y + r!.height * 0.5)
  await expect.poll(() => active(page)).toBe(true)
  await page.waitForFunction(() => Reflect.get(window, 'samples').dust > 0)
  expect(await page.evaluate(() => Reflect.get(window, 'samples').feedback)).toBe(0)
  await page.mouse.move(1, 1)
  await expect.poll(() => active(page)).toBe(false)
})
test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('касание, уход пальца и жест прокрутки', async ({ page, context }) => {
    await init(page)
    const session = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchEnd' | 'touchMove', y: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: 143, y }],
      })
    await touch('touchStart', 325)
    await expect.poll(() => active(page)).toBe(true)
    await touch('touchEnd', 325)
    await expect.poll(() => active(page)).toBe(false)
    await touch('touchStart', 325)
    for (const y of [270, 210, 155, 100, 28]) await touch('touchMove', y)
    await touch('touchEnd', 28)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20)
    await expect.poll(() => active(page)).toBe(false)
  })
})
