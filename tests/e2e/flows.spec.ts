import { test, expect, type Page } from '@playwright/test'
import { services } from '../../src/data/services'
import { stages } from '../../src/data/stages'
import { questions } from '../../src/data/faq'
import { sceneList } from '../../src/config/scenes'

const scenes = sceneList()
async function current(page: Page, id: string) {
  await expect(page.locator('section.active')).toHaveAttribute('data-scene', id)
  await expect(page.locator('#map span').first()).toHaveText(
    String(scenes.findIndex((s) => s.id === id) + 1).padStart(2, '0'),
  )
}
async function go(page: Page, id: string) {
  await page.locator('#map').click()
  await expect(page.locator('#panel .options button')).toHaveCount(scenes.length)
  await page
    .locator('#panel .options button')
    .nth(scenes.findIndex((s) => s.id === id))
    .click()
  await current(page, id)
}
const pageErrors = new WeakMap<Page, string[]>()
test.afterEach(({ page }) => {
  expect(pageErrors.get(page)).toEqual([])
})
test.beforeEach(async ({ page, context }) => {
  const errors: string[] = []
  pageErrors.set(page, errors)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await context.route('**/*', (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue()
    errors.push('Внешний запрос ' + route.request().url())
    return route.abort()
  })
  await page.goto('/')
  await current(page, 'hero')
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.fallback')).toBeVisible()
})

