import { test, expect } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

async function createFixturePDF(filePath: string, pageCount = 2) {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= pageCount; i++) {
    const page = doc.addPage([595, 842])
    page.drawText(`Hello PDF page ${i}`, {
      x: 50,
      y: 780,
      size: 24,
      font,
      color: rgb(0, 0, 0),
    })
  }
  const bytes = await doc.save()
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, bytes)
}

test('export all pages shows result dialog', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('fixture-all.pdf')
  await createFixturePDF(pdfPath, 2)
  await page.goto('/')

  // Load fixture via hidden file input
  await page.setInputFiles('input[type="file"]', pdfPath)

  // Wait until preview canvas is visible (document loaded)
  await expect(page.locator('canvas')).toBeVisible()

  // Trigger Export All and expect result dialog
  await page.getByRole('button', { name: /全ページを書き出し|Export All Pages/i }).click()
  await expect(page.getByRole('dialog', { name: /書き出し結果|Export Summary/i })).toBeVisible()
  // Close dialog
  await page.getByRole('button', { name: /閉じる|Close/i }).click()
})

test('extract pages shows result dialog', async ({ page }, testInfo) => {
  const pdfPath = testInfo.outputPath('fixture-extract.pdf')
  await createFixturePDF(pdfPath, 3)
  await page.goto('/')
  await page.setInputFiles('input[type="file"]', pdfPath)
  await expect(page.locator('canvas')).toBeVisible()

  // Enter range "1" in Extract section and run
  const extractHeading = page.getByRole('heading', { name: /抽出|Extract/i })
  const extractSection = extractHeading.locator('xpath=..')
  await extractSection.getByRole('textbox').fill('1')

  await extractSection.getByRole('button', { name: /抽出して保存|Extract and Save/i }).click()
  await expect(page.getByRole('dialog', { name: /書き出し結果|Export Summary/i })).toBeVisible()
  await page.getByRole('button', { name: /閉じる|Close/i }).click()
})

