/**
 * The way in. Nothing on the sheet says the race exists: you find it by
 * running a schema that asks for it, `z.literal("zodrace")`, in any challenge.
 * Kept in its own tiny module so the check costs the main bundle nothing.
 */
const ZODRACE = /\bz\s*\.\s*literal\s*\(\s*(['"`])zodrace\1\s*\)/u

export function isZodrace(source: string): boolean {
  return ZODRACE.test(source)
}
