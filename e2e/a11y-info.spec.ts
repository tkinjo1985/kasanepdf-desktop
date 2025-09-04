import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('a11y scan (informational)', async ({ page }) => {
  await page.goto('/')
  const results = await new AxeBuilder({ page }).analyze()
  const severe = results.violations.filter(v => ['critical','serious'].includes(v.impact || ''))
  console.log(`[axe] critical/serious: ${severe.length}`)
  for (const v of severe) {
    console.log(`— [axe] ${v.impact} ${v.id}: ${v.help}`)
    if (v.description) console.log(`    desc: ${v.description}`)
    for (const node of v.nodes.slice(0, 5)) {
      const target = Array.isArray(node.target) ? node.target.join(' ') : String(node.target)
      console.log(`    node: ${target}`)
      if (node.failureSummary) console.log(`    failure: ${node.failureSummary}`)
    }
  }
  expect(results.violations).toBeTruthy()
})

