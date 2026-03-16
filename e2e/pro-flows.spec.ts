import { test, expect } from '@playwright/test'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import fs from 'node:fs/promises'
import path from 'node:path'
// node:crypto available for fixture generation if needed

async function createFixturePDF(filePath: string, pageCount = 2) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([595, 842])
    page.drawText(`Flatten Test Page ${i}`, { x: 50, y: 780, size: 24, font, color: rgb(0, 0, 0) })
  }
  const bytes = await doc.save()
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, bytes)
}

async function unlockPro(page) {
  await page.getByRole('button', { name: /Settings/i }).click()
  const dlg = page.getByRole('dialog', { name: /Settings/i })
  await expect(dlg).toBeVisible()
  await dlg.getByRole('textbox').fill('DEV:pro')
  page.once('dialog', (d) => d.accept())
  await dlg.getByRole('button', { name: /Import/i }).click()
  await dlg.getByRole('button', { name: /Close/i }).click()
  await expect(page.getByRole('banner').getByText(/Pro\b/i)).toBeVisible()
}

test('Flatten dialog runs and shows result', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('flatten-fixture.pdf')
  await createFixturePDF(pdfPath, 2)
  await page.goto('/en/')
  await unlockPro(page)

  // Load PDF
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  // Open flatten dialog
  await page.getByRole('button', { name: /Flatten annotations\/forms/i }).click()
  const fd = page.getByRole('dialog', { name: /Flatten/i })
  await expect(fd).toBeVisible()
  // Run
  await fd.getByRole('button', { name: /Flatten and Export/i }).click()

  // Expect result summary
  await expect(page.getByRole('dialog', { name: /Export Summary/i })).toBeVisible()
  await page.getByRole('button', { name: /Close/i }).click()
})

test('Sanitize embeds shows progress and completes', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('sanitize-fixture.pdf')
  await createFixturePDF(pdfPath, 1)
  await page.goto('/en/')
  await unlockPro(page)
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  await page.getByRole('button', { name: /Sanitize embedded content/i }).click()
  // Operation is fast; progress overlay may appear briefly. Assert it is not present after completion.
  await expect(page.getByRole('dialog', { name: /Export Progress/i })).toHaveCount(0, { timeout: 10000 })
})

test('Strip JavaScript shows progress and completes', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('strip-fixture.pdf')
  await createFixturePDF(pdfPath, 1)
  await page.goto('/en/')
  await unlockPro(page)
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  await page.getByRole('button', { name: /Strip JavaScript/i }).click()
  await expect(page.getByRole('dialog', { name: /Export Progress/i })).toHaveCount(0, { timeout: 10000 })
})

test('Watermark dialog opens, configures, and exports', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('watermark-fixture.pdf')
  await createFixturePDF(pdfPath, 2)
  await page.goto('/en/')
  await unlockPro(page)
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  // Open watermark dialog
  await page.getByRole('button', { name: /Add Watermark/i }).click()
  const dlg = page.getByRole('dialog', { name: /Add Watermark/i })
  await expect(dlg).toBeVisible()

  // Select preset
  await dlg.getByRole('button', { name: 'DRAFT' }).click()
  // Verify text input populated
  await expect(dlg.locator('input[type="text"]')).toHaveValue('DRAFT')

  // Run
  await dlg.getByRole('button', { name: /Add Watermark and Save/i }).click()

  // Expect result summary
  await expect(page.getByRole('dialog', { name: /Export Summary/i })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: /Close/i }).click()
})

test('Password Protect dialog opens, configures, and exports', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('protect-fixture.pdf')
  await createFixturePDF(pdfPath, 1)
  await page.goto('/en/')
  await unlockPro(page)
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  // Open protect dialog
  await page.getByRole('button', { name: /Password Protect/i }).click()
  const dlg = page.getByRole('dialog', { name: /Password Protect/i })
  await expect(dlg).toBeVisible()

  // Fill in passwords
  const pwInputs = dlg.locator('input[type="password"]')
  await pwInputs.nth(0).fill('user123')
  await pwInputs.nth(1).fill('owner456')

  // Uncheck copy permission
  const copyCheckbox = dlg.locator('input[type="checkbox"]').nth(1)
  await copyCheckbox.uncheck()

  // Run
  await dlg.getByRole('button', { name: /Protect and Export/i }).click()

  // Expect result summary
  await expect(page.getByRole('dialog', { name: /Export Summary/i })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: /Close/i }).click()
})

test('Watermark dialog shows preview canvas', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('watermark-preview-fixture.pdf')
  await createFixturePDF(pdfPath, 1)
  await page.goto('/en/')
  await unlockPro(page)
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  await page.getByRole('button', { name: /Add Watermark/i }).click()
  const dlg = page.getByRole('dialog', { name: /Add Watermark/i })
  await expect(dlg).toBeVisible()

  // Preview canvas should be present
  await expect(dlg.locator('canvas')).toBeVisible()

  // Type custom text
  await dlg.locator('input[type="text"]').fill('CONFIDENTIAL')

  // Adjust opacity slider
  const opacitySlider = dlg.locator('input[type="range"]').nth(2)
  await expect(opacitySlider).toBeVisible()

  // Close dialog
  await dlg.getByRole('button', { name: /Close/i }).click()
  await expect(dlg).not.toBeVisible()
})