test('двенадцать сцен, стрелки, счётчик и возврат', async ({ page }) => {
  await expect(page.locator('h1')).toHaveAccessibleName('KORNI')
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  for (const scene of scenes.slice(1)) {
    await page.keyboard.press('PageDown')
    await current(page, scene.id)
  }
  await expect(page.locator('#forward')).toHaveText('К началу')
  await page.locator('#forward').click()
  await current(page, 'hero')
  await page.locator('.home [data-go]').click()
  await current(page, 'kod')
  await page.keyboard.press('ArrowUp')
  await current(page, 'hero')
  await go(page, 'about')
  await page.getByRole('button', { name: 'Выбрать услугу' }).click()
  await current(page, 'services')
  await page.locator('.brand').click()
  await current(page, 'hero')
})
test('четыре отдельных кейса и эксперимент SIGNAL', async ({ page }) => {
  for (const [i, scene] of scenes.filter((s) => s.project).entries()) {
    await go(page, scene.id)
    await expect(page.locator('#status')).toContainText('0' + (i + 1) + '/04')
    const cta = page.locator('section.active .primary')
    await cta.click()
    await expect(page.locator('h1')).toHaveText(scene.project!.title)
    await expect(page.locator('#glass')).toHaveCount(0)
    await page.locator('#back').click()
    await current(page, scene.id)
    await expect(cta).toBeFocused()
    await page.locator('section.active .art').click()
    await expect(page.locator('h1')).toHaveText(scene.project!.title)
    await page.goBack()
    await current(page, scene.id)
    await expect(page.locator('section.active .art')).toBeFocused()
  }
  await go(page, 'about')
  const open = page.getByRole('button', { name: 'Эксперимент SIGNAL' })
  await open.click()
  await expect(page.locator('#panel h2')).toHaveText('SIGNAL')
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
  await open.click()
  await page.locator('#panel .primary').click()
  await expect(page.locator('#kind')).toHaveValue('design')
  await page.mouse.click(2, 2)
  await expect(page.locator('dialog')).toBeHidden()
})
test('демонстрация, услуги, подбор и этапы', async ({ page }) => {
  await go(page, 'automation')
  for (const n of [1, 2]) {
    await page.locator('#simulate').click()
    await expect(page.locator('#notice')).toContainText('Новая запись №' + n)
    await expect(page.locator('#row')).toContainText('Заявка №' + n)
  }
  await page.locator('[data-order]').click()
  await expect(page.locator('#kind')).toHaveValue('automation')
  await page.locator('.close').click()
  await go(page, 'services')
  for (const s of services) {
    await page.locator('#choices').getByText(s.name, { exact: true }).click()
    await expect(page.locator('#desc')).toHaveText(s.description)
    await expect(page.locator('#output')).toHaveText(s.result)
    await expect(page.locator('#needs')).toHaveText(s.needs)
  }
  await page.locator('#matcher').click()
  await page.locator('#panel .options button').nth(3).click()
  await expect(page.locator('#choices [aria-pressed=true]')).toHaveText('Telegram-бот')
  await page.locator('#matcher').click()
  await page.locator('#panel .link').click()
  await expect(page.locator('#kind')).toHaveValue('-1')
  await page.keyboard.press('Escape')
  await go(page, 'process')
  for (const [i, s] of stages.entries()) {
    await page.locator('#steps button').nth(i).click()
    await expect(page.locator('#me')).toHaveText(s.me)
    await expect(page.locator('#you')).toHaveText(s.you)
  }
})
test('списки, FAQ, валидация, перенос материалов, черновик и буфер', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.locator('.intro [data-brief]').click()
  await expect(page.locator('#kind')).toHaveValue('-1')
  await page.locator('#tg').click()
  await expect(page.locator('textarea')).toBeFocused()
  await expect(page.locator('#feedback')).toHaveText('Опишите задачу в двух словах.')
  await page.keyboard.press('Escape')
  await go(page, 'preparation')
  for (const s of services) {
    await page.locator('#prepType').selectOption(s.id)
    await expect(page.locator('#checklist span')).toHaveText(s.list)
    await page.locator('#checklist input').first().check()
    await expect(page.locator('#num')).toHaveText('1 / 3')
  }
  await page.locator('#prepType').selectOption('website')
  await expect(page.locator('#checklist input').first()).toBeChecked()
  await page.locator('#checklist input').last().check()
  await page.locator('.prep [data-brief]').click()
  await page.locator('textarea').fill('Нужен сайт & запись + фото\nПример <b>без HTML</b>.')
  await page.locator('#extra input').first().fill('май')
  await page.locator('#extra input').last().fill('50 000 ₽')
  const expected = [
    'Здравствуйте, Ярослав!',
    'Интересует услуга «Сайт под ключ».',
    'Нужен сайт & запись + фото',
    'Пример <b>без HTML</b>.',
    'Уже есть — Описание бизнеса и аудитории, Примеры сайтов, которые нравятся',
    'Желаемый срок — май',
    'Бюджет — 50 000 ₽',
  ].join('\n')
  await page.locator('.close').click()
  await page.locator('.prep [data-go]').click()
  await current(page, 'faq')
  for (const [i, q] of questions.entries()) {
    const d = page.locator('#faqs details').nth(i)
    if (i) await d.locator('summary').click()
    await expect(d.locator('p')).toHaveText(
      typeof q.answer === 'string' ? q.answer : q.answer(services[0]),
    )
    await expect(page.locator('details[open]')).toHaveCount(1)
  }
  await page.locator('.faq [data-brief]').click()
  const url = new URL((await page.locator('#tg').getAttribute('href'))!)
  expect(url.origin + url.pathname).toBe('https://t.me/gipertronik')
  expect(url.searchParams.get('text')).toBe(expected)
  await page.locator('#copy').click()
  await expect(page.locator('#feedback')).toContainText('скопирована')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
  expect(context.pages()).toHaveLength(1)
})
test('ручное копирование, если Clipboard API и execCommand запрещены', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  })
  await page.locator('.intro [data-brief]').click()
  await page.locator('textarea').fill('Пример задачи')
  await page.locator('#copy').click()
  await expect(page.locator('#feedback')).toContainText('вручную')
  await expect(page.locator('textarea[readonly]')).toHaveValue(/Помогите выбрать услугу/)
})
test('скролл колесом в обе стороны и штатная доводка', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const height = page.viewportSize()!.height
  await page.mouse.move(30, 300)
  await page.mouse.wheel(0, height * 1.21)
  await expect.poll(() => page.evaluate(() => scrollY / innerHeight)).toBeCloseTo(2, 2)
  await page.mouse.wheel(0, -height * 0.24)
  await expect.poll(() => page.evaluate(() => scrollY / innerHeight)).toBeCloseTo(1, 2)
  await current(page, 'kod')
})
test.describe('телефон', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('сенсорная прокрутка вперёд и назад, закрытие меню клавишей', async ({ page, context }) => {
    const session = await context.newCDPSession(page)
    async function swipe(from: number, to: number) {
      const dispatch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: 170, y }],
        })
      await dispatch('touchStart', from)
      for (let i = 1; i <= 10; i++) await dispatch('touchMove', from + ((to - from) * i) / 10)
      // Перед отпусканием палец останавливается, чтобы инерция не пропустила экран.
      await page.waitForTimeout(180)
      await dispatch('touchEnd', to)
    }
    await swipe(765, 60)
    await current(page, 'kod')
    await swipe(60, 765)
    await current(page, 'hero')
    await page.locator('#menu').tap()
    await page.keyboard.press('PageDown')
    await current(page, 'kod')
    await expect(page.locator('#menu')).toHaveAttribute('aria-expanded', 'false')
  })
  test('меню, тап, смена ориентации и динамической высоты', async ({ page }) => {
    await page.locator('#menu').tap()
    await expect(page.locator('#menu')).toHaveAttribute('aria-expanded', 'true')
    await page.locator('nav [data-go=services]').tap()
    await expect(page.locator('nav')).toBeHidden()
    await current(page, 'services')
    await page.locator('#pick').tap()
    await page.locator('.close').tap()
    for (const [width, height] of [
      [390, 757],
      [844, 390],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height })
      await go(page, 'contact')
      await expect(page.locator('.end [data-brief]')).toBeInViewport()
      await page.locator('#forward').tap()
      await current(page, 'hero')
    }
  })
})
