import { expect, test } from '@playwright/test'
import { run, setEditorValue, skipIntro } from './helpers'
import { REPORT_URL } from '../../src/site'

test.beforeEach(async ({ page }) => {
  await skipIntro(page)
})

test('the spec separates what is accepted from what is rejected', async ({ page }) => {
  await page.goto('/practice')

  const spec = page.getByRole('region', { name: 'Specification' })
  await expect(spec.getByText('accepts')).toBeVisible()
  await expect(spec.getByText('rejects')).toBeVisible()
  await expect(spec.getByText('Any string, long or short.')).toBeVisible()
})

test('the Zod docs are one click away before any hint is', async ({ page }) => {
  await page.goto('/practice')

  const docs = page.getByRole('button', { name: 'docs' })
  await expect(docs).toBeVisible()
  // the hint is still locked at this point — docs are not a consolation prize
  await expect(page.getByRole('button', { name: 'hint' })).toHaveCount(0)

  await docs.click()
  const link = page.getByRole('link', { name: 'Primitives' })
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', 'https://zod.dev/api#primitives')
  await expect(link).toHaveAttribute('target', '_blank')
})

test('the open docs panel says the docs outrank the fixtures', async ({ page }) => {
  await page.goto('/practice')

  const spec = page.getByRole('region', { name: 'Specification' })
  await expect(spec.getByText(/the docs are the authority here/)).toHaveCount(0)

  await page.getByRole('button', { name: 'docs' }).click()
  await expect(
    spec.getByText(/a case that disagrees with Zod is a bug in the challenge/),
  ).toBeVisible()

  // the invitation to report one appears only once there is somewhere to send it
  await expect(spec.getByRole('link', { name: 'report it' })).toHaveCount(
    REPORT_URL === null ? 0 : 1,
  )
})

test('the cleared challenge offers further reading', async ({ page }) => {
  await page.goto('/practice')

  await setEditorValue(page, 'import { z } from "zod"\nexport const schema = z.string()')
  await run(page)

  const reading = page.getByRole('navigation', { name: 'Further reading' })
  await expect(reading.getByRole('link', { name: 'Primitives' })).toBeVisible()

  // and nothing here second-guesses the run that just passed
  await expect(page.getByText(/the docs are the authority here/)).toHaveCount(0)
})
