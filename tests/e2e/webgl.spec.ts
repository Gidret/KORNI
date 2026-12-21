import { expect, test } from '@playwright/test'
test.use({ viewport: { width: 390, height: 844 } })
test('WebGL, выбор листа, потеря контекста, Canvas и восстановление без перезагрузки', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.locator('nav [data-go="services"]').evaluate((b: HTMLButtonElement) => b.click())
  await expect(page.locator('.services.active')).toBeVisible()
  await page.locator('#choices button').nth(4).click()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('#glass')!,
          gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')!
        const program = gl.getParameter(gl.CURRENT_PROGRAM)
        return gl.getUniform(program, gl.getUniformLocation(program, 'selectedLeaf')!)
      }),
    )
    .toBe(4)
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#glass')!
    const ext = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')!).getExtension(
      'WEBGL_lose_context',
    )
    if (!ext) throw Error('Недоступно расширение WEBGL_lose_context')
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 1200), {
      once: true,
    })
    ext.loseContext()
  })
  await expect(page.locator('.fallback')).toBeVisible()
  await expect(page.locator('#glass')).toBeVisible()
  await expect(page.locator('.fallback')).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('#glass')!,
          gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')!
        return !gl.isContextLost() && gl.getError() === 0 && !!gl.getParameter(gl.CURRENT_PROGRAM)
      }),
    )
    .toBe(true)
  await expect(page.locator('#choices [aria-pressed=true]')).toHaveText('Парсер')
  expect(errors).toEqual([])
})
for (const method of ['getShaderParameter', 'getProgramParameter'] as const) {
  test('резервный рендерер при отказе ' + method, async ({ page }) => {
    await page.addInitScript((key) => {
      for (const proto of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype])
        Object.defineProperty(proto, key, { value: () => false })
    }, method)
    await page.goto('/')
    await expect(page.locator('.fallback')).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(() => {
          const c = document.querySelector<HTMLCanvasElement>('.fallback')!
          return c
            .getContext('2d')!
            .getImageData(0, 0, c.width, c.height)
            .data.some((v, i) => i % 4 === 3 && v > 0)
        }),
      )
      .toBe(true)
    await page.locator('.home [data-go]').click()
    await expect(page.locator('.project.active')).toBeVisible()
  })
}
