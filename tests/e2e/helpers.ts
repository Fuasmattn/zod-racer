import type { Page } from '@playwright/test'

/**
 * Monaco 0.58 takes keyboard input through an EditContext, not a focusable
 * textarea, so the usual `fill()` does nothing and synthetic select-all-and-type
 * appends instead of replacing. Writing the model through the handle the editor
 * publishes on mount is both reliable and honest about what is under test here:
 * the grading pipeline, not Monaco's own input handling.
 */
export async function setEditorValue(page: Page, source: string): Promise<void> {
  await page.locator('.monaco-editor').first().waitFor({ state: 'visible' })
  await page.waitForFunction(() => Boolean(window.zodRaceEditor))
  await page.evaluate((next) => {
    window.zodRaceEditor?.setValue(next)
  }, source)
  // The buffer flows back out through React state; wait for that render before
  // clicking run, or run grades the source that was there before. Monaco paints
  // every space as a non-breaking space, so normalise before comparing.
  await page.waitForFunction(
    (expected) =>
      (document.querySelector('.view-lines')?.textContent ?? '')
        .replace(/\u00a0/gu, ' ')
        .includes(expected),
    source.split('\n')[0]!,
  )
}

export async function run(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^run/ }).click()
}

/** Skip the first-visit start screen and coach marks. */
export async function skipIntro(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('zodrace:v1:seen-intro', 'true')
  })
}
