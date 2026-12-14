import { expect, test } from '@playwright/test'

/**
 * The racer bench at /lab. Whether the ship looks right is judged by eye; this
 * only proves the page draws, every trigger fires without throwing, and the
 * telemetry answers.
 */

test('the bench draws the racer and every trigger runs cleanly', async ({ page }) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await page.goto('/lab')
  const canvas = page.locator('canvas.racer-canvas')
  await expect(canvas).toBeVisible()

  // launched on arrival: it leaves the start line and reaches cruise
  const state = page.locator('.tb-telemetry dd[data-state]')
  await expect(state).toHaveText('cruising', { timeout: 10_000 })

  await page.getByRole('button', { name: /^hit/ }).click()
  await expect(state).toHaveText('hit')
  await expect(page.locator('.tb-marks .hurt')).not.toHaveCount(0)

  await page.getByRole('button', { name: /^boost/ }).click()
  await expect(state).toHaveText('boosting')
  await expect(page.locator('.tb-telemetry')).toContainText('1/5')

  await page.getByRole('button', { name: /^stall/ }).click()
  await expect(state).toHaveText('stalled')

  await page.keyboard.press('l')
  await expect(state).toHaveText('launching')

  await page.keyboard.press('r')
  await expect(state).toHaveText('parked')

  // the blueprint is drawn in the sheet's inks, so a theme flip redraws it
  await page.getByRole('button', { name: /^Switch to/ }).click()
  await page.waitForTimeout(300)

  expect(problems).toEqual([])
})
