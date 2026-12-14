import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { challenges } from '../../src/challenges/index'
import { dailyChallengeId } from '../../src/game/daily'
import { run, setEditorValue, skipIntro } from './helpers'

/**
 * The reference solution for today's challenge, read off disk. Playwright runs
 * under plain Node, so `import.meta.glob` (a Vite transform) is not available
 * here the way it is in the Vitest suites.
 */
function solutionForToday(): string {
  const id = dailyChallengeId(new Date())
  if (!challenges.some((c) => c.id === id)) {
    throw new Error(`today's challenge ${id} is not in the bank`)
  }
  const slug = id.replace(/^t\d-/, '')
  const root = resolve(import.meta.dirname, '../../src/challenges')
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue
    const path = join(root, dir.name, `${slug}.solution.ts`)
    try {
      return readFileSync(path, 'utf8')
    } catch {
      // not in this tier's directory
    }
  }
  throw new Error(`no solution file for ${id}`)
}

test.beforeEach(async ({ page }) => {
  await skipIntro(page)
})

test('solving the daily shows the share card, and copy puts it on the clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/daily')

  await setEditorValue(page, solutionForToday())
  await run(page)

  await expect(page.getByRole('heading', { name: 'Cleared' })).toBeVisible()
  await expect(page.getByText(/1 try|One try/)).toBeVisible()
  await expect(page.getByText(/⚡ 1 day/)).toBeVisible()

  await page.getByRole('button', { name: 'copy result' }).click()
  await expect(page.getByRole('button', { name: 'copied' })).toBeVisible()

  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(clipboard).toMatch(/^Zod Racer #\d+ — \d+:\d{2}, 1 attempt ⚡/)
  expect(clipboard).toContain('🟩')
  // the share string must not carry the answer
  expect(clipboard).not.toContain('z.')
})

test('a run that never compiled does not count toward the shared attempts', async ({ page }) => {
  // Decided in the 2026-12-09 UX review (item 6): a syntax slip is not a
  // wrong schema. It still counts toward the hint unlock, but not the score.
  await page.goto('/daily')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string(')
  await run(page)
  await expect(page.getByText(/does not compile/)).toBeVisible()

  await setEditorValue(page, solutionForToday())
  await run(page)

  await expect(page.getByRole('heading', { name: 'Cleared' })).toBeVisible()
  await expect(page.getByText(/1 try|One try/)).toBeVisible()
})

test('the sheet inverts on a solve', async ({ page }) => {
  await page.goto('/daily')

  await expect(page.locator('html')).not.toHaveAttribute('data-flip', 'on')
  await setEditorValue(page, solutionForToday())
  await run(page)

  await expect(page.locator('html')).toHaveAttribute('data-flip', 'on')
})

test('a solved daily reopens on the share card, and replay does not re-record it', async ({
  page,
}) => {
  await page.goto('/daily')
  await setEditorValue(page, solutionForToday())
  await run(page)
  await expect(page.getByRole('heading', { name: 'Cleared' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Cleared' })).toBeVisible()

  await page.getByRole('button', { name: 'replay just for fun' }).click()
  await expect(page.getByRole('region', { name: 'Your schema' })).toBeVisible()

  await page.reload()
  await expect(page.getByText(/⚡ 1 day/)).toBeVisible()
})

test('the nav pip marks an unsolved daily and clears once it is solved', async ({ page }) => {
  await page.goto('/practice')
  await expect(page.locator('.modes .pip')).toBeVisible()

  await page.goto('/daily')
  await setEditorValue(page, solutionForToday())
  await run(page)
  await expect(page.getByRole('heading', { name: 'Cleared' })).toBeVisible()

  // the pip retires with the solve, not on the next hard reload
  await expect(page.locator('.modes .pip')).toHaveCount(0)

  await page.reload()
  await expect(page.locator('.modes .pip')).toHaveCount(0)
})
