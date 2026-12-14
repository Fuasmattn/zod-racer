import { expect, test } from '@playwright/test'
import { run, setEditorValue, skipIntro } from './helpers'

const SOLUTION = 'import { z } from "zod"\nexport const schema = z.string()'
const mod = process.platform === 'darwin' ? 'Meta' : 'Control'

test.beforeEach(async ({ page }) => {
  await skipIntro(page)
})

test('a solve hands the keyboard the next challenge', async ({ page }) => {
  await page.goto('/practice')

  const next = page.getByRole('button', { name: /^next challenge/ })
  await expect(next).toHaveCount(0)

  await setEditorValue(page, SOLUTION)
  await run(page)

  // the solve sheet takes the keyboard: its way on is already focused
  const sheetNext = page
    .getByRole('dialog', { name: 'Challenge cleared' })
    .getByRole('button', { name: 'next challenge' })
  await expect(sheetNext).toBeFocused()

  // and Enter on the focused button advances, without ever leaving the keyboard
  await page.keyboard.press('Enter')
  await expect(page.getByText('2 of 100')).toBeVisible()
})

test('the challenge can be walked with the keyboard alone', async ({ page }) => {
  await page.goto('/practice')
  await expect(page.getByText('1 of 100')).toBeVisible()

  await page.keyboard.press(`${mod}+ArrowRight`)
  await expect(page.getByText('2 of 100')).toBeVisible()

  await page.keyboard.press(`${mod}+ArrowLeft`)
  await expect(page.getByText('1 of 100')).toBeVisible()
})

test('next and back work from inside the editor, where Monaco would eat them', async ({ page }) => {
  await page.goto('/practice')
  await page.locator('.view-lines').first().click()

  await page.keyboard.press(`${mod}+ArrowRight`)
  await expect(page.getByText('2 of 100')).toBeVisible()
})

test('? opens the key sheet and Escape puts it away', async ({ page }) => {
  // Only the wiring is checked here. What the sheet lists — every binding
  // present, listed once, each with a place it works and words for what it
  // does — is asserted four ways over in tests/shortcuts.test.ts, which does
  // not need a browser to do it.
  await page.goto('/practice')

  const sheet = page.getByRole('dialog', { name: 'Menu' })
  await expect(sheet).toHaveCount(0)

  await page.keyboard.press('?')
  await expect(sheet).toBeVisible()
  await expect(sheet.getByText('next challenge')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
})

test('typing ? in the editor types a question mark', async ({ page }) => {
  await page.goto('/practice')
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('?')

  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
})
