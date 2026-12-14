---
id: t3-text-to-date
tier: 3
topic: transformation
title: A date that arrives as text
targetType: type Answer = Date
api:
  - z.iso.datetime
  - z.iso.datetime().transform
docs:
  - label: Transforms
    url: https://zod.dev/api#transform
  - label: ISO datetimes
    url: https://zod.dev/api#iso-datetimes
---

## Brief

The input is a string. The output is a Date.

## Accepts

- A full ISO 8601 timestamp in UTC, parsed to the Date it names.

## Rejects

- A date with no time.
- A timestamp naming a day that does not exist, such as 2026-02-30.
- Free text.
- A Date. The input is text — the Date is what you produce.

## Starter

```ts
import { z } from "zod"

export const schema = z.
```

## Fixtures

```ts
const fixtures = [
  { input: '2026-04-30T12:59:06Z', expect: 'valid', output: new Date('2026-04-30T12:59:06Z') },
  { input: '2026-01-01T00:00:00.000Z', expect: 'valid', output: new Date('2026-01-01T00:00:00.000Z') },
  { input: '2026-04-30', expect: 'invalid', description: 'no time' },
  { input: '2026-02-30T00:00:00Z', expect: 'invalid', description: 'not a real day' },
  { input: 'yesterday', expect: 'invalid' },
  { input: '', expect: 'invalid' },
  { input: new Date('2026-04-30T12:59:06Z'), expect: 'invalid', description: 'the input is text, not a Date' },
]
```

## Hints

1. Two steps: decide the string is acceptable, then change what comes out.
2. .refine runs a check and keeps the value. To change the value you need .transform.
3. z.iso.datetime().transform((s) => new Date(s))

## Solution

```ts
import { z } from "zod"

export const schema = z.iso.datetime().transform((s) => new Date(s))
```
