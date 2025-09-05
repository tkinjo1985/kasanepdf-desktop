import { test, expect } from '@playwright/test'

test('entitlements sync across tabs via BroadcastChannel', async ({ browser, baseURL }) => {
  const context = await browser.newContext()
  const page1 = await context.newPage()
  const page2 = await context.newPage()

  // Open two tabs on English route for stable selectors
  await page1.goto('/en/')
  await page2.goto('/en/')

  // App shell loaded
  await expect(page1.getByRole('banner').getByRole('button', { name: /Add Files|ファイル追加/i })).toBeVisible()
  await expect(page2.getByRole('banner').getByRole('button', { name: /Add Files|ファイル追加/i })).toBeVisible()

  // Initially Free on both
  await expect(page1.getByRole('banner').getByText(/Free/i)).toBeVisible()
  await expect(page2.getByRole('banner').getByText(/Free/i)).toBeVisible()

  // Open Settings on page1 and unlock with dev token
  await page1.getByRole('button', { name: /Settings|設定/i }).click()
  const settingsDialog = page1.getByRole('dialog', { name: /Settings|設定/i })
  await expect(settingsDialog).toBeVisible()
  await settingsDialog.getByRole('textbox').fill('DEV:pro')
  page1.once('dialog', d => d.accept())
  await settingsDialog.getByRole('button', { name: /Import|インポート/i }).click()
  // Header should switch to Pro
  await expect(page1.getByRole('banner').getByText(/Pro\b/i)).toBeVisible()

  // Other tab should reflect Pro (BroadcastChannel)
  await expect(page2.getByRole('banner').getByText(/Pro\b/i)).toBeVisible()

  // Pro section title should drop (Locked)
  const proHeading1 = page1.getByRole('heading', { name: /Pro Features(?!.*Locked)|Pro 機能(?!.*ロック)/i })
  await expect(proHeading1).toBeVisible()
  const proHeading2 = page2.getByRole('heading', { name: /Pro Features(?!.*Locked)|Pro 機能(?!.*ロック)/i })
  await expect(proHeading2).toBeVisible()

  // And at least one Pro button should not show the lock glyph anymore on page1
  const flattenBtn = page1.getByRole('button', { name: /Flatten annotations\/forms|注釈\/フォームのフラット化/i })
  await expect(flattenBtn).toBeVisible()
  await expect(flattenBtn).not.toHaveText(/🔒/)
})
