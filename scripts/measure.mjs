import { memoryCycles } from './memory.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import { withSite } from './browser.mjs'
import { profile } from './profile.mjs'
await withSite(async (browser, url) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const result = await profile(page, process.env.PROFILE_URL || url)
  result.memoryCycles = await memoryCycles(page)
  console.log(result)
  mkdirSync('test-results', { recursive: true })
  writeFileSync('test-results/profile.json', JSON.stringify(result, null, 2))
  await page.close()
})
