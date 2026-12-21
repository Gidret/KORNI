import { test, expect } from '@playwright/test'
import { projects } from '../../src/data/projects'
import { estimate, estimates } from '../../src/config/estimates'

for (const [width, height] of [
  [1603, 901],
  [1366, 768],
  [390, 844],
  [375, 667],
]) {
  test.describe('Кейсы при ширине ' + width, () => {
    test.use({ viewport: { width, height }, hasTouch: width < 600, isMobile: width < 600 })
    test('адреса, обновление, схемы, бриф и история', async ({ page }) => {
      const errors: string[] = [],
        requests: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      page.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.url())
      })
      page.on('request', (r) => requests.push(r.url()))
      for (const [i, work] of projects.entries()) {
        const url = '/projects/' + work.id + '/'
        requests.length = 0
        await page.goto(url)
        await page.reload()
        await expect(page.locator('h1')).toHaveText(work.title)
        await expect(page.locator('meta[name=description]')).toHaveAttribute('content', /.{50,}/)
        expect(await page.title()).toContain(work.title)
        await expect(page.locator('.estimate strong')).toHaveText(estimate(estimates[work.id]).price)
        await expect(page.locator('#glass')).toHaveCount(0)
        await page.locator('summary').focus()
        await page.keyboard.press('Enter')
        await expect(page.locator('#tech a')).toHaveCount(0)
        if (work.id === 'hackathon') await expect(page.locator('#tech > p')).toContainText('SQLite')
        const buttons = page.locator('.nodes button')
        for (let n = 0; n < (await buttons.count()); n++) {
          const button = buttons.nth(n)
          if (width < 600) await button.tap()
          else {
            await button.focus()
            await page.keyboard.press('Space')
          }
          await expect(page.locator('#step-' + n)).toBeVisible()
        }
        for (const btn of await page.locator('.shots button').all()) {
          await btn.click()
          await expect
            .poll(() =>
              page.locator('.shots a:visible img').evaluate((img: HTMLImageElement) => img.naturalWidth),
            )
            .toBeGreaterThan(500)
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        ).toBeTruthy()
        await page.locator('#discuss').click()
        const body = page.locator('#brief textarea')
        if (i === 0) {
          await expect(body).toHaveValue(/Хочу сайт/)
          await body.fill('Тестовая задача & план')
        } else await expect(body).toHaveValue('Тестовая задача & план')
        const link = new URL((await page.locator('#tg').getAttribute('href'))!)
        expect(link.origin + link.pathname).toBe('https://t.me/gipertronik')
        expect(link.searchParams.get('text')).toContain(work.title)
        expect(link.searchParams.get('text')).not.toContain('₽')
        await page.keyboard.press('Escape')
        if (work.id === 'hackathon') {
          expect(await page.content()).not.toMatch(/github|парсер|localhost|127\.0\.0\.1/i)
          expect(
            requests.every((url) => new URL(url).origin === new URL(page.url()).origin),
          ).toBeTruthy()
        }
        await page.locator('#back').click()
        await expect(page.locator('.project.active')).toHaveAttribute('data-scene', work.id)
        await expect(page.locator('.project.active .primary')).toBeFocused()
        expect(await page.evaluate(() => scrollY / innerHeight)).toBeCloseTo(i + 1, 2)
        if (width < 600) await page.locator('.active .art').tap()
        else await page.locator('.active .art').click()
        await expect(page.locator('h1')).toHaveText(work.title)
        await page.reload()
        await page.goBack()
        await expect(page.locator('.active .art')).toBeFocused()
        await page.goForward()
        await expect(page.locator('h1')).toHaveText(work.title)
        await page.locator('#back').click()
        await expect(page.locator('.active .art')).toBeFocused()
      }
      expect(errors).toEqual([])
    })
    test('четыре локальных сценария без WebGL и без отправки', async ({ page }) => {
      const external: string[] = []
      page.on('request', (r) => {
        if (r.method() !== 'GET' || new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url())
      })
      const click = async (s: string) =>
        width < 600 ? page.locator(s).first().tap() : page.locator(s).first().click()
      await page.goto('/projects/kod/')
      for (let n = 2; n <= 4; n++) {
        await click('.categories button:nth-child(' + n + ')')
        await expect(page.locator('.agenda button:visible')).toHaveCount(1)
        await click('.agenda button:visible')
        await expect(page.locator('#event')).toBeVisible()
        await click('#event .close')
      }
      await click('.categories button:last-child')
      await expect(page.locator('#empty')).toBeVisible()
      await click('#empty button')
      await expect(page.locator('.agenda button:visible')).toHaveCount(3)
      await click('.spaces button:last-child')
      await expect(page.locator('.rooms img')).toHaveAttribute('src', /installation.webp/)
      await page.goto('/projects/sweetshop/')
      await expect(page.locator('#poster')).toBeVisible()
      await click('#flavors button:nth-child(2)')
      await click('#split')
      await expect(page.locator('#layers')).toBeVisible()
      await expect(page.locator('#product')).toContainText('Лаванда')
      await click('#order')
      await click('#order')
      await click('#plus')
      await expect(page.locator('#count')).toHaveText('2')
      await click('#order')
      await click('#order')
      await expect(page.locator('#cart-copy')).toContainText('очищена')
      await page.fill('#listing', 'Новый десерт')
      await click('#list-product')
      await expect(page.locator('#product')).toHaveText('Новый десерт')
      await page.goto('/projects/hide/')
      await page.fill('#subject', 'Моя первая тема')
      await page.selectOption('#schedule', '18:00')
      await click('#publish')
      await click('.modes button:last-child')
      await expect(page.locator('#status-line')).toHaveText('scheduled')
      await expect(page.locator('#feed')).not.toContainText('Моя первая тема')
      await click('#fast')
      await expect(page.locator('#status-line')).toHaveText('published')
      await expect(page.locator('#feed')).toContainText('Моя первая тема')
      await click('#fast')
      await click('.modes button:first-child')
      await expect(page.locator('#subject')).toHaveValue('Моя первая тема')
      await click('#again')
      await expect(page.locator('#fast')).toBeDisabled()
      await page.goto('/projects/hackathon/')
      await expect(page.locator('.archive article')).toHaveCount(3)
      await expect(page.locator('.archive article').last()).toContainText('Срок регистрации неизвестен')
      await page.selectOption('#source', 'Афиша Б')
      await click('#prizes')
      await expect(page.locator('#cards button')).toHaveCount(1)
      await expect(page.locator('#cards')).toContainText('Город в деталях')
      await click('#clear')
      await click('#collect')
      await expect(page.locator('#stream div')).toHaveCount(4)
      await page.selectOption('#track', 'Фронтенд')
      await click('#free')
      await expect(page.locator('#cards button')).toHaveCount(1)
      await page.selectOption('#due', '2027-03-10')
      await expect(page.locator('#empty')).toBeVisible()
      await click('#empty button')
      await page.selectOption('#track', 'Фронтенд')
      await click('#free')
      await click('[data-open]')
      await click('#save')
      const download = page.waitForEvent('download')
      await click('#calendar')
      const file = await download
      const contents = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8')
      expect(contents).toContain('DTSTART;VALUE=DATE:20270314')
      await click('#contest .close')
      await page.reload()
      await click('#clear')
      await click('#favorites')
      await expect(page.locator('#cards button')).toHaveCount(1)
      await expect(page.locator('#cards')).toContainText('Интерфейс за выходные')
      expect(external).toEqual([])
    })
  })
}
