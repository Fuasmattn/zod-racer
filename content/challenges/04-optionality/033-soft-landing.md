---
id: t1-soft-landing
tier: 1
topic: optionality
title: Junk in, factory setting out
targetType: type Answer = number
note: The bounded second stage is wired up in the starter — today is only about the rescue in front of it.
api:
  - z.number
  - z.number().catch
  - z.number().min
  - z.number().pipe
docs:
  - label: Catch
    url: https://zod.dev/api#catch
  - label: Pipes
    url: https://zod.dev/api#pipes
---

## Brief

A volume setting read back from localStorage. Years of old versions wrote junk
in there — strings, null, sometimes nothing at all — and junk must not crash
the player: it means the factory setting, 50. Yesterday's stand-in only covers
undefined; this one has to step in on any failed read. A genuine number out of
range, though, was written by running code, and that mistake should still fail
loudly.

## Accepts

- Any number from 0 to 100, unchanged — zero is a real volume.
- Anything that is not a number — text, null, undefined — which parses to 50.

## Rejects

- A genuine number outside 0 to 100. The rescue sits before the bounds, not after.

## Starter

```ts
import { z } from "zod"

// Stage two, already wired: whatever survives must be a sane volume.
const level = z.number().min(0).max(100)

// Stage one is yours: junk should become 50 before it ever reaches level.
export const schema = z.number().pipe(level)
```

## Fixtures

```ts
const fixtures = [
  { input: 70, expect: 'valid', output: 70 },
  { input: 0, expect: 'valid', output: 0, description: 'zero is a volume, not a failure' },
  { input: 'loud', expect: 'valid', output: 50, description: 'not a number at all — rescued' },
  { input: null, expect: 'valid', output: 50, description: 'a stand-in for undefined alone would reject this' },
  { input: undefined, expect: 'valid', output: 50, description: 'absence is just another failed read' },
  { input: 150, expect: 'invalid', description: 'a real number out of range is a real error' },
  { input: -10, expect: 'invalid' },
]
```

## Hints

1. A stand-in that only covers undefined is not enough — the fixtures feed strings and null and still expect the factory 50 to come out.
2. Zod has a rescue wrapper: when the schema it sits on fails for any reason, wrong type included, the parse succeeds with your fallback instead. Attach it to the first number check; the piped bounds still run afterwards.
3. z.number().catch(50).pipe(level) — in full, z.number().catch(50).pipe(z.number().min(0).max(100))

## Solution

```ts
import { z } from "zod"

const level = z.number().min(0).max(100)

export const schema = z.number().catch(50).pipe(level)
```
