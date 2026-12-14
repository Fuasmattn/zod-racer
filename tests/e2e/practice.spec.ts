import { expect, test } from '@playwright/test'
import { run, setEditorValue, skipIntro } from './helpers'

test.beforeEach(async ({ page }) => {
  await skipIntro(page)
})

test('a correct schema turns every mark green', async ({ page }) => {
  await page.goto('/practice')

  await expect(page.getByRole('heading', { name: 'A gate that only lets text through' })).toBeVisible()
  await expect(page.getByText('not run yet')).toBeVisible()

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)

  const ledger = page.getByRole('region', { name: 'Fixture results' })
  await expect(ledger.getByText(/^7 of 7 pass$/)).toBeVisible()
  await expect(ledger.locator('.ledger-bar .mark.no')).toHaveCount(0)

  // the solve sheet rises once the last verdict has stamped in
  const sheet = page.getByRole('dialog', { name: 'Challenge cleared' })
  await expect(sheet.getByRole('heading', { name: 'cleared' })).toBeVisible()
  await expect(sheet.getByText(/tries|first try/)).toBeVisible()
})

test('an under-constrained schema says which case it missed', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.unknown()')
  await run(page)

  const ledger = page.getByRole('region', { name: 'Fixture results' })
  await expect(ledger.getByText(/^3 of 7 pass$/)).toBeVisible()
  await expect(
    // z.unknown() wrongly accepts all four invalid fixtures, so the message
    // appears once per missed case.
    ledger.getByText('Should have been rejected. Your schema accepted it.').first(),
  ).toBeVisible()
})

test('the course records a solve, and it survives a reload', async ({ page }) => {
  await page.goto('/practice')

  const course = page.getByRole('region', { name: 'Course progress' })
  await expect(course.getByText('of 100 solved')).toBeVisible()
  // the laid run is the record: one tick cuts back out of it per day cleared
  await expect(course.locator('.crule .day.done')).toHaveCount(0)

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)
  await expect(course.locator('.crule .day.done')).toHaveCount(1)

  await page.reload()
  await expect(
    page.getByRole('region', { name: 'Course progress' }).locator('.crule .day.done'),
  ).toHaveCount(1)
})

test('a solved day names itself on approach and leads back when clicked', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)
  await page
    .getByRole('dialog', { name: 'Challenge cleared' })
    .getByRole('button', { name: 'next challenge' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'A gate that only lets text through' }),
  ).toBeHidden()

  const course = page.getByRole('region', { name: 'Course progress' })
  const door = course.getByRole('option', { name: /— solved$/ })
  await door.hover()
  await expect(course.locator('.track-tip')).toContainText('A gate that only lets text through')

  await door.click()
  await expect(
    page.getByRole('heading', { name: 'A gate that only lets text through' }),
  ).toBeVisible()
})

test('the frontier is the next unsolved day, and opens it', async ({ page }) => {
  await page.goto('/practice')

  const course = page.getByRole('region', { name: 'Course progress' })
  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)

  // wait for the solve to land: until then the frontier is still day 1
  await expect(course.locator('.crule .day.done')).toHaveCount(1)
  // put the solve sheet away first — its backdrop would catch the click
  await page
    .getByRole('dialog', { name: 'Challenge cleared' })
    .getByRole('button', { name: 'stay here' })
    .click()
  const next = course.getByRole('option', { name: /— next up$/ })
  await expect(next).toHaveCount(1)
  await next.click()
  await expect(
    page.getByRole('heading', { name: 'A number that behaves like one' }),
  ).toBeVisible()
})

test('the course can be scanned and opened from the keyboard', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)
  await page
    .getByRole('dialog', { name: 'Challenge cleared' })
    .getByRole('button', { name: 'next challenge' })
    .click()

  await page.getByRole('listbox', { name: 'Course map' }).focus()
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('heading', { name: 'A gate that only lets text through' }),
  ).toBeVisible()
})

test('hints stay hidden until the third failure, then reveal one at a time', async ({ page }) => {
  await page.goto('/practice')

  // exact: the unlock also puts a "hint unlocked" button in the editor foot
  const hint = page.getByRole('button', { name: 'hint', exact: true })
  const footHint = page.getByRole('button', { name: 'hint unlocked' })
  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.number()')

  await run(page)
  await expect(page.getByText(/3 of 7 pass/)).toBeVisible()
  await expect(hint).toBeHidden()
  await expect(footHint).toBeHidden()

  await run(page)
  await run(page)
  await expect(hint).toBeVisible()
  // the unlock is announced where the failures live, beside run
  await expect(footHint).toBeVisible()

  const hints = page.locator('.hints p')
  await hint.click()
  await expect(hints).toHaveCount(1)
  await hint.click()
  await expect(hints).toHaveCount(2)
})

test('a half-written schema survives a reload', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.str')
  // the draft writes on a short debounce once the keyboard rests
  await page.waitForTimeout(1000)

  await page.reload()
  await page.locator('.monaco-editor').first().waitFor({ state: 'visible' })
  await page.waitForFunction(() =>
    (document.querySelector('.view-lines')?.textContent ?? '')
      .replace(/\u00a0/gu, ' ')
      .includes('z.str'),
  )
})

test('a schema that never terminates is cut off rather than hanging', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(
    page,
    'import { z } from "zod"\nexport const schema = z.string().refine(() => { while (true) {} })',
  )
  await run(page)

  await expect(page.getByText(/loops forever/)).toBeVisible()

  // and the runner recovers: the next run still grades
  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)
  await expect(page.getByText(/^7 of 7 pass$/)).toBeVisible()
})

test('the inferred-type panel reports the shape the schema produces', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)

  const panel = page.getByRole('region', { name: 'Inferred type' })
  await expect(panel).toBeVisible()
  await expect(panel.getByText('Shapes match.')).toBeVisible()
})

test('the results pane can be dragged taller, and stays that way', async ({ page }) => {
  await page.goto('/practice')

  const ledger = page.getByRole('region', { name: 'Fixture results' })
  const before = (await ledger.boundingBox())!.height

  const grip = page.getByRole('separator', { name: 'Resize the results pane' })
  const box = (await grip.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y - 120, { steps: 8 })
  await page.mouse.up()

  const after = (await ledger.boundingBox())!.height
  expect(after).toBeGreaterThan(before + 80)

  await page.reload()
  const restored = (await page.getByRole('region', { name: 'Fixture results' }).boundingBox())!
  expect(Math.abs(restored.height - after)).toBeLessThan(4)
})

test('the results pane resizes from the keyboard too', async ({ page }) => {
  await page.goto('/practice')

  const ledger = page.getByRole('region', { name: 'Fixture results' })
  const before = (await ledger.boundingBox())!.height

  const grip = page.getByRole('separator', { name: 'Resize the results pane' })
  await grip.focus()
  await expect(grip).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')

  await expect
    .poll(async () => (await ledger.boundingBox())!.height)
    .toBeGreaterThan(before + 40)
})
