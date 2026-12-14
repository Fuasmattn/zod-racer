import { expect, test } from '@playwright/test'
import { run, setEditorValue, skipIntro } from './helpers'

/**
 * The service worker's whole promise: the game works with the network gone.
 * Asserting the shell renders would prove almost nothing — the shell is small
 * and obvious. Grading is the real test, because it needs the worker chunk and
 * the 847 kB type-env.json to have been precached too, and those are exactly
 * what a mis-generated manifest would drop.
 */
test('the game still grades with the network cut', async ({ page, context }) => {
  await skipIntro(page)
  await page.goto('/practice')

  // Wait for the worker to finish precaching *and* take control. Going offline
  // before it controls the page would test the network, not the cache.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (navigator.serviceWorker.controller) return
    await new Promise<void>((resolve) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true })
    })
  })

  await context.setOffline(true)
  await page.reload()

  // the shell came out of the cache
  await expect(
    page.getByRole('heading', { name: 'A gate that only lets text through' }),
  ).toBeVisible()

  // and so did the runner and its type environment: a real solve still grades
  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)
  await expect(
    page.getByRole('region', { name: 'Fixture results' }).getByText(/^7 of 7 pass$/),
  ).toBeVisible()
})
