import { describe, expect, it } from 'vitest'
import { isZodrace } from '../src/race/trigger'

describe('the zod race trigger', () => {
  it('opens on z.literal("zodrace") in any quote style and spacing', () => {
    expect(isZodrace('const schema = z.literal("zodrace")')).toBe(true)
    expect(isZodrace("z.literal('zodrace')")).toBe(true)
    expect(isZodrace('z.literal(`zodrace`)')).toBe(true)
    expect(isZodrace('z . literal ( "zodrace" )')).toBe(true)
    expect(isZodrace('export const schema = z.object({ mode: z.literal("zodrace") })')).toBe(true)
  })

  it('stays shut for anything else', () => {
    expect(isZodrace('z.literal("zodracer")')).toBe(false)
    expect(isZodrace('z.literal("zod race")')).toBe(false)
    expect(isZodrace('z.literal("zodrace\')')).toBe(false)
    expect(isZodrace('z.string()')).toBe(false)
    expect(isZodrace('baz.literal("zodrace")')).toBe(false)
  })
})
