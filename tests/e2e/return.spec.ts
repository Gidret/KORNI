import { test, expect } from '@playwright/test'
import { projects } from '../../src/data/projects'

test.use({ reducedMotion: 'no-preference' })

test('при возврате первый кадр уже показывает выбранную ветвь', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    // pageshow is too late to inspect the incoming view transition snapshot.
    window.addEventListener('pagereveal', async (event) => {
      const scene = document.querySelector<HTMLElement>('section.active')
      const id = scene?.dataset.scene ?? ''
      await event.viewTransition?.finished
      document.documentElement.dataset.firstScene = id
    })
  })
  for (const work of projects) {
    await page.goto('/projects/' + work.id + '/')
    await page.locator('#back').click()
    await expect(page.locator('html')).toHaveAttribute('data-first-scene', work.id)
    await expect(page.locator('.active .primary')).toBeFocused()
  }
  expect(errors).toEqual([])
})
