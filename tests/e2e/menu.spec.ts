import { expect, test, type Page } from '@playwright/test'
import { skipIntro } from './helpers'
import { REPORT_URL } from '../../src/site'
import { COURSE_UPDATED, ZOD_VERSION } from '../../src/generated/site-info'

/**
 * The user menu: the record of what this device remembers, and the in-place
 * resets. Storage is seeded directly — the menu's job is showing and
 * forgetting, not earning the entries. Seeding goes through evaluate+reload
 * rather than addInitScript: an init script re-runs on every navigation and
 * would quietly re-seed what a reset just erased.
 */

async function seed(page: Page, entries: Record<string, unknown>): Promise<void> {
  await page.goto('/practice')
  await page.evaluate((pairs) => {
    for (const [key, value] of pairs) localStorage.setItem(key, JSON.stringify(value))
  }, Object.entries(entries))
  await page.reload()
}

async function openMenu(page: Page, tab: 'Keys' | 'Data' | 'About' = 'Keys') {
  await page.getByRole('button', { name: 'Menu' }).click()
  const sheet = page.getByRole('dialog', { name: 'Menu' })
  if (tab !== 'Keys') await sheet.getByRole('tab', { name: tab }).click()
  return sheet
}

test('shows the record and resets course progress for good', async ({ page }) => {
  await skipIntro(page)
  await seed(page, {
    'zodrace:v1:solved': ['a', 'b'],
    'zodrace:v1:draft:x': 'z.string()',
  })

  const sheet = await openMenu(page, 'Data')
  await expect(sheet.getByText('2 of 100 challenges are complete.')).toBeVisible()
  await expect(sheet.getByText('1 draft is saved.')).toBeVisible()

  // the reset asks once, in place
  await sheet.getByRole('button', { name: 'Delete the course progress' }).click()
  await sheet.getByRole('button', { name: /Yes, delete the course progress/ }).click()
  await expect(sheet.getByText('No challenges are complete.')).toBeVisible()

  // and it holds across a reload; the draft was not its to forget
  await page.reload()
  const reopened = await openMenu(page, 'Data')
  await expect(reopened.getByText('No challenges are complete.')).toBeVisible()
  await expect(reopened.getByText('1 draft is saved.')).toBeVisible()
})

test('saying no to the confirm forgets nothing', async ({ page }) => {
  await skipIntro(page)
  await seed(page, { 'zodrace:v1:solved': ['a'] })

  const sheet = await openMenu(page, 'Data')
  await sheet.getByRole('button', { name: 'Delete the course progress' }).click()
  await sheet.getByRole('button', { name: /No, keep the data/ }).click()
  await expect(sheet.getByText('1 of 100 challenges are complete.')).toBeVisible()
})

test('erase everything wipes the record, spares strangers, and reloads', async ({ page }) => {
  await skipIntro(page)
  await seed(page, { 'zodrace:v1:solved': ['a'], unrelated: 'kept' })

  const sheet = await openMenu(page, 'Data')
  await sheet.getByRole('button', { name: 'Delete all data on this device' }).click()
  await sheet.getByRole('button', { name: /Yes, delete all data/ }).click()

  // the wipe reloads the page, which closes the sheet
  await expect(page.getByRole('dialog', { name: 'Menu' })).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => ({
        solved: localStorage.getItem('zodrace:v1:solved'),
        stranger: localStorage.getItem('unrelated'),
      })),
    )
    .toEqual({ solved: null, stranger: '"kept"' })
})

test('keeps the About answers folded away until one is asked for', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/practice')

  const sheet = await openMenu(page, 'About')
  const answer = sheet.getByText(/An AI model wrote the challenges/)

  // no wall of text on opening: the questions are visible, the answers are not
  await expect(sheet.getByText('Who wrote the challenges?')).toBeVisible()
  await expect(answer).toBeHidden()

  await sheet.getByText('Who wrote the challenges?').click()
  await expect(answer).toBeVisible()
  await expect(sheet.getByText(/they are not always correct/)).toBeVisible()
  await expect(sheet.getByRole('link', { name: 'Report an error' })).toHaveCount(
    REPORT_URL === null ? 0 : 1,
  )

  // one answer at a time, so the sheet cannot grow into the wall it avoided
  await sheet.getByText('Does the game send my data?').click()
  await expect(sheet.getByText(/The game sends no data to a server/)).toBeVisible()
  await expect(answer).toBeHidden()
})

test('states the Zod it is written against and when the course last changed', async ({
  page,
}) => {
  await skipIntro(page)
  await page.goto('/practice')

  const sheet = await openMenu(page, 'About')
  await expect(sheet.getByText(`Zod ${ZOD_VERSION}`)).toBeVisible()
  if (COURSE_UPDATED !== null) {
    await expect(sheet.getByText(/The course last changed on \d+ \w+ \d{4}\./)).toBeVisible()
  }
})

test('keeps the three registers on three tabs, and never scrolls', async ({ page }) => {
  await skipIntro(page)
  await seed(page, { 'zodrace:v1:solved': ['a', 'b'] })

  const sheet = await openMenu(page)
  await expect(sheet.getByRole('tab', { name: 'Keys' })).toHaveAttribute('aria-selected', 'true')
  await expect(sheet.getByText('next challenge')).toBeVisible()
  await expect(sheet.getByText('Course')).toHaveCount(0)

  // arrow keys walk the tablist
  await sheet.getByRole('tab', { name: 'Keys' }).press('ArrowRight')
  await expect(sheet.getByRole('tab', { name: 'Data' })).toHaveAttribute('aria-selected', 'true')
  await expect(sheet.getByText('2 of 100 challenges are complete.')).toBeVisible()
  await expect(sheet.getByText('next challenge')).toHaveCount(0)

  // the sheet is the whole answer: a dialog you have to scroll has stopped
  // answering the question you opened it with
  for (const name of ['Keys', 'Data', 'About'] as const) {
    await sheet.getByRole('tab', { name }).click()
    const overflow = await sheet.evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(overflow, `${name} tab overflows the sheet`).toBeLessThanOrEqual(1)
  }
})

test('hints at the zod race until a best run exists', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/practice')

  const sheet = await openMenu(page, 'Data')
  await expect(sheet.getByText(/literally do a zodrace run/)).toBeVisible()
  await expect(sheet.getByText('Zod race')).toHaveCount(0)
})

test('shows the best zod race run instead of the hint once one exists', async ({ page }) => {
  await skipIntro(page)
  await seed(page, { 'zodrace:v1:zodrace-best': { time: 83.4, splits: [20.1, 41.9] } })

  const sheet = await openMenu(page, 'Data')
  await expect(sheet.getByText('Zod race')).toBeVisible()
  await expect(sheet.getByText(/literally/)).toHaveCount(0)

  await sheet.getByRole('button', { name: 'Delete the best zod race time' }).click()
  await sheet.getByRole('button', { name: /Yes, delete the best zod race time/ }).click()
  await expect(sheet.getByText(/literally do a zodrace run/)).toBeVisible()
})
