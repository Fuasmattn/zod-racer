---
id: t3-two-way-street
tier: 3
topic: transformation
title: Text to Date, and back
targetType: type Answer = Date
note: Grading drives the forward direction only — safeParse decodes. The way back is a promise your schema keeps for later.
api:
  - z.codec
  - z.iso.datetime
  - z.date
docs:
  - label: Codecs
    url: https://zod.dev/codecs
---

## Brief

Day 83 turned the timestamp into a Date and burned the bridge behind it.
Build the version that keeps both directions — text becomes a Date on the way
in, and a Date can become text again on the way out. Zod ships no ready-made
pair; you write both halves yourself.

## Accepts

- A full ISO 8601 timestamp in UTC, decoded to the Date it names.

## Rejects

- A date with no time.
- Free text.
- A Date instance — that is the other direction.
- A number of milliseconds.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '2026-12-08T09:30:00Z', expect: 'valid', output: new Date('2026-12-08T09:30:00Z') },
  { input: '2026-01-01T00:00:00.000Z', expect: 'valid', output: new Date('2026-01-01T00:00:00.000Z') },
  { input: '2026-12-08', expect: 'invalid', description: 'a date with no time' },
  { input: 'last tuesday', expect: 'invalid' },
  { input: new Date('2026-12-08T09:30:00Z'), expect: 'invalid', description: 'a Date is what comes out, not what goes in' },
  { input: 1765186200000, expect: 'invalid' },
]
```

## Hints

1. One schema, two directions — parsing is only the forward trip.
2. z.codec takes the input schema, the output schema, and a decode/encode pair of functions.
3. z.codec(z.iso.datetime(), z.date(), { decode: (text) => new Date(text), encode: (date) => date.toISOString() })

## Solution

```ts
import { z } from "zod"

export const schema = z.codec(z.iso.datetime(), z.date(), {
  decode: (text) => new Date(text),
  encode: (date) => date.toISOString(),
})
```
