import { expect, test } from '@playwright/test'
import { skipIntro } from './helpers'

test('the root path is the title screen, and start leads into practice', async ({ page }) => {
  await page.goto('/')

  // the sheet opens on the instruction, not the name — the name is the mark
  // in the masthead, and saying it twice said nothing twice
  await expect(page.locator('.start h1')).toHaveText('Practice Zod by writing it.')
  await expect(page.locator('.wordmark')).toHaveText('zod.racer()')
  await expect(page.getByRole('button', { name: 'start' })).toBeVisible()
  await expect(page.getByRole('button', { name: /played before/ })).toBeVisible()

  // the band carries the course and the count; the sheet says what is next
  await expect(page.getByRole('region', { name: 'Course progress' })).toBeVisible()
  await expect(page.locator('.track .racer')).toHaveText(/0\s*of 100 solved/)
  await expect(page.locator('.start-readout')).toHaveText(/day 1 —/)

  await page.getByRole('button', { name: 'start' }).click()

  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.locator('.start')).toHaveCount(0)
})

test('the band holds still and the ship flies across when you walk into a challenge', async ({
  page,
}) => {
  // The whole point of hanging them off the shell: navigating changes the
  // sheet above them, the band not at all, and the ship by travelling.
  await skipIntro(page)
  await page.goto('/')

  const band = page.locator('.track')
  const lane = page.locator('.racer-lane')
  const canvas = page.locator('.racer-lane canvas')
  const scroller = page.locator('.track-scroll')
  await expect(canvas).toBeVisible()

  // marked so a rebuilt canvas is recognisable as one
  await canvas.evaluate((el) => el.setAttribute('data-same', 'yes'))

  const before = {
    band: await band.boundingBox(),
    lane: await lane.boundingBox(),
    at: await scroller.evaluate((el) => el.scrollLeft),
  }

  await page.getByRole('button', { name: 'continue' }).click()
  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.locator('.start')).toHaveCount(0)

  // the course does not move, and neither does what it is looking at
  expect(await band.boundingBox()).toEqual(before.band)
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(before.at)

  // the ship is the same ship: never unmounted, so never rebuilt
  await expect(canvas).toHaveAttribute('data-same', 'yes')

  // and it has flown to its lane rather than cut to it — same size, new place
  await expect
    .poll(async () => (await lane.boundingBox())?.x, { timeout: 5_000 })
    .toBeGreaterThan((before.lane?.x ?? 0) + 100)
  const after = await lane.boundingBox()
  // sub-pixel: the translate lands the box off the device pixel grid
  expect(after?.width).toBeCloseTo(before.lane?.width ?? 0, 1)
  // the lane itself only moves sideways; the ship's climb onto the title's
  // landscape happens inside it, on .run-racer
  expect(after?.y).toBeCloseTo(before.lane?.y ?? 0, 1)
})

test('a day picked from the title screen opens it', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/')

  await page.getByRole('option', { name: /^Challenge 3:/ }).click()

  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.locator('.picker .count')).toHaveText(/^3 of 100/)
})

test('the course can be walked from the keyboard', async ({ page }) => {
  await page.goto('/')

  const scroller = page.locator('.track-scroll')
  const opened = await scroller.evaluate((el) => el.scrollLeft)

  await scroller.focus()
  await page.keyboard.press('End')
  await expect
    .poll(() => scroller.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(opened + 500)

  await page.keyboard.press('Home')
  await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBe(0)
})

test('a returning player gets one way on, not the first-visit pair', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/')

  await expect(page.getByRole('button', { name: 'continue' })).toBeVisible()
  await expect(page.getByRole('button', { name: /played before/ })).toHaveCount(0)

  await page.getByRole('button', { name: 'continue' }).click()
  await expect(page).toHaveURL(/\/practice$/)
})

test('the wordmark is the way back to the title', async ({ page }) => {
  await skipIntro(page)
  await page.goto('/practice')
  await expect(page.locator('.start')).toHaveCount(0)

  await page.getByRole('link', { name: /title screen/ }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.locator('.start h1')).toHaveText('Practice Zod by writing it.')
})

test('skipping the intro from the title keeps the coach marks away', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: /played before/ }).click()

  await expect(page).toHaveURL(/\/practice$/)
  await expect(page.locator('.coach')).toHaveCount(0)

  // and it sticks: the title now offers the returning player's single button
  await page.getByRole('link', { name: /title screen/ }).click()
  await expect(page.getByRole('button', { name: 'continue' })).toBeVisible()
})
