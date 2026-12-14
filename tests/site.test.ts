import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { REPORT_URL } from '../src/site'
import { COURSE_UPDATED, ZOD_VERSION } from '../src/generated/site-info'

const require = createRequire(import.meta.url)

/**
 * The report address is a single constant two surfaces read, so the only thing
 * worth asserting is that flipping it on cannot go in half-formed: a relative
 * path or a bare host would open the link in-app or not at all, and both
 * surfaces hand it straight to an href.
 */
describe('the report address', () => {
  it('is either unset or an absolute https URL', () => {
    expect(REPORT_URL === null || /^https:\/\/\S+$/.test(REPORT_URL)).toBe(true)
  })
})

/**
 * The menu states both of these as fact, so the thing that matters is that
 * they came from the build rather than from a hand-written string that
 * quietly went stale.
 */
describe('the build facts', () => {
  it('names the Zod that is actually installed', () => {
    const installed = require('zod/package.json') as { version: string }
    expect(ZOD_VERSION).toBe(installed.version)
  })

  it('dates the course, or says nothing', () => {
    expect(COURSE_UPDATED === null || /^\d{4}-\d{2}-\d{2}$/.test(COURSE_UPDATED)).toBe(true)
  })
})
