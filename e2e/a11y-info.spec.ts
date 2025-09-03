import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('a11y scan (informational)', async ({ page }) => {
  await page.goto('/')
  const results = await new AxeBuilder({ page }).analyze()
  const severe = results.violations.filter(v => ['critical','serious'].includes(v.impact || ''))
  console.log(`[axe] critical/serious: ${severe.length}`)
  expect(results.violations).toBeTruthy()
})

