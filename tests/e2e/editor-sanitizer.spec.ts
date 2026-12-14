import { expect, test } from '@playwright/test'
import { setEditorValue, skipIntro } from './helpers'

/**
 * Guards the pnpm override that forces dompurify 3.5.1 under a monaco-editor
 * which hard-pins 3.4.17 (GHSA-hrxw-jjj6-2g2j). Upstream never tested that
 * pairing, and DOMPurify is what Monaco runs its hover and suggest-widget
 * markdown through — so a broken sanitizer shows up as empty docs or a throw,
 * on the two surfaces asserted here and nowhere else.
 *
 * Reaches into Monaco's own class names, which is the usual reason to reject a
 * test. It earns the exception: the thing under test is a version pairing no
 * one upstream supports, so nothing else will notice when it breaks. Remove
 * this file together with the override, once monaco unpins dompurify.
 */
test('monaco renders sanitized hover and suggest docs under the dompurify override', async ({
  page,
}) => {
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await skipIntro(page)
  await page.goto('/practice')
  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')

  // Hover a token and wait for the hover widget to carry type text through
  // DOMPurify. `string` appears in the import line too, so take the one on
  // the schema line.
  const token = page.locator('.view-line', { hasText: 'export const schema' }).getByText('string', {
    exact: true,
  })
  const box = (await token.boundingBox())!
  // nudge in, then settle on the token: monaco opens the hover on a mouse
  // move it actually observes, so a single teleport to the centre can miss
  await page.mouse.move(box.x - 20, box.y + box.height / 2)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 })

  const hover = page.locator('.monaco-hover').first()
  await expect(hover).toBeVisible({ timeout: 20_000 })
  // the sanitizer passed real markup through, not a stripped blank
  await expect(hover).toContainText(/string/i)
  const rendered = await hover.evaluate((el) => el.innerHTML.length)
  expect(rendered).toBeGreaterThan(40)

  // the suggest widget renders its own sanitized markdown
  await page.locator('.view-lines').first().click()
  await page.keyboard.press('Control+Space')
  await expect(page.locator('.suggest-widget')).toBeVisible({ timeout: 20_000 })

  expect(problems).toEqual([])
})
