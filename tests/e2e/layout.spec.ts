import { sceneList } from '../../src/config/scenes'
import { test, expect } from '@playwright/test'
const dimensions = [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1440, 900],
  [1603, 901],
  [1920, 1080],
  [2560, 1440],
]
test('11 размеров, все сцены и центры пяти этапов после загрузки шрифтов', async ({ page }) => {
  test.setTimeout(240000)
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of dimensions) {
    await page.setViewportSize({ width, height })
    const result = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      await frame()
      await frame()
      const issues: string[] = [],
        offsets: number[] = []
      const scenes = [...document.querySelectorAll<HTMLElement>('main section')]
      for (const [i, section] of scenes.entries()) {
        scrollTo(
          0,
          Math.round((i * (document.documentElement.scrollHeight - innerHeight)) / (scenes.length - 1)),
        )
        await frame()
        await frame()
        const id = section.dataset.scene
        if (section.inert || !section.classList.contains('active')) issues.push(id + ' inactive')
        if (document.documentElement.scrollWidth > innerWidth) issues.push(id + ' horizontal scroll')
        for (const e of section.querySelectorAll<HTMLElement>(
          'h1,h2,button,a,input,select,summary,p,dd',
        )) {
          if (!e.getClientRects().length || e.matches('details:not([open]) p')) continue
          const r = e.getBoundingClientRect()
          let scrollable = false
          for (let el = e.parentElement; el && el !== document.body; el = el.parentElement) {
            if (getComputedStyle(el).overflowY === 'auto' && el.scrollHeight > el.clientHeight)
              scrollable = true
          }
          if (
            r.left < -0.6 ||
            r.right > innerWidth + 0.6 ||
            (!scrollable && (r.top < -0.6 || r.bottom > innerHeight + 0.6))
          )
            issues.push(id + ' bounds ' + e.tagName + ' ' + e.innerText.slice(0, 18))
          if (
            !scrollable &&
            e.matches('button,a,input,select,summary') &&
            !e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
          )
            issues.push(id + ' covered ' + e.innerText.slice(0, 18))
        }
        if (id === 'process') {
          const track = document.querySelector<HTMLElement>('#steps')!
          for (const button of track.querySelectorAll('button')) {
            button.click()
            const css = getComputedStyle(track, '::after')
            if (css.display === 'none') continue
            const dot = button.querySelector('.dot')!.getBoundingClientRect()
            offsets.push(
              Math.abs(
                track.getBoundingClientRect().left +
                  parseFloat(css.left) +
                  parseFloat(css.width) * new DOMMatrixReadOnly(css.transform).a -
                  dot.left -
                  dot.width / 2,
              ),
            )
          }
        }
      }
      return { issues, offsets, count: scenes.length }
    })
    console.log(width, height, result.issues, 'max px', Math.max(0, ...result.offsets))
    expect.soft(result.count).toBe(sceneList().length)
    expect.soft(result.issues, width + '×' + height).toEqual([])
    expect.soft(result.offsets).toHaveLength(width > 760 ? 5 : 0)
    expect.soft(Math.max(0, ...result.offsets)).toBeLessThan(0.02)
  }
})
