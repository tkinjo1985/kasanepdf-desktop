import { test, expect } from '@playwright/test'

test('loads app shell', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/kasanepdf/i)
  await expect(page.getByRole('button', { name: /ファイル追加|Add Files/i })).toBeVisible()
  await expect(page.getByRole('main')).toBeVisible()
})

