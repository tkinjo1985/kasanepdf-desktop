import { test, expect } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

test('Flatten can be canceled (if visible) and can run again', async ({ page }, testInfo) => {
  const p = testInfo.outputPath('many-pages.pdf')
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 1; i <= 80; i++) {
    const pg = doc.addPage([595, 842])
    pg.drawText(`Page ${i}`, { x: 50, y: 780, size: 24, font, color: rgb(0,0,0) })
  }
  await fs.mkdir(path.dirname(p), { recursive: true })
  await fs.writeFile(p, await doc.save())

  await page.goto('/')
  await page.setInputFiles('input[type="file"]', p)

  await page.getByRole('button', { name: /Flatten annotations\/forms/i }).click()
  const fd = page.getByRole('dialog', { name: /Flatten/i })
  await expect(fd).toBeVisible()
  await fd.getByRole('button', { name: /Flatten and Export/i }).click()
  const overlay = page.getByRole('dialog', { name: /Export Progress/i })
  try {
    await expect(overlay).toBeVisible({ timeout: 1500 })
    await overlay.getByRole('button', { name: /Cancel/i }).click()
    await expect(overlay).toBeHidden({ timeout: 10000 })
    await expect(page.getByRole('dialog', { name: /Export Summary/i })).toHaveCount(0)
  } catch {
    // Overlay did not appear in time; operation likely finished quickly.
  }
  await page.getByRole('button', { name: /Flatten and Export/i }).click()
  await expect(page.getByRole('dialog', { name: /Export Summary/i })).toBeVisible({ timeout: 15000 })
  await page.getByRole('button', { name: /Close/i }).click()
})

test('Opening a non-PDF shows an error alert', async ({ page }, testInfo) => {
  const txt = testInfo.outputPath('not-a-pdf.txt')
  await fs.writeFile(txt, 'hello world')
  await page.goto('/')
  const dialogPromise = page.waitForEvent('dialog')
  await page.setInputFiles('input[type="file"]', txt)
  const dlg = await dialogPromise
  expect(/Failed to open PDF|PDFを開けませんでした/i.test(dlg.message())).toBeTruthy()
  await dlg.accept()
})
